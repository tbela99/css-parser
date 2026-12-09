/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.5.0
	License: MIT
 */
import { Features } from '../ast/types.js';

/**
 * the deprecated syntax lowering options and the flag that replaces them, see {@link resolveFeatures}
 */
const deprecatedOptions = [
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
function resolveFeatures(options) {
    const warnings = [];
    let flags = options.features ?? Features.DEFAULT;
    for (const [option, flag, name] of deprecatedOptions) {
        const value = options[option];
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
function renderFeatures(options) {
    const renderOptions = { ...options };
    resolveFeatures(renderOptions);
    renderOptions.features = renderOptions.features & ~Features.EXPAND_NESTING_RULES;
    return renderOptions;
}

export { renderFeatures, resolveFeatures };
