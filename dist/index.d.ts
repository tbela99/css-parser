/**
 * Enum of node statuses
 */
declare enum EnumAstNodeStatus {
    /**
     * Node passed validation
     */
    Validated = 1,
    /**
     * Node is invalid
     */
    Invalid = 2,
    /**
     * node is not validated
     */
    Unvalidated = 4,
    /**
     * Node did not pass validation, but is preserved.
     */
    ValidationFailed = 8,
    /**
     * Parsing the node is not supported yet or the node syntax definition does not exist.
     */
    Unknown = 16,
    /**
     * Failed to parse the node.
     */
    Unparsed = 32,
    /**
     * Node is disallowed in the context
     */
    Disallowed = 64,
    /**
     * Node is malformed
     */
    Malformed = 128,
    /**
     * Important declaration
     */
    ImportantDeclaration = 256,
    /**
     * Color component without unit
     */
    PowerlessColorComponent = 512,
    /**
     * the selector, the prelude or the value of the node is not parsed: it is the text of its source without the
     * whitespace and the comments that are not significant, see {@link ParseMode.SKIP_VALUES} and
     * {@link ParseMode.SKIP_PRELUDES_AND_SELECTORS}. the value of a raw declaration is a single literal token
     */
    Raw = 1024,
    /**
     * a token of the input parsed in a skip mode (see {@link ParseMode.WHITE_SPACE}), or a color parsed with
     * `parseColor: false`: it is rendered as it is written, from the text of its source. the setters of the arena (`setValue()`, `setNameString()`, `resetToken()`, ...)
     * clear it: the token is then rendered from its value. a value written directly in a column is not detected
     */
    SourceText = 32768,
    /**
     * mask of the validation state bits
     */
    StateMask = 32767,
    /**
     * the node has a children list (stylesheet, rule, at-rule with a block)
     */
    HasChildren = 65536,
    /**
     * the node has value tokens (declaration)
     */
    HasValues = 131072,
    /**
     * the node has a source location
     */
    HasLocation = 262144,
    /**
     * the node is marked to be released or trimmed. see `arena.mark()`, `arena.release()` and `arena.trim()`
     */
    Marked = 524288,
    /**
     * transient flag used while comparing the declarations of two rules
     * @private
     */
    Matched = 1048576,
    /**
     * the arguments of a color function are written with the legacy syntax, separated by commas: `rgba(var(--a), .5)`.
     * the flag is set when the color is parsed, the arguments are checked with it after the variables are inlined
     */
    LegacyColorSyntax = 2097152,
    /**
     * the arguments of a color function are written with the modern syntax, separated by spaces, the alpha after a
     * `/`: `rgba(var(--a) .5)`. the flag is set when the color is parsed: the arguments cannot be separated by commas
     * after the variables are inlined. a color whose arguments are a single variable (`rgb(var(--a))`) has neither
     * flag
     */
    ModernColorSyntax = 4194304,
    /**
     * a channel of a color converted from an hdr color space: it is rendered with {@link hdrColorPrecision} decimals
     * and the values close to 0 are kept (the dark hdr colors need more precision than the sdr colors)
     */
    HdrPrecision = 8388608,
    /**
     * a declaration whose value contains an hdr color, see {@link hdrColorTypes}: a converted copy is rendered before
     * it when the hdr colors are converted (`Features.LOWER_HDR_COLORS`)
     */
    HdrColor = 16777216,
    /**
     * a color converted by the syntax lowering (`Features.LOWER_HDR_COLORS`): it is not converted again when it is
     * rendered (`convertColor`)
     */
    ColorFallback = 33554432,
    /**
     * a declaration that is preserved: it is not removed as a duplicate or an overridden declaration
     */
    Preserve = 67108864
}
/**
 * Enum of all token types
 */
declare enum EnumToken {
    /**
     * comment token. the value 0 is reserved: it is the type of the null node (id 0) and of unset nodes,
     * so that reading the type of a missing node never matches a real token type
     */
    CommentTokenType = 1,
    /**
     * cdata section token
     */
    CDOCOMMTokenType = 2,
    /**
     * style sheet node type
     */
    StyleSheetNodeType = 3,
    /**
     * at-rule node type
     */
    AtRuleNodeType = 4,
    /**
     * rule node type
     */
    RuleNodeType = 5,
    /**
     * declaration node type
     */
    DeclarationNodeType = 6,
    /**
     * literal token type
     */
    LiteralTokenType = 7,
    /**
     * identifier token type
     */
    IdenTokenType = 8,
    /**
     * dashed identifier token type
     */
    DashedIdenTokenType = 9,
    /**
     * comma token type
     */
    CommaTokenType = 10,
    /**
     * colon token type
     */
    ColonTokenType = 11,
    /**
     * semicolon token type
     */
    SemiColonTokenType = 12,
    /**
     * number token type
     */
    NumberTokenType = 13,
    /**
     * at-rule token type
     */
    AtRuleTokenType = 14,
    /**
     * percentage token type
     */
    PercentageTokenType = 15,
    /**
     * function token type
     */
    FunctionTokenType = 16,
    /**
     * timeline function token type
     */
    TimelineFunctionTokenType = 17,
    /**
     * timing function token type
     */
    TimingFunctionTokenType = 18,
    /**
     * url function token type
     */
    UrlFunctionTokenType = 19,
    /**
     * image function token type
     */
    ImageFunctionTokenType = 20,
    /**
     * string token type
     */
    StringTokenType = 21,
    /**
     * unclosed string token type
     */
    UnclosedStringTokenType = 22,
    /**
     * dimension token type
     */
    DimensionTokenType = 23,
    /**
     * length token type
     */
    LengthTokenType = 24,
    /**
     * angle token type
     */
    AngleTokenType = 25,
    /**
     * time token type
     */
    TimeTokenType = 26,
    /**
     * frequency token type
     */
    FrequencyTokenType = 27,
    /**
     * resolution token type
     */
    ResolutionTokenType = 28,
    /**
     * hash token type
     */
    HashTokenType = 29,
    /**
     * block start token type
     */
    BlockStartTokenType = 30,
    /**
     * block end token type
     */
    BlockEndTokenType = 31,
    /**
     * attribute start token type
     */
    AttrStartTokenType = 32,
    /**
     * attribute end token type
     */
    AttrEndTokenType = 33,
    /**
     * start parentheses token type
     */
    StartParensTokenType = 34,
    /**
     * end parentheses token type
     */
    EndParensTokenType = 35,
    /**
     * parentheses token type
     */
    ParensTokenType = 36,
    /**
     * whitespace token type
     */
    WhitespaceTokenType = 37,
    /**
     * include match token type
     */
    IncludeMatchTokenType = 38,
    /**
     * dash match token type
     */
    DashMatchTokenType = 39,
    /**
     * equal match token type
     */
    EqualMatchTokenType = 40,
    /**
     * less than token type
     */
    LtTokenType = 41,
    /**
     * less than or equal to token type
     */
    LteTokenType = 42,
    /**
     * greater than token type
     */
    GtTokenType = 43,
    /**
     * greater than or equal to token type
     */
    GteTokenType = 44,
    /**
     * pseudo-class token type
     */
    PseudoClassTokenType = 45,
    /**
     * pseudo-class function token type
     */
    PseudoClassFuncTokenType = 46,
    /**
     * delimiter token type
     */
    DelimTokenType = 47,
    /**
     * URL token type
     */
    UrlTokenTokenType = 48,
    /**
     * end of file token type
     */
    EOFTokenType = 49,
    /**
     * important token type
     */
    ImportantTokenType = 50,
    /**
     * color token type
     */
    ColorTokenType = 51,
    /**
     * attribute token type
     */
    AttrTokenType = 52,
    /**
     * bad comment token type
     */
    BadCommentTokenType = 53,
    /**
     * bad cdo token type
     */
    BadCdoTokenType = 54,
    /**
     * bad URL token type
     */
    BadUrlTokenType = 55,
    /**
     * bad string token type
     */
    BadStringTokenType = 56,
    /**
     * binary expression token type
     */
    BinaryExpressionTokenType = 57,
    /**
     * unary expression token type
     */
    UnaryExpressionTokenType = 58,
    /**
     * flex token type
     */
    FlexTokenType = 59,
    /**
     *  token list token type
     */
    ListToken = 60,
    /**
     * addition token type
     */
    Add = 61,
    /**
     * multiplication token type
     */
    Mul = 62,
    /**
     * division token type
     */
    Div = 63,
    /**
     * subtraction token type
     */
    Sub = 64,
    /**
     * column combinator token type
     */
    ColumnCombinatorTokenType = 65,
    /**
     * contain match token type
     */
    ContainMatchTokenType = 66,
    /**
     * start match token type
     */
    StartMatchTokenType = 67,
    /**
     * end match token type
     */
    EndMatchTokenType = 68,
    /**
     * match expression token type
     */
    MatchExpressionTokenType = 69,
    /**
     * namespace attribute token type
     */
    NameSpaceAttributeTokenType = 70,
    /**
     * fraction token type
     */
    FractionTokenType = 71,
    /**
     * identifier list token type
     */
    IdenListTokenType = 72,
    /**
     * grid template function token type
     */
    GridTemplateFuncTokenType = 73,
    /**
     * keyframe rule node type
     */
    KeyframesRuleNodeType = 74,
    /**
     * class selector token type
     */
    ClassSelectorTokenType = 75,
    /**
     * universal selector token type
     */
    UniversalSelectorTokenType = 76,
    /**
     * child combinator token type
     */
    ChildCombinatorTokenType = 77,// >
    /**
     * descendant combinator token type
     */
    DescendantCombinatorTokenType = 78,// whitespace
    /**
     * next sibling combinator token type
     */
    NextSiblingCombinatorTokenType = 79,// +
    /**
     * subsequent sibling combinator token type
     */
    SubsequentSiblingCombinatorTokenType = 80,// ~
    /**
     * nesting selector token type
     */
    NestingSelectorTokenType = 81,// &
    /**
     * media query condition token type
     */
    MediaQueryConditionTokenType = 82,
    /**
     * media feature token type
     */
    MediaFeatureTokenType = 83,
    /**
     * media feature only token type
     */
    OnlyTokenType = 84,
    /**
     * media feature not token type
     */
    NotTokenType = 85,
    /**
     * media feature and token type
     */
    AndTokenType = 86,
    /**
     * media feature or token type
     */
    OrTokenType = 87,
    /**
     * pseudo page token type
     */
    PseudoPageTokenType = 88,
    /**
     * pseudo element token type
     */
    PseudoElementTokenType = 89,
    /**
     * keyframe at rule node type
     */
    KeyframesAtRuleNodeType = 90,
    /**
     * composes token node type
     */
    ComposesSelectorNodeType = 91,
    /**
     * css variable token type
     */
    CssVariableTokenType = 92,
    /**
     * css variable import token type
     */
    CssVariableImportTokenType = 93,
    /**
     * css variable declaration map token type
     */
    CssVariableDeclarationMapTokenType = 94,
    /**
     * media range query token type
     */
    MediaRangeQueryTokenType = 95,
    /**
     * supports query condition token type
     */
    SupportsQueryConditionTokenType = 96,
    /**
     * supports query unary condition token type
     */
    SupportsQueryUnaryConditionTokenType = 97,
    /**
     * when else query condition token type
     */
    WhenElseQueryConditionTokenType = 98,
    /**
     * when else query unary condition token type
     */
    WhenElseUnaryConditionTokenType = 99,
    /**
     * container style range token type
     */
    ContainerStyleRangeTokenType = 100,
    /**
     * '*'
     */
    Star = 101,
    /**
     * '+'
     */
    Plus = 102,
    /**
     * '~'
     */
    Tilda = 103,
    /**
     * '|'
     */
    PipeTokenType = 104,
    /**
     * '::'
     */
    DoubleColonTokenType = 105,
    /**
     * math function token type  such as'calc(' etc.
     */
    MathFunctionTokenType = 106,
    /**
     * transform function token type such as 'translate(' etc.
     */
    TransformFunctionTokenType = 107,
    /**
     * when function token type such as 'supports(' etc.
     */
    WhenElseFunctionTokenType = 108,
    /**
     * general enclosed function token type 'font-tech(' etc.
     */
    GeneralEnclosedFunctionTokenType = 109,
    /**
     * supports function token type such as 'at-rule('
     */
    SupportsFunctionTokenType = 110,
    /**
     * container function token type such as 'style(' or 'scroll-state('
     */
    ContainerFunctionTokenType = 111,
    /**
     * unrecognized node token type
     */
    RawNodeTokenType = 112,
    /**
     * media query boolean token type
     * at-rule media not ()
     * at-rule media only ()
     */
    MediaQueryUnaryFeatureTokenType = 113,
    /**
     * grid template function token type such as 'minmax('
     */
    GridTemplateFuncTokenDefType = 114,
    /**
     * image function token type such as 'image(' etc.
     */
    ImageFunctionTokenDefType = 115,
    /**
     * function token type such as 'view(' etc.
     */
    TimelineFunctionTokenDefType = 116,
    /**
     * function token type
     */
    FunctionTokenDefType = 117,
    /**
     * timing function token type such as 'linear(' etc.
     */
    TimingFunctionTokenDefType = 118,
    /**
     * color function token type such as 'rgb(' etc.
     */
    ColorFunctionTokenDefType = 119,
    /**
     * math function token type such as 'calc(' etc.
     */
    MathFunctionTokenDefType = 120,
    /**
     * container function token type such as 'style(' or 'scroll-state('
     */
    ContainerFunctionTokenDefType = 121,
    /**
     * url function token type 'url('
     */
    UrlFunctionTokenDefType = 122,
    /**
     * pseudo-class function token type
     */
    PseudoClassFunctionTokenDefType = 123,
    /**
     * transform function token type such as 'translate(' etc.
     */
    TransformFunctionTokenDefType = 124,
    /**
     * when function token type such as 'supports(' or 'media('
     */
    WhenElseFunctionTokenDefType = 125,
    /**
     * general enclosed function token type 'font-tech(' etc.
     */
    GeneralEnclosedFunctionTokenDefType = 126,
    /**
     * supports function token type 'font-tech('
     */
    SupportsFunctionTokenDefType = 127,
    /**
     * custom function token type '--function-name('
     */
    CustomFunctionTokenDefType = 128,
    /**
     * custom function token type
     */
    CustomFunctionTokenType = 129,
    /**
     * function tokens such as 'var(', 'env(', 'if(')
     */
    WildCardFunctionTokenDefType = 130,
    /**
     * function such as 'var()', 'env()', 'if()'
     */
    WildCardFunctionTokenType = 131,
    /**
     * if condition token
     */
    IfConditionTokenType = 132,
    /**
     * if-Else condition token
     */
    IfElseConditionTokenType = 133,
    /**
     * wrapped values token type like {Arial, sans-serif}
     */
    WrappedValuesTokenType = 134,
    /**
     * list of arena tokens (binary expression operands)
     */
    ListTokenType = 135,
    /**
     * infinity token
     */
    NaNTokenType = 136,
    /**
     * infinity token
     */
    InfinityTokenType = 137,
    /**
     * negative infinity token
     */
    NegativeInfinityTokenType = 138,
    /**
     * CSS type token
     */
    CssTypeTokenType = 139,
    /**
     * user defined dimension token type
     */
    UserDefinedDimensionTokenType = 140,
    /**
     * unicode range token type: `U+0025-00FF`, `U+4??`. the token is rendered as it is
     */
    UniCodeRange = 141,
    /**
     * attr function token type 'attr('. like the wildcard functions (`var()`, `env()`, `if()`), attr() is substituted
     * by any value
     */
    AttrFunctionTokenDefType = 142,
    /**
     * attr function 'attr()'. like the wildcard functions (`var()`, `env()`, `if()`), attr() is substituted by any
     * value
     */
    AttrFunctionTokenType = 143,
    /**
     * line names token type: the identifiers of `[a b]` in the value of a grid property (`'[' <custom-ident>* ']'`).
     * the brackets are not tokens of the list: they are added when the token is rendered
     */
    LineNamesTokenType = 144,
    /**
     * image token type: a constant that matches `<image>`. `none`, the alternative of `<image>` (`<image> | none`):
     * `background-image: none`, `light-dark(none, url(a.png))`. it is not a function, like a named color is a color. the
     * images are the tokens of type {@link ImageTokenType} and {@link ImageFunctionTokenType}
     */
    ImageTokenType = 145,
    /**
     * alias for time token type
     */
    Time = 26,
    /**
     * alias for identifier token type
     */
    Iden = 8,
    /**
     * alias for end of file token type
     */
    EOF = 49,
    /**
     * alias for hash token type
     */
    Hash = 29,
    /**
     * alias for flex token type
     */
    Flex = 59,
    /**
     * alias for angle token type
     */
    Angle = 25,
    /**
     * alias for color token type
     */
    Color = 51,
    /**
     * alias for comma token type
     */
    Comma = 10,
    /**
     * alias for string token type
     */
    String = 21,
    /**
     * alias for length token type
     */
    Length = 24,
    /**
     * alias for number token type
     */
    Number = 13,
    /**
     * alias for percentage token type
     */
    Perc = 15,
    /**
     * alias for literal token type
     */
    Literal = 7,
    /**
     * alias for comment token type
     */
    Comment = 1,
    /**
     * alias for url function token type
     */
    UrlFunc = 19,
    /**
     * alias for dimension token type
     */
    Dimension = 23,
    /**
     * alias for frequency token type
     */
    Frequency = 27,
    /**
     * alias for resolution token type
     */
    Resolution = 28,
    /**
     * alias for whitespace token type
     */
    Whitespace = 37,
    /**
     * alias for identifier list token type
     */
    IdenList = 72,
    /**
     * alias for line names token type
     */
    LineNames = 144,
    /**
     * alias for dashed identifier token type
     */
    DashedIden = 9,
    /**
     * alias for grid template function token type
     */
    GridTemplateFunc = 73,
    /**
     * alias for image function token type
     */
    ImageFunc = 20,
    /**
     * alias for image token type
     */
    Image = 145,
    /**
     * alias for comment node type
     */
    CommentNodeType = 1,
    /**
     * alias for cdata section node type
     */
    CDOCOMMNodeType = 2,
    /**
     * alias for timing function token type
     */
    TimingFunction = 18,
    /**
     * alias for timeline function token type
     */
    TimelineFunction = 17
}
/**
 * Supported color types enum
 */
declare enum ColorType {
    /**
     * the color type is not known yet (the color function has not been parsed)
     */
    NONE = 0,
    /**
     * system colors
     */
    SYS = 1,
    /**
     * deprecated system colors
     */
    DPSYS = 2,
    /**
     * named colors
     */
    LIT = 3,
    /**
     * colors as hex values
     */
    HEX = 4,
    /**
     * colors as rgb values
     */
    RGBA = 5,
    /**
     * colors using rgb
     */
    HSLA = 6,
    /**
     * colors using hwb
     */
    HWB = 7,
    /**
     * colors using cmyk
     */
    CMYK = 8,
    /**
     * colors using oklab
     * */
    OKLAB = 9,
    /**
     * colors using oklch
     * */
    OKLCH = 10,
    /**
     * colors using lab
     */
    LAB = 11,
    /**
     * colors using lch
     */
    LCH = 12,
    /**
     * colors using color() function
     */
    COLOR = 13,
    /**
     * color using srgb
     */
    SRGB = 14,
    /**
     * color using prophoto-rgb
     */
    PROPHOTO_RGB = 15,
    /**
     * color using a98-rgb
     */
    A98_RGB = 16,
    /**
     * color using rec2020
     */
    REC2020 = 17,
    /**
     * color using display-p3
     */
    DISPLAY_P3 = 18,
    /**
     * color using srgb-linear
     */
    SRGB_LINEAR = 19,
    /**
     * color using xyz-d50
     */
    XYZ_D50 = 20,
    /**
     * color using xyz-d65
     */
    XYZ_D65 = 21,
    /**
     * light-dark() color function
     */
    LIGHT_DARK = 22,
    /**
     * color-mix() color function
     */
    COLOR_MIX = 23,
    /**
     * non-standard color
     */
    NON_STD = 24,
    /**
     * custom color
     */
    CUSTOM_COLOR = 25,
    /**
     * alpha() color function
     */
    ALPHA = 26,
    /**
     * color using display-p3-linear
     */
    DISPLAY_P3_LINEAR = 27,
    /**
     * Contrast color
     */
    CONTRAST_COLOR = 28,
    /**
     * color layers
     */
    COLOR_LAYERS = 29,
    /**
     * color using rec2100-pq (hdr, `color(rec2100-pq r g b)`), see {@link hdrColorTypes}
     */
    REC2100_PQ = 30,
    /**
     * color using rec2100-hlg (hdr, `color(rec2100-hlg r g b)`), see {@link hdrColorTypes}
     */
    REC2100_HLG = 31,
    /**
     * color using rec2100-linear (hdr, `color(rec2100-linear r g b)`), see {@link hdrColorTypes}
     */
    REC2100_LINEAR = 32,
    /**
     * jzazbz() color function (hdr), see {@link hdrColorTypes}
     */
    JZAZBZ = 33,
    /**
     * jzczhz() color function (hdr), see {@link hdrColorTypes}
     */
    JZCZHZ = 34,
    /**
     * ictcp() color function (hdr), see {@link hdrColorTypes}
     */
    ICTCP = 35,
    /**
     * alias for rgba
     */
    RGB = 5,
    /**
     * alias for hsl
     */
    HSL = 6,
    /**
     * alias for xyz-d65
     */
    XYZ = 21,
    /**
     * alias for cmyk
     */
    DEVICE_CMYK = 8
}
/**
 * Supported module case transform
 */
declare enum ModuleCaseTransformEnum {
    /**
     * export class names as-is
     */
    IgnoreCase = 1,
    /**
     * transform mapping key name to camel case
     */
    CamelCase = 2,
    /**
     * transform class names and mapping key name to camel case
     */
    CamelCaseOnly = 4,
    /**
     * transform mapping key name to dash case
     */
    DashCase = 8,
    /**
     * transform class names and mapping key name to dash case
     */
    DashCaseOnly = 16
}
/**
 * Supported module scope
 */
declare enum ModuleScopeEnumOptions {
    /**
     * use the global scope
     */
    Global = 32,
    /**
     * use the local scope
     */
    Local = 64,
    /**
     * do not allow selector without an id or class
     */
    Pure = 128,
    /**
     * export using ICSS module format
     */
    ICSS = 256,
    /**
     * use the shortest name possible. pattern is ignored.
     * it will produce names such as
     *
     * ```css
     *  .a {
     *      content: 'a';
     *  }
     *
     *  .b {
     *      content: 'b';
     *  }
     *
     *  .c {
     *      content: 'c';
     *  }
     *  ...
     * ```
     */
    Shortest = 512
}
/**
 * Options returned by the filters of {@link AstArena.walk} and {@link AstArena.walkValues}
 */
declare enum WalkerOptionEnum {
    /**
     * ignore the current node and its children
     */
    Ignore = 1,
    /**
     * stop walking the tree
     */
    Stop = 2,
    /**
     * ignore the current node and process its children
     */
    Children = 4,
    /**
     * ignore the current node children
     */
    IgnoreChildren = 8
}
/**
 * Event types of the {@link AstArena.walkValues} filter
 */
declare enum WalkerEvent {
    /**
     * enter node
     */
    Enter = 1,
    /**
     * leave node
     */
    Leave = 2
}
/**
 * Merge of the adjacent rules, see {@link ParserOptions.mergeRules}. `true` is a shortcut for
 * {@link MergeRulesEnum.All}, `false` for {@link MergeRulesEnum.None}
 */
declare enum MergeRulesEnum {
    /**
     * the rules are not merged
     */
    None = 0,
    /**
     * only the rules that have the same declarations are merged, the size of the output is not computed:
     * `.a{color:red}.b{color:red}` is merged into `.a,.b{color:red}`
     */
    Identical = 1,
    /**
     * the rules that share declarations are merged when the output is smaller
     */
    All = 2
}
/**
 * the mode of the parser, see {@link ParserOptions.mode}. the modes are exclusive: when the flags are combined,
 * {@link ParseMode.DEFAULT} wins over the other modes and {@link ParseMode.FAST} wins over the skip modes
 * ({@link ParseMode.SKIP_VALUES}, {@link ParseMode.SKIP_PRELUDES_AND_SELECTORS}, {@link ParseMode.WHITE_SPACE}).
 * {@link ParseMode.PARSE_VALUES} and {@link ParseMode.PARSE_PRELUDES_AND_SELECTORS} parse what a skip mode skips, they
 * have no effect without a skip mode
 *
 * ```ts
 * import {transformSync, ParseMode} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // the ast is not minified, the rules are not merged
 * const result = transformSync(css, {mode: ParseMode.FAST});
 * ```
 */
declare enum ParseMode {
    /**
     * the declaration values are not parsed: a value is the text of its source without the whitespace and the comments
     * that are not significant (a node with {@link EnumAstNodeStatus.Raw} and {@link EnumAstNodeStatus.Unvalidated}).
     * they are parsed with {@link ParseMode.PARSE_VALUES} or with css modules. the css is not validated, the ast and the output are not minified: `minify`, `minifyValues` and
     * `convertColor` are `false`
     */
    SKIP_VALUES = 1,
    /**
     * the at-rule preludes and the selectors are not parsed, like the values of {@link ParseMode.SKIP_VALUES}.
     * `@import` and `@charset` are not parsed either: only the whitespace and the balanced tokens are checked,
     * `@charset` requires a single space and a double quoted string
     */
    SKIP_PRELUDES_AND_SELECTORS = 2,
    /**
     * the values, the at-rule preludes and the selectors are not parsed ({@link ParseMode.SKIP_VALUES} and
     * {@link ParseMode.SKIP_PRELUDES_AND_SELECTORS}): the output is the css without the whitespace and the comments (they
     * are kept with `removeComments: false`),
     * the css is not validated nor minified, `render()` does not minify: `minify`, `minifyValues` and `convertColor` are
     * `false`. the values, the preludes and the selectors are parsed with {@link ParseMode.PARSE_VALUES} and
     * {@link ParseMode.PARSE_PRELUDES_AND_SELECTORS}
     */
    WHITE_SPACE = 3,
    /**
     * the ast is not minified, the duplicate declarations of a rule are dropped while it is parsed, the rules are not
     * merged and the values are minified when they are rendered (the former `fastMode: true`)
     */
    FAST = 4,
    /**
     * the css is parsed, validated and minified as set by the other options
     */
    DEFAULT = 8,
    /**
     * the values are parsed in a skip mode ({@link ParseMode.WHITE_SPACE}, {@link ParseMode.SKIP_VALUES}): the css is
     * scanned like {@link ParseMode.WHITE_SPACE}, the declarations are tokenized from their source and parsed. the css is
     * still not validated nor minified, the declarations have {@link EnumAstNodeStatus.Unvalidated}. no effect without
     * a skip mode. the values of the custom properties are not parsed, like css-tree: they are raw nodes, see
     * {@link ParseMode.PARSE_CUSTOM_PROPERTIES}
     *
     * ```ts
     * // the values are parsed, the selectors and the preludes are not
     * const result = transformSync(css, {mode: ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES});
     * ```
     */
    PARSE_VALUES = 16,
    /**
     * the at-rule preludes and the selectors are parsed in a skip mode ({@link ParseMode.WHITE_SPACE},
     * {@link ParseMode.SKIP_PRELUDES_AND_SELECTORS}): the css is scanned like {@link ParseMode.WHITE_SPACE}, the rules and
     * the at-rules are tokenized from their source and parsed. the css is still not validated nor minified, the rules
     * and the at-rules have {@link EnumAstNodeStatus.Unvalidated}. no effect without a skip mode. with
     * {@link ParseMode.PARSE_VALUES}, the css is fully parsed
     */
    PARSE_PRELUDES_AND_SELECTORS = 32,
    /**
     * the values of the custom properties are parsed with {@link ParseMode.PARSE_VALUES}: without it, they are raw
     * nodes (see {@link EnumAstNodeStatus.Raw}), like the values of a skip mode. no effect without
     * {@link ParseMode.PARSE_VALUES}
     *
     * ```ts
     * // the values are parsed, the custom properties included
     * const result = transformSync(css, {
     *     mode: ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_CUSTOM_PROPERTIES,
     * });
     * ```
     */
    PARSE_CUSTOM_PROPERTIES = 64
}
/**
 * the features of the parser, see {@link ParserOptions.features}: the syntax lowering features convert the modern
 * css syntax into a syntax that the older browsers support, the minification features compute the values. the flags are
 * combined: {@link Features.DEFAULT} is the default value, a flag is added with `|` and removed with `& ~`
 *
 * ```ts
 * import {transform, Features} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // the default features and the hdr colors
 * await transform(css, {features: Features.DEFAULT | Features.LOWER_HDR_COLORS});
 * // every feature but the nested rules, they are kept
 * await transform(css, {features: Features.ALL & ~Features.EXPAND_NESTING_RULES});
 * ```
 */
declare enum Features {
    /**
     * no feature
     */
    NONE = 0,
    /**
     * expand the nested rules (`.a { .b { color: red } }` is `.a .b { color: red }`). replaces the deprecated option
     * `expandNestingRules`
     */
    EXPAND_NESTING_RULES = 1,
    /**
     * alias of {@link EXPAND_IF_SYNTAX}
     *
     * @deprecated use {@link EXPAND_IF_SYNTAX}
     */
    IF_SYNTAX = 2,
    /**
     * convert the `if()` function into legacy syntax. replaces the deprecated option `expandIfSyntax`
     */
    EXPAND_IF_SYNTAX = 2,
    /**
     * evaluate the mixins and the custom functions. replaces the deprecated option `evaluateMixins`
     */
    MIXINS = 4,
    /**
     * remove the vendor prefixes. replaces the deprecated option `removePrefix`
     */
    REMOVE_PREFIXES = 8,
    /**
     * alias of {@link LOWER_HDR_COLORS}
     *
     * @deprecated use {@link LOWER_HDR_COLORS}
     */
    HDR_COLORS = 16,
    /**
     * convert the hdr colors (see {@link hdrColorTypes}) to {@link ParserOptions.hdrColorType}: a converted copy of each
     * declaration that contains an hdr color is rendered before it, for the browsers that do not support the hdr colors.
     * the copy is not inserted in the ast. opt-in: not part of {@link DEFAULT} nor of {@link ALL}
     */
    LOWER_HDR_COLORS = 16,
    /**
     * compute the math functions (`calc()`, `min()`, `clamp()`, ...). set by default. replaces the deprecated option
     * `computeCalcExpression`
     */
    COMPUTE_CALC_EXPRESSION = 32,
    /**
     * compute the shorthand properties (`margin-top`, `margin-right`, ... are `margin`). set by default. replaces the
     * deprecated option `computeShorthand`
     */
    COMPUTE_SHORTHAND = 64,
    /**
     * compute the css transform functions. set by default. replaces the deprecated option `computeTransform`
     */
    COMPUTE_TRANSFORM = 128,
    /**
     * replace the css variables with their value when it can be done safely. replaces the deprecated option
     * `inlineCssVariables`
     */
    INLINE_CSS_VARIABLES = 256,
    /**
     * optimize the selectors: remove the redundant selectors, factor the selectors with `:is()`. set by default. it is
     * only cleared with {@link EXPAND_NESTING_RULES}: the nesting of the rules reads the optimized selectors
     */
    OPTIMIZE_SELECTORS = 512,
    /**
     * minify the ast: the rules are merged and nested, the duplicate declarations are removed and the minification
     * features are applied. set by default. it only applies with `minify: true`: `minify: false` does not minify the ast.
     * replaces the deprecated option `minifyAST`
     */
    MINIFY_AST = 1024,
    /**
     * alias of {@link REMOVE_EMPTY_RULES}
     *
     * @deprecated use {@link REMOVE_EMPTY_RULES}
     */
    REMOVE_EMPTY = 2048,
    /**
     * remove the empty rules and at-rules. set by default, in all the modes (see {@link ParseMode}): it is cheap.
     * replaces the deprecated option `removeEmpty`
     */
    REMOVE_EMPTY_RULES = 2048,
    /**
     * remove the `@charset` at-rules. set by default. replaces the deprecated option `removeCharset`
     */
    REMOVE_CHARSET = 4096,
    /**
     * remove the duplicate and overridden declarations. set by default. the properties listed in
     * {@link ParserOptions.preserveDeclarations} or {@link ParserOptions.removeDuplicateDeclarations} (a string or an
     * array of strings) keep their duplicate declarations. replaces the deprecated boolean values of the option
     * `removeDuplicateDeclarations`
     */
    REMOVE_DUPLICATE_DECLARATIONS = 8192,
    /**
     * keep the mixins and the custom functions once they are evaluated by {@link MIXINS}: by default, the evaluated
     * mixins and custom functions, and the mixins that are not referenced, are dropped and replaced with a comment. it
     * is not set by {@link ALL}. replaces the deprecated option `keepMixins`
     */
    KEEP_MIXINS = 16384,
    /**
     * replace the custom media queries (`@custom-media`) with their value: `@custom-media --modern (color), (hover);
     * @media (--modern) and (width > 1024px)` is `@media ((color) or (hover)) and (width > 1024px)`. the custom media
     * queries that are replaced are replaced with a comment, the invalid custom media queries are not replaced
     */
    INLINE_CUSTOM_MEDIA = 32768,
    /**
     * trace the validation of the declarations: the syntaxes that matched the tokens of a valid value are stored, read
     * them with `arena.getTrace(id)`. requires `validation`. a value is traced once: the declarations that have the same
     * value share its trace, like its validation. a value that an arena cached without the flag is traced the first time
     * a parse with the flag reads it, and its trace is cached. a visitor that changes a declaration removes its trace, see `validateSyntax()`. it is not set by
     * {@link DEFAULT} and {@link ALL}
     */
    TRACE_VALIDATION = 65536,
    /**
     * the default features: {@link COMPUTE_CALC_EXPRESSION}, {@link COMPUTE_SHORTHAND}, {@link COMPUTE_TRANSFORM},
     * {@link OPTIMIZE_SELECTORS}, {@link MINIFY_AST}, {@link REMOVE_EMPTY_RULES}, {@link REMOVE_CHARSET},
     * {@link REMOVE_DUPLICATE_DECLARATIONS}
     * {@link INLINE_CUSTOM_MEDIA}
     */
    DEFAULT = 48864,
    /**
     * every feature but {@link KEEP_MIXINS}, {@link LOWER_HDR_COLORS} and {@link TRACE_VALIDATION}: the evaluated mixins are dropped. the hdr colors are
     * not supported by the browsers yet: their fallbacks are opt-in, `Features.ALL | Features.LOWER_HDR_COLORS`
     */
    ALL = 49135
}

/**
 * type of a validation token: a node of the parsed value definition syntax, see {@link parseSyntax}
 */
declare enum ValidationTokenEnum {
    /**
     * root of a parsed syntax: its children are the tokens of the definition
     */
    Root = 0,
    /**
     * keyword, matched literally: `auto` in `auto | <length>`
     */
    Keyword = 1,
    /**
     * type: `<length>`, `<color>`. a range is stored in `range`: `<length [0,∞]>`
     */
    PropertyType = 2,
    /**
     * syntax of a property, quoted in the angle brackets: `<'margin-top'>`
     */
    DeclarationType = 3,
    /**
     * at-rule name: `@media`
     */
    AtRule = 4,
    /**
     * syntax of a function, in the angle brackets: `<rgb()>`, `<light-dark()>`
     */
    FunctionDefinition = 5,
    /**
     * `[`, start of a group. replaced by a {@link ValidationTokenEnum.Bracket} token when the group is parsed
     */
    OpenBracket = 6,
    /**
     * `]`, end of a group
     */
    CloseBracket = 7,
    /**
     * `(`, start of the arguments of a function or of a parenthesized group
     */
    OpenParenthesis = 8,
    /**
     * `)`, end of the arguments of a function or of a parenthesized group
     */
    CloseParenthesis = 9,
    /**
     * `,` separator
     */
    Comma = 10,
    /**
     * `|` combinator: exactly one of the values. replaced by a {@link ValidationTokenEnum.PipeToken} token when the syntax is parsed
     */
    Pipe = 11,
    /**
     * `||` combinator: one or more of the values, in any order. replaced by a {@link ValidationTokenEnum.ColumnToken} token when the syntax is parsed
     */
    Column = 12,
    /**
     * `*` multiplier: zero or more times. sets `isRepeatable` on the previous token
     */
    Star = 13,
    /**
     * `{`, start of a range multiplier `{1,4}` or of the block of an at-rule
     */
    OpenCurlyBrace = 14,
    /**
     * `}`, end of a range multiplier `{1,4}` or of the block of an at-rule. the range multiplier is stored in `match` of the previous token
     */
    CloseCurlyBrace = 15,
    /**
     * `#` multiplier: one or more comma separated times. sets `isList` on the previous token
     */
    HashMark = 16,
    /**
     * `?` multiplier: optional. sets `isOptional` on the previous token
     */
    QuestionMark = 17,
    /**
     * function, with its arguments in `chi`: `rgb( <number>{3} )`
     */
    Function = 18,
    /**
     * number: the bounds of a range multiplier `{1,4}` or of a range `[0,10]`
     */
    Number = 19,
    /**
     * whitespace: values separated by a whitespace are matched in order
     */
    Whitespace = 20,
    /**
     * parenthesized group, with its tokens in `chi`
     */
    Parenthesis = 21,
    /**
     * group, with its tokens in `chi`: `[ <length> | auto ]`
     */
    Bracket = 22,
    /**
     * block of an at-rule, with its tokens in `chi`: `{ <declaration-list> }`
     */
    Block = 23,
    /**
     * `+` multiplier: one or more times. sets `isRepeatableAtLeastOnce` on the previous token
     */
    Plus = 24,
    /**
     * `/` separator: `<'background-position'> / <'background-size'>`
     */
    Separator = 25,
    /**
     * `!` multiplier: the group must match at least one value. sets `isMandatatoryGroup` on the previous token
     */
    Exclamation = 26,
    /**
     * `&&` combinator: every value, in any order. replaced by a {@link ValidationTokenEnum.AmpersandToken} token when the syntax is parsed
     */
    Ampersand = 27,
    /**
     * alternatives of a `|` combinator, in `chi`: exactly one of them matches
     */
    PipeToken = 28,
    /**
     * alternatives of a `||` combinator, in `chi`: one or more of them match, in any order
     */
    ColumnToken = 29,
    /**
     * operands of a `&&` combinator, in `l` and `r`: every one of them matches, in any order
     */
    AmpersandToken = 30,
    /**
     * parenthesized group of the prelude of an at-rule, with its tokens in `chi`: `( <media-feature> )`
     */
    Parens = 31,
    /**
     * pseudo-class or pseudo-element: `:hover`, `::before`
     */
    PseudoClassToken = 32,
    /**
     * functional pseudo-class, with its arguments in `chi`: `:not( <complex-selector-list> )`
     */
    PseudoClassFunctionToken = 33,
    /**
     * quoted string, matched literally: `'+'`
     */
    StringToken = 34,
    /**
     * definition of an at-rule, with its prelude in `prelude` and its block in `chi`
     */
    AtRuleDefinition = 35,
    /**
     * declaration name, followed by a colon: `name:`
     */
    DeclarationNameToken = 36,
    /**
     * declaration of the block of an at-rule: its name in `nam`, its syntax in `val`
     */
    DeclarationDefinitionToken = 37,
    /**
     * `;`, end of a declaration or of an at-rule without a block
     */
    SemiColon = 38,
    /**
     * single character, matched literally
     */
    Character = 39,
    /**
     * `∞`, unbounded maximum of a range multiplier `{1,∞}` or of a range `[0,∞]`
     */
    InfinityToken = 40,
    /**
     * `<`, start of a type, a property syntax or a function syntax. replaced by a {@link ValidationTokenEnum.PropertyType}, {@link ValidationTokenEnum.DeclarationType} or {@link ValidationTokenEnum.FunctionDefinition} token when the syntax is parsed
     */
    LessThan = 41,
    /**
     * `>`, end of a type, a property syntax or a function syntax
     */
    GreaterThan = 42,
    /**
     * end of token stream
     */
    EOF = 43,
    /**
     * optional group or tokens, used to group validation tokens
     *
     * ```ts
     * // <bg-layer>#? , <final-bg-layer> -> [<bg-layer>#? ,]? <final-bg-layer>
     * // , <angular-color-stop> ]#? -> [, <angular-color-stop> ]#?]?
     * ```
     */
    OptionalGroupToken = 44,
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
    Dimension = 45,
    /**
     * `† `: no whitespace is allowed between the values
     */
    DisallowWhitespace = 46,
    /**
     * `:` separator: `<ident-token> : <declaration-value>?`
     */
    Colon = 47
}
/**
 * Keys of the validation config object
 */
declare enum ValidationSyntaxGroupEnum {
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
    mediaFeatures = "mediaFeatures"
}
/**
 * Types of media features
 */
declare enum MediaFeatureType {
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
    StringType = "string"
}

/**
 * key of the position of a validation token in the syntax, see {@link ValidationToken}
 */
declare const LOC: unique symbol;
/**
 * the hdr color types (css-color-hdr-1). their conversion is opt-in: the colors are kept as they are written, see
 * {@link hdrConversionColorType}
 */
declare const hdrColorTypes: ReadonlySet<ColorType>;
/**
 * the color type the hdr colors are converted to when their conversion is enabled, unless another one is given:
 * xyz-d65 is the conversion hub of the color spaces, it keeps the hdr values (no gamut mapping)
 */
declare const hdrConversionColorType: ColorType;

/**
 * position of a validation token in the syntax
 */
interface Position {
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
interface ValidationValueRangeMatch {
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
interface ValidationDimensionRangeMatch {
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
interface ValidationToken {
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
 * Number token
 */
interface ValidationNumberToken extends ValidationToken {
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
 * Dimension token: a bound of a range `[0,10px]`
 */
interface ValidationDimensionToken extends ValidationToken {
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
 * validation context
 */
interface ValidationContext {
    /**
     * arena the tokens are allocated in
     */
    arena: AstArena;
    /**
     * the tokens
     */
    tokens: Token[];
    /**
     * current index
     */
    index: number;

    /**
     * return the next token without consuming the current one
     * @param offset
     */
    peek(offset?: number): Token | null;

    /**
     * return a range of tokens.
     * @param close
     * @param counter
     */
    peekRange(close?: EnumToken, counter?: number): Token[];

    /**
     * return the current token that is not consumed yet
     */
    current(): Token | null;

    /**
     * consume the current token and move to the next
     */
    next(): Token | null;

    /**
     * return tokens that are not consumed
     */
    getRemainingTokens(): Token[];
    /**
     *
     */
    // last(): Token | null;

    /**
     * clone the validation context
     */
    slice(): ValidationContext;

    /**
     * consume all tokens up to the specified token
     * @param token
     */
    update(token: Token | null | undefined): ValidationContext;

    /**
     * returns true if all tokens are consumed. returns false otherwise
     */
    done(): boolean;

    /**
     * consume all remaining tokens
     */
    end(): ValidationContext;
}

/**
 * Validation syntax
 * @internal
 */
export declare interface ValidationSyntaxNode {
    /**
     * webref syntax
     */
    syntax: string;
    /**
     * name of the standard property whose syntax is used: the vendor prefixed legacy name aliases of webref
     * (`-webkit-align-content` is an alias of `align-content`). an alias has no other key
     */
    alias?: string;
    /**
     * validation tokens
     */
    ast?: ValidationToken[];
    /**
     * descriptors
     */
    descriptors?: Record<string, string>;
}

/**
 * Validation selector options
 * @internal
 */
interface ValidationSelectorOptions extends ValidationOptions {
    /**
     * nested selector
     */
    nestedSelector?: boolean;
}

/**
 * Validation media feature
 * @internal
 */
export declare interface ValidationMediaFeature {
    /**
     * media feature type
     */
    type: MediaFeatureType;
    /**
     * media feature status
     */
    status?: string;
    /**
     * media feature category
     */
    category: string;
    /**
     * media feature values
     */
    values?: Array<string> | Array<number>;
    /**
     * the range of the value of a numeric media feature, the bounds are included. `max` is optional: there is no upper
     * bound. the bounds of a length are in `px`, the bounds of a resolution are in `dppx`.
     *
     * the range applies to a value the feature is equal to: `(horizontal-viewport-segments: 0)` is invalid with
     * `{"min": 1}`. the value a feature is compared to is not restricted: `(horizontal-viewport-segments > 0)` is valid
     */
    range?: MediaFeatureRange;
}

/**
 * the range of the value of a numeric media feature, see {@link ValidationMediaFeature.range}
 * @internal
 */
export declare interface MediaFeatureRange {
    /**
     * the minimum value, included
     */
    min: number;
    /**
     * the maximum value, included
     */
    max?: number;
}

/**
 * Validation configuration
 * @internal
 */
export declare type ValidationConfiguration = Record<
    ValidationSyntaxGroupEnum,
    ValidationSyntaxNode | Record<string, string[]> | Record<string, ValidationMediaFeature>
>;

/**
 * an entry of the trace of a validation, see `Features.TRACE_VALIDATION` and `arena.getTrace()`: a syntax that matched
 * tokens of a declaration value
 */
interface ValidationTraceEntry {
    /**
     * the syntax: `<'border'>` for a property, `<color>` or `<line-width>` for a type, `<rgb()>` for a function
     */
    syntax: string;
    /**
     * the depth of the syntax: 0 for the syntax of the declaration, 1 for the syntaxes it contains, ...
     */
    depth: number;
    /**
     * the first token matched by the syntax
     */
    start: Token;
    /**
     * the last token matched by the syntax: the arguments of a function token are matched with it
     */
    end: Token;
}

/**
 * Validation result
 * @internal
 */
interface ValidationResult {
    /**
     * validation result
     */
    valid: boolean;
    /**
     * node
     */
    node: AstNode | Token | null;
    /**
     * syntax
     */
    syntax: ValidationToken | string | null;
    /**
     * error
     */
    error: string;
    /**
     * cycle
     */
    cycle?: boolean;
}

/**
 * Validation syntax result
 * @internal
 */
interface ValidationSyntaxResult extends ValidationResult {
    /**
     * syntax
     */
    syntax: ValidationToken | string | null;
    /**
     * context
     */
    context: ValidationContext | Token[];
}

/**
 * the trace of the validation of a value (see `Features.TRACE_VALIDATION`): the syntaxes that matched its tokens. the
 * tokens are referenced by position, not by id: a trace is shared by the values that have the same validation (the
 * validation cache, see `matchDeclarationSyntax()`), and the trace of a declaration is resolved with its tokens when it
 * is read (see {@link resolveTrace}).
 *
 * the positions are the positions of the significant tokens of the value when it is validated: the arguments of a
 * function follow it, then the parenthesis that closes it. the parser nests the arguments in the function token after
 * the validation, and may change them (the arguments of `calc()` are parsed as an expression): the arguments of a
 * function that no entry references are not positions, the function and its closing parenthesis are (see
 * {@link buildTrace})
 */
interface ValidationTrace {
    /**
     * the entries, 4 numbers each: the index of the name of the syntax (see {@link traceName}), its depth (0: the syntax
     * of the value), the position of the first and of the last token it matched. a syntax precedes the syntaxes it
     * contains
     */
    entries: number[];
    /**
     * the kind of the token at each position, see {@link tokenKind}: the tokens of a value that is resolved must have
     * the same kinds, the trace is not valid otherwise (the tokens changed after the validation). the kind of a
     * function whose arguments are not positions is negative
     */
    kinds: Int32Array;
}
/**
 * the fingerprints of the declarations of a stylesheet before the visitors run, see {@link snapshotDeclarations}
 *
 * @internal
 */
interface DeclarationSnapshot {
    /**
     * the fingerprint of each declaration, by id. a declaration that is recycled is removed: the node that reuses its
     * id is a new node, created or parsed, whose state is set by its creator
     */
    fingerprints: Map<number, number>;
    /**
     * the snapshot of a parse that runs the visitors in the same arena, when this parse is run by one of its visitors
     */
    previous: DeclarationSnapshot | null;
}

/**
 * Object view of the arena nodes and tokens: {@link AstArenaNode}
 *
 * @module
 */

/**
 * keyed symbol (`Symbol.for()`) of the arena node id of an {@link AstArenaNode}. the symbol is shared by every copy of
 * the library loaded in the same realm
 *
 * ```ts
 * const node = arena.toObject(id);
 *
 * console.log(node[ARENAID] === id); // true
 * ```
 */
declare const ARENAID: unique symbol;
/**
 * keyed symbol (`Symbol.for()`) of the arena of an {@link AstArenaNode}
 */
declare const ARENA: unique symbol;
/**
 * value accepted by the setters of {@link AstArenaNode}: a node id of the arena, an {@link AstArenaNode} (of any
 * arena) or a plain object
 */
export declare type AstArenaNodeInput = number | AstArenaNode | PlainAstNode | PlainToken;
/**
 * Object view of an arena node or token, returned by {@link AstArena.toObject}. The view does not copy the data: its
 * properties are getters and setters that read and write the arena columns. A view only holds the arena and the node
 * id ({@link ARENAID}).
 *
 * - the properties are the properties of the plain objects ({@link PlainAstNode}, {@link PlainToken}): `typ`, `nam`,
 *   `sel`, `val`, `chi`, `tokens`, `unit`, `kin`, `l`, `r`, `op`, ... and `loc`, `state`, `errors`, `parent`,
 * - the nodes and tokens (children, value tokens, fields) are returned as new views in a frozen array. the arrays,
 *   the locations (`loc`) and the error lists (`errors`) cannot be modified (modifying them throws in strict mode):
 *   assign the property to modify the arena (`node.chi = [...node.chi, rule]`),
 * - the values assigned can be node ids, views or plain objects. importing a view of the same arena is a noop: the
 *   node is used as is, the views of another arena are copied,
 * - two views of the same node are different objects: compare their {@link ARENAID},
 * - `JSON.stringify()` and `toJSON()` return a deep plain copy ({@link AstArena.toPlainObject}).
 *
 * ```ts
 * function visitor(arena: AstArena, id: number) {
 *
 *     const node = arena.toObject(id);
 *
 *     if (node.nam == 'width') {
 *
 *         node.nam = 'height';
 *         node.val = [{typ: EnumToken.LengthTokenType, val: 3, unit: 'px'}];
 *     }
 * }
 * ```
 */
declare class AstArenaNode {
    /**
     * arena of the node
     */
    readonly [ARENA]: AstArena;
    /**
     * node id in the arena
     */
    readonly [ARENAID]: number;
    /**
     * create a view of a node of the arena. the view reads and writes the arena: it holds no data
     * @param arena the arena that holds the node
     * @param id the node or token id
     */
    constructor(arena: AstArena, id: number);
    /**
     * node or token type
     */
    get typ(): EnumToken;
    /**
     * Set the node or token type
     */
    set typ(typ: EnumToken);
    /**
     * at-rule / declaration name, token name. undefined for the other nodes
     */
    get nam(): string | undefined;
    /**
     * Set the at-rule / declaration name, token name. undefined for the other nodes
     *
     * @param nam
     */
    set nam(nam: string);
    /**
     * rule selector. undefined for the other nodes
     */
    get sel(): string | undefined;
    /**
     * Set the rule selector. undefined for the other nodes
     *
     * @param sel
     */
    set sel(sel: string);
    /**
     * value:
     * - at-rule prelude, comment: string,
     * - declaration: value tokens,
     * - number, dimension, percentage: number (or the fraction token),
     * - identifier, string, function name, ...: string,
     * - unary expression: the operand,
     * - structured tokens with a value field: the field tokens
     */
    get val(): string | number | AstArenaNode | readonly AstArenaNode[] | null | undefined;
    /**
     * Set the value, see the getter: a string, a number, a token or a list of tokens depending on the type of the node
     *
     * @param val
     */
    set val(val: string | number | AstArenaNodeInput | readonly AstArenaNodeInput[] | null | undefined);
    /**
     * children: the child nodes of a stylesheet, a rule or an at-rule with a block, the tokens of a function token
     * (arguments), a parentheses token, ... undefined when the node has no children
     */
    get chi(): readonly AstArenaNode[] | undefined;
    /**
     * Set the children: the child nodes of a stylesheet, a rule or an at-rule with a block, the tokens of a function
     * token (arguments), a parentheses token, ... undefined when the node has no children
     *
     * @param chi
     */
    set chi(chi: readonly AstArenaNodeInput[] | null | undefined);
    /**
     * prelude tokens of an at-rule, selector tokens of a rule. null when the node has no prelude tokens
     */
    get tokens(): readonly AstArenaNode[] | null;
    /**
     * Set the prelude tokens of an at-rule, selector tokens of a rule. null when the node has no prelude tokens
     *
     * @param tokens
     */
    set tokens(tokens: readonly AstArenaNodeInput[] | null | undefined);
    /**
     * unit of a dimension, calendar (`cal`) of a color, attribute (`attr`) of a match expression
     */
    get unit(): string | undefined;
    /**
     * Set the unit of a dimension, calendar (`cal`) of a color, attribute (`attr`) of a match expression
     *
     * @param unit
     */
    set unit(unit: string | null | undefined);
    /**
     * color space of a color
     */
    get cal(): string | undefined;
    /**
     * Set the color space of a color
     */
    set cal(cal: string | null | undefined);
    /**
     * attribute of a match expression
     */
    get attr(): string | undefined;
    /**
     * Set the attribute of a match expression
     */
    set attr(attr: string | null | undefined);
    /**
     * color type of a color token
     */
    get kin(): ColorType | undefined;
    /**
     * Set the color type of a color token
     */
    set kin(kin: ColorType | null | undefined);
    /**
     * sign of a unary expression
     */
    get sign(): EnumToken | undefined;
    /**
     * Set the sign of a unary expression
     *
     * @param sign
     */
    set sign(sign: EnumToken);
    /**
     * operator: the operator of a binary expression, the operator tokens of a structured token
     */
    get op(): EnumToken | AstArenaNode | readonly AstArenaNode[] | null | undefined;
    /**
     * Set the operator: the operator of a binary expression, the operator tokens of a structured token
     *
     * @param op
     */
    set op(op: EnumToken | AstArenaNodeInput | readonly AstArenaNodeInput[] | null);
    /**
     * first operator of a media range query
     */
    get op1(): AstArenaNode | readonly AstArenaNode[] | null | undefined;
    /**
     * Set the first operator of a media range query
     *
     * @param op
     */
    set op1(op: AstArenaNodeInput | readonly AstArenaNodeInput[] | null);
    /**
     * second operator of a media range query
     */
    get op2(): AstArenaNode | readonly AstArenaNode[] | null | undefined;
    /**
     * Set the second operator of a media range query
     *
     * @param op
     */
    set op2(op: AstArenaNodeInput | readonly AstArenaNodeInput[] | null);
    /**
     * left hand side of a structured token, numerator of a fraction
     */
    get l(): AstArenaNode | readonly AstArenaNode[] | null | undefined;
    /**
     * Set the left hand side of a structured token, numerator of a fraction
     *
     * @param l
     */
    set l(l: AstArenaNodeInput | readonly AstArenaNodeInput[] | null);
    /**
     * right hand side of a structured token, denominator of a fraction
     */
    get r(): AstArenaNode | readonly AstArenaNode[] | null | undefined;
    /**
     * Set the right hand side of a structured token, denominator of a fraction
     *
     * @param r
     */
    set r(r: AstArenaNodeInput | readonly AstArenaNodeInput[] | null);
    /**
     * source location. null when the node has no location
     */
    get loc(): Readonly<SourceLocation> | null;
    /**
     * Set the source location. null when the node has no location
     *
     * @param loc
     */
    set loc(loc: SourceLocation | null | undefined);
    /**
     * validation state
     */
    get state(): EnumAstNodeStatus;
    /**
     * Set the validation state
     *
     * @param state
     */
    set state(state: EnumAstNodeStatus | null | undefined);
    /**
     * validation errors. null when the node has no errors
     */
    get errors(): readonly ErrorDescription[] | null;
    /**
     * Set the validation errors. null when the node has no errors
     *
     * @param errors
     */
    set errors(errors: readonly ErrorDescription[] | null | undefined);
    /**
     * parent node, or the token that owns the token (see {@link AstArena.getValueParent}). null when the node is
     * detached
     */
    get parent(): AstArenaNode | null;
    /**
     * value of a structured token field. undefined when the token has no such field
     * @param key
     */
    private getField;
    /**
     * set the value of a structured token field. false when the token has no such field
     * @param key
     * @param value
     */
    private setField;
    /**
     * the original text of the node, see {@link AstArena.text}: null when the node has no location
     */
    text(): string | null;
    /**
     * deep plain copy of the node, see {@link AstArena.toPlainObject}
     */
    toJSON(): PlainAstNode | PlainToken;
}

/**
 * Hashing and comparison of strings and of ranges of code units, without creating strings.
 *
 * The tokenizer reads the code units of the css source (see `toCodeUnits()`): the values of the tokens are ranges of
 * the code units. The tables of the tokenizer and the string table of the arena are keyed by the hash of the code units:
 * a string and a range of code units with the same content have the same hash. When the hashes are equal, the code
 * units are compared: the hash is 30 bits, different strings may have the same hash.
 *
 * @module
 * @internal
 */
/**
 * code units of the css source: the bytes of an ascii input, the utf-16 code units otherwise
 */
type CodeUnits = Uint8Array | Uint16Array;

/**
 * css input: the utf-8 encoded css in an ArrayBuffer or in a view of an ArrayBuffer (Uint8Array, Buffer), the preferred
 * input, or a string
 */
type CssInput = string | ArrayBuffer | ArrayBufferView;
/**
 * the text of a utf-8 css that is not ascii, read from its bytes: the tokenizer reads the bytes, the offsets of the
 * tokens are byte offsets. the values of the tokens that are interned as ranges of the source are ascii (see
 * `Tokenizer.internValue()`): they are read from the bytes. the
 * locations of the nodes and the columns of the source maps are utf-16 offsets, see {@link utf16}
 */
declare class Utf8Text {
    readonly bytes: Uint8Array;
    private readonly positions;
    private readonly deltas;
    /**
     * @param bytes the valid utf-8 bytes of the css
     * @param positions the offsets of the non ascii characters, in increasing order
     * @param deltas the number of bytes minus the number of utf-16 code units of the non ascii characters, up to the
     * character at the same index in the positions (included)
     */
    constructor(bytes: Uint8Array, positions?: Int32Array, deltas?: Int32Array);
    /**
     * the text of the bytes of a utf-8 css (see `StringTable.import()`): the positions of the non ascii characters are
     * computed again
     * @param bytes
     */
    static from(bytes: Uint8Array): Utf8Text | null;
    /**
     * the same positions over a copy of the bytes
     * @param bytes
     */
    rebase(bytes: Uint8Array): Utf8Text;
    /**
     * true if the bytes are ascii
     */
    get isAscii(): boolean;
    /**
     * the text of the css, decoded on each read: it is not kept
     */
    get content(): string;
    /**
     * index of the first non ascii character at or after an offset (the number of non ascii characters before it)
     * @param offset
     */
    private search;
    /**
     * true if a range of the bytes has non ascii characters
     * @param start
     * @param end
     */
    hasNonAscii(start: number, end: number): boolean;
    /**
     * the text of a range of the bytes
     * @param start byte offset of the first character
     * @param end byte offset after the last character
     */
    slice(start: number, end: number): string;
    /**
     * the utf-16 offset of a byte offset (the offset of a character)
     * @param offset
     */
    utf16(offset: number): number;
}
/**
 * the user agent of the requests of the loader of node (`load()`): the user agent of the latest release of Firefox. the
 * `userAgent` parser option replaces it
 */
declare const DEFAULT_USER_AGENT: string;

/**
 * Generate and parse source map
 *
 * ```ts
 * const sourcemap = new SourceMap();
 *
 * // you can also pass an input sourcemap
 * // const sourcemap = new SourceMap(sourcemapObjectOrJSONString);
 *
 * sourcemap.addSourceContent(0, '/css/styles.css', null);
 * sourcemap.addSourceContent(1, '/css/typography.css', null);
 *
 * const maps = [];
 *
 * maps.add([
     1, 1, 0, 1, 1]);
 * maps.add([
     2, 1, 1, 1, 1
 ]);

    sourcemap.add(maps);

    // convert to inline sourcemap
    sourcemap.toUrl();

    // convert to JSON
    sourcemap.toJSON();

    // find the original file, line and column
    sourcemap.find(2, 1);
    ```
 */
declare class SourceMap {
    /**
     * the mappings already added
     *
     * @private
     */
    private keys;
    /**
     * Version
     * @private
     */
    private version;
    /**
     * Sources map
     * @private
     */
    private sourcesMap;
    /**
     * Sources content
     * @private
     */
    private readonly sourcesContent;
    /**
     * Sources
     * @private
     */
    private readonly sources;
    /**
     * the segments of the generated lines: `[column]` or `[column, source, line, column]`. the positions are absolute and
     * start at 0, they are encoded as deltas by {@link toJSON}
     * @private
     */
    private map;
    /**
     * the segments sorted by generated column, see {@link computePositions}
     * @private
     */
    private reverseMap;
    /**
     * Line
     * @private
     */
    private line;
    /**
     * Constructor
     */
    constructor();
    /**
     * Constructor
     * @param sourcemaps
     */
    constructor(sourcemaps: string | SourceMapObject);
    /**
     * add source
     * @param id source id
     * @param fileName source file
     * @param content source content
     * @returns
     */
    addSourceContent(id: number, fileName: string | null, content: string | null): void;
    /**
     * Add multiple sourcemaps
     * @param maps
     * @throws
     */
    add(maps: Array<[newLine: number, newColumn: number, srcId: number, ln: number, col: number]>): void;
    /**
     * compute original positions
     */
    computePositions(): void;
    /**
     * retrieve original sources, lines and columns
     * @param line generated line
     * @param column generated column
     */
    find(line: number, column: number): Array<[string | null, number, number, string | null]> | null;
    /**
     * Convert to URL encoded string
     */
    toUrl(): string;
    /**
     * Convert to JSON object
     */
    toJSON(): SourceMapObject;
}

/**
 * Compute line and column of the offset
 */
declare class LineMap {
    /**
     * utf-8 css: the offsets are byte offsets, the columns are utf-16 columns
     */
    utf8: Utf8Text | null;
    /**
     * line starts
     */
    readonly lineStarts: number[];
    /**
     * the code units whose line starts are not recorded yet, see {@link defer}
     */
    private deferred;
    /**
     * the offset of the first deferred code unit
     */
    private deferredStart;
    /**
     * the offset after the last deferred code unit
     */
    private deferredEnd;
    /**
     * the offset of the deferred code units in the source (a stream chunk)
     */
    private deferredOffset;
    /**
     * Constructor
     * @param lines
     */
    constructor(lines?: number[]);
    /**
     * Compute line and column of the offset
     * @param offset
     * @returns
     */
    getOffsets(offset: number): [number, number];
    /**
     * search the greatest index of the value less than or equal to offset
     * @param offset
     * @returns
     */
    search(offset: number): number;
    /**
     * the line starts of a range of code units are recorded when they are read: the code units were not read by the
     * tokenizer (see `ParseMode.WHITE_SPACE`). they must not change
     * @param codes
     * @param start
     * @param end
     * @param offset the offset of the code units in the source
     * @internal
     */
    defer(codes: CodeUnits, start: number, end: number, offset: number): void;
    /**
     * record the line starts of the deferred code units, see {@link defer}. the line starts are read after it
     */
    resolve(): void;
}

/**
 * Source file helper class
 */
declare class SourceFile {
    #private;
    /**
     * Source file ID
     */
    readonly id: number;
    /**
     * Source file path
     */
    readonly file: string | null;
    /**
     * Line map
     */
    readonly lineStarts: LineMap;
    /**
     * the code units the tokens are read from, shared with the arena (no copy): the offsets of the tokens are offsets
     * of the code units. utf-8 css ({@link utf8} is not null): the bytes of the css, the offsets are byte offsets.
     * null when the text is the content given to the constructor
     */
    codes: CodeUnits | null;
    /**
     * the positions of the non ascii characters of a utf-8 css, see {@link codes}
     */
    utf8: Utf8Text | null;
    /**
     * the content given to the constructor, until the code units are set (see {@link setCodes}): the css of a string
     * input before it is tokenized, the content of a source of an input source map
     */
    private text;
    /**
     * the source map of the file, null when there is none
     */
    private inputSourceMap;
    /**
     * Constructor
     * @param content
     * @param lines
     * @param file
     * @param id the id of a source file of another thread (an arena transferred to a worker): the next ids follow it
     */
    constructor(content: string, lines: number[], file?: string | null, id?: number);
    /**
     * Source file content: decoded from the code units on each read, it is not kept
     */
    get content(): string;
    /**
     * true if the text equals a string: the code units are compared, the text is not decoded (a utf-8 css of the same
     * length is decoded)
     * @param text
     */
    contentEquals(text: string | null | undefined): boolean;
    /**
     * code unit of the text, NaN after its end. no string is created
     * @param offset an offset of the code units (a byte offset in a utf-8 css)
     */
    codeAt(offset: number): number;
    /**
     * set the code units the tokens are read from, see {@link codes}: the content given to the constructor is dropped
     * @param codes
     * @param utf8
     */
    setCodes(codes: CodeUnits, utf8: Utf8Text | null): void;
    /**
     * set input source map
     * @param inputSourceMap
     */
    setInputSourceMap(inputSourceMap: SourceMapObject | string | null): void;
    /**
     * return input source map
     * @returns
     */
    getInputSourceMap(): SourceMap | null;
}

/**
 * The validation errors of the nodes of an arena, stored as fixed size records in one typed array.
 *
 * The numbers and the interned string ids of an error are stored in its record: its action, its message, its syntax
 * when it is a string, the node it refers to and its location (a source index and an offset in the source, converted
 * to a line and a column when the error is read). The values that are not numbers or strings of the arena are kept in
 * a side table: a syntax that is an object (a validation token), an `Error`, the raw tokens, a location that is not
 * in a source of the arena and the properties that an error description does not define.
 *
 * Layout of the array (32 bits values):
 *
 * - header ({@link HEADER} values): see {@link Header}
 * - index: open addressing hash table of the nodes that have errors, 2 values per slot: node id (0 when the slot is
 *   empty) and first record of the node
 * - records ({@link RECORD} values each): see {@link Field}. record 0 is not used: 0 ends a list
 *
 * The errors are rare: the index has a slot per node that has errors, not a slot per node. The Rust port keeps the
 * same layout, the javascript bindings read it from the Rust memory without a call.
 *
 * @module
 * @internal
 */

/**
 * the side data of an error: the values that are not stored in its record
 */
interface ErrorExtra {
    /**
     * a syntax that is not a string: a validation token
     */
    syntax?: unknown;
    /**
     * a location that is not an offset of a source of the arena
     */
    location?: unknown;
    /**
     * a message that is not a string
     */
    message?: unknown;
    /**
     * the other properties of the error, `error` and `rawTokens` included
     */
    rest?: Record<string, unknown>;
}
/**
 * what the table needs from its arena: the string table and the sources
 *
 * @internal
 */
interface ErrorHost {
    /**
     * intern a string
     * @param value
     */
    internString(value: string): number;
    /**
     * the string of an interned id
     * @param id
     */
    resolveString(id: number): string;
    /**
     * the source index and the offset of a location, written to `out`. false when the location is not in a source of
     * the arena
     * @param location
     * @param node the node the error refers to: its offset is tried first
     * @param out
     */
    locateError(location: [string | null, number, number], node: number, out: Uint32Array): boolean;
    /**
     * the location of an offset of a source
     * @param source source index
     * @param offset
     */
    errorLocation(source: number, offset: number): [string | null, number, number];
}
/**
 * The validation errors of the nodes of an arena, see the module description
 *
 * ```ts
 * table.set(arena, id, [{ action: "drop", message: "invalid value" }]);
 * table.get(arena, id); // [{ action: "drop", message: "invalid value" }]
 * ```
 *
 * @internal
 */
declare class ErrorTable {
    /**
     * the header, the index and the records
     */
    data: Uint32Array;
    /**
     * the side data of the errors, see {@link Field.Extra}
     */
    extras: Array<ErrorExtra | undefined>;
    /**
     * free entries of {@link extras}
     */
    private freeExtras;
    /**
     * 1 bit per node id: the node may have errors. the index is not read for the other ids (the nodes that are recycled
     * or copied). a bit may be kept after the errors of the node are removed. not part of {@link data}: the bindings
     * read the index
     */
    private marks;
    /**
     * the node may have errors, see {@link marks}
     * @param id
     */
    private marked;
    /**
     * mark a node, see {@link marks}
     * @param id
     */
    private mark;
    /**
     * @param slots initial number of slots of the index, a power of 2
     * @param capacity initial number of records
     */
    constructor(slots?: number, capacity?: number);
    /**
     * number of nodes that have errors
     */
    get size(): number;
    /**
     * the node has errors
     * @param id
     */
    has(id: number): boolean;
    /**
     * first record of the errors of a node, 0 when it has none
     * @param id
     */
    head(id: number): number;
    /**
     * the ids of the nodes that have errors, in ascending order
     */
    ids(): number[];
    /**
     * the errors of a node: new error descriptions, null when the node has none
     * @param host
     * @param id
     */
    get(host: ErrorHost, id: number): ErrorDescription[] | null;
    /**
     * replace the errors of a node. null or an empty list removes them
     * @param host
     * @param id
     * @param errors
     */
    set(host: ErrorHost, id: number, errors: readonly ErrorDescription[] | null | undefined): void;
    /**
     * copy the errors of a node to another node of the same arena: the records are copied, no error description is
     * created
     * @param id
     * @param target
     */
    copy(id: number, target: number): void;
    /**
     * remove the errors of a node
     * @param id
     * @returns the node had errors
     */
    delete(id: number): boolean;
    /**
     * free a list of records and their side data
     * @param record first record of the list
     */
    private free;
    /**
     * remove every error
     */
    clear(): void;
    /**
     * the errors of every node, see {@link ids}
     * @param host
     */
    entries(host: ErrorHost): Array<[number, ErrorDescription[]]>;
    /**
     * offset of a record in {@link data}
     * @param record
     */
    private offsetOf;
    /**
     * add the first record of a node to the index
     * @param id
     * @param record
     */
    private insert;
    /**
     * a free record
     */
    private allocate;
    /**
     * replace the array: the index is rebuilt with `slots` slots, the records are copied
     * @param slots
     * @param capacity
     */
    private resize;
    /**
     * store side data
     * @param extra
     * @returns its index + 1
     */
    private addExtra;
    /**
     * store an error description in a new record
     * @param host
     * @param error
     */
    private write;
    /**
     * the error description of a record
     * @param host
     * @param record
     */
    private read;
    /**
     * replace the node ids of the records, see {@link AstArena.compact}: the nodes that are dropped lose their errors,
     * the node an error refers to is replaced by its new id, or null when it is dropped
     * @param mapping old id to new id, 0 when the node is dropped
     */
    remap(mapping: Uint32Array): void;
    /**
     * replace the interned string ids of the records after the string table is compacted
     * @param mapping old string id to new string id
     */
    remapStrings(mapping: Uint32Array): void;
    /**
     * mark the interned string ids the records use, see {@link AstArena.compact}
     * @param used 1 for the ids that are kept
     */
    markStrings(used: Uint8Array): void;
}

/**
 * String table of an arena.
 *
 * The strings of the nodes (selectors, names, identifiers, strings, units, ...) are interned: a node stores a string id.
 * An interned string is not necessarily a string object, it is a range of a text:
 *
 * - a range of the code units of a source (see {@link StringTable.setText}): the values of the tokens read by the
 *   tokenizer. the table stores the source index and the start and end offsets, no string is created. the code units
 *   are the only copy of the css that the arena keeps
 * - a range of the canonical text (see {@link canonicalText}): the spelling of the known units and function names
 * - a range of the pool: the code units of the strings that are not a range of a source (decoded escape sequences,
 *   the values parsed from a string by `parseString()`) are copied to the pool
 * - a string: the strings interned by {@link StringTable.intern} (generated by the minifier, the visitors, ...) are
 *   kept as they are
 *
 * The table is keyed by the hash of the code units: a string and a range with the same content have the same id.
 * When the hashes are equal, the code units are compared. The strings are created when they are read
 * ({@link StringTable.get}), once per id.
 *
 * @module
 * @internal
 */

/**
 * boolean properties of the strings computed once per string id, see {@link StringTable.flag}. 8 flags at most
 */
declare const enum StringFlag {
    /**
     * the string is a named color, a system color or `currentcolor` / `transparent`, ignoring the case
     */
    Color = 0,
    /**
     * a rule selector that is not modified by the minifier (see `isSimpleSelector()`)
     */
    SimpleSelector = 1,
    /**
     * a rule selector that contains a vendor prefixed pseudo class (see `selectorPrefixes()`)
     */
    VendorPrefix = 2,
    /**
     * the string is a CSS-wide keyword (`inherit`, `initial`, `unset`, `revert`, `revert-layer`), ignoring the case
     */
    CssWideKeyword = 3,
    /**
     * the string is a quoted font family name whose quotes can be removed: `"Segoe UI"` (see `unquotedFontFamilies()`)
     */
    UnquotedFontFamily = 4,
    /**
     * the string is the name of a declaration that is not a plain property for the duplicates of the fast mode: `all`,
     * `composes`, `--foo`, `-ms-flex-pack`, `justify-content` (see `dropFastDuplicate()`)
     */
    SpecialDeclaration = 5,
    /**
     * a selector or the prelude of an at-rule that may contain a comment (see `stripComments()`)
     */
    Comment = 6
}
/**
 * values derived from the strings computed once per string id, see {@link StringTable.derived}
 */
declare const enum StringDerived {
    /**
     * the validation syntax of a function (`name()`)
     */
    FunctionSyntax = 0,
    /**
     * the validation syntax of a selector function (`:name()`)
     */
    SelectorFunctionSyntax = 1,
    /**
     * the kind of a transform function name or of a transform property name (see `transformKind()`)
     */
    TransformKind = 2,
    /**
     * true if the rules are allowed in the block of an at-rule (by name, without `@`), see `parseSelector()`
     */
    AtRuleAcceptsRules = 3,
    /**
     * the pseudo class or pseudo element (`:name`, `::name`) is known, as a pseudo and as a pseudo function (`:name()`),
     * see `knownPseudo()`
     */
    KnownPseudo = 4,
    /**
     * the unit of a dimension is known, see `isKnownUnit()`
     */
    KnownUnit = 5,
    /**
     * the id of the canonical spelling of an at-rule name, see `AstArena.atRuleNameId()`
     */
    AtRuleName = 6,
    /**
     * the syntax of an at-rule, by name without `@`, see `getAtRuleSyntax()`
     */
    AtRuleSyntax = 7
}
/**
 * structured-cloneable copy of a string table, see `StringTable.export()`
 */
interface StringTableData {
    /**
     * number of strings
     */
    count: number;
    /**
     * hash of each string
     */
    hashes: Int32Array;
    /**
     * source of each string: the index of its text in {@link texts}
     */
    sources: Int32Array;
    /**
     * start offset of each string in its source
     */
    starts: Int32Array;
    /**
     * end offset of each string in its source
     */
    ends: Int32Array;
    /**
     * the code units of each source, by source index (see `StringTable.setText()`): not copied, their buffers are
     * transferred with the arena
     */
    texts: Array<CodeUnits | undefined>;
    /**
     * code units of the pool
     */
    pool: Uint16Array;
    /**
     * the strings of the `StringSource.Value` entries, by id
     */
    values: Array<string | undefined>;
}
/**
 * builds a string from code units, strings and interned strings, then interns it: no string is created
 *
 * @internal
 */
declare class StringBuilder {
    /**
     * code units
     */
    codes: Uint16Array;
    /**
     * number of code units
     */
    length: number;
    /**
     * drop the code units
     */
    reset(): this;
    /**
     * append the code units of an interned string
     * @param table
     * @param id
     */
    appendId(table: StringTable, id: number): this;
    /**
     * append a string
     * @param str
     */
    appendString(str: string): this;
    /**
     * append a code unit
     * @param code
     */
    appendCode(code: number): this;
    /**
     * intern the string
     * @param table
     */
    intern(table: StringTable): number;
    /**
     * make room for more code units
     * @param size
     */
    private reserve;
}
/**
 * interned strings of an arena
 *
 * @internal
 */
declare class StringTable {
    /**
     * An instance is kept alive: the hidden class of the instances would otherwise be collected by a full garbage
     * collection when no instance is alive, and the optimized code that depends on it discarded (deoptimized)
     */
    static readonly shape: StringTable;
    /**
     * number of strings
     */
    count: number;
    /**
     * strings by id: the strings that have been read (see {@link get}) and the `StringSource.Value` strings
     */
    cache: Array<string | undefined>;
    /**
     * identity of the ids: replaced when the ids change (see {@link compact}). the caches keyed by string ids use it
     * as a key
     */
    epoch: object;
    /**
     * hash of each string
     */
    private hashes;
    /**
     * source of each string, see {@link StringSource}
     */
    private sources;
    /**
     * start of each string in its source
     */
    private starts;
    /**
     * end of each string in its source
     */
    private ends;
    /**
     * hash table: string id + 1 by slot, 0 when the slot is empty (open addressing, linear probing). the load factor
     * is at most 0.5
     */
    private slots;
    /**
     * the code units of the sources, by source index: the bytes of an ascii or a utf-8 source, the utf-16 code units
     * otherwise. they are the text of the source: the strings are read from them, no other copy of the css is kept
     */
    private units;
    /**
     * the converters of the byte offsets of the utf-8 sources to utf-16 offsets, by source index
     */
    private utf8Texts;
    /**
     * values derived from the strings, by slot and by id (see {@link derived})
     */
    private derivedValues;
    /**
     * the {@link derivedGeneration} of {@link derivedValues}
     */
    private derivedAt;
    /**
     * properties of the strings, by id (see {@link flag})
     */
    private flags;
    /**
     * id of the lowercase string + 1, by id. 0 when it is not computed (see {@link lower})
     */
    private lowers;
    /**
     * id + 1 of the normalized name of each string, 0 when it is not computed, see {@link normalizeName}
     */
    private names;
    /**
     * builder of the lowercase strings
     */
    private readonly builder;
    /**
     * code units of the strings that are not a range of a source
     */
    private pool;
    /**
     * used length of the pool
     */
    private poolLength;
    /**
     * set the code units of a source: the strings of the source are ranges of the code units. the table keeps them
     * (no copy): they must not change
     * @param source source index
     * @param codes the code units of the source: the bytes of an ascii or a utf-8 css, the utf-16 code units otherwise
     * @param utf8 the positions of the non ascii characters of a utf-8 css, null otherwise
     */
    setText(source: number, codes: CodeUnits, utf8?: Utf8Text | null): void;
    /**
     * the code units of a source, see {@link setText}. undefined when the table has no text for the source
     * @param source source index
     */
    sourceCodes(source: number): CodeUnits | undefined;
    /**
     * the positions of the non ascii characters of a utf-8 source, see {@link setText}
     * @param source source index
     */
    sourceUtf8(source: number): Utf8Text | null;
    /**
     * the whole text of a source as a string, null when the text of the source is not kept. it is decoded on each call
     * @param source source index
     */
    sourceContent(source: number): string | null;
    /**
     * the text of a range of a source, null when the text of the source is not kept
     * @param source source index
     * @param start offset of the first character (a byte offset in a utf-8 source)
     * @param end offset after the last character
     */
    sourceSlice(source: number, start: number, end: number): string | null;
    /**
     * the utf-16 offset of an offset of a source: the offsets of the utf-8 sources are byte offsets
     * @param source source index
     * @param offset
     */
    utf16Offset(source: number, offset: number): number;
    /**
     * code unit of the text of a source, NaN after its end
     * @param source source index
     * @param offset
     */
    sourceCodeAt(source: number, offset: number): number;
    /**
     * intern a string
     * @param str
     * @returns the string id
     */
    intern(str: string): number;
    /**
     * intern a range of code units
     * @param codes code units
     * @param start
     * @param end
     * @param source where the range is stored when it is interned: the index of the source the code units are read
     * from (the range is kept), `StringSource.Canonical` (the code units are the canonical text) or `StringSource.Pool`
     * (the code units are copied)
     * @returns the string id
     */
    internRange(codes: CodeUnits, start: number, end: number, source: number): number;
    /**
     * intern a range of code units whose hash is known, see {@link internRange}
     * @param codes code units
     * @param start
     * @param end
     * @param source see {@link internRange}
     * @param hash `hashRange(codes, start, end)`
     * @returns the string id
     */
    internHashedRange(codes: CodeUnits, start: number, end: number, source: number, hash: number): number;
    /**
     * id of a string, -1 when the string is not interned
     * @param str
     */
    lookup(str: string): number;
    /**
     * the string of an id. the string is created the first time it is read
     * @param id
     */
    get(id: number): string;
    /**
     * length of a string
     * @param id
     */
    length(id: number): number;
    /**
     * code unit of a string
     * @param id
     * @param index
     */
    codeAt(id: number, index: number): number;
    /**
     * copy the code units of a string to a buffer. the string is not created
     * @param id
     * @param target
     * @param offset offset in the target
     * @returns the number of code units
     */
    copy(id: number, target: Uint16Array, offset: number): number;
    /**
     * a boolean property of a string, computed once per id: the string is read once (see {@link StringFlag})
     * @param id
     * @param flag
     * @param compute computes the property from the string
     */
    flag(id: number, flag: StringFlag, compute: (str: string) => boolean): boolean;
    /**
     * a boolean property of a string, computed once per id from the string id (the string is not necessarily read),
     * see {@link flag}
     * @param id
     * @param flag
     * @param compute computes the property from the string id
     */
    flagId(id: number, flag: StringFlag, compute: (id: number) => boolean): boolean;
    /**
     * a value derived from a string, computed once per id (see {@link StringDerived})
     * @param id
     * @param slot
     * @param compute computes the value from the string id
     */
    derived<T>(id: number, slot: StringDerived, compute: (id: number) => T): T;
    /**
     * copy the code units of a string to a byte buffer when they are all ascii (UTF-8 encoding). the string is not
     * created
     * @param id
     * @param target
     * @param offset offset in the target. the target has room for the string
     * @returns the number of bytes, -1 when the string is not ascii
     */
    copyAscii(id: number, target: Uint8Array, offset: number): number;
    /**
     * index of the first occurrence of a code unit in a string, -1 when it is not found. the string is not created
     * @param id
     * @param code
     */
    indexOfCode(id: number, code: number): number;
    /**
     * true if the string of an id equals a string. the string is not created
     * @param id
     * @param str
     */
    equals(id: number, str: string): boolean;
    /**
     * id of the lowercase string (like `toLowerCase()`): the id itself when the string has no uppercase letter. the
     * string is not created when it is ascii
     * @param id
     */
    lower(id: number): number;
    /**
     * id of a property or at-rule name whose escapes are decoded: the id itself when the name has no escape. it is
     * computed once per name, see `normalizeName()` in `syntax.ts`
     * @param id
     */
    normalizeName(id: number): number;
    /**
     * id of the canonical spelling of an at-rule name: the escapes are decoded, the name of a known at-rule is matched
     * ignoring the case. computed once per name
     * @param id
     */
    atRuleName(id: number): number;
    /**
     * see {@link atRuleName}
     */
    private readonly computeAtRuleName;
    /**
     * true if the string of an id starts with a string. the string is not created
     * @param id
     * @param str
     */
    startsWith(id: number, str: string): boolean;
    /**
     * true if the string of an id equals a string, ignoring the case of the ascii letters. the string is not created
     * @param id
     * @param str
     */
    equalsIgnoreCase(id: number, str: string): boolean;
    /**
     * drop the strings that are not used and renumber the others
     * @param used used strings, by id
     * @returns the new id of each string
     */
    compact(used: Uint8Array): Uint32Array;
    /**
     * structured-cloneable copy of the table
     */
    export(): StringTableData;
    /**
     * initialize the table from an exported copy
     * @param data
     */
    import(data: StringTableData): void;
    /**
     * the license comments (`/*!`) of the raw strings are kept when they are read, see {@link setRawComments}
     */
    private rawPreserveLicense;
    /**
     * the comments of the raw strings are removed when they are read, see {@link setRawComments}
     */
    private rawRemoveComments;
    /**
     * store the range of a source as a raw string: the range is trimmed (see `trimRange()`) when the string is read,
     * a render writes the trimmed range to its output (see {@link writeRaw}). the string is not looked up: another id
     * may have the same text. it is added to the hash table when it is read
     * @param source source index
     * @param start
     * @param end
     * @param kind the kind of range: `RAW_PRELUDE`, `RAW_VALUE` or `RAW_SELECTOR` (see `trimRange()`)
     * @returns the string id
     */
    storeRaw(source: number, start: number, end: number, kind: number): number;
    /**
     * the comments that the raw strings keep when they are read: the options of the parse (`preserveLicense`,
     * `removeComments`). a render uses its own options, see {@link writeRaw}
     * @param preserveLicense
     * @param removeComments
     */
    setRawComments(preserveLicense: boolean, removeComments: boolean): void;
    /**
     * true if a string is a raw string that is not read yet, see {@link storeRaw}
     * @param id
     */
    isRaw(id: number): boolean;
    /**
     * write a raw string that is not read yet to a byte buffer (see {@link storeRaw}): its range is trimmed to the
     * buffer, the string is not created. the buffer has room for the range (`ends - starts` bytes)
     * @param id
     * @param target
     * @param offset
     * @param preserveLicense the license comments (`/*!`) are kept, the option of the parse by default
     * @param removeComments the comments are removed, the option of the parse by default
     * @returns the number of bytes, -1 when the string is not ascii: it is read, see {@link copyAscii}
     */
    writeRaw(id: number, target: Uint8Array, offset: number, preserveLicense?: boolean, removeComments?: boolean): number;
    /**
     * the length of the range of a raw string that is not read yet: the trimmed string is not longer
     * @param id
     */
    rawLength(id: number): number;
    /**
     * read a raw string (see {@link storeRaw}): its range is trimmed, the string is a range of its source when it is not
     * changed, its code units are copied to the pool otherwise. it is added to the hash table
     * @param id
     */
    private materialize;
    /**
     * read the raw strings, see {@link materialize}
     */
    private materializeAll;
    /**
     * add a raw string that is read (see {@link materialize}) to the hash table. a string equal to another string of the
     * table is not added: the lookups find the other string. the raw strings of a css are not unique (the selectors of
     * a css that repeats itself), the probe sequences of equal strings would grow with each copy
     * @param id
     * @param hash
     * @param codes the code units of the string
     * @param start
     * @param end
     */
    private insert;
    /**
     * copy a range of code units to the pool
     * @param codes
     * @param start
     * @param end
     * @returns the offset of the copy in the pool
     */
    private copyToPool;
    /**
     * add a string
     * @param hash
     * @param slot empty slot of the hash table
     * @param source
     * @param start
     * @param end
     */
    private add;
    /**
     * true if a string has the code units of a range
     * @param id
     * @param codes
     * @param start
     * @param end
     */
    private equalsRange;
    /**
     * true if a string equals a string
     * @param id
     * @param str
     */
    private equalsString;
    /**
     * grow the columns of the strings
     * @param size
     */
    private grow;
    /**
     * drop the strings, allocate the columns for `count` strings. the ids change
     * @param count
     */
    private reset;
    /**
     * rebuild the hash table
     */
    private rehash;
    /**
     * shallow copy of the table
     */
    private clone;
}

/**
 * Arena memory manager: ast nodes and value tokens are integer ids, their data is stored column-wise
 * in typed arrays (structure of arrays), lists are doubly linked lists stored in the `firstChild` /
 * `lastChild` / `firstToken` / `lastToken` / `nextSibling` / `previousSibling` columns and strings are interned.
 *
 * Every node owns two lists that share the sibling columns:
 *
 * - the children list (`firstChild` / `lastChild`): the child nodes of a stylesheet, a rule or an at-rule, or the
 *   structured fields of a token (see {@link TokenField}),
 * - the token list (`firstToken` / `lastToken`): the value tokens of a declaration, the prelude tokens of a rule / at-rule
 *   or the arguments of a function token (`chi`).
 *
 * Token columns:
 *
 * - `dataTypes`: token type ({@link EnumToken}),
 * - `stringValue`: interned string value (`val`) of identifiers, strings, literals, function names, colors, ...
 * - `numericValue`: numeric value (`val`) of numbers, dimensions and percentages. operator of binary expressions, sign of unary expressions,
 * - `unit`: interned unit of dimensions,
 * - `name`: interned name (`nam`) of at-rule / declaration tokens,
 * - `colorType`: color kind (`kin`) of color tokens,
 * - `spans`: packed source location: the start and the end offsets,
 * - `sourceIds`: the index of the source of the location, see {@link AstArena.sources}.
 *
 * Structured tokens (binary expressions, media queries conditions, ...) store their fields (`l`, `r`, `op`, ...) as
 * {@link EnumToken.ListTokenType} children at fixed positions ({@link TokenField}). Fraction tokens store their
 * numerator and denominator as children, numeric tokens with a fraction value store the fraction token as their child.
 *
 * @module
 */

/**
 * position of the structured token fields in the children list
 */
declare enum TokenField {
    /**
     * left hand side (`l`)
     */
    L = 0,
    /**
     * right hand side (`r`)
     */
    R = 1,
    /**
     * operator (`op`, `op1`)
     */
    Op = 2,
    /**
     * second operator (`op2`)
     */
    Op2 = 3,
    /**
     * value (`val`)
     */
    Val = 4
}
/**
 * Plain (structured-cloneable) properties of an arena. See {@link Arena.toTransferableArenaObject}
 */
interface ArenaProperties {
    /**
     * arena class name: `Arena` or `AstArena`
     */
    kind: string;
    /**
     * last allocated id
     */
    current: number;
    /**
     * interned strings
     */
    strings: StringTableData;
    /**
     * the number of buffers of the code units of the sources at the end of the transferables, after the buffers of the
     * columns: the code units in {@link strings} are views of them, they are transferred without a copy
     */
    sourceBuffers?: number;
    /**
     * validation errors by node id
     */
    errors: Array<[number, ErrorDescription[]]>;
    /**
     * validation traces by declaration id, see {@link AstArena.getTrace}
     */
    traces?: Array<[number, ValidationTrace]>;
    /**
     * source ids ({@link AstArena})
     */
    sources?: number[];
    /**
     * the source files of the nodes ({@link AstArena}): their id, file name, line starts and input source map. their
     * text is the text of the source in {@link strings}
     */
    sourceFiles?: Array<{
        /**
         * source id
         */
        id: number;
        /**
         * file name, null when the css is not read from a file
         */
        file: string | null;
        /**
         * offsets of the start of the lines
         */
        lines: number[];
        /**
         * input source map
         */
        map: SourceMapObject | null;
    }>;
    /**
     * input length of the parsed stylesheets ({@link AstArena})
     */
    inputLengths?: Array<number | undefined>;
}
/**
 * Column buffers of an arena: the buffer the columns are views of. {@link Arena.fromTransferableArenaObjects} also
 * accepts one buffer per column, in the order of {@link arenaColumns}. See {@link Arena.toTransferableArenaObject}
 */
type ArenaTransferables = ArrayBuffer[];
/**
 * arena columns stored as typed arrays, in the order of the transferable buffers
 */
declare const arenaColumns: readonly ["dataTypes", "parents", "nextSibling", "previousSibling", "firstToken", "lastToken", "firstChild", "lastChild", "name", "stringValue", "numericValue", "unit", "flags", "colorType", "spans", "sourceIds"];
/**
 * the parser of {@link AstArena.appendText} and {@link AstArena.appendFile}
 * @internal
 */
interface CssAppender {
    /**
     * parse css and append its nodes to the stylesheet
     */
    text(input: CssInput | ReadableStream<Uint8Array>): Promise<ParseResult>;
    /**
     * load and parse a file and append its nodes to the stylesheet
     */
    file(file: string): Promise<ParseResult>;
}
/**
 * the settings of the parse that allocated the nodes of an arena, see {@link Arena.parseSettings}
 */
interface ArenaParseSettings {
    /**
     * the resolved parse mode, see {@link ParseMode}
     */
    readonly mode: ParseMode;
    /**
     * the parts of the css that are not parsed: the skip flags of the mode, 0 when a visitor reads the values
     */
    readonly skip: number;
    /**
     * the colors are parsed
     */
    readonly parseColor: boolean;
    /**
     * the flags of the features, see {@link Features}
     */
    readonly features: Features;
}
/**
 * Arena memory manager.
 *
 * The node data is stored column-wise in typed arrays allocated for the capacity of the arena ({@link getCapacity},
 * 62 bytes per node). The arena grows by doubling its capacity and never frees memory by itself: detached nodes keep
 * their memory and their ids stay valid. {@link release}, {@link compact}, {@link trim} and {@link compactStrings}
 * reclaim the memory, `compact()` and `trim()` renumber the nodes. See the Arena Memory guide (files/arena.md).
 */
declare class Arena {
    #private;
    /**
     * interned strings: ranges of the sources, of the canonical text, of the pool, or strings. see `StringTable`
     */
    protected stringTable: StringTable;
    /**
     * a hash whose name starts with an escaped digit was parsed: the id `#\\31 23` is the color `#123` in a declaration
     * @internal
     */
    hasEscapedHash: boolean;
    /**
     * the settings of the last parse that allocated nodes in the arena: {@link parseDeclarations} parses the
     * declarations with the same mode, the values are not parsed in a skip mode (see {@link ParseMode.WHITE_SPACE})
     */
    parseSettings: ArenaParseSettings;
    /**
     * identity of the node ids, see {@link nodeEpoch}
     */
    private nodeIdentity;
    /**
     * root node
     */
    readonly root: number;
    /**
     * last allocated node id. the next node is allocated with the id current + 1 (unless a recycled id is available).
     * 0 is never allocated: it means "no node"
     */
    current: number;
    /**
     * node EnumToken type array
     */
    dataTypes: Uint8Array;
    /**
     * parent node id array
     */
    parents: Uint32Array;
    /**
     * next sibling node id array
     */
    nextSibling: Uint32Array;
    /**
     * previous sibling node id array
     */
    previousSibling: Uint32Array;
    /**
     * first token node id array
     */
    firstToken: Uint32Array;
    /**
     * last token node id array
     */
    lastToken: Uint32Array;
    /**
     * first child node id array
     */
    firstChild: Uint32Array;
    /**
     * last child node id array
     */
    lastChild: Uint32Array;
    /**
     * node name string interner id array. used to store (node as AstRule | AstDeclaration | AstKeyframesAtRule).nam and (node as AstRule | AstKeyframesRule).sel
     */
    name: Uint32Array;
    /**
     * node string value index array.
     */
    stringValue: Uint32Array;
    /**
     * node numeric value array. previously used as (node as NumberToken | DimensionToken).val
     */
    numericValue: Float64Array;
    /**
     * node unit string interner id array. previously used as (node as DimensionToken).unit
     */
    unit: Uint32Array;
    /**
     * node flags
     */
    flags: Uint32Array;
    /**
     * color type. previously use as (node as ColorToken).kin
     */
    colorType: Uint8Array;
    /**
     * token spans: 32 bits for the start position, 32 bits for the end position, in a single 64-bit integer. the source
     * is stored in {@link sourceIds}
     */
    spans: BigUint64Array;
    /**
     * the index of the source of each node, in {@link sources}: 32 bits, an arena holds any number of sources
     */
    sourceIds: Uint32Array;
    /**
     * the validation errors of the nodes, see {@link getErrors} and {@link setErrors}
     *
     * @internal
     */
    errorTable: ErrorTable;
    /**
     * the validation traces of the declarations, null when no declaration was traced (see `Features.TRACE_VALIDATION`).
     * the declarations that have the same value share their trace: its tokens are referenced by position, see
     * {@link getTrace}
     */
    protected traces: Map<number, ValidationTrace> | null;
    /**
     * head of the list of recycled node ids. the list is linked through the `nextSibling` column, see {@link recycle}
     */
    protected freeList: number;
    /**
     * the fingerprints of the declarations while the visitors of a parse run, see `snapshotDeclarations()`: a
     * declaration that is recycled is removed from them
     *
     * @internal
     */
    declarationSnapshot: DeclarationSnapshot | null;
    /**
     * number of nodes the columns can hold: the length of the columns. the length of a typed array is a getter,
     * allocate() reads the capacity of the arena for each node
     */
    protected capacity: number;
    /**
     * 32 bits view of the spans: the low word holds the end position, the high word holds the start position
     */
    protected spans32: Uint32Array;
    /**
     * create an empty arena
     * @param size initial number of nodes the columns can hold. the columns grow when they are full
     */
    constructor(size?: number);
    /**
     * use the columns of another buffer
     * @param columns
     */
    private setColumns;
    /**
     * true when the column buffers have been transferred to another thread: the arena can no longer be used
     */
    get transferred(): boolean;
    /**
     * Export the arena as a structured-cloneable object and the list of its column buffers, to send an arena
     * to a worker (or back to the main thread) without copying the node data.
     *
     * The properties (strings, errors, ...) are cloned by `postMessage()`, the column buffers and the buffers of the
     * code units of the sources are moved when they are passed as the transfer list: the source arena must not be used
     * afterwards (its columns are detached).
     * The buffers are copied instead when the transfer list is omitted.
     *
     * ```ts
     * // main thread
     * const [properties, transferables] = AstArena.toTransferableArenaObject(result.arena);
     *
     * worker.postMessage({ ast: result.ast, properties, transferables }, transferables);
     *
     * // worker
     * const { ast, properties, transferables } = event.data;
     * const arena = AstArena.fromTransferableArenaObjects(properties, transferables);
     * ```
     *
     * @param arena
     * @returns the arena properties and the column buffers, see {@link ArenaProperties} and {@link ArenaTransferables}
     */
    static toTransferableArenaObject(arena: Arena): [ArenaProperties, ArenaTransferables];
    /**
     * Create an arena from the objects produced by {@link Arena.toTransferableArenaObject}. The column buffers are
     * used as is (zero copy): the typed arrays are views on the given buffers.
     *
     * @param properties arena properties
     * @param transferables column buffers
     * @returns an `Arena` or an `AstArena` depending on the class the method is called on
     */
    static fromTransferableArenaObjects<T extends Arena>(this: new (size?: number) => T, properties: ArenaProperties, transferables: ArenaTransferables): T;
    /**
     * Allocate a node or a token: a released id is reused, the columns grow when the arena is full. Returns the new id
     */
    allocate(): number;
    /**
     * recycle a detached leaf node (no parent, no children, no tokens) that is no longer referenced:
     * its id is reused by the next allocation. the record is zeroed, so a stale reference reads an empty node
     * @param id
     */
    recycle(id: number): void;
    /**
     * Interns a string and returns its unique ID. If the string has already been interned, it returns the existing ID.
     * The strings are looked up by the hash of their code units, see {@link internRange}
     * @param str
     * @returns
     */
    internString(str: string): number;
    /**
     * Interns the string made of a range of code units and returns its unique ID. Same ID as {@link internString} for
     * the same content. The range is looked up by its hash and compared with the code units of the interned strings:
     * no string is created.
     *
     * - a range of a source (the code units read by the tokenizer): the source index and the offsets are stored, the
     *   text of the source is set with {@link setSourceText}
     * - `StringSource.Canonical`: a range of the canonical text (the spelling of the known units and function names)
     * - `StringSource.Pool`: the code units are copied (decoded escape sequences, ...)
     *
     * @param codes code units
     * @param start start offset of the range
     * @param end end offset of the range
     * @param source source index, `StringSource.Canonical` or `StringSource.Pool`
     */
    internRange(codes: CodeUnits, start: number, end: number, source: number): number;
    /**
     * store the range of a source as a raw string (see `ParseMode.WHITE_SPACE`): the range is trimmed when the string
     * is read, a render writes the trimmed range to its output. the string is not looked up: another id may have the
     * same text
     * @param source source index
     * @param start start offset of the range
     * @param end end offset of the range
     * @param kind the kind of range: `RAW_PRELUDE`, `RAW_VALUE` or `RAW_SELECTOR` (see `trimRange()`)
     * @internal
     */
    storeRaw(source: number, start: number, end: number, kind: number): number;
    /**
     * true if a string is a raw string that is not read yet, see {@link storeRaw}
     * @param id
     * @internal
     */
    isRawString(id: number): boolean;
    /**
     * write a raw string that is not read yet to a byte buffer: its range is trimmed to the buffer, the string is not
     * created. the buffer has room for {@link rawStringLength} bytes
     * @param id
     * @param target
     * @param offset
     * @param preserveLicense the license comments (`/*!`) are kept, the option of the parse by default
     * @param removeComments the comments are removed, the option of the parse by default
     * @returns the number of bytes, -1 when the string is not ascii
     * @internal
     */
    writeRawString(id: number, target: Uint8Array, offset: number, preserveLicense?: boolean, removeComments?: boolean): number;
    /**
     * the comments that the raw strings keep when they are read: the options of the parse (`preserveLicense`,
     * `removeComments`), see {@link storeRaw}
     * @param preserveLicense
     * @param removeComments
     * @internal
     */
    setRawComments(preserveLicense: boolean, removeComments: boolean): void;
    /**
     * the length of the range of a raw string that is not read yet: the trimmed string is not longer
     * @param id
     * @internal
     */
    rawStringLength(id: number): number;
    /**
     * intern a range of code units whose hash is known (`hashRange(codes, start, end)`), see {@link internRange}
     * @param codes code units
     * @param start start offset of the range
     * @param end end offset of the range
     * @param source source index, `StringSource.Canonical` or `StringSource.Pool`
     * @param hash the hash of the code units
     * @internal
     */
    internHashedRange(codes: CodeUnits, start: number, end: number, source: number, hash: number): number;
    /**
     * set the code units of a source: the strings interned from the source are ranges of the code units, see
     * {@link internRange}. the arena keeps them without a copy, they are the only copy of the css it keeps: they must not
     * change, the parser gives the arena a buffer that it owns
     * @param source source index
     * @param codes the bytes of an ascii or a utf-8 css, the utf-16 code units otherwise. a string is converted to code
     * units at the offsets of the string (its bytes when it is ascii, its utf-16 code units otherwise)
     * @param utf8 the positions of the non ascii characters of a utf-8 css, null otherwise
     */
    setSourceText(source: number, codes: CodeUnits | string, utf8?: Utf8Text | null): void;
    /**
     * the utf-16 offset of an offset of a source: the offsets of the utf-8 sources are byte offsets
     * @param source source index (see {@link getSourceId})
     * @param offset
     */
    utf16Offset(source: number, offset: number): number;
    /**
     * the original text of a node or a token: the text of its source from the start to the end of its location, the
     * whitespace and the comments it contains included. null when the node has no location (a node created by a
     * visitor or by the minifier) or when the text of its source is not kept (an arena imported without its sources)
     *
     * ```ts
     * const { arena, ast } = parseSync(`.a { color : RED }`);
     *
     * arena.text(arena.getFirstChild(arena.getFirstChild(ast))); // 'color : RED'
     * ```
     *
     * the text of the stylesheet is its css. a stylesheet made of several inputs (a list of files) is located in the
     * first one: its text is the first input
     *
     * the text of a node is not its rendering: `render()` writes the node as it is now, normalized and minified
     * @param id node or token id
     */
    text(id: number): string | null;
    /**
     * code unit of the text of a source, NaN after its end. no string is created
     * @param source source index (see {@link getSourceId})
     * @param offset
     */
    sourceCodeAt(source: number, offset: number): number;
    /**
     * the code units of a source (the bytes of an ascii or a utf-8 css, the utf-16 code units otherwise), undefined
     * when the text of the source is not kept. they must not be changed
     * @param source source index (see {@link getSourceId})
     * @internal
     */
    sourceCodes(source: number): CodeUnits | undefined;
    /**
     * the positions of the non ascii characters of a utf-8 source, null when the source is not utf-8
     * @param source source index (see {@link getSourceId})
     * @internal
     */
    sourceUtf8(source: number): Utf8Text | null;
    /**
     * the text of a range of a source, null when the text of the source is not kept
     * @param source source index (see {@link getSourceId})
     * @param start offset of the first character (a byte offset in a utf-8 source)
     * @param end offset after the last character
     * @internal
     */
    sourceText(source: number, start: number, end: number): string | null;
    /**
     * does nothing: the code units of a source are its text, they are kept, see {@link setSourceText}
     * @param source source index
     * @deprecated the code units are no longer released after the parse
     */
    releaseSourceCodes(source: number): void;
    /**
     * id of an interned string, -1 when the string is not interned
     * @param str
     */
    stringId(str: string): number;
    /**
     * length of an interned string. the string is not created
     * @param id
     */
    stringLength(id: number): number;
    /**
     * code unit of an interned string. the string is not created
     * @param id
     * @param index
     */
    stringCodeAt(id: number, index: number): number;
    /**
     * index of the first occurrence of a code unit in an interned string, -1 when it is not found. the string is not
     * created
     * @param id
     * @param code
     */
    stringIndexOf(id: number, code: number): number;
    /**
     * true if an interned string equals a string. the interned string is not created: compare a name or a value with
     * this method instead of reading it (`arena.getName(node) == str` creates the string). with the N-API and
     * WebAssembly builds, the comparison reads views of the Rust memory and does not call Rust
     *
     * ```ts
     * // the name of a declaration is `arena.name[node]`, its value `arena.stringValue[node]`
     * const isColor = arena.stringEquals(arena.name[node], 'color');
     * ```
     *
     * @param id string id
     * @param str string to compare
     */
    stringEquals(id: number, str: string): boolean;
    /**
     * true if an interned string equals a string, ignoring the case of the ascii letters. the interned string is not
     * created
     * @param id
     * @param str
     */
    stringEqualsIgnoreCase(id: number, str: string): boolean;
    /**
     * true if an interned string starts with a string. the interned string is not created
     * @param id
     * @param str
     */
    stringStartsWith(id: number, str: string): boolean;
    /**
     * id of the lowercase version of an interned string (like `toLowerCase()`). no string is created when the string
     * is ascii. the result is cached
     * @param id
     */
    lowerStringId(id: number): number;
    /**
     * Id of a property or at-rule name whose escape sequences are decoded: `c\\6flor` is `color`. The case is kept. The
     * id itself when the name has no escape sequence
     * @param id string id
     */
    normalizeNameId(id: number): number;
    /**
     * Id of the canonical spelling of an at-rule name, without `@`: the escape sequences are decoded, and a known
     * at-rule is matched ignoring the case: `MEDIA` and `m\\65 dia` are `media`. The case of an unknown at-rule is kept
     * @param id string id
     */
    atRuleNameId(id: number): number;
    /**
     * copy an interned string to a byte buffer when it is ascii (UTF-8 encoding). the string is not created
     * @param id
     * @param target
     * @param offset offset in the target. the target has room for the string ({@link stringLength})
     * @returns the number of bytes, -1 when the string is not ascii
     */
    copyStringAscii(id: number, target: Uint8Array, offset: number): number;
    /**
     * a boolean property of an interned string, computed once per string id: the string is read once
     * @param id
     * @param flag
     * @param compute computes the property from the string
     * @ignore
     */
    stringFlag(id: number, flag: StringFlag, compute: (str: string) => boolean): boolean;
    /**
     * a boolean property of an interned string, computed once per string id from the id (see {@link stringCodeAt})
     * @param id
     * @param flag
     * @param compute computes the property from the string id
     * @ignore
     */
    stringFlagId(id: number, flag: StringFlag, compute: (id: number) => boolean): boolean;
    /**
     * a value derived from an interned string, computed once per string id
     * @param id
     * @param slot
     * @param compute computes the value from the string id
     * @ignore
     */
    stringDerived<T>(id: number, slot: StringDerived, compute: (id: number) => T): T;
    /**
     * copy the code units of an interned string to a buffer. the string is not created
     * @param id
     * @param target the target has room for the string ({@link stringLength})
     * @param offset
     * @returns the number of code units
     */
    copyString(id: number, target: Uint16Array, offset: number): number;
    /**
     * append an interned string to a builder. the string is not created
     * @param builder
     * @param id
     */
    appendString(builder: StringBuilder, id: number): StringBuilder;
    /**
     * intern the string built by a builder: no string is created
     * @param builder
     */
    internBuilder(builder: StringBuilder): number;
    /**
     * identity of the string ids: a new object when the strings are renumbered ({@link compact},
     * {@link compactStrings}). the caches keyed by string ids use it as a key
     */
    get stringEpoch(): object;
    /**
     * identity of the node ids: a new object when the nodes are renumbered ({@link compact}, an import of exported
     * columns). the caches that hold node ids (detached template tokens) use it as a key
     */
    get nodeEpoch(): object;
    /**
     * Type of a node or a token, see {@link EnumToken}
     *
     * @param id
     */
    getType(id: number): EnumToken;
    /**
     * type of node or a token. null when the id is null
     * @param id
     */
    typeOf(id: number | null | undefined): EnumToken | null;
    /**
     * Set the type of a node or a token, see {@link EnumToken}
     *
     * @param id
     * @param type
     */
    setType(id: number, type: EnumToken): void;
    /**
     * Set the name of a node or a token: `nameId` is a string table id, see {@link AstArena.internString}
     *
     * @param id
     * @param nameId
     */
    setName(id: number, nameId: number): void;
    /**
     * Name of a node or a token: the name of an at-rule, a declaration, a function, ...
     *
     * @param id
     */
    getName(id: number): string;
    /**
     * Set the value of a node or a token: `valueId` is a string table id, see {@link AstArena.internString}
     *
     * @param id
     * @param valueId
     */
    setValue(id: number, valueId: number): void;
    /**
     * Value of a node or a token: the value of an identifier, a string, a hash, ...
     *
     * @param id
     */
    getValue(id: number): string;
    /**
     * Set the numeric value of a token
     *
     * @param id
     * @param numericValue
     */
    setNumericValue(id: number, numericValue: number): void;
    /**
     * Set the unit of a dimension token: `unit` is a string table id
     *
     * @param id
     * @param unit
     */
    setUnit(id: number, unit: number): void;
    /**
     * Unit of a dimension token
     *
     * @param id
     */
    getUnit(id: number): string;
    /**
     * Numeric value of a token: number, dimension, percentage, ...
     *
     * @param id
     */
    getNumericValue(id: number): number;
    /**
     * Set the parent id of a node. The node is not moved: use {@link AstArena.appendChild} or {@link
     * AstArena.insertBefore} to move it
     *
     * @param id
     * @param parentId
     */
    setParent(id: number, parentId: number): void;
    /**
     * first child of a node. 0 when the node has no children
     * @param id
     */
    getFirstChild(id: number): number;
    /**
     * next sibling of a node or of a token. 0 for the last node / token of the list
     * @param id
     */
    getNextSibling(id: number): number;
    /**
     * previous sibling of a node or of a token. 0 for the first node / token of the list
     * @param id
     */
    getPreviousSibling(id: number): number;
    /**
     * first token of the token list of a node or of a token (declaration value, selector / prelude tokens, function
     * arguments). 0 when the list is empty
     * @param id
     */
    getFirstToken(id: number): number;
    /**
     * last token of the token list of a node or of a token. 0 when the list is empty
     * @param id
     */
    getLastToken(id: number): number;
    /**
     * number of nodes the columns can hold before the arena grows. see {@link getLastId} for the last allocated id
     */
    getCapacity(): number;
    /**
     * last allocated node id. the ids of the arena are in the range 1 ... getLastId(), the detached nodes included
     */
    getLastId(): number;
    /**
     * number of interned strings
     */
    getStringCount(): number;
    /**
     * replace the first child
     * @param id
     * @param firstChildId
     */
    setFirstChild(id: number, firstChildId: number): void;
    /**
     * Last child of a node. 0 when the node has no children
     *
     * @param id
     */
    getLastChild(id: number): number;
    /**
     * replace the last child
     * @param id
     * @param lastChildId
     */
    setLastChild(id: number, lastChildId: number): void;
    /**
     * insert a node after another one
     * @param id
     * @param nextSiblingId
     */
    setNextSibling(id: number, nextSiblingId: number): void;
    /**
     * insert a node before another one
     * @param id
     * @param previousSiblingId
     */
    setPreviousSibling(id: number, previousSiblingId: number): void;
    /**
     * replace the first token
     * @param id
     * @param firstTokenId
     */
    setFirstToken(id: number, firstTokenId: number): void;
    /**
     * Set the color type of a color token, see {@link ColorType}
     *
     * @param id
     * @param colorType
     */
    setColorType(id: number, colorType: number): void;
    /**
     * Color type of a color token, see {@link ColorType}
     *
     * @param id
     */
    getColorType(id: number): number;
    /**
     * Replace the flags of a node, see {@link EnumAstNodeStatus}
     *
     * @param id
     * @param flags
     */
    setFlags(id: number, flags: number): void;
    /**
     * Flags of a node, see {@link EnumAstNodeStatus}
     *
     * @param id
     */
    getFlags(id: number): number;
    /**
     * `true` when a node has all the given flags, see {@link EnumAstNodeStatus}
     *
     * @param id
     * @param flag
     */
    hasFlags(id: number, flag: number): boolean;
    /**
     * The child of a node at a position (0 based). null when the position is out of range
     *
     * @param id
     * @param index
     */
    getChildAt(id: number, index: number): number | null;
    /**
     * token at the given position of the token list
     * @param id
     * @param index
     */
    getTokenAt(id: number, index: number): number | null;
    /**
     * replace the child at the given index. the node is appended when the index is out of range
     * @param id
     * @param index
     * @param child
     */
    setChildAt(id: number, index: number, child: number): void;
    /**
     * list node holding the tokens of a structured token field. created when missing
     * @param id
     * @param field
     */
    fieldList(id: number, field: TokenField): number;
    /**
     * true if the field exists and is not empty
     * @param id
     * @param field
     */
    hasField(id: number, field: TokenField): boolean;
    /**
     * first token of a structured token field (single token fields: `l` and `r` of binary expressions, `op`, ...)
     * @param id
     * @param field
     */
    field(id: number, field: TokenField): number;
    /**
     * tokens of a structured token field
     * @param id
     * @param field
     */
    fieldTokens(id: number, field: TokenField): number[];
    /**
     * set the tokens of a structured token field
     * @param id
     * @param field
     * @param tokens
     */
    setField(id: number, field: TokenField, ...tokens: number[]): void;
    /**
     * append tokens to a structured token field
     * @param id
     * @param field
     * @param tokens
     */
    appendField(id: number, field: TokenField, ...tokens: number[]): void;
    /**
     * Replace the tokens of the left hand side of a structured token
     *
     * @param id
     * @param children
     */
    setLeft(id: number, ...children: number[]): void;
    /**
     * Tokens of the left hand side of a structured token (numerator of a fraction, ...). null when it is not set
     *
     * @param id
     */
    getLeft(id: number): number[] | null;
    /**
     * Remove the tokens of the right hand side of a structured token
     *
     * @param id the structured token
     * @param rightId null
     */
    setRight(id: number, rightId: null): void;
    /**
     * Replace the tokens of the right hand side of a structured token (denominator of a fraction, ...)
     *
     * @param id the structured token
     * @param rightId the tokens
     */
    setRight(id: number, ...rightId: number[]): void;
    /**
     * Tokens of the right hand side of a structured token (denominator of a fraction, ...). null when it is not set
     *
     * @param id
     */
    getRight(id: number): number[] | null;
    /**
     * Set the operator token of a structured token
     *
     * @param id
     * @param opId
     */
    setOp(id: number, opId: number): void;
    /**
     * Operator token of a structured token: the operator of a binary expression, ...
     *
     * @param id
     */
    getOp(id: number): number;
    /**
     * Set the second operator token of a structured token: the second operator of a media range query
     *
     * @param id
     * @param op2Id
     */
    setOp2(id: number, op2Id: number): void;
    /**
     * Second operator token of a structured token: the second operator of a media range query
     *
     * @param id
     */
    getOp2(id: number): number;
    /**
     * Set the location of a node or a token: the id of its source file and its start and end offsets
     *
     * @param id
     * @param sourceId
     * @param start
     * @param end
     */
    setSpan(id: number, sourceId: number, start: number, end: number): void;
    /**
     * copy the packed location of a node
     * @param target
     * @param source
     */
    copySpan(target: number, source: number): void;
    /**
     * Id of the source file of a node or a token, see {@link getSpanStart} and {@link getSpanEnd}
     *
     * @param id
     */
    getSourceId(id: number): number;
    /**
     * Start offset of a node or a token in its source file
     *
     * @param id
     */
    getSpanStart(id: number): number;
    /**
     * Set the start offset of a node or a token in its source file
     *
     * @param id
     * @param start
     */
    setSpandStart(id: number, start: number): void;
    /**
     * End offset of a node or a token in its source file
     *
     * @param id
     */
    getSpanEnd(id: number): number;
    /**
     * Set the end offset of a node or a token in its source file
     *
     * @param id
     * @param end
     */
    setSpanEnd(id: number, end: number): void;
    /**
     * Parent of a node. 0 when the node has no parent
     *
     * @param id
     */
    getParent(id: number): number;
    /**
     * The string of a string table id. The string is created the first time it is read
     *
     * @param id
     */
    resolveString(id: number): string;
    /**
     * detach a node from its parent
     * @param id
     */
    detach(id: number): void;
    /**
     * Walk the ast nodes: the node and its descendants, in document order. The iterator returns node ids (and value
     * tokens when `attributes` is set). The children of a node are read when the next node is requested: the current
     * node can be modified or detached by the caller.
     *
     * ```ts
     * import {EnumToken, transform, WalkerOptionEnum} from '@tbela99/css-parser';
     * import type {AstArena} from '@tbela99/css-parser';
     *
     * const css = `html { margin: 0 } .a { color: red }`;
     *
     * const result = await transform(css);
     * const arena = result.arena;
     *
     * for (const node of arena.walk(result.ast)) {
     *
     *     console.log(EnumToken[arena.getType(node)], arena.getParent(node));
     * }
     *
     * // the filter controls the walk, see WalkerOptionEnum
     * function filter(arena: AstArena, node: number) {
     *
     *     if (arena.getType(node) == EnumToken.RuleNodeType && arena.getSelector(node).includes('html')) {
     *
     *         // skip the children of the current node
     *         return WalkerOptionEnum.IgnoreChildren;
     *     }
     * }
     *
     * for (const node of arena.walk(result.ast, filter)) {
     *
     *     console.log(EnumToken[arena.getType(node)]);
     * }
     * ```
     *
     * @param node initial node id (or value token)
     * @param filter filter function or walker options
     * @param reverse walk in reverse order
     */
    walk(node: number, filter?: WalkerFilter | WalkerOptions | null, reverse?: boolean): IterableIterator<number>;
    /**
     * Walk value tokens and their descendants (function arguments, structured token fields, ...), in document
     * order. The iterator returns token ids. The children of a token are read when the next token is requested: the
     * current token can be modified or replaced by the caller.
     *
     * ```ts
     * import {EnumToken, transform} from '@tbela99/css-parser';
     *
     * const css = `
     * body { color:    color(from var(--base-color) display-p3 r calc(g + 0.24) calc(b + 0.15)); }
     * `;
     *
     * const result = await transform(css);
     * const arena = result.arena;
     * const declaration = arena.getFirstChild(arena.getFirstChild(result.ast));
     *
     * // walk the value tokens of the declaration in reverse order
     * for (const value of arena.walkValues(declaration, null, true)) {
     *
     *     console.log([EnumToken[arena.getType(value)], arena.getValue(value)]);
     * }
     * ```
     *
     * @param tokens token ids, or a node / token id: its value tokens are walked
     * @param filter filter function, called with the arena, the token id and the event, or filter options
     * @param reverse walk in reverse order
     */
    walkValues(tokens: number | number[], filter?: WalkerValueFilter | WalkerValueOptions | null, reverse?: boolean): IterableIterator<number>;
    /**
     * call the visitor for the tokens and their children, in the order of {@link walkValues} (the children of a
     * token are read after the visitor returns). no iterator or stack is created: use it when the visitor is not a
     * closure
     * @param tokens
     * @param visitor
     * @internal
     */
    visitValues(tokens: number[], visitor: (arena: this, token: number) => void): void;
    /**
     * parent of a value token: the node or the token that owns the token list, or the structured token that owns the
     * field (the field list token is skipped). 0 when the token is detached
     * @param id
     */
    getValueParent(id: number): number;
    /**
     * node that owns a value token: the declaration, the rule or the at-rule. 0 when the token is detached
     * @param id
     */
    getValueOwner(id: number): number;
    /**
     * Search the ast subtree and return the first match, in document order
     *
     * ```ts
     * // find the first declaration which name is 'aspect-ratio'
     * import { EnumToken, transform } from "@tbela99/css-parser";
     *
     * const css = `.a { aspect-ratio: 1; width: 30px }`;
     *
     * const result = await transform(css);
     * const arena = result.arena;
     *
     * // stringEquals() compares the code units of the name: no string is created
 * const node = arena.find(result.ast, (arena, node) =>
     *     arena.getType(node) == EnumToken.DeclarationNodeType && arena.stringEquals(arena.name[node], 'aspect-ratio'));
     *
     * console.log(node == null ? null : arena.toObject(node));
     * ```
     *
     * @param node node id
     * @param matcher called with the arena and the node id
     * @returns the node id or null
     */
    find(node: number, matcher: AstNodeMatcher): number | null;
    /**
     * Search the ast subtree and return all matches, in document order
     *
     * @param node node id
     * @param matcher called with the arena and the node id
     */
    findAll(node: number, matcher: AstNodeMatcher): number[];
    /**
     * Search the ast subtree in reverse order and return the first match (the last node in document order)
     *
     * @param node node id
     * @param matcher called with the arena and the node id
     */
    findLast(node: number, matcher: AstNodeMatcher): number | null;
    /**
     * Search the value tokens of the ast subtree and return the first match: the node that owns the token and the
     * token
     *
     * ```ts
     * // find the first node which contains the length token '30px'
     * import { EnumToken, transform } from "@tbela99/css-parser";
     *
     * const css = `.a { aspect-ratio: 1; width: 30px }`;
     *
     * const result = await transform(css);
     * const {node, value} = result.arena.findByValue(result.ast, (arena, value) =>
     *     arena.getType(value) == EnumToken.LengthTokenType && arena.getNumericValue(value) == 30 && arena.getUnit(value) == 'px') ?? {};
     *
     * console.log(node, value); // the node id and the token id, or undefined
     * ```
     *
     * @param node node id
     * @param matcher called with the arena and the token id
     */
    findByValue(node: number, matcher: AstValueMatcher): {
        /**
         * the node that contains the matched token
         */
        node: number;
        /**
         * the matched token
         */
        value: number;
    } | null;
    /**
     * Search a token and its descendants, or the value tokens of a node and their descendants, and return the first
     * match
     *
     * @param node node or token id
     * @param matcher called with the arena and the token id
     * @returns the token id or null
     */
    findValue(node: number, matcher: AstValueMatcher): number | null;
    /**
     * direct value tokens of a node or a token: the token list, then the tokens of the structured fields
     * and the child tokens (fractions, unary expressions)
     * @param id
     */
    subTokens(id: number): number[];
    /**
     * The first child of a node for which the predicate returns `true`. null when there is none
     *
     * @param id
     * @param predicate
     */
    findChild(id: number, predicate: (id: number) => boolean): number | null;
    /**
     * find a token in the token list
     * @param id
     * @param predicate called with the arena and the token id
     */
    findToken(id: number, predicate: (arena: this, id: number) => boolean): number | null;
    /**
     * the children of the parent of a node, the node included
     * @param id
     * @param filter called with the arena and the node id
     */
    siblings(id: number, filter?: (arena: this, id: number) => boolean): number[];
    /**
     * child node ids
     * @param id
     * @param filter called with the arena and the node id
     */
    children(id: number, filter?: (arena: this, id: number) => boolean): number[];
    /**
     * token ids of the token list: the declaration values, the selector / prelude tokens, the function arguments
     * @param id
     * @param filter called with the arena and the token id
     */
    tokens(id: number, filter?: (arena: this, id: number) => boolean): number[];
    /**
     * number of tokens in the token list
     * @param id
     */
    tokenCount(id: number): number;
    /**
     * Replace the children of a node
     *
     * @param id
     * @param children
     */
    setChildren(id: number, ...children: number[]): void;
    /**
     * replace the children. same as {@link setChildren} with an array
     * @param id
     * @param children
     */
    setChildList(id: number, children: number[]): void;
    /**
     * Replace the tokens of a node or a token
     *
     * @param id
     * @param children
     */
    setTokens(id: number, ...children: number[]): void;
    /**
     * replace the token list. same as {@link setTokens} with an array
     * @param id
     * @param tokens
     */
    setTokenList(id: number, tokens: number[]): void;
    /**
     * move the children of a node into another node, in order
     * @param from
     * @param to
     * @param before the children are inserted before this child of `to`. they are appended when 0
     */
    moveChildren(from: number, to: number, before?: number): void;
    /**
     * Append children to a node
     *
     * @param id
     * @param children
     */
    appendChildren(id: number, ...children: number[]): void;
    /**
     * append children. same as {@link appendChildren} with an array
     * @param id
     * @param children
     */
    appendChildList(id: number, children: number[]): void;
    /**
     * Append tokens to a node or a token
     *
     * @param id
     * @param children
     */
    appendTokens(id: number, ...children: number[]): void;
    /**
     * append a node that was just created (it has no parent and no siblings) to the children of a node: it is not
     * detached first, see {@link appendChildList}
     * @param id
     * @param child
     * @internal
     */
    appendNewChild(id: number, child: number): void;
    /**
     * append a token that was just created (it has no parent and no siblings) to the tokens of a node: it is not
     * detached first, see {@link appendTokenList}
     * @param id
     * @param token
     * @internal
     */
    appendNewToken(id: number, token: number): void;
    /**
     * append tokens. same as {@link appendTokens} with an array
     * @param id
     * @param children
     */
    appendTokenList(id: number, children: number[]): void;
    /**
     * append a single child node. faster than appendChildren()
     * @param id
     * @param child
     */
    appendChild(id: number, child: number): void;
    /**
     * append a single token. faster than appendTokens()
     * @param id
     * @param token
     */
    appendToken(id: number, token: number): void;
    /**
     * prepend tokens to the token list
     * @param id
     * @param tokens
     */
    prependTokens(id: number, ...tokens: number[]): void;
    /**
     * Compare the name (`"nam"`) or the value (`"val"`) of a node with a string, ignoring the case. The string of the
     * node is not created
     *
     * @param node
     * @param key
     * @param string
     */
    equalsIgnoreCase(node: number, key: "nam" | "val", string: string): boolean;
    /**
     * `true` when the name (`"nam"`) or the value (`"val"`) of a node starts with a string. The string of the node is
     * not created
     *
     * @param node
     * @param key
     * @param string
     */
    startsWith(node: number, key: "nam" | "val", string: string): boolean;
    /**
     * Grow the columns of the arena so they hold `newSize` ids. The columns are never shrunk
     *
     * @param newSize
     */
    resize(newSize: number): void;
    /**
     * drop the interned strings that are no longer referenced by any node
     */
    compactStrings(): void;
    /**
     * drop the nodes that are not reachable from the root and renumber the remaining nodes in document order.
     * the node ids change: ids obtained before the call (from visitors for instance) are no longer valid.
     * the unused strings are dropped too
     * @param errors error descriptions whose `node` is remapped
     * @returns mapping of the old ids to the new ids (0 when the node was dropped)
     */
    compact(errors?: ErrorDescription[] | null): Uint32Array;
    /**
     * mark nodes to be released or trimmed later, see {@link release} and {@link trim}.
     * the library never releases nor trims the arena by itself
     * @param ids
     */
    mark(...ids: number[]): void;
    /**
     * true if the node is marked, see {@link mark}
     * @param id
     */
    isMarked(id: number): boolean;
    /**
     * release nodes: detach them and drop their data (interned strings, errors). node ids are never reused:
     * the memory is reclaimed by {@link trim}
     * @param id the node to release. every marked node (and its descendants) is released when omitted
     * @param deep release the children and the tokens too
     */
    release(id?: number, deep?: boolean): void;
    /**
     * reclaim the memory: release the marked nodes, then drop the nodes that are not reachable from the root and
     * renumber the remaining ones, see {@link compact}. the ids obtained before the call are no longer valid
     * @param errors error descriptions whose `node` is remapped
     * @returns mapping of the old ids to the new ids (0 when the node was dropped)
     */
    trim(errors?: ErrorDescription[] | null): Uint32Array;
    /**
     * store the errors of an id, see {@link errorTable}
     * @param id
     * @param errors
     */
    protected setErrorList(id: number, errors: readonly ErrorDescription[]): void;
    /**
     * the validation errors of the nodes, by node id, in ascending order of the ids. the map is a copy: the errors
     * of a node are changed with {@link setErrors}
     */
    get errors(): Map<number, ErrorDescription[]>;
    /**
     * Set the validation errors of a node. null or an empty list removes them. the errors are copied: changing the
     * list or its error descriptions after the call does not change the errors of the node
     *
     * @param id
     * @param errors
     */
    setErrors(id: number, errors: readonly ErrorDescription[] | null): void;
    /**
     * Validation errors of a node. null when the node has no errors. the error descriptions are new objects: changing
     * them does not change the errors of the node, see {@link setErrors}
     *
     * @param id
     */
    getErrors(id: number): ErrorDescription[] | null;
    /**
     * the source index and the offset of the location of an error, see {@link ErrorHost.locateError}. the arena has
     * no source: the location is kept as it is
     *
     * @internal
     * @param location
     * @param node
     * @param out
     */
    locateError(location: [string | null, number, number], node: number, out: Uint32Array): boolean;
    /**
     * the location of an offset of a source, see {@link ErrorHost.errorLocation}
     *
     * @internal
     * @param source
     * @param offset
     */
    errorLocation(source: number, offset: number): [string | null, number, number];
    /**
     * Set the validation trace of a declaration, see {@link getTrace}. null removes it
     *
     * @param id the declaration
     * @param trace the syntaxes that matched the tokens of its value, shared with the declarations that have the same
     * value
     *
     * @internal
     */
    setTrace(id: number, trace: ValidationTrace | null): void;
    /**
     * The validation trace of a declaration or of a token of a declaration value: the syntaxes that matched its tokens,
     * from the syntax of the declaration to the innermost syntax, in the order they were matched.
     *
     * the trace is captured when the css is parsed with `validation` and `Features.TRACE_VALIDATION`. a substitution
     * function (`var()`, `env()`, `attr()`, `--name()`) is an entry: `<var()>`, under the syntax it stands for when it
     * stands for one value (`border: 1px solid var(--c)`: `<color>`), under the syntax of the declaration otherwise. the
     * arguments of a function that no syntax matched (`calc()`, ...) are not traced: a token of the arguments has the
     * entries of the function.
     *
     * it is null when the css was parsed without the trace, for a node that is not a declaration or a token of a
     * declaration value, for a custom property, for a declaration whose value is invalid, and when the tokens of the
     * value were changed after the parse. a visitor that changes a declaration removes its trace: `validateSyntax()`
     * validates it and traces it again
     *
     * ```ts
     * import {parse, Features} from '@tbela99/css-parser';
     *
     * const css = `
     * .a {
     *     border: 1px solid red;
     * }`;
     *
     * const {arena, ast} = await parse(css, {
     *     validation: true,
     *     minify: false,
     *     features: Features.DEFAULT | Features.TRACE_VALIDATION,
     * });
     * const declaration = arena.firstChild[arena.firstChild[ast]];
     *
     * // every syntax: [{syntax: "<'border'>", depth: 0, ...}, {syntax: '<line-width>', depth: 1, ...}, ...]
     * console.log(arena.getTrace(declaration));
     *
     * // the syntaxes that matched `red`: <'border'>, <color>
     * const red = arena.lastToken[declaration];
     * console.log(arena.getTrace(red)?.map((entry) => entry.syntax));
     * ```
     *
     * @param id a declaration, or a token of its value
     */
    getTrace(id: number): ValidationTraceEntry[] | null;
    /**
     * number of children
     * @param id
     */
    childCount(id: number): number;
    /**
     * structured-cloneable properties of the arena
     */
    protected exportProperties(): ArenaProperties;
    /**
     * the buffer of the columns: the columns are views of one buffer, see `createColumns()`
     */
    protected exportTransferables(): ArenaTransferables;
    /**
     * initialize the arena from exported properties and column buffers
     * @param properties
     * @param transferables
     */
    protected importProperties(properties: ArenaProperties, transferables: ArenaTransferables): void;
}
/**
 * Css ast arena: ast nodes and value tokens.
 *
 * The node data is read and written with the methods of the arena ({@link getType}, {@link getName},
 * {@link getFirstChild}, {@link tokens}, ...). See {@link Arena} and the Arena Memory guide for the memory usage.
 */
declare class AstArena extends Arena {
    /**
     * raw selector (minification cache), by rule id
     */
    raw: Map<number, RawSelectorTokens | null | undefined>;
    /**
     * optimized selector (minification cache), by rule id
     */
    optimized: Map<number, OptimizedSelector | null | undefined>;
    /**
     * source ids. `sourceIds` store the index in this table (32 bits)
     */
    sources: number[];
    /**
     * the index of each id of {@link sources}, see {@link sourceIndex}
     */
    private sourceIndexes;
    /**
     * the table {@link sourceIndexes} indexes
     */
    private sourceIndexesOf;
    /**
     * the length of {@link sources} that {@link sourceIndexes} indexes
     */
    private sourceIndexedLength;
    /**
     * the source files of the nodes, by source id: the source maps are rendered from them when the render options do
     * not hold the sources (`render(arena, ast, {sourcemap: true})` after `parse()`)
     */
    sourceFiles: Map<number, SourceFile>;
    /**
     * the source index and the offset of the location of an error: the location is a line and a column of a source of
     * the arena. the offset of the node of the error is tried first, it is the offset of the locations the parser
     * reports
     *
     * @internal
     * @param location
     * @param node
     * @param out
     */
    locateError(location: [string | null, number, number], node: number, out: Uint32Array): boolean;
    /**
     * the location of an offset of a source: its file, its line and its column
     *
     * @internal
     * @param source source index
     * @param offset
     */
    errorLocation(source: number, offset: number): [string | null, number, number];
    /**
     * length of the css parsed into a stylesheet, imported files included. sparse: only the stylesheets created by
     * the parser have an entry. the render buffer is allocated from this length
     */
    inputLengths: Array<number | undefined>;
    /**
     * the parser of {@link appendText} and {@link appendFile}: registered by `parse()`, `parseSync()`,
     * `transform()` and `transformSync()` with the options of the stylesheet
     * @internal
     */
    appender: CssAppender | null;
    /**
     * create an arena that holds an empty stylesheet
     * @param size initial number of nodes the columns can hold. the columns grow when they are full
     */
    constructor(size?: number);
    /**
     * parse css with the options of the stylesheet of the arena, and append its nodes to the stylesheet: it acts as
     * calling `parse()` with the css. the options cannot be changed. the stylesheet is the stylesheet of the last
     * `parse()`, `parseSync()`, `transform()` or `transformSync()` call that created or used the arena
     *
     * ```ts
     * import {parse, render} from '@tbela99/css-parser';
     *
     * const result = await parse('.a { color: red }', {beautify: true});
     *
     * await result.arena.appendText('.b { color: blue }');
     * console.debug(render(result.arena, result.ast).code);
     * ```
     *
     * @param input the css: a string, an ArrayBuffer or a view of an ArrayBuffer (utf-8), or a stream
     * @returns the stylesheet (`ast`) with the errors and the stats of the css
     * @throws Error the arena was not created by the parser: the promise is rejected
     */
    appendText(input: CssInput | ReadableStream<Uint8Array>): Promise<ParseResult>;
    /**
     * load a file with the loader of the stylesheet, parse it with the options of the stylesheet and append its nodes
     * to the stylesheet: it acts as calling `parse()` with the file. the urls and the imports of the file are resolved
     * against the file
     *
     * ```ts
     * import {parse, render} from '@tbela99/css-parser';
     *
     * const result = await parse({file: 'a.css'});
     *
     * await result.arena.appendFile('b.css');
     * console.debug(render(result.arena, result.ast).code);
     * ```
     *
     * @param file the path or the url of the file
     * @returns the stylesheet (`ast`) with the errors and the stats of the file
     * @throws Error the arena was not created by the parser: the promise is rejected
     */
    appendFile(file: string): Promise<ParseResult>;
    /**
     * release nodes: detach them and drop their data (interned strings, errors) and their minification caches. node
     * ids are never reused: the memory is reclaimed by {@link trim}
     * @param id the node to release. every marked node (and its descendants) is released when omitted
     * @param deep release the children and the tokens too
     */
    release(id?: number, deep?: boolean): void;
    /**
     * drop the nodes that are not reachable from the root and renumber the remaining nodes in document order.
     * the node ids change: ids obtained before the call (from visitors for instance) are no longer valid.
     * the unused strings and the minification caches are dropped too
     * @param errors error descriptions whose `node` is remapped
     * @returns mapping of the old ids to the new ids (0 when the node was dropped)
     */
    compact(errors?: ErrorDescription[] | null): Uint32Array;
    /**
     * validation state bits
     * @param id
     */
    getState(id: number): EnumAstNodeStatus;
    /**
     * set the validation state bits
     * @param id
     * @param state
     */
    setState(id: number, state: EnumAstNodeStatus | null | undefined): void;
    /**
     * true if the node is invalid
     * @param id
     */
    isInvalid(id: number): boolean;
    /**
     * index of a source id in the sources table
     * @param srcId
     */
    sourceIndex(srcId: number): number;
    /**
     * set the source location
     * @param id
     * @param srcId source id
     * @param sta start offset
     * @param end end offset
     */
    setLocation(id: number, srcId: number | null | undefined, sta: number | null | undefined, end: number | null | undefined): void;
    /**
     * set the location of a token from the tokenizer values. the source index is the index of the source id in the sources table
     * @param id
     * @param sourceIndex
     * @param sta
     * @param end
     */
    setTokenLocation(id: number, sourceIndex: number, sta: number, end: number): void;
    /**
     * copy the source location of another node
     * @param id
     * @param source node id
     */
    copyLocation(id: number, source: number): void;
    /**
     * set the location from the start of a node to the end of another one
     * @param id
     * @param start
     * @param end
     */
    spanLocation(id: number, start: number, end: number): void;
    /**
     * true if the node has a source location
     * @param id
     */
    hasLocation(id: number): boolean;
    /**
     * source location
     * @param id
     */
    getLocation(id: number): SourceLocation | null;
    /**
     * source id of the node location
     * @param id
     */
    getSource(id: number): number;
    /**
     * the sources of the arena, in the order they were added: the css of the parse, the inputs, the imported files and
     * the texts appended with {@link appendText}. `id` is the `srcId` of the locations ({@link getSource}). `content`
     * is decoded the first time it is read: reading `id` and `src` creates no string from the css
     *
     * ```ts
     * const {arena, ast} = await parse({file: ['reset.css', 'app.css']});
     * const files = new Map(arena.getSources().map((source) => [source.id, source]));
     *
     * files.get(arena.getSource(arena.getLastChild(ast)))?.src; // 'app.css'
     * ```
     */
    getSources(): ArenaSource[];
    /**
     * allocate a stylesheet node
     */
    createStyleSheet(): number;
    /**
     * allocate a rule node
     * @param typ
     * @param sel
     * @param tokens prelude tokens
     * @param state
     * @param errors
     */
    createRule(typ: EnumToken, sel: string | number, tokens: number[] | null | undefined, state: EnumAstNodeStatus | null | undefined, errors: ErrorDescription[] | null | undefined): number;
    /**
     * allocate an at-rule node
     * @param typ
     * @param nam
     * @param val
     * @param block true if the at-rule has a block
     * @param tokens prelude tokens
     * @param state
     * @param errors
     */
    createAtRule(typ: EnumToken, nam: string | number, val: string | number, block: boolean, tokens: number[] | null | undefined, state: EnumAstNodeStatus | null | undefined, errors: ErrorDescription[] | null | undefined): number;
    /**
     * allocate a declaration node
     * @param typ
     * @param nam
     * @param val value tokens
     * @param state
     * @param errors
     */
    createDeclaration(typ: EnumToken, nam: string | number, val: number[] | null | undefined, state: EnumAstNodeStatus | null | undefined, errors: ErrorDescription[] | null | undefined): number;
    /**
     * allocate a comment node
     * @param typ
     * @param val
     */
    createComment(typ: EnumToken, val: string | number): number;
    /**
     * allocate a token. string values are interned, numeric values are stored in the `numericValue` column
     * @param typ
     * @param val
     * @param unit
     */
    createToken(typ: EnumToken, val?: string | number | null, unit?: string | null): number;
    /**
     * allocate a color token
     * @param val color name, hex value or color function name
     * @param kin
     * @param tokens color function arguments
     */
    createColor(val: string, kin: ColorType, tokens?: number[] | null): number;
    /**
     * allocate a function token
     * @param typ function token type
     * @param name function name
     * @param tokens arguments
     */
    createFunction(typ: EnumToken, name: string, tokens?: number[] | null): number;
    /**
     * allocate a list token (parens, attribute, wrapped values, ...)
     * @param typ
     * @param tokens
     */
    createList(typ: EnumToken, tokens?: number[] | null): number;
    /**
     * allocate a binary expression token. the operator is stored in the `numericValue` column
     * @param op
     * @param l
     * @param r
     */
    createBinaryExpression(op: EnumToken, l: number, r: number): number;
    /**
     * allocate a fraction token
     * @param l numerator
     * @param r denominator
     */
    createFraction(l: number, r: number): number;
    /**
     * true if the numeric token value is a fraction
     * @param id
     */
    hasFraction(id: number): boolean;
    /**
     * fraction token of a numeric token
     * @param id
     */
    getFraction(id: number): number;
    /**
     * set the fraction value of a numeric token. the numeric value is set to the fraction value
     * @param id
     * @param fraction fraction token id or null
     */
    setFraction(id: number, fraction: number | null): void;
    /**
     * numerator of a fraction token
     * @param id
     */
    numerator(id: number): number;
    /**
     * denominator of a fraction token
     * @param id
     */
    denominator(id: number): number;
    /**
     * string value of a token (`val`)
     * @param id
     */
    str(id: number): string;
    /**
     * set the string value of a token (`val`)
     * @param id
     * @param value
     */
    setStr(id: number, value: string): void;
    /**
     * set the unit of a token
     * @param id
     * @param unit
     */
    setUnitString(id: number, unit: string | null): void;
    /**
     * true if the token is a numeric token (number, dimension, percentage, ...)
     * @param id
     */
    isNumeric(id: number): boolean;
    /**
     * replace a token by other tokens in its parent token list
     * @param id
     * @param tokens
     */
    replaceToken(id: number, ...tokens: number[]): void;
    /**
     * get a token that can be attached to a new parent: the token itself when it is detached, a deep clone otherwise.
     * a token can only belong to one token list
     * @param token
     */
    take(token: number): number;
    /**
     * copy the data columns of a token (type, values, unit, color type, location)
     * @param target
     * @param source
     */
    copyToken(target: number, source: number): void;
    /**
     * reset a token to a new type. the values, the token list and the fields are dropped
     * @param id
     * @param typ
     * @param val
     * @param unit
     */
    resetToken(id: number, typ: EnumToken, val?: string | number | null, unit?: string | null): void;
    /**
     * Import an object: an {@link AstArenaNode} or a plain object ({@link PlainAstNode}, {@link PlainToken}).
     *
     * - importing a view of this arena is a noop: its node id is returned, the node is not copied,
     * - a view of another arena is copied with its descendants (see {@link import}),
     * - a plain object is allocated in the arena. `chi`, `val`, `l`, `r`, ... are created recursively, they can be
     *   node ids, views or plain objects.
     *
     * @param node
     * @returns the node id
     */
    fromObject(node: AstArenaNode | PlainAstNode | PlainToken): number;
    /**
     * Object view of a node or a token: an {@link AstArenaNode}. The view does not copy the node: its properties read
     * and write the arena. Importing the view in this arena ({@link fromObject}, visitor results, setters of the
     * views) is a noop
     *
     * ```ts
     * function visitor(arena: AstArena, id: number) {
     *
     *     const node = arena.toObject(id);
     *
     *     console.log(node.typ, node.nam, node.val);
     * }
     * ```
     *
     * @param id node or token id
     */
    toObject(id: number): AstArenaNode;
    /**
     * export a node or a token as a plain object (deep copy). `JSON.stringify()` of an {@link AstArenaNode} returns
     * the plain object
     * @param id
     */
    toPlainObject(id: number): PlainAstNode | PlainToken;
    /**
     * export a token as a plain object (deep copy)
     * @param id
     */
    tokenToObject(id: number): PlainToken;
    /**
     * copy the data of a node (type, strings, values, flags, location, errors): its tokens, its children and the
     * minifier caches (`raw`, `optimized`) are not copied
     * @param id
     */
    cloneNode(id: number): number;
    /**
     * copy a node or a token. the tokens of a node are copied, its children are copied with `deep`. the values of a
     * declaration are copied with `deep`
     * @param id
     * @param deep copy the children and the values of the declarations
     * @param cloneMap records the copies: id of the copy by original id
     */
    clone(id: number, deep?: boolean, cloneMap?: Map<number, number> | null): number;
    /**
     * copy a node or a token of another arena into this arena
     * @param source
     * @param id
     * @param deep copy the children. defaults to true
     */
    import(source: AstArena, id: number, deep?: boolean): number;
    /**
     * index of a child in its parent's children (or tokens) list
     * @param id
     */
    indexOf(id: number): number;
    /**
     * insert nodes before a child
     * @param reference
     * @param nodes
     */
    insertBefore(reference: number, ...nodes: number[]): void;
    /**
     * insert nodes after a child
     * @param reference
     * @param nodes
     */
    insertAfter(reference: number, ...nodes: number[]): void;
    /**
     * prepend children
     * @param id
     * @param nodes
     */
    prependChildren(id: number, ...nodes: number[]): void;
    /**
     * replace a child with other nodes. the node itself may be part of the replacement
     * @param id
     * @param nodes
     */
    replaceChild(id: number, ...nodes: number[]): void;
    /**
     * true if the node has a block (at-rules) or a children list
     * @param id
     */
    hasChildren(id: number): boolean;
    /**
     * rule selector
     * @param id
     */
    getSelector(id: number): string;
    /**
     * set the rule selector
     * @param id
     * @param sel
     */
    setSelector(id: number, sel: string): void;
    /**
     * set the at-rule / declaration name
     * @param id
     * @param nam
     */
    setNameString(id: number, nam: string): void;
    /**
     * set the at-rule prelude / comment string value
     * @param id
     * @param val
     */
    setValueString(id: number, val: string): void;
    /**
     * Expand the css nesting rules of a stylesheet, a rule or an at-rule. The tree is expanded in place: the nested rules
     * are moved into the parent of their rule and their selectors are resolved
     *
     * ```ts
     * const result = await parse(`.foo { color: red; .bar & { color: blue } }`);
     *
     * result.arena.expand(result.ast);
     * console.log(render(result.arena, result.ast).code);
     * ```
     *
     * @param ast node id
     * @returns the node id
     */
    expand(ast: AstStyleSheet | AstAtRule | AstRule): AstNode;
    /**
     * replace the nesting selector '&' of a selector
     * @internal
     * @param input
     * @param replace
     */
    replaceCompound(input: string, replace: string): string;
    /**
     * structured-cloneable properties of the arena, the sources included. the minification caches are not exported
     */
    protected exportProperties(): ArenaProperties;
    /**
     * initialize the arena from exported properties and column buffers, the sources included
     * @param properties
     * @param transferables
     */
    protected importProperties(properties: ArenaProperties, transferables: ArenaTransferables): void;
    /**
     * create an ast node from a plain object
     * @param node
     */
    protected nodeFromObject(node: PlainAstNode): number;
    /**
     * create a token from a plain object
     * @param token
     */
    protected tokenFromObject(token: PlainToken): number;
    /**
     * expand a rule: the nested rules and at-rules are moved out of the rule, into `parent` before `before`.
     * the rule is detached when it has no children left
     * @param node
     * @param parent
     * @param before the expanded nodes are inserted before this child of parent. they are appended when 0
     */
    protected expandRule(node: AstRule, parent: AstNode, before: AstNode): void;
    /**
     * Replace the nesting selectors (`&`) of a compound selector with a selector
     *
     * @param selector
     * @param replace
     * @protected
     */
    protected replaceCompoundLiteral(selector: string, replace: string): string;
}

/**
 * token or node location
 */
export declare interface SourceLocation {
    /**
     * start position
     */
    sta: number;
    /**
     * end position
     */
    end: number;
    /**
     * source file
     */
    srcId: number;
}

/**
 * a source of an arena, see {@link AstArena.getSources}: the css of a parse, an input, an imported file or a text
 * appended with `arena.appendText()`
 */
export declare interface ArenaSource {
    /**
     * the source id: the `srcId` of the locations, see {@link AstArena.getSource}
     */
    readonly id: number;
    /**
     * the path or the url of the file, null when the css is not read from a file
     */
    readonly src: string | null;
    /**
     * the css of the source, decoded on first read and cached. null when the arena does not hold the text of the source
     * (an arena imported without its sources)
     */
    readonly content: string | null;
}

/**
 * Common plain token interface. Plain tokens are the object representation of the arena tokens
 * returned by `arena.toPlainObject()`. `arena.toObject()` returns an {@link AstArenaNode} view with the same properties
 */
export declare interface BaseToken {
    /**
     * token type
     */
    typ: EnumToken;
    /**
     * source location
     */
    loc?: SourceLocation | null;
}

/**
 * plain object representation of an ast node (`arena.toPlainObject()` / `arena.fromObject()`). `arena.toObject()`
 * returns an {@link AstArenaNode} view with the same properties. The library only deals with node ids internally
 */
export declare interface PlainAstNode {
    /**
     * node type
     */
    typ: EnumToken;
    /**
     * rule selector
     */
    sel?: string;
    /**
     * at-rule / declaration name
     */
    nam?: string;
    /**
     * at-rule prelude, comment or declaration value tokens
     */
    val?: string | Array<PlainToken | Token>;
    /**
     * children
     */
    chi?: Array<PlainAstNode | AstNode>;
    /**
     * prelude / selector tokens
     */
    tokens?: Array<PlainToken | Token> | null;
    /**
     * source location
     */
    loc?: SourceLocation | null;
    /**
     * validation state
     */
    state?: EnumAstNodeStatus | null;
    /**
     * validation errors
     */
    errors?: ErrorDescription[] | null;
}

/**
 * Ast nodes are integer ids of records stored in an {@link AstArena}.
 *
 * - `arena.getType(node)` is the node type ({@link EnumToken}),
 * - `arena.getName(node)` is the name of declarations / at-rules and the selector of rules,
 * - `arena.getValue(node)` is the string value of at-rules and comments,
 * - `arena.tokens(node)` (`arena.getFirstToken(node)` ... `arena.getLastToken(node)`) are the declaration value tokens
 *   or the rule selector / at-rule prelude tokens,
 * - `arena.getFlags(node)` holds the validation state ({@link EnumAstNodeStatus}) and the node flags,
 * - `arena.getFirstChild(node)`, `arena.getLastChild(node)`, `arena.getNextSibling(node)`,
 *   `arena.getPreviousSibling(node)` and `arena.getParent(node)` link the tree.
 */
export declare type AstNode = number;

/**
 * comment node id
 */
export declare type AstComment = number;
/**
 * declaration node id
 */
export declare type AstDeclaration = number;
/**
 * rule node id
 */
export declare type AstRule = number;
/**
 * keyframes rule node id
 */
export declare type AstKeyframesRule = number;
/**
 * at rule node id
 */
export declare type AstAtRule = number;
/**
 * keyframes at rule node id
 */
export declare type AstKeyframesAtRule = number;
/**
 * rule list node id
 */
export declare type AstRuleList = number;
/**
 * stylesheet node id
 */
export declare type AstStyleSheet = number;

/**
 * raw selector tokens
 */
export declare type RawSelectorTokens = string[][];

/**
 * optimized selector
 *
 * @private
 */
export declare interface OptimizedSelector {
    /**
     * matched selector
     */
    match: boolean;
    /**
     * optimized selector
     */
    optimized: string[];
    /**
     * selector tokens as string
     */
    selector: string[][];
    /**
     * reducible selector
     */
    reducible: boolean;
}

/**
 * optimized selector token
 *
 * @private
 */
export declare interface OptimizedSelectorToken {
    /**
     * match
     */
    match: boolean;
    /**
     * optimized
     */
    optimized: Token[];
    /**
     * selector
     */
    selector: Token[][];
    /**
     * reducible
     */
    reducible: boolean;
}

/**
 * value token matcher of {@link AstArena.findByValue} and {@link AstArena.findValue}. the node that owns the token is
 * `arena.getValueOwner(token)`
 */
type AstValueMatcher = (arena: AstArena, token: Token) => boolean;

/**
 * node matcher of {@link AstArena.find}, {@link AstArena.findAll} and {@link AstArena.findLast}. the parent of the node
 * is `arena.getParent(node)`
 */
type AstNodeMatcher = (arena: AstArena, node: AstNode) => boolean;

/**
 * Unicode range token: `U+0025-00FF`, `U+4??`
 */
export declare interface UniCodeRangeToken extends BaseToken {
    /**
     * token type: {@link EnumToken.UniCodeRange}
     */
    typ: EnumToken.UniCodeRange;
    /**
     * the range: `U+0025-00FF`, `U+4??`
     */
    val: string;
}

/**
 * Literal token
 */
export declare interface LiteralToken extends BaseToken {
    /**
     * token type: {@link EnumToken.LiteralTokenType}
     */
    typ: EnumToken.LiteralTokenType;
    /**
     * literal value
     */
    val: string;
}

/**
 * Class selector token
 */
export declare interface ClassSelectorToken extends BaseToken {
    /**
     * token type: {@link EnumToken.ClassSelectorTokenType}
     */
    typ: EnumToken.ClassSelectorTokenType;
    /**
     * class name
     */
    val: string;
}

/**
 * Universal selector token
 */
export declare interface UniversalSelectorToken extends BaseToken {
    /**
     * token type: {@link EnumToken.UniversalSelectorTokenType}
     */
    typ: EnumToken.UniversalSelectorTokenType;
}

/**
 * Ident token
 */
export declare interface IdentToken extends BaseToken {
    /**
     * token type: {@link EnumToken.IdenTokenType}
     */
    typ: EnumToken.IdenTokenType;
    /**
     * ident value
     */
    val: string;
}

/**
 * Css type token
 */
export declare interface CssTypeTokenType extends BaseToken {
 /**
     * token type: {@link EnumToken.CssTypeTokenType}
     */
    typ: EnumToken.CssTypeTokenType;
    /**
     * css type value
     */
    val: string;
}

/**
 * Ident list token
 */
export declare interface IdentListToken extends BaseToken {
    /**
     * token type: {@link EnumToken.IdenListTokenType}
     */
    typ: EnumToken.IdenListTokenType;
    /**
     * ident list value
     */
    val: string;
}

/**
 * Image token: a constant that matches `<image>`, `none` (`<image> | none`). it is not a function
 */
export declare interface ImageToken extends BaseToken {
    /**
     * token type: {@link EnumToken.ImageTokenType}
     */
    typ: EnumToken.ImageTokenType;
    /**
     * the constant: `none`
     */
    val: "none";
}

/**
 * Line names token: the identifiers of `[a b]` in the value of a grid property. the brackets are added when the token
 * is rendered
 */
export declare interface LineNamesToken extends BaseToken {
    /**
     * token type: {@link EnumToken.LineNamesTokenType}
     */
    typ: EnumToken.LineNamesTokenType;
    /**
     * the identifiers
     */
    chi: Token[];
}

/**
 * Dashed ident token
 */
export declare interface DashedIdentToken extends BaseToken {
    /**
     * token type: {@link EnumToken.DashedIdenTokenType}
     */
    typ: EnumToken.DashedIdenTokenType;
    /**
     * ident value
     */
    val: string;
}

/**
 * Comma token
 */
export declare interface CommaToken extends BaseToken {
    /**
     * token type: {@link EnumToken.CommaTokenType}
     */
    typ: EnumToken.CommaTokenType;
}

/**
 * Colon token
 */
export declare interface ColonToken extends BaseToken {
    /**
     * token type: {@link EnumToken.ColonTokenType}
     */
    typ: EnumToken.ColonTokenType;
}

/**
 * Double colon token
 */
export declare interface DoubleColonToken extends BaseToken {
    /**
     * token type: {@link EnumToken.DoubleColonTokenType}
     */
    typ: EnumToken.DoubleColonTokenType;
}

/**
 * Semicolon token
 */
export declare interface SemiColonToken extends BaseToken {
    /**
     * token type: {@link EnumToken.SemiColonTokenType}
     */
    typ: EnumToken.SemiColonTokenType;
}

/**
 * Nesting selector token
 */
export declare interface NestingSelectorToken extends BaseToken {
    /**
     * token type: {@link EnumToken.NestingSelectorTokenType}
     */
    typ: EnumToken.NestingSelectorTokenType;
}

/**
 * Number token
 */
export declare interface NumberToken extends BaseToken {
    /**
     * token type: {@link EnumToken.NumberTokenType}
     */
    typ: EnumToken.NumberTokenType;
    /**
     * number sign
     */
    sign?: "-" | "+";
    /**
     * number value
     */
    val: number | FractionToken;
}

/**
 * `NaN` constant of a math function: `calc(NaN * 1px)`
 */
export declare interface NaNToken extends BaseToken {
    /**
     * token type: {@link EnumToken.NaNTokenType}
     */
    typ: EnumToken.NaNTokenType;
}

/**
 * `infinity` constant of a math function: `calc(infinity * 1px)`
 */
export declare interface InfinityToken extends BaseToken {
    /**
     * token type: {@link EnumToken.InfinityTokenType}
     */
    typ: EnumToken.InfinityTokenType;
}

/**
 * `-infinity` constant of a math function: `calc(-infinity * 1px)`
 */
export declare interface NegativeInfinityToken extends BaseToken {
    /**
     * token type: {@link EnumToken.NegativeInfinityTokenType}
     */
    typ: EnumToken.NegativeInfinityTokenType;
}

/**
 * At rule token
 */
export declare interface AtRuleToken extends BaseToken {
    /**
     * token type: {@link EnumToken.AtRuleTokenType}
     */
    typ: EnumToken.AtRuleTokenType;
    /**
     * at rule name
     */
    nam: string;
    /**
     * at rule value
     */
    val?: string;
}

/**
 * Percentage token
 */
export declare interface PercentageToken extends BaseToken {
    /**
     * token type: {@link EnumToken.PercentageTokenType}
     */
    typ: EnumToken.PercentageTokenType;
    /**
     * percentage value
     */
    val: number | FractionToken;
}

/**
 * Flex token
 */
export declare interface FlexToken extends BaseToken {
    /**
     * token type: {@link EnumToken.FlexTokenType}
     */
    typ: EnumToken.FlexTokenType;
    /**
     * flex value
     */
    val: number | FractionToken;
}

/**
 * Function token
 */
export declare interface FunctionToken extends BaseToken {
    /**
     * function type
     */
    typ:
        | EnumToken.FunctionTokenType
        | EnumToken.UrlFunctionTokenType
        | EnumToken.GridTemplateFuncTokenType
        | EnumToken.ImageFunctionTokenType
        | EnumToken.TimelineFunctionTokenType
        | EnumToken.TimingFunctionTokenType
        | EnumToken.ColorTokenType
        | EnumToken.MathFunctionTokenType
        | EnumToken.PseudoClassFuncTokenType
        | EnumToken.TransformFunctionTokenType
        | EnumToken.GeneralEnclosedFunctionTokenType
        | EnumToken.WildCardFunctionTokenType
        | EnumToken.AttrFunctionTokenType;
    /**
     * function name
     */
    val: string;
    /**
     * function children
     */
    chi: PlainToken[];
}

/**
 * Grid template function token
 */
export declare interface GridTemplateFuncToken extends BaseToken {
    /**
     * token type: {@link EnumToken.GridTemplateFuncTokenType}
     */
    typ: EnumToken.GridTemplateFuncTokenType;
    /**
     * function name
     */
    val: string;
    /**
     * function children
     */
    chi: PlainToken[];
}

/**
 * Function URL token
 */
export declare interface FunctionURLToken extends BaseToken {
    /**
     * token type: {@link EnumToken.UrlFunctionTokenType}
     */
    typ: EnumToken.UrlFunctionTokenType;
    /**
     * function name
     */
    val: "url";
    /**
     * function children
     */
    chi: Array<UrlToken | StringToken | CommentToken>;
}

/**
 * Function image token
 */
export declare interface FunctionImageToken extends BaseToken {
    /**
     * token type: {@link EnumToken.ImageFunctionTokenType}
     */
    typ: EnumToken.ImageFunctionTokenType;
    /**
     * function name
     */
    val:
        | "linear-gradient"
        | "radial-gradient"
        | "repeating-linear-gradient"
        | "repeating-radial-gradient"
        | "conic-gradient"
        | "image"
        | "image-set"
        | "element"
        | "cross-fade";
    /**
     * function children
     */
    chi: Array<UrlToken | CommentToken>;
}

/**
 * Timing function token
 */
export declare interface TimingFunctionToken extends BaseToken {
    /**
     * token type: {@link EnumToken.TimingFunctionTokenType}
     */
    typ: EnumToken.TimingFunctionTokenType;
    /**
     * timing function value
     */
    val: string;
    /**
     * timing function children
     */
    chi: PlainToken[];
}

/**
 * Timeline function token
 */
export declare interface TimelineFunctionToken extends BaseToken {
    /**
     * token type: {@link EnumToken.TimelineFunctionTokenType}
     */
    typ: EnumToken.TimelineFunctionTokenType;
    /**
     * timeline function value
     */
    val: string;
    /**
     * timeline function children
     */
    chi: PlainToken[];
}

/**
 * String token
 */
export declare interface StringToken extends BaseToken {
    /**
     * token type: {@link EnumToken.StringTokenType}
     */
    typ: EnumToken.StringTokenType;
    /**
     * string value
     */
    val: string;
}

/**
 * Bad string token
 */
export declare interface BadStringToken extends BaseToken {
    /**
     * token type: {@link EnumToken.BadStringTokenType}
     */
    typ: EnumToken.BadStringTokenType;
    /**
     * bad string value
     */
    val: string;
}

/**
 * Unclosed string token
 */
export declare interface UnclosedStringToken extends BaseToken {
    /**
     * token type: {@link EnumToken.UnclosedStringTokenType}
     */
    typ: EnumToken.UnclosedStringTokenType;
    /**
     * unclosed string value
     */
    val: string;
}

/**
 * Dimension token
 */
export declare interface DimensionToken extends BaseToken {
    /**
     * token type: {@link EnumToken.DimensionTokenType}
     */
    typ: EnumToken.DimensionTokenType;
    /**
     * dimension value
     */
    val: number | FractionToken;
    /**
     * dimension unit
     */
    unit: string;
}

/**
 * Length token
 */
export declare interface LengthToken extends BaseToken {
    /**
     * token type: {@link EnumToken.LengthTokenType}
     */
    typ: EnumToken.LengthTokenType;
    /**
     * length value
     */
    val: number | FractionToken;
    /**
     * length unit
     */
    unit: string;
}

/**
 * Angle token
 */
export declare interface AngleToken extends BaseToken {
    /**
     * token type: {@link EnumToken.AngleTokenType}
     */
    typ: EnumToken.AngleTokenType;
    /**
     * angle value
     */
    val: number | FractionToken;
    /**
     * angle unit
     */
    unit: string;
}

/**
 * Time token
 */
export declare interface TimeToken extends BaseToken {
    /**
     * token type: {@link EnumToken.TimeTokenType}
     */
    typ: EnumToken.TimeTokenType;
    /**
     * time value
     */
    val: number | FractionToken;
    /**
     * time unit
     */
    unit: "ms" | "s";
}

/**
 * Frequency token
 */
export declare interface FrequencyToken extends BaseToken {
    /**
     * token type: {@link EnumToken.FrequencyTokenType}
     */
    typ: EnumToken.FrequencyTokenType;
    /**
     * frequency value
     */
    val: number | FractionToken;
    /**
     * frequency unit
     */
    unit: "Hz" | "Khz";
}

/**
 * Resolution token
 */
export declare interface ResolutionToken extends BaseToken {
    /**
     * token type: {@link EnumToken.ResolutionTokenType}
     */
    typ: EnumToken.ResolutionTokenType;
    /**
     * resolution value
     */
    val: number | FractionToken;
    /**
     * resolution unit
     */
    unit: "dpi" | "dpcm" | "dppx" | "x";
}

/**
 * Hash token
 */
export declare interface HashToken extends BaseToken {
    /**
     * token type: {@link EnumToken.HashTokenType}
     */
    typ: EnumToken.HashTokenType;
    /**
     * hash value
     */
    val: string;
}

/**
 * Block start token
 */
export declare interface BlockStartToken extends BaseToken {
    /**
     * token type: {@link EnumToken.BlockStartTokenType}
     */
    typ: EnumToken.BlockStartTokenType;
}

/**
 * Block end token
 */
export declare interface BlockEndToken extends BaseToken {
    /**
     * token type: {@link EnumToken.BlockEndTokenType}
     */
    typ: EnumToken.BlockEndTokenType;
}

/**
 * Attribute start token
 */
export declare interface AttrStartToken extends BaseToken {
    /**
     * token type: {@link EnumToken.AttrStartTokenType}
     */
    typ: EnumToken.AttrStartTokenType;
    /**
     * attribute start children
     */
    chi?: PlainToken[];
}

/**
 * Attribute end token
 */
export declare interface AttrEndToken extends BaseToken {
    /**
     * token type: {@link EnumToken.AttrEndTokenType}
     */
    typ: EnumToken.AttrEndTokenType;
}

/**
 * Parenthesis start token
 */
export declare interface ParensStartToken extends BaseToken {
    /**
     * token type: {@link EnumToken.StartParensTokenType}
     */
    typ: EnumToken.StartParensTokenType;
}

/**
 * Parenthesis end token
 */
export declare interface ParensEndToken extends BaseToken {
    /**
     * token type: {@link EnumToken.EndParensTokenType}
     */
    typ: EnumToken.EndParensTokenType;
}

/**
 * Parenthesis token
 */
export declare interface ParensToken extends BaseToken {
    /**
     * token type: {@link EnumToken.ParensTokenType}
     */
    typ: EnumToken.ParensTokenType;
    /**
     * parenthesis children
     */
    chi: PlainToken[];
}

/**
 * Whitespace token
 */
export declare interface WhitespaceToken extends BaseToken {
    /**
     * token type: {@link EnumToken.WhitespaceTokenType}
     */
    typ: EnumToken.WhitespaceTokenType;
    /**
     * whitespace value
     */
    val?: string;
}

/**
 * Comment token
 */
export declare interface CommentToken extends BaseToken {
    /**
     * token type: {@link EnumToken.CommentTokenType}
     */
    typ: EnumToken.CommentTokenType;
    /**
     * comment value
     */
    val: string;
}

/**
 * Bad comment token
 */
export declare interface BadCommentToken extends BaseToken {
    /**
     * token type: {@link EnumToken.BadCommentTokenType}
     */
    typ: EnumToken.BadCommentTokenType;
    /**
     * bad comment value
     */
    val: string;
}

/**
 * CDO comment token
 */
export declare interface CDOCommentToken extends BaseToken {
    /**
     * token type: {@link EnumToken.CDOCOMMTokenType}
     */
    typ: EnumToken.CDOCOMMTokenType;
    /**
     * CDO comment value
     */
    val: string;
}

/**
 * Bad CDO comment token
 */
export declare interface BadCDOCommentToken extends BaseToken {
    /**
     * token type: {@link EnumToken.BadCdoTokenType}
     */
    typ: EnumToken.BadCdoTokenType;
    /**
     * bad CDO comment value
     */
    val: string;
}

/**
 * Include match token
 */
export declare interface IncludeMatchToken extends BaseToken {
    /**
     * token type: {@link EnumToken.IncludeMatchTokenType}
     */
    typ: EnumToken.IncludeMatchTokenType;
    // val: '~=';
}

/**
 * Dash match token
 */
export declare interface DashMatchToken extends BaseToken {
    /**
     * token type: {@link EnumToken.DashMatchTokenType}
     */
    typ: EnumToken.DashMatchTokenType;
    // val: '|=';
}

/**
 * Equal match token
 */
export declare interface EqualMatchToken extends BaseToken {
    /**
     * token type: {@link EnumToken.EqualMatchTokenType}
     */
    typ: EnumToken.EqualMatchTokenType;
    // val: '|=';
}

/**
 * Start match token
 */
export declare interface StartMatchToken extends BaseToken {
    /**
     * token type: {@link EnumToken.StartMatchTokenType}
     */
    typ: EnumToken.StartMatchTokenType;
    // val: '^=';
}

/**
 * End match token
 */
export declare interface EndMatchToken extends BaseToken {
    /**
     * token type: {@link EnumToken.EndMatchTokenType}
     */
    typ: EnumToken.EndMatchTokenType;
    // val: '|=';
}

/**
 * Contain match token
 */
export declare interface ContainMatchToken extends BaseToken {
    /**
     * token type: {@link EnumToken.ContainMatchTokenType}
     */
    typ: EnumToken.ContainMatchTokenType;
    // val: '|=';
}

/**
 * Less than token
 */
export declare interface LessThanToken extends BaseToken {
    /**
     * token type: {@link EnumToken.LtTokenType}
     */
    typ: EnumToken.LtTokenType;
}

/**
 * Less than or equal token
 */
export declare interface LessThanOrEqualToken extends BaseToken {
    /**
     * token type: {@link EnumToken.LteTokenType}
     */
    typ: EnumToken.LteTokenType;
}

/**
 * Greater than token
 */
export declare interface GreaterThanToken extends BaseToken {
    /**
     * token type: {@link EnumToken.GtTokenType}
     */
    typ: EnumToken.GtTokenType;
}

/**
 * Greater than or equal token
 */
export declare interface GreaterThanOrEqualToken extends BaseToken {
    /**
     * token type: {@link EnumToken.GteTokenType}
     */
    typ: EnumToken.GteTokenType;
}

/**
 * Column combinator token
 */
export declare interface ColumnCombinatorToken extends BaseToken {
    /**
     * token type: {@link EnumToken.ColumnCombinatorTokenType}
     */
    typ: EnumToken.ColumnCombinatorTokenType;
}

/**
 * Pseudo class token
 */
export declare interface PseudoClassToken extends BaseToken {
    /**
     * token type: {@link EnumToken.PseudoClassTokenType}
     */
    typ: EnumToken.PseudoClassTokenType;
    /**
     * Pseudo class
     */
    val: string;
}

/**
 * Pseudo element token
 */
export declare interface PseudoElementToken extends BaseToken {
    /**
     * token type: {@link EnumToken.PseudoElementTokenType}
     */
    typ: EnumToken.PseudoElementTokenType;
    /**
     * Pseudo element
     */
    val: string;
}

/**
 * Pseudo page token
 */
export declare interface PseudoPageToken extends BaseToken {
    /**
     * token type: {@link EnumToken.PseudoPageTokenType}
     */
    typ: EnumToken.PseudoPageTokenType;
    /**
     * Pseudo page
     */
    val: string;
}

/**
 * Pseudo class function token
 */
export declare interface PseudoClassFunctionToken extends BaseToken {
    /**
     * token type: {@link EnumToken.PseudoClassFuncTokenType}
     */
    typ: EnumToken.PseudoClassFuncTokenType;
    /**
     * Pseudo class function
     */
    val: string;
    /**
     * Pseudo class function
     */
    chi: PlainToken[];
}

/**
 * Delim token
 */
export declare interface DelimToken extends BaseToken {
    /**
     * token type: {@link EnumToken.DelimTokenType}
     */
    typ: EnumToken.DelimTokenType;
}

/**
 * Bad URL token
 */
export declare interface BadUrlToken extends BaseToken {
    /**
     * token type: {@link EnumToken.BadUrlTokenType}
     */
    typ: EnumToken.BadUrlTokenType;
    /**
     * Bad URL
     */
    val: string;
}

/**
 * URL token
 */
export declare interface UrlToken extends BaseToken {
    /**
     * token type: {@link EnumToken.UrlTokenTokenType}
     */
    typ: EnumToken.UrlTokenTokenType;
    /**
     * URL token
     */
    val: string;
}

/**
 * EOF token
 */
export declare interface EOFToken extends BaseToken {
    /**
     * token type: {@link EnumToken.EOFTokenType}
     */
    typ: EnumToken.EOFTokenType;
}

/**
 * Important token
 */
export declare interface ImportantToken extends BaseToken {
    /**
     * token type: {@link EnumToken.ImportantTokenType}
     */
    typ: EnumToken.ImportantTokenType;
}

/**
 * Color token
 */
export declare interface ColorToken extends BaseToken {
    /**
     * token type: {@link EnumToken.ColorTokenType}
     */
    typ: EnumToken.ColorTokenType;
    /**
     * Color value or color function name
     */
    val: string;
    /**
     * Color kind
     */
    kin: ColorType;
    /**
     * Color components
     */
    chi?: PlainToken[];
    /**
     * Whether the color is relative, color-mix or color
     * */
    cal?: "rel" | "mix" | "col";
}

/**
 * Attribute token
 */
export declare interface AttrToken extends BaseToken {
    /**
     * token type: {@link EnumToken.AttrTokenType}
     */
    typ: EnumToken.AttrTokenType;
    /**
     * Children
     */
    chi: PlainToken[];
}

/**
 * Child combinator token
 */
export declare interface ChildCombinatorToken extends BaseToken {
    /**
     * token type: {@link EnumToken.ChildCombinatorTokenType}
     */
    typ: EnumToken.ChildCombinatorTokenType;
}

/**
 * Media feature token
 */
export declare interface MediaFeatureToken extends BaseToken {
    /**
     * token type: {@link EnumToken.MediaFeatureTokenType}
     */
    typ: EnumToken.MediaFeatureTokenType;
    /**
     * Media feature
     */
    val: string;
}

/**
 * Media feature not token
 */
export declare interface NotToken extends BaseToken {
    /**
     * token type: {@link EnumToken.NotTokenType}
     */
    typ: EnumToken.NotTokenType;
    /**
     * Media feature
     */
    val: PlainToken;
}

/**
 * Media feature only token
 */
export declare interface MediaFeatureOnlyToken extends BaseToken {
    /**
     * token type: {@link EnumToken.OnlyTokenType}
     */
    typ: EnumToken.OnlyTokenType;
    /**
     * Media feature
     */
    val: PlainToken;
}

/**
 * Media feature and token
 */
export declare interface AndToken extends BaseToken {
    /**
     * token type: {@link EnumToken.AndTokenType}
     */
    typ: EnumToken.AndTokenType;
}

/**
 * Media feature or token
 */
export declare interface OrToken extends BaseToken {
    /**
     * token type: {@link EnumToken.OrTokenType}
     */
    typ: EnumToken.OrTokenType;
}

/**
 * Media query condition token
 */
export declare interface MediaQueryUnaryFeatureToken extends BaseToken {
    /**
     * token type: {@link EnumToken.MediaQueryUnaryFeatureTokenType}
     */
    typ: EnumToken.MediaQueryUnaryFeatureTokenType;
    /**
     * Media feature
     */
    l: PlainToken;
    /**
     * Media feature
     */
    r: PlainToken[];
}

/**
 * `@supports` unary condition: `not (display: grid)`
 */
export declare interface SupportsQueryUnaryConditionToken extends BaseToken {
    /**
     * token type: {@link EnumToken.SupportsQueryUnaryConditionTokenType}
     */
    typ: EnumToken.SupportsQueryUnaryConditionTokenType;
    /**
     * the operator: `not`
     */
    l: PlainToken;
    /**
     * the negated condition
     */
    r: PlainToken[];
}

/**
 * `@supports` condition: `(display: grid) and (gap: 1rem)`
 */
export declare interface SupportsQueryConditionToken extends BaseToken {
    /**
     * token type: {@link EnumToken.SupportsQueryConditionTokenType}
     */
    typ: EnumToken.SupportsQueryConditionTokenType;
    /**
     * logical operator
     */
    op: AndToken | OrToken;
    /**
     * left operand
     */
    l: PlainToken[];
    /**
     * right operand
     */
    r: PlainToken[];
}

/**
 * `@when` / `@else` condition: `media(width >= 400px) and supports(display: grid)`
 */
export declare interface WhenElseQueryConditionToken extends BaseToken {
    /**
     * token type: {@link EnumToken.WhenElseQueryConditionTokenType}
     */
    typ: EnumToken.WhenElseQueryConditionTokenType;
    /**
     * logical operator
     */
    op: AndToken | OrToken;
    /**
     * left operand
     */
    l: PlainToken[];
    /**
     * right operand
     */
    r: PlainToken[];
}

/**
 * `@when` / `@else` unary condition: `not media(width >= 400px)`
 */
export declare interface WhenElseUnaryConditionToken extends BaseToken {
    /**
     * token type: {@link EnumToken.WhenElseUnaryConditionTokenType}
     */
    typ: EnumToken.WhenElseUnaryConditionTokenType;
    /**
     * the operator: `not`
     */
    l: PlainToken;
    /**
     * the negated condition
     */
    r: PlainToken[];
}

/**
 * media query condition: `(min-width: 400px)`, `(width > 400px)`, `(hover) and (pointer: fine)`
 */
export declare interface MediaQueryConditionToken extends BaseToken {
    /**
     * token type: {@link EnumToken.MediaQueryConditionTokenType}
     */
    typ: EnumToken.MediaQueryConditionTokenType;
    /**
     * Media feature
     */
    l: PlainToken[];
    /**
     * Media feature
     */
    op:
        | ColonToken
        | DelimToken
        | GreaterThanToken
        | LessThanToken
        | GreaterThanOrEqualToken
        | LessThanOrEqualToken
        | AndToken
        | OrToken;
    /**
     * Media feature
     */
    r: PlainToken[];
}

/**
 * condition of an `if()` function branch: `media(width >= 400px): 1rem`
 */
export declare interface IfConditionToken extends BaseToken {
    /**
     * token type: {@link EnumToken.IfConditionTokenType}
     */
    typ: EnumToken.IfConditionTokenType;
    /**
     * condition left handle
     */
    l: PlainToken[];
    /**
     * condition value
     */
    r: PlainToken[];
}

/**
 * `if()` function branch with an `else` fallback: `media(width >= 400px): 1rem; else: 2rem`
 */
export declare interface IfElseConditionToken extends BaseToken {
    /**
     * token type: {@link EnumToken.IfElseConditionTokenType}
     */
    typ: EnumToken.IfElseConditionTokenType;
    /**
     * condition left handle
     */
    l: IfConditionToken;
    /**
     * condition value
     */
    r: IfConditionToken;
}

/**
 * range of a `@container style()` query: `style(--size > 10px)`
 */
export declare interface ContainerStyleRangeToken extends BaseToken {
    /**
     * token type: {@link EnumToken.ContainerStyleRangeTokenType}
     */
    typ: EnumToken.ContainerStyleRangeTokenType;
    /**
     * condition left handle
     */
    l: PlainToken[];
    /**
     * condition operator
     */
    op: PlainToken[];
    /**
     * condition value
     */
    r: PlainToken[];
}

/**
 * media range query: `(20px <= width < 30px)`
 */
export declare interface MediaRangeQueryToken extends BaseToken {
    /**
     * token type: {@link EnumToken.MediaRangeQueryTokenType}
     */
    typ: EnumToken.MediaRangeQueryTokenType;
    /**
     * left hanle
     * */
    l: PlainToken[];
    /**
     * media feature name
     */
    val: PlainToken[];
    /**
     * first comparator
     */
    op1: LessThanToken | GreaterThanToken | LessThanOrEqualToken | GreaterThanOrEqualToken;
    /**
     * second comparator
     */
    op2: LessThanToken | GreaterThanToken | LessThanOrEqualToken | GreaterThanOrEqualToken;
    /**
     * right handle
     */
    r: PlainToken[];
}

/**
 * Descendant combinator token
 */
export declare interface DescendantCombinatorToken extends BaseToken {
    /**
     * token type: {@link EnumToken.DescendantCombinatorTokenType}
     */
    typ: EnumToken.DescendantCombinatorTokenType;
}

/**
 * Next sibling combinator token
 */
export declare interface NextSiblingCombinatorToken extends BaseToken {
    /**
     * token type: {@link EnumToken.NextSiblingCombinatorTokenType}
     */
    typ: EnumToken.NextSiblingCombinatorTokenType;
}

/**
 * Subsequent sibling combinator token
 */
export declare interface SubsequentCombinatorToken extends BaseToken {
    /**
     * token type: {@link EnumToken.SubsequentSiblingCombinatorTokenType}
     */
    typ: EnumToken.SubsequentSiblingCombinatorTokenType;
}

/**
 * Add token
 */
export declare interface AddToken extends BaseToken {
    /**
     * token type: {@link EnumToken.Add}
     */
    typ: EnumToken.Add;
}

/**
 * Sub token
 */
export declare interface SubToken extends BaseToken {
    /**
     * token type: {@link EnumToken.Sub}
     */
    typ: EnumToken.Sub;
}

/**
 * Div token
 */
export declare interface DivToken extends BaseToken {
    /**
     * token type: {@link EnumToken.Div}
     */
    typ: EnumToken.Div;
}

/**
 * Mul token
 */
export declare interface MulToken extends BaseToken {
    /**
     * token type: {@link EnumToken.Mul}
     */
    typ: EnumToken.Mul;
}

/**
 * Wrapped values token like {Arial, Helvetica, sans-serif}
 */
export declare interface WrappedValuesToken extends BaseToken {
    /**
     * token type: {@link EnumToken.WrappedValuesTokenType}
     */
    typ: EnumToken.WrappedValuesTokenType;
    /**
     * Children
     */
    chi: PlainToken[];
}

/**
 * Unary expression token
 */
export declare interface UnaryExpression extends BaseToken {
    /**
     * token type: {@link EnumToken.UnaryExpressionTokenType}
     */
    typ: EnumToken.UnaryExpressionTokenType;
    /**
     * Sign
     */
    sign: EnumToken.Add | EnumToken.Sub;
    /**
     * Value
     */
    val: UnaryExpressionNode;
}

/**
 * Fraction token
 */
export declare interface FractionToken extends BaseToken {
    /**
     * token type: {@link EnumToken.FractionTokenType}
     */
    typ: EnumToken.FractionTokenType;
    /**
     * Left handle
     */
    l: NumberToken;
    /**
     * Right handle
     */
    r: NumberToken;
}

/**
 * Binary expression token
 */
export declare interface BinaryExpressionToken extends BaseToken {
    /**
     * token type: {@link EnumToken.BinaryExpressionTokenType}
     */
    typ: EnumToken.BinaryExpressionTokenType;
    /**
     * Operator
     */
    op: EnumToken.Add | EnumToken.Sub | EnumToken.Div | EnumToken.Mul;
    /**
     * Left handle
     */
    l: BinaryExpressionNode | PlainToken;
    /**
     * Right handle
     */
    r: BinaryExpressionNode | PlainToken;
}

/**
 * Match expression token
 */
export declare interface MatchExpressionToken extends BaseToken {
    /**
     * token type: {@link EnumToken.MatchExpressionTokenType}
     */
    typ: EnumToken.MatchExpressionTokenType;
    /**
     * Operator
     */
    op: EqualMatchToken | DashMatchToken | StartMatchToken | ContainMatchToken | EndMatchToken | IncludeMatchToken;
    /**
     * Left handle
     */
    l: PlainToken;
    /**
     * Right handle
     */
    r: PlainToken;
    /**
     * Flags
     */
    attr?: "i" | "s";
}

/**
 * Name space attribute token
 */
export declare interface NameSpaceAttributeToken extends BaseToken {
    /**
     * token type: {@link EnumToken.NameSpaceAttributeTokenType}
     */
    typ: EnumToken.NameSpaceAttributeTokenType;
    /**
     * Left handle
     */
    l?: PlainToken;
    /**
     * Right handle
     */
    r: PlainToken;
}

/**
 * List token
 */
export declare interface ListToken extends BaseToken {
    /**
     * token type: {@link EnumToken.ListToken}
     */
    typ: EnumToken.ListToken;
    /**
     * Children
     */
    chi: PlainToken[];
}

/**
 * Composes selector token
 */
export declare interface ComposesSelectorToken extends BaseToken {
    /**
     * token type: {@link EnumToken.ComposesSelectorNodeType}
     */
    typ: EnumToken.ComposesSelectorNodeType;

    /**
     * Left handle
     */
    l: PlainToken[];
    /**
     * Right handle
     */
    r: PlainToken | null;
}

/**
 * Css variable token
 */
export declare interface CssVariableToken extends BaseToken {
    /**
     * token type: {@link EnumToken.CssVariableTokenType}
     */
    typ: EnumToken.CssVariableTokenType;
    /**
     * Name
     */
    nam: string;
    /**
     * Value tokens allocated in the arena of the parse result
     */
    val: Token[];
}

/**
 * Css variable import token
 */
export declare interface CssVariableImportTokenType extends BaseToken {
    /**
     * token type: {@link EnumToken.CssVariableImportTokenType}
     */
    typ: EnumToken.CssVariableImportTokenType;
    /**
     * Name
     */
    nam: string;
    /**
     * Value
     */
    val: PlainToken[];
}

/**
 * Css variable map token
 */
export declare interface CssVariableMapTokenType extends BaseToken {
    /**
     * token type: {@link EnumToken.CssVariableDeclarationMapTokenType}
     */
    typ: EnumToken.CssVariableDeclarationMapTokenType;
    /**
     * CSS Variables
     */
    vars: PlainToken[];
    /**
     * From clause
     */
    from: PlainToken[];
}

/**
 * Function definition token
 */
export declare interface FunctionDefToken extends BaseToken {
    /**
     * token type: one of the function definition token types
     */
    typ:
        | EnumToken.FunctionTokenDefType
        | EnumToken.UrlFunctionTokenDefType
        | EnumToken.GridTemplateFuncTokenDefType
        | EnumToken.ImageFunctionTokenDefType
        | EnumToken.TimelineFunctionTokenDefType
        | EnumToken.TimingFunctionTokenDefType
        | EnumToken.ColorFunctionTokenDefType
        | EnumToken.MathFunctionTokenDefType
        | EnumToken.PseudoClassFunctionTokenDefType
        | EnumToken.TransformFunctionTokenDefType;
    /**
     * Name
     */
    nam: string;
    /**
     * Value
     */
    val: string;
}

/**
 * Raw node token
 */
export declare interface RawNodeToken extends BaseToken {
    /**
     * token type: {@link EnumToken.RawNodeTokenType}
     */
    typ: EnumToken.RawNodeTokenType;
    /**
     * Value
     */
    val: PlainToken[];
}

/**
 * Unary expression node
 */
export declare type UnaryExpressionNode =
    | BinaryExpressionNode
    | NumberToken
    | DimensionToken
    | TimeToken
    | LengthToken
    | AngleToken
    | FrequencyToken;

/**
 * Binary expression node
 */
export declare type BinaryExpressionNode =
    | NumberToken
    | DimensionToken
    | PercentageToken
    | FlexToken
    | FractionToken
    | AngleToken
    | LengthToken
    | FrequencyToken
    | BinaryExpressionToken
    | FunctionToken
    | ParensToken;

/**
 * declaration token. a declaration used as a token, ie in an at-rule prelude: `@supports (color: red)`
 */
export declare interface DeclarationToken extends BaseToken {
    /**
     * token type
     */
    typ: EnumToken.DeclarationNodeType;
    /**
     * declaration name
     */
    nam: string;
    /**
     * declaration value
     */
    val: PlainToken[];
}

/**
 * Value tokens are integer ids of records stored in an {@link AstArena}.
 *
 * - `arena.getType(token)` is the token type ({@link EnumToken}),
 * - `arena.getValue(token)` is the string value (`val`),
 * - `arena.getNumericValue(token)` is the numeric value (`val`) of numbers, dimensions and percentages,
 * - `arena.getUnit(token)` is the unit,
 * - `arena.getColorType(token)` is the color kind (`kin`),
 * - `arena.tokens(token)` are the children (`chi`),
 * - `arena.fieldTokens(token, TokenField.L)` ... are the structured fields (`l`, `r`, `op`, ...).
 */
export declare type Token = number;

/**
 * Plain object representation of a token (`arena.toPlainObject()` / `arena.fromObject()`). `arena.toObject()` returns
 * an {@link AstArenaNode} view with the same properties
 */
export declare type PlainToken =
    | LiteralToken
    | UniCodeRangeToken
    | IdentToken
    | IdentListToken
    | LineNamesToken
    | ImageToken
    | DashedIdentToken
    | WrappedValuesToken
    | CommaToken
    | ColonToken
    | DoubleColonToken
    | SemiColonToken
    | ClassSelectorToken
    | UniversalSelectorToken
    | ChildCombinatorToken
    | DescendantCombinatorToken
    | NextSiblingCombinatorToken
    | SubsequentCombinatorToken
    | ColumnCombinatorToken
    | NestingSelectorToken
    | WhenElseUnaryConditionToken
    | WhenElseQueryConditionToken
    | SupportsQueryUnaryConditionToken
    | SupportsQueryConditionToken
    | MediaQueryConditionToken
    | MediaFeatureToken
    | MediaQueryUnaryFeatureToken
    | IfConditionToken
    | IfElseConditionToken
    | NotToken
    | MediaFeatureOnlyToken
    | AndToken
    | OrToken
    | MediaRangeQueryToken
    | ContainerStyleRangeToken
    | DeclarationToken
    | NumberToken
    | AtRuleToken
    | PercentageToken
    | FlexToken
    | FunctionURLToken
    | FunctionImageToken
    | TimingFunctionToken
    | TimelineFunctionToken
    | FunctionToken
    | GridTemplateFuncToken
    | DimensionToken
    | LengthToken
    | AngleToken
    | StringToken
    | TimeToken
    | FrequencyToken
    | ResolutionToken
    | UnclosedStringToken
    | HashToken
    | BadStringToken
    | BlockStartToken
    | BlockEndToken
    | AttrStartToken
    | AttrEndToken
    | ParensStartToken
    | ParensEndToken
    | ParensToken
    | CDOCommentToken
    | BadCDOCommentToken
    | CommentToken
    | BadCommentToken
    | WhitespaceToken
    | IncludeMatchToken
    | StartMatchToken
    | EndMatchToken
    | ContainMatchToken
    | MatchExpressionToken
    | NameSpaceAttributeToken
    | ComposesSelectorToken
    | CssVariableToken
    | DashMatchToken
    | EqualMatchToken
    | LessThanToken
    | LessThanOrEqualToken
    | GreaterThanToken
    | GreaterThanOrEqualToken
    | ListToken
    | PseudoClassToken
    | PseudoPageToken
    | PseudoElementToken
    | PseudoClassFunctionToken
    | DelimToken
    | BinaryExpressionToken
    | UnaryExpression
    | FractionToken
    | AddToken
    | SubToken
    | DivToken
    | MulToken
    | BadUrlToken
    | UrlToken
    | ImportantToken
    | ColorToken
    | AttrToken
    | FunctionDefToken
    | RawNodeToken
    | NaNToken
    | InfinityToken
    | NegativeInfinityToken
    | CssTypeTokenType
    | EOFToken;

/**
 * Generic visitor result: a node id, an object or an array of node ids and objects. the object views of the arena
 * (`arena.toObject()`) are not copied, the other objects are imported into the arena with `arena.fromObject()`.
 * null (or nothing) keeps the node
 */
export declare type GenericVisitorSyncResult<T> =
    | T
    | T[]
    | AstArenaNode
    | PlainAstNode
    | PlainToken
    | Array<T | AstArenaNode | PlainAstNode | PlainToken>
    | null
    | void;
/**
 * Generic visitor result
 */
export declare type GenericVisitorAsyncResult<T> = Promise<GenericVisitorSyncResult<T>>;
/**
 * Generic visitor result
 */
export declare type GenericVisitorResult<T> = GenericVisitorSyncResult<T> | GenericVisitorAsyncResult<T>;

/**
 * Generic visitor handler. it is called with the arena and the node id. the other properties of the node are read
 * from the arena: `arena.getParent(node)`, `arena.toObject(node)`, ...
 */
export declare type GenericVisitorSyncHandler<T> = (arena: AstArena, node: T) => GenericVisitorSyncResult<T>;

/**
 * Generic visitor handler
 */
export declare type GenericVisitorAstNodeSyncHandlerMap<T> =
    | Record<string, GenericVisitorSyncHandler<T>>
    | GenericVisitorSyncHandler<T>
    | {
          /**
           * when the handler is called: {@link WalkerEvent.Enter} (before the children of the node) or
           * {@link WalkerEvent.Leave} (after them)
           */
          type: WalkerEvent;
          /**
           * the handler
           */
          handler: GenericVisitorSyncHandler<T>;
      }
    | {
          /**
           * when the handlers are called: {@link WalkerEvent.Enter} (before the children of the node) or
           * {@link WalkerEvent.Leave} (after them)
           */
          type: WalkerEvent;
          /**
           * the handlers, by name
           */
          handler: Record<string, GenericVisitorSyncHandler<T>>;
      }
    /**
     * several handlers for the key: `{ Declaration: [handler, { type: WalkerEvent.Enter, handler }] }`
     */
    | GenericVisitorAstNodeSyncHandlerMap<T>[];

/**
 * Generic visitor handler
 */
export declare type ValueVisitorSyncHandler = GenericVisitorSyncHandler<Token>;

/**
 * Declaration visitor handler
 */
export declare type DeclarationVisitorSyncHandler = GenericVisitorSyncHandler<AstDeclaration>;
/**
 * Rule visitor handler
 */
export declare type RuleVisitorSyncHandler = GenericVisitorSyncHandler<AstRule>;

/**
 * AtRule visitor handler
 */
export declare type AtRuleVisitorSyncHandler = GenericVisitorSyncHandler<AstAtRule>;

/**
 * token visitors, by token type name (see {@link EnumToken})
 */
export declare type VisitorSyncTokenMap = {
    /**
     * visitor of {@link EnumToken.CommentTokenType}: comment token
     */
    CommentTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CDOCOMMTokenType}: cdata section token
     */
    CDOCOMMTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.StyleSheetNodeType}: style sheet node type
     */
    StyleSheetNodeType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AtRuleNodeType}: at-rule node type
     */
    AtRuleNodeType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.RuleNodeType}: rule node type
     */
    RuleNodeType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.DeclarationNodeType}: declaration node type
     */
    DeclarationNodeType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.LiteralTokenType}: literal token type
     */
    LiteralTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.IdenTokenType}: identifier token type
     */
    IdenTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.DashedIdenTokenType}: dashed identifier token type
     */
    DashedIdenTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CommaTokenType}: comma token type
     */
    CommaTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ColonTokenType}: colon token type
     */
    ColonTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.SemiColonTokenType}: semicolon token type
     */
    SemiColonTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.NumberTokenType}: number token type
     */
    NumberTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AtRuleTokenType}: at-rule token type
     */
    AtRuleTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.PercentageTokenType}: percentage token type
     */
    PercentageTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.FunctionTokenType}: function token type
     */
    FunctionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TimelineFunctionTokenType}: timeline function token type
     */
    TimelineFunctionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TimingFunctionTokenType}: timing function token type
     */
    TimingFunctionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UrlFunctionTokenType}: url function token type
     */
    UrlFunctionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ImageFunctionTokenType}: image function token type
     */
    ImageFunctionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.StringTokenType}: string token type
     */
    StringTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UnclosedStringTokenType}: unclosed string token type
     */
    UnclosedStringTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.DimensionTokenType}: dimension token type
     */
    DimensionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.LengthTokenType}: length token type
     */
    LengthTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AngleTokenType}: angle token type
     */
    AngleTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TimeTokenType}: time token type
     */
    TimeTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.FrequencyTokenType}: frequency token type
     */
    FrequencyTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ResolutionTokenType}: resolution token type
     */
    ResolutionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.HashTokenType}: hash token type
     */
    HashTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.BlockStartTokenType}: block start token type
     */
    BlockStartTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.BlockEndTokenType}: block end token type
     */
    BlockEndTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AttrStartTokenType}: attribute start token type
     */
    AttrStartTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AttrEndTokenType}: attribute end token type
     */
    AttrEndTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.StartParensTokenType}: start parentheses token type
     */
    StartParensTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.EndParensTokenType}: end parentheses token type
     */
    EndParensTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ParensTokenType}: parentheses token type
     */
    ParensTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.WhitespaceTokenType}: whitespace token type
     */
    WhitespaceTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.IncludeMatchTokenType}: include match token type
     */
    IncludeMatchTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.DashMatchTokenType}: dash match token type
     */
    DashMatchTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.EqualMatchTokenType}: equal match token type
     */
    EqualMatchTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.LtTokenType}: less than token type
     */
    LtTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.LteTokenType}: less than or equal to token type
     */
    LteTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.GtTokenType}: greater than token type
     */
    GtTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.GteTokenType}: greater than or equal to token type
     */
    GteTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.PseudoClassTokenType}: pseudo-class token type
     */
    PseudoClassTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.PseudoClassFuncTokenType}: pseudo-class function token type
     */
    PseudoClassFuncTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.DelimTokenType}: delimiter token type
     */
    DelimTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UrlTokenTokenType}: URL token type
     */
    UrlTokenTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.EOFTokenType}: end of file token type
     */
    EOFTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ImportantTokenType}: important token type
     */
    ImportantTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ColorTokenType}: color token type
     */
    ColorTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AttrTokenType}: attribute token type
     */
    AttrTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.BadCommentTokenType}: bad comment token type
     */
    BadCommentTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.BadCdoTokenType}: bad cdo token type
     */
    BadCdoTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.BadUrlTokenType}: bad URL token type
     */
    BadUrlTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.BadStringTokenType}: bad string token type
     */
    BadStringTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.BinaryExpressionTokenType}: binary expression token type
     */
    BinaryExpressionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UnaryExpressionTokenType}: unary expression token type
     */
    UnaryExpressionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.FlexTokenType}: flex token type
     */
    FlexTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ListToken}: token list token type
     */
    ListToken?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Add}: addition token type
     */
    Add?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Mul}: multiplication token type
     */
    Mul?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Div}: division token type
     */
    Div?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Sub}: subtraction token type
     */
    Sub?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ColumnCombinatorTokenType}: column combinator token type
     */
    ColumnCombinatorTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ContainMatchTokenType}: contain match token type
     */
    ContainMatchTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.StartMatchTokenType}: start match token type
     */
    StartMatchTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.EndMatchTokenType}: end match token type
     */
    EndMatchTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.MatchExpressionTokenType}: match expression token type
     */
    MatchExpressionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.NameSpaceAttributeTokenType}: namespace attribute token type
     */
    NameSpaceAttributeTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.FractionTokenType}: fraction token type
     */
    FractionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.IdenListTokenType}: identifier list token type
     */
    IdenListTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.GridTemplateFuncTokenType}: grid template function token type
     */
    GridTemplateFuncTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.KeyframesRuleNodeType}: keyframe rule node type
     */
    KeyframesRuleNodeType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ClassSelectorTokenType}: class selector token type
     */
    ClassSelectorTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UniversalSelectorTokenType}: universal selector token type
     */
    UniversalSelectorTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ChildCombinatorTokenType}: child combinator token type
     */
    ChildCombinatorTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.DescendantCombinatorTokenType}: descendant combinator token type
     */
    DescendantCombinatorTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.NextSiblingCombinatorTokenType}: next sibling combinator token type
     */
    NextSiblingCombinatorTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.SubsequentSiblingCombinatorTokenType}: subsequent sibling combinator token type
     */
    SubsequentSiblingCombinatorTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.NestingSelectorTokenType}: nesting selector token type
     */
    NestingSelectorTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.MediaQueryConditionTokenType}: media query condition token type
     */
    MediaQueryConditionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.MediaFeatureTokenType}: media feature token type
     */
    MediaFeatureTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.OnlyTokenType}: media feature only token type
     */
    OnlyTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.NotTokenType}: media feature not token type
     */
    NotTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AndTokenType}: media feature and token type
     */
    AndTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.OrTokenType}: media feature or token type
     */
    OrTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.PseudoPageTokenType}: pseudo page token type
     */
    PseudoPageTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.PseudoElementTokenType}: pseudo element token type
     */
    PseudoElementTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.KeyframesAtRuleNodeType}: keyframe at rule node type
     */
    KeyframesAtRuleNodeType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ComposesSelectorNodeType}: composes token node type
     */
    ComposesSelectorNodeType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CssVariableTokenType}: css variable token type
     */
    CssVariableTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CssVariableImportTokenType}: css variable import token type
     */
    CssVariableImportTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CssVariableDeclarationMapTokenType}: css variable declaration map token type
     */
    CssVariableDeclarationMapTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.MediaRangeQueryTokenType}: media range query token type
     */
    MediaRangeQueryTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.SupportsQueryConditionTokenType}: supports query condition token type
     */
    SupportsQueryConditionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.SupportsQueryUnaryConditionTokenType}: supports query unary condition token type
     */
    SupportsQueryUnaryConditionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.WhenElseQueryConditionTokenType}: when else query condition token type
     */
    WhenElseQueryConditionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.WhenElseUnaryConditionTokenType}: when else query unary condition token type
     */
    WhenElseUnaryConditionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ContainerStyleRangeTokenType}: container style range token type
     */
    ContainerStyleRangeTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Star}: '*'
     */
    Star?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Plus}: '+'
     */
    Plus?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Tilda}: '~'
     */
    Tilda?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.PipeTokenType}: '|'
     */
    PipeTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.DoubleColonTokenType}: '::'
     */
    DoubleColonTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.MathFunctionTokenType}: math function token type  such as'calc(' etc
     */
    MathFunctionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TransformFunctionTokenType}: transform function token type such as 'translate(' etc
     */
    TransformFunctionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.WhenElseFunctionTokenType}: when function token type such as 'supports(' etc
     */
    WhenElseFunctionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.GeneralEnclosedFunctionTokenType}: general enclosed function token type 'font-tech(' etc
     */
    GeneralEnclosedFunctionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.SupportsFunctionTokenType}: supports function token type such as 'at-rule('
     */
    SupportsFunctionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ContainerFunctionTokenType}: container function token type such as 'style(' or 'scroll-state('
     */
    ContainerFunctionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.RawNodeTokenType}: unrecognized node token type
     */
    RawNodeTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.MediaQueryUnaryFeatureTokenType}: media query boolean token type at-rule media not () at-rule media only ()
     */
    MediaQueryUnaryFeatureTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.GridTemplateFuncTokenDefType}: grid template function token type such as 'minmax('
     */
    GridTemplateFuncTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ImageFunctionTokenDefType}: image function token type such as 'image(' etc
     */
    ImageFunctionTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TimelineFunctionTokenDefType}: function token type such as 'view(' etc
     */
    TimelineFunctionTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.FunctionTokenDefType}: function token type
     */
    FunctionTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TimingFunctionTokenDefType}: timing function token type such as 'linear(' etc
     */
    TimingFunctionTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ColorFunctionTokenDefType}: color function token type such as 'rgb(' etc
     */
    ColorFunctionTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.MathFunctionTokenDefType}: math function token type such as 'calc(' etc
     */
    MathFunctionTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ContainerFunctionTokenDefType}: container function token type such as 'style(' or 'scroll-state('
     */
    ContainerFunctionTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UrlFunctionTokenDefType}: url function token type 'url('
     */
    UrlFunctionTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.PseudoClassFunctionTokenDefType}: pseudo-class function token type
     */
    PseudoClassFunctionTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TransformFunctionTokenDefType}: transform function token type such as 'translate(' etc
     */
    TransformFunctionTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.WhenElseFunctionTokenDefType}: when function token type such as 'supports(' or 'media('
     */
    WhenElseFunctionTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.GeneralEnclosedFunctionTokenDefType}: general enclosed function token type 'font-tech(' etc
     */
    GeneralEnclosedFunctionTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.SupportsFunctionTokenDefType}: supports function token type 'font-tech('
     */
    SupportsFunctionTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CustomFunctionTokenDefType}: custom function token type '--function-name('
     */
    CustomFunctionTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CustomFunctionTokenType}: custom function token type
     */
    CustomFunctionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.WildCardFunctionTokenDefType}: function tokens such as 'var(', 'env(', 'if(')
     */
    WildCardFunctionTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.WildCardFunctionTokenType}: function such as 'var()', 'env()', 'if()'
     */
    WildCardFunctionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AttrFunctionTokenDefType}: function token 'attr('
     */
    AttrFunctionTokenDefType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AttrFunctionTokenType}: function 'attr()'
     */
    AttrFunctionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.LineNamesTokenType}: line names token type `[a b]`
     */
    LineNamesTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ImageTokenType}: a constant that matches `<image>` (`none`)
     */
    ImageTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.IfConditionTokenType}: if condition token
     */
    IfConditionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.IfElseConditionTokenType}: if-Else condition token
     */
    IfElseConditionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.WrappedValuesTokenType}: wrapped values token type like {Arial, sans-serif}
     */
    WrappedValuesTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ListTokenType}: list of arena tokens (binary expression operands)
     */
    ListTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.NaNTokenType}: infinity token
     */
    NaNTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.InfinityTokenType}: infinity token
     */
    InfinityTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.NegativeInfinityTokenType}: negative infinity token
     */
    NegativeInfinityTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CssTypeTokenType}: CSS type token
     */
    CssTypeTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UserDefinedDimensionTokenType}: user defined dimension token type
     */
    UserDefinedDimensionTokenType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UniCodeRange}: unicode range token type: `U+0025-00FF`, `U+4??`
     */
    UniCodeRange?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Time}: alias for time token type
     */
    Time?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Iden}: alias for identifier token type
     */
    Iden?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.EOF}: alias for end of file token type
     */
    EOF?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Hash}: alias for hash token type
     */
    Hash?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Flex}: alias for flex token type
     */
    Flex?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Angle}: alias for angle token type
     */
    Angle?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Color}: alias for color token type
     */
    Color?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Comma}: alias for comma token type
     */
    Comma?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.String}: alias for string token type
     */
    String?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Length}: alias for length token type
     */
    Length?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Number}: alias for number token type
     */
    Number?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Perc}: alias for percentage token type
     */
    Perc?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Literal}: alias for literal token type
     */
    Literal?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Comment}: alias for comment token type
     */
    Comment?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UrlFunc}: alias for url function token type
     */
    UrlFunc?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Dimension}: alias for dimension token type
     */
    Dimension?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Frequency}: alias for frequency token type
     */
    Frequency?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Resolution}: alias for resolution token type
     */
    Resolution?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Whitespace}: alias for whitespace token type
     */
    Whitespace?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.IdenList}: alias for identifier list token type
     */
    IdenList?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.LineNames}: alias for line names token type
     */
    LineNames?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.DashedIden}: alias for dashed identifier token type
     */
    DashedIden?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.GridTemplateFunc}: alias for grid template function token type
     */
    GridTemplateFunc?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ImageFunc}: alias for image function token type
     */
    ImageFunc?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Image}: alias for image token type
     */
    Image?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CommentNodeType}: alias for comment node type
     */
    CommentNodeType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CDOCOMMNodeType}: alias for cdata section node type
     */
    CDOCOMMNodeType?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TimingFunction}: alias for timing function token type
     */
    TimingFunction?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TimelineFunction}: alias for timeline function token type
     */
    TimelineFunction?: GenericVisitorAstNodeSyncHandlerMap<Token> | GenericVisitorAstNodeSyncHandlerMap<AstNode>;
};

/**
 * node visitor callback map
 *
 */
export declare interface VisitorSyncNodeMap extends VisitorSyncTokenMap {
    /**
     * at rule visitor
     *
     * Example: change media at-rule prelude
     *
     * ```ts
     * import {transform, AstArena, AstAtRule, ParserOptions} from "@tbela99/css-parser";
     *
     * const options: ParserOptions = {
     *
     *     visitor: {
     *
     *         AtRule: {
     *
     *             media: (arena: AstArena, node: AstAtRule): AstAtRule => {
     *
     *                 arena.setValueString(node, 'tv,screen');
     *                 return node
     *             }
     *         }
     *     }
     * };
     *
     * const css = `
     *
     * @media screen {
     *
     *     .foo {
     *
     *             height: calc(100px * 2/ 15);
     *     }
     * }
     * `;
     *
     * const result = await transform(css, options);
     *
     * console.debug(result.code);
     *
     * // @media tv,screen{.foo{height:calc(40px/3)}}
     * ```
     */
    AtRule?: GenericVisitorAstNodeSyncHandlerMap<AstAtRule>;
    /**
     * declaration visitor
     *
     *  Example: add 'width: 3px' everytime a declaration with the name 'height' is found
     *
     * ```ts
     * import {transform, AstArena, AstDeclaration, EnumToken, Features, ParserOptions} from "@tbela99/css-parser";
     *
     * const options: ParserOptions = {
     *
     *     features: Features.DEFAULT & ~Features.REMOVE_EMPTY_RULES,
     *     visitor: {
     *
     *         Declaration: {
     *
     *             // called only for height declaration
     *             height: (arena: AstArena, node: AstDeclaration): AstDeclaration[] => {
     *
     *                 return [
     *                     node,
     *                     // new nodes are allocated in the arena
     *                     arena.createDeclaration(EnumToken.DeclarationNodeType, 'width', [
     *                         arena.createToken(EnumToken.LengthTokenType, 3, 'px')
     *                     ], null, null)
     *                 ];
     *             }
     *            }
     *         }
     * };
     *
     * const css = `
     *
     * .foo {
     *     height: calc(100px * 2/ 15);
     * }
     * .selector {
     * color: lch(from peru calc(l * 0.8) calc(c * 0.7) calc(h + 180))
     * }
     * `;
     *
     * console.debug((await transform(css, options)).code);
     *
     * // .foo{height:calc(40px/3);width:3px}.selector{color:#0880b0}
     * ```
     *
     * Example: rename 'margin' to 'padding' and 'height' to 'width'
     *
     * ```ts
     * import {AstArena, AstDeclaration, ParserOptions, transform} from "@tbela99/css-parser";
     *
     * const options: ParserOptions = {
     *
     *     visitor: {
     *
     *         // called for every declaration
     *         Declaration: (arena: AstArena, id: AstDeclaration): null => {
     *
     *             // object view of the declaration: the properties read and write the arena
     *             const node = arena.toObject(id);
     *
     *             if (node.nam == 'height') {
     *
     *                 node.nam = 'width';
     *             }
     *
     *             else if (node.nam == 'margin') {
     *
     *                 node.nam = 'padding';
     *             }
     *
     *             return null;
     *         }
     *     }
     * };
     *
     * const css = `
     *
     * .foo {
     *     height: calc(100px * 2/ 15);
     *     margin: 10px;
     * }
     * .selector {
     *
     * margin: 20px;}
     * `;
     *
     * const result = await transform(css, options);
     *
     * console.debug(result.code);
     *
     * // .foo{width:calc(40px/3);padding:10px}.selector{padding:20px}
     * ```
     */
    Declaration?: GenericVisitorAstNodeSyncHandlerMap<AstDeclaration>;

    /**
     * rule visitor
     *
     *  Example: add 'width: 3px' to every rule with the selector '.foo'
     *
     * ```ts
     * import {transform, parseDeclarations, AstArena, AstRule, Features, ParserOptions} from "@tbela99/css-parser";
     *
     * const options: ParserOptions = {
     *
     *     features: Features.DEFAULT & ~Features.REMOVE_EMPTY_RULES,
     *     visitor: {
     *
     *         Rule: (arena: AstArena, node: AstRule): AstRule | null => {
     *
     *             if (arena.getSelector(node) == '.foo') {
     *
     *                 // the declarations are parsed in the same arena
     *                 arena.appendChildren(node, ...parseDeclarations(arena, 'width: 3px').nodes);
     *                 return node;
     *             }
     *
     *             return null;
     *         }
     *     }
     * };
     *
     * const css = `
     *
     * .foo {
     *     .foo {
     *     }
     * }
     * `;
     *
     * console.debug((await transform(css, options)).code);
     *
     * // .foo{width:3px;.foo{width:3px}}
     * ```
     */
    Rule?: GenericVisitorAstNodeSyncHandlerMap<AstRule>;

    /**
     * keyframes rule visitor
     */
    KeyframesRule?: GenericVisitorAstNodeSyncHandlerMap<AstKeyframesRule>;

    /**
     * keyframes at-rule visitor
     */
    KeyframesAtRule?: GenericVisitorAstNodeSyncHandlerMap<AstKeyframesAtRule>;

    /**
     * visits every token of the values: the values of the declarations, the preludes of the at-rules and their tokens
     * (the arguments of the functions...). the nodes and the selectors are not visited
     */
    Value?:
        | GenericVisitorSyncHandler<Token>
        | {
              /**
               * when the handler is called: {@link WalkerEvent.Enter} (before the other handlers of the token) or
               * {@link WalkerEvent.Leave} (after them)
               */
              type: WalkerEvent;
              /**
               * the function called with the token
               */
              handler: GenericVisitorSyncHandler<Token>;
          }
        | Array<
              | GenericVisitorSyncHandler<Token>
              | {
                    /**
                     * when the handler is called
                     */
                    type: WalkerEvent;
                    /**
                     * the function called with the token
                     */
                    handler: GenericVisitorSyncHandler<Token>;
                }
          >;

}

/**
 * Generic visitor handler
 */
export declare type GenericVisitorHandler<T> = (
    arena: AstArena,
    node: T,
) => GenericVisitorSyncResult<T> | GenericVisitorAsyncResult<T>;

/**
 * Generic visitor handler
 */
export declare type GenericVisitorAstNodeHandlerMap<T> =
    | Record<string, GenericVisitorHandler<T>>
    | GenericVisitorHandler<T>
    | {
          /**
           * when the handler is called: {@link WalkerEvent.Enter} (before the children of the node) or
           * {@link WalkerEvent.Leave} (after them)
           */
          type: WalkerEvent;
          /**
           * the handler
           */
          handler: GenericVisitorHandler<T>;
      }
    | {
          /**
           * when the handlers are called: {@link WalkerEvent.Enter} (before the children of the node) or
           * {@link WalkerEvent.Leave} (after them)
           */
          type: WalkerEvent;
          /**
           * the handlers, by name
           */
          handler: Record<string, GenericVisitorHandler<T>>;
      }
    /**
     * several handlers for the key: `{ Declaration: [handler, { type: WalkerEvent.Enter, handler }] }`
     */
    | GenericVisitorAstNodeHandlerMap<T>[];

/**
 * Generic visitor handler
 */
export declare type ValueVisitorHandler = GenericVisitorHandler<Token>;

/**
 * Declaration visitor handler
 */
export declare type DeclarationVisitorHandler = GenericVisitorHandler<AstDeclaration>;
/**
 * Rule visitor handler
 */
export declare type RuleVisitorHandler = GenericVisitorHandler<AstRule>;

/**
 * AtRule visitor handler
 */
export declare type AtRuleVisitorHandler = GenericVisitorHandler<AstAtRule>;

/**
 * token visitors, by token type name (see {@link EnumToken})
 */
export declare type VisitorTokenMap = {
    /**
     * visitor of {@link EnumToken.CommentTokenType}: comment token
     */
    CommentTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CDOCOMMTokenType}: cdata section token
     */
    CDOCOMMTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.StyleSheetNodeType}: style sheet node type
     */
    StyleSheetNodeType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AtRuleNodeType}: at-rule node type
     */
    AtRuleNodeType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.RuleNodeType}: rule node type
     */
    RuleNodeType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.DeclarationNodeType}: declaration node type
     */
    DeclarationNodeType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.LiteralTokenType}: literal token type
     */
    LiteralTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.IdenTokenType}: identifier token type
     */
    IdenTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.DashedIdenTokenType}: dashed identifier token type
     */
    DashedIdenTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CommaTokenType}: comma token type
     */
    CommaTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ColonTokenType}: colon token type
     */
    ColonTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.SemiColonTokenType}: semicolon token type
     */
    SemiColonTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.NumberTokenType}: number token type
     */
    NumberTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AtRuleTokenType}: at-rule token type
     */
    AtRuleTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.PercentageTokenType}: percentage token type
     */
    PercentageTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.FunctionTokenType}: function token type
     */
    FunctionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TimelineFunctionTokenType}: timeline function token type
     */
    TimelineFunctionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TimingFunctionTokenType}: timing function token type
     */
    TimingFunctionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UrlFunctionTokenType}: url function token type
     */
    UrlFunctionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ImageFunctionTokenType}: image function token type
     */
    ImageFunctionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.StringTokenType}: string token type
     */
    StringTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UnclosedStringTokenType}: unclosed string token type
     */
    UnclosedStringTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.DimensionTokenType}: dimension token type
     */
    DimensionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.LengthTokenType}: length token type
     */
    LengthTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AngleTokenType}: angle token type
     */
    AngleTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TimeTokenType}: time token type
     */
    TimeTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.FrequencyTokenType}: frequency token type
     */
    FrequencyTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ResolutionTokenType}: resolution token type
     */
    ResolutionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.HashTokenType}: hash token type
     */
    HashTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.BlockStartTokenType}: block start token type
     */
    BlockStartTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.BlockEndTokenType}: block end token type
     */
    BlockEndTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AttrStartTokenType}: attribute start token type
     */
    AttrStartTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AttrEndTokenType}: attribute end token type
     */
    AttrEndTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.StartParensTokenType}: start parentheses token type
     */
    StartParensTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.EndParensTokenType}: end parentheses token type
     */
    EndParensTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ParensTokenType}: parentheses token type
     */
    ParensTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.WhitespaceTokenType}: whitespace token type
     */
    WhitespaceTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.IncludeMatchTokenType}: include match token type
     */
    IncludeMatchTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.DashMatchTokenType}: dash match token type
     */
    DashMatchTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.EqualMatchTokenType}: equal match token type
     */
    EqualMatchTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.LtTokenType}: less than token type
     */
    LtTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.LteTokenType}: less than or equal to token type
     */
    LteTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.GtTokenType}: greater than token type
     */
    GtTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.GteTokenType}: greater than or equal to token type
     */
    GteTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.PseudoClassTokenType}: pseudo-class token type
     */
    PseudoClassTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.PseudoClassFuncTokenType}: pseudo-class function token type
     */
    PseudoClassFuncTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.DelimTokenType}: delimiter token type
     */
    DelimTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UrlTokenTokenType}: URL token type
     */
    UrlTokenTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.EOFTokenType}: end of file token type
     */
    EOFTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ImportantTokenType}: important token type
     */
    ImportantTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ColorTokenType}: color token type
     */
    ColorTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AttrTokenType}: attribute token type
     */
    AttrTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.BadCommentTokenType}: bad comment token type
     */
    BadCommentTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.BadCdoTokenType}: bad cdo token type
     */
    BadCdoTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.BadUrlTokenType}: bad URL token type
     */
    BadUrlTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.BadStringTokenType}: bad string token type
     */
    BadStringTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.BinaryExpressionTokenType}: binary expression token type
     */
    BinaryExpressionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UnaryExpressionTokenType}: unary expression token type
     */
    UnaryExpressionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.FlexTokenType}: flex token type
     */
    FlexTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ListToken}: token list token type
     */
    ListToken?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Add}: addition token type
     */
    Add?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Mul}: multiplication token type
     */
    Mul?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Div}: division token type
     */
    Div?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Sub}: subtraction token type
     */
    Sub?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ColumnCombinatorTokenType}: column combinator token type
     */
    ColumnCombinatorTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ContainMatchTokenType}: contain match token type
     */
    ContainMatchTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.StartMatchTokenType}: start match token type
     */
    StartMatchTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.EndMatchTokenType}: end match token type
     */
    EndMatchTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.MatchExpressionTokenType}: match expression token type
     */
    MatchExpressionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.NameSpaceAttributeTokenType}: namespace attribute token type
     */
    NameSpaceAttributeTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.FractionTokenType}: fraction token type
     */
    FractionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.IdenListTokenType}: identifier list token type
     */
    IdenListTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.GridTemplateFuncTokenType}: grid template function token type
     */
    GridTemplateFuncTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.KeyframesRuleNodeType}: keyframe rule node type
     */
    KeyframesRuleNodeType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ClassSelectorTokenType}: class selector token type
     */
    ClassSelectorTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UniversalSelectorTokenType}: universal selector token type
     */
    UniversalSelectorTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ChildCombinatorTokenType}: child combinator token type
     */
    ChildCombinatorTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.DescendantCombinatorTokenType}: descendant combinator token type
     */
    DescendantCombinatorTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.NextSiblingCombinatorTokenType}: next sibling combinator token type
     */
    NextSiblingCombinatorTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.SubsequentSiblingCombinatorTokenType}: subsequent sibling combinator token type
     */
    SubsequentSiblingCombinatorTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.NestingSelectorTokenType}: nesting selector token type
     */
    NestingSelectorTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.MediaQueryConditionTokenType}: media query condition token type
     */
    MediaQueryConditionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.MediaFeatureTokenType}: media feature token type
     */
    MediaFeatureTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.OnlyTokenType}: media feature only token type
     */
    OnlyTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.NotTokenType}: media feature not token type
     */
    NotTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AndTokenType}: media feature and token type
     */
    AndTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.OrTokenType}: media feature or token type
     */
    OrTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.PseudoPageTokenType}: pseudo page token type
     */
    PseudoPageTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.PseudoElementTokenType}: pseudo element token type
     */
    PseudoElementTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.KeyframesAtRuleNodeType}: keyframe at rule node type
     */
    KeyframesAtRuleNodeType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ComposesSelectorNodeType}: composes token node type
     */
    ComposesSelectorNodeType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CssVariableTokenType}: css variable token type
     */
    CssVariableTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CssVariableImportTokenType}: css variable import token type
     */
    CssVariableImportTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CssVariableDeclarationMapTokenType}: css variable declaration map token type
     */
    CssVariableDeclarationMapTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.MediaRangeQueryTokenType}: media range query token type
     */
    MediaRangeQueryTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.SupportsQueryConditionTokenType}: supports query condition token type
     */
    SupportsQueryConditionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.SupportsQueryUnaryConditionTokenType}: supports query unary condition token type
     */
    SupportsQueryUnaryConditionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.WhenElseQueryConditionTokenType}: when else query condition token type
     */
    WhenElseQueryConditionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.WhenElseUnaryConditionTokenType}: when else query unary condition token type
     */
    WhenElseUnaryConditionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ContainerStyleRangeTokenType}: container style range token type
     */
    ContainerStyleRangeTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Star}: '*'
     */
    Star?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Plus}: '+'
     */
    Plus?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Tilda}: '~'
     */
    Tilda?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.PipeTokenType}: '|'
     */
    PipeTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.DoubleColonTokenType}: '::'
     */
    DoubleColonTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.MathFunctionTokenType}: math function token type  such as'calc(' etc
     */
    MathFunctionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TransformFunctionTokenType}: transform function token type such as 'translate(' etc
     */
    TransformFunctionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.WhenElseFunctionTokenType}: when function token type such as 'supports(' etc
     */
    WhenElseFunctionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.GeneralEnclosedFunctionTokenType}: general enclosed function token type 'font-tech(' etc
     */
    GeneralEnclosedFunctionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.SupportsFunctionTokenType}: supports function token type such as 'at-rule('
     */
    SupportsFunctionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ContainerFunctionTokenType}: container function token type such as 'style(' or 'scroll-state('
     */
    ContainerFunctionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.RawNodeTokenType}: unrecognized node token type
     */
    RawNodeTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.MediaQueryUnaryFeatureTokenType}: media query boolean token type at-rule media not () at-rule media only ()
     */
    MediaQueryUnaryFeatureTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.GridTemplateFuncTokenDefType}: grid template function token type such as 'minmax('
     */
    GridTemplateFuncTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ImageFunctionTokenDefType}: image function token type such as 'image(' etc
     */
    ImageFunctionTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TimelineFunctionTokenDefType}: function token type such as 'view(' etc
     */
    TimelineFunctionTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.FunctionTokenDefType}: function token type
     */
    FunctionTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TimingFunctionTokenDefType}: timing function token type such as 'linear(' etc
     */
    TimingFunctionTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ColorFunctionTokenDefType}: color function token type such as 'rgb(' etc
     */
    ColorFunctionTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.MathFunctionTokenDefType}: math function token type such as 'calc(' etc
     */
    MathFunctionTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ContainerFunctionTokenDefType}: container function token type such as 'style(' or 'scroll-state('
     */
    ContainerFunctionTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UrlFunctionTokenDefType}: url function token type 'url('
     */
    UrlFunctionTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.PseudoClassFunctionTokenDefType}: pseudo-class function token type
     */
    PseudoClassFunctionTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TransformFunctionTokenDefType}: transform function token type such as 'translate(' etc
     */
    TransformFunctionTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.WhenElseFunctionTokenDefType}: when function token type such as 'supports(' or 'media('
     */
    WhenElseFunctionTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.GeneralEnclosedFunctionTokenDefType}: general enclosed function token type 'font-tech(' etc
     */
    GeneralEnclosedFunctionTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.SupportsFunctionTokenDefType}: supports function token type 'font-tech('
     */
    SupportsFunctionTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CustomFunctionTokenDefType}: custom function token type '--function-name('
     */
    CustomFunctionTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CustomFunctionTokenType}: custom function token type
     */
    CustomFunctionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.WildCardFunctionTokenDefType}: function tokens such as 'var(', 'env(', 'if(')
     */
    WildCardFunctionTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.WildCardFunctionTokenType}: function such as 'var()', 'env()', 'if()'
     */
    WildCardFunctionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AttrFunctionTokenDefType}: function token 'attr('
     */
    AttrFunctionTokenDefType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.AttrFunctionTokenType}: function 'attr()'
     */
    AttrFunctionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.LineNamesTokenType}: line names token type `[a b]`
     */
    LineNamesTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ImageTokenType}: a constant that matches `<image>` (`none`)
     */
    ImageTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.IfConditionTokenType}: if condition token
     */
    IfConditionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.IfElseConditionTokenType}: if-Else condition token
     */
    IfElseConditionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.WrappedValuesTokenType}: wrapped values token type like {Arial, sans-serif}
     */
    WrappedValuesTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ListTokenType}: list of arena tokens (binary expression operands)
     */
    ListTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.NaNTokenType}: infinity token
     */
    NaNTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.InfinityTokenType}: infinity token
     */
    InfinityTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.NegativeInfinityTokenType}: negative infinity token
     */
    NegativeInfinityTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CssTypeTokenType}: CSS type token
     */
    CssTypeTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UserDefinedDimensionTokenType}: user defined dimension token type
     */
    UserDefinedDimensionTokenType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UniCodeRange}: unicode range token type: `U+0025-00FF`, `U+4??`
     */
    UniCodeRange?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Time}: alias for time token type
     */
    Time?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Iden}: alias for identifier token type
     */
    Iden?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.EOF}: alias for end of file token type
     */
    EOF?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Hash}: alias for hash token type
     */
    Hash?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Flex}: alias for flex token type
     */
    Flex?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Angle}: alias for angle token type
     */
    Angle?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Color}: alias for color token type
     */
    Color?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Comma}: alias for comma token type
     */
    Comma?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.String}: alias for string token type
     */
    String?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Length}: alias for length token type
     */
    Length?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Number}: alias for number token type
     */
    Number?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Perc}: alias for percentage token type
     */
    Perc?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Literal}: alias for literal token type
     */
    Literal?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Comment}: alias for comment token type
     */
    Comment?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.UrlFunc}: alias for url function token type
     */
    UrlFunc?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Dimension}: alias for dimension token type
     */
    Dimension?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Frequency}: alias for frequency token type
     */
    Frequency?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Resolution}: alias for resolution token type
     */
    Resolution?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Whitespace}: alias for whitespace token type
     */
    Whitespace?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.IdenList}: alias for identifier list token type
     */
    IdenList?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.LineNames}: alias for line names token type
     */
    LineNames?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.DashedIden}: alias for dashed identifier token type
     */
    DashedIden?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.GridTemplateFunc}: alias for grid template function token type
     */
    GridTemplateFunc?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.ImageFunc}: alias for image function token type
     */
    ImageFunc?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.Image}: alias for image token type
     */
    Image?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CommentNodeType}: alias for comment node type
     */
    CommentNodeType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.CDOCOMMNodeType}: alias for cdata section node type
     */
    CDOCOMMNodeType?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TimingFunction}: alias for timing function token type
     */
    TimingFunction?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
    /**
     * visitor of {@link EnumToken.TimelineFunction}: alias for timeline function token type
     */
    TimelineFunction?: GenericVisitorAstNodeHandlerMap<Token> | GenericVisitorAstNodeHandlerMap<AstNode>;
};

/**
 * node visitor callback map
 *
 */
export declare interface VisitorNodeMap extends VisitorTokenMap {
    /**
     * at rule visitor
     *
     * Example: change media at-rule prelude
     *
     * ```ts
     * import {transform, AstArena, AstAtRule, ParserOptions} from "@tbela99/css-parser";
     *
     * const options: ParserOptions = {
     *
     *     visitor: {
     *
     *         AtRule: {
     *
     *             media: (arena: AstArena, node: AstAtRule): AstAtRule => {
     *
     *                 arena.setValueString(node, 'tv,screen');
     *                 return node
     *             }
     *         }
     *     }
     * };
     *
     * const css = `
     *
     * @media screen {
     *
     *     .foo {
     *
     *             height: calc(100px * 2/ 15);
     *     }
     * }
     * `;
     *
     * const result = await transform(css, options);
     *
     * console.debug(result.code);
     *
     * // @media tv,screen{.foo{height:calc(40px/3)}}
     * ```
     */
    AtRule?: GenericVisitorAstNodeHandlerMap<AstAtRule>;
    /**
     * declaration visitor
     *
     *  Example: add 'width: 3px' everytime a declaration with the name 'height' is found
     *
     * ```ts
     * import {transform, AstArena, AstDeclaration, EnumToken, Features, ParserOptions} from "@tbela99/css-parser";
     *
     * const options: ParserOptions = {
     *
     *     features: Features.DEFAULT & ~Features.REMOVE_EMPTY_RULES,
     *     visitor: {
     *
     *         Declaration: {
     *
     *             // called only for height declaration
     *             height: (arena: AstArena, node: AstDeclaration): AstDeclaration[] => {
     *
     *                 return [
     *                     node,
     *                     // new nodes are allocated in the arena
     *                     arena.createDeclaration(EnumToken.DeclarationNodeType, 'width', [
     *                         arena.createToken(EnumToken.LengthTokenType, 3, 'px')
     *                     ], null, null)
     *                 ];
     *             }
     *            }
     *         }
     * };
     *
     * const css = `
     *
     * .foo {
     *     height: calc(100px * 2/ 15);
     * }
     * .selector {
     * color: lch(from peru calc(l * 0.8) calc(c * 0.7) calc(h + 180))
     * }
     * `;
     *
     * console.debug((await transform(css, options)).code);
     *
     * // .foo{height:calc(40px/3);width:3px}.selector{color:#0880b0}
     * ```
     *
     * Example: rename 'margin' to 'padding' and 'height' to 'width'
     *
     * ```ts
     * import {AstArena, AstDeclaration, ParserOptions, transform} from "@tbela99/css-parser";
     *
     * const options: ParserOptions = {
     *
     *     visitor: {
     *
     *         // called for every declaration
     *         Declaration: (arena: AstArena, id: AstDeclaration): null => {
     *
     *             // object view of the declaration: the properties read and write the arena
     *             const node = arena.toObject(id);
     *
     *             if (node.nam == 'height') {
     *
     *                 node.nam = 'width';
     *             }
     *
     *             else if (node.nam == 'margin') {
     *
     *                 node.nam = 'padding';
     *             }
     *
     *             return null;
     *         }
     *     }
     * };
     *
     * const css = `
     *
     * .foo {
     *     height: calc(100px * 2/ 15);
     *     margin: 10px;
     * }
     * .selector {
     *
     * margin: 20px;}
     * `;
     *
     * const result = await transform(css, options);
     *
     * console.debug(result.code);
     *
     * // .foo{width:calc(40px/3);padding:10px}.selector{padding:20px}
     * ```
     */
    Declaration?: GenericVisitorAstNodeHandlerMap<AstDeclaration>;

    /**
     * rule visitor
     *
     *  Example: add 'width: 3px' to every rule with the selector '.foo'
     *
     * ```ts
     * import {transform, parseDeclarations, AstArena, AstRule, Features, ParserOptions} from "@tbela99/css-parser";
     *
     * const options: ParserOptions = {
     *
     *     features: Features.DEFAULT & ~Features.REMOVE_EMPTY_RULES,
     *     visitor: {
     *
     *         Rule: (arena: AstArena, node: AstRule): AstRule | null => {
     *
     *             if (arena.getSelector(node) == '.foo') {
     *
     *                 // the declarations are parsed in the same arena
     *                 arena.appendChildren(node, ...parseDeclarations(arena, 'width: 3px').nodes);
     *                 return node;
     *             }
     *
     *             return null;
     *         }
     *     }
     * };
     *
     * const css = `
     *
     * .foo {
     *     .foo {
     *     }
     * }
     * `;
     *
     * console.debug((await transform(css, options)).code);
     *
     * // .foo{width:3px;.foo{width:3px}}
     * ```
     */
    Rule?: GenericVisitorAstNodeHandlerMap<AstRule>;

    /**
     * keyframes rule visitor
     */
    KeyframesRule?: GenericVisitorAstNodeHandlerMap<AstKeyframesRule>;

    /**
     * keyframes at-rule visitor
     */
    KeyframesAtRule?: GenericVisitorAstNodeHandlerMap<AstKeyframesAtRule>;

    /**
     * visits every token of the values: the values of the declarations, the preludes of the at-rules and their tokens
     * (the arguments of the functions...). the nodes and the selectors are not visited
     */
    Value?:
        | GenericVisitorHandler<Token>
        | {
              /**
               * when the handler is called: {@link WalkerEvent.Enter} (before the other handlers of the token) or
               * {@link WalkerEvent.Leave} (after them)
               */
              type: WalkerEvent;
              /**
               * the function called with the token
               */
              handler: GenericVisitorHandler<Token>;
          }
        | Array<
              | GenericVisitorHandler<Token>
              | {
                    /**
                     * when the handler is called
                     */
                    type: WalkerEvent;
                    /**
                     * the function called with the token
                     */
                    handler: GenericVisitorHandler<Token>;
                }
          >;

}

/**
 * Parsed visitor handlers
 */
interface ParsedVisitorHandlers {
    /**
     * include tokens
     */
    includeTokens: boolean;
    /**
     * all handlers
     */
    allHandlers: Array<
        Map<
            EnumToken | string,
            Array<GenericVisitorAstNodeHandlerMap<any> | Record<string, Array<GenericVisitorAstNodeHandlerMap<any>>>>
        >
    >;
    /**
     * all visitors
     */
    allVisitorsHandlers?: Set<GenericVisitorHandler<Token>> | Set<GenericVisitorHandler<AstNode>>;
    /**
     * pre all visitors
     */
    preAllVisitorsHandlers?: Set<GenericVisitorHandler<Token>> | Set<GenericVisitorHandler<AstNode>>;
    /**
     * post all visitors
     */
    postAllVisitorsHandlers?: Set<GenericVisitorHandler<Token>> | Set<GenericVisitorHandler<AstNode>>;
    /**
     * the visitors of the tokens of the values (`Value`)
     */
    valueVisitorsHandlers?: Set<GenericVisitorHandler<Token>>;
    /**
     * the visitors of the tokens of the values on enter (`Value: {type: WalkerEvent.Enter, handler}`)
     */
    preValueVisitorsHandlers?: Set<GenericVisitorHandler<Token>>;
    /**
     * the visitors of the tokens of the values on leave (`Value: {type: WalkerEvent.Leave, handler}`)
     */
    postValueVisitorsHandlers?: Set<GenericVisitorHandler<Token>>;
}

// the visitor maps list every token type name of EnumToken: a token type added to EnumToken and missing from the maps,
// or a key that is not a token type name, is a type error. the declaration files are checked with `skipLibCheck: false`:
// `tsc --ignoreConfig --noEmit --skipLibCheck false --strict --target esnext --module nodenext --moduleResolution nodenext
// --allowImportingTsExtensions src/@types/visitor.d.ts`
/**
 * a compile time check: a type error when a key is missing or unknown
 *
 * @hidden
 */
type ExactKeys<T extends never> = T;
/**
 * check the keys of {@link VisitorSyncTokenMap}: the names of the token types
 *
 * @hidden
 */
type CheckVisitorSyncTokenMap = ExactKeys<
    | Exclude<keyof typeof EnumToken, keyof VisitorSyncTokenMap>
    | Exclude<keyof VisitorSyncTokenMap, keyof typeof EnumToken>
>;
/**
 * check the keys of {@link VisitorTokenMap}: the names of the token types
 *
 * @hidden
 */
type CheckVisitorTokenMap = ExactKeys<
    | Exclude<keyof typeof EnumToken, keyof VisitorTokenMap>
    | Exclude<keyof VisitorTokenMap, keyof typeof EnumToken>
>;

/**
 * property list options
 */
export declare interface PropertyListOptions {
    /**
     * the declarations whose duplicates are kept when {@link Features.REMOVE_DUPLICATE_DECLARATIONS} is enabled
     */
    preserveDeclarations?: string | string[];
    /**
     * the properties whose duplicate declarations are kept (a string or an array of strings). the duplicate declarations
     * are removed with {@link Features.REMOVE_DUPLICATE_DECLARATIONS}
     *
     * @deprecated `true` and `false` are deprecated: use {@link features} with
     * {@link Features.REMOVE_DUPLICATE_DECLARATIONS}. a string or an array of strings is not deprecated
     */
    removeDuplicateDeclarations?: boolean | string | string[];
    /**
     * the features, see {@link Features}: the shorthands are computed with
     * {@link Features.COMPUTE_SHORTHAND}
     */
    features?: Features;
    /**
     * compute shorthand
     * @deprecated use {@link Features.COMPUTE_SHORTHAND}
     */
    computeShorthand?: boolean;
    /**
     * the declarations are minified: the values that are the equivalent values of another token type are replaced
     * when they are not longer (`opacity: 50%` is `opacity: .5`)
     */
    minify?: boolean;
}

/**
 * parse info
 */
export declare interface ParseInfo {
    /**
     * the code units of the css, read by the tokenizer: the bytes of an ascii or utf-8 css (see {@link utf8}), the
     * utf-16 code units otherwise
     */
    codes: Uint8Array | Uint16Array;

    /**
     * the number of code units: the length of a typed array is a getter
     */
    length: number;

    /**
     * the code units are the utf-8 bytes of a css that is not ascii (the text of the css), null otherwise: the
     * offsets of the tokens are byte offsets
     */
    utf8: Utf8Text | null;

    /**
     * Source file
     * @ignore
     */
    source: SourceFile;

    /**
     * last token position
     */
    position: number;

    /**
     * current parsing position
     */
    currentPosition: number;

    /**
     * offset
     */
    offset: number;

    /**
     * tokenizing time
     */
    time: number;
}

/**
 * feature walk mode
 *
 * @private
 */
declare enum FeatureWalkMode {
    /**
     * pre process
     */
    Pre = 1,
    /**
     * post process
     */
    Post = 2
}

/**
 * response type
 */
declare enum ResponseType {
    /**
     * return text
     */
    Text = 0,
    /**
     * return a readable stream
     */
    ReadableStream = 1,
    /**
     * return an arraybuffer
     */
    ArrayBuffer = 2,
    /**
     * return a json object
     */
    JSON = 3
}

/**
 * the values of token types that are the equivalent values of another token type, by token type name (see
 * {@link EnumToken}): `{"Perc": {"typ": "Number"}}`, `opacity: 50%` is `opacity: .5`
 */
type RemapUnitsType = Partial<
    Record<
        keyof typeof EnumToken,
        {
            /**
             * the token type of the equivalent value, by name (see {@link EnumToken})
             */
            typ: keyof typeof EnumToken;
            /**
             * the value is the equivalent value: `50%` is `50`. a percentage is divided by 100 otherwise, `50%` is
             * `.5`
             */
            keepValue?: boolean;
        }
    >
>;

/**
 * shorthand property type
 */
interface PropertyType {
    /**
     * shorthand name
     */
    shorthand: string;
}

/**
 * single property
 */
interface SinglePropertyType {
    /**
     * keyof shorthand property type
     */
    typ: keyof typeof EnumToken;
    /**
     * value
     */
    val: string | number;
}

/**
 * shorthand property map
 */
interface SinglePropertyTypeMapping {
    /**
     * shorthand pattern
     */
    pattern?: string[][];
    /**
     * shorthand mappings
     */
    mapping?: Record<string, SinglePropertyType>;
    /**
     * the lengths whose unit is a key are converted to the token type of the value: `{"px": {"typ": "Number"}}`,
     * `stroke-width: 2px` is `stroke-width: 2`
     */
    units?: Record<
        string,
        {
            /**
             * the token type the length is converted to, by name (see {@link EnumToken}): `Number`
             */
            typ: keyof typeof EnumToken;
        }
    >;
    /**
     * the values of a token type that are the equivalent values of another token type, by token type name (see
     * {@link EnumToken}): `{"Perc": {"typ": "Number"}}`, `opacity: 50%` is `opacity: .5`. generated by scripts/shorthand.ts from
     * the computed values of the specifications
     */
    remapUnits?: RemapUnitsType;
    /**
     * the token types whose zero keeps its unit, by token type name (see {@link EnumToken}): `["Perc"]`,
     * `flex-basis: 0%` is not `flex-basis: 0`
     */
    keepZeroUnit?: (keyof typeof EnumToken)[];
}
/**
 * shorthand configuration
 */
interface ShorthandPropertyType {
    /**
     * shorthand name
     */
    shorthand: string;
    /**
     * mapped shorthand property
     */
    map?: string;
    /**
     * property names
     */
    properties: string[];
    /**
     * property types
     */
    types: string[];
    /**
     * allow multiple values
     */
    multiple: boolean;
    /**
     * values separator
     */
    separator: {
        /**
         * token type
         */
        typ: keyof typeof EnumToken;
        /**
         * token value
         */
        val: string;
    };
    /**
     * value separator
     */
    valueSeparator?: {
        /**
         * token type
         */
        typ: keyof typeof EnumToken;
        /**
         * token value
         */
        val: string;
    };
    /**
     * the values of a token type that are the equivalent values of another token type, by token type name (see
     * {@link EnumToken}): `{"Perc": {"typ": "Number"}}`. generated by scripts/shorthand.ts, applied when the declarations are
     * minified
     */
    remapUnits?: RemapUnitsType;
    /**
     * the token types whose zero keeps its unit, by token type name (see {@link EnumToken}): `["Perc"]`,
     * `flex-basis: 0%` is not `flex-basis: 0`
     */
    keepZeroUnit?: (keyof typeof EnumToken)[];
    /**
     * keywords
     */
    keywords: string[];
    /**
     * the keywords that precede a value and are a part of it: the value of a property is the keyword and the value
     * that follows it. `auto` in `contain-intrinsic-size: auto 100px none` (`contain-intrinsic-width: auto 100px;
     * contain-intrinsic-height: none`)
     */
    modifiers?: string[];
}

/**
 * shorthand property set. a set of identical properties such as `margin`
 */
interface PropertySetType {
    /**
     * shorthand property definition
     */
    [key: string]: PropertyType | ShorthandPropertyType;
}

/**
 * mapped shorthand property. a set of different properties such as `font`
 */
interface PropertyMapType {
    /**
     * default values
     */
    default: string[];
    /**
     * property types
     */
    types: string[];
    /**
     * keywords
     */
    keywords: string[];
    /**
     * required
     */
    required?: boolean;
    /**
     * the value is rendered when it is the initial value: the syntax of the shorthand requires it
     * (`scroll-timeline: none x` is not `scroll-timeline: x`)
     */
    keepDefault?: boolean;
    /**
     * the value of an omitted value is the value of this longhand when it is a custom identifier, the initial value
     * otherwise (`grid-area: a / b` is `grid-area: a / b / a / b`)
     */
    implied?: string;
    /**
     * the value of an omitted value is the modifier of the `implied` longhand followed by this value when the value of
     * the `implied` longhand starts with a modifier (`animation-range: entry 10%` is `animation-range: entry 10% entry
     * 100%`), the initial value otherwise
     */
    impliedValue?: string;
    /**
     * the keywords that precede a value and are a part of it: the value is a modifier followed by an optional value of
     * the types of the property (`entry 10%` in `animation-range: entry 10% exit`)
     */
    modifiers?: string[];
    /**
     * the keywords that a value of a longhand declaration contains to be merged into the shorthand: the browsers add
     * `fill` to the slice of `-webkit-mask-box-image` (`-webkit-mask-box-image: url(a.png) 30` is
     * `-webkit-mask-box-image-slice: 30 fill`), the browsers that do not implement `font-synthesis-position` ignore a
     * value of `font-synthesis` that contains `position`
     */
    requires?: string[];
    /**
     * the longhand is reset by the shorthand, its values are not values of the shorthand: the longhands are merged when
     * it is its initial value (`font` resets `font-variant-ligatures`)
     */
    reset?: boolean;
    /**
     * the keywords that are the whole value of the shorthand: `none` in `font-variant: none`
     */
    exclusive?: string[];
    /**
     * the keyword of the value in the shorthand: the keyword sets the first keyword of the longhand, the longhand is
     * its default value when the keyword is omitted (`font-synthesis: weight` is `font-synthesis-weight: auto;
     * font-synthesis-style: none`)
     */
    flag?: string;
    /**
     * the values are written after the values of another longhand, one after each value: the size of a row follows its
     * string (`grid-template: 'a' 10px 'b' 20px`). the line names are written where they are, the values of the other
     * longhand without a value follow. the other longhand is omitted when it is its initial value
     */
    interleave?: {
        /**
         * the other longhand
         */
        with: string;
        /**
         * the functions that are not values of an interleaved value: `repeat`
         */
        exclude?: string[];
    };
    /**
     * the value precedes the value of this longhand: it is not matched once the value of this longhand is matched
     * (`offset-position` precedes `offset-path`, `font-weight` precedes `font-size`)
     */
    before?: string;
    /**
     * the value follows the value of this longhand: it is matched once the value of this longhand is matched, and the
     * value of this longhand is written when it is written (`offset-distance` follows `offset-path`)
     */
    after?: string;
    /**
     * the value is a value of the last item of a list (`background-color`)
     */
    final?: boolean;
    /**
     * the values are the values of the sides: the values that repeat the other sides are omitted (`30 30 30 30` is
     * `30`). the keywords of the list are not sides (`fill`)
     */
    box?: boolean | string[];
    /**
     * allow multiple values
     */
    multiple?: boolean;
    /**
     * property has a prefix
     */
    prefix?: {
        /**
         * token type
         */
        typ: keyof typeof EnumToken;
        /**
         * token value
         */
        val: string;
    };
    /**
     * previous property
     */
    previous?: string;
    /**
     * separator
     */
    separator?: {
        /**
         * token type
         */
        typ: keyof typeof EnumToken;
    };
    /**
     * property constraints
     */
    constraints?: {
        /**
         * property constraints
         */
        [key: string]: {
            /**
             * property constraints
             */
            [key: string]: any;
        };
    };
    /**
     * values mapping
     */
    mapping?: Record<string, string>;
    /**
     * the values of a token type that are the equivalent values of another token type, by token type name (see
     * {@link EnumToken}): `{"Perc": {"typ": "Number"}}`. generated by scripts/shorthand.ts, applied when the declarations are
     * minified
     */
    remapUnits?: RemapUnitsType;
    /**
     * the token types whose zero keeps its unit, by token type name (see {@link EnumToken}): `["Perc"]`,
     * `flex-basis: 0%` is not `flex-basis: 0`
     */
    keepZeroUnit?: (keyof typeof EnumToken)[];
}

/**
 * mapped shorthand definition
 */
interface ShorthandMapType {
    /**
     * shorthand name
     */
    shorthand: string;
    /**
     * shorthand pattern
     */
    pattern: string;
    /**
     * shorthand keywords
     */
    keywords: string[];
    /**
     * default values
     */
    default: string[];
    /**
     * values mapping
     */
    mapping?: Record<string, string>;
    /**
     * allow multiple values
     */
    multiple?: boolean;
    /**
     * shorthand values separator
     */
    separator?: {
        /**
         * token type
         */
        typ: keyof typeof EnumToken;
        /**
         * token value
         */
        val?: string;
    };
    /**
     * shorthand property sets
     */
    set?: Record<string, string[]>;

    /**
     * the longhand whose number of items is the number of items of a list: the first longhand of the pattern by
     * default
     */
    coordinator?: string;

    /**
     * the start and the end lines of a grid placement: an end line `span 1` is `auto`
     */
    spans?: [string, string][];

    /**
     * shorthand properties
     */
    properties: {
        /**
         * shorthand properties
         */
        [property: string]: PropertyMapType;
    };
}

/**
 * shorthand properties
 */
interface ShorthandProperties {
    /**
     * parent shorthand: `grid-row-start` is merged into `grid-area`
     */
    map?: string;
    /**
     * property types
     */
    types: EnumToken[];
    /**
     * default values
     */
    default: string[];
    /**
     * keywords
     */
    keywords: string[];
    /**
     * required
     */
    required?: boolean;
    /**
     * the value is rendered when it is the initial value: the syntax of the shorthand requires it
     * (`scroll-timeline: none x` is not `scroll-timeline: x`)
     */
    keepDefault?: boolean;
    /**
     * the value of an omitted value is the value of this longhand when it is a custom identifier, the initial value
     * otherwise (`grid-area: a / b` is `grid-area: a / b / a / b`)
     */
    implied?: string;
    /**
     * the value of an omitted value is the modifier of the `implied` longhand followed by this value when the value of
     * the `implied` longhand starts with a modifier (`animation-range: entry 10%` is `animation-range: entry 10% entry
     * 100%`), the initial value otherwise
     */
    impliedValue?: string;
    /**
     * the keywords that precede a value and are a part of it: the value is a modifier followed by an optional value of
     * the types of the property (`entry 10%` in `animation-range: entry 10% exit`)
     */
    modifiers?: string[];
    /**
     * the keywords that a value of a longhand declaration contains to be merged into the shorthand: the browsers add
     * `fill` to the slice of `-webkit-mask-box-image` (`-webkit-mask-box-image: url(a.png) 30` is
     * `-webkit-mask-box-image-slice: 30 fill`), the browsers that do not implement `font-synthesis-position` ignore a
     * value of `font-synthesis` that contains `position`
     */
    requires?: string[];
    /**
     * the longhand is reset by the shorthand, its values are not values of the shorthand: the longhands are merged when
     * it is its initial value (`font` resets `font-variant-ligatures`)
     */
    reset?: boolean;
    /**
     * the keywords that are the whole value of the shorthand: `none` in `font-variant: none`
     */
    exclusive?: string[];
    /**
     * the keyword of the value in the shorthand: the keyword sets the first keyword of the longhand, the longhand is
     * its default value when the keyword is omitted (`font-synthesis: weight` is `font-synthesis-weight: auto;
     * font-synthesis-style: none`)
     */
    flag?: string;
    /**
     * the values are written after the values of another longhand, one after each value: the size of a row follows its
     * string (`grid-template: 'a' 10px 'b' 20px`). the line names are written where they are, the values of the other
     * longhand without a value follow. the other longhand is omitted when it is its initial value
     */
    interleave?: {
        /**
         * the other longhand
         */
        with: string;
        /**
         * the functions that are not values of an interleaved value: `repeat`
         */
        exclude?: string[];
    };
    /**
     * the value precedes the value of this longhand: it is not matched once the value of this longhand is matched
     * (`offset-position` precedes `offset-path`, `font-weight` precedes `font-size`)
     */
    before?: string;
    /**
     * the value follows the value of this longhand: it is matched once the value of this longhand is matched, and the
     * value of this longhand is written when it is written (`offset-distance` follows `offset-path`)
     */
    after?: string;
    /**
     * the value is a value of the last item of a list (`background-color`)
     */
    final?: boolean;
    /**
     * the values are the values of the sides: the values that repeat the other sides are omitted (`30 30 30 30` is
     * `30`). the keywords of the list are not sides (`fill`)
     */
    box?: boolean | string[];
    /**
     * allow multiple values
     */
    multiple?: boolean;
    /**
     * propery constraints
     */
    constraints?: Array<any>;
    /**
     * values mapping
     */
    mapping?: {
        /**
         * values mapping
         */
        [key: string]: any;
    };
    /**
     * property validation
     */
    validation?: {
        /**
         * property validation
         */
        [key: string]: any;
    };
    /**
     * property has a prefix
     */
    prefix?: string;
}

/**
 * shorthand definition
 */
interface ShorthandDef {
    /**
     * shorthand name
     */
    shorthand: string;
    /**
     * parent shorthand: `grid-row` is merged into `grid-area`
     */
    map?: string;
    /**
     * shorthand pattern
     */
    pattern: string;
    /**
     * shorthand keywords
     */
    keywords: string;
    /**
     * default values
     */
    defaults: string[];
    /**
     * allow multiple values
     */
    multiple?: boolean;
    /**
     * values separator
     */
    separator?: string;
}

/**
 * shorthand type
 */
interface ShorthandType {
    /**
     * shorthand name
     */
    shorthand: string;
    /**
     * shorthand properties
     */
    properties: ShorthandProperties;
}

/**
 * node walker options of {@link AstArena.walk}
 */
export declare interface WalkerOptions {
    /**
     * walk in reverse
     */
    reverse?: boolean;

    /**
     * traverse node children
     */
    children?: boolean;

    /**
     * Traverse node value tokens. If false, only traverse node children
     */
    attributes?: boolean;
    /**
     * filter function to control the walk
     */
    filter?: WalkerFilter | null;
}

/**
 * node walker option, see {@link WalkerOptionEnum}
 */
export declare type WalkerOption = WalkerOptionEnum | null | undefined | void;

/**
 * filter of {@link AstArena.walk}, called for every node. the parent of the node is `arena.getParent(node)`.
 *
 * returned value:
 * - {@link WalkerOptionEnum.Ignore}: ignore this node and its children
 * - {@link WalkerOptionEnum.Stop}: stop walking the tree
 * - {@link WalkerOptionEnum.Children}: walk the children and ignore the current node
 * - {@link WalkerOptionEnum.IgnoreChildren}: walk the node and ignore children
 */
export declare type WalkerFilter = (arena: AstArena, node: AstNode | Token) => WalkerOption;

/**
 * filter of {@link AstArena.walkValues}, called for every token. the parent of the token is
 * `arena.getValueParent(token)`.
 *
 * returned value:
 * - {@link WalkerOptionEnum.Ignore}: ignore this token and its children
 * - {@link WalkerOptionEnum.Stop}: stop walking the tokens
 * - {@link WalkerOptionEnum.IgnoreChildren}: walk the token and ignore its children
 * - an array of token ids: the tokens are walked next
 */
export declare type WalkerValueFilter = (
    arena: AstArena,
    token: Token,
    event: WalkerEvent,
) => WalkerOption | Token[];

/**
 * options of {@link AstArena.walkValues}
 */
export declare interface WalkerValueOptions {
    /**
     * events the filter is called for. defaults to {@link WalkerEvent.Enter}
     */
    event?: WalkerEvent;
    /**
     * filter function
     */
    fn?: WalkerValueFilter | null;
    /**
     * the filter is only called for the tokens of this type, these types, or the tokens accepted by this function
     */
    type?: EnumToken | EnumToken[] | ((arena: AstArena, token: Token) => boolean) | null;
}

/**
 * Render result.
 *
 * The generated css is stored as UTF-8 bytes in {@link RenderResult.write}: it can be written to a file or sent over
 * the network as is. {@link RenderResult.code} decodes the bytes the first time it is read, the string is kept.
 *
 * ```ts
 * import {parseSync, render} from '@tbela99/css-parser';
 * import {writeFile} from 'node:fs/promises';
 *
 * const parseResult = parseSync('.a { color: red }');
 * const result = render(parseResult.arena, parseResult.ast);
 *
 * // bytes, no string conversion
 * await writeFile('out.css', result.write);
 *
 * // string, decoded once
 * console.log(result.code);
 * ```
 */
declare class RenderResult {
    #private;
    /**
     * An instance is kept alive: the hidden class of the instances would otherwise be collected by a full garbage
     * collection when no instance is alive, and the optimized code that depends on it discarded (deoptimized)
     *
     * @internal
     */
    static readonly shape: RenderResult;
    /**
     * Rendered CSS, encoded as UTF-8, for use in I/O without utf-8 decoding overhead: Use it to write the css to a file or to
     * the network, or to send it to another thread without a copy:
     *
     * ```ts
     * self.postMessage(result.write, [result.write.buffer]);
     * // new Response(result.write)
     * ```
     *
     * It is a view of the first bytes of a larger buffer (`write.buffer`): without a transfer, `postMessage()` copies
     * the whole buffer, send `write.slice()` to copy only the css. See
     * [Zero copy between threads](../../files/usage.md#zero-copy-between-threads).
     */
    write: Uint8Array;
    /**
     * Render errors
     */
    errors: ErrorDescription[];
    /**
     * Render stats
     */
    stats: RenderResultStats;
    /**
     * Source map
     */
    map?: SourceMap;
    /**
     * create a render result
     * @param write rendered css, encoded as UTF-8
     * @param errors
     * @param stats
     * @param map
     * @param codeLength length of the decoded css (`code.length`), computed when it is not provided
     */
    constructor(write: Uint8Array, errors: ErrorDescription[], stats: RenderResultStats, map?: SourceMap, codeLength?: number);
    /**
     * length of the rendered css once decoded (`result.code.length`), without decoding it
     * @param result
     *
     * @internal
     */
    static codeLength(result: RenderResult): number;
    /**
     * Rendered CSS. The bytes of {@link RenderResult.write} are decoded the first time the property is read, the
     * string is kept for the next reads: no string is created when it is not read.
     *
     * It is a getter, not a property of the object: `postMessage()` and `structuredClone()` do not send it, and it is
     * an empty string when it is read for the first time after {@link RenderResult.write} was transferred.
     */
    get code(): string;
    /**
     * JSON representation: the css is serialized as a string, the bytes are not serialized
     */
    toJSON(): Record<string, any>;
}
/**
 * Transform result: the parse result and the render result
 */
declare class TransformResult extends RenderResult {
    /**
     * An instance is kept alive: the hidden class of the instances would otherwise be collected by a full garbage
     * collection when no instance is alive, and the optimized code that depends on it discarded (deoptimized)
     *
     * @internal
     */
    static readonly shape: TransformResult;
    /**
     * Parsed ast tree: the id of the stylesheet node in {@link TransformResult.arena}
     */
    ast: AstStyleSheet;
    /**
     * arena the ast nodes are stored in
     */
    arena: AstArena;
    /**
     * Transform stats
     */
    stats: TransformResultStats;
    /**
     * CSS module mapping
     */
    mapping?: Record<string, string>;
    /**
     * CSS module variables
     * @private
     */
    cssModuleVariables?: Record<string, AstArenaNode>;
    /**
     * css module import mapping
     * @private
     */
    importMapping?: Record<string, Record<string, string>>;
    /**
     * CSS module reverse mapping
     * @private
     */
    revMapping?: Record<string, string>;
    /**
     * create a transform result from the parse result and the render result
     * @param parseResult
     * @param renderResult
     * @param stats
     */
    constructor(parseResult: ParseResult, renderResult: RenderResult, stats: TransformResultStats);
}

/**
 * Error description
 */
export declare interface ErrorDescription {
    /**
     *  Drop rule or declaration
     */

    action: "drop" | "ignore";
    /**
     * Error message
     */
    message: string;
    /**
     * Syntax error description
     */
    syntax?: string | ValidationToken | null;
    /**
     * Error node
     */
    node?: Token | AstNode | null;
    /**
     * Error location
     */
    location?: [string | null, number, number];
    /**
     * Error object
     */
    error?: Error;
    /**
     * Raw tokens
     */
    rawTokens?: TokenizeResult[];
}

/**
 * CSS validation options
 */
interface ValidationOptions {
    /**
     * Nested rule context
     * @private
     */
    nestedRule?: boolean;

    /**
     * the validation of the declarations. the selectors and the at-rule preludes are always validated, whatever the
     * value of `validation`
     *
     * - `false` (default): a declaration is validated only when it is used to compute a shorthand or to remove a
     *   duplicate. a declaration that fails the validation is preserved, marked `EnumAstNodeStatus.ValidationFailed`,
     *   it is not reported
     * - `true`: every declaration is validated, a declaration that fails the validation is reported. it is preserved
     *   and marked `EnumAstNodeStatus.ValidationFailed` when {@link lenient} is `true` (the default), dropped and
     *   marked `EnumAstNodeStatus.Invalid` when {@link lenient} is `false`
     *
     * | | `lenient: true` (default) | `lenient: false` |
     * |---|---|---|
     * | `validation: false` (default) | preserved, not reported | preserved, not reported |
     * | `validation: true` | preserved (`ValidationFailed`), reported | dropped (`Invalid`), reported |
     *
     * only the declarations that are validated are merged ({@link Features.COMPUTE_SHORTHAND}): the longhands and the
     * shorthands are validated before they are merged, whatever the value of `validation`. a declaration that fails the
     * validation, or that cannot be validated (`margin-top: var(--a)`), is never merged, the shorthand stays valid.
     *
     * a declaration that fails the validation never replaces a valid declaration: `color: #321; color: foo(1)` is
     * `color: #321; color: foo(1)` with `validation: false`, `color: #321` with `validation: true` and `lenient: false`.
     * a valid declaration replaces the declarations of the same property that precede it, valid or not:
     * `color: foo(1); color: red` is `color: red`.
     *
     * the custom properties are never dropped by the validation, whatever the values of `validation` and
     * {@link lenient}. the malformed nodes (`calc(1px +)`, a custom property included), the bad tokens and the
     * statements that are not parsed are always dropped, unless a visitor or an `invalid` event handler (see
     * {@link events}) changes their state.
     *
     * enabling the validation has a performance impact: every declaration is matched against the syntax of its
     * property when it is parsed.
     */
    validation?: boolean;

    /**
     * the handling of the unknown nodes, whatever the value of `validation`: the declarations and the at-rules that have
     * no syntax definition, the rules whose selector contains an unknown pseudo class or pseudo element, and the
     * declarations and the at-rules whose value or prelude contains a dimension with an unknown unit (`10foo`)
     *
     * - `true` (default): the unknown nodes are preserved (`foo: #333`, `@unknown {}`, `b:foo {}`, `width: 10foo`,
     *   `@media (width > 10foo) {}`), marked `EnumAstNodeStatus.Unknown`. an unknown at-rule is reported with the
     *   action `ignore`
     * - `false`: the unknown nodes are dropped, an error is reported. a rule is dropped when its selector contains an
     *   unknown pseudo: `.a, b:foo {}`
     *
     * with `validation: true`, a declaration that fails the validation is preserved (`EnumAstNodeStatus.ValidationFailed`)
     * when `lenient` is `true`, dropped (`EnumAstNodeStatus.Invalid`) when it is `false`, see {@link validation}.
     *
     * the known pseudo classes and pseudo elements are listed in the selectors of the syntax definitions. the invalid
     * selectors (`.a..b`, `.a > > .b`) and the malformed nodes are always dropped, the custom properties that are not
     * malformed are never dropped.
     */
    lenient?: boolean;

    /**
     * the handlers of the parser events, see {@link ParserEvents}
     */
    events?: ParserEvents;

    /**
     * Is optional
     *
     * @private
     */
    isOptional?: boolean | null;

    /**
     * Is repeatable
     *
     * @private
     */
    isRepeatable?: boolean | null;

    /**
     * Is list
     *
     * @private
     */
    isList?: boolean | null;

    /**
     * Occurence
     *
     * @private
     */
    occurrence?: boolean | null;

    /**
     * At least once
     *
     * @private
     */
    atLeastOnce?: boolean | null;
}

/**
 * Minify options
 */
interface MinifyOptions {
    /**
     * Enable minification
     */
    minify?: boolean;

    /**
     * enable ast minification
     *
     * @deprecated use {@link ParserOptions.features} with {@link Features.MINIFY_AST}. the ast is minified only with
     * `minify: true`
     */
    minifyAST?: boolean;
    
    /**
     * Parse color tokens
     */
    parseColor?: boolean;
    /**
     * Generate nested rules. `false` expands the nested rules, like {@link Features.EXPAND_NESTING_RULES}
     *
     * @deprecated use {@link ParserOptions.features}: `nestingRules: false` is {@link Features.EXPAND_NESTING_RULES},
     * `nestingRules: true` is the default ({@link Features.DEFAULT})
     */
    nestingRules?: boolean;
    /**
     * Merge the adjacent rules ({@link MergeRulesEnum}, `true` is a shortcut for {@link MergeRulesEnum.All}, `false`
     * for {@link MergeRulesEnum.None}).
     *
     * - {@link MergeRulesEnum.All}: the rules that share declarations are merged when the output is smaller
     * - {@link MergeRulesEnum.Identical}: only the rules that have the same declarations are merged, the size of the
     *   output is not computed: `.a{color:red}.b{color:red}` is merged into `.a,.b{color:red}`
     * - {@link MergeRulesEnum.None}: the rules that have different selectors are not merged
     *
     * The default is {@link MergeRulesEnum.All} when the ast is minified, {@link MergeRulesEnum.None} otherwise. With
     * `minify: false`, {@link MergeRulesEnum.Identical} and {@link MergeRulesEnum.All} merge the rules without
     * minifying the ast: the adjacent rules and keyframes rules that have the same selector and the adjacent at-rules
     * that have the same prelude are merged (`@font-face` is not merged), the last `@keyframes` of a name is kept, the
     * rules that have different selectors are merged as above. The other minifications are not applied.
     *
     * ```ts
     * import {transformSync, MergeRulesEnum} from '@tbela99/css-parser';
     *
     * const css = `.a { color: red } .b { color: red }`;
     *
     * // the adjacent rules that have the same declarations are merged, the ast is not minified
     * const result = transformSync(css, {minify: false, mergeRules: MergeRulesEnum.Identical});
     * ```
     */
    mergeRules?: boolean | MergeRulesEnum;
    /**
     * the mode of the parser, {@link ParseMode.DEFAULT} when it is not set. the modes are exclusive: when the flags are
     * combined, {@link ParseMode.DEFAULT} wins over the other modes and {@link ParseMode.FAST} wins over the skip modes
     * ({@link ParseMode.WHITE_SPACE}). {@link ParseMode.PARSE_VALUES} and {@link ParseMode.PARSE_PRELUDES_AND_SELECTORS}
     * parse what a skip mode skips, without validation nor minification. a value that is not a combination of the flags
     * is reported as a warning, {@link ParseMode.DEFAULT} is used
     *
     * ```ts
     * import {transformSync, ParseMode} from '@tbela99/css-parser';
     *
     * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
     *
     * const result = transformSync(css, {mode: ParseMode.FAST});
     * ```
     */
    mode?: ParseMode;
    /**
     * @deprecated use {@link ParserOptions.mode} with {@link ParseMode.FAST}. `fastMode: true` is
     * `mode: ParseMode.FAST`, `fastMode: false` is `mode: ParseMode.DEFAULT`. {@link ParserOptions.mode} takes
     * precedence when both are set
     *
     * Fast mode: the ast is not minified, the duplicate declarations of a rule are dropped while it is parsed, the
     * rules are not merged and the values are minified when they are rendered. The output is larger and the minification is faster. It sets the default value of these options, an option given
     * explicitly takes precedence:
     *
     * ```ts
     * {
     *     minify: false,
     *     mergeRules: MergeRulesEnum.None,
     * }
     * ```
     *
     * ```ts
     * import {transformSync} from '@tbela99/css-parser';
     *
     * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
     *
     * const result = transformSync(css, {fastMode: true});
     * ```
     */
    fastMode?: boolean;
    /**
     * Remove duplicate declarations from the same rule. {@link preserveDeclarations} keeps the declarations of the listed properties when
     * {@link Features.REMOVE_DUPLICATE_DECLARATIONS} is enabled.
     *
     *
     * ```ts
     * import {transform} from '@tbela99/css-parser';
     *
     * const css = `
     *
     * .table {
     *
     *     width: 100%;
     *     width: calc(100% + 40px);
     *     margin-left: 20px;
     *     margin-left: min(100% , 20px)
     * }
     *
     * `;
     * const result = await transform(css, {
     *
     *     beautify: true,
     *     validation: true,
     *     preserveDeclarations: ['width']
     * }
     * );
     *
     * console.log(result.code);
     * ```
     *
     * the duplicate declarations are removed with {@link Features.REMOVE_DUPLICATE_DECLARATIONS}, set by default.
     * {@link preserveDeclarations} lists the properties whose duplicate declarations are kept. the boolean values of
     * `removeDuplicateDeclarations` are deprecated; its string and array values remain supported.
     *
     * @deprecated `true` and `false` are deprecated: use {@link ParserOptions.features} with
     * {@link Features.REMOVE_DUPLICATE_DECLARATIONS}. a string or an array of strings is not deprecated
     */
    removeDuplicateDeclarations?: boolean | string | string[];
    /**
     * Preserve every declaration of the provided properties when duplicate removal is enabled.
     *
     * ```ts
     * import {transformSync} from '@tbela99/css-parser';
     *
     * const result = transformSync('.a { color: red; color: blue; width: 1px; width: 2px }', {
     *     preserveDeclarations: ['color']
     * });
     * // .a{color:red;color:blue;width:2px}
     * ```
     */
    preserveDeclarations?: string | string[];
    /**
     * Compute shorthand properties
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.COMPUTE_SHORTHAND}
     */
    computeShorthand?: boolean;
    /**
     * Compute css transform functions
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.COMPUTE_TRANSFORM}
     */
    computeTransform?: boolean;
    /**
     * Compute css math functions
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.COMPUTE_CALC_EXPRESSION}
     */
    computeCalcExpression?: boolean;
    /**
     * Inline css variables
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.INLINE_CSS_VARIABLES}
     */
    inlineCssVariables?: boolean;
    /**
     * Optimize the selectors: remove the redundant selectors, factor the selectors with `:is()`
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.OPTIMIZE_SELECTORS}
     */
    optimizeSelectors?: boolean;
    /**
     * Evaluate css mixins and custom functions: the `@apply` rules are replaced by the body of the mixin they reference,
     * the private variables (`@private`, mixin arguments and the custom properties of the rule) are substituted.
     * the custom function calls (`--fn(1px)`) are replaced by the result of the function.
     * see https://drafts.csswg.org/css-mixins-1/
     *
     * ```ts
     * import {transform, Features} from '@tbela99/css-parser';
     *
     * const css = `
     * @mixin --only-descs(--arg) {
     *   color: var(--arg);
     *   & * { color: var(--arg, red); }
     * }
     * .foo {
     *   @apply --only-descs(green);
     * }
     * `;
     *
     * const result = await transform(css, {
     *     features: Features.DEFAULT | Features.MIXINS | Features.EXPAND_NESTING_RULES,
     * });
     *
     * console.log(result.code);
     * // .foo,.foo *{color:green}
     * ```
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.MIXINS}
     */
    evaluateMixins?: boolean;
    /**
     * Keep the mixins and the custom functions once they are evaluated, see {@link Features.MIXINS}.
     * By default, the evaluated mixins and custom functions, and the mixins that are not referenced, are dropped and
     * replaced with a comment
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.KEEP_MIXINS}
     */
    keepMixins?: boolean;
    /**
     * Remove empty ast nodes
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.REMOVE_EMPTY_RULES}
     */
    removeEmpty?: boolean;
    /**
     * Remove css prefix
     *
     * @deprecated use {@link ParserSyncOptions.features} with {@link Features.REMOVE_PREFIXES}
     */
    removePrefix?: boolean;
    /**
     * Define minification passes.
     */
    pass?: number;
}

/**
 * Result of options.load() function call.
 */
export declare type LoadResult =
    | Promise<ReadableStream<Uint8Array>>
    | ReadableStream<Uint8Array>
    | CssInput
    | Promise<CssInput>
    | object;

/**
 * CSS module parser options
 */
export declare interface ModuleSyncOptions {
    /**
     * Use local scope vs global scope
     */
    scoped?: boolean | ModuleScopeEnumOptions;

    /**
     * Module output file path. it is used to generate the scoped name. if not provided, [options.src](../docs/interfaces/node.ParserOptions.html#src) will be used
     */
    filePath?: string;

    /**
     * Generated scope hash length. the default is 5
     */
    hashLength?: number;

    /**
     * The pattern used to generate scoped names. the supported placeholders are:
     * - name: the file base name without the extension
     * - hash: the file path hash
     * - local: the local name
     * - path: the file path
     * - folder: the folder name
     * - ext: the file extension
     *
     * the pattern can optionally have a maximum number of characters:
     * ```
     * pattern: '[local:2]-[hash:5]'
     * ```
     * the hash pattern can take an algorithm, a maximum number of characters or both:
     * ```
     * pattern: '[local]-[hash:base64:5]'
     * ```
     * or
     * ```
     * pattern: '[local]-[hash:5]'
     * ```
     * or
     * ```
     * pattern: '[local]-[hash:sha1]'
     * ```
     *
     * supported hash algorithms are:
     * - base64
     * - hex
     * - base64url
     *
     * ```typescript
     * import {transform} from '@tbela99/css-parser';
     * import type {TransformResult} from '@tbela99/css-parser';
     * const css = `
     * :local(.className) {
     *   background: red;
     *   color: yellow;
     * }
     *
     * :local(.subClass) {
     *   composes: className;
     *   background: blue;
     * }
     * `;
     *
     * const result: TransformResult = await transform(css, {
     *
     *     beautify:true,
     *     module: {
     *         pattern: '[local]-[hash:sha256]'
     *     }
     *
     * });
     *
     * console.log(result.code);
     * ```
     * generated css
     *
     * ```css
     * .className-b629f {
     *  background: red;
     *  color: #ff0
     * }
     * .subClass-a0c35 {
     *  background: blue
     * }
     * ```
     */
    pattern?: string;

    /**
     * optional. function change the case of the scoped name and the class mapping
     *
     * - {@link ModuleCaseTransformEnum.IgnoreCase}: do not change case
     * - {@link ModuleCaseTransformEnum.CamelCase}: camelCase {@link ParseResult.mapping} key name
     * - {@link ModuleCaseTransformEnum.CamelCaseOnly}: camelCase {@link ParseResult.mapping} key name and the scoped class name
     * - {@link ModuleCaseTransformEnum.DashCase}: dashCase {@link ParseResult.mapping} key name
     * - {@link ModuleCaseTransformEnum.DashCaseOnly}: dashCase {@link ParseResult.mapping} key name and the scoped class name
     *
     */
    naming?: ModuleCaseTransformEnum;

    /**
     * Function to generate scoped name
     * @param localName
     * @param filePath
     * @param pattern see {@link ModuleSyncOptions.pattern}
     * @param hashLength
     */
    generateScopedName?: (localName: string, filePath: string, pattern: string, hashLength?: number) => string;
}

/**
 * CSS modules options of the asynchronous functions
 */
export declare interface ModuleAsyncOptions extends Omit<ModuleSyncOptions, "generateScopedName"> {
    /**
     * The pattern used to generate scoped names. the supported placeholders are:
     * - name: the file base name without the extension
     * - hash: the file path hash
     * - local: the local name
     * - path: the file path
     * - folder: the folder name
     * - ext: the file extension
     *
     * the pattern can optionally have a maximum number of characters:
     * ```
     * pattern: '[local:2]-[hash:5]'
     * ```
     * the hash pattern can take an algorithm, a maximum number of characters or both:
     * ```
     * pattern: '[local]-[hash:base64:5]'
     * ```
     * or
     * ```
     * pattern: '[local]-[hash:5]'
     * ```
     * or
     * ```
     * pattern: '[local]-[hash:sha1]'
     * ```
     *
     * supported hash algorithms are:
     * - base64
     * - hex
     * - base64url
     * - sha1
     * - sha256
     * - sha384
     * - sha512
     *
     * ```typescript
     * import {transform} from '@tbela99/css-parser';
     * import type {TransformResult} from '@tbela99/css-parser';
     * const css = `
     * :local(.className) {
     *   background: red;
     *   color: yellow;
     * }
     *
     * :local(.subClass) {
     *   composes: className;
     *   background: blue;
     * }
     * `;
     *
     * const result: TransformResult = await transform(css, {
     *
     *     beautify:true,
     *     module: {
     *         pattern: '[local]-[hash:sha256]'
     *     }
     *
     * });
     *
     * console.log(result.code);
     * ```
     * generated css
     *
     * ```css
     * .className-b629f {
     *  background: red;
     *  color: #ff0
     * }
     * .subClass-a0c35 {
     *  background: blue
     * }
     * ```
     */
    pattern?: string;

    /**
     * Function to generate scoped name
     * @param localName
     * @param filePath
     * @param pattern see {@link ModuleSyncOptions.pattern}
     * @param hashLength
     */
    generateScopedName?: (
        localName: string,
        filePath: string,
        pattern: string,
        hashLength?: number,
    ) => string | Promise<string>;
}

/**
 * Input file options
 */
export declare interface ParseInputFileOptions {
    /**
     * File path or url. the files of an array are parsed in order and merged into one stylesheet
     */
    file: string | string[];
    /**
     * Load file as stream
     */

    asStream?: boolean;
}

/**
 * Input options for string or stream
 */
export declare interface ParseInputOptions {
    /**
     * Input css: an ArrayBuffer or a view of an ArrayBuffer (utf-8, the preferred input), or a string. the inputs of an
     * array are parsed in order and merged into one stylesheet
     */
    input: CssInput | CssInput[];
}
/**
 * Input options for string or stream
 */
export declare interface ParseInputStreamOptions {
    /**
     * Input css: an ArrayBuffer or a view of an ArrayBuffer (utf-8, the preferred input), a string or a stream. the
     * inputs of an array are parsed in order and merged into one stylesheet
     */
    input: CssInput | ReadableStream<Uint8Array> | Array<CssInput | ReadableStream<Uint8Array>>;
}

/**
 * Input options for string or stream
 * @internal
 */
export declare interface ParseSourceOptions {
    /**
     * Source file to be used for sourcemap
     * @internal
     */
    sourcesMap?: Map<number, SourceFile>;
    /**
     * Source file to be used for sourcemap
     * @internal
     */
    source?: SourceFile | null;
    /**
     * Arena the ast nodes are allocated in. Created by the parser when omitted.
     * Nested parses (`@import`) allocate their nodes in the parent arena.
     */
    arena?: AstArena;
    /**
     * the inputs that follow the first input: they are parsed in order and merged into the stylesheet
     * @internal
     */
    inputs?: MergedInput[];
    /**
     * the files being imported, from the stylesheet to the file being parsed: they detect the circular imports
     * @internal
     */
    importChain?: string[];
    /**
     * the last node of the stylesheet before the input being parsed: the inputs of an array are parsed into the same
     * stylesheet, an `@import` is checked against the beginning of its input
     * @internal
     */
    inputStart?: number;
}

/**
 * an input merged into the stylesheet, see {@link ParseInputOptions.input} and {@link ParseInputFileOptions.file}
 * @internal
 */
export declare interface MergedInput {
    /**
     * the css
     */
    stream: CssInput | ReadableStream<Uint8Array>;
    /**
     * the file of the css, resolved against the current directory
     */
    src: string;
}

/**
 * Parser sourcemap options
 */
export declare interface ParserSourceMapOptions {
    /**
     * Generate a source map, `"inline"` appends it to the css as a `sourceMappingURL` comment. used by `render()`,
     * `transform()` and `transformSync()`: `parse()` and `parseSync()` ignore it, they always keep the location of the
     * nodes
     */
    sourcemap?: boolean | "inline";
    /**
     * Input source map: an object, its JSON, a `data:` URL, or the path or the URL of a `.map` file. The path is relative
     * to the working directory. Read with {@link sourcemap} by `render()`, `transform()` and `transformSync()`: `parse()`
     * and `parseSync()` ignore it. The file is loaded by `transform()`, it is ignored by `render()` and `transformSync()`
     */
    inputSourceMap?: SourceMapObject | string;
}

/**
 * Sync parseroptions
 */
export declare interface ParserSyncOptions
    extends
        MinifyOptions,
        ParserSourceMapOptions,
        MinifyFeatureOptions,
        ValidationOptions,
        PropertyListOptions,
        ParseSourceOptions {
    /**
     * Source file to be used for sourcemap
     */
    src?: string;
    /**
     * Remove at-rule charset
     *
     * @deprecated use {@link features} with {@link Features.REMOVE_CHARSET}
     */
    removeCharset?: boolean;
    /**
     * Current working directory
     *
     * @internal
     */
    cwd?: string;
    /**
     * Expand nested rules
     *
     * @deprecated use {@link features} with {@link Features.EXPAND_NESTING_RULES}
     */
    expandNestingRules?: boolean;

    /**
     * Experimental, convert css if() function into legacy syntax.
     *
     * @deprecated use {@link features} with {@link Features.EXPAND_IF_SYNTAX}
     */
    expandIfSyntax?: boolean;

    /**
     * The features of the parser, see {@link Features}: the syntax lowering features (nested rules, `if()`, mixins,
     * vendor prefixes, hdr colors), the minification features (math functions, shorthands, transform functions,
     * css variables, selectors) and the cleanup features (ast minification, empty nodes, `@charset`, duplicate
     * declarations, evaluated mixins). the default is {@link Features.DEFAULT}: the math functions, the shorthands and
     * the transform functions are computed, the selectors are optimized, the ast is minified, the empty nodes, the
     * `@charset` at-rules and the duplicate declarations are removed, the other features are opt-in. a flag is added
     * with `|`, removed with `& ~`. the deprecated options `expandNestingRules`, `nestingRules`, `expandIfSyntax`,
     * `evaluateMixins`, `removePrefix`, `computeCalcExpression`, `computeShorthand`, `computeTransform`,
     * `inlineCssVariables`, `optimizeSelectors`, `minifyAST`, `removeEmpty`, `removeCharset`, `keepMixins` and the
     * boolean values of `removeDuplicateDeclarations` set or clear their flag.
     *
     * {@link Features.LOWER_HDR_COLORS} converts the hdr colors (`jzazbz()`, `jzczhz()`, `ictcp()`,
     * `color(rec2100-pq …)`, `color(rec2100-hlg …)`, `color(rec2100-linear …)`): a copy of each declaration that contains
     * an hdr color is rendered before it, its hdr colors converted to {@link hdrColorType}. the browsers that do not
     * support the hdr colors use the copy. the copy is not inserted in the ast and its colors are not converted by
     * {@link RenderOptions.convertColor}. a `color-mix()` that mixes hdr colors is converted when it is
     * interpolated in an xyz color space: `color-mix(in xyz-d65, jzazbz(.2 .01 -.02), red)`
     *
     * ```ts
     * import {transform, Features} from '@tbela99/css-parser';
     *
     * // every feature but the nested rules, and the fallbacks of the hdr colors: the output keeps the css nesting
     * const result = await transform(`
     * :root { --accent: color(rec2100-pq .58 .58 .58) }
     * .card {
     *     margin: 0 calc(2 * 4px) 0 0;
     *     border-color: var(--accent);
     *     & .title { margin-top: 1px; margin-left: 1px; margin-right: 1px; margin-bottom: 1px }
     * }`, {
     *     features: (Features.ALL | Features.LOWER_HDR_COLORS) & ~Features.EXPAND_NESTING_RULES
     * });
     *
     * console.log(result.code);
     * // .card{margin:0 8px 0 0;border-color:color(xyz .9442113 .99342986 1.08190249);border-color:color(rec2100-pq .58 .58 .58);& .title{margin:1px}}
     * ```
     */
    features?: Features;

    /**
     * reject the malformed input instead of the error recovery of css: the functions, the parentheses, the brackets,
     * the blocks, the rules and the at-rules that are open at the end of the input are not closed, they are dropped
     * with the error `unexpected end of input`. by default, the end of the input closes them:
     * `.a { color: rgb(1 2 3` is `.a { color: rgb(1 2 3) }`
     */
    strict?: boolean;
    /**
     * capture the validation trace: set by the parser when {@link Features.TRACE_VALIDATION} is in {@link features}
     * and `validation` is true, see `arena.getTrace()`
     *
     * @internal
     */
    traceValidation?: boolean;
    /**
     * the skip flags of {@link mode} that apply (see {@link ParseMode.WHITE_SPACE}): set by the parser, without the
     * flags that {@link ParseMode.PARSE_VALUES} and {@link ParseMode.PARSE_PRELUDES_AND_SELECTORS} cancel, 0 when a
     * visitor or css modules need the parsed values
     *
     * @internal
     */
    skip?: number;

    /**
     * The color space of the hdr colors converted by {@link Features.LOWER_HDR_COLORS}. the default is `xyz-d65`
     * ({@link hdrConversionColorType}): the values are not clamped, the colors brighter than the hdr reference white and
     * out of the srgb gamut are kept. the colors converted to srgb (hex, `rgb()`, `hsl()`, `hwb()`) are clamped
     */
    hdrColorType?: ColorType;

    /**
     * Get directory name
     * @param path
     *
     * @private
     */
    dirname?: (path: string) => string;
    /**
     * Resolve urls
     */
    resolveUrls?: boolean;
    /**
     * Url and path resolver
     * @param url
     * @param currentUrl
     * @param currentWorkingDirectory
     *
     */
    resolve?: (
        url: string,
        currentUrl: string,
        currentWorkingDirectory?: string,
    ) => {
        /**
         * Absolute path
         */
        absolute: string;
        /**
         * Relative path
         */
        relative: string;
    };

    /**
     * Node visitor
     * {@link VisitorSyncNodeMap | VisitorSyncNodeMap[]}
     */
    visitor?: GenericVisitorAstNodeSyncHandlerMap<any> | VisitorSyncNodeMap | VisitorSyncNodeMap[];
    /**
     * Abort signal
     *
     * Example: abort after 10 seconds
     * ```ts
     *
     * const result = await parse(cssString, {
     *     signal: AbortSignal.timeout(10000)
     * });
     *
     * ```
     */
    signal?: AbortSignal;
    /**
     * Set parent node
     *
     * @private
     */
    setParent?: boolean;
    /**
     * Rendered size of the nodes, in bytes
     *
     * @private
     */
    cache?: Map<AstNode, number>;

    /**
     * CSS modules options
     */
    module?: boolean | ModuleCaseTransformEnum | ModuleScopeEnumOptions | ModuleSyncOptions;

    /**
     * Tokenizing info
     * @private
     */
    parseInfo?: ParseInfo;
}

/**
 * the handlers of the parser events
 */
export declare interface ParserEvents {
    /**
     * called for each node that is about to be dropped, before it is dropped: the nodes that are invalid, malformed,
     * not parsed, not allowed in their context, or unknown when {@link ParserOptions.lenient} is `false` (see
     * {@link ParseResultStats.droppedNodes}). the node is still in the tree, its errors are read with
     * `arena.getErrors(node)` and its original text with `arena.text(node)`.
     *
     * return a state of {@link EnumAstNodeStatus} to replace the state of the node, `null` (or nothing) to keep it.
     * the node is dropped when its new state is still a dropped state: return `EnumAstNodeStatus.ValidationFailed`
     * (or `EnumAstNodeStatus.Validated`) to keep it
     *
     * ```ts
     * import { transform, EnumAstNodeStatus, EnumToken } from "@tbela99/css-parser";
     *
     * // keep the declarations of the unknown properties
     * const result = await transform(`.a { foo: bar; color: red }`, {
     *     lenient: false,
     *     events: {
     *         invalid: (arena, node) =>
     *             arena.getType(node) === EnumToken.DeclarationNodeType ? EnumAstNodeStatus.ValidationFailed : null,
     *     },
     * });
     *
     * // .a{foo:bar;color:red}
     * ```
     *
     * @param arena the arena of the parse
     * @param node the node that is about to be dropped
     */
    invalid?: (arena: AstArena, node: AstNode) => EnumAstNodeStatus | number | null | undefined | void;
}

/**
 * Parser options
 */
export declare interface ParserOptions extends Omit<ParserSyncOptions, "visitor">, ModuleAsyncOptions {
    /**
     * Resolve import
     */
    resolveImport?: boolean;

    /**
     * Custom URL and file loader.
     * @param url
     * @param currentDirectory
     * @param responseType
     *
     */
    load?: (
        url: string | { absolute: string; relative: string },
        currentDirectory?: string,
        responseType?: boolean | ResponseType,
    ) => Promise<string | ArrayBuffer | ReadableStream<Uint8Array<ArrayBufferLike>>>;

    /**
     * the user agent of the requests of the default loader (the urls of the files and of the `@import` rules). node: the
     * user agent of the latest release of Firefox by default (`DEFAULT_USER_AGENT`). the browsers send their own user
     * agent: it is only set when this option is given, and some browsers ignore it
     */
    userAgent?: string;

    /**
     * Node visitor
     * {@link VisitorNodeMap | VisitorNodeMap[]}
     */
    visitor?:
        | GenericVisitorAstNodeSyncHandlerMap<any>
        | GenericVisitorAstNodeHandlerMap<any>
        | VisitorNodeMap
        | VisitorNodeMap[];
}

/**
 * Minify feature options
 *
 * @internal
 */
export declare interface MinifyFeatureOptions {
    /**
     * the registered minify features
     *
     * @private
     */
    featureList?: MinifyFeature[];
}

/**
 * Minify feature
 *
 * @internal
 */
export declare interface MinifyFeature {
    /**
     * Accepted tokens
     */
    accept?: Set<EnumToken>;

    /**
     * Ordering
     */
    ordering: number;
    /**
     * Process mode
     */
    processMode: FeatureWalkMode;
    /**
     * Register feature
     * @param options
     */
    register: (options: MinifyFeatureOptions | ParserOptions) => void;
    /**
     * Run feature
     * @param ast
     * @param options
     * @param parent
     * @param context
     * @param mode
     */
    run: (
        arena: AstArena,
        ast: AstRule | AstAtRule,
        options: ParserOptions,
        parent: AstRule | AstAtRule | AstStyleSheet,
        context: {
            [key: string]: any;
        },
        mode: FeatureWalkMode,
    ) => AstNode | AstNode[] | null;
}

/**
 * Resolved path
 * @internal
 */
export declare interface ResolvedPath {
    /**
     * Absolute path
     */
    absolute: string;
    /**
     * Relative path
     */
    relative: string;
}

/**
 * Ast node render options
 */
export declare interface RenderOptions {
    /**
     * Source file to be used as CSS input file for sourcemap resolution
     */
    src?: string;

    /**
     * strip comments and whitespace.
     */
    minify?: boolean;

    /**
     * Minify values. `false` with {@link ParseMode.WHITE_SPACE}, {@link ParseMode.SKIP_VALUES} and
     * {@link ParseMode.SKIP_PRELUDES_AND_SELECTORS}
     */
    minifyValues?: boolean;

    /**
     * Pretty print css
     *
     * ```ts
     * const result = await transform(css, {beautify: true});
     * ```
     */
    beautify?: boolean;
    /**
     * Remove empty nodes. Empty nodes are removed by default
     *
     * ```ts
     * import {transform, Features} from '@tbela99/css-parser';
     *
     * const css = `
     * @supports selector(:-ms-input-placeholder) {
     *
     * :-ms-input-placeholder {
     *
     * }
     * }`;
     * const result = await transform(css, {features: Features.DEFAULT & ~Features.REMOVE_EMPTY_RULES});
     * ```
     *
     * @deprecated use {@link features} with {@link Features.REMOVE_EMPTY_RULES}
     */
    removeEmpty?: boolean;
    /**
     * Expand nesting rules
     *
     * @deprecated use {@link features} with {@link Features.EXPAND_NESTING_RULES}
     */
    expandNestingRules?: boolean;
    /**
     * The features applied when the ast is rendered, see {@link Features}: the nested rules are expanded with
     * {@link Features.EXPAND_NESTING_RULES}, the empty nodes are removed with {@link Features.REMOVE_EMPTY_RULES}. the other
     * features are applied by the parser. the default is {@link Features.DEFAULT}: the empty nodes are removed in all
     * the modes (`minify: false`). with {@link Features.LOWER_HDR_COLORS}, a converted copy of each
     * declaration that contains an hdr color is rendered before it
     */
    features?: Features;
    /**
     * The color space of the hdr colors converted by {@link Features.LOWER_HDR_COLORS}. the default is `xyz-d65`
     * ({@link hdrConversionColorType})
     */
    hdrColorType?: ColorType;
    /**
     * the color space the hdr colors are converted to: the converted copy of a declaration is being rendered, see
     * {@link Features.LOWER_HDR_COLORS}
     * @internal
     */
    hdrFallback?: ColorType;
    /**
     * Preserve license comments. License comments are comments that start with '/*!'
     */
    preserveLicense?: boolean;
    /**
     * Generate sourcemap object. 'inline' will embed it in the css
     */
    sourcemap?: boolean | "inline";
    /**
     * Input source map of the stylesheet, read with {@link sourcemap}: an object, its JSON or a `data:` URL. The source
     * map of a `sourceMappingURL` comment that ends the stylesheet is read when it is a `data:` URL. A `.map` file is
     * not loaded: `transform()` loads it
     */
    inputSourceMap?: SourceMapObject | string;
    /**
     * Indention string
     */
    indent?: string;
    /**
     * New line string
     */
    newLine?: string;
    /**
     * Remove comments
     */
    removeComments?: boolean;
    /**
     * Convert color to the specified color space. 'true' will convert to HEX. the hdr colors (`jzazbz()`, `jzczhz()`,
     * `ictcp()`, `color(rec2100-pq …)`, …) are converted to {@link ColorType.XYZ_D65} and to the hdr color spaces only:
     * the other color spaces would clamp the values, see {@link ParserSyncOptions.features}. defaults to `false`
     * with {@link ParseMode.WHITE_SPACE}, {@link ParseMode.SKIP_VALUES} and {@link ParseMode.SKIP_PRELUDES_AND_SELECTORS}:
     * the colors of the parsed values are converted on request (see {@link ParseMode.PARSE_VALUES}), the colors in
     * `@supports` and `supports()` are not
     */
    convertColor?: boolean | ColorType;
    /**
     * Render the node along with its parents
     */
    withParents?: boolean;
    /**
     * Output file. Used for url resolution
     * @internal
     */
    output?: string;
    /**
     * Current working directory
     * @internal
     */
    cwd?: string;
    /**
     * Resolve path
     * @internal
     */
    resolve?: (url: string, currentUrl: string, currentWorkingDirectory?: string) => ResolvedPath;

    /**
     * Source map
     * @internal
     */
    sourcesMap?: Map<number, SourceFile>;
}

/**
 * Transform options
 */
export declare interface TransformSyncOptions extends ParserSyncOptions, RenderOptions {}

/**
 * Transform options
 */
export declare interface TransformOptions extends ParserOptions, RenderOptions {}

/**
 * Parse result stats object
 */
export declare interface ParseResultStats {
    /**
     * Source file
     */
    src: string;
    /**
     * Bytes read
     */
    bytesIn: number;
    /**
     * Bytes read from imported files
     */
    importedBytesIn: number;

    /**
     * Tokenizing processing time
     */

    tokenize: string;
    /**
     * Parsing processing time
     */
    parse: string;
    /**
     * Minification processing time
     */
    minify: string;
    /**
     * Module processing time
     */
    module?: string;
    /**
     * Total time
     */
    total: string;
    /**
     * Imported files stats
     */
    imports: ParseResultStats[];
    /**
     * the stats of the inputs that follow the first input, when the input is an array. {@link bytesIn} counts every
     * input
     */
    inputs?: ParseResultStats[];

    /**
     * Nodes count
     */
    nodesCount: number;

    /**
     * Tokens count
     */
    tokensCount: number;

    /**
     * the nodes dropped by the parser: the nodes that are not valid, not parsed, malformed, not allowed in their
     * context, and the unknown nodes when {@link ParserOptions.lenient} is not `true`. the counters include the imported
     * files and the inputs that follow the first one
     */
    dropped: number;

    /**
     * the nodes dropped because they are not valid (`EnumAstNodeStatus.Invalid`): a declaration that does not
     * match its syntax when {@link ParserOptions.validation} is enabled, a selector or a prelude that is not valid
     */
    invalid: number;

    /**
     * the nodes dropped because they could not be parsed (`EnumAstNodeStatus.Unparsed`)
     */
    unparsed: number;

    /**
     * the nodes dropped because they are malformed (`EnumAstNodeStatus.Malformed`): `calc(1px +)`
     */
    malformed: number;

    /**
     * the nodes that do not match their syntax and are kept (`EnumAstNodeStatus.ValidationFailed`): the
     * declarations that are not valid in lenient mode, or that are not validated
     */
    validationFailed: number;

    /**
     * the file and the location of the dropped nodes, see {@link dropped}
     */
    droppedNodes: StatsNodeLocation[];

    /**
     * the file and the location of the nodes that do not match their syntax and are kept, see {@link validationFailed}
     */
    validationFailedNodes: StatsNodeLocation[];
}

/**
 * a node of the parse stats: a dropped node, or a node that does not match its syntax
 */
export declare interface StatsNodeLocation {
    /**
     * the file of the node: the imported file or the input it is read from. empty for css that is not read from a file
     */
    src: string;
    /**
     * the line of the start of the node
     */
    line: number;
    /**
     * the column of the start of the node
     */
    column: number;
    /**
     * the state of the node: a dropped node is `malformed`, `unparsed`, `invalid`, `disallowed` or `unknown` (the first
     * of its states, in this order). a node that is kept is `validationFailed`
     */
    reason: "malformed" | "unparsed" | "invalid" | "disallowed" | "unknown" | "validationFailed";
}

/**
 * Parse result object
 */
export declare interface ParseResult {
    /**
     * Parsed ast tree: the id of the stylesheet node in {@link ParseResult.arena}
     */
    ast: AstStyleSheet;
    /**
     * arena the ast nodes are stored in
     */
    arena: AstArena;
    /**
     * Parse errors
     */
    errors: ErrorDescription[];
    /**
     * Parse stats
     */
    stats: ParseResultStats;

    /**
     * CSS module mapping
     */
    mapping?: Record<string, string>;

    /**
     * CSS module variables
     * @private
     */
    cssModuleVariables?: Record<string, AstArenaNode>;

    /**
     * css module import mapping
     * @private
     */
    importMapping?: Record<string, Record<string, string>>;

    /**
     * CSS module reverse mapping
     * @private
     */
    revMapping?: Record<string, string>;
}

/**
 * Render stats
 */
export declare interface RenderResultStats {
    /**
     * Render time
     */
    total: string;
}

/**
 * Transform stats
 */
export declare interface TransformResultStats extends ParseResultStats {
    /**
     * Generated CSS size: the length of {@link TransformResult.code}
     */
    bytesOut: number;
    /**
     * Render time
     */
    render: string;
}


/**
 * Parse token options
 */
export declare interface ParseTokenOptions extends ParserOptions {}

/**
 * Tokenize result object
 * @internal
 */
export declare interface TokenizeResult {
    /**
     * Token
     */
    token: Token;
    /**
     * Bytes in
     */
    bytesIn: number;
}

/**
 * Matched selector object
 * @internal
 */
export declare interface MatchedSelector {
    /**
     * Matched selector
     */
    match: string[][];
    /**
     * Selector 1
     */
    selector1: string[][];
    /**
     * Selector 2
     */
    selector2: string[][];
    /**
     * Selectors partially match
     */
    eq: boolean;
}

/**
 * Variable scope info object
 * @internal
 */
export declare interface VariableScopeInfo {
    /**
     * Global scope
     */
    globalScope: boolean;
    /**
     * Parent nodes
     */
    parent: Set<AstRule | AstAtRule>;
    /**
     * Declaration count
     */
    declarationCount: number;
    /**
     * Replaceable
     */
    replaceable: boolean;
    /**
     * the variable is still referenced: a declaration is kept as it is written because its substitution produced an
     * invalid value. the declaration of the variable is not removed
     */
    referenced?: boolean;
    /**
     * Declaration node
     */
    node: AstDeclaration;
    /**
     * Declaration values
     */
    values: Token[];
}

/**
 * Source map object
 * @internal
 */
export declare interface SourceMapObject {
    /**
     * Source map version
     */
    version: number;
    /**
     * Source file
     */
    file?: string;
    /**
     * Source root
     */
    sourceRoot?: string;
    /**
     * Source files
     */
    sources?: Array<string | null>;
    /**
     * Source files content
     */
    sourcesContent?: Array<string | null>;
    /**
     * Variable names
     */
    names?: string[];
    /**
     * Mappings
     */
    mappings: string;
}

/**
 * return the directory name of a path
 * @param path
 *
 * @private
 */
declare function dirname(path: string): string;
/**
 * resolve path
 * @param url url or path to resolve
 * @param currentDirectory directory used to resolve the path
 * @param cwd current working directory
 *
 * @private
 */
declare const resolve: (url: string, currentDirectory?: string, cwd?: string) => {
    absolute: string;
    relative: string;
};

/**
 * Apply minification rules to the ast tree
 * @param arena
 * @param ast
 * @param options
 * @param recursive
 * @param errors
 * @param nestingContent
 *
 * @private
 */
declare function minify(arena: AstArena, ast: AstNode, options: ParserOptions | MinifyFeatureOptions, recursive: boolean, errors?: ErrorDescription[], nestingContent?: boolean): AstNode;

/**
 * a file imports a file that is being imported: `a.css` imports `b.css` that imports `a.css`. the parse is rejected
 */
declare class CircularImportError extends Error {
    /**
     * the files being imported, from the stylesheet to the file imported again
     */
    files: string[];
    /**
     * the error code: `ERR_CIRCULAR_IMPORT`
     */
    readonly code = "ERR_CIRCULAR_IMPORT";
    /**
     * @param files the files of the import chain
     */
    constructor(files: string[]);
}
/**
 * the declarations parsed by {@link parseDeclarations}
 */
interface ParsedDeclarations {
    /**
     * the arena the nodes are allocated in
     */
    arena: AstArena;
    /**
     * the declaration and comment nodes
     */
    nodes: Array<AstDeclaration | AstComment>;
}
/**
 * Parse a string as an array of declaration nodes, allocated in the given arena.
 *
 * The nodes are detached: add them to a rule with {@link AstArena.appendChildren}. The declarations are not validated
 * nor minified.
 *
 * @param arena the arena the nodes are allocated in
 * @param declaration the declarations, without the braces of a rule: `color: red; width: 1px`
 * @returns the arena and the declaration and comment nodes, in their order
 *
 * Example:
 * ```ts
 * import {parseSync, parseDeclarations} from '@tbela99/css-parser';
 *
 * const {arena, ast} = parseSync('.a { color: red }');
 * const rule = arena.getFirstChild(ast);
 *
 * arena.appendChildren(rule, ...parseDeclarations(arena, 'width: 1px; height: 2px').nodes);
 * ```
 */
declare function parseDeclarations(arena: AstArena, declaration: string): ParsedDeclarations;
/**
 * Parse a string as an array of declaration nodes, allocated in a new arena.
 *
 * The nodes are detached. The declarations are not validated nor minified.
 *
 * @param declaration the declarations, without the braces of a rule: `color: red; width: 1px`
 * @returns the new arena and the declaration and comment nodes, in their order
 *
 * Example:
 * ```ts
 * import {parseDeclarations} from '@tbela99/css-parser';
 *
 * const {arena, nodes} = parseDeclarations('color: red; background: blue');
 * console.log(nodes.map((node) => arena.getName(node))); // ['color', 'background']
 * ```
 */
declare function parseDeclarations(declaration: string): ParsedDeclarations;
/**
 * Parse a string as an array of declaration nodes, allocated in the given arena.
 *
 * @param declaration the declarations, without the braces of a rule
 * @param arena the arena the nodes are allocated in
 * @returns the arena and the declaration and comment nodes, in their order
 *
 * @deprecated the arena is the first argument: use `parseDeclarations(arena, declaration)`
 */
declare function parseDeclarations(declaration: string, arena: AstArena): ParsedDeclarations;
/**
 * the options of {@link parseString}
 */
interface ParseStringOptions {
    /**
     * the source url, used by the source maps
     */
    src?: string;
    /**
     * parse the identifiers and the color functions as colors. the default is the setting of the parse of the arena
     * (see {@link AstArena.parseSettings}): `true` for a new arena, `false` in a skip mode ({@link ParseMode.WHITE_SPACE})
     * unless the colors are converted
     */
    parseColor?: boolean;
    /**
     * do not close the functions and the parentheses that are open at the end of the input: by default, the end of
     * the input closes them, like the end of a stylesheet (`rgb(1 2 3` is `rgb(1 2 3)`). see {@link ParserOptions.strict}
     */
    strict?: boolean;
}
/**
 * the tokens parsed by {@link parseString}
 */
interface ParsedString {
    /**
     * the arena the tokens are allocated in: the arena given to {@link parseString}, or a new arena
     */
    arena: AstArena;
    /**
     * the tokens, in their order. the whitespace tokens are kept
     */
    tokens: Token[];
}
/**
 * Parse a css value into tokens allocated in the given arena.
 *
 * @param arena the arena the tokens are allocated in
 * @param src the css value
 * @param options the options, see {@link ParseStringOptions}. `null` and `undefined` are `{parseColor: true}`
 * @param errors the parse errors are added to this array
 * @returns the arena and the tokens
 *
 * Example:
 *
 * ```ts
 * import {AstArena, parseString} from '@tbela99/css-parser';
 *
 * const arena = new AstArena();
 * const {tokens} = parseString(arena, 'linear-gradient(to bottom, white, black) #c322c980');
 *
 * console.log(tokens.map((token) => arena.toObject(token)));
 * ```
 */
declare function parseString(arena: AstArena, src: string, options?: ParseStringOptions | null, errors?: ErrorDescription[]): ParsedString;
/**
 * Parse a css value into tokens allocated in a new arena.
 *
 * @param src the css value
 * @param options the options, see {@link ParseStringOptions}. `null` and `undefined` are `{parseColor: true}`
 * @param errors the parse errors are added to this array
 * @returns the new arena and the tokens
 *
 * Example:
 *
 * ```ts
 * import {parseString, renderValue} from '@tbela99/css-parser';
 *
 * const {arena, tokens} = parseString('color-mix(in srgb, red, blue) 1px');
 *
 * console.log(tokens.map((token) => renderValue(arena, token)).join(''));
 * ```
 */
declare function parseString(src: string, options?: ParseStringOptions | null, errors?: ErrorDescription[]): ParsedString;

/**
 * render ast token. identical constructs (colors and tokens with sub tokens: functions, parentheses, binary
 * expressions, ...) are rendered once per render, see {@link RenderMemo}
 * @param arena
 * @param token
 * @param options
 * @param cache
 * @param reducer
 * @param errors
 * @private
 */
declare function renderValue(arena: AstArena, token: Token, options?: RenderOptions, cache?: {
    [key: string]: any;
}, reducer?: null | ((acc: string, curr: Token) => string), errors?: ErrorDescription[]): string;

/**
 * Converts a color to another color space
 * @param arena
 * @param token
 * @param to
 *
 * ```ts
 *
 *     const token = arena.createColor('#F00', ColorType.HEX)
 *     const result = convertColor(arena, token, ColorType.LCH);
 *
 * ```
 */
declare function convertColor(arena: AstArena, token: Token, to: ColorType): Token | null;

/**
 * Calculate the distance between two colors in the oklab color space: the euclidean distance of their L, a, b values
 * and their alpha. The colors are converted to oklab, from any color space but the hdr color spaces.
 *
 * {@link https://drafts.csswg.org/css-color-4/#comparing-color-values}
 *
 * ```ts
 * import {parseString, okLabDistance} from '@tbela99/css-parser';
 *
 * const {arena, tokens: [orange, , other]} = parseString('#ff8000 #ff8001');
 *
 * console.log(okLabDistance(arena, orange, other)); // 0.00018
 * ```
 *
 * @param arena the arena of the colors
 * @param color1 the first color
 * @param color2 the second color
 * @returns the distance, null if a color cannot be converted (`currentcolor`, `var()`, an hdr color)
 */
declare function okLabDistance(arena: AstArena, color1: Token, color2: Token): number | null;
/**
 * Check whether two colors are close in the oklab color space: each of their L, a, b values and their alpha (an omitted
 * alpha is 1) differ by at most `threshold`, see {@link okLabDistance}. With the default threshold, this is the color
 * comparison of css color 4: the colors are converted to oklab, and they are equal when all their components,
 * including the alpha, compare as equal using the standardized oklab ε of 0.00001.
 *
 * {@link https://www.w3.org/TR/css-color-4/#comparing-color-values}
 *
 * ```ts
 * import {parseString, isOkLabClose} from '@tbela99/css-parser';
 *
 * const {arena, tokens: [orange, , other, , red, , translucent]} = parseString('#ff8000 #ff8001 red #ff000080');
 *
 * console.log(isOkLabClose(arena, orange, other)); // false
 * console.log(isOkLabClose(arena, orange, other, 0.001)); // true
 * console.log(isOkLabClose(arena, red, translucent)); // false: the alpha differs
 * ```
 *
 * @param arena the arena of the colors
 * @param color1 the first color
 * @param color2 the second color
 * @param threshold the maximum difference of each component. the default is `1e-5`, the standardized oklab ε of css
 * color 4 ({@link https://www.w3.org/TR/css-color-4/#comparing-color-values}): the colors are the same color
 * @returns false if a color cannot be converted
 */
declare function isOkLabClose(arena: AstArena, color1: Token, color2: Token, threshold?: number): boolean;
/**
 * Calculate the distance between two colors with the deltaE ITP (ΔE<sub>ITP</sub>) of css color hdr 1. The colors are
 * converted to ICtCp, from any color space: the hdr colors (`ictcp()`, `jzazbz()`, `jzczhz()`, `color(rec2100-pq …)`,
 * `color(rec2100-hlg …)`, `color(rec2100-linear …)`) and the sdr colors. A distance of 1 is a just noticeable
 * difference.
 *
 * The alpha is part of the distance, like in {@link okLabDistance}: when a color has an alpha, the difference of the
 * alphas (an omitted alpha is 1) is added to the root sum of squares, and scaled by 720 with the other terms. The alpha
 * is not part of ITU-R BT.2124: `red` and `#ff000080` are 360 apart, two opaque colors keep the deltaE ITP of the
 * recommendation.
 *
 * {@link https://drafts.csswg.org/css-color-hdr-1/#deltaEITP}
 *
 * ```ts
 * import {parseString, hdr1ColorDistance} from '@tbela99/css-parser';
 *
 * const {arena, tokens: [pq, , ictcp]} = parseString('color(rec2100-pq .58 0 0) ictcp(44.6% -.129 .399)');
 *
 * console.log(hdr1ColorDistance(arena, pq, ictcp)); // 0.353896
 *
 * const {tokens: [red, , translucent]} = parseString(arena, 'red #ff000080');
 *
 * console.log(hdr1ColorDistance(arena, red, translucent)); // 360: the alpha differs by 0.5
 * ```
 *
 * @param arena the arena of the colors
 * @param color1 the reference color
 * @param color2 the sample color
 * @returns the distance, null if a color cannot be converted (`currentcolor`, `var()`)
 */
declare function hdr1ColorDistance(arena: AstArena, color1: Token, color2: Token): number | null;
/**
 * Check whether two colors are close with the deltaE ITP of css color hdr 1, see {@link hdr1ColorDistance}.
 *
 * ```ts
 * import {parseString, isHDR1ColorClose} from '@tbela99/css-parser';
 *
 * const {arena, tokens: [pq, , ictcp]} = parseString('color(rec2100-pq .58 0 0) ictcp(44.6% -.129 .399)');
 *
 * console.log(isHDR1ColorClose(arena, pq, ictcp)); // true: the distance is less than 1
 * console.log(isHDR1ColorClose(arena, pq, ictcp, .1)); // false
 * ```
 *
 * @param arena the arena of the colors
 * @param color1 the reference color
 * @param color2 the sample color
 * @param threshold the maximum distance. the default is 1, the just noticeable difference of the metric: Recommendation
 * ITU-R BT.2124-0, Annex 1 ({@link https://www.itu.int/rec/R-REC-BT.2124-0-201901-I}) scales ΔE<sub>ITP</sub> by 720 so
 * that a distance of 1 is a just noticeable difference, css color hdr 1 uses the same formula
 * ({@link https://drafts.csswg.org/css-color-hdr-1/#deltaEITP}). two colors whose distance is at most 1 cannot be told
 * apart
 * @returns false if a color cannot be converted
 */
declare function isHDR1ColorClose(arena: AstArena, color1: Token, color2: Token, threshold?: number): boolean;

/**
 * parse a css value definition syntax (webref)
 * @param syntax
 * @returns
 */
declare function parseSyntax(syntax: string): ValidationToken[];

/**
 * the result of {@link matchSyntax} and {@link matchDeclaration}
 */
interface MatchResult {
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
interface DeclarationMatchResult extends MatchResult {
    /**
     * the declaration that was matched, in {@link MatchResult.arena}
     */
    declaration: AstNode;
}
/**
 * the result of {@link matchSelector}
 */
interface RuleMatchResult extends MatchResult {
    /**
     * the rule that was parsed, in {@link MatchResult.arena}. null when the parser dropped it: the selector is not
     * valid, see {@link MatchResult.errors}
     */
    rule: AstNode | null;
}
/**
 * the result of {@link matchAtRule}
 */
interface AtRuleMatchResult extends MatchResult {
    /**
     * the at-rule that was parsed, in {@link MatchResult.arena}. null when the parser dropped it: the prelude is not
     * valid, see {@link MatchResult.errors}
     */
    atRule: AstNode | null;
}
/**
 * the options of {@link validateSyntax}
 */
interface ValidateSyntaxOptions {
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
interface SyntaxValidationResult extends MatchResult {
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
interface UserMediaFeature {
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
 * a user syntax, see {@link addUserSyntax}
 */
interface UserSyntax {
    /**
     * the syntax, in the [CSS value definition syntax](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Values_and_units/Value_definition_syntax) used by mdn-data and @webref/css
     */
    syntax: string;
}
/**
 * a user at-rule, see {@link addUserSyntax}
 */
interface UserAtRuleSyntax {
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
interface UserSyntaxes {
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
interface UserSyntaxNames {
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

/**
 * Match a css value against a syntax: a type (`<color>`), a declaration (`<'border'>`), a function (`<rgb()>`) or any
 * syntax of the [CSS value definition syntax](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Values_and_units/Value_definition_syntax) used by mdn-data and @webref/css
 * (`<length> <color>?`, `[ left | right ] || <length>`).
 *
 * ```ts
 * import {matchSyntax} from '@tbela99/css-parser';
 *
 * console.log(matchSyntax('<color>', 'color-mix(in oklch, blue, lime)').valid); // true
 * console.log(matchSyntax('<length>{2}', '1px').errors); // why 1px is not valid
 * ```
 *
 * @param syntax the syntax
 * @param value the css value. a function that is open at the end of the value is closed: `rgb(1 2 3` is `rgb(1 2 3)`
 * @param strict reject the malformed value: a function that is open at the end of the value is not closed. false by
 * default
 * @throws TypeError when the syntax references a type or a declaration that is not defined: `<width>`, `<'widht'>`
 */
declare function matchSyntax(syntax: string, value: string, strict?: boolean): MatchResult;
/**
 * Match a node of an arena against a syntax: the value of a declaration, or a token.
 *
 * ```ts
 * import {parse, matchSyntax} from '@tbela99/css-parser';
 *
 * const {arena, ast} = await parse(`
 * .a {
 *     color: red;
 *     width: 10px;
 * }`);
 * const color = arena.firstChild[arena.firstChild[ast]];
 *
 * console.log(matchSyntax('<color>', arena, color).valid); // true
 * console.log(matchSyntax('<length>', arena, arena.firstToken[color]).valid); // false
 * ```
 *
 * @param syntax the syntax
 * @param arena the arena of the node
 * @param id a declaration (its value is matched) or a token
 * @throws TypeError when the syntax references a type or a declaration that is not defined: `<width>`, `<'widht'>`
 */
declare function matchSyntax(syntax: string, arena: AstArena, id: number): MatchResult;
/**
 * Test whether a css value matches a syntax, see {@link matchSyntax}.
 *
 * ```ts
 * import {isType} from '@tbela99/css-parser';
 *
 * console.log(isType('<color>', 'oklch(60% 0.2 250)')); // true
 * console.log(isType('<length-percentage>', 'auto')); // false
 * ```
 *
 * @param syntax the syntax
 * @param value the css value
 * @param strict reject the malformed value, see {@link matchSyntax}. false by default
 * @throws TypeError when the syntax references a type or a declaration that is not defined: `<width>`, `<'widht'>`
 */
declare function isType(syntax: string, value: string, strict?: boolean): boolean;
/**
 * Test whether a node of an arena matches a syntax: the value of a declaration, or a token. use it in a visitor to
 * check a value before it is changed.
 *
 * ```ts
 * import {transform, isType} from '@tbela99/css-parser';
 *
 * const css = `
 * .a {
 *     color: red;
 *     width: 10px;
 * }`;
 *
 * const result = await transform(css, {
 *     visitor: {
 *         Declaration(arena, id) {
 *             if (isType('<color>', arena, id)) {
 *                 // the value is a color
 *             }
 *         },
 *     },
 * });
 * ```
 *
 * @param syntax the syntax
 * @param arena the arena of the node
 * @param id a declaration (its value is tested) or a token
 * @throws TypeError when the syntax references a type or a declaration that is not defined: `<width>`, `<'widht'>`
 */
declare function isType(syntax: string, arena: AstArena, id: number): boolean;

/**
 * Validate a declaration: a name and its value, in a rule (by default) or in an at-rule. the value is matched
 * against the syntax of the declaration, or of the descriptor of the at-rule.
 *
 * ```ts
 * import {matchDeclaration} from '@tbela99/css-parser';
 *
 * // a descriptor of @font-face
 * console.log(matchDeclaration('src', 'url("a.woff2") format("woff2")', '@font-face').valid); // true
 * // not a declaration of a rule
 * console.log(matchDeclaration('src', 'url("a.woff2")').valid); // false
 * ```
 *
 * @param name the name of the declaration or of the descriptor
 * @param value its value. it is the end of the input: a function that is open at its end is closed, `rgb(1 2 3` is
 * `rgb(1 2 3)`
 * @param parent the rule or the at-rule that contains the declaration: a selector (`.a`, the default) or an at-rule
 * and its prelude (`@font-face`, `@page :first`)
 * @param strict reject the malformed value: a function that is open at its end is not closed. false by default
 * @throws TypeError when the name is not an identifier, or when the value is not one declaration value: it contains
 * `;`, `{` or `}`
 */
declare function matchDeclaration(name: string, value: string, parent?: string, strict?: boolean): DeclarationMatchResult;
/**
 * Validate a declaration of an arena: its value is matched against the syntax of the declaration, or of the descriptor of
 * the at-rule that contains it. the declaration is not changed: its state and its errors are the ones of the parse.
 * `validateSyntax()` validates it and updates it.
 *
 * ```ts
 * import {parse, matchDeclaration} from '@tbela99/css-parser';
 *
 * const {arena, ast} = await parse(`
 * .a {
 *     width: 10px;
 * }`);
 * const width = arena.firstChild[arena.firstChild[ast]];
 *
 * console.log(matchDeclaration(arena, width).valid); // true
 * ```
 *
 * @param arena the arena of the declaration
 * @param id the declaration
 */
declare function matchDeclaration(arena: AstArena, id: AstNode): DeclarationMatchResult;

/**
 * Validate a selector: it is parsed as a rule, in a new arena that is returned in the result. the parser does not drop
 * or change the rule: it is not minified and the empty rule is kept.
 *
 * the text may contain the block of the rule: `.a {}`. when it contains no `;`, `{` or `}`, an empty block is implied:
 * `.a` is `.a {}`. it is parsed with the error recovery of css, like a stylesheet: the end of the input closes the block
 * (`.a {` is `.a {}`). in strict mode, the input is not patched: the input that needs the error recovery is not valid
 *
 * ```ts
 * import {matchSelector} from '@tbela99/css-parser';
 *
 * console.log(matchSelector(`
 * .nav > li:hover,
 * .nav > li:focus-within`).valid); // true
 *
 * // not a valid argument
 * console.log(matchSelector(`a:not()`).valid); // false
 * // an unknown pseudo-class
 * console.log(matchSelector(`a:foo`).errors[0].message); // 'unknown pseudo-class'
 *
 * // the error recovery: the end of the input closes the block
 * console.log(matchSelector(`.a {`).valid); // true
 * console.log(matchSelector(`.a {`, true).valid); // false
 * // the implied block is in the parentheses that are open: there is no block
 * console.log(matchSelector(`:is(.a, .b`).valid); // false
 * console.log(matchSelector(`:is(.a, .b) {`).valid); // true
 * ```
 *
 * @param selector the selector, a selector list included, with or without its block
 * @param strict reject the input that needs the error recovery. false by default
 */
declare function matchSelector(selector: string, strict?: boolean): RuleMatchResult;
/**
 * Validate an at-rule: its name and its prelude. it is parsed in a new arena that is returned in the result. the parser
 * does not drop or change the at-rule: it is not minified and the empty block is kept.
 *
 * the prelude may end the at-rule: `print {}`, `url(a.css);`. when it contains no `;`, `{` or `}`, the end is implied by
 * the syntax of the at-rule: an empty block when the at-rule has a block (`@media`), a `;` when it has none (`@import`),
 * when its block is optional (`@apply`) and when the at-rule is unknown (`@foo bar` is `@foo bar;`). it is parsed with the error recovery of css:
 * the end of the input closes the block (`print {` is `print {}`). in strict mode, the input is not patched: the input
 * that needs the error recovery is not valid
 *
 * ```ts
 * import {matchAtRule} from '@tbela99/css-parser';
 *
 * console.log(matchAtRule(`media`, `
 * screen and (width > 600px),
 * print`).valid); // true
 *
 * // `@import` is a statement
 * console.log(matchAtRule(`@import`, `url(a.css) layer(base)`).valid); // true
 *
 * // not a media feature
 * console.log(matchAtRule(`media`, `(widht > 600px)`).valid); // false
 * // an unknown at-rule
 * console.log(matchAtRule(`foo`, `bar`).errors[0].message); // 'unknown at-rule'
 *
 * // `@media` has a block
 * console.log(matchAtRule(`media`, `print;`).valid); // false
 * console.log(matchAtRule(`media`, `print {`).valid); // true
 * console.log(matchAtRule(`media`, `print {`, true).valid); // false
 * ```
 *
 * @param name the name of the at-rule, with or without `@`
 * @param prelude the prelude of the at-rule, with or without its end, empty when it has none (`@font-face`)
 * @param strict reject the input that needs the error recovery. false by default
 * @throws TypeError when the name is not an identifier
 */
declare function matchAtRule(name: string, prelude?: string, strict?: boolean): AtRuleMatchResult;

/**
 * Validate a node of an arena again, and update it: its state, its errors and, on request, the validation trace of a
 * declaration. the other flags of the node, like `!important`, are kept. the stylesheet is not parsed again and the
 * node is not dropped when it is not valid.
 *
 * - a declaration: its value is matched against the syntax of the declaration, or of the descriptor of its at-rule
 * - a rule: its selector, in the context of the rules and the at-rules that contain it (`& .b` in a rule, `from` in
 *   `@keyframes`)
 * - an at-rule: its name and its prelude, in the context of the nodes that contain it
 * - a stylesheet: nothing, its children are validated with {@link ValidateSyntaxOptions.recursive}
 *
 * the children of a rule or an at-rule are not validated, unless {@link ValidateSyntaxOptions.recursive} is true.
 * the selector of a rule and the name and the prelude of an at-rule are validated as they are rendered: the strings of
 * the node (`arena.getSelector()`, `arena.getName()` and `arena.getValue()`).
 *
 * a raw node ({@link EnumAstNodeStatus.Raw}, see `ParseMode.WHITE_SPACE`) is parsed first: the tokens of its value, its
 * selector or its prelude replace its raw text, the flag {@link EnumAstNodeStatus.Raw} is removed, then it is
 * validated. the parser never does it: the raw nodes are parsed and validated by this function only.
 *
 * the parser resets the validation of a declaration that a visitor alters (its name, its value or its `!important`):
 * its state is {@link EnumAstNodeStatus.Unvalidated}, it has no errors and no trace. call this function to validate it.
 * a declaration that a visitor creates or parses keeps the state that its parse or its creator set. when the
 * stylesheet is minified, the removal of the duplicate declarations validates the unvalidated declarations it compares,
 * without a trace.
 *
 * - a valid node is {@link EnumAstNodeStatus.Validated}. the trace of a valid declaration is captured with
 *   {@link ValidateSyntaxOptions.trace}, see {@link AstArena.getTrace}
 * - a node that does not match its syntax is {@link EnumAstNodeStatus.ValidationFailed}
 * - a declaration that has no syntax, an unknown pseudo-class and an unknown at-rule are
 *   {@link EnumAstNodeStatus.Unknown}
 * - a custom property accepts any value: it is {@link EnumAstNodeStatus.Unvalidated}
 *
 * ```ts
 * import {parse, validateSyntax, EnumAstNodeStatus, EnumToken} from '@tbela99/css-parser';
 *
 * const {arena, ast} = await parse(`
 * .a {
 *     color: red;
 * }`, {
 *     validation: true,
 *     minify: false,
 *     visitor: {
 *         Declaration: {
 *             // the value is changed: the declaration is unvalidated
 *             color: (arena, node) => arena.setTokens(node, arena.createToken(EnumToken.IdenTokenType, 'auto')),
 *         },
 *     },
 * });
 * const rule = arena.firstChild[ast];
 * const color = arena.firstChild[rule];
 *
 * console.log((arena.flags[color] & EnumAstNodeStatus.Unvalidated) !== 0); // true
 * console.log(validateSyntax(arena, color).valid); // false
 * console.log((arena.flags[color] & EnumAstNodeStatus.ValidationFailed) !== 0); // true
 *
 * // the selector of the rule only
 * console.log(validateSyntax(arena, rule).valid); // true
 * // the rule and its declarations
 * console.log(validateSyntax(arena, rule, {recursive: true}).invalid); // [color]
 * ```
 *
 * @param arena the arena of the node
 * @param id a declaration, a rule, an at-rule or a stylesheet, or a token of one of them
 * @param options the trace of the declarations and the validation of the children
 * @returns the result of the validation of the node, and of its children when they are validated
 * @throws TypeError when the id is not a node or a token of a node
 */
declare function validateSyntax(arena: AstArena, id: AstNode, options?: ValidateSyntaxOptions): SyntaxValidationResult;

/**
 * Add user syntaxes to the syntaxes that validate the stylesheets: declarations, functions, types, pseudo classes,
 * pseudo elements and at-rules. the syntaxes are organized like the syntaxes of the library (see {@link UserSyntaxes}).
 *
 * the syntaxes of the library are augmented, never replaced, like the syntaxes of scripts/local-patch.json: they are
 * always matched first, the user syntaxes are matched when they do not match. the values they match are validated, and
 * minified, as before:
 *
 * - a name that is not defined gets the user syntax: a declaration, a type, a function, a pseudo class or an at-rule
 * - a declaration, a type, a function or a pseudo function that is defined is augmented. every syntax that references it
 *   accepts its user syntax: a keyword added to the type `bg-position` (`ValidationSyntaxGroupEnum.Syntaxes`) is
 *   accepted by `background-position` and `background`, a keyword added to the declaration `background-position` is
 *   accepted by `background-position` only
 * - the prelude and the descriptors of an at-rule that is defined are augmented, the other descriptors are added. the
 *   preludes that the parser validates itself (`@media`, `@supports`, `@import`, ...) cannot be augmented
 * - a name added again with another syntax is augmented again. a syntax that is already added is not added again
 *
 * the syntaxes are global: they apply to every parse and every match that follows. the values that the syntaxes of the
 * library match are validated as fast as before.
 *
 * ```ts
 * import {addUserSyntax, matchDeclaration, transform, ValidationSyntaxGroupEnum} from '@tbela99/css-parser';
 *
 * addUserSyntax({
 *     [ValidationSyntaxGroupEnum.Syntaxes]: {
 *         // a new function
 *         'brand()': {syntax: 'brand( <integer [1,9]> )'},
 *         // accepted where a color is
 *         'color': {syntax: '<brand()>'},
 *         // a new keyword of background-position and background
 *         'bg-position': {syntax: 'middle'}
 *     },
 *     [ValidationSyntaxGroupEnum.Declarations]: {
 *         // a new declaration
 *         'tint': {syntax: 'none | <color>'}
 *     },
 *     [ValidationSyntaxGroupEnum.AtRules]: {
 *         '@font-face': {descriptors: {'brand-weight': '<integer>'}}
 *     }
 * });
 *
 * console.debug(matchDeclaration('border', '1px solid brand(3)').valid); // true
 * console.debug(matchDeclaration('tint', 'red').valid); // true
 *
 * const css = `
 * .a {
 *     tint: brand(3);
 *     border-color: brand(12);
 * }`;
 *
 * const result = await transform(css, {validation: true});
 * // the error of border-color: brand(12) is reported
 * ```
 *
 * @param syntaxes the user syntaxes, by group and by name
 * @throws TypeError if a group, a name or a syntax is not valid, or if a syntax cannot be augmented (a pseudo class
 * or a pseudo element that is defined, the prelude of `@media`, ...). no syntax is added then
 */
declare function addUserSyntax(syntaxes: UserSyntaxes): void;
/**
 * Modify user syntaxes (see {@link addUserSyntax}): the user syntaxes of the names that are given are replaced, the
 * syntaxes of the library are not changed. for an at-rule, its user prelude is replaced if a syntax is given, and the
 * user descriptors that are given are replaced: its other user descriptors are kept.
 *
 * ```ts
 * import {addUserSyntax, setUserSyntax, ValidationSyntaxGroupEnum} from '@tbela99/css-parser';
 *
 * addUserSyntax({[ValidationSyntaxGroupEnum.Declarations]: {'tint': {syntax: 'none | <color>'}}});
 * // tint accepts auto | <color>: none is no longer valid
 * setUserSyntax({[ValidationSyntaxGroupEnum.Declarations]: {'tint': {syntax: 'auto | <color>'}}});
 * ```
 *
 * @param syntaxes the user syntaxes, by group and by name
 * @throws TypeError like {@link addUserSyntax}. no syntax is changed then
 */
declare function setUserSyntax(syntaxes: UserSyntaxes): void;
/**
 * Remove user syntaxes (see {@link addUserSyntax}): the syntaxes of the library are not changed. a name that has no
 * user syntax is ignored.
 *
 * ```ts
 * import {removeUserSyntax, ValidationSyntaxGroupEnum} from '@tbela99/css-parser';
 *
 * removeUserSyntax({
 *     [ValidationSyntaxGroupEnum.Declarations]: ['tint'],
 *     // the user syntax of the type: the syntax of the library is kept
 *     [ValidationSyntaxGroupEnum.Syntaxes]: ['color'],
 *     // a user descriptor of @font-face
 *     [ValidationSyntaxGroupEnum.AtRules]: {'@font-face': ['brand-weight']}
 * });
 * ```
 *
 * @param names the names, by group
 * @returns the number of user syntaxes that were removed
 * @throws TypeError if a group is not supported
 */
declare function removeUserSyntax(names: UserSyntaxNames): number;
/**
 * Remove all the user syntaxes and all the user media features (see {@link addUserSyntax} and `defineMediaFeature()`),
 * and free what was computed from them: the validation uses the syntaxes and the media features of the library only.
 * They are kept until they are removed otherwise: in a long-running process, call it when a task that defined them
 * ends.
 *
 * ```ts
 * import {addUserSyntax, clearUserSyntax, defineMediaFeature, MediaFeatureType, ValidationSyntaxGroupEnum} from '@tbela99/css-parser';
 *
 * addUserSyntax({[ValidationSyntaxGroupEnum.Declarations]: {'tint': {syntax: 'none | <color>'}}});
 * defineMediaFeature(`foldable`, {type: MediaFeatureType.BooleanType});
 *
 * console.log(clearUserSyntax()); // 2
 * console.log(clearUserSyntax()); // 0
 * ```
 *
 * @returns the number of user syntaxes and user media features that were removed
 */
declare function clearUserSyntax(): number;

/**
 * Define a media feature, or augment a media feature of the library. the media features of the library are never
 * changed:
 *
 * - a name that is not defined gets the definition: `(--x)` is a custom media query, a media feature has another name
 * - a media feature that is defined keeps its definition, it is matched first. the user definition is matched when it
 *   does not match: a keyword added to `scan` is valid, the keywords of `scan` are still valid
 *
 * a media feature of a range type (`length`, `integer`, `number`, `ratio`, `resolution`) is compared in a range context
 * (`(foo > 1px)`), its `min-` and `max-` prefixed names are defined too (`(min-foo: 1px)`), unless `prefixes` is false.
 * a name can be defined more than once: each definition is matched in turn. the definitions are global, they apply to
 * the parses that follow
 *
 * ```ts
 * import {defineMediaFeature, MediaFeatureType, transform} from '@tbela99/css-parser';
 *
 * // a new media feature, and its min-foldable-width and max-foldable-width names
 * defineMediaFeature(`foldable-width`, {type: MediaFeatureType.LengthType, range: {min: 0}});
 * // a keyword added to scan
 * defineMediaFeature(`scan`, {type: MediaFeatureType.KeywordType, values: [`fast`]});
 *
 * const result = await transform(`
 * @media (foldable-width >= 600px) and (scan: fast) {
 *     .a {
 *         color: red;
 *     }
 * }`, {validation: true});
 *
 * console.log(result.errors.length); // 0
 * ```
 *
 * @param name the name of the media feature, without the parentheses
 * @param feature its type, its keywords and its range
 * @throws TypeError when the name is not an identifier or is a custom media query (`--name`), or when the definition is
 * not valid: an unknown type, a keyword feature without keywords, a range of a type that is not numeric
 */
declare function defineMediaFeature(name: string, feature: UserMediaFeature): void;
/**
 * Remove the user definitions of a media feature, see {@link defineMediaFeature}: the `min-` and `max-` prefixed names
 * it defined are removed too. the media features of the library are not removed: a media feature that was augmented
 * keeps its definition
 *
 * ```ts
 * import {defineMediaFeature, removeMediaFeature, MediaFeatureType} from '@tbela99/css-parser';
 *
 * defineMediaFeature(`foldable-width`, {type: MediaFeatureType.LengthType});
 *
 * console.log(removeMediaFeature(`foldable-width`)); // 1
 * console.log(removeMediaFeature(`width`)); // 0: width is a media feature of the library
 * ```
 *
 * @param name the name of the media feature
 * @returns the number of user definitions of the name that are removed
 */
declare function removeMediaFeature(name: string): number;

/**
 * Version number
 */
declare const version = "2.8.0";

/**
 * Load file or url
 * @param url
 * @param currentDirectory
 * @param responseType
 * @param userAgent the user agent of the request of a url, the user agent of the latest release of Firefox by
 * default (`DEFAULT_USER_AGENT`)
 * @throws Error file not found, or a url whose content type is not `text/css` or `text/plain` (`application/json` for
 * `ResponseType.JSON`)
 *
 * ```ts
 * import {load, ResponseType} from '@tbela99/css-parser';
 *
 * const file = 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css';
 * const result = await load(file, '.', ResponseType.ArrayBuffer) as ArrayBuffer;
 * ```
 */
declare function load(url: string | {
    absolute: string;
    relative: string;
}, currentDirectory?: string, responseType?: boolean | ResponseType, userAgent?: string): Promise<string | ArrayBuffer | ReadableStream<Uint8Array<ArrayBufferLike>>>;
/**
 * Render the ast tree
 * @param arena
 * @param data
 * @param options
 * @param mapping
 *
 * Example:
 *
 * ```ts
 * import {parse, render, ColorType} from '@tbela99/css-parser';
 *
 * const css = 'body { color: color(from hsl(0 100% 50%) xyz x y z); }';
 * const parseResult = await parse(css);
 *
 * let renderResult = render(parseResult.arena, parseResult.ast);
 * console.log(renderResult.code);
 *
 * // body{color:red}
 *
 * renderResult = render(parseResult.arena, parseResult.ast, {beautify: true, convertColor: ColorType.SRGB});
 * console.log(renderResult.code);
 *
 * // body {
 * //  color: color(srgb 1 0 0)
 * // }
 * ```
 */
declare function render(arena: AstArena, data: AstNode, options?: RenderOptions, mapping?: {
    mapping: Record<string, string>;
    importMapping: Record<string, Record<string, string>> | null;
} | null): RenderResult;
/**
 * Parse CSS string
 * @param stream
 * @param options
 *
 * Example:
 *
 * ```ts
 * import {parseSync} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = parseSync(css);
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 */
declare function parseSync(stream: CssInput, options?: ParserSyncOptions): ParseResult;
/**
 * Parse CSS string
 * @param options
 *
 * Parsing a string
 *
 * ```ts
 * import {parseSync} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = parseSync({input: css});
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 */
declare function parseSync(options: ParseInputOptions & ParserSyncOptions): ParseResult;
/**
 * Transform CSS
 * @param css
 * @param options
 *
 *
 * ```ts
 * import {transformSync} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = transformSync(css, {beautify: true});
 * console.log(result.code);
 * ```
 *
 */
declare function transformSync(css: CssInput, options?: TransformSyncOptions): TransformResult;
/**
 * Transform CSS
 * @param options
 *
 * ```ts
 * import {transformSync} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = transformSync({input: css, beautify: true});
 * console.log(result.code);
 * ```
 *
 */
declare function transformSync(options: ParseInputOptions & TransformSyncOptions): TransformResult;
/**
 * Parse CSS
 * @param stream
 * @param options
 *
 * Example:
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = await parse(css);
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * parsing a ReadableStream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 * import {Readable} from "node:stream";
 *
 * // usage: node index.ts < styles.css or cat styles.css | node index.ts
 *
 * const readableStream = Readable.toWeb(process.stdin);
 * const result = await parse(readableStream);
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * Parsing a file as a ReadableStream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const response = await fetch('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css');
 * const result = await parse(response.body);
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 */
declare function parse(stream: CssInput | ReadableStream<Uint8Array>, options?: ParserOptions): Promise<ParseResult>;
/**
 * Parse CSS
 * @param options
 *
 * @throws Error file not found, or a url whose content type is not `text/css` or `text/plain` (`application/json` for
 * `ResponseType.JSON`)
 *
 * Parsing a file
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const file = 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css';
 * // css file or url
 * const result = await parse({file});
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * Parsing a file as stream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const file = 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css';
 * const result = await parse({file, asStream: true});
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 */
declare function parse(options: ParseInputFileOptions & ParserOptions): Promise<ParseResult>;
/**
 * Parse CSS
 * @param options
 *
 * Parsing a string
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = await parse({input:css});
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * Parsing a Readable stream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 * import {Readable} from "node:stream";
 *
 * const readableStream = Readable.toWeb(process.stdin);
 * const result = await parse({input: readableStream});
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * Parsing a file as a ReadableStream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const response = await fetch('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css');
 * const result = await parse({input: response.body});
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 */
declare function parse(options: ParseInputStreamOptions & ParserOptions): Promise<ParseResult>;
/**
 * Transform CSS
 * @param css
 * @param options
 *
 * Parsing a string
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = await transform(css);
 * console.log(result.code);
 * ```
 *
 * Parsing a Readable stream
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 * import {Readable} from "node:stream";
 *
 * // usage: node index.ts < styles.css or cat styles.css | node index.ts
 *
 * const readableStream = Readable.toWeb(process.stdin);
 * const result = await transform(readableStream, {beautify: true});
 *
 * console.log(result.code);
 * ```
 *
 * Example using fetch
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const response = await fetch('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css');
 * const result = await transform(response.body, {beautify: true});
 *
 * console.log(result.code);
 * ```
 */
declare function transform(css: CssInput | ReadableStream<Uint8Array>, options?: TransformOptions): Promise<TransformResult>;
/**
 * Transform CSS
 * @param options
 *
 * Parsing a string
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = await transform({input: css});
 * console.log(result.code);
 * ```
 *
 * Parsing a Readable stream
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 * import {Readable} from "node:stream";
 *
 * // usage: node index.ts < styles.css or cat styles.css | node index.ts
 *
 * const readableStream = Readable.toWeb(process.stdin);
 * const result = await transform( {input: readableStream, beautify: true});
 *
 * console.log(result.code);
 * ```
 *
 * Parse a file as a ReadableStream
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const response = await fetch('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css');
 * const result = await transform({input: response.body, beautify: true});
 *
 * console.log(result.code);
 * ```
 */
declare function transform(options: ParseInputStreamOptions & TransformOptions): Promise<TransformResult>;
/**
 * Transform CSS
 * @param options
 *
 * Parsing a file
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const result = await transform( {file: 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css', beautify: true});
 * console.log(result.code);
 * ```
 */
declare function transform(options: ParseInputFileOptions & TransformOptions): Promise<TransformResult>;
/**
 * Bundle css files: the files are merged into one stylesheet, in order, and the imports are resolved
 * (`options.resolveImport ?? true`). it is {@link transform} with `resolveImport` enabled by default
 * @param input a file, an array of files, or the options of {@link transform} (`{file}` or `{input}`). a string or an
 * array is a list of files, never css: css text is passed with `{input}`
 * @param options the options of {@link transform}
 *
 * ```ts
 * import {bundle} from '@tbela99/css-parser';
 *
 * // files
 * const result = await bundle(['reset.css', 'theme.css', 'app.css'], {beautify: true});
 * console.log(result.code);
 *
 * // css text
 * const fromCss = await bundle({input: ['@import "reset.css";', '.app { color: red }']});
 * console.log(fromCss.code);
 * ```
 */
declare function bundle(input: string | string[] | ((ParseInputFileOptions | ParseInputStreamOptions) & TransformOptions), options?: TransformOptions): Promise<TransformResult>;

export { ARENA, ARENAID, Arena, AstArena, AstArenaNode, CircularImportError, ColorType, DEFAULT_USER_AGENT, EnumAstNodeStatus, EnumToken, FeatureWalkMode, Features, LOC, MediaFeatureType, MergeRulesEnum, ModuleCaseTransformEnum, ModuleScopeEnumOptions, ParseMode, RenderResult, ResponseType, SourceMap, TokenField, TransformResult, ValidationSyntaxGroupEnum, ValidationTokenEnum, WalkerEvent, WalkerOptionEnum, addUserSyntax, arenaColumns, bundle, clearUserSyntax, convertColor, defineMediaFeature, dirname, hdr1ColorDistance, hdrColorTypes, hdrConversionColorType, isHDR1ColorClose, isOkLabClose, isType, load, matchAtRule, matchDeclaration, matchSelector, matchSyntax, minify, okLabDistance, parse, parseDeclarations, parseString, parseSync, parseSyntax, removeMediaFeature, removeUserSyntax, render, renderValue, resolve, setUserSyntax, transform, transformSync, validateSyntax, version };
export type { ArenaProperties, ArenaTransferables, AstNodeMatcher, AstValueMatcher, AtRuleMatchResult, CheckVisitorSyncTokenMap, CheckVisitorTokenMap, CodeUnits, CssInput, DeclarationMatchResult, ExactKeys, MatchResult, MinifyOptions, ParseStringOptions, ParsedDeclarations, ParsedString, ParsedVisitorHandlers, Position, PropertyMapType, PropertySetType, PropertyType, RemapUnitsType, RuleMatchResult, ShorthandDef, ShorthandMapType, ShorthandProperties, ShorthandPropertyType, ShorthandType, SinglePropertyType, SinglePropertyTypeMapping, StringTableData, SyntaxValidationResult, UserAtRuleSyntax, UserMediaFeature, UserSyntax, UserSyntaxNames, UserSyntaxes, ValidateSyntaxOptions, ValidationDimensionRangeMatch, ValidationDimensionToken, ValidationNumberToken, ValidationOptions, ValidationResult, ValidationSelectorOptions, ValidationSyntaxResult, ValidationToken, ValidationTraceEntry, ValidationValueRangeMatch };
