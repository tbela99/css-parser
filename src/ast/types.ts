/**
 * Enum of node statuses
 */
export enum EnumAstNodeStatus {
    /**
     * Node passed validation
     */
    Validated = 1 << 0,
    /**
     * Node is invalid
     */
    Invalid = 1 << 1,
    /**
     * node is not validated
     */
    Unvalidated = 1 << 2,
    /**
     * Node did not pass validation, but is preserved.
     */
    ValidationFailed = 1 << 3,
    /**
     * Parsing the node is not supported yet or the node syntax definition does not exist.
     */
    Unknown = 1 << 4,
    /**
     * Failed to parse the node.
     */
    Unparsed = 1 << 5,
    /**
     * Node is disallowed in the context
     */
    Disallowed = 1 << 6,
    /**
     * Node is malformed
     */
    Malformed = 1 << 7,

    /**
     * Important declaration
     */
    ImportantDeclaration = 1 << 8,

    /**
     * Color component without unit
     */
    PowerlessColorComponent = 1 << 9,

    /**
     * the selector, the prelude or the value of the node is not parsed: it is the text of its source without the
     * whitespace and the comments that are not significant, see {@link ParseMode.SKIP_VALUES} and
     * {@link ParseMode.SKIP_PRELUDES_AND_SELECTORS}. the value of a raw declaration is a single literal token
     */
    Raw = 1 << 10,

    /* node flags stored in the arena `flags` column next to the validation state */

    /**
     * a token of the input parsed in a skip mode (see {@link ParseMode.WHITE_SPACE}), or a color parsed with
     * `parseColor: false`: it is rendered as it is written, from the text of its source. the setters of the arena (`setValue()`, `setNameString()`, `resetToken()`, ...)
     * clear it: the token is then rendered from its value. a value written directly in a column is not detected
     */
    SourceText = 1 << 15,

    /**
     * mask of the validation state bits
     */
    StateMask = 0x7fff,
    /**
     * the node has a children list (stylesheet, rule, at-rule with a block)
     */
    HasChildren = 1 << 16,
    /**
     * the node has value tokens (declaration)
     */
    HasValues = 1 << 17,
    /**
     * the node has a source location
     */
    HasLocation = 1 << 18,
    /**
     * the node is marked to be released or trimmed. see `arena.mark()`, `arena.release()` and `arena.trim()`
     */
    Marked = 1 << 19,
    /**
     * transient flag used while comparing the declarations of two rules
     * @private
     */
    Matched = 1 << 20,
    /**
     * the arguments of a color function are written with the legacy syntax, separated by commas: `rgba(var(--a), .5)`.
     * the flag is set when the color is parsed, the arguments are checked with it after the variables are inlined
     */
    LegacyColorSyntax = 1 << 21,
    /**
     * the arguments of a color function are written with the modern syntax, separated by spaces, the alpha after a
     * `/`: `rgba(var(--a) .5)`. the flag is set when the color is parsed: the arguments cannot be separated by commas
     * after the variables are inlined. a color whose arguments are a single variable (`rgb(var(--a))`) has neither
     * flag
     */
    ModernColorSyntax = 1 << 22,

    /**
     * a channel of a color converted from an hdr color space: it is rendered with {@link hdrColorPrecision} decimals
     * and the values close to 0 are kept (the dark hdr colors need more precision than the sdr colors)
     */
    HdrPrecision = 1 << 23,

    /**
     * a declaration whose value contains an hdr color, see {@link hdrColorTypes}: a converted copy is rendered before
     * it when the hdr colors are converted (`Features.LOWER_HDR_COLORS`)
     */
    HdrColor = 1 << 24,

    /**
     * a color converted by the syntax lowering (`Features.LOWER_HDR_COLORS`): it is not converted again when it is
     * rendered (`convertColor`)
     */
    ColorFallback = 1 << 25,

    /**
     * a declaration that is preserved: it is not removed as a duplicate or an overridden declaration
     */
    Preserve = 1 << 26,

    /* bits 27 - 31: the syntax lowering features applied to the node, see SyntaxLoweredEnum */
}

/**
 * Enum of all token types
 */
