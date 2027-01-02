import type {
    AstNode,
    SourceMapObject,
    LoadResult,
    MergedInput,
    ParseInputFileOptions,
    ParseInputOptions,
    ParseInputStreamOptions,
    ParseResult,
    ParserOptions,
    ParserSyncOptions,
    RenderOptions,
    TransformOptions,
    TransformSyncOptions,
} from "./@types/index.d.ts";
import { Readable } from "node:stream";
import { createReadStream } from "node:fs";
import { lstat, readFile } from "node:fs/promises";
import { doParse, doParseSync, dropMergedImports } from "./parser/parse.ts";
import { doRender } from "./printer/render.ts";
import { RenderResult, TransformResult } from "./printer/result.ts";
import { useNativeBuffer } from "./printer/writer.ts";
import { Buffer } from "node:buffer";
import type { AstArena } from "./ast/arena.ts";
import { ModuleScopeEnumOptions, ParseMode } from "./ast/types.ts";
import { createParseInfo, Tokenizer } from "./parser/tokenize.ts";
import { adoptBuffer, checkContentType, type CssInput, DEFAULT_USER_AGENT, isCssInput, responseSize, setStreamSize } from "./parser/input.ts";
import { dirname, matchUrl, resolve } from "./fs/resolve.ts";
import { ResponseType } from "./types.ts";
import { resolve as resolvePath } from "node:path";
import { SourceFile } from "./parser/source.ts";
import { cwd } from "node:process";
import { loadInputSourceMap, parseResult, validateSyncArguments } from "./utils/sync.ts";
import { parseMode, renderFeatures, resolveFeatures } from "./parser/feature-options.ts";

// the rendered css is encoded with the node.js Buffer: faster than TextEncoder.encodeInto()
useNativeBuffer(Buffer);

export type * from "./@types/index.d.ts";
export type * from "./@types/ast.d.ts";
export type * from "./@types/token.d.ts";
export type * from "./@types/parse.d.ts";
export type * from "./@types/validation.d.ts";
export type * from "./@types/walker.d.ts";
export type { AstNode, ParseResult, ParserEvents, ParserOptions, RenderOptions, TransformOptions } from "./@types/index.d.ts";
export { RenderResult, TransformResult } from "./printer/result.ts";

export { minify } from "./ast/minify.ts";
export { parseString } from "./parser/parse.ts";
export { renderValue } from "./printer/render.ts";
export { convertColor } from "./syntax/color/color.ts";
export { hdr1ColorDistance, isHDR1ColorClose, isOkLabClose, okLabDistance } from "./syntax/color/utils/distance.ts";
export { parseDeclarations, CircularImportError } from "./parser/parse.ts";
export type { ParsedDeclarations, ParsedString, ParseStringOptions } from "./parser/parse.ts";
export { Arena, AstArena, TokenField, arenaColumns } from "./ast/arena.ts";
export type { ArenaProperties, ArenaTransferables } from "./ast/arena.ts";
export { AstArenaNode, ARENAID, ARENA } from "./ast/arena-node.ts";
export type { AstArenaNodeInput } from "./ast/arena-node.ts";
export {
    EnumToken,
    ColorType,
    EnumAstNodeStatus,
    ModuleScopeEnumOptions,
    ModuleCaseTransformEnum,
    MergeRulesEnum,
    ParseMode,
    Features,
    WalkerEvent,
    WalkerOptionEnum,
} from "./ast/types.ts";
export { SourceMap } from "./printer/sourcemap.ts";
export type {
    ValidationToken,
    ValidationNumberToken,
    ValidationDimensionToken,
    ValidationValueRangeMatch,
    ValidationDimensionRangeMatch,
    Position,
} from "./validation/parser/types.d.ts";
export { MediaFeatureType, ValidationSyntaxGroupEnum, ValidationTokenEnum } from "./validation/parser/typedef.ts";
export { LOC, hdrColorTypes, hdrConversionColorType } from "./syntax/constants.ts";
export type { CodeUnits } from "./parser/utils/codes.ts";
export type { StringTableData } from "./ast/strings.ts";
export type { CssInput } from "./parser/input.ts";

