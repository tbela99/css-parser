/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
/**
 * type of a validation token: a node of the parsed value definition syntax, see {@link parseSyntax}
 */
var ValidationTokenEnum;
(function (ValidationTokenEnum) {
    /**
     * root of a parsed syntax: its children are the tokens of the definition
     */
    ValidationTokenEnum[ValidationTokenEnum["Root"] = 0] = "Root";
    /**
     * keyword, matched literally: `auto` in `auto | <length>`
     */
    ValidationTokenEnum[ValidationTokenEnum["Keyword"] = 1] = "Keyword";
    /**
     * type: `<length>`, `<color>`. a range is stored in `range`: `<length [0,∞]>`
     */
    ValidationTokenEnum[ValidationTokenEnum["PropertyType"] = 2] = "PropertyType";
    /**
     * syntax of a property, quoted in the angle brackets: `<'margin-top'>`
     */
    ValidationTokenEnum[ValidationTokenEnum["DeclarationType"] = 3] = "DeclarationType";
    /**
     * at-rule name: `@media`
     */
    ValidationTokenEnum[ValidationTokenEnum["AtRule"] = 4] = "AtRule";
    /**
     * syntax of a function, in the angle brackets: `<rgb()>`, `<light-dark()>`
     */
    ValidationTokenEnum[ValidationTokenEnum["FunctionDefinition"] = 5] = "FunctionDefinition";
    /**
     * `[`, start of a group. replaced by a {@link ValidationTokenEnum.Bracket} token when the group is parsed
     */
    ValidationTokenEnum[ValidationTokenEnum["OpenBracket"] = 6] = "OpenBracket";
    /**
     * `]`, end of a group
     */
    ValidationTokenEnum[ValidationTokenEnum["CloseBracket"] = 7] = "CloseBracket";
    /**
     * `(`, start of the arguments of a function or of a parenthesized group
     */
    ValidationTokenEnum[ValidationTokenEnum["OpenParenthesis"] = 8] = "OpenParenthesis";
    /**
     * `)`, end of the arguments of a function or of a parenthesized group
     */
    ValidationTokenEnum[ValidationTokenEnum["CloseParenthesis"] = 9] = "CloseParenthesis";
    /**
     * `,` separator
     */
    ValidationTokenEnum[ValidationTokenEnum["Comma"] = 10] = "Comma";
    /**
     * `|` combinator: exactly one of the values. replaced by a {@link ValidationTokenEnum.PipeToken} token when the syntax is parsed
     */
    ValidationTokenEnum[ValidationTokenEnum["Pipe"] = 11] = "Pipe";
    /**
     * `||` combinator: one or more of the values, in any order. replaced by a {@link ValidationTokenEnum.ColumnToken} token when the syntax is parsed
     */
    ValidationTokenEnum[ValidationTokenEnum["Column"] = 12] = "Column";
    /**
     * `*` multiplier: zero or more times. sets `isRepeatable` on the previous token
     */
    ValidationTokenEnum[ValidationTokenEnum["Star"] = 13] = "Star";
    /**
     * `{`, start of a range multiplier `{1,4}` or of the block of an at-rule
     */
    ValidationTokenEnum[ValidationTokenEnum["OpenCurlyBrace"] = 14] = "OpenCurlyBrace";
    /**
     * `}`, end of a range multiplier `{1,4}` or of the block of an at-rule. the range multiplier is stored in `match` of the previous token
     */
    ValidationTokenEnum[ValidationTokenEnum["CloseCurlyBrace"] = 15] = "CloseCurlyBrace";
    /**
     * `#` multiplier: one or more comma separated times. sets `isList` on the previous token
     */
    ValidationTokenEnum[ValidationTokenEnum["HashMark"] = 16] = "HashMark";
    /**
     * `?` multiplier: optional. sets `isOptional` on the previous token
     */
    ValidationTokenEnum[ValidationTokenEnum["QuestionMark"] = 17] = "QuestionMark";
    /**
     * function, with its arguments in `chi`: `rgb( <number>{3} )`
     */
    ValidationTokenEnum[ValidationTokenEnum["Function"] = 18] = "Function";
    /**
     * number: the bounds of a range multiplier `{1,4}` or of a range `[0,10]`
     */
    ValidationTokenEnum[ValidationTokenEnum["Number"] = 19] = "Number";
    /**
     * whitespace: values separated by a whitespace are matched in order
     */
    ValidationTokenEnum[ValidationTokenEnum["Whitespace"] = 20] = "Whitespace";
    /**
     * parenthesized group, with its tokens in `chi`
     */
    ValidationTokenEnum[ValidationTokenEnum["Parenthesis"] = 21] = "Parenthesis";
    /**
     * group, with its tokens in `chi`: `[ <length> | auto ]`
     */
    ValidationTokenEnum[ValidationTokenEnum["Bracket"] = 22] = "Bracket";
    /**
     * block of an at-rule, with its tokens in `chi`: `{ <declaration-list> }`
     */
    ValidationTokenEnum[ValidationTokenEnum["Block"] = 23] = "Block";
    /**
     * `+` multiplier: one or more times. sets `isRepeatableAtLeastOnce` on the previous token
     */
    ValidationTokenEnum[ValidationTokenEnum["Plus"] = 24] = "Plus";
    /**
     * `/` separator: `<'background-position'> / <'background-size'>`
     */
    ValidationTokenEnum[ValidationTokenEnum["Separator"] = 25] = "Separator";
    /**
     * `!` multiplier: the group must match at least one value. sets `isMandatatoryGroup` on the previous token
     */
    ValidationTokenEnum[ValidationTokenEnum["Exclamation"] = 26] = "Exclamation";
    /**
     * `&&` combinator: every value, in any order. replaced by a {@link ValidationTokenEnum.AmpersandToken} token when the syntax is parsed
     */
    ValidationTokenEnum[ValidationTokenEnum["Ampersand"] = 27] = "Ampersand";
    /**
     * alternatives of a `|` combinator, in `chi`: exactly one of them matches
     */
    ValidationTokenEnum[ValidationTokenEnum["PipeToken"] = 28] = "PipeToken";
    /**
     * alternatives of a `||` combinator, in `chi`: one or more of them match, in any order
     */
    ValidationTokenEnum[ValidationTokenEnum["ColumnToken"] = 29] = "ColumnToken";
    /**
     * operands of a `&&` combinator, in `l` and `r`: every one of them matches, in any order
     */
    ValidationTokenEnum[ValidationTokenEnum["AmpersandToken"] = 30] = "AmpersandToken";
    /**
     * parenthesized group of the prelude of an at-rule, with its tokens in `chi`: `( <media-feature> )`
     */
    ValidationTokenEnum[ValidationTokenEnum["Parens"] = 31] = "Parens";
    /**
     * pseudo-class or pseudo-element: `:hover`, `::before`
     */
    ValidationTokenEnum[ValidationTokenEnum["PseudoClassToken"] = 32] = "PseudoClassToken";
    /**
     * functional pseudo-class, with its arguments in `chi`: `:not( <complex-selector-list> )`
     */
    ValidationTokenEnum[ValidationTokenEnum["PseudoClassFunctionToken"] = 33] = "PseudoClassFunctionToken";
    /**
     * quoted string, matched literally: `'+'`
     */
    ValidationTokenEnum[ValidationTokenEnum["StringToken"] = 34] = "StringToken";
    /**
     * definition of an at-rule, with its prelude in `prelude` and its block in `chi`
     */
    ValidationTokenEnum[ValidationTokenEnum["AtRuleDefinition"] = 35] = "AtRuleDefinition";
    /**
     * declaration name, followed by a colon: `name:`
     */
    ValidationTokenEnum[ValidationTokenEnum["DeclarationNameToken"] = 36] = "DeclarationNameToken";
    /**
     * declaration of the block of an at-rule: its name in `nam`, its syntax in `val`
     */
    ValidationTokenEnum[ValidationTokenEnum["DeclarationDefinitionToken"] = 37] = "DeclarationDefinitionToken";
    /**
     * `;`, end of a declaration or of an at-rule without a block
     */
    ValidationTokenEnum[ValidationTokenEnum["SemiColon"] = 38] = "SemiColon";
    /**
     * single character, matched literally
     */
    ValidationTokenEnum[ValidationTokenEnum["Character"] = 39] = "Character";
    /**
     * `∞`, unbounded maximum of a range multiplier `{1,∞}` or of a range `[0,∞]`
     */
    ValidationTokenEnum[ValidationTokenEnum["InfinityToken"] = 40] = "InfinityToken";
    /**
     * `<`, start of a type, a property syntax or a function syntax. replaced by a {@link ValidationTokenEnum.PropertyType}, {@link ValidationTokenEnum.DeclarationType} or {@link ValidationTokenEnum.FunctionDefinition} token when the syntax is parsed
     */
    ValidationTokenEnum[ValidationTokenEnum["LessThan"] = 41] = "LessThan";
    /**
     * `>`, end of a type, a property syntax or a function syntax
     */
    ValidationTokenEnum[ValidationTokenEnum["GreaterThan"] = 42] = "GreaterThan";
    /**
     * end of token stream
     */
    ValidationTokenEnum[ValidationTokenEnum["EOF"] = 43] = "EOF";
    /**
     * optional group or tokens, used to group validation tokens
     *
     * ```ts
     * // <bg-layer>#? , <final-bg-layer> -> [<bg-layer>#? ,]? <final-bg-layer>
     * // , <angular-color-stop> ]#? -> [, <angular-color-stop> ]#?]?
     * ```
     */
    ValidationTokenEnum[ValidationTokenEnum["OptionalGroupToken"] = 44] = "OptionalGroupToken";
    /**
     * dimension token
     *
     * ```ts
     * // <time [0s,∞]> -> {
     * //     typ: ValidationTokenEnum.PropertyType
     * //     val: 'time',
     * //     range: {
     * //         min: ValidationNumberToken,
     * //         max: null | ValidationNumberToken | ValidationInfinityToken
     * //     }
     * // }
     * ```
     */
    ValidationTokenEnum[ValidationTokenEnum["Dimension"] = 45] = "Dimension";
    /**
     * `† `: no whitespace is allowed between the values
     */
    ValidationTokenEnum[ValidationTokenEnum["DisallowWhitespace"] = 46] = "DisallowWhitespace";
    /**
     * `:` separator: `<ident-token> : <declaration-value>?`
     */
    ValidationTokenEnum[ValidationTokenEnum["Colon"] = 47] = "Colon";
})(ValidationTokenEnum || (ValidationTokenEnum = {}));
/**
 * Keys of the validation config object
 */
