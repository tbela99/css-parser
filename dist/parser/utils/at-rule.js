/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { getAtRuleSyntax, userSyntaxCount, userAtRulePreludes } from '../../validation/config.js';
import { trimArray, matchAllSyntaxes, createValidationContext } from '../../validation/match.js';

/**
 * validate the prelude of an at-rule against its syntax
 */
function matchAtRuleSyntax(arena, atRule, stream, options) {
    const syntaxRules = getAtRuleSyntax(arena, arena.name[atRule]);
    const syntax = syntaxRules?.getPreludeRules()?.slice?.(1);
    trimArray(arena, stream);
    if (syntax.length === 0) {
        return { success: true, errors: [] };
    }
    const { success, errors } = matchAllSyntaxes(arena, syntax, createValidationContext(arena, stream), options);
    // the user preludes of the at-rule are matched when its syntax does not match, see addUserSyntax()
    if (!success && userSyntaxCount > 0) {
        for (const prelude of userAtRulePreludes("@" + arena.resolveString(arena.name[atRule])) ?? []) {
            if (prelude.length === 0
                ? stream.length === 0
                : matchAllSyntaxes(arena, prelude, createValidationContext(arena, stream), options).success) {
                return { success: true, errors: [] };
            }
        }
    }
    return { success, errors };
}

export { matchAtRuleSyntax };
