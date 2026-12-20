/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { getAtRuleSyntax } from '../../validation/config.js';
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
    return { success, errors };
}

export { matchAtRuleSyntax };