var ValidationSyntaxGroupEnum;
(function (ValidationSyntaxGroupEnum) {
    /**
     * property syntaxes, keyed by the property name: `margin-top`, referenced as `<'margin-top'>`
     */
    ValidationSyntaxGroupEnum["Declarations"] = "declarations";
    /**
     * function and type syntaxes, keyed by their name without the angle brackets: `rgb()` for `<rgb()>`
     */
    ValidationSyntaxGroupEnum["Syntaxes"] = "syntaxes";
    /**
     * value types, keyed by their name without the angle brackets (`color` for `<color>`). referenced as {@link Syntaxes}
     */
    ValidationSyntaxGroupEnum["Types"] = "types";
    /**
     * pseudo-class and pseudo-element syntaxes, keyed by their name: `:hover`, `::before`, `:not()`
     */
    ValidationSyntaxGroupEnum["Selectors"] = "selectors";
    /**
     * at-rule syntaxes, keyed by the at-rule name with its `@`: `@media`. the descriptors of an at-rule are stored in
     * its `descriptors`
     */
    ValidationSyntaxGroupEnum["AtRules"] = "atRules";
    /**
     * names of the dimension units: `px`, `em`, `Hz`
     */
    ValidationSyntaxGroupEnum["Units"] = "units";
    /**
     * language codes, used to validate the `<lang-ident>` type (`<language-code>` is `<lang-ident>#`): `en`, `fr-CA`
     */
    ValidationSyntaxGroupEnum["Languages"] = "languages";
    /**
     * media features, keyed by their name: their value type (see {@link MediaFeatureType}), category and status
     */
    ValidationSyntaxGroupEnum["mediaFeatures"] = "mediaFeatures";
})(ValidationSyntaxGroupEnum || (ValidationSyntaxGroupEnum = {}));
/**
 * Types of media features
 */
