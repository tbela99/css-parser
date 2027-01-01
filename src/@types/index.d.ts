import type {
    GenericVisitorAstNodeHandlerMap,
    GenericVisitorAstNodeSyncHandlerMap,
    VisitorNodeMap,
    VisitorSyncNodeMap,
} from "./visitor.d.ts";
import type { AstAtRule, AstDeclaration, AstNode, AstRule, AstStyleSheet } from "./ast.d.ts";
import { SourceMap } from "../printer/sourcemap.ts";
import type { ParseInfo, PropertyListOptions } from "./parse.d.ts";
import {
    ColorType,
    EnumAstNodeStatus,
    EnumToken,
    MergeRulesEnum,
    ParseMode,
    ModuleCaseTransformEnum,
    ModuleScopeEnumOptions,
    Features,
} from "../ast/types.ts";
import type { Token } from "./token.d.ts";
import type { AstArenaNode } from "../ast/arena-node.ts";
import { FeatureWalkMode } from "../ast/features/type.ts";
import type { ValidationToken } from "../validation/parser/types.d.ts";
import { SourceFile } from "../parser/source.ts";
import type { CssInput } from "../parser/input.ts";
import { ResponseType } from "../types.ts";
import type { AstArena } from "../ast/arena.ts";

export type * from "./ast.d.ts";
export type * from "./token.d.ts";
export type * from "./shorthand.d.ts";
export type * from "./visitor.d.ts";
export type * from "./walker.d.ts";
export type * from "./parse.d.ts";

/**
 * Error description
 */
export declare interface ErrorDescription {
    /**
     *  Drop rule or declaration
     */

    action: "drop" | "ignore";
    /**
     * Error message
     */
    message: string;
    /**
     * Syntax error description
     */
    syntax?: string | ValidationToken | null;
    /**
     * Error node
     */
    node?: Token | AstNode | null;
    /**
     * Error location
     */
    location?: [string | null, number, number];
    /**
     * Error object
     */
    error?: Error;
    /**
     * Raw tokens
     */
    rawTokens?: TokenizeResult[];
}

/**
 * CSS validation options
 */
export interface ValidationOptions {
    /**
     * Nested rule context
     * @private
     */
    nestedRule?: boolean;

    /**
     * the validation of the declarations. the selectors and the at-rule preludes are always validated, whatever the
     * value of `validation`
     *
     * - `false` (default): a declaration is validated only when it is used to compute a shorthand or to remove a
     *   duplicate. a declaration that fails the validation is preserved, marked `EnumAstNodeStatus.ValidationFailed`,
     *   it is not reported
     * - `true`: every declaration is validated, a declaration that fails the validation is reported. it is preserved
     *   and marked `EnumAstNodeStatus.ValidationFailed` when {@link lenient} is `true` (the default), dropped and
     *   marked `EnumAstNodeStatus.Invalid` when {@link lenient} is `false`
     *
     * | | `lenient: true` (default) | `lenient: false` |
     * |---|---|---|
     * | `validation: false` (default) | preserved, not reported | preserved, not reported |
     * | `validation: true` | preserved (`ValidationFailed`), reported | dropped (`Invalid`), reported |
     *
     * only the declarations that are validated are merged ({@link Features.COMPUTE_SHORTHAND}): the longhands and the
     * shorthands are validated before they are merged, whatever the value of `validation`. a declaration that fails the
     * validation, or that cannot be validated (`margin-top: var(--a)`), is never merged, the shorthand stays valid.
     *
     * a declaration that fails the validation never replaces a valid declaration: `color: #321; color: foo(1)` is
     * `color: #321; color: foo(1)` with `validation: false`, `color: #321` with `validation: true` and `lenient: false`.
     * a valid declaration replaces the declarations of the same property that precede it, valid or not:
     * `color: foo(1); color: red` is `color: red`.
     *
     * the custom properties are never dropped by the validation, whatever the values of `validation` and
     * {@link lenient}. the malformed nodes (`calc(1px +)`, a custom property included), the bad tokens and the
     * statements that are not parsed are always dropped, unless a visitor or an `invalid` event handler (see
     * {@link events}) changes their state.
     *
     * enabling the validation has a performance impact: every declaration is matched against the syntax of its
     * property when it is parsed.
     */
    validation?: boolean;

    /**
     * the handling of the unknown nodes, whatever the value of `validation`: the declarations and the at-rules that have
     * no syntax definition, the rules whose selector contains an unknown pseudo class or pseudo element, and the
     * declarations and the at-rules whose value or prelude contains a dimension with an unknown unit (`10foo`)
     *
     * - `true` (default): the unknown nodes are preserved (`foo: #333`, `@unknown {}`, `b:foo {}`, `width: 10foo`,
     *   `@media (width > 10foo) {}`), marked `EnumAstNodeStatus.Unknown`. an unknown at-rule is reported with the
     *   action `ignore`
     * - `false`: the unknown nodes are dropped, an error is reported. a rule is dropped when its selector contains an
     *   unknown pseudo: `.a, b:foo {}`
     *
     * with `validation: true`, a declaration that fails the validation is preserved (`EnumAstNodeStatus.ValidationFailed`)
     * when `lenient` is `true`, dropped (`EnumAstNodeStatus.Invalid`) when it is `false`, see {@link validation}.
     *
     * the known pseudo classes and pseudo elements are listed in the selectors of the syntax definitions. the invalid
     * selectors (`.a..b`, `.a > > .b`) and the malformed nodes are always dropped, the custom properties that are not
     * malformed are never dropped.
     */
    lenient?: boolean;

