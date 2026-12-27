import type { PlainToken, Token } from "./token.d.ts";
import type { AstArena } from "../ast/arena.ts";
import type { AstArenaNode } from "../ast/arena-node.ts";
import type {
    AstAtRule,
    AstDeclaration,
    AstKeyframesAtRule,
    AstKeyframesRule,
    AstNode,
    AstRule,
    PlainAstNode,
} from "./ast.d.ts";
import { WalkerEvent } from "../ast/types.ts";
import { EnumToken } from "../ast/types.ts";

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
export interface ParsedVisitorHandlers {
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