export { FeatureWalkMode } from "./ast/features/type.ts";
export { dirname, resolve, ResponseType };
export { parseSyntax } from "./validation/parser/parse.ts";
export { isType, matchSyntax } from "./matcher/match.ts";
export { matchDeclaration } from "./matcher/declaration.ts";
export { matchAtRule, matchSelector } from "./matcher/rule.ts";
export { validateSyntax } from "./matcher/validate.ts";
export { addUserSyntax, clearUserSyntax, removeUserSyntax, setUserSyntax } from "./matcher/user.ts";
export { defineMediaFeature, removeMediaFeature } from "./matcher/media.ts";
export type {
    AtRuleMatchResult,
    DeclarationMatchResult,
    MatchResult,
    RuleMatchResult,
    SyntaxValidationResult,
    UserAtRuleSyntax,
    UserMediaFeature,
    UserSyntax,
    UserSyntaxes,
    UserSyntaxNames,
    ValidateSyntaxOptions,
} from "./matcher/type.ts";

/**
 * Version number
 */
export { version } from "./version.ts";

/**
 * the user agent of the requests of the default loader in node: the user agent of the latest release of Firefox, see
 * the `userAgent` parser option
 */
export { DEFAULT_USER_AGENT } from "./parser/input.ts";

/**
 * Load file or url
 * @param url
 * @param currentDirectory
 * @param responseType
 * @param userAgent the user agent of the request of a url, the user agent of the latest release of Firefox by
 * default (`DEFAULT_USER_AGENT`)
 * @throws Error file not found, or a url whose content type is not `text/css` or `text/plain` (`application/json` for
 * `ResponseType.JSON`)
 *
 * ```ts
 * import {load, ResponseType} from '@tbela99/css-parser';
 *
 * const file = 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css';
 * const result = await load(file, '.', ResponseType.ArrayBuffer) as ArrayBuffer;
 * ```
 */
export async function load(
    url: string | { absolute: string; relative: string },
    currentDirectory: string = ".",
    responseType: boolean | ResponseType = false,
    userAgent: string = DEFAULT_USER_AGENT,
): Promise<string | ArrayBuffer | ReadableStream<Uint8Array<ArrayBufferLike>>> {
    const resolved = typeof url === "string" ? resolve(url, currentDirectory) : url;

    if (typeof responseType === "boolean") {
        responseType = responseType ? ResponseType.ReadableStream : ResponseType.Text;
    }

    if (matchUrl.test(resolved.absolute)) {
        return fetch(resolved.absolute, { headers: { "user-agent": userAgent } }).then(
            async (response: Response): Promise<string | ArrayBuffer | ReadableStream<Uint8Array<ArrayBufferLike>>> => {
                if (!response.ok) {
                    throw new Error(`${response.status} ${response.statusText} ${response.url}`);
                }

                checkContentType(response, responseType === ResponseType.JSON);

                if (responseType === ResponseType.ArrayBuffer) {
                    // the buffer belongs to the library: the arena keeps it without a copy
                    return response.arrayBuffer().then(adoptBuffer);
                }

                if (responseType === ResponseType.JSON) {
                    return response.json();
                }

                return responseType === ResponseType.ReadableStream
                    ? // the size of the body: the parser allocates its buffers once
                      setStreamSize(response.body as ReadableStream<Uint8Array<ArrayBuffer>>, responseSize(response))
                    : response.text();
            },
        );
    }

    try {
        const stats = await lstat(resolved.absolute);

        if (stats.isFile()) {
            if (responseType === ResponseType.Text || responseType === ResponseType.JSON) {
                return readFile(resolved.absolute, "utf-8").then((buffer) =>
                    responseType === ResponseType.JSON ? JSON.parse(buffer) : buffer,
                );
            }

            if (responseType === ResponseType.ArrayBuffer) {
                // the buffer of the file, without copy. a buffer that is a part of a larger buffer is copied. it belongs to
                // the library: the arena keeps it without a copy
                return readFile(resolved.absolute).then((buffer) =>
                    adoptBuffer(
                        buffer.byteOffset === 0 && buffer.byteLength === buffer.buffer.byteLength
                            ? (buffer.buffer as ArrayBuffer)
                            : (buffer.buffer.slice(
                                  buffer.byteOffset,
                                  buffer.byteOffset + buffer.byteLength,
                              ) as ArrayBuffer),
                    ),
                );
            }

            // the size of the file: the parser allocates its buffers once
            return setStreamSize(
                Readable.toWeb(
                    createReadStream(resolved.absolute, {
                        encoding: "utf-8",
                        highWaterMark: 64 * 1024,
                    }),
                ) as ReadableStream<Uint8Array>,
                stats.size,
            );
        }
    } catch (error) {}

    throw new Error(`File not found: '${resolved.absolute || url}'`);
}

