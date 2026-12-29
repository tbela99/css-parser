// the types of the syntax matcher (see ./match.ts, ./declaration.ts, ./rule.ts, ./validate.ts, ./user.ts and
// ./media.ts), and the values they share

import type { AstNode, ErrorDescription, Token } from "../@types/index.d.ts";
import type { ValidationTraceEntry } from "../@types/validation.d.ts";
import type { AstArena } from "../ast/arena.ts";
import { ValidationSyntaxGroupEnum } from "../validation/parser/typedef.ts";
import type { MediaFeatureType } from "../validation/parser/typedef.ts";
import type { ValidationToken } from "../validation/parser/types.d.ts";

/**
 * the result of {@link matchSyntax} and {@link matchDeclaration}
 */
export interface MatchResult {
    /**
     * true if the value matches the syntax
     */
    valid: boolean;
    /**
     * the errors of the match: why the value does not match. empty when the value is valid
     */
    errors: ErrorDescription[];
    /**
     * the arena of the tokens: the arena that was given, or a new arena when the value is a string. a string is parsed in
     * a new arena that is returned here: the parse does not grow an arena of the caller, the arena is released with the
     * result
     */
    arena: AstArena;
    /**
     * the tokens that were matched, in {@link arena}
     */
    tokens: Token[];
    /**
     * the syntaxes that matched the tokens, see {@link AstArena.getTrace}: the trace is always captured. null when the
     * value is invalid, for a selector and an at-rule, and when the syntax cannot be traced: a syntax
     * that is not a type, a declaration or a function (`<length> <color>?`), a value that contains `var()` or a custom
     * function. when the value of a type cannot be traced in detail, the trace is the type alone
     */
    trace: ValidationTraceEntry[] | null;
}

/**
 * the result of {@link matchDeclaration}
 */
export interface DeclarationMatchResult extends MatchResult {
    /**
     * the declaration that was matched, in {@link MatchResult.arena}
     */
    declaration: AstNode;
}

/**
 * the result of {@link matchSelector}
 */
export interface RuleMatchResult extends MatchResult {
    /**
     * the rule that was parsed, in {@link MatchResult.arena}. null when the parser dropped it: the selector is not
     * valid, see {@link MatchResult.errors}
     */
    rule: AstNode | null;
}

/**
 * the result of {@link matchAtRule}
 */
export interface AtRuleMatchResult extends MatchResult {
    /**
     * the at-rule that was parsed, in {@link MatchResult.arena}. null when the parser dropped it: the prelude is not
     * valid, see {@link MatchResult.errors}
     */
    atRule: AstNode | null;
}

/**
 * the options of {@link validateSyntax}
 */
export interface ValidateSyntaxOptions {
    /**
     * capture the validation trace of the valid declarations, read it with `arena.getTrace(id)` and in
     * {@link MatchResult.trace}. false by default
     */
    trace?: boolean;
    /**
     * validate the children of a stylesheet, a rule or an at-rule too: the declarations, the rules and the at-rules
     * they contain, at any depth. false by default: only the node is validated
     */
    recursive?: boolean;
}

/**
 * the result of {@link validateSyntax}
 */
export interface SyntaxValidationResult extends MatchResult {
    /**
     * the node that was validated: the declaration, the rule or the at-rule
     */
    node: AstNode;
    /**
     * the nodes that are not valid: the node, and its children when they are validated
     * ({@link ValidateSyntaxOptions.recursive}). {@link MatchResult.valid} is true when it is empty
     */
    invalid: AstNode[];
}

/**
 * a user media feature, see {@link defineMediaFeature}
 */
export interface UserMediaFeature {
    /**
     * the type of its value: `MediaFeatureType.LengthType` (`"length"`), `MediaFeatureType.KeywordType`
     * (`"keyword"`), ...
     */
    type: MediaFeatureType | `${MediaFeatureType}`;
    /**
     * the keywords of a keyword media feature: `["fast", "slow"]`. the values of a boolean media feature, `0` and `1`,
     * are implied
     */
    values?: string[] | [0, 1] | [1, 0];
    /**
     * the range of the value of a numeric media feature, the bounds are included: a length in `px`, a resolution in
     * `dppx`. it applies to a value the media feature is equal to (`(foo: 1px)`), not to a comparison (`(foo > 1px)`)
     */
    range?: {
        /**
         * the minimum value. no lower bound when it is omitted
         */
        min?: number;
        /**
         * the maximum value. no upper bound when it is omitted
         */
        max?: number;
    };
    /**
     * define the `min-` and `max-` prefixed names of a media feature of a range type: `min-foo` and `max-foo`. true by
     * default
     */
    prefixes?: boolean;
}

