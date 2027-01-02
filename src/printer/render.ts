import { keepsZeroUnit } from "../parser/declaration/remap.ts";
import { colorTypeOf, isHdrColor } from "../syntax/color/utils/color-type.ts";
import { lowerColor } from "../parser/lowering.ts";
import { hdrConversionColorType } from "../syntax/constants.ts";
import type { AstNode, ErrorDescription, ParserSyncOptions, RenderOptions, SourceMapObject, Token } from "../@types/index.d.ts";
import { convertColor, getAngle } from "../syntax/color/color.ts";
import { reduceHexValue } from "../syntax/color/hex.ts";
import { hasWildCard, isInvalidColor } from "../syntax/color/utils/validate.ts";
import { ColorType, EnumAstNodeStatus, EnumToken, Features, ParseMode } from "../ast/types.ts";
import { parseMode, resolveFeatures } from "../parser/feature-options.ts";
import { SourceMap } from "./sourcemap.ts";
import type { CodeUnits } from "../parser/utils/codes.ts";
import { isSourceMapFile, sourceMappingUrl } from "../utils/sync.ts";
import {
    anglePrecision,
    pseudoElements,
    urlTokenMatcher,
    isFunctionDefType,
    isFunctionType,
    isGenericLightDark,
    isWildCardType,
} from "../syntax/constants.ts";
import {
    isColor,
    isIdent,
    minifyHdrNumber,
    minifyNumber,
    parseColor,
    reduceColorStops,
    reduceConicColorStops,
    reducegradientBackgroundPosition,
    toPrecisionAngle,
    toPrecisionValue,
} from "../syntax/syntax.ts";
import { equalsIgnoreCase, lowercase, stripComments } from "../parser/utils/text.ts";
import { toDegrees } from "../parser/utils/angle.ts";
import { dirname } from "../fs/resolve.ts";
import { SourceFile } from "../parser/source.ts";
import { AstArena, TokenField } from "../ast/arena.ts";
import { StringFlag } from "../ast/strings.ts";
import { ArenaMemos, StructuralMemo } from "../ast/cache.ts";
import { DEFAULT_CAPACITY, Writer } from "./writer.ts";
import { RenderResult } from "./result.ts";
import { convertValue, resolutionRenderUnits } from "../ast/math/expression.ts";

/**
 * Rendered strings shared by the renderer.
 *
 * Identical declarations are very common (`display: block`, `color: #fff`, `width: 10px`, ...): a declaration that has
 * the same name and the same value tokens as a declaration that has already been rendered reuses the rendered string.
 * The same applies to the constructs of the values: colors, functions, parentheses, binary expressions, ... The
 * individual tokens (identifiers, numbers, dimensions, ...) are not memoized: they are rendered when the declaration
 * or the construct that contains them is rendered for the first time.
 *
 * Rendering only depends on the token structure and on the render options: a memo must only be shared by renders that
 * use the same options.
 *
 * The source map locations are not memoized: they are computed for every node from the rendered string and the location
 * of the node.
 *
 * @internal
 */
export class RenderMemo {
    /**
     * An instance is kept alive: the hidden class of the instances would otherwise be collected by a full garbage
     * collection when no instance is alive, and the optimized code that depends on it discarded (deoptimized)
     */
    static readonly shape: RenderMemo = new RenderMemo();
    /**
     * rendered declarations (`name:value`), by name and value tokens
     */
    readonly declarations: StructuralMemo<string> = new StructuralMemo();
    /**
     * rendered constructs: colors and tokens with sub tokens (functions, parentheses, binary expressions, ...)
     */
    readonly constructs: StructuralMemo<string> = new StructuralMemo();
    /**
     * location of the declarations in the render buffer, by declaration slot: writer id, start offset, end offset and
     * number of bytes minus the number of UTF-16 code units (4 values per slot). an identical declaration written to the
     * same buffer is copied from there (see {@link Writer.copy})
     */
    locations: Int32Array = new Int32Array(1024);
    /**
     * rendered values of the declarations (without the name), by declaration slot: a declaration written to another
     * buffer is not rendered again
     */
    readonly values: Array<string | undefined> = [];
    /**
     * record the location of a declaration in a render buffer
     * @param slot declaration slot
     * @param writer render buffer
     * @param start start offset
     * @param extra value of {@link Writer.extra} at the start offset
     */
    locate(slot: number, writer: Writer, start: number, extra: number): void {
        let index: number = slot << 2;

        if (index + 4 > this.locations.length) {
            let size: number = this.locations.length * 2;

            while (size < index + 4) {
                size *= 2;
            }

            const locations: Int32Array = new Int32Array(size);

            locations.set(this.locations);
            this.locations = locations;
        }

        const locations: Int32Array = this.locations;

        locations[index++] = writer.id;
        locations[index++] = start;
        locations[index++] = writer.length;
        locations[index] = writer.extra - extra;
    }
}

/**
 * Render state shared by the nodes and the tokens of a render
 *
 * @internal
 */
class RenderCache {
    /**
     * compatibility with the cache parameter of {@link renderValue}
     */
    [key: string]: any;

    /**
     * An instance is kept alive: the hidden class of the instances would otherwise be collected by a full garbage
     * collection when no instance is alive, and the optimized code that depends on it discarded (deoptimized)
     */
    static readonly shape: RenderCache = new RenderCache(new RenderMemo(), {});

    /**
     * resolved source file names (source maps)
     */
    readonly paths: Record<string, string> = Object.create(null);

    /**
     * the source of the stylesheet, and its input source map read by {@link rootInputSourceMap}: it is used instead of
     * the input source map of the source file
     */
    inputSourceId: number = -1;
    /**
     * the input source map of the current file
     */
    inputSourceMap: SourceMap | null = null;

    /**
     * @param memo rendered values
     * @param options options the memo is valid for
     */
    constructor(
        readonly memo: RenderMemo,
        readonly options: RenderOptions,
    ) {}
}

/**
 * the options that change the rendered value of a token: the values rendered with options that have the same
 * signature are identical. the other options (indentation of the nodes, source maps, ...) only change the rendering of
 * the nodes. `minifyValues` defaults to `minify`, `convertColor` to `true`, see {@link renderValue}
 * @param options
 */
function renderSignature(options: RenderOptions): string {
    return (
        ((options.minifyValues ?? options.minify) ? "1" : "0") +
        (options.minify ? "1" : "0") +
        (options.removeComments ? "1" : "0") +
        (options.preserveLicense ? "1" : "0") +
        (options.convertColor === false ? "f" : String(options.convertColor ?? true)) +
        (options.hdrFallback != null ? "h" + options.hdrFallback : "") +
        "|" +
        (options.indent ?? "")
    );
}

/**
 * the rendered value of an hdr color that cannot be converted: the converted copy of the declaration is not rendered,
 * it would not be a fallback. the character cannot be part of the css: the memoized values keep it
 */
const hdrFallbackFailure: string = "\u0000";

/**
 * the options of the converted copies of the declarations, by render options, see {@link renderHdrFallback}
 */
const hdrFallbackOptions: WeakMap<RenderOptions, RenderOptions> = new WeakMap();

/**
 * the converted copy of a declaration that contains an hdr color ({@link EnumAstNodeStatus.HdrColor}), rendered before
 * it with {@link Features.LOWER_HDR_COLORS}: `name:value`, its hdr colors converted to {@link RenderOptions.hdrColorType}.
 * null when the feature is off, when the declaration has no hdr color or when one of its hdr colors cannot be converted.
 * the copy is not inserted in the ast: each render renders it once
 * @param arena
 * @param node declaration
 * @param options
 * @param cache
 */
function renderHdrFallback(
    arena: AstArena,
    node: AstNode,
    options: RenderOptions,
    cache: RenderCache | { [key: string]: any },
): string | null {
    if (
        (arena.flags[node] & EnumAstNodeStatus.HdrColor) === 0 ||
        !((options.features ?? 0) & Features.LOWER_HDR_COLORS)
    ) {
        return null;
    }

    let fallback: RenderOptions | undefined = hdrFallbackOptions.get(options);

    if (fallback === undefined) {
        fallback = { ...options, hdrFallback: options.hdrColorType ?? hdrConversionColorType };
        hdrFallbackOptions.set(options, fallback);
    }

    const rendered: string = renderDeclaration(
        arena,
        node,
        fallback,
        cache as RenderCache,
        createReducer(arena, fallback, cache),
    );

    return rendered.includes(hdrFallbackFailure) ? null : rendered;
}

/**
 * the memo of the values of an arena rendered with options, shared by everything that renders the tokens of the arena
 * (the parser, the minifier, the shorthands and the renderer), see {@link ArenaMemos}. One memo per signature of the
 * options that change the rendered values (see {@link renderSignature}): the options are not altered
 * @param arena
 * @param options
 *
 * @internal
 */
export function renderMemo(arena: AstArena, options: RenderOptions): RenderMemo {
    const memos: ArenaMemos = ArenaMemos.of(arena);

    if (memos.renderOptions === options) {
        return memos.lastRender!;
    }

    const signature: string = renderSignature(options);
    let memo: RenderMemo | undefined = memos.render.get(signature);

    if (memo === undefined) {
        memo = new RenderMemo();
        memos.render.set(signature, memo);
    }

    memos.renderOptions = options;
    memos.lastRender = memo;
    return memo;
}

/**
 * render memo of the tokens: the memo of the cache if the tokens are rendered with the options of the cache, the memo of
 * the arena otherwise (see {@link renderMemo})
 * @param arena
 * @param cache
 * @param options
 */
function getRenderMemo(arena: AstArena, cache: { [key: string]: any }, options: RenderOptions): RenderMemo {
    return cache instanceof RenderCache && cache.options === options ? cache.memo : renderMemo(arena, options);
}

/**
 * legacy color functions: comma separated values and an alias with the `a` suffix
 */
const legacyColorFunctions: Set<string> = new Set(["rgb", "rgba", "hsl", "hsla"]);

/**
 * color functions that accept an alpha component
 */
const alphaColorFunctions: Set<string> = new Set(["rgb", "rgba", "hsl", "hsla", "hwb", "oklab", "oklch", "lab", "lch"]);

/**
 * color function value ending with a separator
 */
const trailingSeparator: RegExp = /[,/]\s*$/;

/**
 * candidate angle units, in the order they are tested
 */
const angleUnits: readonly string[] = ["deg", "turn", "rad", "grad"];

/**
 * source map records collected while rendering
 *
 * @internal
 */
interface SourceMapRecords {
    /**
     * source ids, in the order they are first used
     */
    sources: number[];
    /**
     * source ids lookup
     */
    sourceIds: Set<number>;
    /**
     * [position in the generated css, source id, original line, original column], see {@link generatedPositions}
     */
    maps: Array<[number, number, number, number]>;
}

/**
 * record a source id
 * @param sourcemaps
 * @param srcId
 */
function addSource(sourcemaps: SourceMapRecords, srcId: number): void {
    if (!sourcemaps.sourceIds.has(srcId)) {
        sourcemaps.sourceIds.add(srcId);
        sourcemaps.sources.push(srcId);
    }
}

/**
 * the render options of the skip modes (see {@link ParseMode.WHITE_SPACE}): the defaults of the options that are not
 * given. the values and the colors of the parsed values are minified on request (`minifyValues`, `convertColor`)
 */
const skipRenderOptions: Readonly<RenderOptions> = Object.freeze({
    beautify: false,
    minify: false,
    minifyValues: false,
    convertColor: false,
    // the empty nodes are removed in all the modes: it is cheap
    features: Features.REMOVE_EMPTY_RULES,
    removeComments: true,
});

/**
 * copy of the options with the defaults of the missing options
 * @param options
 *
 * @internal
 */
function resolveRenderOptions(options: RenderOptions, warnings?: ErrorDescription[]): RenderOptions {
    // the skip modes (see ParseMode.WHITE_SPACE): the whitespace and the comments are removed, nothing is minified. they
    // are the defaults of the options that are not given
    if (parseMode(options as Pick<ParserSyncOptions, "mode" | "fastMode">) & ParseMode.WHITE_SPACE) {
        options = { ...options };

        // `minify: true` minifies the parsed values too, unless `minifyValues` is given
        if (options.minifyValues == null && options.minify != null) {
            options.minifyValues = !!options.minify;
        }

        for (const key in skipRenderOptions) {
            if (options[key as keyof RenderOptions] == null) {
                // @ts-ignore
                options[key] = skipRenderOptions[key as keyof RenderOptions];
            }
        }
    }

    const minify: boolean = options.minify ?? true;
    const beautify: boolean = options.beautify ?? !minify;

    // a copy of the options (a spread into an empty object is a fast clone), then the defaults of the missing
    // options. a spread after other properties copies the properties one by one: it is much slower
    options = { ...options };

    if (!("indent" in options)) {
        options.indent = beautify ? " " : "";
    }

    if (!("newLine" in options)) {
        options.newLine = beautify ? "\n" : "";
    }

    // the empty nodes are removed in all the modes, unless the features are set
    if (options.features == null) {
        options.features = Features.DEFAULT;
    }

    if (!("removeComments" in options)) {
        options.removeComments = minify;
    }

    if (minify && !("minify" in options)) {
        options.minify = true;
    }

    if (!("minifyValues" in options)) {
        options.minifyValues = true;
    }

    if (!("sourcemap" in options)) {
        options.sourcemap = false;
    }

    if (!("convertColor" in options)) {
        options.convertColor = true;
    }

    // the deprecated options `expandNestingRules` and `removeEmpty` set their flag, a warning is reported
    const deprecations: ErrorDescription[] = resolveFeatures(options);

    if (warnings != null) {
        warnings.push(...deprecations);
    }

    if (!("preserveLicense" in options)) {
        options.preserveLicense = false;
    }

    return options;
}

/**
 * Render nodes with the same options: the options are resolved once and identical values are rendered once.
 * Same output as {@link doRender}, used by the minifier to compare the size of the nodes. The output is not kept: only
 * its size is returned
 *
 * @internal
 */
/**
 * `CSS_PARSER_CHECK_SIZE`: the computed sizes are checked against the rendered sizes (tests)
 */