export enum EnumToken {
    /**
     * comment token. the value 0 is reserved: it is the type of the null node (id 0) and of unset nodes,
     * so that reading the type of a missing node never matches a real token type
     */
    CommentTokenType = 1,
    /**
     * cdata section token
     */
    CDOCOMMTokenType,
    /**
     * style sheet node type
     */
    StyleSheetNodeType,
    /**
     * at-rule node type
     */
    AtRuleNodeType,
    /**
     * rule node type
     */
    RuleNodeType,
    /**
     * declaration node type
     */
    DeclarationNodeType,
    /**
     * literal token type
     */
    LiteralTokenType,
    /**
     * identifier token type
     */
    IdenTokenType,
    /**
     * dashed identifier token type
     */
    DashedIdenTokenType,
    /**
     * comma token type
     */
    CommaTokenType,
    /**
     * colon token type
     */
    ColonTokenType,
    /**
     * semicolon token type
     */
    SemiColonTokenType,
    /**
     * number token type
     */
    NumberTokenType,
    /**
     * at-rule token type
     */
    AtRuleTokenType,
    /**
     * percentage token type
     */
    PercentageTokenType,
    /**
     * function token type
     */
    FunctionTokenType,
    /**
     * timeline function token type
     */
    TimelineFunctionTokenType,
    /**
     * timing function token type
     */
    TimingFunctionTokenType,
    /**
     * url function token type
     */
    UrlFunctionTokenType,
    /**
     * image function token type
     */
    ImageFunctionTokenType,
    /**
     * string token type
     */
    StringTokenType,
    /**
     * unclosed string token type
     */
    UnclosedStringTokenType,
    /**
     * dimension token type
     */
    DimensionTokenType,
    /**
     * length token type
     */
    LengthTokenType,
    /**
     * angle token type
     */
    AngleTokenType,
    /**
     * time token type
     */
    TimeTokenType,
    /**
     * frequency token type
     */
    FrequencyTokenType,
    /**
     * resolution token type
     */
    ResolutionTokenType,
    /**
     * hash token type
     */
    HashTokenType,
    /**
     * block start token type
     */
    BlockStartTokenType,
    /**
     * block end token type
     */
    BlockEndTokenType,
    /**
     * attribute start token type
     */
    AttrStartTokenType,
    /**
     * attribute end token type
     */
    AttrEndTokenType,
    /**
     * start parentheses token type
     */
    StartParensTokenType,
    /**
     * end parentheses token type
     */
    EndParensTokenType,
    /**
     * parentheses token type
     */
    ParensTokenType,
    /**
     * whitespace token type
     */
    WhitespaceTokenType,
    /**
     * include match token type
     */
    IncludeMatchTokenType,
    /**
     * dash match token type
     */
    DashMatchTokenType,
    /**
     * equal match token type
     */
    EqualMatchTokenType,
    /**
     * less than token type
     */
    LtTokenType,
    /**
     * less than or equal to token type
     */
    LteTokenType,
    /**
     * greater than token type
     */
    GtTokenType,
    /**
     * greater than or equal to token type
     */
    GteTokenType,
    /**
     * pseudo-class token type
     */
    PseudoClassTokenType,
    /**
     * pseudo-class function token type
     */
    PseudoClassFuncTokenType,
    /**
     * delimiter token type
     */
    DelimTokenType,
    /**
     * URL token type
     */
    UrlTokenTokenType,
    /**
     * end of file token type
     */
    EOFTokenType,
    /**
     * important token type
     */
    ImportantTokenType,
    /**
     * color token type
     */
    ColorTokenType,
    /**
     * attribute token type
     */
    AttrTokenType,
    /**
     * bad comment token type
     */
    BadCommentTokenType,
    /**
     * bad cdo token type
     */
    BadCdoTokenType,
    /**
     * bad URL token type
     */
    BadUrlTokenType,
    /**
     * bad string token type
     */
    BadStringTokenType,
    /**
     * binary expression token type
     */
    BinaryExpressionTokenType,
    /**
     * unary expression token type
     */
    UnaryExpressionTokenType,
    /**
     * flex token type
     */
    FlexTokenType,
    /**
     *  token list token type
     */
    ListToken,
    /* arithmetic tokens */
    /**
     * addition token type
     */
    Add,
    /**
     * multiplication token type
     */
    Mul,
    /**
     * division token type
     */
    Div,
    /**
     * subtraction token type
     */
    Sub,
    /* new tokens */
    /**
     * column combinator token type
     */
    ColumnCombinatorTokenType,
    /**
     * contain match token type
     */
    ContainMatchTokenType,
    /**
     * start match token type
     */
    StartMatchTokenType,
    /**
     * end match token type
     */
    EndMatchTokenType,
    /**
     * match expression token type
     */
    MatchExpressionTokenType,
    /**
     * namespace attribute token type
     */
    NameSpaceAttributeTokenType,
    /**
     * fraction token type
     */
    FractionTokenType,
    /**
     * identifier list token type
     */
    IdenListTokenType,
    /**
     * grid template function token type
     */
    GridTemplateFuncTokenType,
    /**
     * keyframe rule node type
     */
    KeyframesRuleNodeType,
    /**
     * class selector token type
     */
    ClassSelectorTokenType,
    /**
     * universal selector token type
     */
    UniversalSelectorTokenType,
    /**
     * child combinator token type
     */
    ChildCombinatorTokenType, // >
    /**
     * descendant combinator token type
     */
    DescendantCombinatorTokenType, // whitespace
    /**
     * next sibling combinator token type
     */
    NextSiblingCombinatorTokenType, // +
    /**
     * subsequent sibling combinator token type
     */
    SubsequentSiblingCombinatorTokenType, // ~
    /**
     * nesting selector token type
     */
    NestingSelectorTokenType, // &
    /**
     * media query condition token type
     */
    MediaQueryConditionTokenType,
    /**
     * media feature token type
     */
    MediaFeatureTokenType,
    /**
     * media feature only token type
     */
    OnlyTokenType,
    /**
     * media feature not token type
     */
    NotTokenType,