    /**
     * the handlers of the parser events, see {@link ParserEvents}
     */
    events?: ParserEvents;

    /**
     * Is optional
     *
     * @private
     */
    isOptional?: boolean | null;

    /**
     * Is repeatable
     *
     * @private
     */
    isRepeatable?: boolean | null;

    /**
     * Is list
     *
     * @private
     */
    isList?: boolean | null;

    /**
     * Occurence
     *
     * @private
     */
    occurrence?: boolean | null;

    /**
     * At least once
     *
     * @private
     */
    atLeastOnce?: boolean | null;
}

/**
 * Minify options
 */
export interface MinifyOptions {
    /**
     * Enable minification
     */
    minify?: boolean;

    /**
     * enable ast minification
     *
     * @deprecated use {@link ParserOptions.features} with {@link Features.MINIFY_AST}. the ast is minified only with
     * `minify: true`
     */
    minifyAST?: boolean;
    
    /**
     * Parse color tokens
     */
    parseColor?: boolean;
    /**
     * Generate nested rules. `false` expands the nested rules, like {@link Features.EXPAND_NESTING_RULES}
     *
     * @deprecated use {@link ParserOptions.features}: `nestingRules: false` is {@link Features.EXPAND_NESTING_RULES},
     * `nestingRules: true` is the default ({@link Features.DEFAULT})
     */
    nestingRules?: boolean;
    /**
     * Merge the adjacent rules ({@link MergeRulesEnum}, `true` is a shortcut for {@link MergeRulesEnum.All}, `false`
     * for {@link MergeRulesEnum.None}).
     *
     * - {@link MergeRulesEnum.All}: the rules that share declarations are merged when the output is smaller
     * - {@link MergeRulesEnum.Identical}: only the rules that have the same declarations are merged, the size of the
     *   output is not computed: `.a{color:red}.b{color:red}` is merged into `.a,.b{color:red}`
     * - {@link MergeRulesEnum.None}: the rules that have different selectors are not merged
     *
     * The default is {@link MergeRulesEnum.All} when the ast is minified, {@link MergeRulesEnum.None} otherwise. With
     * `minify: false`, {@link MergeRulesEnum.Identical} and {@link MergeRulesEnum.All} merge the rules without
     * minifying the ast: the adjacent rules and keyframes rules that have the same selector and the adjacent at-rules
     * that have the same prelude are merged (`@font-face` is not merged), the last `@keyframes` of a name is kept, the
     * rules that have different selectors are merged as above. The other minifications are not applied.
     *
     * ```ts
     * import {transformSync, MergeRulesEnum} from '@tbela99/css-parser';
     *
     * const css = `.a { color: red } .b { color: red }`;
     *
     * // the adjacent rules that have the same declarations are merged, the ast is not minified
     * const result = transformSync(css, {minify: false, mergeRules: MergeRulesEnum.Identical});
     * ```
     */
    mergeRules?: boolean | MergeRulesEnum;
    /**
     * the mode of the parser, {@link ParseMode.DEFAULT} when it is not set. the modes are exclusive: when the flags are
     * combined, {@link ParseMode.DEFAULT} wins over the other modes and {@link ParseMode.FAST} wins over the skip modes
     * ({@link ParseMode.WHITE_SPACE}). {@link ParseMode.PARSE_VALUES} and {@link ParseMode.PARSE_PRELUDES_AND_SELECTORS}
     * parse what a skip mode skips, without validation nor minification. a value that is not a combination of the flags
     * is reported as a warning, {@link ParseMode.DEFAULT} is used
     *
     * ```ts
     * import {transformSync, ParseMode} from '@tbela99/css-parser';
     *
     * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
     *
     * const result = transformSync(css, {mode: ParseMode.FAST});
     * ```
     */
    mode?: ParseMode;
    /**
     * @deprecated use {@link ParserOptions.mode} with {@link ParseMode.FAST}. `fastMode: true` is
     * `mode: ParseMode.FAST`, `fastMode: false` is `mode: ParseMode.DEFAULT`. {@link ParserOptions.mode} takes
     * precedence when both are set
     *
     * Fast mode: the ast is not minified, the duplicate declarations of a rule are dropped while it is parsed, the
     * rules are not merged and the values are minified when they are rendered. The output is larger and the minification is faster. It sets the default value of these options, an option given
     * explicitly takes precedence:
     *
     * ```ts
     * {
     *     minify: false,
     *     mergeRules: MergeRulesEnum.None,
     * }
     * ```
     *
     * ```ts
     * import {transformSync} from '@tbela99/css-parser';
     *
     * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
     *
     * const result = transformSync(css, {fastMode: true});
     * ```
     */
    fastMode?: boolean;
    /**
     * Remove duplicate declarations from the same rule. {@link preserveDeclarations} keeps the declarations of the listed properties when
     * {@link Features.REMOVE_DUPLICATE_DECLARATIONS} is enabled.
     *
     *
     * ```ts
     * import {transform} from '@tbela99/css-parser';
     *
     * const css = `
     *
     * .table {
     *
     *     width: 100%;
     *     width: calc(100% + 40px);
     *     margin-left: 20px;
     *     margin-left: min(100% , 20px)
     * }
     *
     * `;
     * const result = await transform(css, {
     *
     *     beautify: true,
     *     validation: true,
     *     preserveDeclarations: ['width']
     * }
     * );
     *
     * console.log(result.code);
     * ```
     *
     * the duplicate declarations are removed with {@link Features.REMOVE_DUPLICATE_DECLARATIONS}, set by default.
     * {@link preserveDeclarations} lists the properties whose duplicate declarations are kept. the boolean values of
     * `removeDuplicateDeclarations` are deprecated; its string and array values remain supported.
     *
     * @deprecated `true` and `false` are deprecated: use {@link ParserOptions.features} with
     * {@link Features.REMOVE_DUPLICATE_DECLARATIONS}. a string or an array of strings is not deprecated
     */
    removeDuplicateDeclarations?: boolean | string | string[];
    /**
     * Preserve every declaration of the provided properties when duplicate removal is enabled.
     *
     * ```ts
     * import {transformSync} from '@tbela99/css-parser';
     *
     * const result = transformSync('.a { color: red; color: blue; width: 1px; width: 2px }', {
     *     preserveDeclarations: ['color']
     * });
     * // .a{color:red;color:blue;width:2px}
     * ```
     */
    preserveDeclarations?: string | string[];
    /**
     * Compute shorthand properties
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.COMPUTE_SHORTHAND}
     */
    computeShorthand?: boolean;
    /**
     * Compute css transform functions
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.COMPUTE_TRANSFORM}
     */
    computeTransform?: boolean;
    /**
     * Compute css math functions
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.COMPUTE_CALC_EXPRESSION}
     */
    computeCalcExpression?: boolean;
    /**
     * Inline css variables
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.INLINE_CSS_VARIABLES}
     */
    inlineCssVariables?: boolean;
    /**
     * Optimize the selectors: remove the redundant selectors, factor the selectors with `:is()`
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.OPTIMIZE_SELECTORS}
     */
    optimizeSelectors?: boolean;
    /**
     * Evaluate css mixins and custom functions: the `@apply` rules are replaced by the body of the mixin they reference,
     * the private variables (`@private`, mixin arguments and the custom properties of the rule) are substituted.
     * the custom function calls (`--fn(1px)`) are replaced by the result of the function.
     * see https://drafts.csswg.org/css-mixins-1/
     *
     * ```ts
     * import {transform, Features} from '@tbela99/css-parser';
     *
     * const css = `
     * @mixin --only-descs(--arg) {
     *   color: var(--arg);
     *   & * { color: var(--arg, red); }
     * }
     * .foo {
     *   @apply --only-descs(green);
     * }
     * `;
     *
     * const result = await transform(css, {
     *     features: Features.DEFAULT | Features.MIXINS | Features.EXPAND_NESTING_RULES,
     * });
     *
     * console.log(result.code);
     * // .foo,.foo *{color:green}
     * ```
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.MIXINS}
     */
    evaluateMixins?: boolean;
    /**
     * Keep the mixins and the custom functions once they are evaluated, see {@link Features.MIXINS}.
     * By default, the evaluated mixins and custom functions, and the mixins that are not referenced, are dropped and
     * replaced with a comment
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.KEEP_MIXINS}
     */
    keepMixins?: boolean;
    /**
     * Remove empty ast nodes
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.REMOVE_EMPTY_RULES}
     */
    removeEmpty?: boolean;
    /**
     * Remove css prefix
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.REMOVE_PREFIXES}
     */
    removePrefix?: boolean;
    /**
     * Define minification passes.
     */
    pass?: number;
}

