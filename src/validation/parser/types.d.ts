import { EnumToken } from "../../ast/types.ts";
import { LOC } from "../../syntax/constants.ts";
import { ValidationTokenEnum } from "./typedef.ts";

/**
 * position of a validation token in the syntax
 */
export interface Position {
    /**
     * offset
     */
    ind: number;
    /**
     * line
     */
    lin: number;
    /**
     * column
     */
    col: number;
}

/**
 * range of a numeric value: `<number [0,∞]>`
 */
export interface ValidationValueRangeMatch {
    /**
     * lower bound. null: -∞
     */
    min: ValidationNumberToken | null;
    /**
     * upper bound. null: ∞
     */
    max: ValidationNumberToken | null;
}

/**
 * range of a dimension: `<length [0,10px]>`
 */
export interface ValidationDimensionRangeMatch {
    /**
     * lower bound. null: -∞
     */
    min: ValidationDimensionToken | null;
    /**
     * upper bound. null: ∞
     */
    max: ValidationDimensionToken | null;
}

/**
 * Validation token
 */
export interface ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum;
    /**
     * token position
     */
    [LOC]: Position;
    /**
     * match a comma separated list
     */
    isList?: boolean;
    /**
     * source text of the token
     * @private
     */
    text?: string;
    // https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Values_and_units/Value_definition_syntax
    /**
     * token matches 0 or more times
     */
    isRepeatable?: boolean;
    // https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Values_and_units/Value_definition_syntax
    /**
     * token matches 1 or more times
     */
    isRepeatableAtLeastOnce?: boolean;
    // https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Values_and_units/Value_definition_syntax
    /**
     * token is optional
     */
    isOptional?: boolean;
    // https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Values_and_units/Value_definition_syntax

    /**
     * token is a mandatory group
     */
    isMandatatoryGroup?: boolean;
    /**
     * token matching rules
     */
    match?: {
        /**
         * token matches at least the specified number of times
         */
        min: ValidationNumberToken;
        /**
         * token matches at most the specified number of times.
         */
        max: ValidationNumberToken | null;
    };
    /**
     * tokan's value range
     */
    range?: ValidationValueRangeMatch | ValidationDimensionRangeMatch;
}

/**
 * `+`
 */
export interface AtLeastOneToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Plus;
}

/**
 * a character
 */
export interface ValidationCharacterToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Character;
    /**
     * token value
     */
    val: string;
}

/**
 * a string
 */
export interface ValidationStringToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.StringToken;
    /**
     * token value
     */
    val: string;
}

/**
 * `∞`
 */
export interface ValidationInfinityToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.InfinityToken;
}

/**
 * `;`
 */
export interface ValidationSemiColonToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.SemiColon;
}

/**
 * a pseudo class: `:hover`
 */
export interface ValidationPseudoClassToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.PseudoClassToken;
    /**
     * token value
     */
    val: string;
}

/**
 * the name of a declaration
 */
export interface ValidationDeclarationNameToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.DeclarationNameToken;
    /**
     * token value
     */
    val: string;
}

/**
 * a declaration: its name and the syntax of its value
 */
export interface ValidationDeclarationDefinitionToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.DeclarationDefinitionToken;
    /**
     * name of the declaration
     */
    nam: string;
    /**
     * syntax of the value
     */
    val: ValidationToken;
}

/**
 * a functional pseudo class: `:not(...)`
 */
export interface ValidationPseudoClassFunctionToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.PseudoClassFunctionToken;
    /**
     * token value
     */
    val: string;
    /**
     * nested tokens
     */
    chi: ValidationToken[];
}

/**
 * a parenthesized group
 */
export interface ParenthesisToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Parenthesis;
    /**
     * nested tokens
     */
    chi: ValidationToken[];
}

/**
 * the root of a parsed syntax
 */
export interface ValidationRootToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Root;
    /**
     * nested tokens
     */
    chi: ValidationToken[];
}

/**
 * Number token
 */
export interface ValidationNumberToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Number;
    /**
     * token value
     */
    val: number;
}

/**
 * an at-rule name: `@media`
 */
export interface ValidationAtRuleToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.AtRule;
    /**
     * token value
     */
    val: string;
}

/**
 * an at-rule name: `@media`
 */
export interface ValidationAtRule extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.AtRule;
    /**
     * token value
     */
    val: string;
}

/**
 * Dimension token: a bound of a range `[0,10px]`
 */
export interface ValidationDimensionToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Dimension;
    /**
     * token value
     */
    val: number;
    /**
     * unit, as written
     */
    unitText: string;
    /**
     * unit type
     */
    unit: keyof EnumToken;
}