/**
 * Render the ast tree
 * @param arena
 * @param data
 * @param options
 * @param mapping
 *
 * Example:
 *
 * ```ts
 * import {parse, render, ColorType} from '@tbela99/css-parser';
 *
 * const css = 'body { color: color(from hsl(0 100% 50%) xyz x y z); }';
 * const parseResult = await parse(css);
 *
 * let renderResult = render(parseResult.arena, parseResult.ast);
 * console.log(renderResult.code);
 *
 * // body{color:red}
 *
 * renderResult = render(parseResult.arena, parseResult.ast, {beautify: true, convertColor: ColorType.SRGB});
 * console.log(renderResult.code);
 *
 * // body {
 * //  color: color(srgb 1 0 0)
 * // }
 * ```
 */
export function render(
    arena: AstArena,
    data: AstNode,
    options: RenderOptions = {},
    mapping?: {
        mapping: Record<string, string>;
        importMapping: Record<string, Record<string, string>> | null;
    } | null,
): RenderResult {
    return doRender(
        arena,
        data,
        // the options of the caller are not modified
        { ...options, resolve, dirname, cwd: options.cwd ?? resolvePath() } as RenderOptions,
        mapping,
    );
}

/**
 * Parse CSS string
 * @param stream
 * @param options
 *
 * Example:
 *
 * ```ts
 * import {parseSync} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = parseSync(css);
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 */

export function parseSync(stream: CssInput, options?: ParserSyncOptions): ParseResult;

/**
 * Parse CSS string
 * @param options
 *
 * Parsing a string
 *
 * ```ts
 * import {parseSync} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = parseSync({input: css});
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 */

export function parseSync(options: ParseInputOptions & ParserSyncOptions): ParseResult;

/**
 * Parse CSS
 * @param args
 *
 * Parsing a string
 *
 * ```ts
 * import {parseSync} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = parseSync(css);
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 */

export function parseSync(
    ...args: [CssInput, ParserSyncOptions?] | [options: ParseInputOptions & ParserSyncOptions]
): ParseResult {
    let options: (ParseInputOptions & ParserSyncOptions) | ParserSyncOptions;
    let stream: CssInput;

    if (isCssInput(args[0])) {
        stream = args[0];
        options = args[1] as ParserSyncOptions;
    } else {
        // a promise is not a css input
        validateSyncArguments(args[0] instanceof Promise ? { input: args[0] } : args[0]);

        const { input, ...opt } = args[0] as ParseInputOptions & ParserSyncOptions;

        options = opt;
        // the inputs of an array are merged into the stylesheet of the first input
        [stream, options.inputs] = splitInputs(input, opt.src);
    }

    if (options != null) {
        validateSyncArguments(options);
    }

    // the options of the caller are not modified: they may be reused
    return parseSyncInput(stream, { ...options });
}

/**
 * the first input of an array, and the inputs merged into its stylesheet
 * @param input
 * @param src the file of the inputs
 */
function splitInputs<T extends CssInput | ReadableStream<Uint8Array>>(
    input: T | T[],
    src: string | undefined,
): [T | string, MergedInput[] | undefined] {
    if (!Array.isArray(input)) {
        return [input, undefined];
    }

    return [input[0] ?? "", input.slice(1).map((stream: T): MergedInput => ({ stream, src: src ?? "" }))];
}

