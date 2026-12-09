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
    | "optimizeSelectors";

/**
 * the deprecated syntax lowering options and the flag that replaces them, see {@link resolveFeatures}
 */
const deprecatedOptions: ReadonlyArray<[DeprecatedOption, Features, string]> = [
    ["expandNestingRules", Features.EXPAND_NESTING_RULES, "EXPAND_NESTING_RULES"],
    ["expandIfSyntax", Features.IF_SYNTAX, "IF_SYNTAX"],
    ["evaluateMixins", Features.MIXINS, "MIXINS"],
    ["removePrefix", Features.REMOVE_PREFIXES, "REMOVE_PREFIXES"],
    ["computeCalcExpression", Features.COMPUTE_CALC_EXPRESSION, "COMPUTE_CALC_EXPRESSION"],
    ["computeShorthand", Features.COMPUTE_SHORTHAND, "COMPUTE_SHORTHAND"],
    ["computeTransform", Features.COMPUTE_TRANSFORM, "COMPUTE_TRANSFORM"],
    ["inlineCssVariables", Features.INLINE_CSS_VARIABLES, "INLINE_CSS_VARIABLES"],
    ["optimizeSelectors", Features.OPTIMIZE_SELECTORS, "OPTIMIZE_SELECTORS"],
];

/**
 * the flags of {@link ParserSyncOptions.features}, {@link Features.DEFAULT} when it is not set: a
 * deprecated option (`expandNestingRules`, `expandIfSyntax`, `evaluateMixins`, `removePrefix`, `computeCalcExpression`,
 * `computeShorthand`, `computeTransform`, `inlineCssVariables`, `optimizeSelectors`) that is set, `true` or `false`, sets or clears its flag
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

    for (const [option, flag, name] of deprecatedOptions) {
        const value: boolean | undefined = options[option];

        if (value === undefined) {
            continue;
        }

        flags = value ? flags | flag : flags & ~flag;
        warnings.push({
            action: "ignore",
            message: value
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