/**
 * Result of options.load() function call.
 */
export declare type LoadResult =
    | Promise<ReadableStream<Uint8Array>>
    | ReadableStream<Uint8Array>
    | CssInput
    | Promise<CssInput>
    | object;

/**
 * CSS module parser options
 */
export declare interface ModuleSyncOptions {
    /**
     * Use local scope vs global scope
     */
    scoped?: boolean | ModuleScopeEnumOptions;

    /**
     * Module output file path. it is used to generate the scoped name. if not provided, [options.src](../docs/interfaces/node.ParserOptions.html#src) will be used
     */
    filePath?: string;

    /**
     * Generated scope hash length. the default is 5
     */
    hashLength?: number;

    /**
     * The pattern used to generate scoped names. the supported placeholders are:
     * - name: the file base name without the extension
     * - hash: the file path hash
     * - local: the local name
     * - path: the file path
     * - folder: the folder name
     * - ext: the file extension
     *
     * the pattern can optionally have a maximum number of characters:
     * ```
     * pattern: '[local:2]-[hash:5]'
     * ```
     * the hash pattern can take an algorithm, a maximum number of characters or both:
     * ```
     * pattern: '[local]-[hash:base64:5]'
     * ```
     * or
     * ```
     * pattern: '[local]-[hash:5]'
     * ```
     * or
     * ```
     * pattern: '[local]-[hash:sha1]'
     * ```
     *
     * supported hash algorithms are:
     * - base64
     * - hex
     * - base64url
     *
     * ```typescript
     * import {transform} from '@tbela99/css-parser';
     * import type {TransformResult} from '@tbela99/css-parser';
     * const css = `
     * :local(.className) {
     *   background: red;
     *   color: yellow;
     * }
     *
     * :local(.subClass) {
     *   composes: className;
     *   background: blue;
     * }
     * `;
     *
     * const result: TransformResult = await transform(css, {
     *
     *     beautify:true,
     *     module: {
     *         pattern: '[local]-[hash:sha256]'
     *     }
     *
     * });
     *
     * console.log(result.code);
     * ```
     * generated css
     *
     * ```css
     * .className-b629f {
     *  background: red;
     *  color: #ff0
     * }
     * .subClass-a0c35 {
     *  background: blue
     * }
     * ```
     */
    pattern?: string;

