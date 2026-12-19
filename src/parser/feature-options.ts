// the options of the syntax lowering, see Features: the deprecated options set the flags. this module only
// depends on the types: the parser and the renderer import it
import type { ErrorDescription, ParserSyncOptions } from "../@types/index.d.ts";
import { Features } from "../ast/types.ts";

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
    options: Pick<ParserSyncOptions, "features" | DeprecatedOption>,
): ErrorDescription[] {
    const warnings: ErrorDescription[] = [];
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
 * the options of the rendering of an ast parsed with `options` (`transform()`): the deprecated options are removed,
 * they are reported by the parser. the nested rules are not expanded again, the parser expanded them
 * @param options
 */
export function renderFeatures<T extends Parameters<typeof resolveFeatures>[0]>(options: T): T {
    const renderOptions: T = { ...options };

    resolveFeatures(renderOptions);
    renderOptions.features = renderOptions.features! & ~Features.EXPAND_NESTING_RULES;

    return renderOptions;
}