const checkSize: boolean =
    (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.CSS_PARSER_CHECK_SIZE !=
    null;

/**
 * renders the nodes of a stylesheet into a writer
 */
export class NodeRenderer {
    /**
     * An instance is kept alive: the hidden class of the instances would otherwise be collected by a full garbage
     * collection when no instance is alive, and the optimized code that depends on it discarded (deoptimized)
     */
    static readonly shape: NodeRenderer = new NodeRenderer({});

    /**
     * options
     */
    private readonly options: RenderOptions;
    /**
     * resolved options
     */
    private readonly resolved: RenderOptions;
    /**
     * render state. the memo keys contain interned string ids: the memo is valid for one arena
     */
    private cache: RenderCache;
    /**
     * errors
     */
    private readonly errors: ErrorDescription[] = [];
    /**
     * token reducer, bound to an arena
     */
    private reducer: ((acc: string, curr: Token) => string) | null = null;
    /**
     * arena of the reducer
     */
    private arena: AstArena | null = null;
    /**
     * indentation by level
     */
    private readonly indents: string[] = [];
    /**
     * the nodes are rendered without doRender(): no nesting expansion, no parents, no source map
     */
    private readonly direct: boolean;
    /**
     * output buffer, reused by the renders: only the size of the output is read
     */
    private readonly writer: Writer = new Writer();
    /**
     * the string ids the memo of the renderer is valid for, see {@link AstArena.stringEpoch}
     */
    private epoch: object | null = null;

    /**
     * @param options render options
     */
    constructor(options: RenderOptions) {
        this.options = options;
        this.resolved = resolveRenderOptions(options);
        // replaced by the memo of the arena on first use, see size()
        this.cache = RenderCache.shape;
        this.direct =
            (this.resolved.features! & Features.EXPAND_NESTING_RULES) === 0 &&
            !this.resolved.withParents &&
            !this.resolved.sourcemap &&
            this.resolved.output == null;
    }

    /**
     * rendered size of a node: the length of the rendered css (UTF-16 code units)
     * @param arena
     * @param node
     */
    size(arena: AstArena, node: AstNode): number {
        if (this.arena !== arena || this.epoch !== arena.stringEpoch) {
            // the memo of the arena (see ArenaMemos): replaced when the strings of the arena are renumbered
            this.cache = new RenderCache(renderMemo(arena, this.resolved), this.resolved);

            this.arena = arena;
            this.epoch = arena.stringEpoch;
            this.reducer = createReducer(arena, this.resolved, this.cache, this.errors);
        }

        if (!this.direct) {
            return RenderResult.codeLength(doRender(arena, node, this.options, null, this.cache.memo));
        }

        // the size is computed from the sizes of the parts: the node is not rendered
        const size: number = nodeSize(arena, node, this.resolved, this.reducer!, this.cache, 0) >> 1;

        if (checkSize) {
            const writer: Writer = this.writer;

            writer.reset();
            renderAstNode(
                arena,
                node,
                this.resolved,
                null,
                this.errors,
                this.reducer!,
                this.cache,
                writer,
                0,
                this.indents,
            );

            if (size !== writer.codeLength) {
                throw new Error(
                    `computed size of node ${node} (${size}) differs from its rendered size (${writer.codeLength})`,
                );
            }
        }

        return size;
    }

    /**
     * the nodes are rendered minified (no indentation, no new line) and without doRender(): the size of a rule is the
     * length of its selector, its braces and its children separated by semicolons
     */
    get compact(): boolean {
        return this.direct && !this.resolved.indent && !this.resolved.newLine;
    }

    /**
     * rendered length of a selector (UTF-16 code units)
     * @param arena
     * @param id string id of the selector
     */
    selectorLength(arena: AstArena, id: number): number {
        return preludeLength(arena, id, this.resolved, true);
    }

    /**
     * the selector is rendered as it is written: it has no comment that is removed
     * @param arena
     * @param id string id of the selector
     */
    rendersAsWritten(arena: AstArena, id: number): boolean {
        return withoutComments(arena, id, this.resolved, true) == null;
    }
}

/**
 * extra capacity of the render buffer: the output may be larger than the input (beautified minified css, css modules
 * exports, inline source map, ...)
 */
const OUTPUT_PADDING: number = 1 << 12;

/**
 * capacity of the buffer a node is rendered to. the minified or beautified output is usually not larger than the
 * input: the length of the input the node was parsed from, padded
 * - stylesheet: the length of the css parsed into the stylesheet, imported files included
 * - other nodes: the length of their location in the source
 * @param arena
 * @param node
 *
 * @internal
 */
export function outputCapacity(arena: AstArena, node: AstNode): number {
    let length: number = 0;

    if (arena.dataTypes[node] === EnumToken.StyleSheetNodeType) {
        length = arena.inputLengths[node] ?? 0;
    } else if (arena.flags[node] & EnumAstNodeStatus.HasLocation) {
        length = arena.getSpanEnd(node) - arena.getSpanStart(node);
    }

    return length > 0 ? length + OUTPUT_PADDING : DEFAULT_CAPACITY;
}

/**
 * render ast
 * @param arena
 * @param data node id
 * @param options
 * @param mapping
 * @param memo rendered values shared with other renders that use the same options (see {@link NodeRenderer})
 * @private
 */
export function doRender(
    arena: AstArena,
    data: AstNode,
    options: RenderOptions = {},
    mapping?: {
        mapping: Record<string, string>;
        importMapping: Record<string, Record<string, string>> | null;
    } | null,
    memo?: RenderMemo | null,
): RenderResult {
    // the warnings of the deprecated options, reported in the errors of the result
    const deprecations: ErrorDescription[] = [];

    // the mode of the parse that allocated the arena, unless the options set one: an ast parsed in a skip mode is not
    // minified, its colors are not converted (see ParseMode.WHITE_SPACE)
    const modeOptions = options as Pick<ParserSyncOptions, "mode" | "fastMode">;

    if (modeOptions.mode == null && modeOptions.fastMode == null && arena.parseSettings.mode & ParseMode.WHITE_SPACE) {
        options = { ...options, mode: arena.parseSettings.mode } as RenderOptions;
    }

    options = resolveRenderOptions(options, deprecations);

    // estimated from the node to render: the nodes rendered below may be copies
    const capacity: number = outputCapacity(arena, data);
    // the stylesheet of the node: its last comment may be the url of the input source map
    let root: AstNode = data;

    while (arena.parents[root] !== 0) {
        root = arena.parents[root];
    }

    const expandNesting: boolean =
        (options.features! & Features.EXPAND_NESTING_RULES) !== 0 &&
        (arena.dataTypes[data] === EnumToken.StyleSheetNodeType ||
            arena.dataTypes[data] === EnumToken.AtRuleNodeType ||
            arena.dataTypes[data] === EnumToken.RuleNodeType) &&
        (arena.flags[data] & EnumAstNodeStatus.HasChildren) !== 0;

    // temporary stylesheet holding the rendered copy
    let sheet: AstNode = 0;

    if (options.withParents || expandNesting) {
        // render a copy: the original tree is not modified. the copy is allocated in the same arena,
        // under a temporary stylesheet node that is not attached to the tree
        let parent: AstNode = arena.parents[data];

        sheet = arena.createStyleSheet();
        data = arena.clone(data, true);

        if (options.withParents) {
            // wrap the node into shallow copies of its ancestors
            while (parent !== 0) {
                const clone: AstNode = arena.clone(parent, false);

                arena.appendChild(clone, data);

                data = clone;
                parent = arena.parents[parent];
            }
        }

        arena.appendChild(sheet, data);

        if (expandNesting) {
            data = arena.expand(data);
        }
    }

    const startTime: number = performance.now();
    const errors: ErrorDescription[] = deprecations;
    const sourcemap: SourceMap | null = options.sourcemap ? new SourceMap() : null;
    const sourcemaps: SourceMapRecords | null = options.sourcemap
        ? { sources: [], sourceIds: new Set(), maps: [] }
        : null;
    // identical values are rendered once. the memo is valid for these options only: by default, the memo of the arena
    // shared by the parser, the minifier and the renderer (see ArenaMemos)
    const cache: RenderCache = new RenderCache(memo ?? renderMemo(arena, options), options);

    // the generated css is written to the buffer. its size is estimated from the input: it should not grow
    const writer: Writer = new Writer(capacity);

    if (sourcemaps != null) {
        rootInputSourceMap(arena, root, options, cache);
    }

    if (mapping != null) {
        let code: string = "";

        if (mapping.importMapping != null) {
            const absolutePath = options.resolve!(
                options.output != null ? dirname(options.output as string) : dirname(options.src as string),
                options.cwd as string,
            ).absolute;

            for (let [key, value] of Object.entries(mapping.importMapping)) {
                key = options.resolve!(options.resolve!(key, options.cwd as string).absolute, absolutePath).relative;

                if (!key.startsWith("/") && !key.startsWith(".")) {
                    key = "./" + key;
                }

                code += `:import("${key}")${options.indent}{${options.newLine}${Object.entries(value).reduce(
                    (acc, [k, v]) =>
                        acc + (acc.length > 0 ? options.newLine : "") + `${options.indent}${v}:${options.indent}${k};`,
                    "",
                )}${options.newLine}}${options.newLine}`;
            }
        }

        code += `:export${options.indent}{${options.newLine}${Object.entries(mapping.mapping).reduce(
            (acc, [k, v]) =>
                acc + (acc.length > 0 ? options.newLine : "") + `${options.indent}${k}:${options.indent}${v};`,
            "",
        )}${options.newLine}}${options.newLine}`;

        writer.write(code);
    }

    if (options.output != null) {
        // @ts-ignore
        options.output = options.resolve(options.output, options.cwd).absolute;
    }

    renderAstNode(
        arena,
        data,
        options,
        sourcemaps,
        errors,
        createReducer(arena, options, cache, errors),
        cache,
        writer,
    );

    const stats = {
        total: `${(performance.now() - startTime).toFixed(2)}ms`,
    };

    if (sheet !== 0) {
        // drop the temporary stylesheet. the tokens allocated while rendering (color conversion, gradients, ...)
        // are not attached to the tree either: the memory is not reclaimed, the ids are never reused
        arena.detach(data);
    }

    if (sourcemap != null) {
        let source: SourceFile;
        for (const sourceId of sourcemaps!.sources) {
            source = (options!.sourcesMap ?? arena.sourceFiles).get(sourceId)! as SourceFile;
            // inlined: source.getFileName(), source.getContent()
            sourcemap.addSourceContent(source.id, source.file, source.content);
        }

        sourcemap.add(generatedPositions(writer, sourcemaps!.maps));

        if (options.sourcemap === "inline") {
            writer.write(`\n/*# sourceMappingURL=${sourcemap.toUrl()} */`);
        }
    }

    return new RenderResult(writer.bytes(), errors, stats, sourcemap ?? undefined, writer.codeLength);
}

/**
 * read the input source map of the stylesheet (the first source of the arena): the option `inputSourceMap` (an object,
 * its JSON or a `data:` URL), or the `data:` URL of the `sourceMappingURL` comment that ends the stylesheet. a `.map`
 * file is not loaded: `transform()` loads it and passes its content as the option. without them, the input source map of
 * the source file is used (an arena imported with its source maps)
 * @param arena
 * @param root the stylesheet of the rendered node
 * @param options
 * @param cache
 *
 * @internal
 */
function rootInputSourceMap(arena: AstArena, root: AstNode, options: RenderOptions, cache: RenderCache): void {
    const source: SourceFile | undefined =
        arena.sources.length > 0 ? (options.sourcesMap ?? arena.sourceFiles).get(arena.sources[0]) : undefined;

    if (source == null) {
        return;
    }

    let map: SourceMapObject | string | null | undefined = options.inputSourceMap;

    // the file of the option is not loaded: the comment is read instead
    if (map == null || isSourceMapFile(map)) {
        map = arena.dataTypes[root] === EnumToken.StyleSheetNodeType ? sourceMappingUrl(arena, root) : null;

        // the url of a file is loaded by transform()
        if (!map?.startsWith("data:")) {
            map = null;
        }
    }

    if (map != null) {
        try {
            cache.inputSourceMap = new SourceMap(map);
            cache.inputSourceId = source.id;
        } catch (error) {
            console.error({ error });
        }
    }
}

/**
 * Update source map
 * @param arena
 * @param node
 * @param options
 * @param cache
 * @param sourcemaps
 * @param offset position of the node in the generated css, in UTF-16 code units
 *
 * @internal
 */
function updateSourceMap(
    arena: AstArena,
    node: AstNode,
    options: RenderOptions,
    cache: RenderCache,
    sourcemaps: SourceMapRecords,
    offset: number,
) {
    if (arena.flags[node] & EnumAstNodeStatus.HasLocation) {
        // inlined: arena.getSource(node)
        let srcId: number = arena.sources[arena.getSourceId(node)] ?? 0;
        // the sources of the parse, or the source files of the arena
        const sourcesMap: Map<number, SourceFile> = options.sourcesMap ?? arena.sourceFiles;
        const source = sourcesMap.get(srcId) as SourceFile;
        const inputSourceMap: SourceMap | null =
            srcId === cache.inputSourceId ? cache.inputSourceMap : source.getInputSourceMap();
        let start: number = arena.getSpanStart(node);

        // the location of an at-rule follows `@`
        if (
            start > 0 &&
            (arena.dataTypes[node] === EnumToken.AtRuleNodeType ||
                arena.dataTypes[node] === EnumToken.KeyframesAtRuleNodeType) &&
            source.codeAt(start - 1) === 0x40
        ) {
            start--;
        }

        // inlined: source.getOffsets(start)
        const offsets: [number, number] = source.lineStarts.getOffsets(start) as [number, number];
        let records: Array<[string | null, number, number, string | null]> | null = null;
        // inlined: source.getFileName()
        let sourceFileName: string | null = (source.file as string) || null;
        let sourceContent: string | null; // = (source.getContent() as string) || null;

        if (inputSourceMap != null && (records = inputSourceMap.find(offsets[0], offsets[1])) != null) {
            let newId: number | null = null;

            for (const record of records) {
                newId = null;

                // @ts-ignore
                sourceFileName = (record[0] as string) || null;
                // @ts-ignore
                offsets[0] = record[1] as number;
                // @ts-ignore
                offsets[1] = record[2] as number;

                sourceContent = (record[3] as string) || null;

                if (sourceFileName != null && options.output != null && !sourceFileName.startsWith("data:")) {
                    if (cache.paths[sourceFileName] == null) {
                        const absolute = options.resolve!(dirname(options.output as string), options.cwd as string)
                            .absolute as string;
                        const absoluteSourcePath = options.resolve!(
                            dirname(options.src! || ("" as string)),
                            options.cwd as string,
                        ).absolute;
                        // resolution is relative to the source file
                        const absoluteSourceFileName = options.resolve!(sourceFileName, absoluteSourcePath as string)
                            .absolute as string;

                        cache.paths[sourceFileName] = options.resolve!(absoluteSourceFileName, absolute)
                            .relative as string;
                    }

                    sourceFileName = cache.paths[sourceFileName];
                }

                for (const [id, file] of sourcesMap.entries()) {
                    // inlined: file.getFileName()
                    if (file.file === sourceFileName) {
                        newId = id;
                        break;
                    }

                    // the code units are compared: the content of the source file is not decoded
                    if (sourceFileName == null && file.contentEquals(sourceContent)) {
                        newId = id;
                        break;
                    }
                }

                if (newId == null) {
                    const source = new SourceFile(sourceContent as string, [], sourceFileName);

                    sourcesMap.set(source.id, source);
                    newId = source.id;
                }

                srcId = newId as number;

                addSource(sourcemaps, srcId);

                sourcemaps.maps.push([offset, srcId, offsets[0], offsets[1]]);
            }
        } else {
            addSource(sourcemaps, srcId);
            sourcemaps.maps.push([offset, srcId, offsets[0], offsets[1]]);
        }
    }
}

/**
 * the line and the column of the generated positions: `[line, column, source, original line, original column]`
 * @param writer the generated css
 * @param maps the positions in the generated css, in ascending order
 */
function generatedPositions(
    writer: Writer,
    maps: Array<[number, number, number, number]>,
): Array<[number, number, number, number, number]> {
    const result: Array<[number, number, number, number, number]> = [];
    const buffer: Uint8Array = writer.buffer;
    let line: number = 1;
    // the position of the byte, and the start of the line, in UTF-16 code units
    let position: number = 0;
    let lineStart: number = 0;
    let index: number = 0;

    for (let i: number = 0; i < writer.length && index < maps.length; i++) {
        const byte: number = buffer[i];

        // continuation byte
        if ((byte & 0xc0) === 0x80) {
            continue;
        }

        while (index < maps.length && maps[index][0] <= position) {
            const [, srcId, ln, col] = maps[index++];

            result.push([line, position - lineStart + 1, srcId, ln, col]);
        }

        // a character encoded with 4 bytes is a surrogate pair
        position += byte >= 0xf0 ? 2 : 1;

        // \n \r \r\n
        if (byte === 0xa || (byte === 0xd && buffer[i + 1] !== 0xa)) {
            line++;
            lineStart = position;
        }
    }

    return result;
}

/**
 * write an interned string: an ascii string is copied from the string table, the string is not created
 * @param arena
 * @param id
 * @param writer
 * @param options the comments options of a raw string (`preserveLicense`, `removeComments`), the options of the parse
 * when it is not set
 */
function writeString(arena: AstArena, id: number, writer: Writer, options?: RenderOptions): void {
    // a raw string that is not read: its range is trimmed to the output with the comments options of the render, the
    // string is not created
    if (arena.isRawString(id)) {
        writer.reserve(arena.rawStringLength(id));

        const written: number = arena.writeRawString(
            id,
            writer.buffer,
            writer.length,
            options?.preserveLicense,
            options === undefined ? undefined : options.removeComments !== false,
        );

        if (written >= 0) {
            writer.length += written;
            return;
        }
    }

    const length: number = arena.stringLength(id);

    if (length === 0) {
        return;
    }

    writer.reserve(length);

    const written: number = arena.copyStringAscii(id, writer.buffer, writer.length);

    if (written >= 0) {
        writer.length += written;
    } else {
        writer.write(arena.resolveString(id));
    }
}

/**
 * true if an interned string contains the start of a comment. the string is not created
 * @param arena
 * @param id
 */
function hasComment(arena: AstArena, id: number): boolean {
    let index: number = arena.stringIndexOf(id, 0x2f);

    if (index === -1) {
        return false;
    }

    for (const length: number = arena.stringLength(id) - 1; index < length; index++) {
        if (arena.stringCodeAt(id, index) === 0x2f && arena.stringCodeAt(id, index + 1) === 0x2a) {
            return true;
        }
    }

    return false;
}

/**
 * a selector or the prelude of an at-rule without the comments that are removed, see {@link stripComments}
 * @param arena
 * @param id string id
 * @param options
 * @param selector
 * @returns null when there is nothing to remove: the string is not created
 */
function withoutComments(arena: AstArena, id: number, options: RenderOptions, selector: boolean): string | null {
    // computed once per string
    return options.removeComments &&
        arena.stringFlagId(id, StringFlag.Comment, (id: number): boolean => hasComment(arena, id))
        ? stripComments(arena.resolveString(id), !!options.preserveLicense, selector)
        : null;
}

/**
 * write a selector or the prelude of an at-rule
 * @param arena
 * @param id string id
 * @param options
 * @param selector
 * @param writer
 * @param raw the prelude is the text of a raw node (see EnumAstNodeStatus.Raw): its comments are removed
 */
function writePrelude(
    arena: AstArena,
    id: number,
    options: RenderOptions,
    selector: boolean,
    writer: Writer,
    raw: boolean = false,
): void {
    const length: number = writer.length;
    const extra: number = writer.extra;

    // a raw string that is not read: its range is trimmed to the output, the separator is removed when it is empty
    if (raw && arena.isRawString(id)) {
        if (!selector) {
            writer.write(options.indent || " ");
        }

        const start: number = writer.length;

        writeString(arena, id, writer, options);

        if (writer.length === start) {
            writer.truncate(length, extra);
        }

        return;
    }

    if (!selector && arena.stringLength(id) > 0) {
        writer.write(options.indent || " ");
    }

    const start: number = writer.length;

    writeString(arena, id, writer);

    if (!options.removeComments || raw) {
        return;
    }

    // the comments are looked up in the bytes that are written: the string is not created
    const buffer: Uint8Array = writer.buffer;

    for (let i: number = start, end: number = writer.length - 1; i < end; i++) {
        if (buffer[i] === 0x2f && buffer[i + 1] === 0x2a) {
            const value: string = stripComments(arena.resolveString(id), !!options.preserveLicense, selector);

            writer.truncate(length, extra);

            // the prelude of an at-rule is separated from its name, unless it only contained comments
            if (value !== "") {
                writer.write(selector ? value : (options.indent || " ") + value);
            }

            return;
        }
    }
}

/**
 * the length of a selector or of the prelude of an at-rule with its separator, see {@link writePrelude}
 * @param arena
 * @param id string id
 * @param options
 * @param selector
 */
function preludeLength(arena: AstArena, id: number, options: RenderOptions, selector: boolean): number {
    const length: number = withoutComments(arena, id, options, selector)?.length ?? arena.stringLength(id);

    return selector || length === 0 ? length : length + (options.indent || " ").length;
}

/**
 * render ast node: the rendered css is written to the writer. nothing is written when the node is rendered as an empty
 * string (removed comments, empty rules, ...)
 * @param arena
 * @param data node id
 * @param options
 * @param sourcemaps
 * @param errors
 * @param reducer
 * @param cache
 * @param writer output
 * @param level
 * @param indents
 *
 * @internal
 */
function renderAstNode(
    arena: AstArena,
    data: AstNode,
    options: RenderOptions,
    sourcemaps: SourceMapRecords | null,
    errors: ErrorDescription[],
    reducer: (acc: string, curr: Token) => string,
    cache: RenderCache,
    writer: Writer,
    level: number = 0,
    indents: string[] = [],
): void {
    if (indents.length < level + 1) {
        indents.push((<string>options.indent).repeat(level));
    }

    if (indents.length < level + 2) {
        indents.push((<string>options.indent).repeat(level + 1));
    }

    const indent: string = indents[level];
    const typ: EnumToken = arena.dataTypes[data];

    switch (typ) {
        case EnumToken.DeclarationNodeType:
            // the converted copy of a declaration that contains an hdr color is rendered before it
            if (arena.flags[data] & EnumAstNodeStatus.HdrColor) {
                const fallback: string | null = renderHdrFallback(arena, data, options, cache);

                if (fallback != null) {
                    writer.write(fallback + ";" + (options.newLine as string) + indent);
                }
            }

            writeString(arena, arena.name[data], writer);
            writer.writeByte(0x3a);
            writer.write(options.indent as string);
            writer.write(
                renderDeclarationValue(arena, data, options.minifyValues as boolean, reducer, !!options.indent),
            );
            return;

        // a statement that is not parsed, kept by a visitor or an `invalid` event handler: its original text
        case EnumToken.RawNodeTokenType:
            writer.write(rawNodeText(arena, data, options, reducer));
            return;

        case EnumToken.CommentNodeType:
        case EnumToken.CDOCOMMNodeType: {
            const id: number = arena.stringValue[data];

            if (arena.stringStartsWith(id, "/*# sourceMappingURL=")) {
                // ignore sourcemap comment
                return;
            }

            // the removed comments are not created
            if (!options.removeComments || (options.preserveLicense && arena.stringStartsWith(id, "/*!"))) {
                writeString(arena, id, writer);
            }

            return;
        }

        case EnumToken.StyleSheetNodeType: {
            const newLine: string = options.newLine as string;
            let empty: boolean = true;
            let mark: number;
            let markExtra: number;
            let start: number;

            for (let node = arena.firstChild[data]; node !== 0; node = arena.nextSibling[node]) {
                mark = writer.length;
                markExtra = writer.extra;

                // the separator is dropped when the node is empty
                if (!empty && newLine !== "") {
                    writer.write(newLine);
                }

                start = writer.length;

                renderAstNode(arena, node, options, sourcemaps, errors, reducer, cache, writer, level, indents);

                if (writer.length === start) {
                    writer.truncate(mark, markExtra);
                    continue;
                }

                // a declaration of the stylesheet, kept by a visitor or an `invalid` event handler
                if (arena.dataTypes[node] === EnumToken.DeclarationNodeType) {
                    writer.writeByte(0x3b);
                }

                empty = false;
            }

            return;
        }

        case EnumToken.AtRuleNodeType:
        case EnumToken.RuleNodeType:
        case EnumToken.KeyframesRuleNodeType:
        case EnumToken.KeyframesAtRuleNodeType: {
            const isAtRule: boolean = typ === EnumToken.AtRuleNodeType || typ === EnumToken.KeyframesAtRuleNodeType;
            // the name and the value are copied from the string table: the strings are not created
            const nameId: number = arena.name[data];
            const valueId: number = arena.stringValue[data];
            const newLine: string = options.newLine as string;
            // start of the node: the node is removed when it has no children
            const start: number = writer.length;
            const startExtra: number = writer.extra;
            const mappings: number = sourcemaps === null ? 0 : sourcemaps.maps.length;

            if (indent.length > 0 && newLine !== "") {
                writer.write(newLine);
            }

            if (indent.length > 0) {
                writer.write(indent);
            }

            if (sourcemaps !== null) {
                updateSourceMap(arena, data, options, cache, sourcemaps, writer.codeLength);
            }

            if (isAtRule) {
                writer.writeByte(0x40);
                writeString(arena, nameId, writer);

                writePrelude(arena, valueId, options, false, writer, (arena.flags[data] & EnumAstNodeStatus.Raw) !== 0);

                if (!(arena.flags[data] & EnumAstNodeStatus.HasChildren)) {
                    // @rule prelude;
                    writer.writeByte(0x3b);
                    return;
                }
            } else {
                writePrelude(arena, nameId, options, true, writer, (arena.flags[data] & EnumAstNodeStatus.Raw) !== 0);
            }

            if (options.indent !== "") {
                writer.write(options.indent as string);
            }

            writer.writeByte(0x7b);

            const indentSub: string = indents[level + 1];
            // the children are written after the prelude
            const body: number = writer.length;

            let str: string;
            let node: AstNode;
            let nodeType: EnumToken;
            let mark: number;
            let childStart: number;
            let recordDeclarationSourceMap: boolean = typ === EnumToken.AtRuleNodeType;
            // the last child ends with a semicolon that is not written yet: it is written before the next child.
            // the semicolon that ends the last child is dropped
            let semicolon: boolean = false;

            for (node = arena.firstChild[data]; node !== 0; node = arena.nextSibling[node]) {
                nodeType = arena.dataTypes[node];

                if (nodeType === EnumToken.DeclarationNodeType && sourcemaps == null) {
                    // fast path: the declaration is written to the buffer
                    if (semicolon) {
                        writer.writeByte(0x3b);
                    }

                    if (newLine !== "") {
                        writer.write(newLine);
                    }

                    if (indentSub !== "") {
                        writer.write(indentSub);
                    }

                    // the converted copy of a declaration that contains an hdr color is written before it
                    if (arena.flags[node] & EnumAstNodeStatus.HdrColor) {
                        const fallback: string | null = renderHdrFallback(arena, node, options, cache);

                        if (fallback != null) {
                            writer.write(fallback + ";" + newLine + indentSub);
                        }
                    }

                    writeDeclaration(arena, node, options, cache, reducer, writer);
                    semicolon = true;
                    continue;
                }

                if (nodeType === EnumToken.CommentNodeType) {
                    const commentId: number = arena.stringValue[node];

                    // the removed comments are not created
                    if (
                        options.removeComments &&
                        (!options.preserveLicense || !arena.stringStartsWith(commentId, "/*!"))
                    ) {
                        continue;
                    }

                    str = arena.resolveString(commentId);
                } else if (nodeType === EnumToken.RawNodeTokenType) {
                    // a statement that is not parsed, kept by a visitor or an `invalid` event handler
                    str = rawNodeText(arena, node, options, reducer);
                } else if (nodeType === EnumToken.DeclarationNodeType) {
                    // the semicolon is not part of the rendered declaration
                    str = renderDeclaration(arena, node, options, cache, reducer);

                    // the converted copy of a declaration that contains an hdr color is rendered before it
                    if (arena.flags[node] & EnumAstNodeStatus.HdrColor) {
                        const fallback: string | null = renderHdrFallback(arena, node, options, cache);

                        if (fallback != null) {
                            str = fallback + ";" + newLine + indentSub + str;
                        }
                    }
                } else {
                    mark = writer.length;

                    if (semicolon) {
                        writer.writeByte(0x3b);
                    }

                    childStart = writer.length;

                    renderAstNode(arena, node, options, sourcemaps, errors, reducer, cache, writer, level + 1, indents);

                    if (writer.length === childStart) {
                        // empty node: the pending semicolon is not written
                        writer.length = mark;
                        continue;
                    }

                    // at-rules without a block ('@layer name;') end with a semicolon
                    semicolon = endsWithSemicolon(arena, node, writer);

                    if (semicolon) {
                        writer.length--;
                    }

                    continue;
                }

                if (str === "") {
                    continue;
                }

                if (semicolon) {
                    writer.writeByte(0x3b);
                }

                if (newLine !== "") {
                    writer.write(newLine);
                }

                if (indentSub !== "") {
                    writer.write(indentSub);
                }

                // if declaration is child of at-rule, then record it
                // .rule {
                //     @media screen {
                //         color: red;
                //     }
                // }
                if (sourcemaps !== null && nodeType === EnumToken.DeclarationNodeType && recordDeclarationSourceMap) {
                    updateSourceMap(arena, node, options, cache, sourcemaps, writer.codeLength);
                }

                writer.write(str);

                if (nodeType === EnumToken.DeclarationNodeType) {
                    semicolon = true;
                } else {
                    // comments
                    semicolon = writer.lastByte() === 0x3b;

                    if (semicolon) {
                        writer.length--;
                    }
                }
            }

            // an empty contents block is kept: `@apply --mixin {}` does not use the default contents of the mixin.
            // an empty mixin or custom function is a definition
            if (
                options.features! & Features.REMOVE_EMPTY_RULES &&
                writer.length === body &&
                !(
                    typ === EnumToken.AtRuleNodeType &&
                    (arena.stringEquals(nameId, "apply") ||
                        arena.stringEquals(nameId, "mixin") ||
                        arena.stringEquals(nameId, "function"))
                )
            ) {
                if (sourcemaps !== null) {
                    sourcemaps.maps.length = mappings;
                }

                writer.truncate(start, startExtra);
                return;
            }

            if (newLine !== "") {
                writer.write(newLine);
            }

            if (indent !== "") {
                writer.write(indent);
            }

            writer.writeByte(0x7d);

            return;
        }

        default:
            return;
    }
}

/**
 * the text of a raw node: its original text, or its tokens when it has no location (a raw node created by a visitor)
 * @param arena
 * @param node
 * @param options
 * @param reducer
 */
function rawNodeText(
    arena: AstArena,
    node: AstNode,
    options: RenderOptions,
    reducer: (acc: string, curr: Token) => string,
): string {
    const text: string = arena.text(node) ?? arena.tokens(node).reduce(reducer, "");
    const last: number = text.charCodeAt(text.length - 1);

    // a statement ends with a semicolon, like a declaration: the semicolon of the last child of a block is dropped.
    // the text of an unterminated comment ends the input
    return text === "" || last === 0x3b || last === 0x7d || text.startsWith("/*") ? text : text + ";";
}

/**
 * true if a rendered child node ends with a semicolon
 * @param arena
 * @param node child node
 * @param writer output, the child node is the last node written, it is not empty
 */
function endsWithSemicolon(arena: AstArena, node: AstNode, writer: Writer): boolean {
    switch (arena.dataTypes[node]) {
        case EnumToken.AtRuleNodeType:
        case EnumToken.KeyframesAtRuleNodeType:
            // '@rule prelude;' or '@rule prelude { ... }'
            return !(arena.flags[node] & EnumAstNodeStatus.HasChildren);

        case EnumToken.RuleNodeType:
        case EnumToken.KeyframesRuleNodeType:
            // '... }'
            return false;

        default:
            // comments: flat strings
            return writer.lastByte() === 0x3b;
    }
}

/**
 * render a list of tokens, a space is added between the tokens that would be merged
 * @param arena
 * @param tokens
 * @param reducer
 * @param beautify the whitespace after `)` is kept, see isTrimmedSpace()
 */
function renderTokenList(
    arena: AstArena,
    tokens: Token[],
    reducer: (acc: string, curr: Token) => string,
    beautify: boolean = false,
): string {
    let result: string = "";
    // the tokens may not be siblings: the arguments of a gradient are moved when they are minified
    let previous: Token = 0;

    for (let i = 0; i < tokens.length; i++) {
        const token: Token = tokens[i];

        if (
            arena.dataTypes[token] === EnumToken.WhitespaceTokenType &&
            isTrimmedSpace(arena, previous, i + 1 < tokens.length ? tokens[i + 1] : 0, !beautify && result.endsWith(")"))
        ) {
            continue;
        }

        result = separateToken(arena, result, reducer(result, token), previous);
        previous = token;
    }

    return result;
}

/**
 * true if a token is `/` or `*`
 * @param arena
 * @param token
 */
function isSlashOrStar(arena: AstArena, token: Token): boolean {
    const type: EnumToken = arena.dataTypes[token];

    if (type === EnumToken.Div || type === EnumToken.Mul) {
        return true;
    }

    if (type !== EnumToken.LiteralTokenType && type !== EnumToken.DelimTokenType) {
        return false;
    }

    const value: string = arena.resolveString(arena.stringValue[token]);

    return value === "/" || value === "*";
}

/**
 * true if the whitespace between two tokens of a value is not rendered. in all the modes, the whitespace before and
 * after `)` is trimmed. in the skip modes (see EnumAstNodeStatus.SourceText), the whitespace is trimmed like the raw
 * values: after `(`, around `,`, `:`, `/`, `*` and the comparisons (`<`, `<=`, `>`, `>=`), before `!important`. the whitespace around `+` and `-` is kept, and
 * between `/` and `*`: it is not a comment
 * @param arena
 * @param previous the token before the whitespace, 0 after `(` or at the start of the value
 * @param next the token after the whitespace, 0 before `)` or at the end of the value
 * @param afterParenthesis the rendered value ends with `)`: the whitespace is trimmed. the whitespace is kept in the custom
 * properties and when the output is beautified
 */
function isTrimmedSpace(arena: AstArena, previous: Token, next: Token, afterParenthesis: boolean): boolean {
    if (next === 0 || (afterParenthesis && previous !== 0)) {
        return true;
    }

    if (
        !(
            (previous !== 0 && arena.flags[previous] & EnumAstNodeStatus.SourceText) ||
            arena.flags[next] & EnumAstNodeStatus.SourceText
        )
    ) {
        return false;
    }

    if (previous === 0) {
        return true;
    }

    const before: EnumToken = arena.dataTypes[previous];
    const after: EnumToken = arena.dataTypes[next];

    if (isSlashOrStar(arena, previous) && isSlashOrStar(arena, next)) {
        return false;
    }

    return (
        before === EnumToken.CommaTokenType ||
        before === EnumToken.ColonTokenType ||
        after === EnumToken.CommaTokenType ||
        after === EnumToken.ColonTokenType ||
        after === EnumToken.ImportantTokenType ||
        isSlashOrStar(arena, previous) ||
        isSlashOrStar(arena, next) ||
        isComparison(before) ||
        isComparison(after)
    );
}

/**
 * true if a token type is the `+` or the `-` of a math function: they are rendered with their spaces
 * @param type
 */
function isAddOrSub(type: EnumToken): boolean {
    return type === EnumToken.Add || type === EnumToken.Sub;
}

/**
 * true if a token is a comparison of a media or a container range: `<`, `<=`, `>`, `>=`, `(400px <= width < 700px)`
 * @param type
 */
function isComparison(type: EnumToken): boolean {
    return (
        type === EnumToken.LtTokenType ||
        type === EnumToken.LteTokenType ||
        type === EnumToken.GtTokenType ||
        type === EnumToken.GteTokenType
    );
}

/**
 * `image(transparent)`, the value of `none` in `light-dark()` of images. the tokens are created when they are rendered,
 * like the converted colors
 * @param arena
 * @param options
 * @param cache
 */
function renderTransparentImage(arena: AstArena, options: RenderOptions, cache: { [key: string]: any }): string {
    const image: Token = arena.createToken(EnumToken.ImageFunctionTokenType, "image");
    const transparent: Token = arena.createToken(EnumToken.ColorTokenType, "transparent");

    arena.colorType[transparent] = ColorType.LIT;
    arena.appendToken(image, transparent);

    return renderValue(arena, image, options, cache);
}

/**
 * true if a token is rendered as a fraction (`10/3`): a fraction token, or a number whose value is a fraction
 * @param arena
 * @param token
 */
function isFractionToken(arena: AstArena, token: Token): boolean {
    return arena.dataTypes[token] === EnumToken.FractionTokenType || arena.hasFraction(token);
}

/**
 * the math functions that are not a calculation context: their arguments are not calculations (`minmax(NaN*1px, 1fr)`
 * is invalid)
 */
const notCalculationFunctions: Set<string> = new Set(["minmax", "repeat", "fit-content"]);

/**
 * where a token is rendered, see {@link renderNonFinite}
 */
const enum CalculationContext {
    /**
     * not in a calculation: `calc()` is added
     */
    None,
    /**
     * an argument of a math function: `calc(NaN*1px)`, `min(1px, NaN*1px)`
     */
    Argument,
    /**
     * an operand of an operator: `calc(2 / (NaN*1px))`
     */
    Operand,
}

/**
 * the calculation context of a token: the math function or the operator that contains it
 * @param arena
 * @param token
 */
function calculationContext(arena: AstArena, token: Token): CalculationContext {
    for (let parent: number = arena.getParent(token); parent !== 0; parent = arena.getParent(parent)) {
        switch (arena.dataTypes[parent]) {
            case EnumToken.ListTokenType:
                continue;
            case EnumToken.BinaryExpressionTokenType:
                return CalculationContext.Operand;
            case EnumToken.MathFunctionTokenType:
                return notCalculationFunctions.has(arena.resolveString(arena.lowerStringId(arena.stringValue[parent])))
                    ? CalculationContext.None
                    : CalculationContext.Argument;
            default:
                return CalculationContext.None;
        }
    }

    return CalculationContext.None;
}

/**
 * true if a zero length or percentage is the basis of `flex` and keeps its unit: a unitless zero that is not preceded
 * by two flex factors is a flex factor (`flex: 1 0%` is not `flex: 1 0`, which sets `flex-shrink: 0`), a percentage
 * is not a length (`flex: 1 1 0%` is not `flex: 1 1 0`)
 * @param arena
 * @param token
 * @param percentage
 */
/**
 * true if the zero of a token keeps its unit in the value of its declaration, see {@link keepsZeroUnit}
 * @param arena
 * @param token
 */
function keepsZeroUnitOf(arena: AstArena, token: Token): boolean {
    const parent: number = arena.getParent(token);

    return (
        arena.dataTypes[parent] === EnumToken.DeclarationNodeType &&
        keepsZeroUnit(arena.resolveString(arena.lowerStringId(arena.name[parent])), arena.dataTypes[token])
    );
}

/**
 * true if the token is the basis of a `flex` declaration: the unit of a zero basis is kept
 */
function isFlexBasis(arena: AstArena, token: Token, percentage: boolean): boolean {
    const parent: number = arena.getParent(token);

    if (
        arena.dataTypes[parent] !== EnumToken.DeclarationNodeType ||
        !arena.stringEqualsIgnoreCase(arena.name[parent], "flex")
    ) {
        return false;
    }

    let numbers: number = 0;

    for (let t: Token = arena.firstToken[parent]; t !== 0 && t !== token; t = arena.nextSibling[t]) {
        if (arena.dataTypes[t] === EnumToken.NumberTokenType) {
            numbers++;
        }
    }

    return percentage || numbers < 2;
}

/**
 * the functions whose angles may be a unitless zero (`<zero>`, CSS Values 4, or `<number>`): the transform functions,
 * `hue-rotate()`, the gradients whose direction or color stops are angles, the hue of a color
 */
const unitlessZeroAngleFunctions: Set<string> = new Set([
    "rotate",
    "rotatex",
    "rotatey",
    "rotatez",
    "rotate3d",
    "skew",
    "skewx",
    "skewy",
    "hue-rotate",
    "linear-gradient",
    "repeating-linear-gradient",
    "conic-gradient",
    "repeating-conic-gradient",
    // `<hue>` is `<number> | <angle>`
    "hsl",
    "hsla",
    "hwb",
    "lch",
    "oklch",
]);

/**
 * true if a zero angle may be a unitless zero: it is an argument of a function that accepts `<zero>` for an angle.
 * `rotate: 0deg`, `offset-rotate: auto 0deg`, `font-style: oblique 0deg` and `ray(0deg)` keep the unit, `rotate(0)`,
 * `hue-rotate(0)` and `linear-gradient(0, red, blue)` are valid
 * @param arena
 * @param token
 */
function isUnitlessZeroAngle(arena: AstArena, token: Token): boolean {
    let parent: number = arena.getParent(token);

    while (parent !== 0 && arena.dataTypes[parent] === EnumToken.ListTokenType) {
        parent = arena.getParent(parent);
    }

    return (
        parent !== 0 &&
        isFunctionType(arena.dataTypes[parent]) &&
        unitlessZeroAngleFunctions.has(arena.resolveString(arena.lowerStringId(arena.stringValue[parent])))
    );
}

/**
 * render a number, a percentage or a dimension that is NaN or infinite: a calculation (`NaN*1px`, `1/0*1rad`), in
 * `calc()` outside of a math function. `NaNpx` and `NaN` are identifiers, not numbers
 * @param arena
 * @param token
 * @param unit the unit, an empty string for a number
 */
function renderNonFinite(arena: AstArena, token: Token, unit: string): string {
    const value: number = arena.numericValue[token];
    const number: string = Number.isNaN(value) ? "NaN" : value > 0 ? "1/0" : "-1/0";
    const result: string = unit === "" ? number : number + "*1" + unit;

    switch (calculationContext(arena, token)) {
        case CalculationContext.Argument:
            return result;
        case CalculationContext.Operand:
            return unit === "" && number === "NaN" ? result : "(" + result + ")";
        default:
            return "calc(" + result + ")";
    }
}

/**
 * render a declaration without memoization: `name:value`, without the semicolon
 * @param arena
 * @param node declaration
 * @param options
 * @param cache
 * @param reducer
 */
function renderDeclarationString(
    arena: AstArena,
    node: AstNode,
    options: RenderOptions,
    cache: RenderCache,
    reducer: (acc: string, curr: Token) => string,
): string {
    if (options.minifyValues && isUnminifiedDeclaration(arena, node)) {
        // override options to avoid minifying values for custom properties
        options = { ...options, minifyValues: false };
        // override the reducer
        reducer = createReducer(arena, options, cache);
    }

    return `${arena.resolveString(arena.name[node])}:${options.indent}${renderDeclarationValue(arena, node, options.minifyValues as boolean, reducer, !!options.indent).trimEnd()}`;
}

/**
 * the keywords that a font family name made of identifiers cannot contain: the css-wide keywords and `default`, the
 * quotes of `"inherit Foo"` are kept
 */
const reservedFontFamilyWords: Set<string> = new Set([
    "default",
    "inherit",
    "initial",
    "revert",
    "revert-layer",
    "unset",
]);

/**
 * the generic families: a font family name that is a generic family is quoted, `"serif"` is not `serif`
 */
const genericFontFamilies: Set<string> = new Set([
    "cursive",
    "emoji",
    "fangsong",
    "fantasy",
    "math",
    "monospace",
    "sans-serif",
    "serif",
    "system-ui",
    "ui-monospace",
    "ui-rounded",
    "ui-sans-serif",
    "ui-serif",
]);

/**
 * true if the quotes of a font family name can be removed: the name is made of identifiers separated by a single space,
 * it is not a generic family and it does not contain an escape or a css-wide keyword
 * @param value the quoted name: `"Segoe UI"`
 */
function isUnquotedFontFamily(value: string): boolean {
    const name: string = value.slice(1, -1);

    return (
        name.length > 0 &&
        !name.includes("\\") &&
        !name.includes('"') &&
        !name.includes("'") &&
        !genericFontFamilies.has(lowercase(name)) &&
        name.split(" ").every((word: string): boolean => isIdent(word) && !reservedFontFamilyWords.has(lowercase(word)))
    );
}

/**
 * the font family names of a `font-family` declaration whose quotes are removed, by token: `"Segoe UI"` is `Segoe UI`. a
 * name is unquoted when it is a family by itself (between commas) made of identifiers separated by a single space. the
 * names that contain an escape, a generic family (`"serif"`), a css-wide keyword (`"inherit Foo"`) or a word that is not an identifier
 * (`"Font 3"`) are kept quoted. null when no name is unquoted
 * @param arena
 * @param node declaration
 */
function unquotedFontFamilies(arena: AstArena, node: AstNode): Map<Token, string> | null {
    let result: Map<Token, string> | null = null;
    // the previous significant token is a comma, or the string is the first token
    let separated: boolean = true;

    for (let token: Token = arena.firstToken[node]; token !== 0; token = arena.nextSibling[token]) {
        const type: EnumToken = arena.dataTypes[token];

        if (type === EnumToken.WhitespaceTokenType || type === EnumToken.CommentTokenType) {
            continue;
        }

        if (type === EnumToken.StringTokenType && separated) {
            let next: Token = arena.nextSibling[token];

            while (
                next !== 0 &&
                (arena.dataTypes[next] === EnumToken.WhitespaceTokenType ||
                    arena.dataTypes[next] === EnumToken.CommentTokenType)
            ) {
                next = arena.nextSibling[next];
            }

            if (
                (next === 0 || arena.dataTypes[next] === EnumToken.CommaTokenType) &&
                // computed once per string
                arena.stringFlag(arena.stringValue[token], StringFlag.UnquotedFontFamily, isUnquotedFontFamily)
            ) {
                (result ??= new Map()).set(token, arena.resolveString(arena.stringValue[token]).slice(1, -1));
            }
        }

        separated = type === EnumToken.CommaTokenType;
    }

    return result;
}

/**
 * true if the value of the declaration is not minified:
 * - the custom properties
 * - the `initial-value` descriptor of `@property`: the value is parsed with the syntax of the registered custom
 *   property, a zero dimension keeps its unit: `0deg` is a valid `<angle>`, `0` is not
 * @param arena
 * @param node declaration
 */
function isUnminifiedDeclaration(arena: AstArena, node: AstNode): boolean {
    return arena.startsWith(node, "nam", "--") || arena.stringEquals(arena.name[node], "initial-value");
}

/**
 * render a declaration of a block: `name:value`, without the semicolon. identical declarations (same name, same value
 * tokens) are rendered once per render
 * @param arena
 * @param node declaration
 * @param options
 * @param cache
 * @param reducer
 */
function renderDeclaration(
    arena: AstArena,
    node: AstNode,
    options: RenderOptions,
    cache: RenderCache,
    reducer: (acc: string, curr: Token) => string,
): string {
    const memo: RenderMemo = getRenderMemo(arena, cache, options);
    // the name is part of the key
    const slot: number = memo.declarations.list(arena, arena.firstToken[node], arena.name[node]);
    // inlined: memo.declarations.get(slot)
    let rendered: string | undefined = memo.declarations.values[slot];

    if (rendered === undefined) {
        rendered = renderDeclarationString(arena, node, options, cache, reducer);
        // inlined: memo.declarations.set(slot, rendered)
        memo.declarations.values[slot] = rendered;
    }

    return rendered;
}

/**
 * the rendered value of a declaration (without the name): rendered once per structure, see {@link RenderMemo}
 * @param arena
 * @param node declaration
 * @param options
 * @param cache
 * @param reducer
 * @param slot the memo slot of the declaration when it has been looked up, -1 otherwise
 */
function declarationValue(
    arena: AstArena,
    node: AstNode,
    options: RenderOptions,
    cache: RenderCache,
    reducer: (acc: string, curr: Token) => string,
    slot: number = -1,
): string {
    const memo: RenderMemo = getRenderMemo(arena, cache, options);

    if (slot === -1) {
        // the name is part of the key
        slot = memo.declarations.list(arena, arena.firstToken[node], arena.name[node]);
    }

    const cached: string | undefined = memo.values[slot];

    if (cached !== undefined) {
        return cached;
    }

    if (options.minifyValues && isUnminifiedDeclaration(arena, node)) {
        // override options to avoid minifying values for custom properties
        options = { ...options, minifyValues: false };
        // override the reducer
        reducer = createReducer(arena, options, cache);
    }

    const value: string = renderDeclarationValue(
        arena,
        node,
        options.minifyValues as boolean,
        reducer,
        !!options.indent,
    ).trimEnd();

    memo.values[slot] = value;
    return value;
}

/**
 * write the value of a declaration, the rendered values are memoized
 */
function writeDeclaration(
    arena: AstArena,
    node: AstNode,
    options: RenderOptions,
    cache: RenderCache,
    reducer: (acc: string, curr: Token) => string,
    writer: Writer,
): void {
    const first: Token = arena.firstToken[node];

    // a raw declaration whose value is not read (see ParseMode.WHITE_SPACE): the value has no memo, its range is
    // written
    if (
        arena.flags[node] & EnumAstNodeStatus.Raw &&
        first !== 0 &&
        arena.nextSibling[first] === 0 &&
        arena.isRawString(arena.stringValue[first])
    ) {
        writeString(arena, arena.name[node], writer);
        writer.writeByte(0x3a);

        if (options.indent !== "") {
            writer.write(options.indent as string);
        }

        writeString(arena, arena.stringValue[first], writer, options);
        return;
    }

    const memo: RenderMemo = getRenderMemo(arena, cache, options);
    // the name is part of the key
    const slot: number = memo.declarations.list(arena, first, arena.name[node]);
    const index: number = slot << 2;

    // an identical declaration is already written to the buffer: its bytes are copied
    if (index < memo.locations.length && memo.locations[index] === writer.id) {
        writer.copy(memo.locations[index + 1], memo.locations[index + 2], memo.locations[index + 3]);
        return;
    }

    const start: number = writer.length;
    const extra: number = writer.extra;
    // the rendered value of an identical declaration, rendered to another buffer (see NodeRenderer)
    const value: string = declarationValue(arena, node, options, cache, reducer, slot);

    // the parts are written directly: `name`, `:`, `indent`, `value`. the name is copied from the string table
    writeString(arena, arena.name[node], writer);
    writer.writeByte(0x3a);

    if (options.indent !== "") {
        writer.write(options.indent as string);
    }

    writer.write(value);
    memo.locate(slot, writer, start, extra);
}

/**
 * the size of a rendered node, computed without rendering it: the declarations are measured from their rendered values
 * (rendered once per structure, see {@link declarationValue}), the layout follows {@link renderAstNode} (no source
 * map). the result is `size * 2 + 1` when the output ends with a semicolon, `size * 2` otherwise (0 when the node
 * renders nothing): no object is allocated
 * @param arena
 * @param data
 * @param options
 * @param reducer
 * @param cache
 * @param level
 */
function nodeSize(
    arena: AstArena,
    data: AstNode,
    options: RenderOptions,
    reducer: (acc: string, curr: Token) => string,
    cache: RenderCache,
    level: number,
): number {
    const optIndent: string = options.indent as string;
    const newLine: string = options.newLine as string;
    const indentLength: number = optIndent.length * level;
    const typ: EnumToken = arena.dataTypes[data];

    switch (typ) {
        case EnumToken.DeclarationNodeType: {
            const value: string = declarationValue(arena, data, options, cache, reducer);
            // the converted copy of a declaration that contains an hdr color is rendered before it
            const fallback: string | null =
                arena.flags[data] & EnumAstNodeStatus.HdrColor ? renderHdrFallback(arena, data, options, cache) : null;

            return (
                ((fallback == null ? 0 : fallback.length + 1 + newLine.length + indentLength) +
                    arena.stringLength(arena.name[data]) +
                    1 +
                    optIndent.length +
                    value.length) *
                    2 +
                (value.endsWith(";") ? 1 : 0)
            );
        }

        case EnumToken.RawNodeTokenType: {
            const text: string = rawNodeText(arena, data, options, reducer);

            return text.length * 2 + (text.endsWith(";") ? 1 : 0);
        }

        case EnumToken.CommentNodeType:
        case EnumToken.CDOCOMMNodeType: {
            const id: number = arena.stringValue[data];

            if (arena.stringStartsWith(id, "/*# sourceMappingURL=")) {
                return 0;
            }

            if (!options.removeComments || (options.preserveLicense && arena.stringStartsWith(id, "/*!"))) {
                const length: number = arena.stringLength(id);

                return length * 2 + (length > 0 && arena.stringCodeAt(id, length - 1) === 0x3b ? 1 : 0);
            }

            return 0;
        }

        case EnumToken.StyleSheetNodeType: {
            let size: number = 0;
            let empty: boolean = true;
            let last: number = 0;

            for (let node = arena.firstChild[data]; node !== 0; node = arena.nextSibling[node]) {
                const child: number = nodeSize(arena, node, options, reducer, cache, level);

                if (child >= 2) {
                    if (!empty) {
                        size += newLine.length;
                    }

                    size += child >> 1;
                    empty = false;
                    last = child & 1;
                }
            }

            return size * 2 + last;
        }

        case EnumToken.AtRuleNodeType:
        case EnumToken.RuleNodeType:
        case EnumToken.KeyframesRuleNodeType:
        case EnumToken.KeyframesAtRuleNodeType: {
            const isAtRule: boolean = typ === EnumToken.AtRuleNodeType || typ === EnumToken.KeyframesAtRuleNodeType;
            const nameId: number = arena.name[data];
            const valueId: number = arena.stringValue[data];
            let size: number = 0;

            if (indentLength > 0 && newLine !== "") {
                size += newLine.length;
            }

            size += indentLength;

            if (isAtRule) {
                size += 1 + arena.stringLength(nameId) + preludeLength(arena, valueId, options, false);

                if (!(arena.flags[data] & EnumAstNodeStatus.HasChildren)) {
                    return (size + 1) * 2 + 1;
                }
            } else {
                size += preludeLength(arena, nameId, options, true);
            }

            size += optIndent.length + 1;

            const indentSubLength: number = optIndent.length * (level + 1);
            let body: number = 0;
            let semicolon: boolean = false;

            for (let node = arena.firstChild[data]; node !== 0; node = arena.nextSibling[node]) {
                const nodeType: EnumToken = arena.dataTypes[node];

                if (nodeType === EnumToken.DeclarationNodeType) {
                    body +=
                        (semicolon ? 1 : 0) +
                        newLine.length +
                        indentSubLength +
                        (nodeSize(arena, node, options, reducer, cache, level + 1) >> 1);
                    semicolon = true;
                } else if (nodeType === EnumToken.CommentNodeType) {
                    const commentId: number = arena.stringValue[node];

                    if (
                        options.removeComments &&
                        (!options.preserveLicense || !arena.stringStartsWith(commentId, "/*!"))
                    ) {
                        continue;
                    }

                    const length: number = arena.stringLength(commentId);

                    if (length > 0) {
                        body += (semicolon ? 1 : 0) + newLine.length + indentSubLength + length;
                        // a trailing semicolon is removed: it is written before the next node
                        semicolon = arena.stringCodeAt(commentId, length - 1) === 0x3b;

                        if (semicolon) {
                            body--;
                        }
                    }
                } else {
                    const child: number = nodeSize(arena, node, options, reducer, cache, level + 1);

                    if (child >= 2) {
                        body += (semicolon ? 1 : 0) + (child >> 1);

                        switch (nodeType) {
                            case EnumToken.AtRuleNodeType:
                            case EnumToken.KeyframesAtRuleNodeType:
                                semicolon = !(arena.flags[node] & EnumAstNodeStatus.HasChildren);
                                break;
                            case EnumToken.RuleNodeType:
                            case EnumToken.KeyframesRuleNodeType:
                                semicolon = false;
                                break;
                            default:
                                semicolon = (child & 1) === 1;
                        }

                        if (semicolon) {
                            body--;
                        }
                    }
                }
            }

            if (
                options.features! & Features.REMOVE_EMPTY_RULES &&
                body === 0 &&
                !(
                    typ === EnumToken.AtRuleNodeType &&
                    (arena.stringEquals(nameId, "apply") ||
                        arena.stringEquals(nameId, "mixin") ||
                        arena.stringEquals(nameId, "function"))
                )
            ) {
                return 0;
            }

            return (size + body + newLine.length + indentLength + 1) * 2;
        }
    }

    return 0;
}

/**
 * render the value tokens of a declaration with the reducer. with minifyValues, the whitespace that is not needed is
 * skipped like {@link filterValues} does, without copying the tokens into an array: the whitespace before
 * `!important` (the token that follows `!important` is not checked), the whitespace after a function and the
 * whitespace around a `/` separator (not in the value of a custom property)
 * @param arena
 * @param node declaration
 * @param minifyValues
 * @param reducer
 * @param beautify the whitespace after a function is kept: `url(a.png) no-repeat`
 */
function renderDeclarationValue(
    arena: AstArena,
    node: AstNode,
    minifyValues: boolean,
    reducer: (acc: string, curr: Token) => string,
    beautify: boolean = false,
): string {
    let rendered: string = "";
    let token: Token = arena.firstToken[node];

    if (!minifyValues) {
        let previous: Token = 0;
        // the value of a custom property is kept as it is written
        const afterParenthesis: boolean = !beautify && !arena.resolveString(arena.name[node]).startsWith("--");

        for (; token !== 0; token = arena.nextSibling[token]) {
            // the whitespace around `)`, and in the skip modes like the raw values, see isTrimmedSpace()
            if (
                arena.dataTypes[token] === EnumToken.WhitespaceTokenType &&
                isTrimmedSpace(arena, previous, arena.nextSibling[token], afterParenthesis && rendered.endsWith(")"))
            ) {
                continue;
            }

            rendered = appendToken(arena, rendered, token, reducer);
            previous = token;
        }

        return rendered;
    }

    const dataTypes: Uint8Array = arena.dataTypes;
    // last kept token, rendered when the next token is kept: a whitespace before !important is dropped
    let pending: Token = 0;
    let check: boolean = true;
    let dropWhitespace: boolean = false;
    // the pending token is a function followed by a whitespace: the whitespace is dropped when the function is rendered
    // with its parentheses. `rgb(255 0 0) solid` is `red solid`, `url(a.png) no-repeat` is `url(a.png)no-repeat`
    let afterFunction: boolean = false;
    const name: string = arena.resolveString(arena.name[node]);
    // the value of a custom property is kept as it is written
    const custom: boolean = name.startsWith("--");
    // a ratio whose denominator is 1 is a number: `aspect-ratio: 3/1` is `aspect-ratio: 3`
    const ratio: boolean = equalsIgnoreCase(name, "aspect-ratio");
    // the denominator that is skipped, see ratio
    let skipUntil: Token = 0;
    // the font family names that are rendered without quotes: `font-family: "Segoe UI"`
    const unquoted: Map<Token, string> | null = equalsIgnoreCase(name, "font-family")
        ? unquotedFontFamilies(arena, node)
        : null;

    if (unquoted !== null) {
        const render = reducer;

        reducer = (acc: string, curr: Token): string => {
            const family: string | undefined = unquoted.get(curr);

            return family === undefined ? render(acc, curr) : acc + family;
        };
    }

    for (; token !== 0; token = arena.nextSibling[token]) {
        const type: EnumToken = dataTypes[token];

        if (skipUntil !== 0) {
            if (token === skipUntil) {
                skipUntil = 0;
            }

            continue;
        }

        if (dropWhitespace) {
            dropWhitespace = false;

            if (type === EnumToken.WhitespaceTokenType) {
                continue;
            }
        }

        if (afterFunction) {
            afterFunction = false;

            // the function is rendered before the whitespace is dropped: a color function may be rendered as a name or
            // a hex color, a math function as a number
            rendered = appendToken(arena, rendered, pending, reducer);
            pending = 0;

            if (rendered.endsWith(")")) {
                continue;
            }
        }

        // the whitespace around a `/` separator is dropped: `aspect-ratio: 16/9`, `font: 12px/1.5 serif`
        if (!custom && isSlash(arena, token)) {
            if (pending !== 0 && dataTypes[pending] === EnumToken.WhitespaceTokenType) {
                pending = 0;
            }

            if (ratio) {
                let denominator: Token = arena.nextSibling[token];

                while (denominator !== 0 && dataTypes[denominator] === EnumToken.WhitespaceTokenType) {
                    denominator = arena.nextSibling[denominator];
                }

                // `3/1` is `3`: the separator and the denominator are skipped
                if (
                    denominator !== 0 &&
                    dataTypes[denominator] === EnumToken.NumberTokenType &&
                    !arena.hasFraction(denominator) &&
                    arena.numericValue[denominator] === 1
                ) {
                    skipUntil = denominator;
                    continue;
                }
            }

            if (pending !== 0) {
                rendered = appendToken(arena, rendered, pending, reducer);
            }

            pending = token;
            dropWhitespace = true;
            continue;
        }

        if (!check) {
            check = true;
        } else if (
            type === EnumToken.ImportantTokenType &&
            pending !== 0 &&
            dataTypes[pending] === EnumToken.WhitespaceTokenType
        ) {
            pending = 0;
            check = false;
        } else if (
            !beautify &&
            isFunctionType(type) &&
            // color keywords and hex colors are not functions
            (type !== EnumToken.ColorTokenType || arena.firstToken[token] !== 0) &&
            !isWildCardType(type) &&
            // `light-dark()` of generic arguments is matched like var(): `light-dark(var(--a), var(--b)) none`
            !isGenericLightDark(arena, token) &&
            arena.nextSibling[token] !== 0 &&
            dataTypes[arena.nextSibling[token]] === EnumToken.WhitespaceTokenType
        ) {
            afterFunction = true;
        }

        if (pending !== 0) {
            rendered = appendToken(arena, rendered, pending, reducer);
        }

        pending = token;
    }

    return pending === 0 ? rendered : appendToken(arena, rendered, pending, reducer);
}

/**
 * shared default arguments of {@link renderValue}: no object is created per call. the cache is only written when
 * a source map is generated, with the cache of {@link doRender}
 */
const defaultRenderOptions: RenderOptions = {};
/**
 * the cache of the calls that do not provide one
 */
const defaultCache: { [key: string]: any } = Object.create(null);

/**
 * reducer of the rendered tokens: comments are removed according to the options
 * @param arena
 * @param options
 * @param cache
 * @param errors
 */
function createReducer(
    arena: AstArena,
    options: RenderOptions,
    cache: { [key: string]: any },
    errors?: ErrorDescription[],
): (acc: string, curr: Token) => string {
    const reducer = (acc: string, curr: Token): string => {
        if (arena.dataTypes[curr] === EnumToken.CommentTokenType && options.removeComments) {
            if (!options.preserveLicense || !arena.resolveString(arena.stringValue[curr]).startsWith("/*!")) {
                return acc;
            }

            return acc + arena.resolveString(arena.stringValue[curr]);
        }

        return acc + renderValue(arena, curr, options, cache, reducer, errors);
    };

    return reducer;
}

/**
 * true if the characters around an offset belong to the same token when the css is parsed: two names (`red` and
 * `solid`), a number and a name or a number (`2` and `auto`, `2` and `.5`)
 * @param value
 * @param offset
 */
export function isFused(value: string, offset: number): boolean {
    const a: number = value.charCodeAt(offset - 1);
    const b: number = value.charCodeAt(offset);
    const digit: boolean = a >= 0x30 && a <= 0x39;

    // `a/**/(b)` is not the function `a(b)`
    return (digit || isNameCode(a)) && (isNameCode(b) || b === 0x5c || b === 0x28 || (digit && b === 0x2e));
}

/**
 * true if a character can be part of a name: a letter, a digit, `-`, `_` or a non ascii character
 * @param code
 */
function isNameCode(code: number): boolean {
    return (
        (code >= 0x61 && code <= 0x7a) ||
        (code >= 0x41 && code <= 0x5a) ||
        (code >= 0x30 && code <= 0x39) ||
        code === 0x2d ||
        code === 0x5f ||
        code >= 0x80
    );
}

/**
 * append a rendered token to a value. a token that is not preceded by a whitespace may be merged with the token that
 * precedes it, when a function is rendered as a name or a number, or when a comment is removed: they are separated by
 * a whitespace. `rgb(255 0 0)solid` is `red solid`, `solid/**\/red` is `solid red`
 * @param arena
 * @param value
 * @param token
 * @param reducer
 */
function appendToken(
    arena: AstArena,
    value: string,
    token: Token,
    reducer: (acc: string, curr: Token) => string,
): string {
    return separateToken(arena, value, reducer(value, token), arena.previousSibling[token]);
}

/**
 * the value to which a token was appended, the token is separated from the value when they are merged, see
 * {@link appendToken}
 * @param arena
 * @param value
 * @param result value and the rendered token
 * @param previous the token that precedes the appended token, or 0
 */
function separateToken(arena: AstArena, value: string, result: string, previous: Token): string {
    // most of the tokens are preceded by a whitespace or a comma: the characters are not read
    if (
        previous === 0 ||
        arena.dataTypes[previous] === EnumToken.WhitespaceTokenType ||
        arena.dataTypes[previous] === EnumToken.CommaTokenType ||
        value.length === 0 ||
        result.length === value.length ||
        !isFused(result, value.length)
    ) {
        return result;
    }

    return value + " " + result.slice(value.length);
}

/**
 * render the tokens of a linked token list, starting at the first token, with the reducer. without a reducer, the
 * comments are handled like {@link createReducer} does: no closure is created
 * @param arena
 * @param first first token of the list
 * @param options
 * @param cache
 * @param reducer
 * @param errors
 */
function renderReduced(
    arena: AstArena,
    first: Token,
    options: RenderOptions,
    cache: { [key: string]: any },
    reducer: null | undefined | ((acc: string, curr: Token) => string),
    errors?: ErrorDescription[],
): string {
    let result: string = "";

    for (let token: Token = first; token !== 0; token = arena.nextSibling[token]) {
        if (reducer != null) {
            result = appendToken(arena, result, token, reducer);
        } else if (arena.dataTypes[token] === EnumToken.CommentTokenType && options.removeComments) {
            if (options.preserveLicense && arena.resolveString(arena.stringValue[token]).startsWith("/*!")) {
                result += arena.resolveString(arena.stringValue[token]);
            }
        } else {
            result = separateToken(
                arena,
                result,
                result + renderValue(arena, token, options, cache, null, errors),
                arena.previousSibling[token],
            );
        }
    }

    return result;
}

/**
 * render the tokens of a linked token list, starting at the first token (no array, no closure)
 * @param arena
 * @param first first token of the list
 * @param options
 * @param cache
 * @param reducer
 * @param errors
 */
function renderList(
    arena: AstArena,
    first: Token,
    options: RenderOptions,
    cache: { [key: string]: any },
    reducer?: null | ((acc: string, curr: Token) => string),
    errors?: ErrorDescription[],
): string {
    let result: string = "";

    for (let token: Token = first; token !== 0; token = arena.nextSibling[token]) {
        result = separateToken(
            arena,
            result,
            result + renderValue(arena, token, options, cache, reducer, errors),
            arena.previousSibling[token],
        );
    }

    return result;
}

/**
 * render the tokens of a field of a structured token, see {@link renderList}
 * @param arena
 * @param token
 * @param field
 * @param options
 * @param cache
 * @param reducer
 * @param errors
 */
function renderField(
    arena: AstArena,
    token: Token,
    field: TokenField,
    options: RenderOptions,
    cache: { [key: string]: any },
    reducer?: null | ((acc: string, curr: Token) => string),
    errors?: ErrorDescription[],
): string {
    const list: number | null = arena.getChildAt(token, field);

    return list == null ? "" : renderList(arena, arena.firstToken[list], options, cache, reducer, errors);
}

/**
 * the media features whose value is a ratio
 */
const ratioFeatures: Set<string> = new Set([
    "aspect-ratio",
    "min-aspect-ratio",
    "max-aspect-ratio",
    "device-aspect-ratio",
    "min-device-aspect-ratio",
    "max-device-aspect-ratio",
]);

/**
 * true if a token is a media feature whose value is a ratio (`aspect-ratio`, `device-aspect-ratio`)
 * @param arena
 * @param token
 */
function isRatioFeature(arena: AstArena, token: Token): boolean {
    return (
        token !== 0 &&
        (arena.dataTypes[token] === EnumToken.MediaFeatureTokenType ||
            arena.dataTypes[token] === EnumToken.IdenTokenType) &&
        ratioFeatures.has(arena.resolveString(arena.lowerStringId(arena.stringValue[token])))
    );
}

/**
 * the tokens of a ratio without the denominators that are 1: `3/1` is `3`, `3 / 1` is `3`
 * @param arena
 * @param tokens
 */
function withoutUnitDenominator(arena: AstArena, tokens: Token[]): Token[] {
    const result: Token[] = [];

    for (let i = 0; i < tokens.length; i++) {
        if (
            arena.dataTypes[tokens[i]] === EnumToken.LiteralTokenType &&
            arena.resolveString(arena.stringValue[tokens[i]]) === "/"
        ) {
            let next: number = i + 1;

            while (next < tokens.length && arena.dataTypes[tokens[next]] === EnumToken.WhitespaceTokenType) {
                next++;
            }

            let previous: number = result.length - 1;

            while (previous >= 0 && arena.dataTypes[result[previous]] === EnumToken.WhitespaceTokenType) {
                previous--;
            }

            if (
                next < tokens.length &&
                previous >= 0 &&
                arena.dataTypes[result[previous]] === EnumToken.NumberTokenType &&
                arena.dataTypes[tokens[next]] === EnumToken.NumberTokenType &&
                !arena.hasFraction(tokens[next]) &&
                arena.numericValue[tokens[next]] === 1
            ) {
                // the whitespace before the separator, the separator and the denominator are dropped
                result.length = previous + 1;
                i = next;
                continue;
            }
        }

        result.push(tokens[i]);
    }

    return result;
}

/**
 * render a field that is a ratio, without its denominator when it is 1, see {@link withoutUnitDenominator}
 * @param arena
 * @param token
 * @param field
 * @param options
 * @param cache
 * @param reducer
 * @param errors
 */
function renderRatioField(
    arena: AstArena,
    token: Token,
    field: TokenField,
    options: RenderOptions,
    cache: { [key: string]: any },
    reducer?: null | ((acc: string, curr: Token) => string),
    errors?: ErrorDescription[],
): string {
    return renderTokenList(
        arena,
        withoutUnitDenominator(arena, arena.fieldTokens(token, field)),
        reducer ?? createReducer(arena, options, cache, errors),
        !!options.indent,
    );
}

/**
 * true if the arguments of a color that contains a wildcard function are known: they are not comma separated, or each
 * comma separated value is a single token and the 3 channels and the alpha are present (a wildcard function may be
 * replaced with several comma separated values). `rgba(var(--rgb), .5)` and `rgb(var(--a), 0, 0)` have unknown
 * arguments
 * @param arena
 * @param token
 */
function hasKnownArguments(arena: AstArena, token: Token): boolean {
    let values: number = 1;
    let tokens: number = 0;
    let commas: number = 0;

    for (let child: Token = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
        const type: EnumToken = arena.dataTypes[child];

        if (type === EnumToken.CommaTokenType) {
            if (tokens !== 1) {
                return false;
            }

            commas++;
            values++;
            tokens = 0;
        } else if (type !== EnumToken.WhitespaceTokenType && type !== EnumToken.CommentTokenType) {
            tokens++;
        }
    }

    return commas === 0 || (tokens === 1 && values === 4);
}

/**
 * render a color token
 * @param arena
 * @param token
 * @param options
 * @param cache
 * @param reducer
 * @param errors
 */
function renderColor(
    arena: AstArena,
    token: Token,
    options: RenderOptions,
    cache: { [key: string]: any },
    reducer?: null | ((acc: string, curr: Token) => string),
    errors?: ErrorDescription[],
): string {
    // the colors converted from the hdr colors are not converted again, see Features.LOWER_HDR_COLORS
    if (options.convertColor !== false && (arena.flags[token] & EnumAstNodeStatus.ColorFallback) === 0) {
        const value: Token | null = convertColor(
            arena,
            token,
            typeof options.convertColor === "number" && ColorType[options.convertColor] != null
                ? options.convertColor
                : typeof options.convertColor === "string"
                  ? (colorTypeOf(options.convertColor) ?? ColorType.HEX)
                  : ColorType.HEX,
        );

        if (value != null) {
            token = value;
        }

        if (arena.colorType[token] === ColorType.HEX || arena.colorType[token] === ColorType.LIT) {
            return reduceHexValue(arena.resolveString(arena.stringValue[token]));
        }
    }

    if (
        arena.colorType[token] === ColorType.SYS ||
        arena.colorType[token] === ColorType.DPSYS ||
        arena.colorType[token] === ColorType.NON_STD
    ) {
        return arena.resolveString(arena.stringValue[token]);
    }

    if (arena.colorType[token] === ColorType.HEX || arena.colorType[token] === ColorType.LIT) {
        return arena.resolveString(arena.stringValue[token]);
    }

    if (arena.firstToken[token] === 0) {
        // rendered like a function (no argument)
        return (
            (arena.resolveString(arena.stringValue[token]) ?? "") +
            "(" +
            renderReduced(arena, arena.firstToken[token], options, cache, reducer, errors) +
            ")"
        );
    }

    // the comma separated arguments of a color that contains a wildcard function are kept when the number of values
    // of `var()` is not known: `rgba(var(--rgb), .5)` is not `rgb(var(--rgb) .5)`. `rgba(0, 0, 0, var(--a))` is
    // `rgb(0 0 0/var(--a))`
    const wildCard: boolean = hasWildCard(arena, token);

    if (wildCard && !hasKnownArguments(arena, token)) {
        return (
            arena.resolveString(arena.stringValue[token]) +
            "(" +
            renderReduced(arena, arena.firstToken[token], options, cache, reducer, errors) +
            ")"
        );
    }

    const fnName: string = arena.resolveString(arena.stringValue[token]);
    const count: number = arena.tokenCount(token);
    const isLegacy: boolean = legacyColorFunctions.has(fnName);
    const hasAlpha: boolean = alphaColorFunctions.has(fnName);
    // the alpha follows the last comma (`rgba(0, 0, 0, var(--a))` is `rgb(0 0 0/var(--a))`), the colors created by
    // the library write the alpha after the channels, without a `/`. the number of values of a substitution function
    // is not known: `rgb(var(--a) 0 0 0)` is not `rgb(var(--a) 0 0/0)`
    const useAlpha: boolean = wildCard
        ? hasAlpha &&
          isLegacy &&
          count === 7 &&
          arena.dataTypes[arena.firstToken[token]] !== EnumToken.CommaTokenType &&
          arena.findToken(token, (arena: AstArena, t: Token) => arena.dataTypes[t] === EnumToken.CommaTokenType) != null
        : (hasAlpha && count === (isLegacy ? 7 : 4)) || ("color" === fnName && count === 5);
    let result: string = "";
    let index: number = 0;

    for (let curr: Token = arena.firstToken[token]; curr !== 0; curr = arena.nextSibling[curr], index++) {
        if (trailingSeparator.test(result)) {
            if (arena.dataTypes[curr] === EnumToken.WhitespaceTokenType) {
                result = result.trimEnd();
                continue;
            }

            result = result.trimStart() + renderValue(arena, curr, options, cache);
            continue;
        }

        if (isLegacy && arena.dataTypes[curr] === EnumToken.CommaTokenType) {
            result = result.trimEnd() + " ";
        } else if (arena.dataTypes[curr] === EnumToken.WhitespaceTokenType) {
            result = result.trimEnd() + " ";
        } else if (
            arena.dataTypes[curr] === EnumToken.CommaTokenType ||
            (arena.dataTypes[curr] === EnumToken.LiteralTokenType &&
                arena.resolveString(arena.stringValue[curr]) === "/")
        ) {
            result = result.trimEnd() + (arena.dataTypes[curr] === EnumToken.CommaTokenType ? "," : "/");
        } else {
            result =
                result.trimEnd() +
                (useAlpha && index === count - 1 ? "/" : " ") +
                renderValue(arena, curr, options, cache);
        }
    }

    return (hasAlpha && fnName.endsWith("a") ? fnName.slice(0, -1) : fnName) + "(" + result.trimStart() + ")";
}

/**
 * render ast token. identical constructs (colors and tokens with sub tokens: functions, parentheses, binary
 * expressions, ...) are rendered once per render, see {@link RenderMemo}
 * @param arena
 * @param token
 * @param options
 * @param cache
 * @param reducer
 * @param errors
 * @private
 */
export function renderValue(
    arena: AstArena,
    token: Token,
    options: RenderOptions = defaultRenderOptions,
    cache: {
        [key: string]: any;
    } = defaultCache,
    reducer?: null | ((acc: string, curr: Token) => string),
    errors?: ErrorDescription[],
): string {
    if (
        (arena.dataTypes[token] === EnumToken.ColorTokenType ||
            arena.firstToken[token] !== 0 ||
            arena.firstChild[token] !== 0) &&
        // a token written as it is in the source: tokens of the same structure may be written differently, `red`, `RED`
        !isWrittenFromSource(arena, token, options)
    ) {
        const memo: RenderMemo = getRenderMemo(arena, cache, options);
        const slot: number = memo.constructs.token(arena, token);
        // inlined: memo.constructs.get(slot)
        let rendered: string | undefined = memo.constructs.values[slot];

        if (rendered === undefined) {
            rendered = renderToken(arena, token, options, cache, reducer, errors);
            // inlined: memo.constructs.set(slot, rendered)
            memo.constructs.values[slot] = rendered;
        }

        return rendered;
    }

    return renderToken(arena, token, options, cache, reducer, errors);
}

/**
 * true if a range of code units is a string ignoring the ascii case: the name of a function in the source
 * @param codes
 * @param start
 * @param end
 * @param value
 */
function equalsCodesIgnoreCase(codes: CodeUnits, start: number, end: number, value: string): boolean {
    if (end - start !== value.length) {
        return false;
    }

    for (let i = 0; i < value.length; i++) {
        const code: number = codes[start + i];
        const expected: number = value.charCodeAt(i);

        if (code !== expected && !(((code | 0x20) === (expected | 0x20)) && (code | 0x20) >= 0x61 && (code | 0x20) <= 0x7a)) {
            return false;
        }
    }

    return true;
}

/**
 * the end of the number at the start of a range of code units: `1.5e2` in `1.5e2px`, `1` in `1em`
 * @param codes
 * @param start
 * @param end
 */
function numberEnd(codes: CodeUnits, start: number, end: number): number {
    const digit = (i: number): boolean => i < end && codes[i] >= 0x30 && codes[i] <= 0x39;
    let i: number = start < end && (codes[start] === 0x2d || codes[start] === 0x2b) ? start + 1 : start;

    while (digit(i)) {
        i++;
    }

    if (i < end && codes[i] === 0x2e && digit(i + 1)) {
        i++;

        while (digit(i)) {
            i++;
        }
    }

    // the exponent: `1e2`, `1E-2`, not `1em`
    if (i < end && (codes[i] | 0x20) === 0x65) {
        const sign: number = i + 1 < end && (codes[i + 1] === 0x2d || codes[i + 1] === 0x2b) ? 1 : 0;

        if (digit(i + 1 + sign)) {
            i += 1 + sign;

            while (digit(i)) {
                i++;
            }
        }
    }

    return i;
}

/**
 * the text of a number without its leading zero: `0.5em` is `.5em`, `-0.5` is `-.5`. the other texts are returned as
 * they are: a name or a string does not start with a digit or a sign followed by a digit
 * @param text the source text of a leaf token
 */
function withoutLeadingZero(text: string): string {
    const sign: number = text.charCodeAt(0) === 0x2d || text.charCodeAt(0) === 0x2b ? 1 : 0;
    const digit: number = text.charCodeAt(sign + 2);

    return text.charCodeAt(sign) === 0x30 && text.charCodeAt(sign + 1) === 0x2e && digit >= 0x30 && digit <= 0x39
        ? text.slice(0, sign) + text.slice(sign + 1)
        : text;
}

/**
 * true if a token may be written as it is in the source, see sourceText(): the flag EnumAstNodeStatus.SourceText, or a
 * color of the input that is not converted (`convertColor: false`)
 * @param arena
 * @param token
 * @param options
 */
function isWrittenFromSource(arena: AstArena, token: Token, options: RenderOptions): boolean {
    const flags: number = arena.flags[token];

    return (
        (flags & EnumAstNodeStatus.SourceText) !== 0 ||
        (arena.dataTypes[token] === EnumToken.ColorTokenType &&
            (flags & EnumAstNodeStatus.HasLocation) !== 0 &&
            !isNamedColor(arena, token) &&
            (options.convertColor === false || options.convertColor === ColorType.NONE))
    );
}

/**
 * true if a color is a name: the named colors, the system colors, the non standard colors. a parsed name is written in
 * lowercase, it is not written from the source with `convertColor: false`: `RED` and `red` are the same value
 * @param arena
 * @param token a color
 */
function isNamedColor(arena: AstArena, token: Token): boolean {
    const type: ColorType = arena.colorType[token];

    return (
        type === ColorType.LIT || type === ColorType.SYS || type === ColorType.DPSYS || type === ColorType.NON_STD
    );
}

/**
 * render ast token, see {@link renderValue}
 * @param arena
 * @param token
 * @param options
 * @param cache
 * @param reducer
 * @param errors
 */
/**
 * the text of a token parsed in a skip mode, as it is written (see EnumAstNodeStatus.SourceText): a leaf token is its
 * source text, a function is its name followed by its arguments. null when the token is rendered from its value: the
 * whitespace, the comments, the openers of the functions and the blocks (`(`, `[`)
 * @param arena
 * @param token
 * @param options
 * @param cache
 * @param reducer
 * @param errors
 */
function sourceText(
    arena: AstArena,
    token: Token,
    options: RenderOptions,
    cache: { [key: string]: any },
    reducer?: null | ((acc: string, curr: Token) => string),
    errors?: ErrorDescription[],
): string | null {
    const type: EnumToken = arena.dataTypes[token];

    if (
        type === EnumToken.WhitespaceTokenType ||
        type === EnumToken.CommentTokenType ||
        // the names of the pseudo-classes are canonical: `:HOVER` is rendered `:hover`, see pseudoNameId()
        type === EnumToken.PseudoClassTokenType ||
        type === EnumToken.PseudoElementTokenType ||
        type === EnumToken.PseudoClassFuncTokenType ||
        isFunctionDefType(type) ||
        // the colors are converted on request, see applySkipModeOptions(). `parseColor: false`: they are kept as they
        // are written
        (type === EnumToken.ColorTokenType &&
            arena.parseSettings.parseColor &&
            options.convertColor !== false &&
            options.convertColor !== ColorType.NONE &&
            options.convertColor != null)
    ) {
        return null;
    }

    if (!(arena.flags[token] & EnumAstNodeStatus.HasLocation)) {
        return null;
    }

    const codes: CodeUnits | undefined = arena.sourceCodes(arena.getSourceId(token));

    if (codes === undefined) {
        return null;
    }

    const start: number = arena.getSpanStart(token);
    const end: number = arena.getSpanEnd(token);

    if (arena.firstToken[token] === 0) {
        // an escape sequence is written as it is: `"\\30"` is not `"0"`. the value of the token is decoded
        for (let i = start; i < end; i++) {
            if (codes[i] === 0x5c) {
                return arena.text(token);
            }
        }

        // the operators are written without the spaces the renderer adds: the whitespace of the source is kept
        if (type === EnumToken.Add) {
            return "+";
        }

        if (type === EnumToken.Sub) {
            return "-";
        }

        // the value of a color is its text: `#FFFFFF`
        if (type === EnumToken.ColorTokenType) {
            return arena.resolveString(arena.stringValue[token]);
        }

        // the other tokens are rendered from their value: it is the text of the source (idents, strings, urls, ...).
        // the number of a numeric token is written as it is, without its leading zero: `0.50PX` is `.50px`. the unit is
        // normalized: `1PX` is `1px`, the case of `Q` is kept
        if (!arena.isNumeric(token)) {
            return null;
        }

        const number: number = numberEnd(codes, start, end);

        if (number === start) {
            return null;
        }

        let text: string = "";

        for (let i = start; i < number; i++) {
            text += String.fromCharCode(codes[i]);
        }

        text = withoutLeadingZero(text);

        if (arena.unit[token] !== 0) {
            return text + arena.resolveString(arena.unit[token]);
        }

        // `%`
        for (let i = number; i < end; i++) {
            text += String.fromCharCode(codes[i]);
        }

        return text;
    }

    // parentheses: `(min-width : 1px)` is `(min-width:1px)`
    if (type === EnumToken.ParensTokenType) {
        return (
            "(" +
            renderTokenList(
                arena,
                arena.tokens(token),
                reducer ?? createReducer(arena, options, cache, errors),
                !!options.indent,
            ) +
            ")"
        );
    }

    // a function: its location is its name, it is followed by `(` in the source. the arguments are rendered
    if (codes[end] !== 0x28) {
        return null;
    }

    const name: string = arena.resolveString(arena.stringValue[token]);

    return (
        // the name of the function is normalized when it is the name of the source: `CALC(` is `calc(`. a renamed
        // function keeps the name of the source
        (equalsCodesIgnoreCase(codes, start, end, name) ? name : (arena.text(token) ?? name)) +
        "(" +
        renderTokenList(
            arena,
            arena.tokens(token),
            reducer ?? createReducer(arena, options, cache, errors),
            // `convertColor: false`: the color may be a custom property value, the whitespace after `)` is kept
            !!options.indent || !(arena.flags[token] & EnumAstNodeStatus.SourceText),
        ) +
        ")"
    );
}

function renderToken(
    arena: AstArena,
    token: Token,
    options: RenderOptions,
    cache: {
        [key: string]: any;
    },
    reducer?: null | ((acc: string, curr: Token) => string),
    errors?: ErrorDescription[],
): string {
    if (
        arena.dataTypes[token] === EnumToken.WhenElseFunctionTokenType &&
        equalsIgnoreCase(arena.resolveString(arena.stringValue[token]), "supports")
    ) {
        // the condition is rendered as it is written: the values are not minified, `light-dark()` is not replaced
        // with its arguments. `supports(color: light-dark(red, red))` is kept
        options = { ...options, minifyValues: false, minify: false, convertColor: false };
        reducer = null;
    }

    options.minifyValues ??= options.minify;

    // the skip modes: a token of the input is rendered as it is written, see EnumAstNodeStatus.SourceText. the values
    // are minified on request (`minifyValues: true`): the token is rendered from its value
    if (!options.minifyValues && arena.flags[token] & EnumAstNodeStatus.SourceText) {
        const text: string | null = sourceText(arena, token, options, cache, reducer, errors);

        if (text !== null) {
            return text;
        }
    }

    // without a reducer, the default reducer (see createReducer()) is used: it is created only when the rendering of
    // a child requires it with other options. the children rendered with the same options create their own

    switch (arena.dataTypes[token]) {
        case EnumToken.UrlFunctionTokenDefType:
        case EnumToken.FunctionTokenDefType:
        case EnumToken.MathFunctionTokenDefType:
        case EnumToken.ImageFunctionTokenDefType:
        case EnumToken.ColorFunctionTokenDefType:
        case EnumToken.TimingFunctionTokenDefType:
        case EnumToken.WhenElseFunctionTokenDefType:
        case EnumToken.SupportsFunctionTokenDefType:
        case EnumToken.TimelineFunctionTokenDefType:
        case EnumToken.GridTemplateFuncTokenDefType:
        case EnumToken.TransformFunctionTokenDefType:
        case EnumToken.ContainerFunctionTokenDefType:
        case EnumToken.PseudoClassFunctionTokenDefType:
        case EnumToken.GeneralEnclosedFunctionTokenDefType:
        case EnumToken.CustomFunctionTokenDefType:
        case EnumToken.WildCardFunctionTokenDefType:
        case EnumToken.AttrFunctionTokenDefType:
            return arena.resolveString(arena.stringValue[token]) + "(";

        case EnumToken.ListToken:
            return renderList(arena, arena.firstToken[token], options, cache);

        case EnumToken.BinaryExpressionTokenType: {
            const op: EnumToken = arena.numericValue[token];
            // inlined: arena.getLeft(token)
            const l: Token = (
                arena.getChildAt(token, TokenField.L) == null ? null : arena.fieldTokens(token, TokenField.L)
            )![0];
            // inlined: arena.getRight(token)
            const r: Token = (
                arena.getChildAt(token, TokenField.R) == null ? null : arena.fieldTokens(token, TokenField.R)
            )![0];

            if (EnumToken.Mul === op || EnumToken.Div === op) {
                let result: string = "";

                if (
                    arena.dataTypes[l] === EnumToken.BinaryExpressionTokenType &&
                    (arena.numericValue[l] === EnumToken.Add || arena.numericValue[l] === EnumToken.Sub)
                ) {
                    result = "(" + renderValue(arena, l, options, cache) + ")";
                } else {
                    result = renderValue(arena, l, options, cache);
                }

                result += op === EnumToken.Mul ? "*" : "/";

                // the right operand is in parentheses when it is a sum, or a product or a fraction divided:
                // `a / (b * c)`, `a / (10 / 3)`
                if (
                    (arena.dataTypes[r] === EnumToken.BinaryExpressionTokenType &&
                        (arena.numericValue[r] === EnumToken.Add ||
                            arena.numericValue[r] === EnumToken.Sub ||
                            op === EnumToken.Div)) ||
                    (op === EnumToken.Div && isFractionToken(arena, r))
                ) {
                    result += "(" + renderValue(arena, r, options, cache) + ")";
                } else {
                    result += renderValue(arena, r, options, cache);
                }

                return result;
            }

            // a sum subtracted is in parentheses: `a - (b + c)`
            return (
                renderValue(arena, l, options, cache) +
                (op === EnumToken.Add ? " + " : " - ") +
                (op === EnumToken.Sub &&
                arena.dataTypes[r] === EnumToken.BinaryExpressionTokenType &&
                (arena.numericValue[r] === EnumToken.Add || arena.numericValue[r] === EnumToken.Sub)
                    ? "(" + renderValue(arena, r, options, cache) + ")"
                    : renderValue(arena, r, options, cache))
            );
        }

        case EnumToken.FractionTokenType: {
            // inlined: arena.numerator(token)
            const numerator: Token = arena.firstChild[token];
            // inlined: arena.denominator(token)
            const denominator: Token = arena.lastChild[token];
            const fraction: string =
                renderValue(arena, numerator, options, cache) + "/" + renderValue(arena, denominator, options, cache);
            const numeratorValue: number = arena.numericValue[numerator];
            const denominatorValue: number = arena.numericValue[denominator];

            if (denominatorValue !== 0) {
                const quotient: number = numeratorValue / denominatorValue;
                const value: string = minifyNumber(quotient);
                const fractionLength: number =
                    minifyNumber(numeratorValue).length + 1 + minifyNumber(denominatorValue).length;

                // the fraction is not rounded: 1/8 is rendered .125, 1/3 is kept
                if (+value === quotient && value.length <= fractionLength) {
                    return value;
                }
            }

            return fraction;
        }

        case EnumToken.Add:
            return " + ";

        case EnumToken.Sub:
            return " - ";

        case EnumToken.UniversalSelectorTokenType:
        case EnumToken.Star:
        case EnumToken.Mul:
            return "*";

        case EnumToken.Div:
            return "/";

        case EnumToken.WrappedValuesTokenType:
            return "{" + renderList(arena, arena.firstToken[token], options, cache) + "}";

        case EnumToken.ColorTokenType:
        case EnumToken.ImageFunctionTokenType: {
            const isColorToken: boolean = arena.dataTypes[token] === EnumToken.ColorTokenType;

            // `convertColor: false`: a color of the input is rendered as it is written, see sourceText()
            if (
                isColorToken &&
                options.hdrFallback == null &&
                // the generic arguments of light-dark() are not colors: `light-dark(var(--a), var(--a))` is `var(--a)`
                arena.colorType[token] !== ColorType.LIGHT_DARK &&
                isWrittenFromSource(arena, token, options)
            ) {
                const text: string | null = sourceText(arena, token, options, cache, reducer, errors);

                if (text !== null) {
                    return text;
                }
            }

            // the converted copy of a declaration is rendered: its hdr colors are converted, see Features.LOWER_HDR_COLORS
            if (options.hdrFallback != null && isColorToken && isHdrColor(arena, token)) {
                const converted: Token | null = lowerColor(arena, token, options.hdrFallback);

                if (converted == null) {
                    return hdrFallbackFailure;
                }

                // the converted color is not converted again
                arena.flags[converted] |= EnumAstNodeStatus.ColorFallback;
                return renderValue(arena, converted, options, cache, reducer, errors);
            }

            const isLightDark: boolean =
                (isColorToken && arena.colorType[token] === ColorType.LIGHT_DARK) ||
                (!isColorToken && equalsIgnoreCase(arena.resolveString(arena.stringValue[token]), "light-dark"));

            // the arguments of the color do not match its syntax: it is rendered as written, it is not converted nor
            // minified. `rgb(300 0 0 / 2 3)` is not `#12c0000`. the colors it contains are not converted either: the
            // origin of `lch(from red l c min(h, 10deg))` is `red`. the reducer renders with its own options: the
            // arguments are rendered without it, the comments are handled the same way, see renderReduced()
            if (isColorToken && isInvalidColor(arena, token)) {
                const keep: boolean = options.convertColor === false;

                return (
                    arena.resolveString(arena.stringValue[token]) +
                    "(" +
                    renderReduced(
                        arena,
                        arena.firstToken[token],
                        keep ? options : { ...options, convertColor: false },
                        cache,
                        keep ? reducer : null,
                        errors,
                    ) +
                    ")"
                );
            }

            if (
                isLightDark ||
                (isColorToken &&
                    arena.firstToken[token] !== 0 &&
                    options.convertColor === false &&
                    arena.tokenCount(token) === 2)
            ) {
                let result: string = "";
                // the rendered arguments
                const values: string[] = [];
                // the arguments can replace light-dark(), see below
                let replaceable: boolean = true;

                for (let curr: Token = arena.firstToken[token]; curr !== 0; curr = arena.nextSibling[curr]) {
                    if (arena.dataTypes[curr] === EnumToken.IdenTokenType) {
                        // the token is updated in place
                        parseColor(arena, curr);
                    }

                    const value: string = renderValue(arena, curr, options, cache);

                    if (
                        arena.dataTypes[curr] !== EnumToken.CommaTokenType &&
                        arena.dataTypes[curr] !== EnumToken.WhitespaceTokenType &&
                        arena.dataTypes[curr] !== EnumToken.CommentTokenType
                    ) {
                        switch (arena.dataTypes[curr]) {
                            case EnumToken.ColorTokenType:
                                // a color, when the colors are converted. `light-dark()` of images is an image
                                values.push(value);
                                replaceable &&= isColor(arena, curr)
                                    ? options.convertColor !== false
                                    : !!options.minifyValues;
                                break;

                            case EnumToken.ImageTokenType:
                                // `none` is `image(transparent)`: `light-dark(none, none)` is `image(#0000)`
                                if (options.minifyValues) {
                                    values.push(renderTransparentImage(arena, options, cache));
                                    break;
                                }

                            case EnumToken.ImageFunctionTokenType:
                            case EnumToken.UrlFunctionTokenType:
                            case EnumToken.WildCardFunctionTokenType:
                            case EnumToken.AttrFunctionTokenType:
                            case EnumToken.CustomFunctionTokenType:
                                // an image or a generic value (`var()`, `env()`, `if()`, `attr()`, `--fn()`), when the
                                // values are minified
                                values.push(value);
                                replaceable &&= !!options.minifyValues;
                                break;

                            case EnumToken.IdenTokenType:
                                // `none` is `image(transparent)`: `light-dark(none, none)` is `image(#0000)`
                                if (options.minifyValues && equalsIgnoreCase(value, "none")) {
                                    values.push(renderTransparentImage(arena, options, cache));
                                    break;
                                }

                            default:
                                values.push(value);
                                replaceable = false;
                        }
                    }

                    result = separateToken(arena, result, result + value, arena.previousSibling[curr]);
                }

                // the arguments of light-dark() resolve to the same value: light-dark() is its first argument.
                // `light-dark(red, #f00)` is `red`, `light-dark(url(a.png), url('a.png'))` is `url(a.png)`,
                // `light-dark(var(--a), var(--a))` is `var(--a)`. the values are not minified in the conditions of
                // `@supports` and `supports()`: `light-dark()` is kept
                if (isLightDark && replaceable && values.length === 2 && values[0] === values[1]) {
                    return values[0];
                }

                return arena.resolveString(arena.stringValue[token]) + "(" + result + ")";
            }

            if (isColorToken) {
                return renderColor(arena, token, options, cache, reducer, errors);
            }
        }

        case EnumToken.UrlFunctionTokenType:
            // a bad url that is not kept: the url is empty, the tokens that follow the bad url are its remnants
            if (
                arena.dataTypes[arena.firstToken[token]] === EnumToken.BadUrlTokenType &&
                arena.flags[arena.firstToken[token]] & EnumAstNodeStatus.Malformed
            ) {
                return "url()";
            }

            if (options.minifyValues && arena.dataTypes[token] === EnumToken.UrlFunctionTokenType) {
                for (let child: Token = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
                    if (arena.dataTypes[child] === EnumToken.StringTokenType) {
                        const val: string = arena.resolveString(arena.stringValue[child]);

                        if (val.slice(1, 5) !== "data:" && urlTokenMatcher.test(val)) {
                            arena.dataTypes[child] = EnumToken.UrlTokenTokenType;
                            // inlined: arena.setStr(child, val.slice(1, -1))
                            arena.stringValue[child] = arena.internString(val.slice(1, -1));
                        }

                        break;
                    }
                }
            }

        case EnumToken.ParensTokenType:
        case EnumToken.FunctionTokenType:
        case EnumToken.MathFunctionTokenType:
            if (options.minifyValues && arena.dataTypes[token] === EnumToken.ImageFunctionTokenType) {
                const slice: Token[] = arena.tokens(token);

                switch (arena.resolveString(arena.stringValue[token])) {
                    case "linear-gradient":
                    case "repeating-linear-gradient":
                        {
                            let i: number;
                            let k: number;
                            let j: number;
                            let key: string;

                            for (i = 0; i < slice.length; i++) {
                                if (
                                    arena.dataTypes[slice[i]] === EnumToken.ColorTokenType ||
                                    arena.dataTypes[slice[i]] === EnumToken.CommaTokenType
                                ) {
                                    break;
                                }

                                if (
                                    arena.dataTypes[slice[i]] === EnumToken.IdenTokenType &&
                                    equalsIgnoreCase(arena.resolveString(arena.stringValue[slice[i]]), "to")
                                ) {
                                    k = i + 1;
                                    while (
                                        k < slice.length &&
                                        (arena.dataTypes[slice[k]] === EnumToken.WhitespaceTokenType ||
                                            arena.dataTypes[slice[k]] === EnumToken.CommentTokenType)
                                    ) {
                                        k++;
                                    }

                                    if (k < slice.length && arena.dataTypes[slice[k]] === EnumToken.IdenTokenType) {
                                        // convert keyword to angle
                                        key = arena.resolveString(arena.lowerStringId(arena.stringValue[slice[k]]));
                                        switch (key) {
                                            case "right":
                                                slice.splice(
                                                    i,
                                                    k - i + 1,
                                                    arena.createToken(EnumToken.AngleTokenType, 90, "deg"),
                                                );
                                                break;
                                            case "left":
                                                slice.splice(
                                                    i,
                                                    k - i + 1,
                                                    arena.createToken(EnumToken.AngleTokenType, 270, "deg"),
                                                );
                                                break;
                                            case "top":
                                            case "bottom":
                                                j = k + 1;

                                                while (
                                                    j < slice.length &&
                                                    (arena.dataTypes[slice[j]] === EnumToken.WhitespaceTokenType ||
                                                        arena.dataTypes[slice[j]] === EnumToken.CommentTokenType)
                                                ) {
                                                    j++;
                                                }

                                                if (
                                                    j < slice.length &&
                                                    arena.dataTypes[slice[j]] !== EnumToken.CommaTokenType
                                                ) {
                                                    i = j - 1;
                                                    break;
                                                }

                                                // https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/gradient/linear-gradient#:~:text=If%20unspecified%2C%20it%20defaults%20to%20to%20bottom
                                                if (key === "bottom") {
                                                    // to bottom -> 180deg is the default angle and will be removed
                                                    while (
                                                        k < slice.length &&
                                                        arena.dataTypes[slice[k]] !== EnumToken.CommaTokenType
                                                    ) {
                                                        k++;
                                                    }

                                                    slice.splice(i, k - i + 1);
                                                    i--;
                                                    continue;
                                                }

                                                slice.splice(
                                                    i,
                                                    k - i + 1,
                                                    arena.createToken(
                                                        EnumToken.AngleTokenType,
                                                        key === "top" ? 0 : 180,
                                                        "deg",
                                                    ),
                                                );
                                                i--;
                                                break;
                                        }
                                    }
                                } else if (arena.dataTypes[slice[i]] === EnumToken.AngleTokenType) {
                                    if ((180 - arena.numericValue[toDegrees(arena, slice[i])]) % 360 === 0) {
                                        k = i + 1;

                                        // while (k < slice.length && arena.dataTypes[slice[k]] !== EnumToken.CommaTokenType) {
                                        //     k++;
                                        // }

                                        slice.splice(i, k - i + 1);
                                    }
                                }
                            }

                            if (arena.dataTypes[slice[i]] === EnumToken.CommaTokenType) {
                                i++;
                                // while (
                                //     i < slice.length &&
                                //     (arena.dataTypes[slice[i]] === EnumToken.WhitespaceTokenType ||
                                //         arena.dataTypes[slice[i]] === EnumToken.CommentTokenType)
                                //) {
                                //     i++;
                                // }
                            }

                            if (arena.dataTypes[slice[i]] === EnumToken.ColorTokenType) {
                                for (const token of reduceColorStops(arena, slice.splice(i, slice.length - i))) {
                                    slice.push(token);
                                }
                            }
                        }

                        break;

                    case "radial-gradient":
                    case "repeating-radial-gradient":
                        {
                            let i: number = 0;

                            // while (
                            //     i < slice.length &&
                            //     (arena.dataTypes[slice[i]] === EnumToken.WhitespaceTokenType ||
                            //         arena.dataTypes[slice[i]] === EnumToken.CommentTokenType)
                            //) {
                            //     i++;
                            // }

                            const positions: Token[] = [];
                            const form: Token[] = [];
                            const size: Token[] = [];
                            const colorSpaceDef: Token[] = [];

                            if (arena.dataTypes[slice[i]] === EnumToken.IdenTokenType) {
                                if (
                                    equalsIgnoreCase(
                                        arena.resolveString(arena.stringValue[slice[i]]),
                                        "farthest-corner",
                                    ) ||
                                    equalsIgnoreCase(arena.resolveString(arena.stringValue[slice[i]]), "ellipse")
                                ) {
                                    i++;
                                } else if (
                                    equalsIgnoreCase(
                                        arena.resolveString(arena.stringValue[slice[i]]),
                                        "closest-side",
                                    ) ||
                                    equalsIgnoreCase(
                                        arena.resolveString(arena.stringValue[slice[i]]),
                                        "closest-corner",
                                    ) ||
                                    equalsIgnoreCase(arena.resolveString(arena.stringValue[slice[i]]), "farthest-side")
                                ) {
                                    size.push(slice[i++]);
                                } else if (
                                    equalsIgnoreCase(arena.resolveString(arena.stringValue[slice[i]]), "circle")
                                ) {
                                    form.push(slice[i++]);
                                }

                                while (
                                    arena.dataTypes[slice[i]] === EnumToken.WhitespaceTokenType ||
                                    arena.dataTypes[slice[i]] === EnumToken.CommentTokenType
                                ) {
                                    i++;
                                }
                            }

                            if (arena.dataTypes[slice[i]] === EnumToken.IdenTokenType) {
                                if (
                                    equalsIgnoreCase(
                                        arena.resolveString(arena.stringValue[slice[i]]),
                                        "farthest-corner",
                                    ) ||
                                    equalsIgnoreCase(arena.resolveString(arena.stringValue[slice[i]]), "ellipse")
                                ) {
                                    i++;
                                } else if (
                                    equalsIgnoreCase(
                                        arena.resolveString(arena.stringValue[slice[i]]),
                                        "closest-side",
                                    ) ||
                                    equalsIgnoreCase(
                                        arena.resolveString(arena.stringValue[slice[i]]),
                                        "closest-corner",
                                    ) ||
                                    equalsIgnoreCase(arena.resolveString(arena.stringValue[slice[i]]), "farthest-side")
                                ) {
                                    size.push(slice[i++]);
                                } else if (
                                    equalsIgnoreCase(arena.resolveString(arena.stringValue[slice[i]]), "circle")
                                ) {
                                    form.push(slice[i++]);
                                }

                                while (
                                    arena.dataTypes[slice[i]] === EnumToken.WhitespaceTokenType ||
                                    arena.dataTypes[slice[i]] === EnumToken.CommentTokenType
                                ) {
                                    i++;
                                }
                            }

                            if (
                                arena.dataTypes[slice[i]] === EnumToken.IdenTokenType &&
                                equalsIgnoreCase(arena.resolveString(arena.stringValue[slice[i]]), "at")
                            ) {
                                i++;
                            }

                            while (
                                arena.dataTypes[slice[i]] === EnumToken.WhitespaceTokenType ||
                                arena.dataTypes[slice[i]] === EnumToken.CommentTokenType
                            ) {
                                i++;
                            }

                            if (
                                arena.dataTypes[slice[i]] === EnumToken.PercentageTokenType ||
                                (arena.dataTypes[slice[i]] === EnumToken.NumberTokenType &&
                                    0 === arena.numericValue[slice[i]]) ||
                                (arena.dataTypes[slice[i]] === EnumToken.IdenTokenType &&
                                    (equalsIgnoreCase(arena.resolveString(arena.stringValue[slice[i]]), "center") ||
                                        equalsIgnoreCase(arena.resolveString(arena.stringValue[slice[i]]), "top") ||
                                        equalsIgnoreCase(arena.resolveString(arena.stringValue[slice[i]]), "bottom") ||
                                        equalsIgnoreCase(arena.resolveString(arena.stringValue[slice[i]]), "left") ||
                                        equalsIgnoreCase(arena.resolveString(arena.stringValue[slice[i]]), "right")))
                            ) {
                                do {
                                    if (
                                        arena.dataTypes[slice[i]] === EnumToken.IdenTokenType &&
                                        "in" === arena.resolveString(arena.stringValue[slice[i]])
                                    ) {
                                        break;
                                    }

                                    positions.push(slice[i]);
                                    i++;
                                } while (i < slice.length && arena.dataTypes[slice[i]] !== EnumToken.CommaTokenType);
                            }

                            while (i < slice.length && arena.dataTypes[slice[i]] !== EnumToken.CommaTokenType) {
                                colorSpaceDef.push(slice[i++]);
                            }

                            if (arena.dataTypes[slice[i]] === EnumToken.CommaTokenType) {
                                i++;
                            }

                            if (positions.length > 0) {
                                let k: number;
                                let position1: string = "";
                                let position2: string = "";

                                for (k = 0; k < positions.length; k++) {
                                    if (arena.dataTypes[positions[k]] === EnumToken.IdenTokenType) {
                                        if (position1.length === 0) {
                                            position1 = arena.resolveString(arena.stringValue[positions[k]]);
                                        } else {
                                            position2 = arena.resolveString(arena.stringValue[positions[k]]);
                                        }
                                    } else if (
                                        arena.dataTypes[positions[k]] === EnumToken.PercentageTokenType ||
                                        arena.dataTypes[positions[k]] === EnumToken.NumberTokenType
                                    ) {
                                        if (position1.length === 0) {
                                            position1 = arena.numericValue[positions[k]] + "%";
                                        } else {
                                            position2 = arena.numericValue[positions[k]] + "%";
                                        }
                                    }

                                    if (position2.length > 0) {
                                        break;
                                    }
                                }

                                if (position1.length > 0) {
                                    let key = `${position1} ${position2}`.trim();

                                    if (
                                        key === "50% 50%" ||
                                        key === "center center" ||
                                        key === "50%" ||
                                        key === "center"
                                    ) {
                                        positions.length = 0;
                                    } else if (
                                        key === "0% 0%" ||
                                        key === "0 0" ||
                                        key === "top left" ||
                                        key === "left top"
                                    ) {
                                        // a single value is centered vertically: both values are kept
                                        positions.splice(
                                            0,
                                            positions.length,
                                            arena.createToken(EnumToken.PercentageTokenType, 0),
                                            arena.createToken(EnumToken.WhitespaceTokenType),
                                            arena.createToken(EnumToken.PercentageTokenType, 0),
                                        );
                                    } else if (
                                        key === "50% 0%" ||
                                        key === "50% 0" ||
                                        key === "center top" ||
                                        key === "top center"
                                    ) {
                                        positions.splice(
                                            0,
                                            positions.length,
                                            arena.createToken(EnumToken.IdenTokenType, "top"),
                                        );
                                    } else if (key === "top right" || key === "right top") {
                                        positions.splice(
                                            0,
                                            positions.length,
                                            arena.createToken(EnumToken.PercentageTokenType, 100),
                                            arena.createToken(EnumToken.WhitespaceTokenType),
                                            arena.createToken(EnumToken.PercentageTokenType, 0),
                                        );
                                    } else if (
                                        key === "0 50%" ||
                                        key === "0% 50%" ||
                                        key === "left center" ||
                                        key === "center left"
                                    ) {
                                        positions.splice(
                                            0,
                                            positions.length,
                                            arena.createToken(EnumToken.IdenTokenType, "left"),
                                        );
                                    } else if (key === "100% 50%" || key === "right center" || key === "center right") {
                                        positions.splice(
                                            0,
                                            positions.length,
                                            arena.createToken(EnumToken.IdenTokenType, "right"),
                                        );
                                    } else if (
                                        key === "0 100%" ||
                                        key === "0% 100%" ||
                                        key === "left bottom" ||
                                        key === "bottom left"
                                    ) {
                                        positions.splice(
                                            0,
                                            positions.length,
                                            arena.createToken(EnumToken.PercentageTokenType, 0),
                                            arena.createToken(EnumToken.WhitespaceTokenType),
                                            arena.createToken(EnumToken.PercentageTokenType, 100),
                                        );
                                    } else if (
                                        key === "50% 100%" ||
                                        key === "center bottom" ||
                                        key === "bottom center"
                                    ) {
                                        positions.splice(
                                            0,
                                            positions.length,
                                            arena.createToken(EnumToken.IdenTokenType, "bottom"),
                                        );
                                    } else if (
                                        key === "100% 100%" ||
                                        key === "right bottom" ||
                                        key === "bottom right"
                                    ) {
                                        positions.splice(
                                            0,
                                            positions.length,
                                            arena.createToken(EnumToken.PercentageTokenType, 100),
                                            arena.createToken(EnumToken.WhitespaceTokenType),
                                            arena.createToken(EnumToken.PercentageTokenType, 100),
                                        );
                                    }
                                }
                            }

                            const result: Token[] = [];

                            if (form.length > 0) {
                                for (const token of form) {
                                    result.push(token);
                                }
                            }

                            if (size.length > 0) {
                                if (result.length > 0) {
                                    result.push(arena.createToken(EnumToken.WhitespaceTokenType));
                                }

                                for (const token of size) {
                                    result.push(token);
                                }
                            }

                            if (positions.length > 0) {
                                if (result.length > 0) {
                                    result.push(arena.createToken(EnumToken.WhitespaceTokenType));
                                }

                                result.push(
                                    arena.createToken(EnumToken.IdenTokenType, "at"),
                                    arena.createToken(EnumToken.WhitespaceTokenType),
                                );

                                for (const token of positions) {
                                    result.push(token);
                                }
                            }

                            if (colorSpaceDef.length > 0) {
                                if (result.length > 0) {
                                    result.push(arena.createToken(EnumToken.WhitespaceTokenType));
                                }

                                for (const token of colorSpaceDef) {
                                    result.push(token);
                                }
                            }

                            if (result.length > 0) {
                                result.push(arena.createToken(EnumToken.CommaTokenType));
                            }

                            for (const token of reduceColorStops(arena, slice.slice(i))) {
                                result.push(token);
                            }

                            slice.length = 0;

                            for (const token of result) {
                                slice.push(token);
                            }
                        }
                        break;

                    case "conic-gradient":
                    case "repeating-conic-gradient":
                        {
                            let i: number = 0;

                            const angles: Token[] = [];
                            const positions: Token[] = [];
                            const colorSpaceDef: Token[] = [];

                            // while (
                            //     i < slice.length &&
                            //     (arena.dataTypes[slice[i]] === EnumToken.WhitespaceTokenType ||
                            //         arena.dataTypes[slice[i]] === EnumToken.CommentTokenType)
                            //) {
                            //     i++;
                            // }

                            if (
                                arena.dataTypes[slice[i]] === EnumToken.IdenTokenType &&
                                equalsIgnoreCase(arena.resolveString(arena.stringValue[slice[i]]), "from")
                            ) {
                                angles.push(slice[i++]);

                                while (
                                    i < slice.length &&
                                    (arena.dataTypes[slice[i]] === EnumToken.WhitespaceTokenType ||
                                        arena.dataTypes[slice[i]] === EnumToken.CommentTokenType)
                                ) {
                                    angles.push(slice[i++]);
                                }

                                if (
                                    (arena.dataTypes[slice[i]] === EnumToken.NumberTokenType ||
                                        arena.dataTypes[slice[i]] === EnumToken.AngleTokenType) &&
                                    0 === arena.numericValue[toDegrees(arena, slice[i])]
                                ) {
                                    angles.length = 0;
                                    i++;
                                } else if (
                                    arena.dataTypes[slice[i]] !== EnumToken.CommaTokenType &&
                                    arena.dataTypes[slice[i]] !== EnumToken.IdenTokenType
                                ) {
                                    angles.push(slice[i++]);
                                }

                                while (
                                    i < slice.length &&
                                    (arena.dataTypes[slice[i]] === EnumToken.WhitespaceTokenType ||
                                        arena.dataTypes[slice[i]] === EnumToken.CommentTokenType)
                                ) {
                                    i++;
                                }
                            }

                            if (
                                arena.dataTypes[slice[i]] === EnumToken.IdenTokenType &&
                                equalsIgnoreCase(arena.resolveString(arena.stringValue[slice[i]]), "at")
                            ) {
                                i++;

                                while (
                                    i < slice.length &&
                                    (arena.dataTypes[slice[i]] === EnumToken.WhitespaceTokenType ||
                                        arena.dataTypes[slice[i]] === EnumToken.CommentTokenType)
                                ) {
                                    i++;
                                }

                                let position1: string = "";
                                let position2: string = "";

                                if (
                                    arena.dataTypes[slice[i]] === EnumToken.IdenTokenType &&
                                    !equalsIgnoreCase("in", arena.resolveString(arena.stringValue[slice[i]]))
                                ) {
                                    position1 = arena.resolveString(arena.stringValue[slice[i]]);
                                    positions.push(slice[i++]);
                                } else if (
                                    arena.dataTypes[slice[i]] === EnumToken.PercentageTokenType ||
                                    arena.dataTypes[slice[i]] === EnumToken.NumberTokenType
                                ) {
                                    position1 = arena.numericValue[slice[i]] + "%";
                                    positions.push(slice[i++]);
                                }

                                while (
                                    i < slice.length &&
                                    (arena.dataTypes[slice[i]] === EnumToken.WhitespaceTokenType ||
                                        arena.dataTypes[slice[i]] === EnumToken.CommentTokenType)
                                ) {
                                    positions.push(slice[i++]);
                                }

                                if (
                                    arena.dataTypes[slice[i]] === EnumToken.IdenTokenType &&
                                    !equalsIgnoreCase("in", arena.resolveString(arena.stringValue[slice[i]]))
                                ) {
                                    position2 = arena.resolveString(arena.stringValue[slice[i]]);
                                    positions.push(slice[i++]);
                                } else if (
                                    arena.dataTypes[slice[i]] === EnumToken.PercentageTokenType ||
                                    arena.dataTypes[slice[i]] === EnumToken.NumberTokenType
                                ) {
                                    position2 = arena.numericValue[slice[i]] + "%";
                                    positions.push(slice[i++]);
                                }

                                while (
                                    i < slice.length &&
                                    (arena.dataTypes[slice[i]] === EnumToken.WhitespaceTokenType ||
                                        arena.dataTypes[slice[i]] === EnumToken.CommentTokenType)
                                ) {
                                    i++;
                                }

                                if (position1.length > 0) {
                                    reducegradientBackgroundPosition(
                                        arena,
                                        positions,
                                        `${position1} ${position2}`.trim(),
                                    );
                                }
                            }

                            while (
                                i < slice.length &&
                                (arena.dataTypes[slice[i]] === EnumToken.WhitespaceTokenType ||
                                    arena.dataTypes[slice[i]] === EnumToken.CommentTokenType)
                            ) {
                                i++;
                            }

                            if (
                                arena.dataTypes[slice[i]] === EnumToken.IdenTokenType &&
                                equalsIgnoreCase("in", arena.resolveString(arena.stringValue[slice[i]]))
                            ) {
                                while (i < slice.length && arena.dataTypes[slice[i]] !== EnumToken.CommaTokenType) {
                                    colorSpaceDef.push(slice[i++]);
                                }
                            }

                            if (arena.dataTypes[slice[i]] === EnumToken.CommaTokenType) {
                                i++;
                            }

                            const result: Token[] = [];

                            if (positions.length > 0) {
                                if (positions.length > 0) {
                                    if (angles.length > 0) {
                                        angles.push(arena.createToken(EnumToken.WhitespaceTokenType));
                                    }

                                    angles.push(
                                        arena.createToken(EnumToken.IdenTokenType, "at"),
                                        arena.createToken(EnumToken.WhitespaceTokenType),
                                    );

                                    for (const position of positions) {
                                        angles.push(position);
                                    }
                                }
                            }

                            if (angles.length > 0) {
                                for (const angle of angles) {
                                    result.push(angle);
                                }
                                result.push(arena.createToken(EnumToken.CommaTokenType));
                            }

                            if (colorSpaceDef.length > 0) {
                                if (colorSpaceDef.length > 0) {
                                    if (result.length > 0) {
                                        result.push(arena.createToken(EnumToken.WhitespaceTokenType));
                                    }

                                    for (const token of colorSpaceDef) {
                                        result.push(token);
                                    }
                                }

                                result.push(arena.createToken(EnumToken.CommaTokenType));
                            }

                            for (const token of reduceConicColorStops(arena, slice.slice(i))) {
                                result.push(token);
                            }

                            slice.length = 0;

                            for (let j = 0; j < result.length; j++) {
                                slice.push(result[j]);
                            }
                        }
                        break;
                }

                // the angles of the gradients may be a unitless zero: the direction and the color stops are created by
                // the minification, they are not attached to the gradient, see isUnitlessZeroAngle()
                if (
                    unitlessZeroAngleFunctions.has(arena.resolveString(arena.lowerStringId(arena.stringValue[token])))
                ) {
                    for (let i = 0; i < slice.length; i++) {
                        if (
                            arena.dataTypes[slice[i]] === EnumToken.AngleTokenType &&
                            arena.numericValue[slice[i]] === 0
                        ) {
                            slice[i] = arena.createToken(EnumToken.NumberTokenType, 0);
                        }
                    }
                }

                return (
                    arena.resolveString(arena.stringValue[token]) +
                    "(" +
                    renderTokenList(
                        arena,
                        slice,
                        reducer ?? createReducer(arena, options, cache, errors),
                        !!options.indent,
                    ) +
                    ")"
                );
            }

        case EnumToken.TimingFunctionTokenType:
        case EnumToken.PseudoClassFuncTokenType:
        case EnumToken.WhenElseFunctionTokenType:
        case EnumToken.TimelineFunctionTokenType:
        case EnumToken.GridTemplateFuncTokenType:
        case EnumToken.SupportsFunctionTokenType:
        case EnumToken.ContainerFunctionTokenType:
        case EnumToken.TransformFunctionTokenType:
        case EnumToken.GeneralEnclosedFunctionTokenType:
        case EnumToken.CustomFunctionTokenType:
        case EnumToken.WildCardFunctionTokenType:
        case EnumToken.AttrFunctionTokenType:
            if (arena.dataTypes[token] === EnumToken.MathFunctionTokenType && arena.tokenCount(token) === 1) {
                // a single argument
                const first: Token = arena.firstToken[token];
                const firstType: EnumToken = arena.dataTypes[first];

                if (
                    firstType !== EnumToken.BinaryExpressionTokenType &&
                    firstType !== EnumToken.FractionTokenType &&
                    firstType !== EnumToken.IdenTokenType &&
                    !arena.hasFraction(first)
                ) {
                    return (
                        arena.resolveString(arena.stringValue[token]) +
                        "(" +
                        renderValue(
                            arena,
                            first,
                            options,
                            cache,
                            // the reducer renders with the options of this token
                            (reducer ??= createReducer(arena, options, cache, errors)),
                        ) +
                        ")"
                    );
                }
            }

            // a media range of a ratio: `(1/1 < aspect-ratio < 3/1)` is `(1 < aspect-ratio < 3)`
            if (
                arena.dataTypes[token] === EnumToken.ParensTokenType &&
                arena.tokens(token).some((child: Token) => isRatioFeature(arena, child))
            ) {
                return (
                    "(" +
                    renderTokenList(
                        arena,
                        withoutUnitDenominator(arena, arena.tokens(token)),
                        reducer ?? createReducer(arena, options, cache, errors),
                        !!options.indent,
                    ) +
                    ")"
                );
            }

            return (
                (arena.resolveString(arena.stringValue[token]) ?? "") +
                "(" +
                renderReduced(arena, arena.firstToken[token], options, cache, reducer, errors) +
                ")"
            );

        case EnumToken.BlockStartTokenType:
            return "{";

        case EnumToken.BlockEndTokenType:
            return "}";

        case EnumToken.StartParensTokenType:
            return "(";

        case EnumToken.DelimTokenType:
        case EnumToken.EqualMatchTokenType:
            return "=";

        case EnumToken.IncludeMatchTokenType:
            return "~=";

        case EnumToken.DashMatchTokenType:
            return "|=";

        case EnumToken.StartMatchTokenType:
            return "^=";

        case EnumToken.EndMatchTokenType:
            return "$=";

        case EnumToken.ContainMatchTokenType:
            return "*=";

        case EnumToken.LtTokenType:
            return "<";

        case EnumToken.LteTokenType:
            return "<=";

        case EnumToken.Tilda:
        case EnumToken.SubsequentSiblingCombinatorTokenType:
            return "~";

        case EnumToken.Plus:
        case EnumToken.NextSiblingCombinatorTokenType:
            return "+";

        case EnumToken.GtTokenType:
        case EnumToken.ChildCombinatorTokenType:
            return ">";

        case EnumToken.GteTokenType:
            return ">=";

        case EnumToken.ColumnCombinatorTokenType:
            return "||";

        case EnumToken.EndParensTokenType:
            return ")";

        case EnumToken.AttrStartTokenType:
            return "[";

        case EnumToken.AttrEndTokenType:
            return "]";

        case EnumToken.WhitespaceTokenType:
            // the skip modes, the values minified on request: `+` and `-` are rendered with their spaces, the whitespace
            // of the source around them is not rendered, see sourceText()
            if (
                options.minifyValues &&
                arena.flags[token] & EnumAstNodeStatus.SourceText &&
                (isAddOrSub(arena.dataTypes[arena.previousSibling[token]]) || isAddOrSub(arena.dataTypes[arena.nextSibling[token]]))
            ) {
                return "";
            }

            return " ";

        case EnumToken.DescendantCombinatorTokenType:
            return " ";

        case EnumToken.ColonTokenType:
            return ":";

        case EnumToken.DoubleColonTokenType:
            return "::";

        case EnumToken.SemiColonTokenType:
            return ";";

        case EnumToken.CommaTokenType:
            return ",";

        case EnumToken.ImportantTokenType:
            return "!important";

        case EnumToken.PipeTokenType:
            return "|";
        // a constant that matches `<image>`: `none` in `light-dark(none, url(a.png))`, `background-image: none`
        case EnumToken.ImageTokenType:
            return arena.resolveString(arena.stringValue[token]);

        case EnumToken.AttrTokenType:
        case EnumToken.IdenListTokenType:
        // the brackets of the line names are not tokens: `[a b]`
        case EnumToken.LineNamesTokenType:
            return "[" + renderReduced(arena, arena.firstToken[token], options, cache, reducer, errors) + "]";

        case EnumToken.TimeTokenType:
        case EnumToken.AngleTokenType:
        case EnumToken.LengthTokenType:
        case EnumToken.DimensionTokenType:
        case EnumToken.FrequencyTokenType:
        case EnumToken.ResolutionTokenType:
        case EnumToken.UserDefinedDimensionTokenType:
            if (!arena.hasFraction(token) && !Number.isFinite(arena.numericValue[token])) {
                return renderNonFinite(arena, token, arena.resolveString(arena.unit[token]));
            }

            let val: string = arena.hasFraction(token)
                ? renderValue(arena, arena.getFraction(token), options, cache)
                : minifyNumber(arena.numericValue[token]);
            let unit: string = arena.resolveString(arena.unit[token]);

            if (arena.dataTypes[token] === EnumToken.AngleTokenType && !val.includes("/")) {
                const angle: number = getAngle(arena, token);

                let v: string;
                let value: string = val + unit;

                for (const u of angleUnits) {
                    if (arena.resolveString(arena.unit[token]) === u) {
                        continue;
                    }

                    switch (u) {
                        case "deg":
                            v = minifyNumber(
                                toPrecisionAngle(angle * 360, anglePrecision, false).toFixed(anglePrecision),
                            );

                            if (v.length + 3 < value.length) {
                                val = v;
                                unit = u;
                                value = v + u;
                            }

                            break;

                        case "turn":
                            v = minifyNumber(toPrecisionAngle(angle, anglePrecision, false).toFixed(anglePrecision));

                            if (v.length + 4 < value.length) {
                                val = v;
                                unit = u;
                                value = v + u;
                            }

                            break;

                        case "rad":
                            v = minifyNumber(
                                toPrecisionAngle(angle * (2 * Math.PI), anglePrecision, false).toFixed(anglePrecision),
                            );

                            if (v.length + 3 < value.length) {
                                val = v;
                                unit = u;
                                value = v + u;
                            }

                            break;

                        case "grad":
                            v = minifyNumber(
                                toPrecisionAngle(angle * 400, anglePrecision, false).toFixed(anglePrecision),
                            );

                            if (v.length + 4 < value.length) {
                                val = v;
                                unit = u;
                                value = v + u;
                            }

                            break;
                    }
                }
            }

            if (val === "0") {
                // in a calculation, the unit and the sign of zero are significant: `calc(0px / 0)`, `calc(1px / -0)`
                if (calculationContext(arena, token) !== CalculationContext.None) {
                    return (Object.is(arena.numericValue[token], -0) ? "-0" : "0") + unit;
                }

                if (arena.dataTypes[token] === EnumToken.TimeTokenType) {
                    return "0s";
                }

                if (arena.dataTypes[token] === EnumToken.FrequencyTokenType) {
                    return "0Hz";
                }

                // @ts-ignore
                if (arena.dataTypes[token] === EnumToken.ResolutionTokenType) {
                    return "0x";
                }

                // a zero angle is not a number, except in some functions: `rotate: 0deg` is not `rotate: 0`
                if (arena.dataTypes[token] === EnumToken.AngleTokenType && !isUnitlessZeroAngle(arena, token)) {
                    return options.minifyValues ? "0deg" : "0" + unit;
                }

                return options.minifyValues && !isFlexBasis(arena, token, false) ? "0" : "0" + unit;
            }

            if (arena.dataTypes[token] === EnumToken.TimeTokenType) {
                if (unit === "ms") {
                    // @ts-ignore
                    const v: string = minifyNumber(val / 1000);

                    if (v.length + 1 <= val.length) {
                        return v + "s";
                    }

                    return val + "ms";
                }

                return val + "s";
            }

            // the shortest unit of a resolution: `192dpi` is `2x`, `dppx` is `x`
            if (arena.dataTypes[token] === EnumToken.ResolutionTokenType && !val.includes("/")) {
                const from: string = lowercase(unit);
                let length: number = val.length + (from === "dppx" ? 1 : unit.length);

                if (from === "dppx") {
                    unit = "x";
                }

                for (const u of resolutionRenderUnits) {
                    const converted: number | null = convertValue(
                        EnumToken.ResolutionTokenType,
                        from,
                        arena.numericValue[token],
                        u,
                    );

                    if (converted !== null && u !== from) {
                        const v: string = minifyNumber(converted);

                        if (v.length + u.length < length) {
                            val = v;
                            unit = u;
                            length = v.length + u.length;
                        }
                    }
                }
            }

            return val.includes("/") ? val.replace("/", unit + "/") : minifyNumber(toPrecisionValue(val)) + unit;

        case EnumToken.FlexTokenType:
        case EnumToken.PercentageTokenType:
            const uni: string = arena.dataTypes[token] === EnumToken.PercentageTokenType ? "%" : "fr";

            if (!arena.hasFraction(token) && !Number.isFinite(arena.numericValue[token])) {
                return renderNonFinite(arena, token, uni);
            }

            const perc: string = arena.hasFraction(token)
                ? renderValue(arena, arena.getFraction(token), options, cache)
                : minifyNumber(arena.numericValue[token]);

            if (perc === "0" && calculationContext(arena, token) !== CalculationContext.None) {
                return (Object.is(arena.numericValue[token], -0) ? "-0" : "0") + uni;
            }

            return options.minifyValues && perc === "0" && !keepsZeroUnitOf(arena, token)
                ? "0"
                : perc.includes("/")
                  ? perc.replace("/", uni + "/")
                  : perc + uni;

        case EnumToken.NumberTokenType:
            if (!arena.hasFraction(token) && !Number.isFinite(arena.numericValue[token])) {
                return renderNonFinite(arena, token, "");
            }

            if (Object.is(arena.numericValue[token], -0) && !arena.hasFraction(token)) {
                return calculationContext(arena, token) === CalculationContext.None ? "0" : "-0";
            }

            return arena.hasFraction(token)
                ? renderValue(arena, arena.getFraction(token), options, cache)
                : arena.flags[token] & EnumAstNodeStatus.HdrPrecision
                  ? minifyHdrNumber(arena.numericValue[token])
                  : minifyNumber(arena.numericValue[token]);

        case EnumToken.InfinityTokenType:
            return "1/0";
        case EnumToken.NegativeInfinityTokenType:
            return "-1/0";

        case EnumToken.NaNTokenType:
            return "NaN";

        case EnumToken.AtRuleTokenType:
            return "@" + arena.resolveString(arena.name[token]);

        case EnumToken.CommentTokenType:
        case EnumToken.CDOCOMMNodeType:
            if (
                options.removeComments &&
                (!options.preserveLicense || !arena.resolveString(arena.stringValue[token]).startsWith("/*!"))
            ) {
                return "";
            }

        case EnumToken.PseudoClassTokenType:
        case EnumToken.PseudoElementTokenType:
            // https://www.w3.org/TR/selectors-4/#single-colon-pseudos
            if (
                arena.dataTypes[token] === EnumToken.PseudoElementTokenType &&
                pseudoElements.includes(arena.resolveString(arena.stringValue[token]).slice(1))
            ) {
                return arena.resolveString(arena.stringValue[token]).slice(1);
            }

        case EnumToken.CssTypeTokenType:
        case EnumToken.UrlTokenTokenType:

        case EnumToken.HashTokenType:
        case EnumToken.IdenTokenType:
        case EnumToken.StringTokenType:
        case EnumToken.LiteralTokenType:
        case EnumToken.UniCodeRange:
        case EnumToken.DashedIdenTokenType:
        case EnumToken.PseudoPageTokenType:
        case EnumToken.ClassSelectorTokenType:
            return arena.resolveString(arena.stringValue[token]);

        case EnumToken.NestingSelectorTokenType:
            return "&";

        case EnumToken.SupportsQueryUnaryConditionTokenType:
        case EnumToken.WhenElseUnaryConditionTokenType:
            return (
                renderValue(arena, arena.field(token, TokenField.L), options, cache, reducer, errors) +
                " " +
                renderField(arena, token, TokenField.R, options, cache, reducer, errors)
            );

        case EnumToken.SupportsQueryConditionTokenType:
        case EnumToken.WhenElseQueryConditionTokenType:
            return (
                renderField(arena, token, TokenField.L, options, cache, reducer, errors) +
                " " +
                renderValue(arena, arena.field(token, TokenField.Op), options, cache, reducer, errors) +
                " " +
                renderField(arena, token, TokenField.R, options, cache, reducer, errors)
            );

        case EnumToken.IfConditionTokenType: {
            return !arena.hasField(token, TokenField.L)
                ? ""
                : renderField(arena, token, TokenField.L, options, cache, reducer, errors) +
                      ":" +
                      (options.indent ?? "") +
                      renderField(arena, token, TokenField.R, options, cache, reducer, errors);
        }

        case EnumToken.IfElseConditionTokenType:
            return (
                renderValue(arena, arena.field(token, TokenField.L), options, cache, reducer, errors) +
                (options.indent ?? "") +
                renderValue(arena, arena.field(token, TokenField.R), options, cache, reducer, errors)
            );

        case EnumToken.DeclarationNodeType:
            return (
                arena.resolveString(arena.name[token]) +
                ":" +
                renderDeclarationValue(
                    arena,
                    token,
                    options.minifyValues as boolean,
                    (acc: string, curr: Token): string =>
                        acc + renderValue(arena, curr, options, cache, reducer, errors),
                    !!options.indent,
                )
            );

        case EnumToken.MediaQueryUnaryFeatureTokenType:
            return (
                renderValue(arena, arena.field(token, TokenField.L), options, cache, reducer, errors) +
                " " +
                renderField(arena, token, TokenField.R, options, cache, reducer, errors)
            );

        case EnumToken.MediaQueryConditionTokenType: {
            const op: Token = arena.field(token, TokenField.Op);
            const opType: EnumToken = arena.dataTypes[op];
            const indent =
                opType === EnumToken.LtTokenType ||
                opType === EnumToken.GtTokenType ||
                opType === EnumToken.ColonTokenType ||
                opType === EnumToken.DelimTokenType ||
                opType === EnumToken.LteTokenType ||
                opType === EnumToken.GteTokenType
                    ? ""
                    : " ";
            // a ratio whose denominator is 1 is a number: `(aspect-ratio: 3/1)` is `(aspect-ratio:3)`
            const ratio: boolean = isRatioFeature(arena, arena.field(token, TokenField.L));

            return (
                renderField(arena, token, TokenField.L, options, cache, reducer, errors) +
                indent +
                renderValue(arena, op, options, cache, reducer, errors) +
                indent +
                (ratio
                    ? renderRatioField(arena, token, TokenField.R, options, cache, reducer, errors)
                    : renderField(arena, token, TokenField.R, options, cache, reducer, errors))
            );
        }

        case EnumToken.MediaRangeQueryTokenType: {
            // a ratio whose denominator is 1 is a number: `(1/1<aspect-ratio<3/1)` is `(1<aspect-ratio<3)`
            const ratio: boolean = isRatioFeature(arena, arena.field(token, TokenField.Val));
            const bound = (field: TokenField): string =>
                ratio
                    ? renderRatioField(arena, token, field, options, cache, reducer, errors)
                    : renderField(arena, token, field, options, cache, reducer, errors);

            return (
                bound(TokenField.L) +
                renderValue(arena, arena.field(token, TokenField.Op), options, cache, reducer, errors) +
                renderField(arena, token, TokenField.Val, options, cache, reducer, errors) +
                renderValue(arena, arena.field(token, TokenField.Op2), options, cache, reducer, errors) +
                bound(TokenField.R)
            );
        }

        case EnumToken.MediaFeatureTokenType:
            return arena.resolveString(arena.stringValue[token]);

        case EnumToken.NotTokenType:
            return "not";

        case EnumToken.OnlyTokenType:
            return "only";
        case EnumToken.AndTokenType:
            return "and";

        case EnumToken.OrTokenType:
            return "or";

        // a bad token is malformed: it is not rendered, unless a visitor or an `invalid` event handler keeps it (its
        // state is changed), its text is rendered as it is
        case EnumToken.BadCommentTokenType:
        case EnumToken.BadCdoTokenType:
        case EnumToken.BadStringTokenType:
        case EnumToken.BadUrlTokenType:
            return arena.flags[token] &
                (EnumAstNodeStatus.Invalid |
                    EnumAstNodeStatus.Malformed |
                    EnumAstNodeStatus.Unparsed |
                    EnumAstNodeStatus.Unknown |
                    EnumAstNodeStatus.Disallowed)
                ? ""
                : arena.resolveString(arena.stringValue[token]);

        case EnumToken.EOFTokenType:
            return "";

        case EnumToken.ComposesSelectorNodeType:
            return `${renderField(arena, token, TokenField.L, options, cache, reducer, errors)}${!arena.hasField(token, TokenField.R) ? "" : " from " + renderValue(arena, arena.field(token, TokenField.R), options, cache, reducer, errors)}`;

        default:
            throw new Error(`Unsupported token type for ${EnumToken[arena.dataTypes[token]]}`);
    }

    // errors?.push({ action: "ignore", message: `render: unexpected token ${JSON.stringify(token, null, 1)}` });
    // return "";
}

/**
 * true if a token is the `/` separator: `16 / 9`, `12px / 1.5`, `rgb(0 0 0 / 50%)`
 * @param arena
 * @param token
 */
function isSlash(arena: AstArena, token: Token): boolean {
    return (
        arena.dataTypes[token] === EnumToken.LiteralTokenType && arena.resolveString(arena.stringValue[token]) === "/"
    );
}

/**
 * Remove whitespace tokens that are not needed
 * @param arena
 * @param values
 *
 * @internal
 */
export function filterValues(arena: AstArena, values: Token[]): Token[] {
    let i: number = 0;

    for (; i < values.length; i++) {
        // the whitespace around a `/` separator is dropped
        if (isSlash(arena, values[i])) {
            if (i > 0 && arena.dataTypes[values[i - 1]] === EnumToken.WhitespaceTokenType) {
                values.splice(i - 1, 1);
                i--;
            }

            if (arena.dataTypes[values[i + 1]] === EnumToken.WhitespaceTokenType) {
                values.splice(i + 1, 1);
            }

            continue;
        }

        if (
            arena.dataTypes[values[i]] === EnumToken.ImportantTokenType &&
            arena.dataTypes[values[i - 1]] === EnumToken.WhitespaceTokenType
        ) {
            values.splice(i - 1, 1);
        } else if (
            isFunctionType(arena.dataTypes[values[i]]) &&
            // color keywords and hex colors are not functions
            (arena.dataTypes[values[i]] !== EnumToken.ColorTokenType || arena.firstToken[values[i]] !== 0) &&
            !isWildCardType(arena.dataTypes[values[i]]) &&
            // `light-dark()` of generic arguments is matched like var(): `light-dark(var(--a), var(--b)) none`
            !isGenericLightDark(arena, values[i]) &&
            arena.dataTypes[values[i + 1]] === EnumToken.WhitespaceTokenType
        ) {
            values.splice(i + 1, 1);
        }
    }

    return values;
}