/**
 * the default loader of the imported files: {@link load} with the user agent of the options
 * @param userAgent
 */
function defaultLoader(userAgent: string | undefined): typeof load {
    return userAgent == null
        ? load
        : (url, currentDirectory, responseType) => load(url, currentDirectory, responseType, userAgent);
}

/**
 * load a file with the loader of the options
 * @param file
 * @param options
 */
function loadFile(
    file: string,
    options: ParserOptions & { asStream?: boolean },
): Promise<CssInput | ReadableStream<Uint8Array>> {
    return Promise.resolve(
        options.load != null
            ? (options.load as (file: string, currentFile: string, asStream: boolean) => LoadResult)(
                  file,
                  "",
                  options.asStream ?? false,
              )
            : // the default loader loads the file as an ArrayBuffer: the preferred input of the tokenizer
              load(
                  file,
                  "",
                  options.asStream ? ResponseType.ReadableStream : ResponseType.ArrayBuffer,
                  options.userAgent ?? DEFAULT_USER_AGENT,
              ),
    ) as Promise<CssInput | ReadableStream<Uint8Array>>;
}

/**
 * register the parser of {@link AstArena.appendText} and {@link AstArena.appendFile}: the css is parsed with the
 * options of the stylesheet, and its nodes are appended to the stylesheet
 * @param result the stylesheet
 * @param options the options of the stylesheet
 */
function registerAppender(result: ParseResult, options: ParserOptions): void {
    // the arena keeps a copy of the options. the source of the stylesheet is not kept: each css has its own source
    const stored: ParserOptions & { asStream?: boolean } = {
        ...options,
        source: null,
        parseInfo: undefined,
        inputs: undefined,
    };
    // the deprecated options are resolved once: their warnings are not reported again
    resolveFeatures(stored);

    const append = (
        stream: CssInput | ReadableStream<Uint8Array>,
        src: string | undefined,
    ): Promise<ParseResult> => {
        const appendOptions: ParserOptions = { ...stored, src: src ?? stored.src, arena: result.arena };

        return parseStream(stream, appendOptions).then((appended: ParseResult): ParseResult => {
            const arena: AstArena = result.arena;

            // the css follows the rules of the stylesheet: its imports that are not resolved are dropped
            dropMergedImports(arena, appended.ast, appendOptions.source, appended.errors);
            // the parsed nodes are appended to the stylesheet
            arena.moveChildren(appended.ast, result.ast);
            arena.release(appended.ast);

            return Object.assign(appended, { ast: result.ast });
        });
    };

    result.arena.appender = {
        text: (input: CssInput | ReadableStream<Uint8Array>): Promise<ParseResult> => append(input, undefined),
        file: (file: string): Promise<ParseResult> =>
            loadFile(file, stored).then((stream: CssInput | ReadableStream<Uint8Array>) => append(stream, file)),
    };
}

/**
 * parse a css input. the options belong to the call: they are modified (source, parse info, ...)
 * @param stream
 * @param options
 */
function parseSyncInput(stream: CssInput, options: ParserSyncOptions): ParseResult {
    const result: ParseResult = parseSyncStream(stream, options);

    // arena.appendText() and arena.appendFile() parse with the same options
    registerAppender(result, options as ParserOptions);
    return result;
}

/**
 * parse a css input, see {@link parseSyncInput}
 * @param stream
 * @param options
 */
function parseSyncStream(stream: CssInput, options: ParserSyncOptions): ParseResult {
    options.src ??= "";
    options.sourcesMap ??= new Map();

    Object.assign(options, {
        resolve,
        dirname,
        cwd: options.cwd ?? cwd(),
    });

    options.src = resolve(options.src!, options.cwd).relative;
    // the inputs merged into the stylesheet
    options.inputs = options.inputs?.map(
        (input: MergedInput): MergedInput => ({
            stream: input.stream,
            src: resolve(input.src, options.cwd as string).relative,
        }),
    );

    if (options.source == null) {
        const source = new SourceFile(typeof stream === "string" ? stream : "", [], options.src);
        options.sourcesMap.set(source.id, source);
        options.source = source;
    }

    options.parseInfo = createParseInfo(stream, options.source);

    const result = doParseSync(new Tokenizer(options.parseInfo), options) as ParseResult;
    return options.module == null ? result : parseResult(result, options);
}