    /**
     * media feature and token type
     */
    AndTokenType,
    /**
     * media feature or token type
     */
    OrTokenType,
    /**
     * pseudo page token type
     */
    PseudoPageTokenType,
    /**
     * pseudo element token type
     */
    PseudoElementTokenType,
    /**
     * keyframe at rule node type
     */
    KeyframesAtRuleNodeType,

    /* css module nodes */

    /**
     * composes token node type
     */
    ComposesSelectorNodeType,

    /**
     * css variable token type
     */
    CssVariableTokenType,

    /**
     * css variable import token type
     */
    CssVariableImportTokenType,

    /**
     * css variable declaration map token type
     */
    CssVariableDeclarationMapTokenType,

    /**
     * media range query token type
     */
    MediaRangeQueryTokenType,

    /**
     * supports query condition token type
     */
    SupportsQueryConditionTokenType,

    /**
     * supports query unary condition token type
     */
    SupportsQueryUnaryConditionTokenType,

    /**
     * when else query condition token type
     */
    WhenElseQueryConditionTokenType,

    /**
     * when else query unary condition token type
     */
    WhenElseUnaryConditionTokenType,
    /**
     * container style range token type
     */

    ContainerStyleRangeTokenType,

    /**
     * '*'
     */
    Star,
    /**
     * '+'
     */
    Plus,
    /**
     * '~'
     */
    Tilda,
    /**
     * '|'
     */
    PipeTokenType,
    /**
     * '::'
     */
    DoubleColonTokenType,

    /**
     * math function token type  such as'calc(' etc.
     */
    MathFunctionTokenType,

    /**
     * transform function token type such as 'translate(' etc.
     */
    TransformFunctionTokenType,

    /**
     * when function token type such as 'supports(' etc.
     */

    WhenElseFunctionTokenType,

    /**
     * general enclosed function token type 'font-tech(' etc.
     */
    GeneralEnclosedFunctionTokenType,

    /**
     * supports function token type such as 'at-rule('
     */
    SupportsFunctionTokenType,

    /**
     * container function token type such as 'style(' or 'scroll-state('
     */
    ContainerFunctionTokenType,

    /**
     * unrecognized node token type
     */
    RawNodeTokenType,
    /**
     * media query boolean token type
     * at-rule media not ()
     * at-rule media only ()
     */
    MediaQueryUnaryFeatureTokenType,

    /**
     * grid template function token type such as 'minmax('
     */
    GridTemplateFuncTokenDefType,
    /**
     * image function token type such as 'image(' etc.
     */
    ImageFunctionTokenDefType,
    /**
     * function token type such as 'view(' etc.
     */
    TimelineFunctionTokenDefType,
    /**
     * function token type
     */
    FunctionTokenDefType,
    /**
     * timing function token type such as 'linear(' etc.
     */
    TimingFunctionTokenDefType,
    /**
     * color function token type such as 'rgb(' etc.
     */
    ColorFunctionTokenDefType,
    /**
     * math function token type such as 'calc(' etc.
     */
    MathFunctionTokenDefType,
    /**
     * container function token type such as 'style(' or 'scroll-state('
     */
    ContainerFunctionTokenDefType,
    /**
     * url function token type 'url('
     */
    UrlFunctionTokenDefType,

