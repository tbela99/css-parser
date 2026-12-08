/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.5.0
	License: MIT
 */
import { SyntaxLoweringEnum } from '../ast/types.js';

/**
 * the deprecated syntax lowering options and the flag that replaces them, see {@link resolveSyntaxLowering}
 */
const deprecatedOptions = [
    ["expandNestingRules", SyntaxLoweringEnum.NESTING_RULES, "NESTING_RULES"],
    ["expandIfSyntax", SyntaxLoweringEnum.IF_SYNTAX, "IF_SYNTAX"],
    ["evaluateMixins", SyntaxLoweringEnum.MIXINS, "MIXINS"],
    ["removePrefix", SyntaxLoweringEnum.PREFIXES, "PREFIXES"],
];
/**
 * the flags of {@link ParserSyncOptions.syntaxLowering}: a deprecated option (`expandNestingRules`, `expandIfSyntax`,
 * `evaluateMixins`, `removePrefix`) that is set, `true` or `false`, sets or clears its flag and a warning with the fix is
 * returned. the deprecated options are then removed: the library reads the flags, the options of a nested parse (an
 * imported stylesheet) are not reported again
 * @param options
 * @returns the deprecation warnings
 */
function resolveSyntaxLowering(options) {
    const warnings = [];
    let flags = options.syntaxLowering ?? SyntaxLoweringEnum.NONE;
    for (const [option, flag, name] of deprecatedOptions) {
        const value = options[option];
        if (value === undefined) {
            continue;
        }
        flags = value ? flags | flag : flags & ~flag;
        warnings.push({
            action: "ignore",
            message: value
                ? `deprecated option '${option}': use 'syntaxLowering: SyntaxLoweringEnum.${name}' instead, the flags are combined with '|'`
                : `deprecated option '${option}': remove it, the syntax lowering features are disabled unless their flag is set in 'syntaxLowering' (SyntaxLoweringEnum.${name})`,
        });
        delete options[option];
    }
    options.syntaxLowering = flags;
    return warnings;
}
/**
 * the options of the rendering of an ast parsed with `options` (`transform()`): the deprecated options are removed,
 * they are reported by the parser. the nested rules are not expanded again, the parser expanded them
 * @param options
 */
function renderSyntaxLowering(options) {
    const renderOptions = { ...options };
    resolveSyntaxLowering(renderOptions);
    renderOptions.syntaxLowering = renderOptions.syntaxLowering & ~SyntaxLoweringEnum.NESTING_RULES;
    return renderOptions;
}

export { renderSyntaxLowering, resolveSyntaxLowering };