/**
 * Transform CSS
 * @param css
 * @param options
 *
 *
 * ```ts
 * import {transformSync} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = transformSync(css, {beautify: true});
 * console.log(result.code);
 * ```
 *
 */
export function transformSync(css: CssInput, options?: TransformSyncOptions): TransformResult;

/**
 * Transform CSS
 * @param options
 *
 * ```ts
 * import {transformSync} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = transformSync({input: css, beautify: true});
 * console.log(result.code);
 * ```
 *
 */
export function transformSync(options: ParseInputOptions & TransformSyncOptions): TransformResult;

/**
 * Transform CSS
 *
 * ```ts
 * import {transformSync} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = transformSync(css);
 * console.log(result.code);
 * ```
 *
 * @param args
 */
export function transformSync(
    ...args: [CssInput, TransformSyncOptions?] | [ParseInputOptions & TransformSyncOptions]
): TransformResult {
    let options: (ParseInputStreamOptions & TransformSyncOptions) | TransformSyncOptions;
    let stream: CssInput;

    if (isCssInput(args[0])) {
        stream = args[0];
        options = args[1] as ParserSyncOptions;
    } else {
        // a promise is not a css input
        validateSyncArguments(args[0] instanceof Promise ? { input: args[0] } : args[0]);

        const { input, ...opt } = args[0] as ParseInputOptions & TransformOptions;

        // @ts-ignore
        options = opt;
        // the inputs of an array are merged into the stylesheet of the first input
        [stream, options.inputs] = splitInputs(input, opt.src);
    }

    if (options != null) {
        validateSyncArguments(options);
    }

    // the options of the caller are not modified: they may be reused
    options = { ...options };

    // the fast mode and the white space mode set the default value of minify (see fastModeOptions, skipModeOptions)
    if (options.minify == null && parseMode(options) === ParseMode.DEFAULT) {
        options.minify = true;
    }

    const startTime: number = performance.now();
    const parseResult: ParseResult = parseSyncInput(stream, options);

    let mapping: Record<string, string> | null = null;
    let importMapping: Record<string, Record<string, string>> | null = null;

    if (
        (typeof options.module === "number" && options.module & ModuleScopeEnumOptions.ICSS) ||
        (typeof options.module === "object" &&
            typeof options.module.scoped === "number" &&
            options.module.scoped & ModuleScopeEnumOptions.ICSS)
    ) {
        mapping = parseResult.mapping as Record<string, string>;
        importMapping = parseResult.importMapping as Record<string, Record<string, string>>;
    }

    // ast already expanded by parse
    const rendered: RenderResult = render(
        parseResult.arena,
        parseResult.ast,
        renderFeatures(options),
        mapping != null ? { mapping, importMapping } : null,
    );

    return new TransformResult(parseResult, rendered, {
        bytesOut: RenderResult.codeLength(rendered),
        ...parseResult.stats,
        render: rendered.stats.total,
        total: `${(performance.now() - startTime).toFixed(2)}ms`,
    });
}

/**
 * Parse CSS
 * @param stream
 * @param options
 *
 * Example:
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = await parse(css);
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * parsing a ReadableStream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 * import {Readable} from "node:stream";
 *
 * // usage: node index.ts < styles.css or cat styles.css | node index.ts
 *
 * const readableStream = Readable.toWeb(process.stdin);
 * const result = await parse(readableStream);
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * Parsing a file as a ReadableStream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const response = await fetch('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css');
 * const result = await parse(response.body);
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 */

export async function parse(
    stream: CssInput | ReadableStream<Uint8Array>,
    options?: ParserOptions,
): Promise<ParseResult>;