    /**
     * pseudo-class function token type
     */
    PseudoClassFunctionTokenDefType,

    /**
     * transform function token type such as 'translate(' etc.
     */
    TransformFunctionTokenDefType,

    /**
     * when function token type such as 'supports(' or 'media('
     */

    WhenElseFunctionTokenDefType,

    /**
     * general enclosed function token type 'font-tech(' etc.
     */
    GeneralEnclosedFunctionTokenDefType,

    /**
     * supports function token type 'font-tech('
     */
    SupportsFunctionTokenDefType,

    /**
     * custom function token type '--function-name('
     */
    CustomFunctionTokenDefType,

    /**
     * custom function token type
     */
    CustomFunctionTokenType,

    /**
     * function tokens such as 'var(', 'env(', 'if(')
     */
    WildCardFunctionTokenDefType,

    /**
     * function such as 'var()', 'env()', 'if()'
     */
    WildCardFunctionTokenType,

    /**
     * if condition token
     */
    IfConditionTokenType,

    /**
     * if-Else condition token
     */
    IfElseConditionTokenType,

    /**
     * wrapped values token type like {Arial, sans-serif}
     */
    WrappedValuesTokenType,

    /**
     * list of arena tokens (binary expression operands)
     */
    ListTokenType,

    /**
     * infinity token
     */
    NaNTokenType,
    /**
     * infinity token
     */
    InfinityTokenType,

    /**
     * negative infinity token
     */
    NegativeInfinityTokenType,

    /**
     * CSS type token
     */
    CssTypeTokenType,

    /**
     * user defined dimension token type
     */
    UserDefinedDimensionTokenType,

    /**
     * unicode range token type: `U+0025-00FF`, `U+4??`. the token is rendered as it is
     */
    UniCodeRange,

    /**
     * attr function token type 'attr('. like the wildcard functions (`var()`, `env()`, `if()`), attr() is substituted
     * by any value
     */
    AttrFunctionTokenDefType,

    /**
     * attr function 'attr()'. like the wildcard functions (`var()`, `env()`, `if()`), attr() is substituted by any
     * value
     */
    AttrFunctionTokenType,

    /**
     * line names token type: the identifiers of `[a b]` in the value of a grid property (`'[' <custom-ident>* ']'`).
     * the brackets are not tokens of the list: they are added when the token is rendered
     */
    LineNamesTokenType,

    /**
     * image token type: a constant that matches `<image>`. `none`, the alternative of `<image>` (`<image> | none`):
     * `background-image: none`, `light-dark(none, url(a.png))`. it is not a function, like a named color is a color. the
     * images are the tokens of type {@link ImageTokenType} and {@link ImageFunctionTokenType}
     */
    ImageTokenType,
    /* aliases */

    /**
     * alias for time token type
     */
    Time = TimeTokenType,
    /**
     * alias for identifier token type
     */
    Iden = IdenTokenType,
    /**
     * alias for end of file token type
     */
    EOF = EOFTokenType,
    /**
     * alias for hash token type
     */
    Hash = HashTokenType,
    /**
     * alias for flex token type
     */
    Flex = FlexTokenType,
    /**
     * alias for angle token type
     */
    Angle = AngleTokenType,
    /**
     * alias for color token type
     */
    Color = ColorTokenType,
    /**
     * alias for comma token type
     */
    Comma = CommaTokenType,
    /**
     * alias for string token type
     */
    String = StringTokenType,
    /**
     * alias for length token type
     */
    Length = LengthTokenType,
    /**
     * alias for number token type
     */
    Number = NumberTokenType,
    /**
     * alias for percentage token type
     */
    Perc = PercentageTokenType,
    /**
     * alias for literal token type
     */
    Literal = LiteralTokenType,
    /**
     * alias for comment token type
     */
    Comment = CommentTokenType,
    /**
     * alias for url function token type
     */
    UrlFunc = UrlFunctionTokenType,
    /**
     * alias for dimension token type
     */
    Dimension = DimensionTokenType,
    /**
     * alias for frequency token type
     */
    Frequency = FrequencyTokenType,
    /**
     * alias for resolution token type
     */
    Resolution = ResolutionTokenType,
    /**
     * alias for whitespace token type
     */
    Whitespace = WhitespaceTokenType,
    /**
     * alias for identifier list token type
     */
    IdenList = IdenListTokenType,
    /**
     * alias for line names token type
     */
    LineNames = LineNamesTokenType,
    /**
     * alias for dashed identifier token type
     */
    DashedIden = DashedIdenTokenType,
    /**
     * alias for grid template function token type
     */
    GridTemplateFunc = GridTemplateFuncTokenType,
    /**
     * alias for image function token type
     */
    ImageFunc = ImageFunctionTokenType,
    /**
     * alias for image token type
     */
    Image = ImageTokenType,
    /**
     * alias for comment node type
     */
    CommentNodeType = CommentTokenType,
    /**
     * alias for cdata section node type
     */
    CDOCOMMNodeType = CDOCOMMTokenType,
    /**
     * alias for timing function token type
     */
    TimingFunction = TimingFunctionTokenType,
    /**
     * alias for timeline function token type
     */
    TimelineFunction = TimelineFunctionTokenType,
}