    /**
     * optional. function change the case of the scoped name and the class mapping
     *
     * - {@link ModuleCaseTransformEnum.IgnoreCase}: do not change case
     * - {@link ModuleCaseTransformEnum.CamelCase}: camelCase {@link ParseResult.mapping} key name
     * - {@link ModuleCaseTransformEnum.CamelCaseOnly}: camelCase {@link ParseResult.mapping} key name and the scoped class name
     * - {@link ModuleCaseTransformEnum.DashCase}: dashCase {@link ParseResult.mapping} key name
     * - {@link ModuleCaseTransformEnum.DashCaseOnly}: dashCase {@link ParseResult.mapping} key name and the scoped class name
     *
     */
    naming?: ModuleCaseTransformEnum;

    /**
     * Function to generate scoped name
     * @param localName
     * @param filePath
     * @param pattern see {@link ModuleSyncOptions.pattern}
     * @param hashLength
     */
    generateScopedName?: (localName: string, filePath: string, pattern: string, hashLength?: number) => string;
}

/**
 * CSS modules options of the asynchronous functions
 */
export declare interface ModuleAsyncOptions extends Omit<ModuleSyncOptions, "generateScopedName"> {
    /**
     * The pattern used to generate scoped names. the supported placeholders are:
     * - name: the file base name without the extension
     * - hash: the file path hash
     * - local: the local name
     * - path: the file path
     * - folder: the folder name
     * - ext: the file extension
     *
     * the pattern can optionally have a maximum number of characters:
     * ```
     * pattern: '[local:2]-[hash:5]'
     * ```
     * the hash pattern can take an algorithm, a maximum number of characters or both:
     * ```
     * pattern: '[local]-[hash:base64:5]'
     * ```
     * or
     * ```
     * pattern: '[local]-[hash:5]'
     * ```
     * or
     * ```
     * pattern: '[local]-[hash:sha1]'
     * ```
     *
     * supported hash algorithms are:
     * - base64
     * - hex
     * - base64url
     * - sha1
     * - sha256
     * - sha384
     * - sha512
     *
     * ```typescript
     * import {transform} from '@tbela99/css-parser';
     * import type {TransformResult} from '@tbela99/css-parser';
     * const css = `
     * :local(.className) {
     *   background: red;
     *   color: yellow;
     * }
     *
     * :local(.subClass) {
     *   composes: className;
     *   background: blue;
     * }
     * `;
     *
     * const result: TransformResult = await transform(css, {
     *
     *     beautify:true,
     *     module: {
     *         pattern: '[local]-[hash:sha256]'
     *     }
     *
     * });
     *
     * console.log(result.code);
     * ```
     * generated css
     *
     * ```css
     * .className-b629f {
     *  background: red;
     *  color: #ff0
     * }
     * .subClass-a0c35 {
     *  background: blue
     * }
     * ```
     */
    pattern?: string;

    /**
     * Function to generate scoped name
     * @param localName
     * @param filePath
     * @param pattern see {@link ModuleSyncOptions.pattern}
     * @param hashLength
     */
    generateScopedName?: (
        localName: string,
        filePath: string,
        pattern: string,
        hashLength?: number,
    ) => string | Promise<string>;
}

/**
 * Input file options
 */
export declare interface ParseInputFileOptions {
    /**
     * File path or url. the files of an array are parsed in order and merged into one stylesheet
     */
    file: string | string[];
    /**
     * Load file as stream
     */

    asStream?: boolean;
}

/**
 * Input options for string or stream
 */
export declare interface ParseInputOptions {
    /**
     * Input css: an ArrayBuffer or a view of an ArrayBuffer (utf-8, the preferred input), or a string. the inputs of an
     * array are parsed in order and merged into one stylesheet
     */
    input: CssInput | CssInput[];
}
/**
 * Input options for string or stream
 */
export declare interface ParseInputStreamOptions {
    /**
     * Input css: an ArrayBuffer or a view of an ArrayBuffer (utf-8, the preferred input), a string or a stream. the
     * inputs of an array are parsed in order and merged into one stylesheet
     */
    input: CssInput | ReadableStream<Uint8Array> | Array<CssInput | ReadableStream<Uint8Array>>;
}

/**
 * Input options for string or stream
 * @internal
 */
export declare interface ParseSourceOptions {
    /**
     * Source file to be used for sourcemap
     * @internal
     */
    sourcesMap?: Map<number, SourceFile>;
    /**
     * Source file to be used for sourcemap
     * @internal
     */
    source?: SourceFile | null;
    /**
     * Arena the ast nodes are allocated in. Created by the parser when omitted.
     * Nested parses (`@import`) allocate their nodes in the parent arena.
     */
    arena?: AstArena;
    /**
     * the inputs that follow the first input: they are parsed in order and merged into the stylesheet
     * @internal
     */
    inputs?: MergedInput[];
    /**
     * the files being imported, from the stylesheet to the file being parsed: they detect the circular imports
     * @internal
     */
    importChain?: string[];
    /**
     * the last node of the stylesheet before the input being parsed: the inputs of an array are parsed into the same
     * stylesheet, an `@import` is checked against the beginning of its input
     * @internal
     */
    inputStart?: number;
}

/**
 * an input merged into the stylesheet, see {@link ParseInputOptions.input} and {@link ParseInputFileOptions.file}
 * @internal
 */
export declare interface MergedInput {
    /**
     * the css
     */
    stream: CssInput | ReadableStream<Uint8Array>;
    /**
     * the file of the css, resolved against the current directory
     */
    src: string;
}

/**
 * Parser sourcemap options
 */