/**
 * Parse CSS
 * @param options
 *
 * @throws Error file not found, or a url whose content type is not `text/css` or `text/plain` (`application/json` for
 * `ResponseType.JSON`)
 *
 * Parsing a file
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const file = 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css';
 * // css file or url
 * const result = await parse({file});
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * Parsing a file as stream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const file = 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css';
 * const result = await parse({file, asStream: true});
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 */

export async function parse(options: ParseInputFileOptions & ParserOptions): Promise<ParseResult>;

/**
 * Parse CSS
 * @param options
 *
 * Parsing a string
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = await parse({input:css});
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * Parsing a Readable stream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 * import {Readable} from "node:stream";
 *
 * const readableStream = Readable.toWeb(process.stdin);
 * const result = await parse({input: readableStream});
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * Parsing a file as a ReadableStream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const response = await fetch('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css');
 * const result = await parse({input: response.body});
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 */

export async function parse(options: ParseInputStreamOptions & ParserOptions): Promise<ParseResult>;

/**
 * Parse CSS
 * @param args
 *
 * @throws Error file not found, or a url whose content type is not `text/css` or `text/plain` (`application/json` for
 * `ResponseType.JSON`)
 *
 * Parsing a string
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = await parse(css);
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * Parsing a Readable stream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 * import {Readable} from "node:stream";
 *
 * // usage: node index.ts < styles.css or cat styles.css | node index.ts
 *
 * const readableStream = Readable.toWeb(process.stdin);
 * const result = await parse(readableStream);
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * Parsing a file as a ReadableStream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const response = await fetch('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css');
 * const result = await parse(response.body);
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 */

export async function parse(
    ...args:
        | [stream: CssInput | ReadableStream<Uint8Array>, options?: ParserOptions]
        | [options: (ParseInputFileOptions | ParseInputStreamOptions) & ParserOptions]
): Promise<ParseResult> {
    let options: ((ParseInputFileOptions | ParseInputStreamOptions) & ParserOptions) | ParserOptions;
    let stream: CssInput | ReadableStream<Uint8Array>;

    if (isCssInput(args[0]) || args[0] instanceof ReadableStream) {
        stream = args[0];
        options = args[1] as ParserOptions;
    } else {
        // @ts-expect-error
        const { file, input, ...opt } = args[0] as (ParseInputFileOptions | ParseInputStreamOptions) & ParserOptions;

        options = opt;
        if (file != null) {
            const files: string[] = Array.isArray(file) ? file : [file];

            // the files of an array are loaded concurrently, they are merged into the stylesheet of the first file
            return Promise.all(files.map((file: string) => loadFile(file, options as ParseInputFileOptions & ParserOptions))).then(
                (streams: Array<CssInput | ReadableStream<Uint8Array>>) =>
                    parse(streams[0] ?? "", {
                        src: files[0],
                        ...options,
                        inputs: streams.slice(1).map((stream, index: number): MergedInput => ({ stream, src: files[index + 1] })),
                    }),
            );
        } else {
            // the inputs of an array are merged into the stylesheet of the first input
            [stream, options.inputs] = splitInputs(input, options.src);
        }
    }

    // the options of the caller are not modified: they may be reused
    return parseInput(stream, { ...options });
}

/**
 * parse a css input. the options belong to the call: they are modified (source, parse info, ...)
 * @param stream
 * @param options
 */
async function parseInput(stream: CssInput | ReadableStream<Uint8Array>, options: ParserOptions): Promise<ParseResult> {
    return parseStream(stream, options).then((result: ParseResult): ParseResult => {
        // arena.appendText() and arena.appendFile() parse with the same options
        registerAppender(result, options);
        return result;
    });
}

/**
 * parse a css input, see {@link parseInput}
 * @param stream
 * @param options
 */
