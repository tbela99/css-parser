/**
 * type of a validation token: a node of the parsed value definition syntax, see {@link parseSyntax}
 */
export enum ValidationTokenEnum {
    /**
     * root of a parsed syntax: its children are the tokens of the definition
     */
    Root,
    /**
     * keyword, matched literally: `auto` in `auto | <length>`
     */
    Keyword,
    /**
     * type: `<length>`, `<color>`. a range is stored in `range`: `<length [0,∞]>`
     */
    PropertyType,
    /**
     * syntax of a property, quoted in the angle brackets: `<'margin-top'>`
     */
    DeclarationType,
    /**
     * at-rule name: `@media`
     */
    AtRule,
    /**
     * syntax of a function, in the angle brackets: `<rgb()>`, `<light-dark()>`
     */
    FunctionDefinition,
    /**
     * `[`, start of a group. replaced by a {@link ValidationTokenEnum.Bracket} token when the group is parsed
     */
    OpenBracket,
    /**
     * `]`, end of a group
     */
    CloseBracket,
    /**
     * `(`, start of the arguments of a function or of a parenthesized group
     */
    OpenParenthesis,
    /**
     * `)`, end of the arguments of a function or of a parenthesized group
     */
    CloseParenthesis,
    /**
     * `,` separator
     */
    Comma,
    /**
     * `|` combinator: exactly one of the values. replaced by a {@link ValidationTokenEnum.PipeToken} token when the syntax is parsed
     */
    Pipe,
    /**
     * `||` combinator: one or more of the values, in any order. replaced by a {@link ValidationTokenEnum.ColumnToken} token when the syntax is parsed
     */
    Column,
    /**
     * `*` multiplier: zero or more times. sets `isRepeatable` on the previous token
     */
    Star,
    /**
     * `{`, start of a range multiplier `{1,4}` or of the block of an at-rule
     */
    OpenCurlyBrace,
    /**
     * `}`, end of a range multiplier `{1,4}` or of the block of an at-rule. the range multiplier is stored in `match` of the previous token
     */
    CloseCurlyBrace,
    /**
     * `#` multiplier: one or more comma separated times. sets `isList` on the previous token
     */
    HashMark,
    /**
     * `?` multiplier: optional. sets `isOptional` on the previous token
     */
    QuestionMark,
    /**
     * function, with its arguments in `chi`: `rgb( <number>{3} )`
     */
    Function,
    /**
     * number: the bounds of a range multiplier `{1,4}` or of a range `[0,10]`
     */
    Number,
    /**
     * whitespace: values separated by a whitespace are matched in order
     */
    Whitespace,
    /**
     * parenthesized group, with its tokens in `chi`
     */
    Parenthesis,
    /**
     * group, with its tokens in `chi`: `[ <length> | auto ]`
     */
    Bracket,
    /**
     * block of an at-rule, with its tokens in `chi`: `{ <declaration-list> }`
     */
    Block,
    /**
     * `+` multiplier: one or more times. sets `isRepeatableAtLeastOnce` on the previous token
     */
    Plus,
    /**
     * `/` separator: `<'background-position'> / <'background-size'>`
     */
    Separator,
    /**
     * `!` multiplier: the group must match at least one value. sets `isMandatatoryGroup` on the previous token
     */
    Exclamation,
    /**
     * `&&` combinator: every value, in any order. replaced by a {@link ValidationTokenEnum.AmpersandToken} token when the syntax is parsed
     */
    Ampersand,
    /**
     * alternatives of a `|` combinator, in `chi`: exactly one of them matches
     */
    PipeToken,
    /**
     * alternatives of a `||` combinator, in `chi`: one or more of them match, in any order
     */
    ColumnToken,
    /**
     * operands of a `&&` combinator, in `l` and `r`: every one of them matches, in any order
     */
    AmpersandToken,
    /**
     * parenthesized group of the prelude of an at-rule, with its tokens in `chi`: `( <media-feature> )`
     */
    Parens,
    /**
     * pseudo-class or pseudo-element: `:hover`, `::before`
     */
    PseudoClassToken,
    /**
     * functional pseudo-class, with its arguments in `chi`: `:not( <complex-selector-list> )`
     */
    PseudoClassFunctionToken,
    /**
     * quoted string, matched literally: `'+'`
     */
    StringToken,
    /**
     * definition of an at-rule, with its prelude in `prelude` and its block in `chi`
     */
    AtRuleDefinition,
    /**
     * declaration name, followed by a colon: `name:`
     */
    DeclarationNameToken,
    /**
     * declaration of the block of an at-rule: its name in `nam`, its syntax in `val`
     */
    DeclarationDefinitionToken,
    /**
     * `;`, end of a declaration or of an at-rule without a block
     */
    SemiColon,
    /**
     * single character, matched literally
     */
    Character,
    /**
     * `∞`, unbounded maximum of a range multiplier `{1,∞}` or of a range `[0,∞]`
     */
    InfinityToken,
    /**
     * `<`, start of a type, a property syntax or a function syntax. replaced by a {@link ValidationTokenEnum.PropertyType}, {@link ValidationTokenEnum.DeclarationType} or {@link ValidationTokenEnum.FunctionDefinition} token when the syntax is parsed
     */
    LessThan,
    /**
     * `>`, end of a type, a property syntax or a function syntax
     */
    GreaterThan,
    /**
     * end of token stream
     */
    EOF,
    /**
     * optional group or tokens, used to group validation tokens
     *
     * ```ts
     * // <bg-layer>#? , <final-bg-layer> -> [<bg-layer>#? ,]? <final-bg-layer>
     * // , <angular-color-stop> ]#? -> [, <angular-color-stop> ]#?]?
     * ```
     */
    OptionalGroupToken,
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
    Dimension,
    /**
     * `† `: no whitespace is allowed between the values
     */
    DisallowWhitespace,
    /**
     * `:` separator: `<ident-token> : <declaration-value>?`
     */
    Colon,
}