export declare interface ParserSourceMapOptions {
    /**
     * Generate a source map, `"inline"` appends it to the css as a `sourceMappingURL` comment. used by `render()`,
     * `transform()` and `transformSync()`: `parse()` and `parseSync()` ignore it, they always keep the location of the
     * nodes
     */
    sourcemap?: boolean | "inline";
    /**
     * Input source map: an object, its JSON, a `data:` URL, or the path or the URL of a `.map` file. The path is relative
     * to the working directory. Read with {@link sourcemap} by `render()`, `transform()` and `transformSync()`: `parse()`
     * and `parseSync()` ignore it. The file is loaded by `transform()`, it is ignored by `render()` and `transformSync()`
     */
    inputSourceMap?: SourceMapObject | string;
}

/**
 * Sync parseroptions
 */
export declare interface ParserSyncOptions
    extends
        MinifyOptions,
        ParserSourceMapOptions,
        MinifyFeatureOptions,
        ValidationOptions,
        PropertyListOptions,
        ParseSourceOptions {
    /**
     * Source file to be used for sourcemap
     */
    src?: string;
    /**
     * Remove at-rule charset
     *
     * @deprecated use {@link features} with {@link Features.REMOVE_CHARSET}
     */
    removeCharset?: boolean;
    /**
     * Current working directory
     *
     * @internal
     */
    cwd?: string;
    /**
     * Expand nested rules
     *
     * @deprecated use {@link features} with {@link Features.EXPAND_NESTING_RULES}
     */
    expandNestingRules?: boolean;

    /**
     * Experimental, convert css if() function into legacy syntax.
     *
     * @deprecated use {@link features} with {@link Features.EXPAND_IF_SYNTAX}
     */
    expandIfSyntax?: boolean;

    /**
     * The features of the parser, see {@link Features}: the syntax lowering features (nested rules, `if()`, mixins,
     * vendor prefixes, hdr colors), the minification features (math functions, shorthands, transform functions,
     * css variables, selectors) and the cleanup features (ast minification, empty nodes, `@charset`, duplicate
     * declarations, evaluated mixins). the default is {@link Features.DEFAULT}: the math functions, the shorthands and
     * the transform functions are computed, the selectors are optimized, the ast is minified, the empty nodes, the
     * `@charset` at-rules and the duplicate declarations are removed, the other features are opt-in. a flag is added
     * with `|`, removed with `& ~`. the deprecated options `expandNestingRules`, `nestingRules`, `expandIfSyntax`,
     * `evaluateMixins`, `removePrefix`, `computeCalcExpression`, `computeShorthand`, `computeTransform`,
     * `inlineCssVariables`, `optimizeSelectors`, `minifyAST`, `removeEmpty`, `removeCharset`, `keepMixins` and the
     * boolean values of `removeDuplicateDeclarations` set or clear their flag.
     *
     * {@link Features.LOWER_HDR_COLORS} converts the hdr colors (`jzazbz()`, `jzczhz()`, `ictcp()`,
     * `color(rec2100-pq …)`, `color(rec2100-hlg …)`, `color(rec2100-linear …)`): a copy of each declaration that contains
     * an hdr color is rendered before it, its hdr colors converted to {@link hdrColorType}. the browsers that do not
     * support the hdr colors use the copy. the copy is not inserted in the ast and its colors are not converted by
     * {@link RenderOptions.convertColor}. a `color-mix()` that mixes hdr colors is converted when it is
     * interpolated in an xyz color space: `color-mix(in xyz-d65, jzazbz(.2 .01 -.02), red)`
     *
     * ```ts
     * import {transform, Features} from '@tbela99/css-parser';
     *
     * // every feature but the nested rules, and the fallbacks of the hdr colors: the output keeps the css nesting
     * const result = await transform(`
     * :root { --accent: color(rec2100-pq .58 .58 .58) }
     * .card {
     *     margin: 0 calc(2 * 4px) 0 0;
     *     border-color: var(--accent);
     *     & .title { margin-top: 1px; margin-left: 1px; margin-right: 1px; margin-bottom: 1px }
     * }`, {
     *     features: (Features.ALL | Features.LOWER_HDR_COLORS) & ~Features.EXPAND_NESTING_RULES
     * });
     *
     * console.log(result.code);
     * // .card{margin:0 8px 0 0;border-color:color(xyz .9442113 .99342986 1.08190249);border-color:color(rec2100-pq .58 .58 .58);& .title{margin:1px}}
     * ```
     */
    features?: Features;

    /**
     * reject the malformed input instead of the error recovery of css: the functions, the parentheses, the brackets,
     * the blocks, the rules and the at-rules that are open at the end of the input are not closed, they are dropped
     * with the error `unexpected end of input`. by default, the end of the input closes them:
     * `.a { color: rgb(1 2 3` is `.a { color: rgb(1 2 3) }`
     */
    strict?: boolean;
    /**
     * capture the validation trace: set by the parser when {@link Features.TRACE_VALIDATION} is in {@link features}
     * and `validation` is true, see `arena.getTrace()`
     *
     * @internal
     */
    traceValidation?: boolean;
    /**
     * the skip flags of {@link mode} that apply (see {@link ParseMode.WHITE_SPACE}): set by the parser, without the
     * flags that {@link ParseMode.PARSE_VALUES} and {@link ParseMode.PARSE_PRELUDES_AND_SELECTORS} cancel, 0 when a
     * visitor or css modules need the parsed values
     *
     * @internal
     */
    skip?: number;

    /**
     * The color space of the hdr colors converted by {@link Features.LOWER_HDR_COLORS}. the default is `xyz-d65`
     * ({@link hdrConversionColorType}): the values are not clamped, the colors brighter than the hdr reference white and
     * out of the srgb gamut are kept. the colors converted to srgb (hex, `rgb()`, `hsl()`, `hwb()`) are clamped
     */
    hdrColorType?: ColorType;

    /**
     * Get directory name
     * @param path
     *
     * @private
     */
    dirname?: (path: string) => string;
    /**
     * Resolve urls
     */
    resolveUrls?: boolean;
    /**
     * Url and path resolver
     * @param url
     * @param currentUrl
     * @param currentWorkingDirectory
     *
     */
    resolve?: (
        url: string,
        currentUrl: string,
        currentWorkingDirectory?: string,
    ) => {
        /**
         * Absolute path
         */
        absolute: string;
        /**
         * Relative path
         */
        relative: string;
    };

    /**
     * Node visitor
     * {@link VisitorSyncNodeMap | VisitorSyncNodeMap[]}
     */
    visitor?: GenericVisitorAstNodeSyncHandlerMap<any> | VisitorSyncNodeMap | VisitorSyncNodeMap[];
    /**
     * Abort signal
     *
     * Example: abort after 10 seconds
     * ```ts
     *
     * const result = await parse(cssString, {
     *     signal: AbortSignal.timeout(10000)
     * });
     *
     * ```
     */
    signal?: AbortSignal;
    /**
     * Set parent node
     *
     * @private
     */
    setParent?: boolean;
    /**
     * Rendered size of the nodes, in bytes
     *
     * @private
     */
    cache?: Map<AstNode, number>;

    /**
     * CSS modules options
     */
    module?: boolean | ModuleCaseTransformEnum | ModuleScopeEnumOptions | ModuleSyncOptions;

    /**
     * Tokenizing info
     * @private
     */
    parseInfo?: ParseInfo;
}