async function parseStream(stream: CssInput | ReadableStream<Uint8Array>, options: ParserOptions): Promise<ParseResult> {
    options.src ??= "";
    options.sourcesMap ??= new Map();

    Object.assign(options, {
        // a custom loader is used to load the imported files
        load: options.load ?? defaultLoader(options.userAgent),
        resolve,
        dirname,
        cwd: options.cwd ?? cwd(),
    });

    options.src = resolve(options.src!, options.cwd).relative;
    // the inputs merged into the stylesheet
    options.inputs = options.inputs?.map(
        (input: MergedInput): MergedInput => ({
            stream: input.stream,
            src: resolve(input.src, options.cwd as string).relative,
        }),
    );

    if (options.source == null) {
        const source = new SourceFile(typeof stream === "string" ? stream : "", [], options.src);
        options.sourcesMap.set(source.id, source);
        options.source = source;
    }

    options.parseInfo = createParseInfo(stream, options.source);

    return doParse(
        stream instanceof ReadableStream
            ? new Tokenizer(options.parseInfo, stream).tokenizeStream()
            : new Tokenizer(options.parseInfo),
        options,
    ).then((result: ParseResult): ParseResult => (options.module == null ? result : parseResult(result, options)));
}

/**
 * Transform CSS
 * @param css
 * @param options
 *
 * Parsing a string
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = await transform(css);
 * console.log(result.code);
 * ```
 *
 * Parsing a Readable stream
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 * import {Readable} from "node:stream";
 *
 * // usage: node index.ts < styles.css or cat styles.css | node index.ts
 *
 * const readableStream = Readable.toWeb(process.stdin);
 * const result = await transform(readableStream, {beautify: true});
 *
 * console.log(result.code);
 * ```
 *
 * Example using fetch
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const response = await fetch('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css');
 * const result = await transform(response.body, {beautify: true});
 *
 * console.log(result.code);
 * ```
 */
export async function transform(
    css: CssInput | ReadableStream<Uint8Array>,
    options?: TransformOptions,
): Promise<TransformResult>;

/**
 * Transform CSS
 * @param options
 *
 * Parsing a string
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = await transform({input: css});
 * console.log(result.code);
 * ```
 *
 * Parsing a Readable stream
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 * import {Readable} from "node:stream";
 *
 * // usage: node index.ts < styles.css or cat styles.css | node index.ts
 *
 * const readableStream = Readable.toWeb(process.stdin);
 * const result = await transform( {input: readableStream, beautify: true});
 *
 * console.log(result.code);
 * ```
 *
 * Parse a file as a ReadableStream
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const response = await fetch('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css');
 * const result = await transform({input: response.body, beautify: true});
 *
 * console.log(result.code);
 * ```
 */

export async function transform(options: ParseInputStreamOptions & TransformOptions): Promise<TransformResult>;

/**
 * Transform CSS
 * @param options
 *
 * Parsing a file
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const result = await transform( {file: 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css', beautify: true});
 * console.log(result.code);
 * ```
 */

export async function transform(options: ParseInputFileOptions & TransformOptions): Promise<TransformResult>;

/**
 * Transform CSS
 *
 * Parsing a string
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = await transform(css);
 * console.log(result.code);
 * ```
 *
 * Parsing a Readable stream
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 * import {Readable} from "node:stream";
 *
 * // usage: node index.ts < styles.css or cat styles.css | node index.ts
 *
 * const readableStream = Readable.toWeb(process.stdin);
 * const result = await transform(readableStream, {beautify: true});
 *
 * console.log(result.code);
 * ```
 *
 * Example using fetch
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const response = await fetch('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css');
 * const result = await transform(response.body, {beautify: true});
 *
 * console.log(result.code);
 * ```
 * @param args
 */