/**
 * the parsed syntaxes, by syntax
 */
export const parsedSyntaxes: Map<string, ValidationToken[]> = new Map();

/**
 * a user syntax, see {@link addUserSyntax}
 */
export interface UserSyntax {
    /**
     * the syntax, in the [CSS value definition syntax](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Values_and_units/Value_definition_syntax) used by mdn-data and @webref/css
     */
    syntax: string;
}

/**
 * a user at-rule, see {@link addUserSyntax}
 */
export interface UserAtRuleSyntax {
    /**
     * the syntax of the at-rule: `@name <prelude> { <declaration-list> }`. required for an at-rule that is not defined.
     * the prelude of an at-rule that is defined is augmented: the user prelude is matched when the prelude does not
     * match its syntax, its block is the block of the definition
     */
    syntax?: string;
    /**
     * the syntaxes of the descriptors, by name: a string, or an object like the descriptors of local-patch.json. a
     * descriptor that is defined is augmented, the others are added
     */
    descriptors?: Record<string, string | UserSyntax>;
}

/**
 * the user syntaxes, organized like the syntaxes of the library (src/data/validation.json): by group
 * ({@link ValidationSyntaxGroupEnum}), then by name, with the keys of the json
 *
 * - {@link ValidationSyntaxGroupEnum.Declarations}: the declarations, by name: `width`, referenced as `<'width'>`
 * - {@link ValidationSyntaxGroupEnum.Syntaxes}: the functions and the types, by name: `brand()` for `<brand()>`,
 *   `color` for `<color>`
 * - {@link ValidationSyntaxGroupEnum.Types}: the types, by name: `color` for `<color>`
 * - {@link ValidationSyntaxGroupEnum.Selectors}: the pseudo classes and the pseudo elements: `:name`, `::name`,
 *   `:name()`
 * - {@link ValidationSyntaxGroupEnum.AtRules}: the at-rules, by name: `@name`
 */
export interface UserSyntaxes {
    /**
     * the declarations, by name: `width`, referenced as `<'width'>`
     */
    [ValidationSyntaxGroupEnum.Declarations]?: Record<string, UserSyntax>;
    /**
     * the functions and the types, by name: `brand()` for `<brand()>`, `color` for `<color>`
     */
    [ValidationSyntaxGroupEnum.Syntaxes]?: Record<string, UserSyntax>;
    /**
     * the types, by name: `color` for `<color>`
     */
    [ValidationSyntaxGroupEnum.Types]?: Record<string, UserSyntax>;
    /**
     * the pseudo classes, the pseudo elements and the pseudo functions: `:name`, `::name`, `:name()`
     */
    [ValidationSyntaxGroupEnum.Selectors]?: Record<string, UserSyntax>;
    /**
     * the at-rules, by name: `@name`
     */
    [ValidationSyntaxGroupEnum.AtRules]?: Record<string, UserAtRuleSyntax>;
}

/**
 * the names of user syntaxes, by group, see {@link removeUserSyntax}
 */
export interface UserSyntaxNames {
    /**
     * the declarations: `width`
     */
    [ValidationSyntaxGroupEnum.Declarations]?: string[];
    /**
     * the functions and the types: `brand()`, `color`
     */
    [ValidationSyntaxGroupEnum.Syntaxes]?: string[];
    /**
     * the types: `color`
     */
    [ValidationSyntaxGroupEnum.Types]?: string[];
    /**
     * the pseudo classes, the pseudo elements and the pseudo functions: `:name`, `::name`, `:name()`
     */
    [ValidationSyntaxGroupEnum.Selectors]?: string[];
    /**
     * the at-rules: all their user syntaxes are removed. or the user descriptors to remove, by at-rule name
     */
    [ValidationSyntaxGroupEnum.AtRules]?: string[] | Record<string, string[]>;
}