/**
 * the handlers of the parser events
 */
export declare interface ParserEvents {
    /**
     * called for each node that is about to be dropped, before it is dropped: the nodes that are invalid, malformed,
     * not parsed, not allowed in their context, or unknown when {@link ParserOptions.lenient} is `false` (see
     * {@link ParseResultStats.droppedNodes}). the node is still in the tree, its errors are read with
     * `arena.getErrors(node)` and its original text with `arena.text(node)`.
     *
     * return a state of {@link EnumAstNodeStatus} to replace the state of the node, `null` (or nothing) to keep it.
     * the node is dropped when its new state is still a dropped state: return `EnumAstNodeStatus.ValidationFailed`
     * (or `EnumAstNodeStatus.Validated`) to keep it
     *
     * ```ts
     * import { transform, EnumAstNodeStatus, EnumToken } from "@tbela99/css-parser";
     *
     * // keep the declarations of the unknown properties
     * const result = await transform(`.a { foo: bar; color: red }`, {
     *     lenient: false,
     *     events: {
     *         invalid: (arena, node) =>
     *             arena.getType(node) === EnumToken.DeclarationNodeType ? EnumAstNodeStatus.ValidationFailed : null,
     *     },
     * });
     *
     * // .a{foo:bar;color:red}
     * ```
     *
     * @param arena the arena of the parse
     * @param node the node that is about to be dropped
     */
    invalid?: (arena: AstArena, node: AstNode) => EnumAstNodeStatus | number | null | undefined | void;
}

/**
 * Parser options
 */
export declare interface ParserOptions extends Omit<ParserSyncOptions, "visitor">, ModuleAsyncOptions {
    /**
     * Resolve import
     */
    resolveImport?: boolean;

    /**
     * Custom URL and file loader.
     * @param url
     * @param currentDirectory
     * @param responseType
     *
     */
    load?: (
        url: string | { absolute: string; relative: string },
        currentDirectory?: string,
        responseType?: boolean | ResponseType,
    ) => Promise<string | ArrayBuffer | ReadableStream<Uint8Array<ArrayBufferLike>>>;

    /**
     * the user agent of the requests of the default loader (the urls of the files and of the `@import` rules). node: the
     * user agent of the latest release of Firefox by default (`DEFAULT_USER_AGENT`). the browsers send their own user
     * agent: it is only set when this option is given, and some browsers ignore it
     */
    userAgent?: string;

    /**
     * Node visitor
     * {@link VisitorNodeMap | VisitorNodeMap[]}
     */
    visitor?:
        | GenericVisitorAstNodeSyncHandlerMap<any>
        | GenericVisitorAstNodeHandlerMap<any>
        | VisitorNodeMap
        | VisitorNodeMap[];
}

/**
 * Minify feature options
 *
 * @internal
 */
export declare interface MinifyFeatureOptions {
    /**
     * the registered minify features
     *
     * @private
     */
    featureList?: MinifyFeature[];
}

/**
 * Minify feature
 *
 * @internal
 */
export declare interface MinifyFeature {
    /**
     * Accepted tokens
     */
    accept?: Set<EnumToken>;

    /**
     * Ordering
     */
    ordering: number;
    /**
     * Process mode
     */
    processMode: FeatureWalkMode;
    /**
     * Register feature
     * @param options
     */
    register: (options: MinifyFeatureOptions | ParserOptions) => void;
    /**
     * Run feature
     * @param ast
     * @param options
     * @param parent
     * @param context
     * @param mode
     */
    run: (
        arena: AstArena,
        ast: AstRule | AstAtRule,
        options: ParserOptions,
        parent: AstRule | AstAtRule | AstStyleSheet,
        context: {
            [key: string]: any;
        },
        mode: FeatureWalkMode,
    ) => AstNode | AstNode[] | null;
}