/**
 * the definition of an at-rule: its name, its prelude and its block
 */
export interface ValidationAtRuleDefinitionToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.AtRuleDefinition;
    /**
     * token value
     */
    val: string;
    /**
     * syntax of the prelude
     */
    prelude?: ValidationToken[];
    /**
     * nested tokens
     */
    chi?: ValidationToken[];
}

/**
 * a keyword: `auto`
 */
export interface ValidationKeywordToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Keyword;
    /**
     * token value
     */
    val: string;
}

/**
 * a whitespace
 */
export interface ValidationWhitespaceToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Whitespace;
}

/**
 * a function: `blur(...)`
 */
export interface ValidationFunctionToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Function;
    /**
     * token value
     */
    val: string;
    /**
     * nested tokens
     */
    chi: ValidationToken[];
}

/**
 * `,`
 */
export interface ValidationCommaToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Comma;
}

/**
 * `|`
 */
export interface PipeToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Pipe;
}

/**
 * alternatives, exactly one matches: `a | b`
 */
export interface ValidationPipeToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.PipeToken;
    /**
     * the tokens of each alternative
     */
    chi: ValidationToken[][];
}

/**
 * a group: `[ ... ]`
 */
export interface ValidationBracketToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Bracket;
    /**
     * nested tokens
     */
    chi: ValidationToken[];
}

/**
 * a block: `{ ... }`
 */
export interface ValidationBlockToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Block;
    /**
     * nested tokens
     */
    chi: ValidationToken[];
}

/**
 * a parenthesized group: `( ... )`
 */
export interface ValidationParensToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Parens;
    /**
     * token value
     */
    val: "";
    /**
     * nested tokens
     */
    chi: ValidationToken[];
}

/**
 * `||`
 */
export interface ColumnToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Column;
}

/**
 * operands that match in any order: `a && b`
 */
export interface ValidationAmpersandToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.AmpersandToken;
    /**
     * left operand
     */
    l: ValidationToken[];
    /**
     * right operand
     */
    r: ValidationToken[];
}

/**
 * alternatives, one or more match, in any order: `a || b`
 */
export interface ValidationColumnToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.ColumnToken;
    /**
     * the tokens of each alternative
     */
    chi: ValidationToken[][];
}

/**
 * an optional group
 */
export interface ValidationOptionalGroupToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.OptionalGroupToken;
    /**
     * nested tokens
     */
    chi: ValidationToken[];
}

/**
 * a reference to the syntax of a property: `<'margin-left'>`
 */
export interface ValidationDeclarationToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.DeclarationType;
    /**
     * token value
     */
    val: string;
}

/**
 * a reference to a type: `<length>`
 */
export interface ValidationPropertyToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.PropertyType;
    /**
     * unit type
     */
    unit?: keyof EnumToken;
    /**
     * token value
     */
    val: string;
}

/**
 * a token with a text
 */
export interface KeywordToken extends ValidationToken {
    /**
     * token value
     */
    val: string;
}

/**
 * `[`
 */
export interface OpenBracketToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.OpenBracket;
}

/**
 * `]`
 */
export interface CloseBracketToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.CloseBracket;
}

/**
 * `(`
 */
export interface OpenParenthesisToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.OpenParenthesis;
}

/**
 * `)`
 */
export interface CloseParenthesisToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.CloseParenthesis;
}

/**
 * `&&`
 */
export interface AmpersandToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Ampersand;
}

/**
 * `!`
 */
export interface ExclamationToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Exclamation;
}

/**
 * `#`
 */
export interface FinalToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.HashMark;
}

/**
 * `/`
 */
export interface SeparatorToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Separator;
}

/**
 * `{`
 */
export interface OpenCurlyBraceToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.OpenCurlyBrace;
}

/**
 * `}`
 */
export interface CloseCurlyBraceToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.CloseCurlyBrace;
}

/**
 * `*`
 */
export interface StarToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Star;
}

/**
 * `?`
 */
export interface OptionalToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.QuestionMark;
}

/**
 * a function: `blur(...)`
 */
export interface ValidationFunctionToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.Function;
    /**
     * token value
     */
    val: string;
    /**
     * nested tokens
     */
    chi: ValidationToken[];
}

/**
 * a reference to the syntax of a function: `<blur()>`
 */
export interface ValidationFunctionDefinitionToken extends ValidationToken {
    /**
     * token type
     */
    typ: ValidationTokenEnum.FunctionDefinition;
    /**
     * token value
     */
    val: string;
}
