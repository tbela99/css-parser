// the options of the syntax lowering, see Features: the deprecated options set the flags. this module only
// depends on the types: the parser and the renderer import it
import type { ErrorDescription, ParserSyncOptions, RenderOptions } from "../@types/index.d.ts";
import { type ColorType, Features, MergeRulesEnum, ParseMode } from "../ast/types.ts";

/**
 * the deprecated boolean options of the features, replaced by the flags of {@link ParserSyncOptions.features}
 */
type DeprecatedOption =
    | "expandNestingRules"
    | "expandIfSyntax"
    | "evaluateMixins"
    | "removePrefix"
    | "computeCalcExpression"
    | "computeShorthand"
    | "computeTransform"
    | "inlineCssVariables"
    | "optimizeSelectors"
    | "nestingRules"
    | "minifyAST"
    | "removeEmpty"
    | "removeCharset"
    | "removeDuplicateDeclarations"
    | "keepMixins";

/**
 * the deprecated syntax lowering options, the flag that replaces them and whether the option is the inverse of the flag
 * (`nestingRules: false` sets {@link Features.EXPAND_NESTING_RULES}), see {@link resolveFeatures}
 */
const deprecatedOptions: ReadonlyArray<[DeprecatedOption, Features, string, boolean?]> = [
    ["expandNestingRules", Features.EXPAND_NESTING_RULES, "EXPAND_NESTING_RULES"],
    ["expandIfSyntax", Features.EXPAND_IF_SYNTAX, "EXPAND_IF_SYNTAX"],
    ["evaluateMixins", Features.MIXINS, "MIXINS"],
    ["removePrefix", Features.REMOVE_PREFIXES, "REMOVE_PREFIXES"],
    ["computeCalcExpression", Features.COMPUTE_CALC_EXPRESSION, "COMPUTE_CALC_EXPRESSION"],
    ["computeShorthand", Features.COMPUTE_SHORTHAND, "COMPUTE_SHORTHAND"],
    ["computeTransform", Features.COMPUTE_TRANSFORM, "COMPUTE_TRANSFORM"],
    ["inlineCssVariables", Features.INLINE_CSS_VARIABLES, "INLINE_CSS_VARIABLES"],
    ["optimizeSelectors", Features.OPTIMIZE_SELECTORS, "OPTIMIZE_SELECTORS"],
    ["nestingRules", Features.EXPAND_NESTING_RULES, "EXPAND_NESTING_RULES", true],
    ["minifyAST", Features.MINIFY_AST, "MINIFY_AST"],
    ["removeEmpty", Features.REMOVE_EMPTY_RULES, "REMOVE_EMPTY_RULES"],
    ["removeCharset", Features.REMOVE_CHARSET, "REMOVE_CHARSET"],
    // only the boolean values are deprecated: a string or an array lists the properties whose duplicates are kept
    ["removeDuplicateDeclarations", Features.REMOVE_DUPLICATE_DECLARATIONS, "REMOVE_DUPLICATE_DECLARATIONS"],
    ["keepMixins", Features.KEEP_MIXINS, "KEEP_MIXINS"],
];

/**
 * the flags of {@link ParserSyncOptions.features}, {@link Features.DEFAULT} when it is not set: a
 * deprecated option (`expandNestingRules`, `nestingRules`, `expandIfSyntax`, `evaluateMixins`, `removePrefix`, `computeCalcExpression`,
 * `computeShorthand`, `computeTransform`, `inlineCssVariables`, `optimizeSelectors`, `minifyAST`, `removeEmpty`,
 * `removeCharset`, `removeDuplicateDeclarations`, `keepMixins`) that is set, `true` or `false`, sets or clears its flag
 * (`nestingRules` is the inverse: `false` sets {@link Features.EXPAND_NESTING_RULES}, `true` clears it). a string or an
 * array of `removeDuplicateDeclarations` is not deprecated, it is kept
 * and a warning with the fix is returned. the deprecated options are then removed: the library reads the flags, the options of a nested parse (an
 * imported stylesheet) are not reported again
 * @param options
 * @returns the deprecation warnings
 */
export function resolveFeatures(
    options: Pick<ParserSyncOptions, "features" | "mode" | "fastMode" | DeprecatedOption>,
): ErrorDescription[] {
    const warnings: ErrorDescription[] = resolveMode(options);
    let flags: Features = options.features ?? Features.DEFAULT;

    for (const [option, flag, name, inverse] of deprecatedOptions) {
        const value: boolean | string | string[] | undefined = options[option];

        // the list of the properties whose duplicate declarations are kept is not deprecated
        if (value == null || typeof value === "string" || Array.isArray(value)) {
            continue;
        }

        const set: boolean = inverse ? !value : Boolean(value);

        flags = set ? flags | flag : flags & ~flag;
        warnings.push({
            action: "ignore",
            message: set
                ? `deprecated option '${option}': add the flag to 'features' instead: 'features: Features.DEFAULT | Features.${name}'`
                : `deprecated option '${option}': remove the flag from 'features' instead: 'features: Features.DEFAULT & ~Features.${name}'`,
        });

        delete options[option];
    }

    options.features = flags;

    return warnings;
}

/**
 * the flags of {@link ParseMode}: a mode with another bit is not valid
 */
const parseModeFlags: number = ParseMode.WHITE_SPACE | ParseMode.FAST | ParseMode.DEFAULT;

/**
 * the parse features of the skip modes, see {@link ParseMode.WHITE_SPACE}: they are kept by {@link applySkipModeOptions}
 * @internal
 */