/**
 * Resolved path
 * @internal
 */
export declare interface ResolvedPath {
    /**
     * Absolute path
     */
    absolute: string;
    /**
     * Relative path
     */
    relative: string;
}

/**
 * Ast node render options
 */
export declare interface RenderOptions {
    /**
     * Source file to be used as CSS input file for sourcemap resolution
     */
    src?: string;

    /**
     * strip comments and whitespace.
     */
    minify?: boolean;

    /**
     * Minify values. `false` with {@link ParseMode.WHITE_SPACE}, {@link ParseMode.SKIP_VALUES} and
     * {@link ParseMode.SKIP_PRELUDES_AND_SELECTORS}
     */
    minifyValues?: boolean;

    /**
     * Pretty print css
     *
     * ```ts
     * const result = await transform(css, {beautify: true});
     * ```
     */
    beautify?: boolean;
    /**
     * Remove empty nodes. Empty nodes are removed by default
     *
     * ```ts
     * import {transform, Features} from '@tbela99/css-parser';
     *
     * const css = `
     * @supports selector(:-ms-input-placeholder) {
     *
     * :-ms-input-placeholder {
     *
     * }
     * }`;
     * const result = await transform(css, {features: Features.DEFAULT & ~Features.REMOVE_EMPTY_RULES});
     * ```
     *
     * @deprecated use {@link features} with {@link Features.REMOVE_EMPTY_RULES}
     */
    removeEmpty?: boolean;
    /**
     * Expand nesting rules
     *
     * @deprecated use {@link features} with {@link Features.EXPAND_NESTING_RULES}
     */
    expandNestingRules?: boolean;
    /**
     * The features applied when the ast is rendered, see {@link Features}: the nested rules are expanded with
     * {@link Features.EXPAND_NESTING_RULES}, the empty nodes are removed with {@link Features.REMOVE_EMPTY_RULES}. the other
     * features are applied by the parser. the default is {@link Features.DEFAULT}, without {@link Features.REMOVE_EMPTY_RULES}
     * when the output is not minified (`minify: false`). with {@link Features.LOWER_HDR_COLORS}, a converted copy of each
     * declaration that contains an hdr color is rendered before it
     */
    features?: Features;
    /**
     * The color space of the hdr colors converted by {@link Features.LOWER_HDR_COLORS}. the default is `xyz-d65`
     * ({@link hdrConversionColorType})
     */
    hdrColorType?: ColorType;
    /**
     * the color space the hdr colors are converted to: the converted copy of a declaration is being rendered, see
     * {@link Features.LOWER_HDR_COLORS}
     * @internal
     */
    hdrFallback?: ColorType;
    /**
     * Preserve license comments. License comments are comments that start with '/*!'
     */
    preserveLicense?: boolean;
    /**
     * Generate sourcemap object. 'inline' will embed it in the css
     */
    sourcemap?: boolean | "inline";
    /**
     * Input source map of the stylesheet, read with {@link sourcemap}: an object, its JSON or a `data:` URL. The source
     * map of a `sourceMappingURL` comment that ends the stylesheet is read when it is a `data:` URL. A `.map` file is
     * not loaded: `transform()` loads it
     */
    inputSourceMap?: SourceMapObject | string;
    /**
     * Indention string
     */
    indent?: string;
    /**
     * New line string
     */
    newLine?: string;
    /**
     * Remove comments
     */
    removeComments?: boolean;
    /**
     * Convert color to the specified color space. 'true' will convert to HEX. the hdr colors (`jzazbz()`, `jzczhz()`,
     * `ictcp()`, `color(rec2100-pq …)`, …) are converted to {@link ColorType.XYZ_D65} and to the hdr color spaces only:
     * the other color spaces would clamp the values, see {@link ParserSyncOptions.features}. defaults to `false`
     * with {@link ParseMode.WHITE_SPACE}, {@link ParseMode.SKIP_VALUES} and {@link ParseMode.SKIP_PRELUDES_AND_SELECTORS}:
     * the colors of the parsed values are converted on request (see {@link ParseMode.PARSE_VALUES}), the colors in
     * `@supports` and `supports()` are not
     */
    convertColor?: boolean | ColorType;
    /**
     * Render the node along with its parents
     */
    withParents?: boolean;
    /**
     * Output file. Used for url resolution
     * @internal
     */
    output?: string;
    /**
     * Current working directory
     * @internal
     */
    cwd?: string;
    /**
     * Resolve path
     * @internal
     */
    resolve?: (url: string, currentUrl: string, currentWorkingDirectory?: string) => ResolvedPath;

    /**
     * Source map
     * @internal
     */
    sourcesMap?: Map<number, SourceFile>;
}

/**
 * Transform options
 */
export declare interface TransformSyncOptions extends ParserSyncOptions, RenderOptions {}

/**
 * Transform options
 */
export declare interface TransformOptions extends ParserOptions, RenderOptions {}

/**
 * Parse result stats object
 */
export declare interface ParseResultStats {
    /**
     * Source file
     */
    src: string;
    /**
     * Bytes read
     */
    bytesIn: number;
    /**
     * Bytes read from imported files
     */
    importedBytesIn: number;

    /**
     * Tokenizing processing time
     */