export async function transform(
    ...args:
        | [CssInput | ReadableStream<Uint8Array>, TransformOptions?]
        | [(ParseInputFileOptions | ParseInputStreamOptions) & TransformOptions]
): Promise<TransformResult> {
    let options: ((ParseInputFileOptions | ParseInputStreamOptions) & TransformOptions) | TransformOptions;
    let stream: CssInput | ReadableStream<Uint8Array>;

    if (isCssInput(args[0]) || args[0] instanceof ReadableStream) {
        stream = args[0];
        options = args[1] as ParserOptions;
    } else {
        // @ts-expect-error
        const { file, input, ...opt } = args[0] as (ParseInputFileOptions | ParseInputStreamOptions) & TransformOptions;

        options = opt;
        if (file != null) {
            const files: string[] = Array.isArray(file) ? file : [file];

            // the files of an array are loaded concurrently, they are merged into the stylesheet of the first file
            return Promise.all(files.map((file: string) => loadFile(file, options as ParseInputFileOptions & ParserOptions))).then(
                (streams: Array<CssInput | ReadableStream<Uint8Array>>) =>
                    transform(streams[0] ?? "", {
                        src: files[0],
                        ...options,
                        inputs: streams.slice(1).map((stream, index: number): MergedInput => ({ stream, src: files[index + 1] })),
                    }),
            );
        } else {
            // the inputs of an array are merged into the stylesheet of the first input
            [stream, options.inputs] = splitInputs(input, options.src);
        }
    }

    // the options of the caller are not modified: they may be reused
    options = { ...options };

    // the fast mode and the white space mode set the default value of minify (see fastModeOptions, skipModeOptions)
    if (options.minify == null && parseMode(options) === ParseMode.DEFAULT) {
        options.minify = true;
    }

    const startTime: number = performance.now();
    return parseInput(stream, options).then(async (parseResult: ParseResult) => {
        // the file of the input source map is loaded here, the other input source maps are read by render()
        const inputSourceMap: SourceMapObject | string | null = await loadInputSourceMap(parseResult, options);
        let mapping: Record<string, string> | null = null;
        let importMapping: Record<string, Record<string, string>> | null = null;

        if (
            (typeof options.module === "number" && options.module & ModuleScopeEnumOptions.ICSS) ||
            (typeof options.module === "object" &&
                typeof options.module.scoped === "number" &&
                options.module.scoped & ModuleScopeEnumOptions.ICSS)
        ) {
            mapping = parseResult.mapping as Record<string, string>;
            importMapping = parseResult.importMapping as Record<string, Record<string, string>>;
        }

        // ast already expanded by parse
        const rendered: RenderResult = render(
            parseResult.arena,
            parseResult.ast,
            renderFeatures(inputSourceMap != null ? { ...options, inputSourceMap } : options),
            mapping != null ? { mapping, importMapping } : null,
        );

        return new TransformResult(parseResult, rendered, {
            bytesOut: RenderResult.codeLength(rendered),
            ...parseResult.stats,
            render: rendered.stats.total,
            total: `${(performance.now() - startTime).toFixed(2)}ms`,
        });
    });
}

/**
 * Bundle css files: the files are merged into one stylesheet, in order, and the imports are resolved
 * (`options.resolveImport ?? true`). it is {@link transform} with `resolveImport` enabled by default
 * @param input a file, an array of files, or the options of {@link transform} (`{file}` or `{input}`). a string or an
 * array is a list of files, never css: css text is passed with `{input}`
 * @param options the options of {@link transform}
 *
 * ```ts
 * import {bundle} from '@tbela99/css-parser';
 *
 * // files
 * const result = await bundle(['reset.css', 'theme.css', 'app.css'], {beautify: true});
 * console.log(result.code);
 *
 * // css text
 * const fromCss = await bundle({input: ['@import "reset.css";', '.app { color: red }']});
 * console.log(fromCss.code);
 * ```
 */
export async function bundle(
    input: string | string[] | ((ParseInputFileOptions | ParseInputStreamOptions) & TransformOptions),
    options: TransformOptions = {},
): Promise<TransformResult> {
    const args = (
        typeof input === "string" || Array.isArray(input) ? { file: input, ...options } : { ...input, ...options }
    ) as (ParseInputFileOptions | ParseInputStreamOptions) & TransformOptions;
    const resolveImport: boolean = args.resolveImport ?? true;

    // the overload of the files or the overload of the inputs
    return "file" in args && args.file != null
        ? transform({ ...args, resolveImport })
        : transform({ ...(args as ParseInputStreamOptions & TransformOptions), resolveImport });
}