export const skipModeFeatures: number =
    Features.PARSE_AT_RULE_PRELUDES | Features.PARSE_SELECTORS | Features.PARSE_VALUES | Features.PARSE_CUSTOM_PROPERTIES;

/**
 * the settings of the skip modes (see {@link ParseMode.WHITE_SPACE}): the css is not validated nor minified, the colors
 * are not parsed unless they are converted (see {@link applySkipModeOptions}). they are the defaults of the options:
 * an option that is given is kept
 */
export const skipModeOptions: Readonly<ParserSyncOptions> = Object.freeze({
    minify: false,
    minifyValues: false,
    convertColor: false,
    validation: false,
    resolveImport: false,
    mergeRules: MergeRulesEnum.None,
    // the empty nodes are removed in all the modes: it is cheap
    features: Features.REMOVE_EMPTY_RULES,
});

/**
 * apply the settings of the skip modes (see {@link skipModeOptions}) to the options that are not given. the colors are
 * parsed when they are converted (`convertColor`), unless `parseColor` is given
 * @param options the options of the parse, the defaults merged
 * @param given the options of the caller: an option that is set is kept
 *
 * @internal
 */
export function applySkipModeOptions(
    options: Omit<ParserSyncOptions, "visitor"> & Pick<RenderOptions, "convertColor" | "minifyValues">,
    given: Omit<ParserSyncOptions, "visitor"> & Pick<RenderOptions, "convertColor" | "minifyValues">,
): void {
    for (const key in skipModeOptions) {
        if (given[key as keyof typeof given] == null) {
            // @ts-ignore
            options[key] = skipModeOptions[key as keyof typeof skipModeOptions];
        }
    }

    // `minify: true` minifies the parsed values too, unless `minifyValues` is given
    if (given.minifyValues == null && given.minify != null) {
        options.minifyValues = !!given.minify;
    }

    if (given.parseColor == null) {
        options.parseColor = options.convertColor != null && options.convertColor !== false;
    }
}

/**
 * true if a mode is a combination of the modes of {@link ParseMode}: the bits of {@link ParseMode.WHITE_SPACE} are set
 * together
 * @param mode
 */
function isValidMode(mode: number): boolean {
    return (
        typeof mode === "number" &&
        Number.isInteger(mode) &&
        mode > 0 &&
        (mode & ~parseModeFlags) === 0 &&
        ((mode & ParseMode.WHITE_SPACE) === 0 || (mode & ParseMode.WHITE_SPACE) === ParseMode.WHITE_SPACE)
    );
}

/**
 * the mode of the options, before they are resolved: {@link ParserSyncOptions.mode}, or the deprecated `fastMode`
 * when the mode is not set
 * @param options
 */
export function parseMode(options: Pick<ParserSyncOptions, "mode" | "fastMode"> | null | undefined): ParseMode {
    if (options?.mode != null) {
        const mode: number = options.mode;

        // the modes are combined: DEFAULT wins over the other modes, FAST wins over WHITE_SPACE
        if (!isValidMode(mode) || mode & ParseMode.DEFAULT) {
            return ParseMode.DEFAULT;
        }

        return mode & ParseMode.FAST ? ParseMode.FAST : ParseMode.WHITE_SPACE;
    }

    return options?.fastMode ? ParseMode.FAST : ParseMode.DEFAULT;
}

/**
 * set {@link ParserSyncOptions.mode} when it or `fastMode` is set: the deprecated `fastMode` is replaced by the mode (the mode takes precedence when
 * both are set) and removed, a warning with the fix is returned. the modes are combined:
 * {@link ParseMode.DEFAULT} wins over the other modes, {@link ParseMode.FAST} wins over {@link ParseMode.WHITE_SPACE}. a
 * mode that is not a combination of the modes is reported and replaced by {@link ParseMode.DEFAULT}
 * @param options
 * @returns the warnings
 */
export function resolveMode(options: Pick<ParserSyncOptions, "mode" | "fastMode">): ErrorDescription[] {
    const warnings: ErrorDescription[] = [];

    // the options that set no mode are not changed: the mode is ParseMode.DEFAULT
    if (options.mode == null && options.fastMode == null) {
        return warnings;
    }

    if (options.fastMode != null) {
        warnings.push({
            action: "ignore",
            message: `deprecated option 'fastMode': use 'mode: ParseMode.${options.fastMode ? "FAST" : "DEFAULT"}' instead`,
        });
    }

    if (options.mode != null && !isValidMode(options.mode)) {
        warnings.push({
            action: "ignore",
            message: `invalid option 'mode': ${String(options.mode)}. ParseMode.DEFAULT is used`,
        });
    }

    options.mode = parseMode(options);
    delete options.fastMode;

    return warnings;
}

/**
 * the options of the rendering of an ast parsed with `options` (`transform()`): the deprecated options are removed,
 * they are reported by the parser. the nested rules are not expanded again, the parser expanded them
 * @param options
 */
export function renderFeatures<T extends Parameters<typeof resolveFeatures>[0]>(options: T): T {
    const renderOptions: T = { ...options };

    // the skip modes: the features of skipModeOptions when they are not given
    if (renderOptions.features == null && parseMode(renderOptions) === ParseMode.WHITE_SPACE) {
        renderOptions.features = skipModeOptions.features;
    }

    resolveFeatures(renderOptions);
    renderOptions.features = renderOptions.features! & ~Features.EXPAND_NESTING_RULES;

    return renderOptions;
}