/**
 * Supported color types enum
 */
export enum ColorType {
    /**
     * the color type is not known yet (the color function has not been parsed)
     */
    NONE = 0,
    /**
     * system colors
     */
    SYS,
    /**
     * deprecated system colors
     */
    DPSYS,
    /**
     * named colors
     */
    LIT,
    /**
     * colors as hex values
     */
    HEX,
    /**
     * colors as rgb values
     */
    RGBA,
    /**
     * colors using rgb
     */
    HSLA,
    /**
     * colors using hwb
     */
    HWB,
    /**
     * colors using cmyk
     */
    CMYK,
    /**
     * colors using oklab
     * */
    OKLAB,
    /**
     * colors using oklch
     * */
    OKLCH,
    /**
     * colors using lab
     */
    LAB,
    /**
     * colors using lch
     */
    LCH,
    /**
     * colors using color() function
     */
    COLOR,
    /**
     * color using srgb
     */
    SRGB,
    /**
     * color using prophoto-rgb
     */
    PROPHOTO_RGB,
    /**
     * color using a98-rgb
     */
    A98_RGB,
    /**
     * color using rec2020
     */
    REC2020,
    /**
     * color using display-p3
     */
    DISPLAY_P3,
    /**
     * color using srgb-linear
     */
    SRGB_LINEAR,
    /**
     * color using xyz-d50
     */
    XYZ_D50,
    /**
     * color using xyz-d65
     */
    XYZ_D65,
    /**
     * light-dark() color function
     */
    LIGHT_DARK,
    /**
     * color-mix() color function
     */
    COLOR_MIX,
    /**
     * non-standard color
     */
    NON_STD,
    /**
     * custom color
     */
    CUSTOM_COLOR,
    /**
     * alpha() color function
     */
    ALPHA,

    /**
     * color using display-p3-linear
     */
    DISPLAY_P3_LINEAR,
    /**
     * Contrast color
     */
    CONTRAST_COLOR,

    /**
     * color layers
     */
    COLOR_LAYERS,
    /**
     * color using rec2100-pq (hdr, `color(rec2100-pq r g b)`), see {@link hdrColorTypes}
     */
    REC2100_PQ,
    /**
     * color using rec2100-hlg (hdr, `color(rec2100-hlg r g b)`), see {@link hdrColorTypes}
     */
    REC2100_HLG,
    /**
     * color using rec2100-linear (hdr, `color(rec2100-linear r g b)`), see {@link hdrColorTypes}
     */
    REC2100_LINEAR,
    /**
     * jzazbz() color function (hdr), see {@link hdrColorTypes}
     */
    JZAZBZ,
    /**
     * jzczhz() color function (hdr), see {@link hdrColorTypes}
     */
    JZCZHZ,
    /**
     * ictcp() color function (hdr), see {@link hdrColorTypes}
     */
    ICTCP,
    /**
     * alias for rgba
     */
    RGB = RGBA,
    /**
     * alias for hsl
     */
    HSL = HSLA,
    /**
     * alias for xyz-d65
     */
    XYZ = XYZ_D65,
    /**
     * alias for cmyk
     */
    DEVICE_CMYK = CMYK,
}

/**
 * Supported module case transform
 */
export enum ModuleCaseTransformEnum {
    /**
     * export class names as-is
     */
    IgnoreCase = 0x1,
    /**
     * transform mapping key name to camel case
     */
    CamelCase = 0x2,
    /**
     * transform class names and mapping key name to camel case
     */
    CamelCaseOnly = 0x4,
    /**
     * transform mapping key name to dash case
     */
    DashCase = 0x8,
    /**
     * transform class names and mapping key name to dash case
     */
    DashCaseOnly = 0x10,
}