/**
 * Keys of the validation config object
 */
export enum ValidationSyntaxGroupEnum {
    /**
     * property syntaxes, keyed by the property name: `margin-top`, referenced as `<'margin-top'>`
     */
    Declarations = "declarations",
    /**
     * function and type syntaxes, keyed by their name without the angle brackets: `rgb()` for `<rgb()>`
     */
    Syntaxes = "syntaxes",
    /**
     * value types, keyed by their name without the angle brackets (`color` for `<color>`). referenced as {@link Syntaxes}
     */
    Types = "types",
    /**
     * pseudo-class and pseudo-element syntaxes, keyed by their name: `:hover`, `::before`, `:not()`
     */
    Selectors = "selectors",
    /**
     * at-rule syntaxes, keyed by the at-rule name with its `@`: `@media`. the descriptors of an at-rule are stored in
     * its `descriptors`
     */
    AtRules = "atRules",
    /**
     * names of the dimension units: `px`, `em`, `Hz`
     */
    Units = "units",
    /**
     * language codes, used to validate the `<lang-ident>` type (`<language-code>` is `<lang-ident>#`): `en`, `fr-CA`
     */
    Languages = "languages",
    /**
     * media features, keyed by their name: their value type (see {@link MediaFeatureType}), category and status
     */
    mediaFeatures = "mediaFeatures",
}

/**
 * Types of media features
 */
export enum MediaFeatureType {
    /**
     * the value is `0` or `1`, or the feature is used without a value: `(grid: 1)`, `(grid)`
     */
    BooleanType = "boolean",
    /**
     * the value is an integer: `(color: 8)`, `(min-color-index: 256)`
     */
    IntergerType = "integer",
    /**
     * the value is one of the keywords of the feature: `(orientation: landscape)`, `(any-hover: hover)`
     */
    KeywordType = "keyword",
    /**
     * the value is a length, or `0`: `(width >= 600px)`, `(height > 0)`
     */
    LengthType = "length",
    /**
     * the value is a number: `(-webkit-device-pixel-ratio: 2)`
     */
    NumberType = "number",
    /**
     * the value is a ratio `<number> / <number>`, or a number: `(aspect-ratio: 16/9)`, `(min-aspect-ratio: 1)`
     */
    RatioType = "ratio",
    /**
     * the value is a resolution: `(min-resolution: 2dppx)`
     */
    ResolutionType = "resolution",
    /**
     * the value is a string: `(-moz-os-version: "windows-win10")`
     */
    StringType = "string",
}