var MediaFeatureType;
(function (MediaFeatureType) {
    /**
     * the value is `0` or `1`, or the feature is used without a value: `(grid: 1)`, `(grid)`
     */
    MediaFeatureType["BooleanType"] = "boolean";
    /**
     * the value is an integer: `(color: 8)`, `(min-color-index: 256)`
     */
    MediaFeatureType["IntergerType"] = "integer";
    /**
     * the value is one of the keywords of the feature: `(orientation: landscape)`, `(any-hover: hover)`
     */
    MediaFeatureType["KeywordType"] = "keyword";
    /**
     * the value is a length, or `0`: `(width >= 600px)`, `(height > 0)`
     */
    MediaFeatureType["LengthType"] = "length";
    /**
     * the value is a number: `(-webkit-device-pixel-ratio: 2)`
     */
    MediaFeatureType["NumberType"] = "number";
    /**
     * the value is a ratio `<number> / <number>`, or a number: `(aspect-ratio: 16/9)`, `(min-aspect-ratio: 1)`
     */
    MediaFeatureType["RatioType"] = "ratio";
    /**
     * the value is a resolution: `(min-resolution: 2dppx)`
     */
    MediaFeatureType["ResolutionType"] = "resolution";
    /**
     * the value is a string: `(-moz-os-version: "windows-win10")`
     */
    MediaFeatureType["StringType"] = "string";
})(MediaFeatureType || (MediaFeatureType = {}));

export { MediaFeatureType, ValidationSyntaxGroupEnum, ValidationTokenEnum };