/**
 * Supported module scope
 */
export enum ModuleScopeEnumOptions {
    /**
     * use the global scope
     */
    Global = 0x20,
    /**
     * use the local scope
     */
    Local = 0x40,
    /**
     * do not allow selector without an id or class
     */
    Pure = 0x80,
    /**
     * export using ICSS module format
     */
    ICSS = 0x100,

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
    Shortest = 0x200,
}

/**
 * Options returned by the filters of {@link AstArena.walk} and {@link AstArena.walkValues}
 */
export enum WalkerOptionEnum {
    /**
     * ignore the current node and its children
     */
    Ignore = 1 << 0,
    /**
     * stop walking the tree
     */
    Stop = 1 << 1,
    /**
     * ignore the current node and process its children
     */
    Children = 1 << 2,
    /**
     * ignore the current node children
     */
    IgnoreChildren = 1 << 3,
}

/**
 * Event types of the {@link AstArena.walkValues} filter
 */
export enum WalkerEvent {
    /**
     * enter node
     */
    Enter = 0x1,
    /**
     * leave node
     */
    Leave = 0x2,
}

/**
 * Merge of the adjacent rules, see {@link ParserOptions.mergeRules}. `true` is a shortcut for
 * {@link MergeRulesEnum.All}, `false` for {@link MergeRulesEnum.None}
 */
