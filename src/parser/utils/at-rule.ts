import type { Token, ParserOptions, ValidationOptions, ErrorDescription } from "../../@types/index.d.ts";
import type { AstArena } from "../../ast/arena.ts";
import type { ValidationToken } from "../../validation/parser/types.d.ts";
import { getAtRuleSyntax, userAtRulePreludes, userSyntaxCount } from "../../validation/config.ts";
import { createValidationContext, matchAllSyntaxes, trimArray } from "../../validation/match.ts";

/**
 * validate the prelude of an at-rule against its syntax
 */
export function matchAtRuleSyntax(
    arena: AstArena,
    atRule: Token,
    stream: Token[],
    options: ParserOptions | ValidationOptions,
): {
    success: boolean;
    errors: ErrorDescription[];
} {
    const syntaxRules = getAtRuleSyntax(arena, arena.name[atRule]);
    const syntax: ValidationToken[] = syntaxRules?.getPreludeRules()?.slice?.(1) as ValidationToken[];

    trimArray(arena, stream);

    if (syntax.length === 0) {
        return { success: true, errors: [] };
    }

    const { success, errors } = matchAllSyntaxes(arena, syntax, createValidationContext(arena, stream), options);

    // the user preludes of the at-rule are matched when its syntax does not match, see addUserSyntax()
    if (!success && userSyntaxCount > 0) {
        for (const prelude of userAtRulePreludes("@" + arena.resolveString(arena.name[atRule])) ?? []) {
            if (
                prelude.length === 0
                    ? stream.length === 0
                    : matchAllSyntaxes(arena, prelude, createValidationContext(arena, stream), options).success
            ) {
                return { success: true, errors: [] };
            }
        }
    }

    return { success, errors };
}