    tokenize: string;
    /**
     * Parsing processing time
     */
    parse: string;
    /**
     * Minification processing time
     */
    minify: string;
    /**
     * Module processing time
     */
    module?: string;
    /**
     * Total time
     */
    total: string;
    /**
     * Imported files stats
     */
    imports: ParseResultStats[];
    /**
     * the stats of the inputs that follow the first input, when the input is an array. {@link bytesIn} counts every
     * input
     */
    inputs?: ParseResultStats[];

    /**
     * Nodes count
     */
    nodesCount: number;

    /**
     * Tokens count
     */
    tokensCount: number;

    /**
     * the nodes dropped by the parser: the nodes that are not valid, not parsed, malformed, not allowed in their
     * context, and the unknown nodes when {@link ParserOptions.lenient} is not `true`. the counters include the imported
     * files and the inputs that follow the first one
     */
    dropped: number;

    /**
     * the nodes dropped because they are not valid (`EnumAstNodeStatus.Invalid`): a declaration that does not
     * match its syntax when {@link ParserOptions.validation} is enabled, a selector or a prelude that is not valid
     */
    invalid: number;

    /**
     * the nodes dropped because they could not be parsed (`EnumAstNodeStatus.Unparsed`)
     */
    unparsed: number;

    /**
     * the nodes dropped because they are malformed (`EnumAstNodeStatus.Malformed`): `calc(1px +)`
     */
    malformed: number;

    /**
     * the nodes that do not match their syntax and are kept (`EnumAstNodeStatus.ValidationFailed`): the
     * declarations that are not valid in lenient mode, or that are not validated
     */
    validationFailed: number;

    /**
     * the file and the location of the dropped nodes, see {@link dropped}
     */
    droppedNodes: StatsNodeLocation[];

    /**
     * the file and the location of the nodes that do not match their syntax and are kept, see {@link validationFailed}
     */
    validationFailedNodes: StatsNodeLocation[];
}

/**
 * a node of the parse stats: a dropped node, or a node that does not match its syntax
 */
export declare interface StatsNodeLocation {
    /**
     * the file of the node: the imported file or the input it is read from. empty for css that is not read from a file
     */
    src: string;
    /**
     * the line of the start of the node
     */
    line: number;
    /**
     * the column of the start of the node
     */
    column: number;
    /**
     * the state of the node: a dropped node is `malformed`, `unparsed`, `invalid`, `disallowed` or `unknown` (the first
     * of its states, in this order). a node that is kept is `validationFailed`
     */
    reason: "malformed" | "unparsed" | "invalid" | "disallowed" | "unknown" | "validationFailed";
}

/**
 * Parse result object
 */
export declare interface ParseResult {
    /**
     * Parsed ast tree: the id of the stylesheet node in {@link ParseResult.arena}
     */
    ast: AstStyleSheet;
    /**
     * arena the ast nodes are stored in
     */
    arena: AstArena;
    /**
     * Parse errors
     */
    errors: ErrorDescription[];
    /**
     * Parse stats
     */
    stats: ParseResultStats;

    /**
     * CSS module mapping
     */
    mapping?: Record<string, string>;

    /**
     * CSS module variables
     * @private
     */
    cssModuleVariables?: Record<string, AstArenaNode>;

    /**
     * css module import mapping
     * @private
     */
    importMapping?: Record<string, Record<string, string>>;

    /**
     * CSS module reverse mapping
     * @private
     */
    revMapping?: Record<string, string>;
}

/**
 * Render stats
 */
export declare interface RenderResultStats {
    /**
     * Render time
     */
    total: string;
}

/**
 * Transform stats
 */
export declare interface TransformResultStats extends ParseResultStats {
    /**
     * Generated CSS size: the length of {@link TransformResult.code}
     */
    bytesOut: number;
    /**
     * Render time
     */
    render: string;
}

export { RenderResult, TransformResult } from "../printer/result.ts";

/**
 * Parse token options
 */
export declare interface ParseTokenOptions extends ParserOptions {}

/**
 * Tokenize result object
 * @internal
 */
export declare interface TokenizeResult {
    /**
     * Token
     */
    token: Token;
    /**
     * Bytes in
     */
    bytesIn: number;
}

/**
 * Matched selector object
 * @internal
 */
export declare interface MatchedSelector {
    /**
     * Matched selector
     */
    match: string[][];
    /**
     * Selector 1
     */
    selector1: string[][];
    /**
     * Selector 2
     */
    selector2: string[][];
    /**
     * Selectors partially match
     */
    eq: boolean;
}

/**
 * Variable scope info object
 * @internal
 */
export declare interface VariableScopeInfo {
    /**
     * Global scope
     */
    globalScope: boolean;
    /**
     * Parent nodes
     */
    parent: Set<AstRule | AstAtRule>;
    /**
     * Declaration count
     */
    declarationCount: number;
    /**
     * Replaceable
     */
    replaceable: boolean;
    /**
     * the variable is still referenced: a declaration is kept as it is written because its substitution produced an
     * invalid value. the declaration of the variable is not removed
     */
    referenced?: boolean;
    /**
     * Declaration node
     */
    node: AstDeclaration;
    /**
     * Declaration values
     */
    values: Token[];
}

/**
 * Source map object
 * @internal
 */
export declare interface SourceMapObject {
    /**
     * Source map version
     */
    version: number;
    /**
     * Source file
     */
    file?: string;
    /**
     * Source root
     */
    sourceRoot?: string;
    /**
     * Source files
     */
    sources?: Array<string | null>;
    /**
     * Source files content
     */
    sourcesContent?: Array<string | null>;
    /**
     * Variable names
     */
    names?: string[];
    /**
     * Mappings
     */
    mappings: string;
}