export enum MergeRulesEnum {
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
    All = 2,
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
export enum ParseMode {
    /**
     * the declaration values are not parsed: a value is the text of its source without the whitespace and the comments
     * that are not significant (a node with {@link EnumAstNodeStatus.Raw} and {@link EnumAstNodeStatus.Unvalidated}).
     * they are parsed with {@link ParseMode.PARSE_VALUES} or with css modules. the css is not validated, the ast and the output are not minified: `minify`, `minifyValues` and
     * `convertColor` are `false`
     */
    SKIP_VALUES = 0x1,
    /**
     * the at-rule preludes and the selectors are not parsed, like the values of {@link ParseMode.SKIP_VALUES}.
     * `@import` and `@charset` are not parsed either: only the whitespace and the balanced tokens are checked,
     * `@charset` requires a single space and a double quoted string
     */
    SKIP_PRELUDES_AND_SELECTORS = 0x2,
    /**
     * the values, the at-rule preludes and the selectors are not parsed ({@link ParseMode.SKIP_VALUES} and
     * {@link ParseMode.SKIP_PRELUDES_AND_SELECTORS}): the output is the css without the whitespace and the comments (they
     * are kept with `removeComments: false`),
     * the css is not validated nor minified, `render()` does not minify: `minify`, `minifyValues` and `convertColor` are
     * `false`. the values, the preludes and the selectors are parsed with {@link ParseMode.PARSE_VALUES} and
     * {@link ParseMode.PARSE_PRELUDES_AND_SELECTORS}
     */
    WHITE_SPACE = 0x3,
    /**
     * the ast is not minified, the duplicate declarations of a rule are dropped while it is parsed, the rules are not
     * merged and the values are minified when they are rendered (the former `fastMode: true`)
     */
    FAST = 0x4,
    /**
     * the css is parsed, validated and minified as set by the other options
     */
    DEFAULT = 0x8,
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
    PARSE_VALUES = 0x10,
    /**
     * the at-rule preludes and the selectors are parsed in a skip mode ({@link ParseMode.WHITE_SPACE},
     * {@link ParseMode.SKIP_PRELUDES_AND_SELECTORS}): the css is scanned like {@link ParseMode.WHITE_SPACE}, the rules and
     * the at-rules are tokenized from their source and parsed. the css is still not validated nor minified, the rules
     * and the at-rules have {@link EnumAstNodeStatus.Unvalidated}. no effect without a skip mode. with
     * {@link ParseMode.PARSE_VALUES}, the css is fully parsed
     */
    PARSE_PRELUDES_AND_SELECTORS = 0x20,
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
    PARSE_CUSTOM_PROPERTIES = 0x40,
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
export enum Features {
    /**
     * no feature
     */
    NONE = 0,
    /**
     * expand the nested rules (`.a { .b { color: red } }` is `.a .b { color: red }`). replaces the deprecated option
     * `expandNestingRules`
     */
    EXPAND_NESTING_RULES = 1 << 0,
    /**
     * alias of {@link EXPAND_IF_SYNTAX}
     *
     * @deprecated use {@link EXPAND_IF_SYNTAX}
     */
    IF_SYNTAX = 1 << 1,
    // declared after its alias: the name of the value (`Features[2]`) is `EXPAND_IF_SYNTAX`
    /**
     * convert the `if()` function into legacy syntax. replaces the deprecated option `expandIfSyntax`
     */
    EXPAND_IF_SYNTAX = 1 << 1,
    /**
     * evaluate the mixins and the custom functions. replaces the deprecated option `evaluateMixins`
     */
    MIXINS = 1 << 2,
    /**
     * remove the vendor prefixes. replaces the deprecated option `removePrefix`
     */
    REMOVE_PREFIXES = 1 << 3,
    /**
     * alias of {@link LOWER_HDR_COLORS}
     *
     * @deprecated use {@link LOWER_HDR_COLORS}
     */
    HDR_COLORS = 1 << 4,
    // declared after its alias: the name of the value (`Features[16]`) is `LOWER_HDR_COLORS`
    /**
     * convert the hdr colors (see {@link hdrColorTypes}) to {@link ParserOptions.hdrColorType}: a converted copy of each
     * declaration that contains an hdr color is rendered before it, for the browsers that do not support the hdr colors.
     * the copy is not inserted in the ast. opt-in: not part of {@link DEFAULT} nor of {@link ALL}
     */
    LOWER_HDR_COLORS = 1 << 4,
    /**
     * compute the math functions (`calc()`, `min()`, `clamp()`, ...). set by default. replaces the deprecated option
     * `computeCalcExpression`
     */
    COMPUTE_CALC_EXPRESSION = 1 << 5,
    /**
     * compute the shorthand properties (`margin-top`, `margin-right`, ... are `margin`). set by default. replaces the
     * deprecated option `computeShorthand`
     */
    COMPUTE_SHORTHAND = 1 << 6,
    /**
     * compute the css transform functions. set by default. replaces the deprecated option `computeTransform`
     */
    COMPUTE_TRANSFORM = 1 << 7,
    /**
     * replace the css variables with their value when it can be done safely. replaces the deprecated option
     * `inlineCssVariables`
     */
    INLINE_CSS_VARIABLES = 1 << 8,
    /**
     * optimize the selectors: remove the redundant selectors, factor the selectors with `:is()`. set by default. it is
     * only cleared with {@link EXPAND_NESTING_RULES}: the nesting of the rules reads the optimized selectors
     */
    OPTIMIZE_SELECTORS = 1 << 9,
    /**
     * minify the ast: the rules are merged and nested, the duplicate declarations are removed and the minification
     * features are applied. set by default. it only applies with `minify: true`: `minify: false` does not minify the ast.
     * replaces the deprecated option `minifyAST`
     */
    MINIFY_AST = 1 << 10,
    /**
     * alias of {@link REMOVE_EMPTY_RULES}
     *
     * @deprecated use {@link REMOVE_EMPTY_RULES}
     */
    REMOVE_EMPTY = 1 << 11,
    // declared after its alias: the name of the value (`Features[2048]`) is `REMOVE_EMPTY_RULES`
    /**
     * remove the empty rules and at-rules. set by default, in all the modes (see {@link ParseMode}): it is cheap.
     * replaces the deprecated option `removeEmpty`
     */
    REMOVE_EMPTY_RULES = 1 << 11,
    /**
     * remove the `@charset` at-rules. set by default. replaces the deprecated option `removeCharset`
     */
    REMOVE_CHARSET = 1 << 12,
    /**
     * remove the duplicate and overridden declarations. set by default. the properties listed in
     * {@link ParserOptions.preserveDeclarations} or {@link ParserOptions.removeDuplicateDeclarations} (a string or an
     * array of strings) keep their duplicate declarations. replaces the deprecated boolean values of the option
     * `removeDuplicateDeclarations`
     */
    REMOVE_DUPLICATE_DECLARATIONS = 1 << 13,
    /**
     * keep the mixins and the custom functions once they are evaluated by {@link MIXINS}: by default, the evaluated
     * mixins and custom functions, and the mixins that are not referenced, are dropped and replaced with a comment. it
     * is not set by {@link ALL}. replaces the deprecated option `keepMixins`
     */
    KEEP_MIXINS = 1 << 14,
    /**
     * replace the custom media queries (`@custom-media`) with their value: `@custom-media --modern (color), (hover);
     * @media (--modern) and (width > 1024px)` is `@media ((color) or (hover)) and (width > 1024px)`. the custom media
     * queries that are replaced are replaced with a comment, the invalid custom media queries are not replaced
     */
    INLINE_CUSTOM_MEDIA = 1 << 15,
    /**
     * trace the validation of the declarations: the syntaxes that matched the tokens of a valid value are stored, read
     * them with `arena.getTrace(id)`. requires `validation`. a value is traced once: the declarations that have the same
     * value share its trace, like its validation. a value that an arena cached without the flag is traced the first time
     * a parse with the flag reads it, and its trace is cached. a visitor that changes a declaration removes its trace, see `validateSyntax()`. it is not set by
     * {@link DEFAULT} and {@link ALL}
     */
    TRACE_VALIDATION = 1 << 16,
    /**
     * the default features: {@link COMPUTE_CALC_EXPRESSION}, {@link COMPUTE_SHORTHAND}, {@link COMPUTE_TRANSFORM},
     * {@link OPTIMIZE_SELECTORS}, {@link MINIFY_AST}, {@link REMOVE_EMPTY_RULES}, {@link REMOVE_CHARSET},
     * {@link REMOVE_DUPLICATE_DECLARATIONS}
     * {@link INLINE_CUSTOM_MEDIA}
     */
    DEFAULT = COMPUTE_CALC_EXPRESSION |
        COMPUTE_SHORTHAND |
        COMPUTE_TRANSFORM |
        OPTIMIZE_SELECTORS |
        MINIFY_AST |
        REMOVE_EMPTY_RULES |
        REMOVE_CHARSET |
        REMOVE_DUPLICATE_DECLARATIONS |
        INLINE_CUSTOM_MEDIA,
    /**
     * every feature but {@link KEEP_MIXINS}, {@link LOWER_HDR_COLORS} and {@link TRACE_VALIDATION}: the evaluated mixins are dropped. the hdr colors are
     * not supported by the browsers yet: their fallbacks are opt-in, `Features.ALL | Features.LOWER_HDR_COLORS`
     */
    ALL = EXPAND_NESTING_RULES |
        EXPAND_IF_SYNTAX |
        MIXINS |
        REMOVE_PREFIXES |
        COMPUTE_CALC_EXPRESSION |
        COMPUTE_SHORTHAND |
        COMPUTE_TRANSFORM |
        INLINE_CSS_VARIABLES |
        INLINE_CUSTOM_MEDIA |
        OPTIMIZE_SELECTORS |
        MINIFY_AST |
        REMOVE_EMPTY_RULES |
        REMOVE_CHARSET |
        REMOVE_DUPLICATE_DECLARATIONS,
}

/**
 * the bit of the arena `flags` column of the first syntax lowering feature, see {@link SyntaxLoweredEnum}
 * @private
 */
export const SYNTAX_LOWERED_SHIFT: number = 27;

/**
 * the syntax lowering features applied to a node, stored in the arena `flags` column (bits 27 - 31): a node is lowered
 * once by each feature, a node may be lowered by several features. each flag is the flag of the feature in
 * {@link Features} shifted by {@link SYNTAX_LOWERED_SHIFT}. for internal use
 * @private
 */
export enum SyntaxLoweredEnum {
    /**
     * the nested rules of the node are expanded, see {@link Features.EXPAND_NESTING_RULES}
     */
    ExpandNestingRulesLowered = Features.EXPAND_NESTING_RULES << SYNTAX_LOWERED_SHIFT,
    /**
     * the `if()` functions of the node are converted, see {@link Features.EXPAND_IF_SYNTAX}
     */
    IfSyntaxLowered = Features.EXPAND_IF_SYNTAX << SYNTAX_LOWERED_SHIFT,
    /**
     * the mixins of the node are evaluated, see {@link Features.MIXINS}
     */
    MixinsLowered = Features.MIXINS << SYNTAX_LOWERED_SHIFT,
    /**
     * the vendor prefixes of the node are removed, see {@link Features.REMOVE_PREFIXES}
     */
    PrefixesLowered = Features.REMOVE_PREFIXES << SYNTAX_LOWERED_SHIFT,
    /**
     * the converted copy of the declaration is inserted before it, see {@link Features.LOWER_HDR_COLORS}
     *
     * @deprecated the converted copy is rendered, it is not inserted in the ast: the flag is not set
     */
    HdrColorLowered = Features.LOWER_HDR_COLORS << SYNTAX_LOWERED_SHIFT,
}
