/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { getAtRuleSyntax } from '../../validation/config.js';
import { trimArray, matchAllSyntaxes, createValidationContext } from '../../validation/match.js';

/**
 * parse and validate the prelude of `@font-feature-values`
 */
function parseAtRuleFontFeatureValues(arena, stream, context, options = {}) {
    const syntaxRules = getAtRuleSyntax(arena, arena.name[context]);
    const syntax = syntaxRules?.getPreludeRules()?.slice?.(1);
    trimArray(arena, stream);
    const { success, errors /* , ...all */ } = matchAllSyntaxes(arena, syntax, createValidationContext(arena, stream), options);
    return { success, errors };
}

export { parseAtRuleFontFeatureValues };
