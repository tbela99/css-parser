import {
    findUnknownUnit,
    isHexColor,
    isIdentColor,
    isValidColor,
    normalizeUrl,
    parseColor,
    renamedPrefixedProperties,
    renamedStandardNames,
} from "../syntax/syntax.ts";
import { camelize, dasherize, equalsIgnoreCase, lowercase } from "./utils/text.ts";
import { renderValue } from "../printer/render.ts";
import { StringFlag } from "../ast/strings.ts";
import {
    ColorType,
    EnumAstNodeStatus,
    EnumToken,
    MergeRulesEnum,
    ModuleCaseTransformEnum,
    ModuleScopeEnumOptions,
    Features,
    ParseMode,
    WalkerEvent,
} from "../ast/types.ts";
import { mergeRules, minify } from "../ast/minify.ts";
import { applySkipModeOptions, parseMode, resolveFeatures } from "./feature-options.ts";
import {
    dropIdenticalDeclaration,
    parseRawInput,
    parseRawNode,
    rawString,
    SKIP_ALL,
    skipFlags,
    type RawStatementParser,
} from "./utils/raw.ts";
import { isWhiteSpace, RAW_SELECTOR } from "./utils/trim.ts";
import {
    clearDeclarations,
    keptDeclarations,
    msAliases,
    msStandards,
    resetDeclarations,
    startDeclarations,
    trackDeclaration,
    trackedDeclaration,
} from "./utils/duplicates.ts";
import { createParseInfo, Tokenizer, TokenValueField } from "./tokenize.ts";
import { validateOnDemand } from "./declaration/list.ts";
import type { CssInput } from "./input.ts";
import { ResponseType } from "../types.ts";
import { type ArenaParseSettings, AstArena, TokenField } from "../ast/arena.ts";
import { ARENAID, AstArenaNode } from "../ast/arena-node.ts";
import type {
    AstAtRule,
    AstComment,
    AstDeclaration,
    AstKeyframesAtRule,
    AstKeyframesRule,
    AstNode,
    AstRule,
    AstStyleSheet,
    ErrorDescription,
    GenericVisitorAstNodeHandlerMap,
    GenericVisitorAstNodeSyncHandlerMap,
    GenericVisitorHandler,
    GenericVisitorResult,
    LoadResult,
    ModuleSyncOptions,
    ParsedVisitorHandlers,
    MergedInput,
    ParseInfo,
    ParseResult,
    ParseResultStats,
    StatsNodeLocation,
    ParserEvents,
    ParserOptions,
    ParserSyncOptions,
    PlainAstNode,
    PlainToken,
    RenderOptions,
    ResolvedPath,
    Token,
    VisitorNodeMap,
} from "../@types/index.d.ts";
import { pageMarginBoxType, tokensfuncDefMap, isFunctionDefType, isComputedLater, isFunctionType } from "../syntax/constants.ts";
import { aliasColorSpace } from "../syntax/color/utils/color-type.ts";
import { hash, hashAlgorithms, syncHash } from "../parser/utils/hash.ts";
import { parseScopeSelector, parseSelector } from "./utils/selector.ts";
import { checkColor, parseDeclaration, unclosedToken } from "./utils/declaration.ts";
import { getAtRuleSyntax } from "../validation/config.ts";
import {
    createValidationContext,
    matchAllSyntaxes,
    matchSelectorSyntax,
    trimArray,
} from "../validation/match.ts";
import { resetChangedDeclarations, snapshotDeclarations } from "../validation/trace.ts";
import type { DeclarationSnapshot } from "../validation/trace.ts";
import type { ValidationToken } from "../validation/parser/types.d.ts";
import { matchAtRuleImportSyntax } from "./utils/at-rule-import.ts";
import type { ValidationMatch } from "../validation/types.d.ts";
import { matchAtRuleWhenElseSyntax } from "./utils/at-rule-when-else.ts";
import { parseAtRuleSupportSyntax } from "./utils/at-rule-support.ts";
import { trimWhiteSpaceTokens } from "./utils/token.ts";
import { containerKeywordFeatures, parseAtRuleContainerQueryList } from "./utils/at-rule-container.ts";
import { parseMediaqueryList } from "./utils/at-rule-media.ts";
import { matchAtRuleSyntax } from "./utils/at-rule.ts";
import { parseAtRuleFontFeatureValues } from "./utils/at-rule-font-feature-values.ts";
import { minifyConditionList } from "./utils/at-rule-condition.ts";
import { matchGenericSyntax, matchOperatorFunction, separateOperators } from "./utils/at-rule-generic.ts";
import { memoize } from "./utils/cache.ts";
import { ArenaMemos } from "../ast/cache.ts";
import { SourceFile } from "./source.ts";
import { dirname } from "../fs/resolve.ts";
import { NodeWalker, ValueWalker } from "../ast/walk.ts";
import { EvaluateMixinFeature } from "../ast/features/mixin.ts";

/**
 * the grid properties whose idents are scoped by the css modules
 */
const gridProperties: Set<string> = new Set([
    "grid-column",
    "grid-column-start",
    "grid-column-end",
    "grid-row",
    "grid-row-start",
    "grid-row-end",
    "grid",
    "grid-area",
    "grid-template",
    "grid-template-columns",
    "grid-template-rows",
]);

/**
 * the grid properties that contain the names of the areas, in strings
 */
const gridAreasProperties: Set<string> = new Set(["grid", "grid-template", "grid-template-areas"]);

/**
 * the keywords of the grid properties that are not scoped by the css modules: they are not the name of an area or a line
 */
const gridKeywords: Set<string> = new Set([
    "auto",
    "auto-fill",
    "auto-fit",
    "auto-flow",
    "dense",
    "max-content",
    "min-content",
    "none",
    "span",
    "subgrid",
    "inherit",
    "initial",
    "revert",
    "revert-layer",
    "unset",
]);

/**
 * the animation keywords that are not scoped by the css modules
 */
const animationKeywords: Set<string> = new Set([
    "none",
    "infinite",
    "normal",
    "reverse",
    "alternate",
    "alternate-reverse",
    "forwards",
    "backwards",
    "both",
    "running",
    "paused",
    "linear",
    "ease",
    "ease-in",
    "ease-out",
    "ease-in-out",
    "step-start",
    "step-end",
    "jump-start",
    "jump-end",
    "jump-none",
    "jump-both",
    "start",
    "end",
    "inherit",
    "initial",
    "unset",
]);

/**
 * the at-rules whose prelude is a condition
 */
const conditionalAtRules: Set<string> = new Set(["media", "supports", "container", "layer", "when", "else"]);

/**
 * render a list of tokens
 */
function renderTokens(arena: AstArena, tokens: Token[] | null | undefined, options?: any): string {
    if (tokens == null || tokens.length === 0) return "";

    // the comments are removed when the stylesheet is rendered, see stripComments()
    if (options?.removeComments) {
        options = { ...options, removeComments: false };
    }

    if (options != null) return tokens.map((t) => renderValue(arena, t, options)).join("");
    return tokens.map((t) => renderValue(arena, t)).join("");
}

/**
 * the nodes passed to the visitors
 */
declare type T = AstDeclaration | AstAtRule | AstRule | AstKeyframesRule | AstKeyframesAtRule;

/**
 * allocate an at-rule node from an at-rule token
 * @param arena
 * @param atRule at-rule token: name and location
 * @param typ
 * @param tokens prelude tokens
 * @param state
 * @param errors
 * @param end last token of the at-rule
 * @param val
 * @param block
 */
function createAtRuleNode(
    arena: AstArena,
    atRule: Token,
    typ: EnumToken,
    tokens: Token[] | null,
    state: EnumAstNodeStatus,
    errors: ErrorDescription[] | null,
    end: Token,
    val: string,
    block: boolean,
): AstNode {
    const node: AstNode = arena.createAtRule(typ, arena.name[atRule], val, block, tokens, state, errors);

    arena.spanLocation(node, atRule, end);
    return node;
}

/**
 * convert a visitor result to node ids. the object views of the arena ({@link AstArenaNode}) are not copied, the views
 * of another arena are imported, plain objects are allocated in the arena
 * @param arena
 * @param replacement
 */
function visitorResult(arena: AstArena, replacement: unknown): number | number[] | null {
    if (Array.isArray(replacement)) {
        const result: number[] = [];

        for (const item of replacement) {
            if (typeof item === "number") {
                result.push(item);
            } else if (item != null && typeof item === "object") {
                result.push(arena.fromObject(item as AstArenaNode | PlainAstNode | PlainToken));
            } else {
                return null;
            }
        }

        return result;
    }

    if (typeof replacement === "number") {
        return replacement;
    }

    if (replacement != null && typeof replacement === "object") {
        return arena.fromObject(replacement as AstArenaNode | PlainAstNode | PlainToken);
    }

    return null;
}

/**
 * an @import is at the beginning of the stylesheet: only comments, `@charset`, `@layer` statements and other `@import`
 * rules precede it. the inputs of an array are parsed into the same stylesheet: an @import is checked against the
 * beginning of its input
 * @param arena
 * @param context the parent of the @import
 * @param inputStart the last node of the stylesheet before the input, 0 for the first input
 */
function isImportPosition(arena: AstArena, context: AstNode, inputStart: AstNode): boolean {
    if (arena.dataTypes[context] !== EnumToken.StyleSheetNodeType) {
        return false;
    }

    for (let node = arena.lastChild[context]; node !== 0 && node !== inputStart; node = arena.previousSibling[node]) {
        const typ: EnumToken = arena.dataTypes[node];

        if (typ === EnumToken.CommentNodeType || typ === EnumToken.CDOCOMMNodeType) {
            continue;
        }

        if (typ === EnumToken.AtRuleNodeType) {
            const name: string = arena.resolveString(arena.name[node]);

            if (
                name === "charset" ||
                name === "import" ||
                // a @layer statement, not a @layer block
                (name === "layer" && !(arena.flags[node] & EnumAstNodeStatus.HasChildren))
            ) {
                continue;
            }
        }

        return false;
    }

    return true;
}

/**
 * the raw selector of a skip mode with the languages of its `:lang()` functions normalized by the parse of the selector
 * (see normalizeLanguages()): `:lang(EN-us, en-US)` is `:lang(en-US)`
 * @param arena
 * @param tokens the parsed tokens of the selector
 * @param selector the string id of the raw selector, see rawString()
 * @returns the string id of the selector
 */
function withNormalizedLanguages(arena: AstArena, tokens: Token[], selector: number): number {
    // the `:lang()` functions in the order of the source
    const languages: string[] = [];
    const visit = (token: Token): void => {
        if (
            arena.dataTypes[token] === EnumToken.PseudoClassFuncTokenType &&
            arena.stringEqualsIgnoreCase(arena.stringValue[token], ":lang")
        ) {
            let args: string = "";

            for (let child: Token = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
                if (arena.dataTypes[child] !== EnumToken.WhitespaceTokenType && arena.dataTypes[child] !== EnumToken.CommentTokenType) {
                    args += renderValue(arena, child, { minify: false });
                }
            }

            languages.push(args + ")");
            return;
        }

        for (let child: Token = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
            visit(child);
        }
    };

    for (const token of tokens) {
        visit(token);
    }

    const source: string = arena.resolveString(selector);
    // the names of the pseudo-classes and the pseudo-elements are canonical: `:HOVER` is `:hover`
    const text: string = canonicalPseudoNames(source);

    if (languages.length === 0) {
        return text === source ? selector : arena.internString(text);
    }

    let index: number = 0;

    return arena.internString(
        text.replace(/:lang\([^)]*\)/g, (match: string): string =>
            index < languages.length ? match.slice(0, 6) + languages[index++] : match,
        ),
    );
}

/**
 * the identifiers of a prelude that {@link canonicalPrelude} renders in their canonical spelling
 */
const enum CanonicalNames {
    /**
     * the names of the features, the properties (`(DISPLAY: grid)`), the operators (`AND`) and the pseudo-classes of
     * `selector()`: a container name and a value are kept
     */
    Features,
    /**
     * {@link CanonicalNames.Features}, and the value of the keyword features of `@container`: `(orientation: LANDSCAPE)`
     */
    Container,
    /**
     * every identifier: the media types, the operators, the names and the values of the features are case-insensitive
     */
    All,
    /**
     * the names of the pseudo-classes and the pseudo-elements: the arguments of `selector()`
     */
    Selector,
}

/**
 * true if a token is the comparison of a range: `<`, `<=`, `>`, `>=`, `=`, see {@link canonicalPrelude}
 * @param arena
 * @param token
 */
function isComparison(arena: AstArena, token: Token): boolean {
    const type: EnumToken = arena.dataTypes[token];

    return (
        type === EnumToken.LtTokenType ||
        type === EnumToken.LteTokenType ||
        type === EnumToken.GtTokenType ||
        type === EnumToken.GteTokenType ||
        (type === EnumToken.DelimTokenType && arena.stringEquals(arena.stringValue[token], "="))
    );
}

/**
 * write the case-insensitive names of the prelude of an `@import` in their canonical spelling, see
 * {@link canonicalPrelude}: the media query list (`SCREEN AND (MIN-WIDTH: 1px)`), and the condition of `supports()`
 * like `@supports`. the url and the name of `layer()` are kept
 * @param arena
 * @param tokens the prelude tokens, parsed by parseTokens()
 */
function canonicalImport(arena: AstArena, tokens: Token[]): void {
    for (const token of tokens) {
        const type: EnumToken = arena.dataTypes[token];

        if (isFunctionType(type)) {
            if (arena.stringEqualsIgnoreCase(arena.stringValue[token], "supports")) {
                canonicalPrelude(arena, arena.tokens(token), CanonicalNames.Features);
            }
        } else if (type !== EnumToken.UrlFunctionTokenType && type !== EnumToken.StringTokenType) {
            canonicalPrelude(arena, [token], CanonicalNames.All);
        }
    }
}

/**
 * the case-insensitive identifiers of the tokens of a prelude of the skip modes (see {@link ParseMode.WHITE_SPACE}) in
 * their canonical spelling: the prelude is not parsed, the identifiers are rendered from their value
 * (`@media SCREEN AND (MIN-WIDTH: 1px)` is `@media screen and (min-width: 1px)`). the custom names (`--Name`) are kept
 * @param arena
 * @param tokens
 * @param names the identifiers that are case-insensitive
 */
function canonicalPrelude(arena: AstArena, tokens: Token[], names: CanonicalNames): void {
    for (let i: number = 0; i < tokens.length; i++) {
        const token: Token = tokens[i];
        const type: EnumToken = arena.dataTypes[token];

        if (type === EnumToken.WhitespaceTokenType || type === EnumToken.CommentTokenType) {
            continue;
        }

        if (isPseudoType(type)) {
            // the colon and the name are merged by parseTokens(): `:HOVER`, `:HAS(`. the value of `(display: GRID)` is kept
            if (names === CanonicalNames.All) {
                // `(orientation: LANDSCAPE)`: the keywords of the media features are case-insensitive
                canonicalIdent(arena, token);
            } else if (names === CanonicalNames.Container) {
                let previous: number = i - 1;

                while (
                    previous >= 0 &&
                    (arena.dataTypes[tokens[previous]] === EnumToken.WhitespaceTokenType ||
                        arena.dataTypes[tokens[previous]] === EnumToken.CommentTokenType)
                ) {
                    previous--;
                }

                // the value of a keyword feature: `(orientation: LANDSCAPE)`. the name is canonical already
                if (
                    previous >= 0 &&
                    arena.dataTypes[tokens[previous]] === EnumToken.IdenTokenType &&
                    containerKeywordFeatures.has(arena.resolveString(arena.stringValue[tokens[previous]]))
                ) {
                    canonicalIdent(arena, token);
                }
            } else if (names === CanonicalNames.Selector) {
                const id: number = arena.stringValue[token];
                const colons: number = arena.stringCodeAt(id, 1) === 0x3a ? 2 : 1;

                if (!(arena.stringCodeAt(id, colons) === 0x2d && arena.stringCodeAt(id, colons + 1) === 0x2d)) {
                    canonicalIdent(arena, token);
                }
            }
        } else if (type === EnumToken.IdenTokenType || isFunctionType(type)) {
            let canonical: boolean;

            if (names === CanonicalNames.Selector) {
                canonical = false;
            } else if (isFunctionType(type)) {
                // the function names are canonical when they are tokenized
                canonical = false;
            } else if (names === CanonicalNames.All) {
                canonical = true;
            } else {
                let next: number = i + 1;

                while (
                    next < tokens.length &&
                    (arena.dataTypes[tokens[next]] === EnumToken.WhitespaceTokenType ||
                        arena.dataTypes[tokens[next]] === EnumToken.CommentTokenType)
                ) {
                    next++;
                }

                let previous: number = i - 1;

                while (
                    previous >= 0 &&
                    (arena.dataTypes[tokens[previous]] === EnumToken.WhitespaceTokenType ||
                        arena.dataTypes[tokens[previous]] === EnumToken.CommentTokenType)
                ) {
                    previous--;
                }

                // the name of a feature or a property: `(MIN-WIDTH: 1px)`, the colon may be merged with the value. the
                // name of a range: `(WIDTH > 1px)`, `(1px < WIDTH)`
                canonical =
                    (next < tokens.length &&
                        (arena.dataTypes[tokens[next]] === EnumToken.ColonTokenType ||
                            isPseudoType(arena.dataTypes[tokens[next]]) ||
                            isComparison(arena, tokens[next]))) ||
                    (previous >= 0 && isComparison(arena, tokens[previous])) ||
                    arena.stringEqualsIgnoreCase(arena.stringValue[token], "and") ||
                    arena.stringEqualsIgnoreCase(arena.stringValue[token], "or") ||
                    arena.stringEqualsIgnoreCase(arena.stringValue[token], "not");
            }

            if (canonical) {
                canonicalIdent(arena, token);
            }
        }

        if (arena.firstToken[token] !== 0) {
            const children: Token[] = [];

            for (let child: Token = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
                children.push(child);
            }

            canonicalPrelude(
                arena,
                children,
                names === CanonicalNames.Selector ||
                    (isFunctionType(type) && arena.stringEqualsIgnoreCase(arena.stringValue[token], "selector"))
                    ? CanonicalNames.Selector
                    : names,
            );
        }
    }
}

/**
 * true if a token is a pseudo-class, a pseudo-element or a pseudo-class function
 * @param type
 */
function isPseudoType(type: EnumToken): boolean {
    return (
        type === EnumToken.PseudoClassTokenType ||
        type === EnumToken.PseudoElementTokenType ||
        type === EnumToken.PseudoClassFuncTokenType
    );
}

/**
 * the value of a token in lowercase, rendered from its value: see {@link EnumAstNodeStatus.SourceText}
 * @param arena
 * @param token
 */
function canonicalIdent(arena: AstArena, token: Token): void {
    const id: number = arena.stringValue[token];
    const lower: number = arena.lowerStringId(id);

    if (lower !== id) {
        arena.stringValue[token] = lower;
        arena.flags[token] &= ~EnumAstNodeStatus.SourceText;
    }
}

/**
 * the text of a selector whose pseudo-class and pseudo-element names are in their canonical spelling: the names are
 * case-insensitive and the known names are in lowercase, `a:HOVER::BEFORE` is `a:hover::before`. the strings, the
 * escape sequences (`.md\\:HOVER`) and the custom names (`:--Name`) are kept. the text itself when nothing changes
 * @param text
 */
function canonicalPseudoNames(text: string): string {
    let result: string | null = null;
    let last: number = 0;

    for (let i: number = 0; i < text.length; i++) {
        const code: number = text.charCodeAt(i);

        if (code === 0x5c) {
            // an escape sequence: the next code unit is not a colon
            i++;
        } else if (code === 0x22 || code === 0x27) {
            // a string: `[title=":HOVER"]`
            i++;

            while (i < text.length && text.charCodeAt(i) !== code) {
                if (text.charCodeAt(i) === 0x5c) {
                    i++;
                }

                i++;
            }
        } else if (code === 0x5d) {
            // the modifier of an attribute selector: `[a=b I]` is `[a=b i]`
            let k: number = i - 1;

            while (k > 0 && isWhiteSpace(text.charCodeAt(k))) {
                k--;
            }

            const flag: number = text.charCodeAt(k);

            if ((flag === 0x49 || flag === 0x53) && k > 0 && isWhiteSpace(text.charCodeAt(k - 1))) {
                result = (result ?? "") + text.slice(last, k) + String.fromCharCode(flag + 0x20);
                last = k + 1;
            }
        } else if (code === 0x3a) {
            let start: number = i + 1;

            if (text.charCodeAt(start) === 0x3a) {
                start++;
            }

            // `:--name`: a custom selector keeps its case
            if (text.charCodeAt(start) === 0x2d && text.charCodeAt(start + 1) === 0x2d) {
                i = start + 1;
                continue;
            }

            let end: number = start;
            let upper: boolean = false;

            for (; end < text.length; end++) {
                const c: number = text.charCodeAt(end);

                if (c >= 0x41 && c <= 0x5a) {
                    upper = true;
                } else if (!((c >= 0x61 && c <= 0x7a) || (c >= 0x30 && c <= 0x39) || c === 0x2d || c === 0x5f)) {
                    break;
                }
            }

            // a name with an escape sequence or a non ascii code unit is kept
            if (upper && text.charCodeAt(end) !== 0x5c && !(text.charCodeAt(end) > 0x7f)) {
                result = (result ?? "") + text.slice(last, start) + text.slice(start, end).toLowerCase();
                last = end;
            }

            // the an+b expression of `:nth-child()` and `of`: `:nth-child(2N+1 OF .a)` is `:nth-child(2n+1 of .a)`
            if (text.charCodeAt(end) === 0x28 && /^nth-/i.test(text.slice(start, start + 4))) {
                let close: number = end + 1;

                while (close < text.length && text.charCodeAt(close) !== 0x29) {
                    close++;
                }

                const args: string = text.slice(end + 1, close);
                const of: RegExpExecArray | null = /\sof\s/i.exec(args);
                const anb: string = of === null ? args : args.slice(0, of.index + of[0].length);

                if (anb !== anb.toLowerCase()) {
                    result = (result ?? "") + text.slice(last, end + 1) + anb.toLowerCase();
                    last = end + 1 + anb.length;
                }

                i = end + anb.length;
                continue;
            }

            i = end - 1;
        }
    }

    return result === null ? text : result + text.slice(last);
}

/**
 * the url of an `@import` is written as a string: `@import url(a.css)` is `@import "a.css"`. a url token is written
 * without url(): `@import a.css` is not valid
 * @param arena
 * @param stream the tokens of the prelude, the url first: it is replaced with the string
 */
function importUrlAsString(arena: AstArena, stream: Token[]): void {
    if (
        arena.dataTypes[stream[0]] !== EnumToken.UrlFunctionTokenType ||
        !arena
            .tokens(stream[0])
            .some((t) => arena.dataTypes[t] === EnumToken.StringTokenType || arena.dataTypes[t] === EnumToken.UrlTokenTokenType)
    ) {
        return;
    }

    stream.splice(0, 1, ...arena.tokens(stream[0]));

    for (const t of stream) {
        if (arena.dataTypes[t] === EnumToken.UrlTokenTokenType) {
            // the setters: the string is rendered from its value, see EnumAstNodeStatus.SourceText
            arena.setType(t, EnumToken.StringTokenType);
            // the value of a url token is its source text: it does not contain a quote or a newline that is not
            // escaped. the leading and trailing whitespace is dropped: `url( a.css )`
            arena.setValue(t, arena.internString('"' + arena.resolveString(arena.stringValue[t]).trim() + '"'));
            break;
        }
    }
}

/**
 * record the settings of a parse in its arena, see {@link parseDeclarations}
 * @param arena
 * @param options the resolved options of the parse
 */
function recordParseSettings(arena: AstArena, options: ParserOptions): void {
    arena.parseSettings = {
        mode: parseMode(options),
        skip: options.skip ?? 0,
        parseColor: options.parseColor !== false,
        features: options.features ?? Features.DEFAULT,
    };
}

/**
 * allocate a comment node from a comment token
 * @param arena
 * @param token
 */
function createCommentNode(arena: AstArena, token: Token): AstNode {
    // the comment is an interned string id: the string is not created
    const node: AstNode = arena.createComment(arena.dataTypes[token], arena.stringValue[token]);

    arena.copyLocation(node, token);
    return node;
}

/**
 * append a node to the children of a node: a node that has no parent is appended without an array and without being
 * detached (see `AstArena.appendNewChild()`)
 * @param arena
 * @param context
 * @param node
 */
function appendNode(arena: AstArena, context: AstNode, node: AstNode): void {
    if (arena.parents[node] === 0 && node !== context) {
        arena.appendNewChild(context, node);
    } else {
        arena.appendChildList(context, [node]);
    }
}

/**
 * empty an array and keep its capacity: `array.length = 0` drops the backing store, the next pushes allocate it again
 * @param array
 */
function clearArray(array: unknown[]): void {
    while (array.length > 0) {
        array.pop();
    }
}

/**
 * initial arena capacity: one node for every 4 bytes of css. the statement tokens that are not attached to the tree
 * are recycled, so a parse + minify allocates 0.07 to 0.22 node per byte (up to 0.5 for keyframes heavy stylesheets
 * or when nesting rules are expanded): the arena seldom grows. the length of a stream is unknown: 4096 nodes. a small
 * input starts with 64 more nodes, not 1024: the arena of each call of a small input is allocated and cleared
 * @param tokenizer
 * @param raw the input is scanned without the tokenizer (see ParseMode.WHITE_SPACE): one node for every 16 bytes, the
 * statements have no tokens
 */
function arenaCapacity(tokenizer: Tokenizer, raw: boolean = false): number {
    // a stream: the size of the css when it is known, the arena is allocated as for an ArrayBuffer
    const length: number = Math.max(tokenizer.streamLength, tokenizer.expectedLength);

    // small inputs (css modules, inline styles, ...) do not allocate a large arena, the arena grows when needed
    return length === 0 && tokenizer.isStreaming ? 4096 : Math.min(1 << 25, Math.ceil(length / (raw ? 16 : 4)) + 64);
}

/**
 * decode the escape sequences of the value of a token: an identifier, a function, a class, a hash or an unquoted url.
 * the hash `#\\66 00` is the color `#f00`
 * @param arena
 * @param item
 */
function decodeToken(arena: AstArena, item: Token): void {
    switch (arena.dataTypes[item]) {
        case EnumToken.UrlTokenTokenType:
            arena.stringValue[item] = arena.internString(normalizeUrl(arena.resolveString(arena.stringValue[item])));
            break;

        case EnumToken.HashTokenType: {
            arena.stringValue[item] = arena.normalizeNameId(arena.stringValue[item]);

            const value: string = arena.resolveString(arena.stringValue[item]);

            if (isHexColor(value)) {
                arena.dataTypes[item] = EnumToken.ColorTokenType;
                arena.colorType[item] = ColorType.HEX;
            } else if (value.includes("\\")) {
                // the id `#\\31 23` is the color `#123` in a declaration
                arena.hasEscapedHash = true;
            }

            break;
        }

        case EnumToken.IdenTokenType:
            arena.stringValue[item] = arena.normalizeNameId(arena.stringValue[item]);

            // the hyphens are escaped: `\\--foo` is `--foo`
            if (arena.stringStartsWith(arena.stringValue[item], "--")) {
                arena.dataTypes[item] = EnumToken.DashedIdenTokenType;
            }

            break;

        case EnumToken.DashedIdenTokenType:
        case EnumToken.FunctionTokenDefType:
        case EnumToken.CustomFunctionTokenDefType:
        case EnumToken.ClassSelectorTokenType:
            arena.stringValue[item] = arena.normalizeNameId(arena.stringValue[item]);
            break;
    }
}

/**
 * allocate the current tokenizer token in the arena
 * @param arena
 * @param tokenizer
 * @param sourceIndex index of the source in the arena sources table. negative when the token has no location
 * @internal
 */
export function allocateToken(arena: AstArena, tokenizer: Tokenizer, sourceIndex: number): Token {
    const item: Token = arena.allocate();

    arena.dataTypes[item] = tokenizer.typ as EnumToken;

    // the string values are interned from the code units of the source: no string is created when the value has
    // already been interned
    switch (tokenizer.field) {
        case TokenValueField.Unit:
            arena.numericValue[item] = tokenizer.num;
            arena.unit[item] = tokenizer.internValue(arena, sourceIndex);

            if (tokenizer.escaped) {
                arena.unit[item] = arena.normalizeNameId(arena.unit[item]);
            }

            break;

        case TokenValueField.Name:
            // the name of an at-rule: `@\\69mport` and `@IMPORT` are `@import`
            arena.name[item] = arena.atRuleNameId(tokenizer.internValue(arena, sourceIndex));
            break;

        case TokenValueField.Number:
            arena.numericValue[item] = tokenizer.num;
            break;

        case TokenValueField.Value:
            // whitespace is always rendered as a single space: the text is not kept
            if (tokenizer.typ !== EnumToken.WhitespaceTokenType) {
                arena.stringValue[item] = tokenizer.internValue(arena, sourceIndex);

                // `r\\65 d` is `red`
                if (tokenizer.escaped) {
                    decodeToken(arena, item);
                }

                // the function names are case-insensitive: a function that is not known (`FORMAT(`) is rendered in
                // lowercase, the known functions have their canonical spelling (`SCALEX(` is `scaleX(`). a custom
                // function (`--Name(`) keeps its case
                if (tokenizer.typ === EnumToken.FunctionTokenDefType) {
                    arena.stringValue[item] = arena.lowerStringId(arena.stringValue[item]);
                }
            }

            if (tokenizer.kin != null) {
                // inlined: arena.setColorType(item, tokenizer.kin)
                arena.colorType[item] = tokenizer.kin;
            }

            break;
    }

    if (sourceIndex >= 0) {
        arena.setTokenLocation(item, sourceIndex, tokenizer.sta as number, tokenizer.end as number);

        // the skip modes: the token is rendered as it is written, see EnumAstNodeStatus.SourceText. `parseColor: false`:
        // the colors are rendered as they are written, like `convertColor: ColorType.NONE`
        if (
            arena.parseSettings.mode & ParseMode.WHITE_SPACE ||
            (!arena.parseSettings.parseColor &&
                (tokenizer.typ === EnumToken.ColorTokenType ||
                    tokenizer.typ === EnumToken.ColorFunctionTokenDefType))
        ) {
            arena.flags[item] |= EnumAstNodeStatus.SourceText;
        }
    }

    return item;
}

/**
 * allocate a whitespace token
 * @param arena
 * @param sourceIndex index of the source in the arena sources table
 * @param start
 * @param end
 */
function allocateWhitespace(arena: AstArena, sourceIndex: number, start: number, end: number): Token {
    const item: Token = arena.allocate();

    arena.dataTypes[item] = EnumToken.WhitespaceTokenType;
    arena.setTokenLocation(item, sourceIndex, start, end);
    return item;
}

/**
 * the parser of the statements of a skip mode whose selector, prelude or value is parsed (see parseRawInput()): the
 * statement is tokenized from its range of the source and parsed by parseNode(), like the statements of the parser.
 * the whitespace that is not significant is not allocated, the bad tokens are malformed
 * @param arena
 * @param tokenizer the tokenizer of the input: its code units are read by a range tokenizer
 * @param sourceIndex the source index of the input
 * @param options
 * @param errors
 * @param stats the stats of the input
 * @param invalidNodes
 * @param imports the parsed `@import` are added to it, see dropInputImports()
 */
function rawStatementParser(
    arena: AstArena,
    tokenizer: Tokenizer,
    sourceIndex: number,
    options: ParserOptions,
    errors: ErrorDescription[],
    stats: ParseResultStats,
    invalidNodes: AstNode[],
    imports: AstAtRule[],
): RawStatementParser {
    const reader: Tokenizer = tokenizer.rangeTokenizer();
    const tokens: Token[] = [];
    const statement: Token[] = [];

    return (start: number, end: number, delimiter: number, context: AstNode): AstNode | null => {
        const errorStart: number = errors.length;
        const invalidStart: number = invalidNodes.length;
        let parensMatch: number = 0;
        let whitespaceStart: number = -1;
        let whitespaceEnd: number = 0;

        // the delimiter is the last token of the statement, the end of the input is the EOF token
        reader.range(start, delimiter === -1 ? end : end + 1);

        while (!(reader.typ === EnumToken.EOF)) {
            reader.next();

            const itemType: EnumToken = reader.typ as EnumToken;

            // the end of the range after the delimiter
            if (itemType === EnumToken.EOF && delimiter !== -1) {
                break;
            }

            stats.tokensCount++;

            if (parensMatch === 0) {
                if (itemType === EnumToken.WhitespaceTokenType) {
                    if (tokens.length > 0) {
                        whitespaceStart = reader.sta as number;
                        whitespaceEnd = reader.end as number;
                    }

                    continue;
                }

                if (whitespaceStart !== -1) {
                    if (!isStatementEnd(itemType)) {
                        const space: Token = allocateWhitespace(arena, sourceIndex, whitespaceStart, whitespaceEnd);

                        tokens.push(space);
                        statement.push(space);
                    }

                    whitespaceStart = -1;
                }
            }

            const item: Token = allocateToken(arena, reader, sourceIndex);

            tokens.push(item);
            statement.push(item);

            if (isBadToken(itemType)) {
                // the bad token is malformed: it is removed with the invalid nodes, see doParseSync()
                arena.flags[item] |= EnumAstNodeStatus.Malformed;
                invalidNodes.push(item);
                errors.push({
                    action: "drop",
                    message: "Bad token",
                    syntax: null,
                    node: item,
                    location: [options.source!.file, ...options.source!.lineStarts.getOffsets(arena.getSpanStart(item))],
                });
            } else if (itemType === EnumToken.StartParensTokenType || isFunctionDefType(itemType)) {
                parensMatch++;
            } else if (itemType === EnumToken.EndParensTokenType && parensMatch > 0) {
                parensMatch--;
            }
        }

        const node: AstNode | null = tokens.length === 0 ? null : parseNode(arena, tokens, context, options, errors, stats, invalidNodes);

        if (node != null && arena.dataTypes[node] === EnumToken.AtRuleNodeType && arena.stringEquals(arena.name[node], "import")) {
            imports.push(node as AstAtRule);
        }

        recycleStatementTokens(arena, statement, errors, errorStart, invalidNodes, invalidStart);
        clearArray(statement);
        clearArray(tokens);

        return node;
    };
}

/**
 * true if the statement is the declaration of a custom property: `--a:`, followed by a block. the value of a custom
 * property may contain blocks (`--a: {b: c}`), the statement is not a rule. a statement of the stylesheet is a rule
 * @param arena
 * @param tokens the tokens of the statement
 * @param context
 * @param index the index of the first token of the statement
 * @param end the index after the last token of the statement
 */
function isCustomPropertyStatement(
    arena: AstArena,
    tokens: Token[],
    context: AstNode,
    index: number = 0,
    end: number = tokens.length,
): boolean {
    if (arena.dataTypes[context] === EnumToken.StyleSheetNodeType) {
        return false;
    }

    const skip = (): void => {
        while (
            index < end &&
            (arena.dataTypes[tokens[index]] === EnumToken.WhitespaceTokenType ||
                arena.dataTypes[tokens[index]] === EnumToken.CommentTokenType)
        ) {
            index++;
        }
    };

    skip();

    if (index >= end || arena.dataTypes[tokens[index]] !== EnumToken.DashedIdenTokenType) {
        return false;
    }

    index++;
    skip();

    return index < end && arena.dataTypes[tokens[index]] === EnumToken.ColonTokenType;
}

/**
 * true if the token ends a statement or a block: the whitespace that precedes it is not significant
 * @param type
 */
function isStatementEnd(type: EnumToken): boolean {
    return (
        type === EnumToken.SemiColonTokenType ||
        type === EnumToken.BlockStartTokenType ||
        type === EnumToken.BlockEndTokenType ||
        type === EnumToken.EOFTokenType
    );
}

/**
 * recycle the tokens of a statement that were not attached to the tree: their ids are reused by the next allocations.
 * the tokens referenced by the errors or the invalid nodes of the statement are kept
 * @param arena
 * @param tokens statement tokens
 * @param errors
 * @param errorStart index of the first error of the statement
 * @param invalidNodes
 * @param invalidStart index of the first invalid node of the statement
 */
function recycleStatementTokens(
    arena: AstArena,
    tokens: Token[],
    errors: ErrorDescription[],
    errorStart: number,
    invalidNodes: AstNode[],
    invalidStart: number,
): void {
    // the statement has errors or invalid nodes: the tokens they reference are kept
    const references: boolean = errors.length > errorStart || invalidNodes.length > invalidStart;

    for (let i = 0; i < tokens.length; i++) {
        const token: Token = tokens[i];

        // already recycled (a token can be recorded twice), attached or holding other tokens
        if (
            arena.dataTypes[token] === 0 ||
            arena.parents[token] !== 0 ||
            arena.firstChild[token] !== 0 ||
            arena.firstToken[token] !== 0
        ) {
            continue;
        }

        if (!references) {
            arena.recycle(token);
            continue;
        }

        let referenced: boolean = invalidNodes.indexOf(token, invalidStart) !== -1;

        for (let j = errorStart; !referenced && j < errors.length; j++) {
            referenced = errors[j].node === token;
        }

        if (!referenced) {
            arena.recycle(token);
        }
    }
}

/**
 * the tokens whose surrounding whitespace is not significant in a selector or a prelude
 */
export const trimWhiteSpace: EnumToken[] = [
    EnumToken.GtTokenType,
    EnumToken.GteTokenType,
    EnumToken.LtTokenType,
    EnumToken.LteTokenType,
    EnumToken.ColumnCombinatorTokenType,
];

/**
 * true if the whitespace that follows a comment separates two tokens: `.a/*x*\/ .b`. the whitespace that follows a
 * combinator, a comma, an opening parenthesis or another whitespace is not significant: `.a /*x*\/ .b`
 * @param arena
 * @param tokens
 * @param index index of the comment
 */
function isSeparatorAfterComment(arena: AstArena, tokens: Token[], index: number): boolean {
    while (index >= 0 && arena.dataTypes[tokens[index]] === EnumToken.CommentTokenType) {
        index--;
    }

    if (index < 0) {
        return false;
    }

    const type: EnumToken = arena.dataTypes[tokens[index]];

    return !(
        type === EnumToken.WhitespaceTokenType ||
        type === EnumToken.CommaTokenType ||
        type === EnumToken.StartParensTokenType ||
        isFunctionDefType(type) ||
        trimWhiteSpace.includes(type)
    );
}

/**
 * bad comment, cdo, url or string token
 * @param type
 */
function isBadToken(type: EnumToken): boolean {
    return (
        type === EnumToken.BadCommentTokenType ||
        type === EnumToken.BadCdoTokenType ||
        type === EnumToken.BadUrlTokenType ||
        type === EnumToken.BadStringTokenType
    );
}
// new Map([["keyframes", EnumToken.KeyframesAtRuleNodeType]]);
/**
 * the counter of the generated names
 */
let keyNameCounter: number = 0;

/**
 * Short-scoped name generator.
 *
 * @param localName
 * @param filePath
 * @param pattern
 * @param hashLength
 *
 * @returns string
 */
export const getShortNameGenerator = memoize((): string => {
    let value: string = keyNameCounter!.toString(36);
    let val: number = value.charAt(0).charCodeAt(0);
    keyNameCounter!++;

    // starts with'0' - '9'
    while (48 <= val && val <= 57) {
        value = keyNameCounter!.toString(36);
        keyNameCounter!++;
        val = value.charAt(0).charCodeAt(0);
    }

    return value;
});

/**
 * Transform case of key name
 * @param key
 * @param how
 *
 * @throws Error
 * @private
 */
export const getKeyName = memoize((key: string, how: ModuleCaseTransformEnum): string => {
    // the case transforms are flags
    if (how & (ModuleCaseTransformEnum.CamelCase | ModuleCaseTransformEnum.CamelCaseOnly)) {
        return camelize(key);
    }

    if (how & (ModuleCaseTransformEnum.DashCase | ModuleCaseTransformEnum.DashCaseOnly)) {
        return dasherize(key);
    }

    return key;
}) as (key: string, how: ModuleCaseTransformEnum) => string;

/**
 * record that the tokens and their children are global, or local: the names of the global selectors are not scoped
 * @param arena
 * @param tokens
 * @param global the global tokens
 * @param isGlobal
 */
function setGlobalTokens(arena: AstArena, tokens: Token[], global: Set<Token>, isGlobal: boolean): void {
    for (const token of tokens) {
        if (isGlobal) {
            global.add(token);
        } else {
            global.delete(token);
        }

        if (arena.firstToken[token] !== 0) {
            setGlobalTokens(arena, arena.tokens(token), global, isGlobal);
        }
    }
}

/**
 * true if the node is `@scope`: its prelude contains selectors
 * @param arena
 * @param node
 */
function isScopeAtRule(arena: AstArena, node: AstNode): boolean {
    return (
        arena.dataTypes[node] === EnumToken.AtRuleNodeType && arena.stringEqualsIgnoreCase(arena.name[node], "scope")
    );
}

/**
 * parse the prelude of `@scope`: the tokens are parsed from its value because `&` was replaced when the nested rules
 * were expanded. the parentheses and the selectors are siblings, see parseScopeSelector()
 * @param arena
 * @param node
 * @param options
 * @param global the global tokens
 * @param globalRules the rules whose selectors end in the global scope
 */
function setScopeTokens(
    arena: AstArena,
    node: AstNode,
    options: ParserOptions,
    global: Set<Token>,
    globalRules: Set<AstNode>,
): void {
    const tokens: Token[] = [];

    for (const token of parseString(arena, arena.resolveString(arena.stringValue[node])).tokens) {
        if (arena.dataTypes[token] !== EnumToken.ParensTokenType) {
            tokens.push(token);
            continue;
        }

        const selector: Token[] = arena.tokens(token);

        matchSelectorSyntax(arena, selector, [] as ErrorDescription[], options);
        trimArray(arena, selector);
        collectGlobalTokens(arena, node, selector, global, globalRules);
        tokens.push(
            arena.createToken(EnumToken.StartParensTokenType),
            ...selector,
            arena.createToken(EnumToken.EndParensTokenType),
        );
    }

    arena.setTokenList(node, tokens);
}

/**
 * record the tokens that follow the keyword `:global` in the selectors of a rule, until `:local` or the end of the
 * selector: `:global .a :local .b`. the rules nested in a rule whose selectors end in the global scope are global:
 * `:global { .a {} }`
 * @param arena
 * @param rule
 * @param tokens the tokens of the selectors
 * @param global the global tokens
 * @param globalRules the rules whose selectors end in the global scope
 */
function collectGlobalTokens(
    arena: AstArena,
    rule: AstNode,
    tokens: Token[],
    global: Set<Token>,
    globalRules: Set<AstNode>,
): void {
    let parent: AstNode = arena.parents[rule];

    while (parent !== 0 && arena.dataTypes[parent] !== EnumToken.RuleNodeType) {
        parent = arena.parents[parent];
    }

    const inherited: boolean = globalRules.has(parent);
    // every selector ends in the global scope
    let globalRule: boolean = true;
    let isGlobal: boolean = inherited;

    for (const token of tokens) {
        const type: EnumToken = arena.dataTypes[token];

        if (type === EnumToken.CommaTokenType) {
            globalRule &&= isGlobal;
            isGlobal = inherited;
        } else if (type === EnumToken.PseudoClassTokenType || type === EnumToken.PseudoElementTokenType) {
            if (arena.stringEqualsIgnoreCase(arena.stringValue[token], ":global")) {
                isGlobal = true;
            } else if (arena.stringEqualsIgnoreCase(arena.stringValue[token], ":local")) {
                isGlobal = false;
            }
        } else if (isGlobal) {
            setGlobalTokens(arena, [token], global, true);
        }
    }

    if (globalRule && isGlobal) {
        globalRules.add(rule);
    }
}

/**
 * Generate scoped name
 * @param localName
 * @param filePath
 * @param pattern
 * @param hashLength
 *
 * @throws Error
 * @private
 */
export const generateScopedName = memoize(
    async (localName: string, filePath: string, pattern: string, hashLength = 5): Promise<string> => {
        if (localName.startsWith("--")) {
            localName = localName.slice(2);
        }

        const matches = /.*?(([^/]+)\/)?([^/\\]*?)(\.([^?/]+))?([?].*)?$/.exec(filePath);
        const folder = matches?.[2]?.replace?.(/[^A-Za-z0-9_-]/g, "_") ?? "";
        const fileBase = matches?.[3] ?? "";
        const ext = matches?.[5] ?? "";
        const path = filePath.replace(/[^A-Za-z0-9_-]/g, "_");
        // sanitize localName for safe char set (replace spaces/illegal chars)
        const safeLocal: string = localName.replace(/[^A-Za-z0-9_-]/g, "_");
        const hashString: string = `${localName}::${filePath}`;

        let result: string = "";
        let inParens: number = 0;
        let key: string = "";
        let position: number = 0;

        // Compose final scoped name. Ensure the entire class doesn't start with a digit:
        for (const char of pattern) {
            position += char.length;

            if (char === "[") {
                inParens++;

                if (inParens !== 1) {
                    throw new Error(
                        `Unexpected character: '${char} at position ${position - 1}' in pattern '${pattern}'`,
                    );
                }

                continue;
            }

            if (char === "]") {
                inParens--;

                if (inParens !== 0) {
                    throw new Error(`Unexpected character: '${char}:${position - 1}'`);
                }

                let hashAlgo: string | null = null;
                let length: number | null = null;

                if (key.includes(":")) {
                    const parts: string[] = key.split(":");

                    if (parts.length === 2) {
                        // @ts-ignore
                        [key, length] = parts;

                        // @ts-ignore
                        if (key === "hash" && hashAlgorithms.includes(length as string)) {
                            // @ts-ignore
                            hashAlgo = length;
                            length = null;
                        }
                    }

                    if (parts.length === 3) {
                        // @ts-ignore
                        [key, hashAlgo, length] = parts;
                    }

                    if (length != null && !Number.isInteger(+length)) {
                        throw new Error(
                            `Unsupported hash length: '${length}'. expecting format [hash:length] or [hash:hash-algo:length]`,
                        );
                    }
                }

                const slice = length != null && length !== fileBase.length;

                switch (key) {
                    case "hash":
                        result += await hash(hashString, length ?? hashLength, hashAlgo as string);
                        break;

                    case "name":
                        // @ts-expect-error
                        result += slice ? fileBase.slice(0, +length) : fileBase;
                        break;

                    case "local":
                        // @ts-expect-error
                        result += slice ? safeLocal.slice(0, +length) : localName;
                        break;

                    case "ext":
                        // @ts-expect-error
                        result += slice ? ext.slice(0, +length) : ext;
                        break;

                    case "path":
                        // @ts-expect-error
                        result += slice ? path.slice(0, +length) : path;
                        break;

                    case "folder":
                        // @ts-expect-error
                        result += slice ? folder.slice(0, +length) : folder;
                        break;

                    default:
                        throw new Error(`Unsupported key: '${key}'`);
                }

                key = "";
                continue;
            }

            if (inParens > 0) {
                key += char;
            } else {
                result += char;
            }
        }

        // if leading char is digit, prefix underscore (very rare)
        return (/^[0-9]/.test(result) ? "_" : "") + result;
    },
) as (localName: string, filePath: string, pattern: string, hashLength?: number) => Promise<string>;

/**
 * the scoped name of a css module name, see {@link generateScopedName}
 */
export const generateSyncScopedName = memoize(
    (localName: string, filePath: string, pattern: string, hashLength = 5): string => {
        if (localName.startsWith("--")) {
            localName = localName.slice(2);
        }

        const matches = /.*?(([^/]+)\/)?([^/\\]*?)(\.([^?/]+))?([?].*)?$/.exec(filePath);
        const folder = matches?.[2]?.replace?.(/[^A-Za-z0-9_-]/g, "_") ?? "";
        const fileBase = matches?.[3] ?? "";
        const ext = matches?.[5] ?? "";
        const path = filePath.replace(/[^A-Za-z0-9_-]/g, "_");
        // sanitize localName for safe char set (replace spaces/illegal chars)
        const safeLocal: string = localName.replace(/[^A-Za-z0-9_-]/g, "_");
        const hashString: string = `${localName}::${filePath}`;

        let result: string = "";
        let inParens: number = 0;
        let key: string = "";
        let position: number = 0;

        // Compose final scoped name. Ensure the entire class doesn't start with a digit:
        for (const char of pattern) {
            position += char.length;

            if (char === "[") {
                inParens++;

                if (inParens !== 1) {
                    throw new Error(
                        `Unexpected character: '${char} at position ${position - 1}' in pattern '${pattern}'`,
                    );
                }

                continue;
            }

            if (char === "]") {
                inParens--;

                if (inParens !== 0) {
                    throw new Error(`Unexpected character: '${char}:${position - 1}'`);
                }

                let hashAlgo: string | null = null;
                let length: number | null = null;

                if (key.includes(":")) {
                    const parts: string[] = key.split(":");

                    if (parts.length === 2) {
                        // @ts-ignore
                        [key, length] = parts;

                        // @ts-ignore
                        if (key === "hash" && hashAlgorithms.includes(length as string)) {
                            // @ts-ignore
                            hashAlgo = length;
                            length = null;

                            if ((hashAlgo as string).startsWith("sha")) {
                                throw new Error(
                                    `Unsupported hash algorithm: '${hashAlgo}'. Not supported by parseSync() or transformSync(). Use parse() or transform().`,
                                );
                            }
                        }
                    }

                    if (parts.length === 3) {
                        // @ts-ignore
                        [key, hashAlgo, length] = parts;
                    }

                    if (length != null && !Number.isInteger(+length)) {
                        throw new Error(
                            `Unsupported hash length: '${length}'. expecting format [hash:length] or [hash:hash-algo:length]`,
                        );
                    }
                }

                const slice = length != null && length !== fileBase.length;

                switch (key) {
                    case "hash":
                        result += syncHash(hashString, length ?? hashLength, hashAlgo as string);
                        break;

                    case "name":
                        // @ts-expect-error
                        result += slice ? fileBase.slice(0, +length) : fileBase;
                        break;

                    case "local":
                        // @ts-expect-error
                        result += slice ? safeLocal.slice(0, +length) : localName;
                        break;

                    case "ext":
                        // @ts-expect-error
                        result += slice ? ext.slice(0, +length) : ext;
                        break;

                    case "path":
                        // @ts-expect-error
                        result += slice ? path.slice(0, +length) : path;
                        break;

                    case "folder":
                        // @ts-expect-error
                        result += slice ? folder.slice(0, +length) : folder;
                        break;

                    default:
                        throw new Error(`Unsupported key: '${key}'`);
                }

                key = "";
                continue;
            }

            if (inParens > 0) {
                key += char;
            } else {
                result += char;
            }
        }

        // if leading char is digit, prefix underscore (very rare)
        return (/^[0-9]/.test(result) ? "_" : "") + result;
    },
) as (localName: string, filePath: string, pattern: string, hashLength?: number) => string;

/**
 * the names of `composes: <name>+ [from <file> | global]`. the other tokens are not class names: the whitespace, the
 * comments, the commas, `!important`, the numbers, the strings, ...
 * @param arena
 * @param composes
 */
function composedNames(arena: AstArena, composes: Token): Token[] {
    return arena
        .fieldTokens(composes, TokenField.L)
        .filter(
            (token: Token) =>
                arena.dataTypes[token] === EnumToken.IdenTokenType ||
                arena.dataTypes[token] === EnumToken.DashedIdenTokenType ||
                isIdentColor(arena, token),
        );
}

/**
 * the camelized name of a node that the handlers by name read (`Declaration: {backgroundColor}`): the name of a
 * declaration or an at-rule, the value of a keyframes at-rule. computed once per string id
 * @param arena
 * @param node
 * @param nodeType
 * @param cache the camelized names, by string id
 */
function visitorKeyName(arena: AstArena, node: AstNode, nodeType: EnumToken, cache: Map<number, string>): string {
    const id: number =
        nodeType === EnumToken.DeclarationNodeType || nodeType === EnumToken.AtRuleNodeType
            ? arena.name[node]
            : nodeType === EnumToken.KeyframesAtRuleNodeType
              ? arena.stringValue[node]
              : -1;

    if (id === -1) {
        return "";
    }

    let name: string | undefined = cache.get(id);

    if (name === undefined) {
        name = camelize(arena.resolveString(id));
        cache.set(id, name);
    }

    return name;
}

/**
 * sort the visitors by node type, token type and event
 *
 * @param visitorsDef
 * @param errors
 * @private
 */
function parseVisitors(
    visitorsDef: GenericVisitorHandler<T> | GenericVisitorAstNodeSyncHandlerMap<T> | VisitorNodeMap | VisitorNodeMap[],
    errors: ErrorDescription[],
): ParsedVisitorHandlers {
    const visitors = Object.entries(typeof visitorsDef === "function" ? [visitorsDef] : visitorsDef);
    let key: string;
    let value: any;
    let i: number;

    const allVisitorsHandlers: Set<GenericVisitorHandler<Token>> = new Set();
    const preAllVisitorsHandlers: Set<GenericVisitorHandler<Token>> = new Set();
    const postAllVisitorsHandlers: Set<GenericVisitorHandler<Token>> = new Set();
    // `Value`: the tokens of the values, not the nodes
    const valueVisitorsHandlers: Set<GenericVisitorHandler<Token>> = new Set();
    const preValueVisitorsHandlers: Set<GenericVisitorHandler<Token>> = new Set();
    const postValueVisitorsHandlers: Set<GenericVisitorHandler<Token>> = new Set();
    const valuesHandlers: Map<EnumToken, Array<GenericVisitorHandler<Token>>> = new Map();
    const preValuesHandlers: Map<EnumToken, Array<GenericVisitorHandler<Token>>> = new Map();
    const postValuesHandlers: Map<EnumToken, Array<GenericVisitorHandler<Token>>> = new Map();
    const visitorsHandlersMap: Map<
        "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule",
        Array<GenericVisitorAstNodeHandlerMap<T> | Record<string, GenericVisitorAstNodeHandlerMap<T>>>
    > = new Map();
    const preVisitorsHandlersMap: Map<
        "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule",
        Array<GenericVisitorAstNodeHandlerMap<T> | Record<string, Array<GenericVisitorAstNodeHandlerMap<T>>>>
    > = new Map();
    const postVisitorsHandlersMap: Map<
        "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule",
        Array<GenericVisitorAstNodeHandlerMap<T> | Record<string, Array<GenericVisitorAstNodeHandlerMap<T>>>>
    > = new Map();

    for (i = 0; i < visitors.length; i++) {
        key = visitors[i][0];
        value = visitors[i][1];

        if (Number.isInteger(+key)) {
            if (typeof value === "function") {
                key = value.name;
            } else if (value != null && typeof value === "object") {
                // array of visitor maps: flatten. this used to depend on the array index being an EnumToken value
                for (const val of Object.entries(value)) {
                    visitors.push(val);
                }

                continue;
            }
        }

        // several handlers for a key: `{ Declaration: [handler, { type: WalkerEvent.Enter, handler }] }`
        if (Array.isArray(value)) {
            for (const val of value) {
                visitors.push([key, val]);
            }

            continue;
        }

        if (key in EnumToken) {
            if (typeof value === "function") {
                if (!valuesHandlers.has(EnumToken[key as keyof typeof EnumToken] as EnumToken)) {
                    valuesHandlers.set(EnumToken[key as keyof typeof EnumToken] as EnumToken, []);
                }

                valuesHandlers.get(EnumToken[key as keyof typeof EnumToken] as EnumToken)!.push(value);
            } else if (value != null && typeof value === "object") {
                if (
                    "type" in value &&
                    "handler" in value &&
                    typeof value!.type == "number" &&
                    (value!.type & (WalkerEvent.Enter | WalkerEvent.Leave)) != 0
                ) {
                    if (value!.type & WalkerEvent.Enter) {
                        if (!preValuesHandlers.has(EnumToken[key as keyof typeof EnumToken] as EnumToken)) {
                            preValuesHandlers.set(EnumToken[key as keyof typeof EnumToken] as EnumToken, []);
                        }

                        preValuesHandlers
                            .get(EnumToken[key as keyof typeof EnumToken] as EnumToken)!
                            .push(value!.handler);
                    }

                    if (value!.type & WalkerEvent.Leave) {
                        if (!postValuesHandlers.has(EnumToken[key as keyof typeof EnumToken] as EnumToken)) {
                            postValuesHandlers.set(EnumToken[key as keyof typeof EnumToken] as EnumToken, []);
                        }

                        postValuesHandlers
                            .get(EnumToken[key as keyof typeof EnumToken] as EnumToken)!
                            .push(value!.handler);
                    }
                } else {
                    for (const val of Object.entries(value)) {
                        visitors.push(val);
                    }
                }
            } else {
                errors.push({ action: "ignore", message: `doParse: visitor.${key} is not a valid key name` });
            }
        } else if (["Declaration", "Rule", "AtRule", "KeyframesRule", "KeyframesAtRule"].includes(key)) {
            if (typeof value === "function") {
                if (
                    !visitorsHandlersMap.has(
                        key as "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule",
                    )
                ) {
                    visitorsHandlersMap.set(
                        key as "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule",
                        [],
                    );
                }

                visitorsHandlersMap
                    .get(key as "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule")!
                    .push(value);
            } else if (value != null && typeof value === "object") {
                if (
                    "type" in value &&
                    "handler" in value &&
                    typeof value!.type == "number" &&
                    (value!.type & (WalkerEvent.Enter | WalkerEvent.Leave)) != 0
                ) {
                    if (value!.type & WalkerEvent.Enter) {
                        if (
                            !preVisitorsHandlersMap.has(
                                key as "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule",
                            )
                        ) {
                            preVisitorsHandlersMap.set(
                                key as "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule",
                                [],
                            );
                        }

                        preVisitorsHandlersMap
                            .get(key as "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule")!
                            .push(value!.handler);
                    }

                    if (value!.type & WalkerEvent.Leave) {
                        if (
                            !postVisitorsHandlersMap.has(
                                key as "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule",
                            )
                        ) {
                            postVisitorsHandlersMap.set(
                                key as "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule",
                                [],
                            );
                        }

                        postVisitorsHandlersMap
                            .get(key as "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule")!
                            .push(value!.handler);
                    }
                } else {
                    if (
                        !visitorsHandlersMap.has(
                            key as "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule",
                        )
                    ) {
                        visitorsHandlersMap.set(
                            key as "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule",
                            [],
                        );
                    }

                    visitorsHandlersMap
                        .get(key as "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule")!
                        .push(value);
                }
            } else {
                errors.push({ action: "ignore", message: `doParse: visitor.${key} is not a valid key name` });
            }
        } else if (key === "All" || key === "visitor" || key === "Value") {
            // `Value` visits the tokens of the values, `All` and `visitor` every node and token
            const [handlers, preHandlers, postHandlers] =
                key === "Value"
                    ? [valueVisitorsHandlers, preValueVisitorsHandlers, postValueVisitorsHandlers]
                    : [allVisitorsHandlers, preAllVisitorsHandlers, postAllVisitorsHandlers];

            if (typeof value === "function") {
                handlers.add(value);
            } else if (value != null && typeof value === "object") {
                if (
                    "type" in value &&
                    "handler" in value &&
                    typeof value!.type == "number" &&
                    (value!.type & (WalkerEvent.Enter | WalkerEvent.Leave)) != 0
                ) {
                    if (value!.type & WalkerEvent.Enter) {
                        preHandlers.add(value!.handler);
                    }

                    if (value!.type & WalkerEvent.Leave) {
                        postHandlers.add(value!.handler);
                    }
                }
            } else {
                errors.push({ action: "ignore", message: `doParse: visitor.${key} is not a valid key name` });
            }
        } else {
            errors.push({ action: "ignore", message: `doParse: visitor.${key} is not a valid key name` });
        }
    }

    const allHandlers = [] as Array<
        | Map<
              "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule",
              Array<GenericVisitorAstNodeHandlerMap<T> | Record<string, Array<GenericVisitorAstNodeHandlerMap<T>>>>
          >
        | Map<
              "Declaration" | "Rule" | "AtRule" | "KeyframesRule" | "KeyframesAtRule",
              Array<GenericVisitorAstNodeHandlerMap<T> | Record<string, GenericVisitorAstNodeHandlerMap<T>>>
          >
        | Map<EnumToken, Array<GenericVisitorHandler<Token>>>
        | Map<
              EnumToken,
              Array<GenericVisitorAstNodeHandlerMap<T> | Record<string, Array<GenericVisitorAstNodeHandlerMap<T>>>>
          >
    >;

    if (preVisitorsHandlersMap!.size > 0) {
        allHandlers.push(preVisitorsHandlersMap!);
    }

    if (preValuesHandlers!.size > 0) {
        allHandlers.push(preValuesHandlers!);
    }

    if (visitorsHandlersMap!.size > 0) {
        allHandlers.push(visitorsHandlersMap!);
    }

    if (valuesHandlers!.size > 0) {
        allHandlers.push(valuesHandlers!);
    }

    if (postVisitorsHandlersMap!.size > 0) {
        allHandlers.push(postVisitorsHandlersMap!);
    }

    if (postValuesHandlers!.size > 0) {
        allHandlers.push(postValuesHandlers!);
    }

    const result = {
        allHandlers,
        includeTokens:
            preValuesHandlers!.size > 0 ||
            valuesHandlers!.size > 0 ||
            postValuesHandlers!.size > 0 ||
            allVisitorsHandlers.size > 0 ||
            preAllVisitorsHandlers.size > 0 ||
            postAllVisitorsHandlers.size > 0 ||
            valueVisitorsHandlers.size > 0 ||
            preValueVisitorsHandlers.size > 0 ||
            postValueVisitorsHandlers.size > 0,
    } as ParsedVisitorHandlers;

    if (valueVisitorsHandlers.size > 0) {
        result.valueVisitorsHandlers = valueVisitorsHandlers;
    }

    if (preValueVisitorsHandlers.size > 0) {
        result.preValueVisitorsHandlers = preValueVisitorsHandlers;
    }

    if (postValueVisitorsHandlers.size > 0) {
        result.postValueVisitorsHandlers = postValueVisitorsHandlers;
    }

    if (allVisitorsHandlers.size > 0) {
        result.allVisitorsHandlers = allVisitorsHandlers;
    }

    if (preAllVisitorsHandlers.size > 0) {
        result.preAllVisitorsHandlers = preAllVisitorsHandlers;
    }

    if (postAllVisitorsHandlers.size > 0) {
        result.postAllVisitorsHandlers = postAllVisitorsHandlers;
    }

    return result as ParsedVisitorHandlers;
}

/**
 * the settings of the fast mode (see {@link ParseMode.FAST}): the default values of these options in this mode
 */
export const fastModeOptions: Readonly<ParserSyncOptions> = Object.freeze({
    minify: false,
    // the rules are not merged: the merge costs more than the other fast mode optimizations
    mergeRules: MergeRulesEnum.None,
});

/**
 * a file imports a file that is being imported: `a.css` imports `b.css` that imports `a.css`. the parse is rejected
 */
export class CircularImportError extends Error {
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
    constructor(files: string[]) {
        super(`circular @import: ${files.join(" -> ")}`);

        this.name = "CircularImportError";
        this.files = files;
    }
}

/**
 * drop the `@import` rules of a stylesheet that is merged into another stylesheet: they would follow the rules of the
 * stylesheet, an `@import` is only valid in the first input. the imports that are resolved
 * ({@link ParserOptions.resolveImport}) are already replaced with the imported stylesheet
 * @param arena
 * @param ast the stylesheet that is merged
 * @param source the source of the stylesheet
 * @param errors
 *
 * @private
 */
export function dropMergedImports(
    arena: AstArena,
    ast: AstNode,
    source: SourceFile | null | undefined,
    errors: ErrorDescription[],
): void {
    let next: AstNode;

    for (let node = arena.firstChild[ast]; node !== 0; node = next) {
        next = arena.nextSibling[node];

        if (arena.dataTypes[node] === EnumToken.AtRuleNodeType && arena.resolveString(arena.name[node]) === "import") {
            errors.push({
                action: "drop",
                message: "@import is only valid in the first input: set resolveImport: true to resolve it",
                location: errorLocation(arena, node, { source: source ?? undefined }),
            });

            arena.release(node, true);
        }
    }
}

/**
 * drop the `@import` rules of an input that follows the first one, when the imports are not resolved: an `@import` is
 * only valid in the first input. the `@import` rules that are not at the beginning of their input are already invalid
 * @param arena
 * @param imports the `@import` rules of the input
 * @param source the source of the input
 * @param errors
 */
function dropInputImports(
    arena: AstArena,
    imports: AstAtRule[],
    source: SourceFile | null | undefined,
    errors: ErrorDescription[],
): void {
    for (const node of imports) {
        if (
            arena.parents[node] !== 0 &&
            // the skip modes do not validate the imports
            ((arena.flags[node] & EnumAstNodeStatus.StateMask) === EnumAstNodeStatus.Validated ||
                (arena.flags[node] & EnumAstNodeStatus.StateMask) === EnumAstNodeStatus.Unvalidated)
        ) {
            errors.push({
                action: "drop",
                message: "@import is only valid in the first input: set resolveImport: true to resolve it",
                location: errorLocation(arena, node, { source: source ?? undefined }),
            });

            arena.release(node, true);
        }
    }
}

/**
 * the default values of the options of the parser, see {@link doParseSync}
 */
const parserDefaults: Readonly<ParserSyncOptions> = Object.freeze({
    src: "",
    sourcemap: false,
    minify: true,
    pass: 1,
    features: Features.DEFAULT,
    parseColor: true,
    resolveUrls: false,
    setParent: true,
    validation: false,
    lenient: true,
});

/**
 * Parse css string
 * @param tokenizer
 * @param options
 *
 * @throws Error
 * @private
 */
export function doParseSync(tokenizer: Tokenizer, options: ParserSyncOptions = {}): ParseResult {
    // the options of the caller: the settings of the skip modes do not replace them, see applySkipModeOptions()
    const given: ParserSyncOptions = options;

    options = {
        ...parserDefaults,
        ...(parseMode(options) === ParseMode.FAST ? fastModeOptions : null),
        ...options,
    };

    options.validation = !!options.validation;
    // the deprecated syntax lowering options set the flags of features, a warning is reported for each of them
    const deprecations: ErrorDescription[] = resolveFeatures(options);

    // the skip modes: no validation, no minification unless the options are given. a visitor does not parse anything,
    // see skipFlags()
    if (parseMode(options) & ParseMode.WHITE_SPACE) {
        // the imports are not resolved: the preludes are not parsed
        if ((options as ParserOptions).resolveImport) {
            deprecations.push({
                action: "ignore",
                message: "option 'resolveImport' is not supported in ParseMode.WHITE_SPACE: the imports are not resolved",
            });
        }

        applySkipModeOptions(options, given);
        (options as ParserOptions).resolveImport = false;
        options.skip = skipFlags(parseMode(options), options);
    }
    // the validation trace, see Features.TRACE_VALIDATION
    options.traceValidation =
        options.validation === true && ((options.features ?? 0) & Features.TRACE_VALIDATION) !== 0;

    if (options.module) {
        options.features! |= Features.EXPAND_NESTING_RULES;
    }

    const startTime: number = performance.now();
    const errors: ErrorDescription[] = deprecations;
    const stats: ParseResultStats = createStats(options.src ?? "");

    const invalidNodes: Array<AstNode> = [];
    // the input of the invalid nodes, for the stats of the dropped nodes
    const invalidInputs: InvalidNodeInputs = { root: stats, starts: [], stats: [] };
    // first error / invalid node of the current statement
    let errorStart: number = errors.length;
    let invalidStart: number = 0;

    // nested parses share the arena of the parent
    const arena: AstArena =
        options.arena ?? (options.arena = new AstArena(arenaCapacity(tokenizer, options.skip === SKIP_ALL)));

    // the comments that the raw strings keep when they are read
    if (options.skip) {
        arena.setRawComments(!!(options as RenderOptions).preserveLicense, (options as RenderOptions).removeComments !== false);
    }

    recordParseSettings(arena, options);

    let ast: AstStyleSheet = arena.current === 1 ? arena.root : arena.createStyleSheet();

    let item: Token;
    let node: AstNode | null;
    let itemType: EnumToken;

    // tokens are located in the tokenizer source (the imported file when parsing an @import)
    arena.setLocation(ast, tokenizer.sourceId, 0, 0);

    const firstSourceIndex: number = arena.sourceIndex(tokenizer.sourceId);
    // the inputs of an array are parsed in order into the stylesheet, each one with its own source
    const inputs: MergedInput[] = options.inputs ?? [];
    const firstSource: SourceFile | null | undefined = options.source;
    const firstSrc: string | undefined = options.src as string | undefined;
    // the length of the inputs that follow the first one: in bytes and in utf-16 code units
    let mergedLength: number = 0;
    let mergedBytesIn: number = 0;

    if (inputs.length > 0) {
        stats.inputs = [];
    }

    for (let inputIndex: number = 0; inputIndex <= inputs.length; inputIndex++) {
        let inputStats: ParseResultStats = stats;
        const inputStartTime: number = performance.now();

        if (inputIndex > 0) {
            const input: MergedInput = inputs[inputIndex - 1];
            const source: SourceFile = new SourceFile(
                typeof input.stream === "string" ? input.stream : "",
                [],
                input.src,
            );

            options.sourcesMap?.set(source.id, source);
            tokenizer = new Tokenizer(createParseInfo(input.stream as CssInput, source));

            // the urls and the errors of the input are located in the input
            options.source = source;
            options.src = input.src;
            // an @import is checked against the beginning of its input
            options.inputStart = arena.lastChild[ast];
            inputStats = createStats(input.src);
        }

        const stack: Array<AstNode | AstComment> = [];
        // tokens allocated for the current statement (parseNode() may remove tokens from the statement array)
        const statement: Token[] = [];
        const tokens: Token[] = [];
        const imports: AstAtRule[] = [];
        let context: AstNode = ast;

        // first error / invalid node of the current statement
        errorStart = errors.length;
        invalidStart = invalidNodes.length;
        // the invalid nodes that follow are the nodes of this input
        invalidInputs.starts.push(invalidNodes.length);
        invalidInputs.stats.push(inputStats);

        // @ts-ignore ignore error
        let parensMatch: number = 0;
        let curlyBracketMatch: number = 0;
        // '{' opened inside parentheses and not closed yet: `@apply --mixin({a, b})`. their '}' does not end a block
        let parensBlockMatch: number = 0;
        // '{' opened in the value of a custom property and not closed yet: `--a: {b: c}`. their '{', ';' and '}' do
        // not end the statement
        let valueBlockMatch: number = 0;
        // the current '{' or '}' belongs to a block opened inside parentheses
        let parensBlock: boolean;

        const sourceIndex: number = arena.sourceIndex(tokenizer.sourceId);

        // the source maps of the nodes are rendered from the source files of the arena
        arena.sourceFiles.set(tokenizer.sourceId, tokenizer.sourceFile);

        // the strings of the tokens are ranges of the content of the source
        arena.setSourceText(sourceIndex, tokenizer.codes, tokenizer.utf8);

        // whitespace outside of parentheses, at the start of a statement or before ';', '{' and '}' is not
        // significant: it is not allocated. the whitespace that follows a token is allocated when the next token is
        // read
        let whitespaceStart: number = -1;
        let whitespaceEnd: number = 0;

        // ParseMode.WHITE_SPACE: the statements are scanned without the tokenizer, the imports are not resolved
        if (options.skip && !tokenizer.isStreaming) {
            const start: number = tokenizer.position;
            const end: number = tokenizer.streamLength;

            // the line starts are recorded when they are read: the errors of the statements are located
            tokenizer.finish();
            inputStats.nodesCount += parseRawInput(
                arena,
                sourceIndex,
                start,
                end,
                ast,
                !!(options as RenderOptions).preserveLicense,
                (options as RenderOptions).removeComments !== false,
                options.skip,
                options.skip === SKIP_ALL
                    ? null
                    : rawStatementParser(arena, tokenizer, sourceIndex, options as ParserOptions, errors, inputStats, invalidNodes, imports),
            );
            inputStats.bytesIn = tokenizer.bytesIn as number;
        }

        // inlined: tokenizer.done()
        while (!(tokenizer.typ === EnumToken.EOF)) {
            tokenizer.next();

            itemType = tokenizer.typ as EnumToken;

            inputStats.bytesIn = tokenizer.bytesIn as number;
            inputStats.tokensCount++;

            if (parensMatch === 0) {
                if (itemType === EnumToken.WhitespaceTokenType) {
                    if (tokens.length > 0) {
                        whitespaceStart = tokenizer.sta as number;
                        whitespaceEnd = tokenizer.end as number;
                    }

                    continue;
                }

                if (whitespaceStart !== -1) {
                    if (!isStatementEnd(itemType)) {
                        item = allocateWhitespace(arena, sourceIndex, whitespaceStart, whitespaceEnd);
                        tokens.push(item);
                        statement.push(item);
                    }

                    whitespaceStart = -1;
                }
            }

            item = allocateToken(arena, tokenizer, sourceIndex);

            if (isBadToken(itemType)) {
                // the bad token is malformed: it is removed with the invalid nodes, unless a visitor or an `invalid`
                // event handler keeps it
                arena.flags[item] |= EnumAstNodeStatus.Malformed;
                invalidNodes.push(item);
                tokens.push(item);
                statement.push(item);
                errors.push({
                    action: "drop",
                    message: "Bad token",
                    syntax: null,
                    node: item,
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(item))
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(item)),
                    ],
                });

                // bad token
                continue;
            }

            if (itemType === EnumToken.StartParensTokenType || isFunctionDefType(itemType)) {
                parensMatch++;
            } else if (itemType === EnumToken.EndParensTokenType && parensMatch > 0) {
                parensMatch--;

                if (parensMatch === 0) {
                    parensBlockMatch = 0;
                }
            }

            parensBlock = false;

            if (parensMatch > 0 && itemType === EnumToken.BlockStartTokenType) {
                parensBlockMatch++;
                parensBlock = true;
            } else if (parensMatch > 0 && parensBlockMatch > 0 && itemType === EnumToken.BlockEndTokenType) {
                parensBlockMatch--;
                parensBlock = true;
            } else if (
                itemType === EnumToken.BlockStartTokenType &&
                (valueBlockMatch > 0 || isCustomPropertyStatement(arena, tokens, context))
            ) {
                // the value of a custom property may contain blocks: `--a: {b: c}` is a declaration, not a rule
                valueBlockMatch++;
                parensBlock = true;
            } else if (valueBlockMatch > 0 && itemType === EnumToken.BlockEndTokenType) {
                valueBlockMatch--;
                parensBlock = true;
            } else if (itemType === EnumToken.BlockStartTokenType) {
                curlyBracketMatch++;
            } else if (itemType === EnumToken.BlockEndTokenType && curlyBracketMatch > 0) {
                curlyBracketMatch--;
            }

            tokens.push(item);
            statement.push(item);

            if (
                parensMatch === 0 &&
                valueBlockMatch === 0 &&
                !parensBlock &&
                (itemType === EnumToken.SemiColonTokenType ||
                    itemType === EnumToken.BlockStartTokenType ||
                    itemType === EnumToken.EOFTokenType)
            ) {
                node = parseNode(
                    arena,
                    tokens,
                    context,
                    options as ParserOptions,
                    errors,
                    inputStats,
                    invalidNodes,
                );

                if (node != null) {
                    if (arena.flags[node] & EnumAstNodeStatus.HasChildren) {
                        stack.push(node);
                        context = node;
                    } else if (
                        arena.dataTypes[node] === EnumToken.AtRuleNodeType &&
                        arena.resolveString(arena.name[node]) === "import"
                    ) {
                        imports.push(node);
                    }
                } else if (itemType === EnumToken.BlockStartTokenType) {
                    let inBlock: number = 1;

                    clearArray(tokens);
                    tokens.push(item);

                    do {
                        tokenizer.next();

                        item = allocateToken(arena, tokenizer, sourceIndex);
                        itemType = tokenizer.typ as EnumToken;

                        tokens.push(item);
                        statement.push(item);

                        if (itemType === EnumToken.BlockStartTokenType) {
                            inBlock++;
                        } else if (itemType === EnumToken.BlockEndTokenType) {
                            inBlock--;
                        }
                        // inlined: tokenizer.done()
                    } while (inBlock !== 0 && !((tokenizer.typ as EnumToken | null) === EnumToken.EOF));

                    if (tokens.length > 0) {
                        errors.push({
                            action: "drop",
                            message: "invalid block",
                            // inlined: options.source!.getSourceLocation(arena.getSpanStart(tokens[0]))
                            location: [
                                options.source!.file,
                                ...options.source!.lineStarts.getOffsets(arena.getSpanStart(tokens[0])),
                            ],
                        });

                        // the block is kept as a raw node until the invalid nodes are dropped
                        keepStatement(
                            arena,
                            context,
                            statement,
                            tokens[tokens.length - 1],
                            EnumAstNodeStatus.Invalid,
                            errors[errors.length - 1],
                            inputStats,
                            invalidNodes,
                        );
                    }
                }

                recycleStatementTokens(arena, statement, errors, errorStart, invalidNodes, invalidStart);
                clearArray(statement);
                clearArray(tokens);
                errorStart = errors.length;
                invalidStart = invalidNodes.length;
            } else if (
                !parensBlock &&
                (parensMatch === 0 || curlyBracketMatch === 0) &&
                itemType === EnumToken.BlockEndTokenType
            ) {
                parseNode(
                    arena,
                    tokens,
                    context,
                    options as ParserOptions,
                    errors,
                    inputStats,
                    invalidNodes,
                );

                // a `}` that closes no block: it is reported, and kept as a raw node until the invalid nodes are dropped.
                // a `}` in parentheses ends the unbalanced statement: `.a:is(.b} .c{}`
                if (stack.length === 0 && parensMatch === 0) {
                    errors.push({
                        action: "drop",
                        message: "unexpected token '}'",
                        node: item,
                        // inlined: options.source!.getSourceLocation(arena.getSpanStart(item))
                        location: [
                            options.source!.file,
                            ...options.source!.lineStarts.getOffsets(arena.getSpanStart(item)),
                        ],
                    });

                    keepStatement(
                        arena,
                        ast,
                        [item],
                        item,
                        EnumAstNodeStatus.Invalid,
                        errors[errors.length - 1],
                        inputStats,
                        invalidNodes,
                    );
                }

                // inlined: arena.setSpanEnd(context, arena.getSpanEnd(item))
                arena.setSpan(context, arena.getSourceId(context), arena.getSpanStart(context), arena.getSpanEnd(item));

                const previousNode: AstNode | undefined = stack.pop();
                context = stack[stack.length - 1] ?? ast;

                if (
                    options.features! & Features.REMOVE_EMPTY_RULES &&
                    previousNode != null &&
                    arena.firstChild[previousNode] === 0 &&
                    // an empty contents block is kept: `@apply --mixin {}` does not use the default contents of the mixin.
                    // an empty mixin or custom function is a definition
                    !isDefinitionBlock(arena, previousNode) &&
                    arena.lastChild[context] === previousNode
                ) {
                    arena.detach(previousNode);
                }

                recycleStatementTokens(arena, statement, errors, errorStart, invalidNodes, invalidStart);
                clearArray(statement);
                clearArray(tokens);
                errorStart = errors.length;
                invalidStart = invalidNodes.length;
                parensMatch = 0;
                parensBlockMatch = 0;
                valueBlockMatch = 0;
                curlyBracketMatch = 0;
            }
        }

        if (tokens.length > 0) {
            node = parseNode(
                arena,
                tokens,
                context,
                options as ParserOptions,
                errors,
                inputStats,
                invalidNodes,
            );

            if (node != null) {
                if (
                    arena.dataTypes[node] === EnumToken.AtRuleNodeType &&
                    "import" === arena.resolveString(arena.name[node])
                ) {
                    imports.push(node);
                }

                if (arena.flags[node] & EnumAstNodeStatus.HasChildren) {
                    stack.push(node);
                    // context = node;
                }
            }
        }

        // strict: the end of the input does not close the rules and the at-rules that are open, they are dropped
        if (options.strict === true && stack.length > 0) {
            errors.push(unexpectedEnd(arena, stack[0], options as ParserOptions));
            // the node is malformed: it is dropped with the invalid nodes, unless an `invalid` event handler keeps it
            arena.flags[stack[0]] = (arena.flags[stack[0]] & ~validationStates) | EnumAstNodeStatus.Malformed;
            arena.setErrors(stack[0], [errors[errors.length - 1]]);
            invalidNodes.push(stack[0]);
        }

        // the location of the stylesheet is its first input: its text is the whole css (see AstArena.text())
        if (inputIndex === 0) {
            arena.setSpanEnd(ast, tokenizer.bytesIn as number);
        }

        // the inputs that follow the first one: their imports are dropped, the imports are not resolved
        if (inputIndex > 0) {
            dropInputImports(arena, imports, options.source, errors);

            const length: number = inputStats.bytesIn + inputStats.importedBytesIn;

            // utf-8 css: the offsets are byte offsets, the length of the css is reported in utf-16 code units
            inputStats.bytesIn = arena.utf16Offset(sourceIndex, inputStats.bytesIn) + inputStats.importedBytesIn;

            mergedLength += length;
            mergedBytesIn += inputStats.bytesIn;
            stats.nodesCount += inputStats.nodesCount;
            stats.tokensCount += inputStats.tokensCount;
            addNodeCounters(stats, inputStats);
            inputStats.parse = `${(performance.now() - inputStartTime).toFixed(2)}ms`;
            inputStats.total = inputStats.parse;
            stats.inputs!.push(inputStats);
        }
    }

    // the synchronous parsing is not interrupted: the signal is checked once
    options.signal?.throwIfAborted?.();

    // the options of the first input
    options.source = firstSource;
    options.src = firstSrc;
    options.inputStart = undefined;

    const endParseTime: number = performance.now();

    // the mixins are evaluated before the nesting rules are expanded: the mixin body is nested in the rule it is
    // applied to. the imported stylesheets are evaluated with the stylesheet that imports them
    // the mixins are evaluated once
    const minifyOptions: ParserOptions =
        options.features! & Features.MIXINS ? { ...options, features: options.features! & ~Features.MIXINS } : options;

    if (options.features! & Features.MIXINS) {
        // the invalid nodes are not evaluated
        dropInvalidNodes(arena, invalidNodes, options, invalidInputs);
        EvaluateMixinFeature.evaluate(arena, ast, options);
    }

    if (options.features! & Features.EXPAND_NESTING_RULES) {
        ast = arena.expand(ast) as AstStyleSheet;
    }

    let replacement: GenericVisitorResult<T>;

    if (options.visitor != null) {
        const handlers = [] as Array<GenericVisitorHandler<T>>;
        const visitors = parseVisitors(options.visitor, errors);
        // a declaration that a visitor changes is not validated again: its validation is reset
        const fingerprints: DeclarationSnapshot | null = options.validation ? snapshotDeclarations(arena, ast) : null;

        let genericKey: string | null;
        // the camelized names, by string id: a name is camelized once, see visitorKeyName()
        const keyNames: Map<number, string> = new Map();
        let nodes: AstNode[] | null = [ast];
        let node: AstNode;
        let nodeType: EnumToken;
        // the node is a token of a value: the tokens are pushed as negative ids
        let isValue: boolean;

        // push the children of a node or the sub tokens of a value token onto the stack. the tokens are pushed as negative
        // ids: a comment token and a comment node have the same type
        const enqueue = (node: AstNode): void => {
            if (arena.flags[node] & EnumAstNodeStatus.HasChildren) {
                for (let child = arena.lastChild[node]; child !== 0; child = arena.previousSibling[child]) {
                    nodes!.push(child);
                }
            }

            if (
                visitors.includeTokens &&
                arena.dataTypes[node] !== EnumToken.RuleNodeType &&
                arena.dataTypes[node] !== EnumToken.KeyframesRuleNodeType
            ) {
                // at-rule prelude, declaration values or token children. selector tokens are not visited
                const values: Token[] = arena.subTokens(node);

                for (let i = values.length - 1; i >= 0; i--) {
                    nodes!.push(-values[i]);
                }
            }
        };

        while (nodes.length > 0) {
            node = nodes.pop() as AstNode;
            isValue = node < 0;

            if (isValue) {
                node = -node;
            }

            nodeType = arena.dataTypes[node];
            replacement = null;
            handlers.length = 0;

            if (visitors.preAllVisitorsHandlers?.size! > 0) {
                handlers.push(...(visitors.preAllVisitorsHandlers! as Set<GenericVisitorHandler<T>>));
            }

            if (isValue && visitors.preValueVisitorsHandlers != null) {
                handlers.push(...(visitors.preValueVisitorsHandlers as Set<GenericVisitorHandler<T>>));
            }

            genericKey =
                nodeType === EnumToken.DeclarationNodeType
                    ? "Declaration"
                    : nodeType === EnumToken.AtRuleNodeType
                      ? "AtRule"
                      : nodeType === EnumToken.KeyframesAtRuleNodeType
                        ? "KeyframesAtRule"
                        : nodeType === EnumToken.KeyframesRuleNodeType
                          ? "KeyframesRule"
                          : nodeType === EnumToken.RuleNodeType
                            ? "Rule"
                            : null;
            // the camelized name of the node: read only by the handlers by name (`Declaration: {color}`)
            let keyName: string | null = null;

            if (visitors.allVisitorsHandlers?.size! > 0) {
                handlers.push(...(visitors.allVisitorsHandlers! as Set<GenericVisitorHandler<T>>));
            }

            if (isValue && visitors.valueVisitorsHandlers != null) {
                handlers.push(...(visitors.valueVisitorsHandlers as Set<GenericVisitorHandler<T>>));
            }

            for (const map of visitors.allHandlers) {
                // @ts-ignore
                if (genericKey != null && map!.has(genericKey)) {
                    // @ts-ignore
                    for (const handler of map!.get(genericKey)!) {
                        if (typeof handler === "function") {
                            handlers.push(handler as GenericVisitorHandler<T>);
                        }

                        // @ts-ignore
                        else if (typeof handler[(keyName ??= visitorKeyName(arena, node, nodeType, keyNames))] === "function") {
                            // @ts-ignore
                            handlers.push(handler[keyName]);
                        }
                    }
                }

                if (map!.has(nodeType)) {
                    // @ts-ignore
                    for (const handler of map!.get(nodeType)!) {
                        if (typeof handler === "function") {
                            handlers.push(handler as GenericVisitorHandler<T>);
                        }

                        // not reachable: parseVisitors() records the functions, the `handler` of `{type, handler}` is a function
                        // else if (Array.isArray(handler)) {
                        //     for (const h of handler) {
                        //         if (typeof h === "function") {
                        //             handlers.push(h);
                        //         }
                        //     }
                        // } else if (typeof handler.handler! === "function") {
                        //     handlers.push(handler.handler);
                        // }
                        //
                        // // @ts-ignore
                        // else if (typeof handler[keyName]! === "function") {
                        //     // @ts-ignore
                        //     handlers.push(handler[keyName]);
                        // }
                    }
                }
            }

            if (isValue && visitors.postValueVisitorsHandlers != null) {
                handlers.push(...(visitors.postValueVisitorsHandlers as Set<GenericVisitorHandler<T>>));
            }

            if (visitors.postAllVisitorsHandlers?.size! > 0) {
                handlers.push(...(visitors.postAllVisitorsHandlers! as Set<GenericVisitorHandler<T>>));
            }

            if (handlers.length > 0) {
                for (const callable of handlers) {
                    // the parent, the root, ... are read from the arena
                    replacement = (callable as GenericVisitorHandler<T>)(arena, node as T) as GenericVisitorResult<T>;

                    if (replacement == null) {
                        continue;
                    }
                    if (replacement == node) {
                        continue;
                    }

                    //
                    if (Array.isArray(replacement)) {
                        break;
                    }
                }

                // @ts-ignore
                if (replacement != null && node != replacement) {
                    // nodes and tokens are replaced by ids allocated in the arena. the object views of the arena are
                    // not copied, plain objects are imported
                    replacement = visitorResult(
                        arena,
                        replacement as GenericVisitorResult<T>,
                    ) as GenericVisitorResult<T>;

                    if (replacement == node) {
                        // the object view of the node
                    } else if (replacement != null) {
                        if (arena.flags[node] & (EnumAstNodeStatus.HasChildren | EnumAstNodeStatus.HasValues)) {
                            arena.replaceChild(
                                node,
                                ...(Array.isArray(replacement) ? (replacement as AstNode[]) : [replacement as AstNode]),
                            );
                        } else {
                            arena.replaceToken(
                                node,
                                ...(Array.isArray(replacement) ? (replacement as Token[]) : [replacement as Token]),
                            );
                        }
                    } else {
                        errors.push({
                            action: "ignore",
                            message: "doParse: visitor must return node ids, objects or arrays of node ids and objects",
                            node,
                        });
                    }
                }
            }

            // visit the children of the node or of its replacement
            if (replacement == null || replacement == node) {
                enqueue(node);
            } else if (Array.isArray(replacement)) {
                for (let i = replacement.length - 1; i >= 0; i--) {
                    enqueue(replacement[i] as AstNode);
                }
            } else {
                enqueue(replacement as AstNode);
            }
        }

        nodes = null;

        if (fingerprints != null) {
            resetChangedDeclarations(arena, fingerprints);
        }
    }

    dropInvalidNodes(arena, invalidNodes, options, invalidInputs);

    // the ast is minified with Features.MINIFY_AST, only when the output is minified
    if (options.minify && options.features! & Features.MINIFY_AST) {
        if (arena.firstChild[ast] !== 0) {
            let passes: number = options.pass ?? (1 as number);

            while (passes--) {
                minify(arena, ast, minifyOptions, true, errors, false);
            }
        }
    } else if (
        options.mergeRules != null &&
        options.mergeRules !== false &&
        options.mergeRules !== MergeRulesEnum.None &&
        arena.firstChild[ast] !== 0
    ) {
        // the ast is not minified: the adjacent rules are merged
        mergeRules(arena, ast, minifyOptions);
    }

    // the render buffer is allocated from the input length, in bytes
    arena.inputLengths[ast] = stats.bytesIn + stats.importedBytesIn + mergedLength;
    // utf-8 css: the offsets are byte offsets, the length of the css is reported in utf-16 code units
    stats.bytesIn = arena.utf16Offset(firstSourceIndex, stats.bytesIn) + stats.importedBytesIn + mergedBytesIn;

    let endTime: number = performance.now();
    const result = {
        ast,
        arena,
        errors,
        stats: {
            ...stats,
            parse: `${(endParseTime - startTime).toFixed(2)}ms`,
            minify: `${(endTime - endParseTime).toFixed(2)}ms`,
            total: `${(endTime - startTime).toFixed(2)}ms`,
        },
    } as ParseResult;

    if (options.module) {
        const moduleSettings = {
            hashLength: 5,
            filePath: "",
            scoped: ModuleScopeEnumOptions.Local,
            naming: ModuleCaseTransformEnum.IgnoreCase,
            pattern: "",
            generateScopedName: generateSyncScopedName,
            ...(typeof options.module !== "object" ? {} : options.module),
        } as ModuleSyncOptions;

        const parseModuleTime: number = performance.now();
        const namesMapping: Record<string, string> = {};
        const global = new Set<Token>();
        const globalRules: Set<AstNode> = new Set();
        // not needed: the walker visits a token once
        // const processed = new Set<Token>();
        const pattern: string | null = typeof options.module === "boolean" ? null : (moduleSettings.pattern as string);
        const importMapping: Record<string, Record<string, string>> = {} as Record<string, Record<string, string>>;
        const cssVariablesMap: Record<string, Record<string, AstArenaNode>> = {};
        const importedCssVariables: Record<string, AstArenaNode> = {};
        let mapping: Record<string, string> = {};
        let revMapping = {} as Record<string, string>;
        let filePath: string =
            typeof options.module === "boolean"
                ? (options.src as string)
                : ((moduleSettings.filePath ?? options.src) as string);

        filePath =
            filePath === ""
                ? options.resolve!(options.src as string, options.cwd as string).relative
                : options.resolve!(filePath, options.dirname!(options.src as string), options.cwd).relative;

        if (typeof options.module === "number") {
            if (options.module & ModuleCaseTransformEnum.CamelCase) {
                moduleSettings.naming = ModuleCaseTransformEnum.CamelCase;
            } else if (options.module & ModuleCaseTransformEnum.CamelCaseOnly) {
                moduleSettings.naming = ModuleCaseTransformEnum.CamelCaseOnly;
            } else if (options.module & ModuleCaseTransformEnum.DashCase) {
                moduleSettings.naming = ModuleCaseTransformEnum.DashCase;
            } else if (options.module & ModuleCaseTransformEnum.DashCaseOnly) {
                moduleSettings.naming = ModuleCaseTransformEnum.DashCaseOnly;
            }

            if (options.module & ModuleScopeEnumOptions.Global) {
                moduleSettings.scoped = ModuleScopeEnumOptions.Global;
            }

            if (options.module & ModuleScopeEnumOptions.Pure) {
                // @ts-ignore
                moduleSettings.scoped |= ModuleScopeEnumOptions.Pure;
            }

            if (options.module & ModuleScopeEnumOptions.Shortest) {
                // @ts-ignore
                moduleSettings.scoped |= ModuleScopeEnumOptions.Shortest;
            }

            if (options.module & ModuleScopeEnumOptions.ICSS) {
                // @ts-ignore
                moduleSettings.scoped |= ModuleScopeEnumOptions.ICSS;
            }
        }

        if (typeof moduleSettings.scoped === "boolean") {
            moduleSettings.scoped = moduleSettings.scoped
                ? ModuleScopeEnumOptions.Local
                : ModuleScopeEnumOptions.Global;
        }

        if (moduleSettings.scoped! & ModuleScopeEnumOptions.Shortest) {
            moduleSettings.generateScopedName = getShortNameGenerator;
        }

        moduleSettings.filePath = filePath;
        moduleSettings.pattern =
            pattern != null && pattern !== "" ? pattern : filePath === "" ? `[local]_[hash]` : `[local]_[hash]_[name]`;

        // inlined: arena.walk(ast)
        for (const node of new NodeWalker(arena, ast)) {
            const parent: AstNode = arena.parents[node];
            const nodeType: EnumToken = arena.dataTypes[node as AstNode];

            if (nodeType === EnumToken.CssVariableImportTokenType) {
                throw new Error(
                    "css variable import not supported by parseSync() or transformSync(). use parse() or transform() instead.\nat " +
                        // inlined: options.source!.getSourceLocation(arena.getSpanStart(node as AstNode))
                        [
                            options.source!.file,
                            ...options.source!.lineStarts.getOffsets(arena.getSpanStart(node as AstNode)),
                        ].join(":"),
                );
            }

            // @ts-ignore
            if (nodeType === EnumToken.CssVariableDeclarationMapTokenType) {
                // @ts-ignore
                const fromToken: Token = arena
                    .fieldTokens(node as AstNode, TokenField.L)
                    .find((t) => arena.dataTypes[t] === EnumToken.IdenTokenType || isIdentColor(arena, t)) as Token;
                const from: { val: string } = { val: arena.resolveString(arena.stringValue[fromToken]) };

                if (!(from.val in cssVariablesMap)) {
                    errors.push({
                        node,
                        message: `could not resolve @value import from '${from.val}'`,
                        action: "drop",
                    });
                }

                // not reachable: the files are not loaded by the sync functions, an imported file is an error (see above)
                // else {
                //     // @ts-ignore
                //     for (const token of arena.tokens(node as AstNode)) {
                //         if (arena.dataTypes[token] === EnumToken.IdenTokenType || isIdentColor(arena, token)) {
                //             if (!(arena.resolveString(arena.stringValue[token]) in cssVariablesMap[from.val])) {
                //                 errors.push({
                //                     node,
                //                     message: `value '${arena.resolveString(arena.stringValue[token])}' is not exported from '${from.val}'`,
                //                     action: "drop",
                //                 });
                //
                //                 continue;
                //             }
                //
                //             result.cssModuleVariables ??= {};
                //             result.cssModuleVariables[arena.resolveString(arena.stringValue[token])] =
                //                 importedCssVariables[arena.resolveString(arena.stringValue[token])] =
                //                     cssVariablesMap[from.val][arena.resolveString(arena.stringValue[token])];
                //         }
                //     }
                // }

                arena.detach(node as AstNode);
                continue;
            }

            if (nodeType === EnumToken.CssVariableTokenType) {
                if (parent != null && arena.dataTypes[parent as AstNode] === EnumToken.StyleSheetNodeType) {
                    if (result.cssModuleVariables == null) {
                        result.cssModuleVariables = {} as Record<string, AstArenaNode>;
                    }

                    // inlined: cssVariableToken(arena, node as AstNode): the object view of the css variable node
                    // inlined: arena.toObject(node as AstNode)
                    result.cssModuleVariables[arena.resolveString(arena.name[node as AstNode])] = new AstArenaNode(
                        arena,
                        node as AstNode,
                    );
                }
                arena.detach(node as AstNode);
                continue;
            }

            if (nodeType === EnumToken.DeclarationNodeType) {
                if (arena.resolveString(arena.name[node as AstNode]).startsWith("--")) {
                    if (!(arena.resolveString(arena.name[node as AstNode]) in namesMapping)) {
                        let value: string =
                            moduleSettings.scoped! & ModuleScopeEnumOptions.Global
                                ? arena.resolveString(arena.name[node as AstNode])
                                : moduleSettings.generateScopedName!(
                                      arena.resolveString(arena.name[node as AstNode]),
                                      moduleSettings.filePath as string,
                                      moduleSettings.pattern as string,
                                      moduleSettings.hashLength,
                                  );

                        mapping[arena.resolveString(arena.name[node as AstNode])] =
                            "--" +
                            (moduleSettings.naming! & ModuleCaseTransformEnum.DashCaseOnly ||
                            moduleSettings.naming! & ModuleCaseTransformEnum.CamelCaseOnly
                                ? getKeyName(value, moduleSettings.naming as ModuleCaseTransformEnum)
                                : value);
                        revMapping[arena.resolveString(arena.name[node as AstNode])] = arena.resolveString(
                            arena.name[node as AstNode],
                        );
                    }

                    // inlined: arena.setNameString(node as AstNode, mapping[arena.resolveString(arena.name[node as AstNode])])
                    arena.name[node as AstNode] = arena.internString(
                        mapping[arena.resolveString(arena.name[node as AstNode])],
                    );
                }

                if (equalsIgnoreCase("composes", arena.resolveString(arena.name[node as AstNode]))) {
                    const composeSelectors = [] as Token[];
                    // let isValid: boolean = true;

                    for (let token = arena.firstToken[node as AstNode]; token !== 0; token = arena.nextSibling[token]) {
                        if (
                            arena.dataTypes[token] === EnumToken.ComposesSelectorNodeType &&
                            composedNames(arena, token).length > 0
                        ) {
                            composeSelectors.push(token);
                        }
                    }

                    // find parent rule
                    let parentRule: AstNode = (parent as AstNode) ?? 0;

                    while (parentRule !== 0 && arena.dataTypes[parentRule] !== EnumToken.RuleNodeType) {
                        parentRule = arena.parents[parentRule];
                    }

                    if (/* !isValid || */ composeSelectors.length === 0) {
                        errors.push({
                            action: "drop",
                            message: `composes is empty`,
                            node,
                        });

                        arena.detach(node as AstNode);
                        continue;
                    }

                    for (const token of composeSelectors) {
                        // composes: a b c;
                        if (!arena.hasField(token, TokenField.R)) {
                            for (const rule of composedNames(arena, token)) {
                                if (!(arena.resolveString(arena.stringValue[rule]) in mapping)) {
                                    let value: string =
                                        moduleSettings.scoped! & ModuleScopeEnumOptions.Global
                                            ? arena.resolveString(arena.stringValue[rule])
                                            : moduleSettings.generateScopedName!(
                                                  arena.resolveString(arena.stringValue[rule]),
                                                  moduleSettings.filePath as string,
                                                  moduleSettings.pattern as string,
                                                  moduleSettings.hashLength,
                                              );

                                    mapping[arena.resolveString(arena.stringValue[rule])] =
                                        (arena.dataTypes[rule] === EnumToken.DashedIdenTokenType ? "--" : "") +
                                        (moduleSettings.naming! & ModuleCaseTransformEnum.DashCaseOnly ||
                                        moduleSettings.naming! & ModuleCaseTransformEnum.CamelCaseOnly
                                            ? getKeyName(value, moduleSettings.naming as ModuleCaseTransformEnum)
                                            : value);
                                    revMapping[mapping[arena.resolveString(arena.stringValue[rule])]] =
                                        arena.resolveString(arena.stringValue[rule]);
                                }

                                if (parentRule !== 0) {
                                    for (const tk of arena.tokens(parentRule)) {
                                        if (arena.dataTypes[tk] === EnumToken.ClassSelectorTokenType) {
                                            const val: string = arena.resolveString(arena.stringValue[tk]).slice(1);

                                            if (val in revMapping) {
                                                const key = revMapping[val] as string;
                                                mapping[key] = [
                                                    ...new Set([
                                                        ...mapping[key].split(" "),
                                                        mapping[arena.resolveString(arena.stringValue[rule])],
                                                    ]),
                                                ].join(" ");
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        // composes: a b c from 'file.css';
                        else if (arena.dataTypes[arena.field(token, TokenField.R)] === EnumToken.StringTokenType) {
                            throw new Error(
                                // inlined: options.source!.getSourceLocation(arena.getSpanStart(node as AstNode))
                                `composes from file is not supported using parseSync() or transformSync(). Use parse() or transform() instead.\nat ${[options.source!.file, ...options.source!.lineStarts.getOffsets(arena.getSpanStart(node as AstNode))].join(":")}`,
                            );
                        }

                        // composes: a b c from global;
                        else {
                            // global
                            if (parentRule !== 0) {
                                if (
                                    arena.dataTypes[arena.field(token, TokenField.R)] === EnumToken.IdenTokenType &&
                                    equalsIgnoreCase(
                                        "global",
                                        arena.resolveString(arena.stringValue[arena.field(token, TokenField.R)]),
                                    )
                                ) {
                                    for (const tk of arena.tokens(parentRule)) {
                                        if (arena.dataTypes[tk] === EnumToken.ClassSelectorTokenType) {
                                            const val: string = arena.resolveString(arena.stringValue[tk]).slice(1);

                                            if (val in revMapping) {
                                                const key = revMapping[val] as string;

                                                mapping[key] = [
                                                    ...new Set([
                                                        ...mapping[key].split(" "),
                                                        ...composedNames(arena, token).map((name: Token) =>
                                                            arena.resolveString(arena.stringValue[name]),
                                                        ),
                                                    ]),
                                                ].join(" ");
                                            }
                                        }
                                    }
                                } else {
                                    errors.push({
                                        action: "drop",
                                        message: `composes '${renderValue(arena, arena.field(token, TokenField.R))}' is not supported`,
                                        node,
                                    });
                                }
                            }
                        }
                    }

                    arena.detach(node as AstNode);
                }

                if (gridProperties.has(arena.resolveString(arena.name[node as AstNode]))) {
                    // inlined: arena.walkValues(node as AstNode)
                    for (const value of new ValueWalker(arena, node as AstNode)) {
                        if (
                            arena.dataTypes[value] !== EnumToken.IdenTokenType ||
                            gridKeywords.has(arena.resolveString(arena.lowerStringId(arena.stringValue[value])))
                        ) {
                            continue;
                        }

                        let idenToken = arena.resolveString(arena.stringValue[value]);
                        let suffix: string = "";

                        if (idenToken.endsWith("-start")) {
                            suffix = "-start";
                            idenToken = idenToken.slice(0, -6);
                        } else if (idenToken.endsWith("-end")) {
                            suffix = "-end";
                            idenToken = idenToken.slice(0, -4);
                        }

                        if (!(idenToken in mapping)) {
                            let result =
                                moduleSettings.scoped! & ModuleScopeEnumOptions.Global
                                    ? idenToken
                                    : moduleSettings.generateScopedName!(
                                          idenToken,
                                          moduleSettings.filePath as string,
                                          moduleSettings.pattern as string,
                                          moduleSettings.hashLength,
                                      );

                            mapping[idenToken] = result as string;
                            revMapping[result as string] = idenToken as string;
                        }

                        // the lines `foo-start` and `foo-end` are named after the area `foo`
                        const scopedName: string = mapping[idenToken] + suffix;

                        if (suffix !== "" && !(idenToken + suffix in mapping)) {
                            mapping[idenToken + suffix] = scopedName;
                            revMapping[scopedName] = idenToken + suffix;
                        }

                        // inlined: arena.setStr(value, scopedName)
                        arena.stringValue[value] = arena.internString(scopedName);
                    }
                }

                if (gridAreasProperties.has(arena.resolveString(arena.name[node as AstNode]))) {
                    for (let token = arena.firstToken[node as AstNode]; token !== 0; token = arena.nextSibling[token]) {
                        if (arena.dataTypes[token] === EnumToken.StringTokenType) {
                            const str: string = arena.resolveString(arena.stringValue[token]);
                            const tokens = parseString(arena, str.slice(1, -1)).tokens;

                            // inlined: arena.walkValues(tokens)
                            for (const value of new ValueWalker(arena, tokens)) {
                                if (
                                    arena.dataTypes[value] === EnumToken.IdenTokenType ||
                                    arena.dataTypes[value] === EnumToken.DashedIdenTokenType
                                ) {
                                    if (arena.resolveString(arena.stringValue[value]) in mapping) {
                                        // inlined: arena.setStr(value, mapping[arena.resolveString(arena.stringValue[value])])
                                        arena.stringValue[value] = arena.internString(
                                            mapping[arena.resolveString(arena.stringValue[value])],
                                        );
                                    } else {
                                        let result =
                                            moduleSettings.scoped! & ModuleScopeEnumOptions.Global
                                                ? arena.resolveString(arena.stringValue[value])
                                                : moduleSettings.generateScopedName!(
                                                      arena.resolveString(arena.stringValue[value]),
                                                      moduleSettings.filePath as string,
                                                      moduleSettings.pattern as string,
                                                      moduleSettings.hashLength,
                                                  );

                                        mapping[arena.resolveString(arena.stringValue[value])] = result;
                                        revMapping[result] = arena.resolveString(arena.stringValue[value]);
                                        // inlined: arena.setStr(value, result)
                                        arena.stringValue[value] = arena.internString(result);
                                    }
                                }
                            }

                            // inlined: arena.setStr(token, str.charAt(0) + renderTokens(arena, tokens) + str.charAt(str.length - 1))
                            arena.stringValue[token] = arena.internString(
                                str.charAt(0) + renderTokens(arena, tokens) + str.charAt(str.length - 1),
                            );
                        }
                    }
                } else if (
                    arena.resolveString(arena.name[node as AstNode]) === "animation" ||
                    arena.resolveString(arena.name[node as AstNode]) === "animation-name"
                ) {
                    // inlined: arena.walkValues(node as AstNode)
                    for (const value of new ValueWalker(arena, node as AstNode)) {
                        if (
                            arena.dataTypes[value] === EnumToken.IdenTokenType &&
                            !animationKeywords.has(arena.resolveString(arena.stringValue[value]))
                        ) {
                            if (!(arena.resolveString(arena.stringValue[value]) in mapping)) {
                                mapping[arena.resolveString(arena.stringValue[value])] =
                                    moduleSettings.scoped! & ModuleScopeEnumOptions.Global
                                        ? arena.resolveString(arena.stringValue[value])
                                        : moduleSettings.generateScopedName!(
                                              arena.resolveString(arena.stringValue[value]),
                                              moduleSettings.filePath as string,
                                              moduleSettings.pattern as string,
                                              moduleSettings.hashLength,
                                          );
                                revMapping[mapping[arena.resolveString(arena.stringValue[value])]] =
                                    arena.resolveString(arena.stringValue[value]);
                            }

                            // inlined: arena.setStr(value, mapping[arena.resolveString(arena.stringValue[value])])
                            arena.stringValue[value] = arena.internString(
                                mapping[arena.resolveString(arena.stringValue[value])],
                            );
                        }
                    }
                }

                // inlined: arena.walkValues(node as AstNode)
                for (const value of new ValueWalker(arena, node as AstNode)) {
                    if (arena.dataTypes[value] === EnumToken.DashedIdenTokenType) {
                        const mapped: string | undefined = mapping[arena.resolveString(arena.stringValue[value])];

                        // a custom property that is not declared is not renamed
                        if (mapped !== undefined) {
                            arena.stringValue[value] = arena.internString(mapped);
                        }
                    }

                    // not reachable: the values are not imported by the sync functions
                    // else if (
                    //     (arena.dataTypes[value] === EnumToken.IdenTokenType || isIdentColor(arena, value)) &&
                    //     arena.resolveString(arena.stringValue[value]) in importedCssVariables
                    // ) {
                    //     arena.replaceToken(
                    //         value,
                    //         ...arena
                    //             .tokens(importedCssVariables[arena.resolveString(arena.stringValue[value])][ARENAID])
                    //             .map((token: Token) => arena.clone(token, true)),
                    //     );
                    // }
                }
            } else if (nodeType === EnumToken.RuleNodeType || isScopeAtRule(arena, node as AstNode)) {
                // if (node[TOKENS] == null) {
                if (nodeType === EnumToken.RuleNodeType) {
                    const tokens = parseString(arena, arena.resolveString(arena.name[node as AstNode])).tokens;
                    matchSelectorSyntax(arena, tokens, [] as ErrorDescription[], options);

                    arena.setTokenList(node as AstNode, trimArray(arena, tokens));
                    collectGlobalTokens(arena, node as AstNode, arena.tokens(node as AstNode), global, globalRules);
                } else {
                    setScopeTokens(arena, node as AstNode, options, global, globalRules);
                }

                let hasIdOrClass: boolean = false;

                // inlined: arena.walkValues(node as AstNode, filter)
                for (const value of new ValueWalker(
                    arena,
                    node as AstNode,
                    (arena: AstArena, value: Token): Token[] | null => {
                        if (
                            arena.dataTypes[value] === EnumToken.PseudoClassTokenType ||
                            arena.dataTypes[value] === EnumToken.PseudoElementTokenType
                        ) {
                            const val: string = arena.resolveString(arena.lowerStringId(arena.stringValue[value]));
                            switch (val) {
                                case ":local":
                                case ":global":
                                    {
                                        // remove the pseudo class and the following whitespace
                                        const next: Token = arena.nextSibling[value];

                                        arena.detach(value);

                                        if (
                                            next !== 0 &&
                                            (arena.dataTypes[next] === EnumToken.WhitespaceTokenType ||
                                                arena.dataTypes[next] === EnumToken.DescendantCombinatorTokenType)
                                        ) {
                                            arena.detach(next);
                                        }
                                    }

                                    break;
                            }
                        } else if (arena.dataTypes[value] === EnumToken.PseudoClassFuncTokenType) {
                            switch (arena.resolveString(arena.lowerStringId(arena.stringValue[value]))) {
                                case ":global":
                                case ":local": {
                                    // replace the function by its arguments. the arguments are visited
                                    const children: Token[] = arena.tokens(value);

                                    setGlobalTokens(
                                        arena,
                                        children,
                                        global,
                                        arena.stringEqualsIgnoreCase(arena.stringValue[value], ":global"),
                                    );

                                    arena.replaceToken(value, ...children);
                                    return children;
                                }
                            }
                        }

                        return null;
                    },
                )) {
                    // an id is parsed as a color: `#abc`, see parseSelector()
                    if (
                        arena.dataTypes[value] === EnumToken.ColorTokenType &&
                        arena.resolveString(arena.stringValue[value]).startsWith("#")
                    ) {
                        arena.dataTypes[value] = EnumToken.HashTokenType;
                    }

                    if (
                        arena.dataTypes[value] === EnumToken.HashTokenType ||
                        arena.dataTypes[value] === EnumToken.ClassSelectorTokenType
                    ) {
                        hasIdOrClass = true;
                    }

                    // not reachable: the walker visits a token once
                    // if (processed.has(value)) {
                    //     continue;
                    // }
                    //
                    // processed.add(value);

                    if (
                        arena.dataTypes[value] === EnumToken.PseudoClassTokenType ||
                        arena.dataTypes[value] === EnumToken.PseudoElementTokenType
                    ) {
                    } else if (arena.dataTypes[value] === EnumToken.PseudoClassFuncTokenType) {
                    } else {
                        if (global.has(value)) {
                            continue;
                        }

                        if (arena.dataTypes[value] === EnumToken.ClassSelectorTokenType) {
                            const val: string = arena.resolveString(arena.stringValue[value]).slice(1);

                            if (!(val in mapping)) {
                                let value: string =
                                    moduleSettings.scoped! & ModuleScopeEnumOptions.Global
                                        ? val
                                        : moduleSettings.generateScopedName!(
                                              val,
                                              moduleSettings.filePath as string,
                                              moduleSettings.pattern as string,
                                              moduleSettings.hashLength,
                                          );

                                mapping[val] =
                                    moduleSettings.naming! & ModuleCaseTransformEnum.DashCaseOnly ||
                                    moduleSettings.naming! & ModuleCaseTransformEnum.CamelCaseOnly
                                        ? getKeyName(value, moduleSettings.naming as ModuleCaseTransformEnum)
                                        : value;
                                revMapping[mapping[val]] = val;
                            }

                            // inlined: arena.setStr(value, "." + mapping[val])
                            arena.stringValue[value] = arena.internString("." + mapping[val]);
                        }
                    }
                }

                if (nodeType !== EnumToken.RuleNodeType) {
                    arena.stringValue[node as AstNode] = arena.internString(
                        renderTokens(arena, arena.tokens(node as AstNode), options),
                    );
                    continue;
                }

                if (moduleSettings.scoped! & ModuleScopeEnumOptions.Pure) {
                    if (!hasIdOrClass) {
                        throw new Error(
                            // inlined: options.source!.getOffsets(arena.getSpanStart(node as AstNode))
                            `pure module: No id or class found in selector '${arena.resolveString(arena.name[node as AstNode])}' at '${options.source!.lineStarts.getOffsets(arena.getSpanStart(node as AstNode)).join(":")}'`,
                        );
                    }
                }

                // inlined: arena.setSelector(node as AstNode, arena.tokens(node as AstNode).reduce((acc: string, token: Token) => acc + renderValue(arena, token), ""))
                arena.name[node as AstNode] = arena.internString(
                    arena
                        .tokens(node as AstNode)
                        .reduce((acc: string, token: Token) => acc + renderValue(arena, token), ""),
                );
            } else if (nodeType === EnumToken.AtRuleNodeType || nodeType === EnumToken.KeyframesAtRuleNodeType) {
                const val: string = arena.resolveString(arena.lowerStringId(arena.name[node as AstNode]));

                if (arena.firstToken[node as AstNode] === 0) {
                    // inlined: arena.setTokens(node as AstNode, ...parseString(arena, arena.resolveString(arena.stringValue[node as AstNode])).tokens)
                    arena.setTokenList(
                        node as AstNode,
                        parseString(arena, arena.resolveString(arena.stringValue[node as AstNode])).tokens,
                    );
                }

                if (val === "property" || val === "keyframes") {
                    const prefix: string = val === "property" ? "--" : "";

                    for (const value of arena.tokens(node as AstNode)) {
                        if (
                            (prefix === "--" && arena.dataTypes[value] === EnumToken.DashedIdenTokenType) ||
                            (prefix === "" && arena.dataTypes[value] === EnumToken.IdenTokenType)
                        ) {
                            if (!(arena.resolveString(arena.stringValue[value]) in mapping)) {
                                let val: string =
                                    moduleSettings.scoped! & ModuleScopeEnumOptions.Global
                                        ? arena.resolveString(arena.stringValue[value])
                                        : moduleSettings.generateScopedName!(
                                              arena.resolveString(arena.stringValue[value]),
                                              moduleSettings.filePath as string,
                                              moduleSettings.pattern as string,
                                              moduleSettings.hashLength,
                                          );

                                mapping[arena.resolveString(arena.stringValue[value])] =
                                    prefix +
                                    (moduleSettings.naming! & ModuleCaseTransformEnum.DashCaseOnly ||
                                    moduleSettings.naming! & ModuleCaseTransformEnum.CamelCaseOnly
                                        ? getKeyName(val, moduleSettings.naming as ModuleCaseTransformEnum)
                                        : val);
                                revMapping[mapping[arena.resolveString(arena.stringValue[value])]] =
                                    arena.resolveString(arena.stringValue[value]);
                            }

                            // inlined: arena.setStr(value, mapping[arena.resolveString(arena.stringValue[value])])
                            arena.stringValue[value] = arena.internString(
                                mapping[arena.resolveString(arena.stringValue[value])],
                            );
                        }
                    }

                    // inlined: arena.setValueString(node as AstNode, renderTokens(arena, arena.tokens(node as AstNode)))
                    arena.stringValue[node as AstNode] = arena.internString(
                        renderTokens(arena, arena.tokens(node as AstNode)),
                    );
                }
            }
        }

        if ((moduleSettings.naming! & ModuleCaseTransformEnum.IgnoreCase) == 0) {
            const entries: [string, string][] = Object.entries(mapping);

            revMapping = {};
            mapping = {} as Record<string, string>;

            for (const [key, value] of entries) {
                const keyName: string = getKeyName(key, moduleSettings.naming!);

                mapping[keyName] = value;
                revMapping[value] = keyName;
            }
        }

        result.mapping = mapping;
        result.revMapping = revMapping;

        // not reachable: `composes: ... from "file.css"` is an error in the sync functions (see above)
        // if (moduleSettings.scoped! & ModuleScopeEnumOptions.ICSS && Object.keys(importMapping).length > 0) {
        //     result.importMapping = importMapping;
        // }

        endTime = performance.now();
        result.stats.module = `${(endTime - parseModuleTime).toFixed(2)}ms`;
        result.stats.total = `${(endTime - startTime).toFixed(2)}ms`;
    }

    return result;
}

/**
 * Parse css string
 * @param iter
 * @param options
 *
 * @throws Error
 * @private
 */
export async function doParse(iter: Tokenizer | Promise<Tokenizer>, options: ParserOptions = {}): Promise<ParseResult> {
    // the options of the caller: the settings of the skip modes do not replace them, see applySkipModeOptions()
    const given: ParserOptions = options;

    options = {
        src: "",
        sourcemap: false,
        minify: true,
        pass: 1,
        features: Features.DEFAULT,
        parseColor: true,
        resolveImport: false,
        resolveUrls: false,
        setParent: true,
        validation: false,
        lenient: true,
        ...(parseMode(options) === ParseMode.FAST ? fastModeOptions : null),
        ...options,
    };

    options.validation = !!options.validation;
    // the deprecated syntax lowering options set the flags of features, a warning is reported for each of them
    const deprecations: ErrorDescription[] = resolveFeatures(options);

    // the skip modes: no validation, no minification unless the options are given. a visitor does not parse anything,
    // see skipFlags()
    if (parseMode(options) & ParseMode.WHITE_SPACE) {
        // the imports are not resolved: the preludes are not parsed
        if ((options as ParserOptions).resolveImport) {
            deprecations.push({
                action: "ignore",
                message: "option 'resolveImport' is not supported in ParseMode.WHITE_SPACE: the imports are not resolved",
            });
        }

        applySkipModeOptions(options, given);
        (options as ParserOptions).resolveImport = false;
        options.skip = skipFlags(parseMode(options), options);
    }
    // the validation trace, see Features.TRACE_VALIDATION
    options.traceValidation =
        options.validation === true && ((options.features ?? 0) & Features.TRACE_VALIDATION) !== 0;

    if (options.module) {
        options.features! |= Features.EXPAND_NESTING_RULES;
    }

    if (options.resolveImport) {
        options.resolveUrls = true;
    }

    const startTime: number = performance.now();
    const errors: ErrorDescription[] = deprecations;
    const stats: ParseResultStats = createStats(options.src ?? "");

    const invalidNodes: Array<AstNode> = [];
    // the input of the invalid nodes, for the stats of the dropped nodes
    const invalidInputs: InvalidNodeInputs = { root: stats, starts: [], stats: [] };
    // first error / invalid node of the current statement
    let errorStart: number = errors.length;
    let invalidStart: number = 0;

    let tokenizer: Tokenizer = iter instanceof Promise ? await iter : iter;

    if (options.signal?.aborted) {
        return Promise.reject(options.signal.reason);
    }

    // nested parses share the arena of the parent
    const arena: AstArena =
        options.arena ?? (options.arena = new AstArena(arenaCapacity(tokenizer, options.skip === SKIP_ALL)));

    // the comments that the raw strings keep when they are read
    if (options.skip) {
        arena.setRawComments(!!(options as RenderOptions).preserveLicense, (options as RenderOptions).removeComments !== false);
    }

    recordParseSettings(arena, options);

    let ast: AstStyleSheet = arena.current === 1 ? arena.root : arena.createStyleSheet();

    let item: Token;
    let node: AstNode | null;
    let itemType: EnumToken;

    // tokens are located in the tokenizer source (the imported file when parsing an @import)
    arena.setLocation(ast, tokenizer.sourceId, 0, 0);

    const firstSourceIndex: number = arena.sourceIndex(tokenizer.sourceId);
    // the inputs of an array are parsed in order into the stylesheet, each one with its own source
    const inputs: MergedInput[] = options.inputs ?? [];
    const firstSource: SourceFile | null | undefined = options.source;
    const firstSrc: string | undefined = options.src as string | undefined;
    // the length of the inputs that follow the first one: in bytes and in utf-16 code units
    let mergedLength: number = 0;
    let mergedBytesIn: number = 0;

    if (inputs.length > 0) {
        stats.inputs = [];
    }

    for (let inputIndex: number = 0; inputIndex <= inputs.length; inputIndex++) {
        let inputStats: ParseResultStats = stats;
        const inputStartTime: number = performance.now();

        if (inputIndex > 0) {
            const input: MergedInput = inputs[inputIndex - 1];
            const source: SourceFile = new SourceFile(
                typeof input.stream === "string" ? input.stream : "",
                [],
                input.src,
            );

            options.sourcesMap?.set(source.id, source);

            const parseInfo: ParseInfo = createParseInfo(
                input.stream instanceof ReadableStream ? "" : input.stream,
                source,
            );
            const next: Tokenizer | Promise<Tokenizer> =
                input.stream instanceof ReadableStream
                    ? new Tokenizer(parseInfo, input.stream).tokenizeStream()
                    : new Tokenizer(parseInfo);

            tokenizer = next instanceof Promise ? await next : next;

            if (options.signal?.aborted) {
                return Promise.reject(options.signal.reason);
            }

            // the urls, the imports and the errors of the input are located in the input
            options.source = source;
            options.src = input.src;
            // an @import is checked against the beginning of its input
            options.inputStart = arena.lastChild[ast];
            inputStats = createStats(input.src);
        }

        const stack: Array<AstNode | AstComment> = [];
        // tokens allocated for the current statement (parseNode() may remove tokens from the statement array)
        const statement: Token[] = [];
        const tokens: Token[] = [];
        const imports: AstAtRule[] = [];
        let context: AstNode = ast;

        // first error / invalid node of the current statement
        errorStart = errors.length;
        invalidStart = invalidNodes.length;
        // the invalid nodes that follow are the nodes of this input
        invalidInputs.starts.push(invalidNodes.length);
        invalidInputs.stats.push(inputStats);

        // @ts-ignore ignore error
        let parensMatch: number = 0;
        let curlyBracketMatch: number = 0;
        // '{' opened inside parentheses and not closed yet: `@apply --mixin({a, b})`. their '}' does not end a block
        let parensBlockMatch: number = 0;
        // '{' opened in the value of a custom property and not closed yet: `--a: {b: c}`. their '{', ';' and '}' do
        // not end the statement
        let valueBlockMatch: number = 0;
        // the current '{' or '}' belongs to a block opened inside parentheses
        let parensBlock: boolean;

        const sourceIndex: number = arena.sourceIndex(tokenizer.sourceId);

        // the source maps of the nodes are rendered from the source files of the arena
        arena.sourceFiles.set(tokenizer.sourceId, tokenizer.sourceFile);

        // the strings of the tokens are ranges of the content of the source
        arena.setSourceText(sourceIndex, tokenizer.codes, tokenizer.utf8);

        // whitespace outside of parentheses, at the start of a statement or before ';', '{' and '}' is not
        // significant: it is not allocated. the whitespace that follows a token is allocated when the next token is
        // read
        let whitespaceStart: number = -1;
        let whitespaceEnd: number = 0;

        // ParseMode.WHITE_SPACE: the statements are scanned without the tokenizer, the imports are not resolved
        if (options.skip && !tokenizer.isStreaming) {
            const start: number = tokenizer.position;
            const end: number = tokenizer.streamLength;

            // the line starts are recorded when they are read: the errors of the statements are located
            tokenizer.finish();
            inputStats.nodesCount += parseRawInput(
                arena,
                sourceIndex,
                start,
                end,
                ast,
                !!(options as RenderOptions).preserveLicense,
                (options as RenderOptions).removeComments !== false,
                options.skip,
                options.skip === SKIP_ALL
                    ? null
                    : rawStatementParser(arena, tokenizer, sourceIndex, options as ParserOptions, errors, inputStats, invalidNodes, imports),
            );
            inputStats.bytesIn = tokenizer.bytesIn as number;
        }

        // inlined: tokenizer.done()
        while (!(tokenizer.typ === EnumToken.EOF)) {
            tokenizer.next();

            // a stream: the token may continue in the next chunk, the chunk is read and the token is read again
            if (tokenizer.waiting) {
                await tokenizer.read();
                if (options.signal?.aborted) {
                    return Promise.reject(options.signal.reason);
                }
                // the strings of the tokens are ranges of the content read so far
                arena.setSourceText(sourceIndex, tokenizer.codes, tokenizer.utf8);
                continue;
            }

            itemType = tokenizer.typ as EnumToken;

            inputStats.bytesIn = tokenizer.bytesIn as number;
            inputStats.tokensCount++;

            if (parensMatch === 0) {
                if (itemType === EnumToken.WhitespaceTokenType) {
                    if (tokens.length > 0) {
                        whitespaceStart = tokenizer.sta as number;
                        whitespaceEnd = tokenizer.end as number;
                    }

                    continue;
                }

                if (whitespaceStart !== -1) {
                    if (!isStatementEnd(itemType)) {
                        item = allocateWhitespace(arena, sourceIndex, whitespaceStart, whitespaceEnd);
                        tokens.push(item);
                        statement.push(item);
                    }

                    whitespaceStart = -1;
                }
            }

            item = allocateToken(arena, tokenizer, sourceIndex);

            if (isBadToken(itemType)) {
                // the bad token is malformed: it is removed with the invalid nodes, unless a visitor or an `invalid`
                // event handler keeps it
                arena.flags[item] |= EnumAstNodeStatus.Malformed;
                invalidNodes.push(item);
                tokens.push(item);
                statement.push(item);
                errors.push({
                    action: "drop",
                    message: "Bad token",
                    syntax: null,
                    node: item,
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(item))
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(item)),
                    ],
                });

                // bad token
                continue;
            }

            if (itemType === EnumToken.StartParensTokenType || isFunctionDefType(itemType)) {
                parensMatch++;
            } else if (itemType === EnumToken.EndParensTokenType && parensMatch > 0) {
                parensMatch--;

                if (parensMatch === 0) {
                    parensBlockMatch = 0;
                }
            }

            parensBlock = false;

            if (parensMatch > 0 && itemType === EnumToken.BlockStartTokenType) {
                parensBlockMatch++;
                parensBlock = true;
            } else if (parensMatch > 0 && parensBlockMatch > 0 && itemType === EnumToken.BlockEndTokenType) {
                parensBlockMatch--;
                parensBlock = true;
            } else if (
                itemType === EnumToken.BlockStartTokenType &&
                (valueBlockMatch > 0 || isCustomPropertyStatement(arena, tokens, context))
            ) {
                // the value of a custom property may contain blocks: `--a: {b: c}` is a declaration, not a rule
                valueBlockMatch++;
                parensBlock = true;
            } else if (valueBlockMatch > 0 && itemType === EnumToken.BlockEndTokenType) {
                valueBlockMatch--;
                parensBlock = true;
            } else if (itemType === EnumToken.BlockStartTokenType) {
                curlyBracketMatch++;
            } else if (itemType === EnumToken.BlockEndTokenType && curlyBracketMatch > 0) {
                curlyBracketMatch--;
            }

            tokens.push(item);
            statement.push(item);

            if (
                parensMatch === 0 &&
                valueBlockMatch === 0 &&
                !parensBlock &&
                (itemType === EnumToken.SemiColonTokenType ||
                    itemType === EnumToken.BlockStartTokenType ||
                    itemType === EnumToken.EOFTokenType)
            ) {
                node = parseNode(
                    arena,
                    tokens,
                    context,
                    options as ParserOptions,
                    errors,
                    inputStats,
                    invalidNodes,
                );

                if (node != null) {
                    if (arena.flags[node] & EnumAstNodeStatus.HasChildren) {
                        stack.push(node);
                        context = node;
                    } else if (
                        arena.dataTypes[node] === EnumToken.AtRuleNodeType &&
                        arena.resolveString(arena.name[node]) === "import"
                    ) {
                        imports.push(node);
                    }
                } else if (itemType === EnumToken.BlockStartTokenType) {
                    let inBlock: number = 1;
                    clearArray(tokens);
                    tokens.push(item);

                    do {
                        tokenizer.next();

                        if (tokenizer.waiting) {
                            await tokenizer.read();
                            if (options.signal?.aborted) {
                                return Promise.reject(options.signal.reason);
                            }
                            arena.setSourceText(sourceIndex, tokenizer.codes, tokenizer.utf8);
                            continue;
                        }

                        item = allocateToken(arena, tokenizer, sourceIndex);
                        itemType = tokenizer.typ as EnumToken;

                        tokens.push(item);
                        statement.push(item);

                        if (itemType === EnumToken.BlockStartTokenType) {
                            inBlock++;
                        } else if (itemType === EnumToken.BlockEndTokenType) {
                            inBlock--;
                        }
                        // inlined: tokenizer.done()
                    } while (inBlock !== 0 && !((tokenizer.typ as EnumToken | null) === EnumToken.EOF));

                    if (tokens.length > 0) {
                        errors.push({
                            action: "drop",
                            message: "invalid block",
                            // inlined: options.source!.getSourceLocation(arena.getSpanStart(tokens[0]))
                            location: [
                                options.source!.file,
                                ...options.source!.lineStarts.getOffsets(arena.getSpanStart(tokens[0])),
                            ],
                        });

                        // the block is kept as a raw node until the invalid nodes are dropped
                        keepStatement(
                            arena,
                            context,
                            statement,
                            tokens[tokens.length - 1],
                            EnumAstNodeStatus.Invalid,
                            errors[errors.length - 1],
                            inputStats,
                            invalidNodes,
                        );
                    }
                }

                recycleStatementTokens(arena, statement, errors, errorStart, invalidNodes, invalidStart);
                clearArray(statement);
                clearArray(tokens);
                errorStart = errors.length;
                invalidStart = invalidNodes.length;
            } else if (
                !parensBlock &&
                (parensMatch === 0 || curlyBracketMatch === 0) &&
                itemType === EnumToken.BlockEndTokenType
            ) {
                parseNode(
                    arena,
                    tokens,
                    context,
                    options as ParserOptions,
                    errors,
                    inputStats,
                    invalidNodes,
                );

                // a `}` that closes no block: it is reported, and kept as a raw node until the invalid nodes are dropped.
                // a `}` in parentheses ends the unbalanced statement: `.a:is(.b} .c{}`
                if (stack.length === 0 && parensMatch === 0) {
                    errors.push({
                        action: "drop",
                        message: "unexpected token '}'",
                        node: item,
                        // inlined: options.source!.getSourceLocation(arena.getSpanStart(item))
                        location: [
                            options.source!.file,
                            ...options.source!.lineStarts.getOffsets(arena.getSpanStart(item)),
                        ],
                    });

                    keepStatement(
                        arena,
                        ast,
                        [item],
                        item,
                        EnumAstNodeStatus.Invalid,
                        errors[errors.length - 1],
                        inputStats,
                        invalidNodes,
                    );
                }

                // inlined: arena.setSpanEnd(context, arena.getSpanEnd(item))
                arena.setSpan(context, arena.getSourceId(context), arena.getSpanStart(context), arena.getSpanEnd(item));

                const previousNode: AstNode | undefined = stack.pop();
                context = stack[stack.length - 1] ?? ast;

                if (
                    options.features! & Features.REMOVE_EMPTY_RULES &&
                    previousNode != null &&
                    arena.firstChild[previousNode] === 0 &&
                    // an empty contents block is kept: `@apply --mixin {}` does not use the default contents of the mixin.
                    // an empty mixin or custom function is a definition
                    !isDefinitionBlock(arena, previousNode) &&
                    arena.lastChild[context] === previousNode
                ) {
                    arena.detach(previousNode);
                }

                recycleStatementTokens(arena, statement, errors, errorStart, invalidNodes, invalidStart);
                clearArray(statement);
                clearArray(tokens);
                errorStart = errors.length;
                invalidStart = invalidNodes.length;
                parensMatch = 0;
                parensBlockMatch = 0;
                valueBlockMatch = 0;
                curlyBracketMatch = 0;
            }
        }

        if (tokens.length > 0) {
            node = parseNode(
                arena,
                tokens,
                context,
                options as ParserOptions,
                errors,
                inputStats,
                invalidNodes,
            );

            if (node != null) {
                if (
                    arena.dataTypes[node] === EnumToken.AtRuleNodeType &&
                    "import" === arena.resolveString(arena.name[node])
                ) {
                    imports.push(node);
                }

                if (arena.flags[node] & EnumAstNodeStatus.HasChildren) {
                    stack.push(node);
                    // context = node;
                }
            }
        }

        // strict: the end of the input does not close the rules and the at-rules that are open, they are dropped
        if (options.strict === true && stack.length > 0) {
            errors.push(unexpectedEnd(arena, stack[0], options as ParserOptions));
            // the node is malformed: it is dropped with the invalid nodes, unless an `invalid` event handler keeps it
            arena.flags[stack[0]] = (arena.flags[stack[0]] & ~validationStates) | EnumAstNodeStatus.Malformed;
            arena.setErrors(stack[0], [errors[errors.length - 1]]);
            invalidNodes.push(stack[0]);
        }

        // the location of the stylesheet is its first input: its text is the whole css (see AstArena.text())
        if (inputIndex === 0) {
            arena.setSpanEnd(ast, tokenizer.bytesIn as number);
        }

        if (imports.length > 0 && options.resolveImport) {
            await Promise.all(
                imports.map(async (node: AstAtRule) => {
                    if ((arena.flags[node] & EnumAstNodeStatus.StateMask) !== EnumAstNodeStatus.Validated) {
                        return;
                    }

                    const token: Token = arena.firstToken[node];
                    const url: string =
                        arena.dataTypes[token] === EnumToken.StringTokenType
                            ? arena.resolveString(arena.stringValue[token]).slice(1, -1)
                            : arena.resolveString(arena.stringValue[token]);

                    try {
                        const src = options.resolve!(
                            url,
                            options.src ? dirname(options.src as string) : (options.cwd as string),
                        ) as ResolvedPath;
                        // the files being imported, from the stylesheet to the file of the @import: a file that imports one
                        // of them is a circular import
                        const chain: string[] = options.importChain ?? (options.src ? [options.src as string] : []);

                        if (chain.includes(src.absolute)) {
                            throw new CircularImportError([...chain, src.absolute]);
                        }

                        // the imported file is loaded as an ArrayBuffer: the preferred input of the tokenizer
                        const result = options.load!(src, ".", ResponseType.ArrayBuffer) as LoadResult;
                        const stream =
                            result instanceof Promise ||
                            Object.getPrototypeOf(result).constructor.name == "AsyncFunction"
                                ? await result
                                : result;

                        const source = new SourceFile(typeof stream === "string" ? stream : "", [], src.absolute);
                        options.sourcesMap!.set(source.id, source);
                        const parseInfo: ParseInfo = createParseInfo(stream as CssInput, source);
                        const root: ParseResult = await doParse(
                            stream instanceof ReadableStream
                                ? new Tokenizer(parseInfo, stream).tokenizeStream()
                                : new Tokenizer(parseInfo),
                            Object.assign({}, options, {
                                minify: false,
                                setParent: false,
                                // the mixins are evaluated once the imported stylesheet is merged
                                features: options.features! & ~Features.MIXINS,
                                // the file that is loaded: its imports are resolved against its directory
                                src: src.absolute,
                                importChain: [...chain, src.absolute],
                                // the inputs of an array are merged into the stylesheet, not into the imported file
                                inputs: undefined,
                                inputStart: undefined,
                            }) as ParserOptions,
                        );

                        inputStats.importedBytesIn += root.stats.bytesIn;
                        inputStats.nodesCount += root.stats.nodesCount;
                        addNodeCounters(inputStats, root.stats);
                        inputStats.tokensCount += root.stats.tokensCount;
                        inputStats.imports.push(root.stats);
                        // the imported stylesheet is allocated in the same arena: its children replace the @import rule
                        if (arena.parents[node] !== 0) {
                            arena.moveChildren(root.ast, arena.parents[node], node);
                            arena.detach(node);
                        }

                        if (root.errors.length > 0) {
                            for (const error of root.errors) {
                                errors.push(error);
                            }
                        }
                    } catch (error) {
                        // a circular import is not recoverable: the parse is rejected
                        if (error instanceof CircularImportError) {
                            throw error;
                        }

                        // @ts-ignore ignore error
                        errors.push({ action: "ignore", message: ("doParse: " + error.message) as string, error });
                    }
                }),
            );
        }

        // the inputs that follow the first one: their imports that are not resolved are dropped
        if (inputIndex > 0) {
            if (!options.resolveImport) {
                dropInputImports(arena, imports, options.source, errors);
            }

            const length: number = inputStats.bytesIn + inputStats.importedBytesIn;

            // utf-8 css: the offsets are byte offsets, the length of the css is reported in utf-16 code units
            inputStats.bytesIn = arena.utf16Offset(sourceIndex, inputStats.bytesIn) + inputStats.importedBytesIn;

            mergedLength += length;
            mergedBytesIn += inputStats.bytesIn;
            stats.nodesCount += inputStats.nodesCount;
            stats.tokensCount += inputStats.tokensCount;
            addNodeCounters(stats, inputStats);
            inputStats.parse = `${(performance.now() - inputStartTime).toFixed(2)}ms`;
            inputStats.total = inputStats.parse;
            stats.inputs!.push(inputStats);
        }
    }

    // the signal is checked, after the stream chunks are read and before the result is returned:
    // the promise is rejected with the reason of the signal, nothing is thrown
    options.signal?.throwIfAborted?.();

    // the options of the first input
    options.source = firstSource;
    options.src = firstSrc;
    options.inputStart = undefined;

    const endParseTime: number = performance.now();

    // the mixins are evaluated before the nesting rules are expanded: the mixin body is nested in the rule it is
    // applied to. the imported stylesheets are evaluated with the stylesheet that imports them
    // the mixins are evaluated once
    const minifyOptions: ParserOptions =
        options.features! & Features.MIXINS ? { ...options, features: options.features! & ~Features.MIXINS } : options;

    if (options.features! & Features.MIXINS) {
        // the invalid nodes are not evaluated
        dropInvalidNodes(arena, invalidNodes, options, invalidInputs);
        EvaluateMixinFeature.evaluate(arena, ast, options);
    }

    if (options.features! & Features.EXPAND_NESTING_RULES) {
        ast = arena.expand(ast) as AstStyleSheet;
    }

    let replacement: GenericVisitorResult<T>;

    if (options.visitor != null) {
        const handlers = [] as Array<GenericVisitorHandler<T>>;
        const visitors = parseVisitors(options.visitor, errors);
        // a declaration that a visitor changes is not validated again: its validation is reset
        const fingerprints: DeclarationSnapshot | null = options.validation ? snapshotDeclarations(arena, ast) : null;

        let genericKey: string | null;
        // the camelized names, by string id: a name is camelized once, see visitorKeyName()
        const keyNames: Map<number, string> = new Map();
        let nodes: AstNode[] | null = [ast];
        let node: AstNode;
        let nodeType: EnumToken;
        // the node is a token of a value: the tokens are pushed as negative ids
        let isValue: boolean;

        // push the children of a node or the sub tokens of a value token onto the stack. the tokens are pushed as negative
        // ids: a comment token and a comment node have the same type
        const enqueue = (node: AstNode): void => {
            if (arena.flags[node] & EnumAstNodeStatus.HasChildren) {
                for (let child = arena.lastChild[node]; child !== 0; child = arena.previousSibling[child]) {
                    nodes!.push(child);
                }
            }

            if (
                visitors.includeTokens &&
                arena.dataTypes[node] !== EnumToken.RuleNodeType &&
                arena.dataTypes[node] !== EnumToken.KeyframesRuleNodeType
            ) {
                // at-rule prelude, declaration values or token children. selector tokens are not visited
                const values: Token[] = arena.subTokens(node);

                for (let i = values.length - 1; i >= 0; i--) {
                    nodes!.push(-values[i]);
                }
            }
        };

        while (nodes.length > 0) {
            node = nodes.pop() as AstNode;
            isValue = node < 0;

            if (isValue) {
                node = -node;
            }

            nodeType = arena.dataTypes[node];
            replacement = null;
            handlers.length = 0;

            if (visitors.preAllVisitorsHandlers?.size! > 0) {
                handlers.push(...(visitors.preAllVisitorsHandlers! as Set<GenericVisitorHandler<T>>));
            }

            if (isValue && visitors.preValueVisitorsHandlers != null) {
                handlers.push(...(visitors.preValueVisitorsHandlers as Set<GenericVisitorHandler<T>>));
            }

            genericKey =
                nodeType === EnumToken.DeclarationNodeType
                    ? "Declaration"
                    : nodeType === EnumToken.AtRuleNodeType
                      ? "AtRule"
                      : nodeType === EnumToken.KeyframesAtRuleNodeType
                        ? "KeyframesAtRule"
                        : nodeType === EnumToken.KeyframesRuleNodeType
                          ? "KeyframesRule"
                          : nodeType === EnumToken.RuleNodeType
                            ? "Rule"
                            : null;
            // the camelized name of the node: read only by the handlers by name (`Declaration: {color}`)
            let keyName: string | null = null;

            if (visitors.allVisitorsHandlers?.size! > 0) {
                handlers.push(...(visitors.allVisitorsHandlers! as Set<GenericVisitorHandler<T>>));
            }

            if (isValue && visitors.valueVisitorsHandlers != null) {
                handlers.push(...(visitors.valueVisitorsHandlers as Set<GenericVisitorHandler<T>>));
            }

            for (const map of visitors.allHandlers) {
                // @ts-ignore
                if (genericKey != null && map!.has(genericKey)) {
                    // @ts-ignore
                    for (const handler of map!.get(genericKey)!) {
                        if (typeof handler === "function") {
                            handlers.push(handler as GenericVisitorHandler<T>);
                        }

                        // @ts-ignore
                        else if (typeof handler[(keyName ??= visitorKeyName(arena, node, nodeType, keyNames))] === "function") {
                            // @ts-ignore
                            handlers.push(handler[keyName]);
                        }
                    }
                }

                if (map!.has(nodeType)) {
                    // @ts-ignore
                    for (const handler of map!.get(nodeType)!) {
                        if (typeof handler === "function") {
                            handlers.push(handler as GenericVisitorHandler<T>);
                        }

                        // not reachable: parseVisitors() records the functions, the `handler` of `{type, handler}` is a function
                        // else if (Array.isArray(handler)) {
                        //     for (const h of handler) {
                        //         if (typeof h === "function") {
                        //             handlers.push(h);
                        //         }
                        //     }
                        // } else if (typeof handler.handler! === "function") {
                        //     handlers.push(handler.handler);
                        // }
                        //
                        // // @ts-ignore
                        // else if (typeof handler[keyName]! === "function") {
                        //     // @ts-ignore
                        //     handlers.push(handler[keyName]);
                        // }
                    }
                }
            }

            if (isValue && visitors.postValueVisitorsHandlers != null) {
                handlers.push(...(visitors.postValueVisitorsHandlers as Set<GenericVisitorHandler<T>>));
            }

            if (visitors.postAllVisitorsHandlers?.size! > 0) {
                handlers.push(...(visitors.postAllVisitorsHandlers! as Set<GenericVisitorHandler<T>>));
            }

            if (handlers.length > 0) {
                for (const callable of handlers) {
                    // the parent, the root, ... are read from the arena
                    replacement = (callable as GenericVisitorHandler<T>)(arena, node as T) as GenericVisitorResult<T>;

                    if (replacement == null) {
                        continue;
                    }

                    if (replacement instanceof Promise) {
                        replacement = await replacement;
                    }

                    if (replacement == node) {
                        continue;
                    }

                    //
                    if (Array.isArray(replacement)) {
                        break;
                    }
                }

                // @ts-ignore
                if (replacement != null && node != replacement) {
                    // nodes and tokens are replaced by ids allocated in the arena. the object views of the arena are
                    // not copied, plain objects are imported
                    replacement = visitorResult(
                        arena,
                        replacement as GenericVisitorResult<T>,
                    ) as GenericVisitorResult<T>;

                    if (replacement == node) {
                        // the object view of the node
                    } else if (replacement != null) {
                        if (arena.flags[node] & (EnumAstNodeStatus.HasChildren | EnumAstNodeStatus.HasValues)) {
                            arena.replaceChild(
                                node,
                                ...(Array.isArray(replacement) ? (replacement as AstNode[]) : [replacement as AstNode]),
                            );
                        } else {
                            arena.replaceToken(
                                node,
                                ...(Array.isArray(replacement) ? (replacement as Token[]) : [replacement as Token]),
                            );
                        }
                    } else {
                        errors.push({
                            action: "ignore",
                            message: "doParse: visitor must return node ids, objects or arrays of node ids and objects",
                            node,
                        });
                    }
                }
            }

            // visit the children of the node or of its replacement
            if (replacement == null || replacement == node) {
                enqueue(node);
            } else if (Array.isArray(replacement)) {
                for (let i = replacement.length - 1; i >= 0; i--) {
                    enqueue(replacement[i] as AstNode);
                }
            } else {
                enqueue(replacement as AstNode);
            }
        }

        nodes = null;

        if (fingerprints != null) {
            resetChangedDeclarations(arena, fingerprints);
        }
    }

    dropInvalidNodes(arena, invalidNodes, options, invalidInputs);

    // the ast is minified with Features.MINIFY_AST, only when the output is minified
    if (options.minify && options.features! & Features.MINIFY_AST) {
        if (arena.firstChild[ast] !== 0) {
            let passes: number = options.pass ?? (1 as number);

            while (passes--) {
                minify(arena, ast, minifyOptions, true, errors, false);
            }
        }
    } else if (
        options.mergeRules != null &&
        options.mergeRules !== false &&
        options.mergeRules !== MergeRulesEnum.None &&
        arena.firstChild[ast] !== 0
    ) {
        // the ast is not minified: the adjacent rules are merged
        mergeRules(arena, ast, minifyOptions);
    }

    // the render buffer is allocated from the input length, in bytes
    arena.inputLengths[ast] = stats.bytesIn + stats.importedBytesIn + mergedLength;
    // utf-8 css: the offsets are byte offsets, the length of the css is reported in utf-16 code units
    stats.bytesIn = arena.utf16Offset(firstSourceIndex, stats.bytesIn) + stats.importedBytesIn + mergedBytesIn;

    let endTime: number = performance.now();
    const result = {
        ast,
        arena,
        errors,
        stats: {
            ...stats,
            parse: `${(endParseTime - startTime).toFixed(2)}ms`,
            minify: `${(endTime - endParseTime).toFixed(2)}ms`,
            // tokenize: `${(options?.parseInfo?.time ?? 0).toFixed(2)}ms`,
            total: `${(endTime - startTime).toFixed(2)}ms`,
        },
    } as ParseResult;

    if (options.module) {
        const moduleSettings = {
            hashLength: 5,
            filePath: "",
            scoped: ModuleScopeEnumOptions.Local,
            naming: ModuleCaseTransformEnum.IgnoreCase,
            pattern: "",
            generateScopedName,
            ...(typeof options.module !== "object" ? {} : options.module),
        } as ModuleSyncOptions;

        const parseModuleTime: number = performance.now();
        const namesMapping: Record<string, string> = {};
        const global = new Set<Token>();
        const globalRules: Set<AstNode> = new Set();
        // not needed: the walker visits a token once
        // const processed = new Set<Token>();
        const pattern: string | null = typeof options.module === "boolean" ? null : (moduleSettings.pattern as string);
        const importMapping: Record<string, Record<string, string>> = {} as Record<string, Record<string, string>>;
        const cssVariablesMap: Record<string, Record<string, AstArenaNode>> = {};
        const importedCssVariables: Record<string, AstArenaNode> = {};
        let mapping: Record<string, string> = {};
        let revMapping = {} as Record<string, string>;
        let filePath: string =
            typeof options.module === "boolean"
                ? (options.src as string)
                : ((moduleSettings.filePath ?? options.src) as string);

        filePath =
            filePath === ""
                ? options.resolve!(options.src as string, options.cwd as string).relative
                : options.resolve!(filePath, options.dirname!(options.src as string), options.cwd).relative;

        if (typeof options.module === "number") {
            if (options.module & ModuleCaseTransformEnum.CamelCase) {
                moduleSettings.naming = ModuleCaseTransformEnum.CamelCase;
            } else if (options.module & ModuleCaseTransformEnum.CamelCaseOnly) {
                moduleSettings.naming = ModuleCaseTransformEnum.CamelCaseOnly;
            } else if (options.module & ModuleCaseTransformEnum.DashCase) {
                moduleSettings.naming = ModuleCaseTransformEnum.DashCase;
            } else if (options.module & ModuleCaseTransformEnum.DashCaseOnly) {
                moduleSettings.naming = ModuleCaseTransformEnum.DashCaseOnly;
            }

            if (options.module & ModuleScopeEnumOptions.Global) {
                moduleSettings.scoped = ModuleScopeEnumOptions.Global;
            }

            if (options.module & ModuleScopeEnumOptions.Pure) {
                // @ts-ignore
                moduleSettings.scoped |= ModuleScopeEnumOptions.Pure;
            }

            if (options.module & ModuleScopeEnumOptions.Shortest) {
                // @ts-ignore
                moduleSettings.scoped |= ModuleScopeEnumOptions.Shortest;
            }

            if (options.module & ModuleScopeEnumOptions.ICSS) {
                // @ts-ignore
                moduleSettings.scoped |= ModuleScopeEnumOptions.ICSS;
            }
        }

        if (typeof moduleSettings.scoped === "boolean") {
            moduleSettings.scoped = moduleSettings.scoped
                ? ModuleScopeEnumOptions.Local
                : ModuleScopeEnumOptions.Global;
        }

        if (moduleSettings.scoped! & ModuleScopeEnumOptions.Shortest) {
            moduleSettings.generateScopedName = getShortNameGenerator;
        }

        moduleSettings.filePath = filePath;
        moduleSettings.pattern =
            pattern != null && pattern !== "" ? pattern : filePath === "" ? `[local]_[hash]` : `[local]_[hash]_[name]`;

        // inlined: arena.walk(ast)
        for (const node of new NodeWalker(arena, ast)) {
            const parent: AstNode = arena.parents[node];
            const nodeType: EnumToken = arena.dataTypes[node as AstNode];

            if (nodeType === EnumToken.CssVariableImportTokenType) {
                const url: string = arena
                    .resolveString(
                        arena.stringValue[
                            arena.findToken(
                                node as AstNode,
                                (arena: AstArena, t: Token) => arena.dataTypes[t] === EnumToken.StringTokenType,
                            ) as Token
                        ],
                    )
                    .slice(1, -1);
                const src = options.resolve!(url, options.dirname!(options.src as string), options.cwd);
                const result = options.load!(src, "", ResponseType.ArrayBuffer) as LoadResult;
                const stream =
                    result instanceof Promise || Object.getPrototypeOf(result).constructor.name == "AsyncFunction"
                        ? await result
                        : result;

                const source = new SourceFile(typeof stream === "string" ? stream : "", [], src.relative);
                options.sourcesMap!.set(source.id, source);

                const parseInfo: ParseInfo = createParseInfo(stream as CssInput, source);

                const root: ParseResult = await doParse(
                    stream instanceof ReadableStream
                        ? new Tokenizer(parseInfo, stream).tokenizeStream()
                        : new Tokenizer(parseInfo),
                    Object.assign({}, options, {
                        source,
                        minify: false,
                        setParent: false,
                        features: options.features! & ~Features.MIXINS,
                        src: src.relative,
                    }) as ParserOptions,
                );

                // options.parseInfo!.time += parseInfo.time;

                // a file that does not declare a value: the names are reported, see below
                cssVariablesMap[arena.resolveString(arena.name[node as AstNode])] = root.cssModuleVariables ?? {};
                arena.detach(node as AstNode);
                continue;
            }

            // @ts-ignore
            if (nodeType === EnumToken.CssVariableDeclarationMapTokenType) {
                // @ts-ignore
                const fromToken: Token = arena
                    .fieldTokens(node as AstNode, TokenField.L)
                    .find((t) => arena.dataTypes[t] === EnumToken.IdenTokenType || isIdentColor(arena, t)) as Token;
                const from: { val: string } = { val: arena.resolveString(arena.stringValue[fromToken]) };

                if (!(from.val in cssVariablesMap)) {
                    errors.push({
                        node,
                        message: `could not resolve @value import from '${from.val}'`,
                        action: "drop",
                    });
                } else {
                    // @ts-ignore
                    for (const token of arena.tokens(node as AstNode)) {
                        if (arena.dataTypes[token] === EnumToken.IdenTokenType || isIdentColor(arena, token)) {
                            if (!(arena.resolveString(arena.stringValue[token]) in cssVariablesMap[from.val])) {
                                errors.push({
                                    node,
                                    message: `value '${arena.resolveString(arena.stringValue[token])}' is not exported from '${from.val}'`,
                                    action: "drop",
                                });

                                continue;
                            }

                            result.cssModuleVariables ??= {};
                            result.cssModuleVariables[arena.resolveString(arena.stringValue[token])] =
                                importedCssVariables[arena.resolveString(arena.stringValue[token])] =
                                    cssVariablesMap[from.val][arena.resolveString(arena.stringValue[token])];
                        }
                    }
                }

                arena.detach(node as AstNode);
                continue;
            }

            if (nodeType === EnumToken.CssVariableTokenType) {
                if (parent != null && arena.dataTypes[parent as AstNode] === EnumToken.StyleSheetNodeType) {
                    if (result.cssModuleVariables == null) {
                        result.cssModuleVariables = {} as Record<string, AstArenaNode>;
                    }

                    // inlined: cssVariableToken(arena, node as AstNode): the object view of the css variable node
                    // inlined: arena.toObject(node as AstNode)
                    result.cssModuleVariables[arena.resolveString(arena.name[node as AstNode])] = new AstArenaNode(
                        arena,
                        node as AstNode,
                    );
                }
                arena.detach(node as AstNode);
                continue;
            }

            if (nodeType === EnumToken.DeclarationNodeType) {
                if (arena.resolveString(arena.name[node as AstNode]).startsWith("--")) {
                    if (!(arena.resolveString(arena.name[node as AstNode]) in namesMapping)) {
                        let result =
                            moduleSettings.scoped! & ModuleScopeEnumOptions.Global
                                ? arena.resolveString(arena.name[node as AstNode])
                                : moduleSettings.generateScopedName!(
                                      arena.resolveString(arena.name[node as AstNode]),
                                      moduleSettings.filePath as string,
                                      moduleSettings.pattern as string,
                                      moduleSettings.hashLength,
                                  );
                        // @ts-ignore
                        let value: string = result instanceof Promise ? await result : result;

                        mapping[arena.resolveString(arena.name[node as AstNode])] =
                            "--" +
                            (moduleSettings.naming! & ModuleCaseTransformEnum.DashCaseOnly ||
                            moduleSettings.naming! & ModuleCaseTransformEnum.CamelCaseOnly
                                ? getKeyName(value, moduleSettings.naming as ModuleCaseTransformEnum)
                                : value);
                        revMapping[arena.resolveString(arena.name[node as AstNode])] = arena.resolveString(
                            arena.name[node as AstNode],
                        );
                    }

                    // inlined: arena.setNameString(node as AstNode, mapping[arena.resolveString(arena.name[node as AstNode])])
                    arena.name[node as AstNode] = arena.internString(
                        mapping[arena.resolveString(arena.name[node as AstNode])],
                    );
                }

                if (equalsIgnoreCase("composes", arena.resolveString(arena.name[node as AstNode]))) {
                    const composeSelectors = [] as Token[];
                    // let isValid: boolean = true;

                    for (let token = arena.firstToken[node as AstNode]; token !== 0; token = arena.nextSibling[token]) {
                        if (
                            arena.dataTypes[token] === EnumToken.ComposesSelectorNodeType &&
                            composedNames(arena, token).length > 0
                        ) {
                            composeSelectors.push(token);
                        }
                    }

                    // find parent rule
                    let parentRule: AstNode = (parent as AstNode) ?? 0;

                    while (parentRule !== 0 && arena.dataTypes[parentRule] !== EnumToken.RuleNodeType) {
                        parentRule = arena.parents[parentRule];
                    }

                    if (/* !isValid || */ composeSelectors.length === 0) {
                        errors.push({
                            action: "drop",
                            message: `composes is empty`,
                            node,
                        });

                        arena.detach(node as AstNode);
                        continue;
                    }

                    const resolvedSrc = options.resolve!(options.src as string, options.cwd as string);

                    for (const token of composeSelectors) {
                        // composes: a b c;
                        if (!arena.hasField(token, TokenField.R)) {
                            for (const rule of composedNames(arena, token)) {
                                if (!(arena.resolveString(arena.stringValue[rule]) in mapping)) {
                                    let result =
                                        moduleSettings.scoped! & ModuleScopeEnumOptions.Global
                                            ? arena.resolveString(arena.stringValue[rule])
                                            : moduleSettings.generateScopedName!(
                                                  arena.resolveString(arena.stringValue[rule]),
                                                  moduleSettings.filePath as string,
                                                  moduleSettings.pattern as string,
                                                  moduleSettings.hashLength,
                                              );
                                    // @ts-expect-error
                                    let value: string = result instanceof Promise ? await result : result;

                                    mapping[arena.resolveString(arena.stringValue[rule])] =
                                        (arena.dataTypes[rule] === EnumToken.DashedIdenTokenType ? "--" : "") +
                                        (moduleSettings.naming! & ModuleCaseTransformEnum.DashCaseOnly ||
                                        moduleSettings.naming! & ModuleCaseTransformEnum.CamelCaseOnly
                                            ? getKeyName(value, moduleSettings.naming as ModuleCaseTransformEnum)
                                            : value);
                                    revMapping[mapping[arena.resolveString(arena.stringValue[rule])]] =
                                        arena.resolveString(arena.stringValue[rule]);
                                }

                                if (parentRule !== 0) {
                                    for (const tk of arena.tokens(parentRule)) {
                                        if (arena.dataTypes[tk] === EnumToken.ClassSelectorTokenType) {
                                            const val: string = arena.resolveString(arena.stringValue[tk]).slice(1);

                                            if (val in revMapping) {
                                                const key = revMapping[val] as string;
                                                mapping[key] = [
                                                    ...new Set([
                                                        ...mapping[key].split(" "),
                                                        mapping[arena.resolveString(arena.stringValue[rule])],
                                                    ]),
                                                ].join(" ");
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        // composes: a b c from 'file.css';
                        else if (arena.dataTypes[arena.field(token, TokenField.R)] === EnumToken.StringTokenType) {
                            const url: string = arena
                                .resolveString(arena.stringValue[arena.field(token, TokenField.R)])
                                .slice(1, -1);
                            const src = options.resolve!(url, options.dirname!(options.src as string), options.cwd);
                            const result = options.load!(src, "", ResponseType.ArrayBuffer) as LoadResult;
                            const stream =
                                result instanceof Promise ||
                                Object.getPrototypeOf(result).constructor.name == "AsyncFunction"
                                    ? await result
                                    : result;
                            const root: ParseResult = await doParse(
                                stream instanceof ReadableStream
                                    ? new Tokenizer(
                                          createParseInfo(stream, new SourceFile("", [], src.relative)),
                                          stream,
                                      ).tokenizeStream()
                                    : new Tokenizer(
                                          createParseInfo(stream as CssInput, new SourceFile("", [], src.relative)),
                                      ),

                                Object.assign({}, options, {
                                    minify: false,
                                    setParent: false,
                                    features: options.features! & ~Features.MIXINS,
                                    src: src.relative,
                                }) as ParserOptions,
                            );

                            let srcIndex: string = options.resolve!(src.absolute, resolvedSrc.absolute).relative;

                            if (!srcIndex.startsWith("/") && !srcIndex.startsWith("../")) {
                                srcIndex = `./${srcIndex}`;
                            }

                            if (Object.keys(root.mapping as Record<string, string>).length > 0) {
                                importMapping[srcIndex] ??= {} as Record<string, string>;
                            }

                            if (parentRule !== 0) {
                                for (const tk of arena.tokens(parentRule)) {
                                    if (arena.dataTypes[tk] === EnumToken.ClassSelectorTokenType) {
                                        const val: string = arena.resolveString(arena.stringValue[tk]).slice(1);

                                        if (val in revMapping) {
                                            const key = revMapping[val] as string;
                                            const values = [] as string[];

                                            for (const iden of composedNames(arena, token)) {
                                                if (!(arena.resolveString(arena.stringValue[iden]) in root.mapping!)) {
                                                    const result =
                                                        moduleSettings.scoped! & ModuleScopeEnumOptions.Global
                                                            ? arena.resolveString(arena.stringValue[iden])
                                                            : moduleSettings.generateScopedName!(
                                                                  arena.resolveString(arena.stringValue[iden]),
                                                                  srcIndex,
                                                                  moduleSettings.pattern as string,
                                                                  moduleSettings.hashLength,
                                                              );

                                                    let value: string =
                                                        // @ts-expect-error
                                                        result instanceof Promise ? await result : result;

                                                    root.mapping![arena.resolveString(arena.stringValue[iden])] =
                                                        moduleSettings.naming! & ModuleCaseTransformEnum.DashCaseOnly ||
                                                        moduleSettings.naming! & ModuleCaseTransformEnum.CamelCaseOnly
                                                            ? getKeyName(
                                                                  value,
                                                                  moduleSettings.naming as ModuleCaseTransformEnum,
                                                              )
                                                            : value;
                                                    root.revMapping![
                                                        root.mapping![arena.resolveString(arena.stringValue[iden])]
                                                    ] = arena.resolveString(arena.stringValue[iden]);
                                                }

                                                // the file may not contain a class name
                                                importMapping[srcIndex] ??= {} as Record<string, string>;
                                                importMapping[srcIndex][arena.resolveString(arena.stringValue[iden])] =
                                                    root.mapping![arena.resolveString(arena.stringValue[iden])];
                                                values.push(
                                                    root.mapping![arena.resolveString(arena.stringValue[iden])],
                                                );
                                            }

                                            mapping[key] = [...new Set([...mapping[key].split(" "), ...values])].join(
                                                " ",
                                            );
                                        }
                                    }
                                }
                            }
                        }

                        // composes: a b c from global;
                        else {
                            // global
                            if (parentRule !== 0) {
                                if (
                                    arena.dataTypes[arena.field(token, TokenField.R)] === EnumToken.IdenTokenType &&
                                    equalsIgnoreCase(
                                        "global",
                                        arena.resolveString(arena.stringValue[arena.field(token, TokenField.R)]),
                                    )
                                ) {
                                    for (const tk of arena.tokens(parentRule)) {
                                        if (arena.dataTypes[tk] === EnumToken.ClassSelectorTokenType) {
                                            const val: string = arena.resolveString(arena.stringValue[tk]).slice(1);

                                            if (val in revMapping) {
                                                const key = revMapping[val] as string;

                                                mapping[key] = [
                                                    ...new Set([
                                                        ...mapping[key].split(" "),
                                                        ...composedNames(arena, token).map((name: Token) =>
                                                            arena.resolveString(arena.stringValue[name]),
                                                        ),
                                                    ]),
                                                ].join(" ");
                                            }
                                        }
                                    }
                                } else {
                                    errors.push({
                                        action: "drop",
                                        message: `composes '${renderValue(arena, arena.field(token, TokenField.R))}' is not supported`,
                                        node,
                                    });
                                }
                            }
                        }
                    }

                    arena.detach(node as AstNode);
                }

                if (gridProperties.has(arena.resolveString(arena.name[node as AstNode]))) {
                    // inlined: arena.walkValues(node as AstNode)
                    for (const value of new ValueWalker(arena, node as AstNode)) {
                        if (
                            arena.dataTypes[value] !== EnumToken.IdenTokenType ||
                            gridKeywords.has(arena.resolveString(arena.lowerStringId(arena.stringValue[value])))
                        ) {
                            continue;
                        }

                        let idenToken = arena.resolveString(arena.stringValue[value]);
                        let suffix: string = "";

                        if (idenToken.endsWith("-start")) {
                            suffix = "-start";
                            idenToken = idenToken.slice(0, -6);
                        } else if (idenToken.endsWith("-end")) {
                            suffix = "-end";
                            idenToken = idenToken.slice(0, -4);
                        }

                        if (!(idenToken in mapping)) {
                            let result =
                                moduleSettings.scoped! & ModuleScopeEnumOptions.Global
                                    ? idenToken
                                    : moduleSettings.generateScopedName!(
                                          idenToken,
                                          moduleSettings.filePath as string,
                                          moduleSettings.pattern as string,
                                          moduleSettings.hashLength,
                                      );

                            // @ts-expect-error
                            if (result instanceof Promise) {
                                result = await result;
                            }

                            mapping[idenToken] = result;
                            revMapping[result] = idenToken;
                        }

                        // the lines `foo-start` and `foo-end` are named after the area `foo`
                        const scopedName: string = mapping[idenToken] + suffix;

                        if (suffix !== "" && !(idenToken + suffix in mapping)) {
                            mapping[idenToken + suffix] = scopedName;
                            revMapping[scopedName] = idenToken + suffix;
                        }

                        // inlined: arena.setStr(value, scopedName)
                        arena.stringValue[value] = arena.internString(scopedName);
                    }
                }

                if (gridAreasProperties.has(arena.resolveString(arena.name[node as AstNode]))) {
                    for (let token = arena.firstToken[node as AstNode]; token !== 0; token = arena.nextSibling[token]) {
                        if (arena.dataTypes[token] === EnumToken.StringTokenType) {
                            const str: string = arena.resolveString(arena.stringValue[token]);
                            const tokens = parseString(arena, str.slice(1, -1)).tokens;

                            // inlined: arena.walkValues(tokens)
                            for (const value of new ValueWalker(arena, tokens)) {
                                if (
                                    arena.dataTypes[value] === EnumToken.IdenTokenType ||
                                    arena.dataTypes[value] === EnumToken.DashedIdenTokenType
                                ) {
                                    if (arena.resolveString(arena.stringValue[value]) in mapping) {
                                        // inlined: arena.setStr(value, mapping[arena.resolveString(arena.stringValue[value])])
                                        arena.stringValue[value] = arena.internString(
                                            mapping[arena.resolveString(arena.stringValue[value])],
                                        );
                                    } else {
                                        let result =
                                            moduleSettings.scoped! & ModuleScopeEnumOptions.Global
                                                ? arena.resolveString(arena.stringValue[value])
                                                : moduleSettings.generateScopedName!(
                                                      arena.resolveString(arena.stringValue[value]),
                                                      moduleSettings.filePath as string,
                                                      moduleSettings.pattern as string,
                                                      moduleSettings.hashLength,
                                                  );

                                        // @ts-expect-error
                                        if (result instanceof Promise) {
                                            result = await result;
                                        }

                                        mapping[arena.resolveString(arena.stringValue[value])] = result;
                                        revMapping[result] = arena.resolveString(arena.stringValue[value]);
                                        // inlined: arena.setStr(value, result)
                                        arena.stringValue[value] = arena.internString(result);
                                    }
                                }
                            }

                            // inlined: arena.setStr(token, str.charAt(0) + renderTokens(arena, tokens) + str.charAt(str.length - 1))
                            arena.stringValue[token] = arena.internString(
                                str.charAt(0) + renderTokens(arena, tokens) + str.charAt(str.length - 1),
                            );
                        }
                    }
                } else if (
                    arena.resolveString(arena.name[node as AstNode]) === "animation" ||
                    arena.resolveString(arena.name[node as AstNode]) === "animation-name"
                ) {
                    // inlined: arena.walkValues(node as AstNode)
                    for (const value of new ValueWalker(arena, node as AstNode)) {
                        if (
                            arena.dataTypes[value] === EnumToken.IdenTokenType &&
                            !animationKeywords.has(arena.resolveString(arena.stringValue[value]))
                        ) {
                            if (!(arena.resolveString(arena.stringValue[value]) in mapping)) {
                                const result =
                                    moduleSettings.scoped! & ModuleScopeEnumOptions.Global
                                        ? arena.resolveString(arena.stringValue[value])
                                        : moduleSettings.generateScopedName!(
                                              arena.resolveString(arena.stringValue[value]),
                                              moduleSettings.filePath as string,
                                              moduleSettings.pattern as string,
                                              moduleSettings.hashLength,
                                          );
                                mapping[arena.resolveString(arena.stringValue[value])] =
                                    // @ts-expect-error
                                    result instanceof Promise ? await result : result;
                                revMapping[mapping[arena.resolveString(arena.stringValue[value])]] =
                                    arena.resolveString(arena.stringValue[value]);
                            }

                            // inlined: arena.setStr(value, mapping[arena.resolveString(arena.stringValue[value])])
                            arena.stringValue[value] = arena.internString(
                                mapping[arena.resolveString(arena.stringValue[value])],
                            );
                        }
                    }
                }

                // inlined: arena.walkValues(node as AstNode)
                for (const value of new ValueWalker(arena, node as AstNode)) {
                    if (arena.dataTypes[value] === EnumToken.DashedIdenTokenType) {
                        const mapped: string | undefined = mapping[arena.resolveString(arena.stringValue[value])];

                        // a custom property that is not declared is not renamed
                        if (mapped !== undefined) {
                            arena.stringValue[value] = arena.internString(mapped);
                        }
                    } else if (
                        (arena.dataTypes[value] === EnumToken.IdenTokenType || isIdentColor(arena, value)) &&
                        arena.resolveString(arena.stringValue[value]) in importedCssVariables
                    ) {
                        arena.replaceToken(
                            value,
                            ...arena
                                .tokens(importedCssVariables[arena.resolveString(arena.stringValue[value])][ARENAID])
                                .map((token: Token) => arena.clone(token, true)),
                        );
                    }
                }
            } else if (nodeType === EnumToken.RuleNodeType || isScopeAtRule(arena, node as AstNode)) {
                // if (node[TOKENS] == null) {
                if (nodeType === EnumToken.RuleNodeType) {
                    const tokens = parseString(arena, arena.resolveString(arena.name[node as AstNode])).tokens;
                    matchSelectorSyntax(arena, tokens, [] as ErrorDescription[], options);

                    arena.setTokenList(node as AstNode, trimArray(arena, tokens));
                    collectGlobalTokens(arena, node as AstNode, arena.tokens(node as AstNode), global, globalRules);
                } else {
                    setScopeTokens(arena, node as AstNode, options, global, globalRules);
                }

                let hasIdOrClass: boolean = false;

                // inlined: arena.walkValues(node as AstNode, filter)
                for (const value of new ValueWalker(
                    arena,
                    node as AstNode,
                    (arena: AstArena, value: Token): Token[] | null => {
                        if (
                            arena.dataTypes[value] === EnumToken.PseudoClassTokenType ||
                            arena.dataTypes[value] === EnumToken.PseudoElementTokenType
                        ) {
                            const val: string = arena.resolveString(arena.lowerStringId(arena.stringValue[value]));
                            switch (val) {
                                case ":local":
                                case ":global":
                                    {
                                        // remove the pseudo class and the following whitespace
                                        const next: Token = arena.nextSibling[value];

                                        arena.detach(value);

                                        if (
                                            next !== 0 &&
                                            (arena.dataTypes[next] === EnumToken.WhitespaceTokenType ||
                                                arena.dataTypes[next] === EnumToken.DescendantCombinatorTokenType)
                                        ) {
                                            arena.detach(next);
                                        }
                                    }

                                    break;
                            }
                        } else if (arena.dataTypes[value] === EnumToken.PseudoClassFuncTokenType) {
                            switch (arena.resolveString(arena.lowerStringId(arena.stringValue[value]))) {
                                case ":global":
                                case ":local": {
                                    // replace the function by its arguments. the arguments are visited
                                    const children: Token[] = arena.tokens(value);

                                    setGlobalTokens(
                                        arena,
                                        children,
                                        global,
                                        arena.stringEqualsIgnoreCase(arena.stringValue[value], ":global"),
                                    );

                                    arena.replaceToken(value, ...children);
                                    return children;
                                }
                            }
                        }

                        return null;
                    },
                )) {
                    // an id is parsed as a color: `#abc`, see parseSelector()
                    if (
                        arena.dataTypes[value] === EnumToken.ColorTokenType &&
                        arena.resolveString(arena.stringValue[value]).startsWith("#")
                    ) {
                        arena.dataTypes[value] = EnumToken.HashTokenType;
                    }

                    if (
                        arena.dataTypes[value] === EnumToken.HashTokenType ||
                        arena.dataTypes[value] === EnumToken.ClassSelectorTokenType
                    ) {
                        hasIdOrClass = true;
                    }

                    // not reachable: the walker visits a token once
                    // if (processed.has(value)) {
                    //     continue;
                    // }
                    //
                    // processed.add(value);

                    if (
                        arena.dataTypes[value] === EnumToken.PseudoClassTokenType ||
                        arena.dataTypes[value] === EnumToken.PseudoElementTokenType
                    ) {
                    } else if (arena.dataTypes[value] === EnumToken.PseudoClassFuncTokenType) {
                    } else {
                        if (global.has(value)) {
                            continue;
                        }

                        if (arena.dataTypes[value] === EnumToken.ClassSelectorTokenType) {
                            const val: string = arena.resolveString(arena.stringValue[value]).slice(1);

                            if (!(val in mapping)) {
                                const result =
                                    moduleSettings.scoped! & ModuleScopeEnumOptions.Global
                                        ? val
                                        : moduleSettings.generateScopedName!(
                                              val,
                                              moduleSettings.filePath as string,
                                              moduleSettings.pattern as string,
                                              moduleSettings.hashLength,
                                          );
                                // @ts-expect-error
                                let value: string = result instanceof Promise ? await result : result;

                                mapping[val] =
                                    moduleSettings.naming! & ModuleCaseTransformEnum.DashCaseOnly ||
                                    moduleSettings.naming! & ModuleCaseTransformEnum.CamelCaseOnly
                                        ? getKeyName(value, moduleSettings.naming as ModuleCaseTransformEnum)
                                        : value;
                                revMapping[mapping[val]] = val;
                            }

                            // inlined: arena.setStr(value, "." + mapping[val])
                            arena.stringValue[value] = arena.internString("." + mapping[val]);
                        }
                    }
                }

                if (nodeType !== EnumToken.RuleNodeType) {
                    arena.stringValue[node as AstNode] = arena.internString(
                        renderTokens(arena, arena.tokens(node as AstNode), options),
                    );
                    continue;
                }

                if (moduleSettings.scoped! & ModuleScopeEnumOptions.Pure) {
                    if (!hasIdOrClass) {
                        throw new Error(
                            // inlined: options.source?.getOffsets?.(arena.getSpanStart(node as AstNode))
                            `pure module: No id or class found in selector '${arena.resolveString(arena.name[node as AstNode])}' at '${(options.source?.lineStarts.getOffsets(arena.getSpanStart(node as AstNode)) ?? []).join(":")}'`,
                        );
                    }
                }

                // inlined: arena.setSelector(node as AstNode, arena.tokens(node as AstNode).reduce((acc: string, token: Token) => acc + renderValue(arena, token), ""))
                arena.name[node as AstNode] = arena.internString(
                    arena
                        .tokens(node as AstNode)
                        .reduce((acc: string, token: Token) => acc + renderValue(arena, token), ""),
                );
            } else if (nodeType === EnumToken.AtRuleNodeType || nodeType === EnumToken.KeyframesAtRuleNodeType) {
                const val: string = arena.resolveString(arena.lowerStringId(arena.name[node as AstNode]));

                if (arena.firstToken[node as AstNode] === 0) {
                    // inlined: arena.setTokens(node as AstNode, ...parseString(arena, arena.resolveString(arena.stringValue[node as AstNode])).tokens)
                    arena.setTokenList(
                        node as AstNode,
                        parseString(arena, arena.resolveString(arena.stringValue[node as AstNode])).tokens,
                    );
                }

                if (val === "property" || val === "keyframes") {
                    const prefix: string = val === "property" ? "--" : "";

                    for (const value of arena.tokens(node as AstNode)) {
                        if (
                            (prefix === "--" && arena.dataTypes[value] === EnumToken.DashedIdenTokenType) ||
                            (prefix === "" && arena.dataTypes[value] === EnumToken.IdenTokenType)
                        ) {
                            if (!(arena.resolveString(arena.stringValue[value]) in mapping)) {
                                const result =
                                    moduleSettings.scoped! & ModuleScopeEnumOptions.Global
                                        ? arena.resolveString(arena.stringValue[value])
                                        : moduleSettings.generateScopedName!(
                                              arena.resolveString(arena.stringValue[value]),
                                              moduleSettings.filePath as string,
                                              moduleSettings.pattern as string,
                                              moduleSettings.hashLength,
                                          );
                                // @ts-expect-error
                                let val: string = result instanceof Promise ? await result : result;

                                mapping[arena.resolveString(arena.stringValue[value])] =
                                    prefix +
                                    (moduleSettings.naming! & ModuleCaseTransformEnum.DashCaseOnly ||
                                    moduleSettings.naming! & ModuleCaseTransformEnum.CamelCaseOnly
                                        ? getKeyName(val, moduleSettings.naming as ModuleCaseTransformEnum)
                                        : val);
                                revMapping[mapping[arena.resolveString(arena.stringValue[value])]] =
                                    arena.resolveString(arena.stringValue[value]);
                            }

                            // inlined: arena.setStr(value, mapping[arena.resolveString(arena.stringValue[value])])
                            arena.stringValue[value] = arena.internString(
                                mapping[arena.resolveString(arena.stringValue[value])],
                            );
                        }
                    }

                    // inlined: arena.setValueString(node as AstNode, renderTokens(arena, arena.tokens(node as AstNode)))
                    arena.stringValue[node as AstNode] = arena.internString(
                        renderTokens(arena, arena.tokens(node as AstNode)),
                    );
                }
            }
        }

        if ((moduleSettings.naming! & ModuleCaseTransformEnum.IgnoreCase) == 0) {
            revMapping = {};
            mapping = Object.entries(mapping).reduce(
                (acc: Record<string, string>, [key, value]: [string, string]) => {
                    const keyName = getKeyName(key, moduleSettings.naming!);

                    acc[keyName] = value;
                    revMapping[value] = keyName;

                    return acc;
                },
                {} as Record<string, string>,
            );
        }

        result.mapping = mapping;
        result.revMapping = revMapping;

        if (moduleSettings.scoped! & ModuleScopeEnumOptions.ICSS && Object.keys(importMapping).length > 0) {
            result.importMapping = importMapping;
        }

        endTime = performance.now();
        result.stats.module = `${(endTime - parseModuleTime).toFixed(2)}ms`;
        result.stats.total = `${(endTime - startTime).toFixed(2)}ms`;
    }

    return result;
}

/**
 * the closing tokens of the blocks of a statement that are open at the end of the input, the outermost first: `(`, `[`,
 * `{` and the functions. a closing token closes the innermost block when it matches it, otherwise it is a token of the
 * block
 * @param arena
 * @param tokens the tokens of the statement, without the EOF token
 */
function openBlocks(arena: AstArena, tokens: Token[]): EnumToken[] {
    const dataTypes: Uint8Array = arena.dataTypes;
    const open: EnumToken[] = [];

    for (let i = 0; i < tokens.length; i++) {
        const type: EnumToken = dataTypes[tokens[i]];

        if (type === EnumToken.StartParensTokenType || isFunctionDefType(type)) {
            open.push(EnumToken.EndParensTokenType);
        } else if (type === EnumToken.AttrStartTokenType) {
            open.push(EnumToken.AttrEndTokenType);
        } else if (type === EnumToken.BlockStartTokenType) {
            open.push(EnumToken.BlockEndTokenType);
        } else if (open.length > 0 && type === open[open.length - 1]) {
            open.pop();
        }
    }

    return open;
}

/**
 * the error of the input that ends before a block is closed, in strict mode, see {@link ParserOptions.strict}
 * @param arena
 * @param node the last token or the node that is open
 * @param options
 */
function unexpectedEnd(arena: AstArena, node: AstNode, options: ParserOptions): ErrorDescription {
    return {
        action: "drop",
        message: "unexpected end of input",
        node,
        // inlined: options.source!.getSourceLocation(arena.getSpanStart(node))
        location: [options.source!.file, ...options.source!.lineStarts.getOffsets(arena.getSpanStart(node))],
    };
}

/**
 * parse the tokens of a statement and append the node to its parent. null when the statement is dropped
 */
function parseNode(
    arena: AstArena,
    tokens: Token[],
    context: AstNode,
    options: ParserOptions,
    errors: ErrorDescription[],
    stats: ParseResultStats,
    invalidNodes: AstNode[],
): AstNode | null {
    let i: number = 0;
    const contextType: EnumToken = arena.dataTypes[context];
    const dataTypes: Uint8Array = arena.dataTypes;
    // an error of the statement is already reported (a bad token): an invalid statement is not reported again
    const reported: boolean = errors.length > 0 && tokens.includes(errors[errors.length - 1].node as Token);

    const lastToken: Token | undefined = tokens[tokens.length - 1];
    // the statement ends at the end of the input: its last token is not a delimiter
    const eof: boolean = lastToken != null && dataTypes[lastToken] === EnumToken.EOFTokenType;

    if (eof) {
        tokens.pop();

        // the end of the input closes the blocks that are open: `(`, `[` and `{`, the functions
        let k: number = tokens.length;

        while (
            k-- > 0 &&
            (dataTypes[tokens[k]] === EnumToken.WhitespaceTokenType ||
                dataTypes[tokens[k]] === EnumToken.CommentTokenType)
        );

        if (k >= 0) {
            const closing: EnumToken[] = openBlocks(arena, tokens);

            // a `;` ends the input in a parenthesis, a bracket or a function that is open: the statement is malformed,
            // `a{b:(c;`, `@import "a" layer(x;`. a `;` in a block of a custom property value is a token of the value
            if (
                closing.length > 0 &&
                dataTypes[tokens[k]] === EnumToken.SemiColonTokenType &&
                closing[closing.length - 1] !== EnumToken.BlockEndTokenType
            ) {
                errors.push({
                    action: "drop",
                    message: "unbalanced token",
                    node: tokens[k],
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(tokens[k]))
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(tokens[k])),
                    ],
                });

                keepStatement(arena, context, tokens, tokens[k], EnumAstNodeStatus.Invalid, errors.at(-1)!, stats, invalidNodes);
                return null;
            }

            if (closing.length > 0) {
                // strict: the input is not patched, the statement is dropped
                if (options.strict === true) {
                    errors.push(unexpectedEnd(arena, tokens[k], options));
                    keepStatement(arena, context, tokens, tokens[k], EnumAstNodeStatus.Malformed, errors.at(-1)!, stats, invalidNodes);
                    return null;
                }

                while (closing.length > 0) {
                    const token: Token = arena.createToken(closing.pop() as EnumToken);

                    arena.copyLocation(token, tokens[k]);
                    tokens.push(token);
                }
            }
        }
    }

    for (; i < tokens.length; i++) {
        if (arena.dataTypes[tokens[i]] === EnumToken.CDOCOMMTokenType && contextType !== EnumToken.StyleSheetNodeType) {
            errors.push({
                action: "drop",
                message: "CDOCOMM not allowed here",
                node: tokens[i],
                // inlined: options.source!.getSourceLocation(arena.getSpanStart(tokens[i]))
                location: [
                    options.source!.file,
                    ...options.source!.lineStarts.getOffsets(arena.getSpanStart(tokens[i])),
                ],
            });

            // the misplaced CDO / CDC comment is malformed: it is removed with the invalid nodes, unless a visitor or an
            // `invalid` event handler keeps it
            arena.dataTypes[tokens[i]] = EnumToken.BadCdoTokenType;
            arena.flags[tokens[i]] |= EnumAstNodeStatus.Malformed;
            invalidNodes.push(tokens[i]);
            continue;
        }

        if (
            arena.dataTypes[tokens[i]] === EnumToken.CommentTokenType ||
            arena.dataTypes[tokens[i]] === EnumToken.CDOCOMMTokenType ||
            arena.dataTypes[tokens[i]] === EnumToken.WhitespaceTokenType
        ) {
            continue;
        }

        break;
    }

    if (i > 0) {
        // the leading comments are appended to the context, then removed with the whitespace (no array is created)
        for (let k = 0; k < i; k++) {
            if (arena.dataTypes[tokens[k]] !== EnumToken.WhitespaceTokenType) {
                // inlined: arena.appendChildren(context, createCommentNode(arena, tokens[k]))
                appendNode(arena, context, createCommentNode(arena, tokens[k]));
            }
        }

        // a loop: Array.prototype.copyWithin() is a slow generic builtin for the arrays
        const length: number = tokens.length - i;

        for (let k = 0; k < length; k++) {
            tokens[k] = tokens[k + i];
        }

        tokens.length = length;
        i = 0;
    }

    // not reachable: the leading comments are removed above, the first token is not a comment
    // for (; i < tokens.length; i++) {
    //     if (
    //         arena.dataTypes[tokens[i]] === EnumToken.CommentTokenType ||
    //         arena.dataTypes[tokens[i]] === EnumToken.CDOCOMMTokenType
    //     ) {
    //         if (
    //             arena.dataTypes[tokens[i]] === EnumToken.CDOCOMMTokenType &&
    //             contextType !== EnumToken.StyleSheetNodeType
    //         ) {
    //             errors.push({
    //                 action: "drop",
    //                 message: `CDOCOMM not allowed here ${JSON.stringify(tokens[i], null, 1)}`,
    //                 node: tokens[i],
    //                 // inlined: options.source!.getSourceLocation(arena.getSpanStart(tokens[i]))
    //                 location: [
    //                     options.source!.file,
    //                     ...options.source!.lineStarts.getOffsets(arena.getSpanStart(tokens[i])),
    //                 ],
    //             });
    //
    //             // the misplaced CDO / CDC comment is rendered as an empty string
    //             arena.dataTypes[tokens[i]] = EnumToken.BadCdoTokenType;
    //             continue;
    //         }
    //
    //         // inlined: arena.appendChildren(context, createCommentNode(arena, tokens[i]))
    //         arena.appendChildList(context, [createCommentNode(arena, tokens[i])]);
    //         stats.nodesCount++;
    //     } else if (arena.dataTypes[tokens[i]] !== EnumToken.WhitespaceTokenType) {
    //         break;
    //     }
    // }

    if (tokens.length === 0) {
        return null;
    }

    let delim: Token = tokens[tokens.length - 1] as Token;

    // at the end of the input, the last token is the value: `--a: {b}`
    if (
        !eof &&
        (arena.dataTypes[delim] === EnumToken.SemiColonTokenType ||
            arena.dataTypes[delim] === EnumToken.BlockStartTokenType ||
            arena.dataTypes[delim] === EnumToken.BlockEndTokenType)
    ) {
        tokens.pop();
    }

    if (tokens.length === 0) {
        return null;
    }

    // the end of the statement, before its tokens are parsed: the location of a function ends with its name, the
    // location of a declaration whose value ends with a function is extended to the end of the statement
    const statementEnd: Token = tokens[tokens.length - 1];
    const statementErrors: number = errors.length;

    // the skip modes: the selector, the prelude or the value is not parsed
    if (options.skip) {
        const node: AstNode = parseRawNode(
            arena,
            tokens,
            contextType,
            arena.dataTypes[delim] === EnumToken.BlockStartTokenType,
            options.skip,
            delimiterCode(arena, delim, eof),
            eof ? arena.getSpanEnd(tokens[tokens.length - 1]) : arena.getSpanStart(delim),
        );

        // a declaration without a value: the statement is dropped
        if (node === -1) {
            return null;
        }

        if (node !== 0) {
            stats.nodesCount++;
            // inlined: arena.appendChildren(context, node)
            appendNode(arena, context, node);

            if (arena.dataTypes[node] === EnumToken.DeclarationNodeType) {
                // the identical declarations are dropped, see dropIdenticalDeclaration()
                if (contextType === EnumToken.RuleNodeType) {
                    dropIdenticalDeclaration(arena, context, node);
                }

                return null;
            }

            return node;
        }
    }

    if (arena.dataTypes[tokens[0]] === EnumToken.AtRuleTokenType) {
        // the tokens are consumed by parseAtRule(): the statement is kept from its first token
        const statementStart: Token = tokens[0];
        let nestedRule: boolean = false;

        let parent: AstNode = context;
        let node: AstNode | null;

        while (parent !== 0) {
            if (arena.dataTypes[parent] === EnumToken.RuleNodeType) {
                nestedRule = true;
                break;
            }

            parent = arena.parents[parent];
        }

        node = parseAtRule(
            arena,
            tokens,
            context,
            { ...options, nestedRule },
            errors,
            arena.dataTypes[delim] === EnumToken.BlockStartTokenType,
        );

        if (node == null) {
            // a statement that is not parsed: `@import "a" layer(x;`. a removed at-rule is not kept: `@charset`
            if (errors.length > statementErrors && errors[errors.length - 1].action === "drop") {
                keepStatement(
                    arena,
                    context,
                    [statementStart],
                    statementEnd,
                    EnumAstNodeStatus.Invalid,
                    errors[errors.length - 1],
                    stats,
                    invalidNodes,
                );
            }

            return null;
        }

        checkUnknownUnit(arena, node, options, errors);

        // a statement: `@import url(a.css) layer(x);`. the location of an at-rule with a block ends with its block
        if (arena.dataTypes[delim] !== EnumToken.BlockStartTokenType) {
            extendLocation(arena, node, statementEnd);
        }

        trackInvalidNode(arena, node, stats, invalidNodes);

        stats.nodesCount++;
        appendNode(arena, context, node);

        return node;
    } else {
        stats.nodesCount++;

        // rule
        if (arena.dataTypes[delim] === EnumToken.BlockStartTokenType) {
            const first: Token = tokens[0];
            const last: Token = tokens[tokens.length - 1];
            const node: AstNode = parseSelector(arena, tokens, context, options, errors);

            // the skip modes: the selector is rendered as it is written, the whitespace is trimmed. the names of the
            // pseudo-classes and the pseudo-elements are canonical, the languages of `:lang()` are normalized
            if (parseMode(options) & ParseMode.WHITE_SPACE) {
                const raw: number = rawString(
                    arena,
                    arena.getSourceId(first),
                    arena.getSpanStart(first),
                    arena.getSpanEnd(last),
                    RAW_SELECTOR,
                );

                arena.name[node] =
                    arena.dataTypes[node] === EnumToken.KeyframesRuleNodeType
                        ? // the keyframe selectors are keywords and percentages: `FROM` is `from`
                          arena.lowerStringId(arena.internString(arena.resolveString(raw)))
                        : withNormalizedLanguages(arena, arena.tokens(node), raw);
            }

            appendNode(arena, context, node);

            trackInvalidNode(arena, node, stats, invalidNodes);

            return node;
        } else {
            const node: AstNode = parseDeclaration(arena, tokens, context, options, errors, 0, tokens.length) as AstNode;

            if (node != null) {
                extendLocation(arena, node, statementEnd);
            }

            if (
                contextType === EnumToken.StyleSheetNodeType &&
                arena.dataTypes[node] === EnumToken.DeclarationNodeType
            ) {
                // every validation state is replaced: an unknown declaration (`a:hover({}`) is not kept by `lenient`
                arena.flags[node] = (arena.flags[node] & ~validationStates) | EnumAstNodeStatus.Invalid;

                const error: ErrorDescription = {
                    message: "<declaration> not allowed in <stylesheet>",
                    action: "drop",
                    node,
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(node))
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(node)),
                    ],
                };

                errors.push(error);
                arena.setErrors(node, [error]);
                // kept until the invalid nodes are dropped: a visitor or an `invalid` event handler may keep it
                arena.appendChildList(context, [node]);
            } else if (arena.dataTypes[node] === EnumToken.DeclarationNodeType) {
                appendNode(arena, context, node);

                if (contextType === EnumToken.RuleNodeType) {
                    // the white space modes, the css is parsed (see ParseMode.WHITE_SPACE): the identical declarations
                    // only
                    if (parseMode(options) & ParseMode.WHITE_SPACE) {
                        dropIdenticalDeclaration(arena, context, node);
                    } else {
                        dropFastDuplicate(arena, context, node, options);
                    }
                }
            } else if (node != null) {
                // a statement that is not a declaration: `color red`, `: red`. kept as a raw node until the invalid
                // nodes are dropped, rendered as its original text
                if (!(arena.flags[node] & validationStates)) {
                    arena.flags[node] |= EnumAstNodeStatus.Invalid;
                }

                // garbage (`foo`, `"abc"`, `)`) is reported
                if (!reported && arena.flags[node] & droppedStates && !arena.getErrors(node)?.length) {
                    const error: ErrorDescription = {
                        action: "drop",
                        message: "invalid statement",
                        node,
                        // inlined: options.source!.getSourceLocation(arena.getSpanStart(node))
                        location: [
                            options.source!.file,
                            ...options.source!.lineStarts.getOffsets(arena.getSpanStart(node)),
                        ],
                    };

                    errors.push(error);
                    arena.setErrors(node, [error]);
                }

                arena.appendChildList(context, [node]);
            }

            trackInvalidNode(arena, node, stats, invalidNodes);
        }
    }

    return null;
}

/**
 * true if the name of a declaration is listed by `preserveDeclarations` or `removeDuplicateDeclarations`
 * @param arena
 * @param declaration
 * @param list
 */
function listIncludesDeclaration(arena: AstArena, declaration: AstNode, list: string | string[] | undefined): boolean {
    if (list == null || list.length === 0) {
        return false;
    }

    const name: string = arena.resolveString(arena.name[declaration]);

    return typeof list === "string" ? list === name : list.includes(name);
}

/**
 * true if a declaration is not a plain property for {@link dropFastDuplicate}, computed once per name
 * @param name
 */
function isSpecialDeclaration(name: string): boolean {
    return (
        name.charCodeAt(0) === 0x2d ||
        equalsIgnoreCase("all", name) ||
        equalsIgnoreCase("composes", name) ||
        renamedStandardNames.has(lowercase(name))
    );
}

/**
 * the declarations of a rule are tracked while it is parsed:
 *
 * the `-ms-` aliases of a standard property are dropped when the rule contains the standard property (see
 * {@link renamedPrefixedProperties}): `-ms-flex-pack: -ms-foo; justify-content: center` is `justify-content: center`
 *
 * the fast mode does not minify the ast: the duplicate declarations are dropped, the declaration that follows wins,
 * following the rules of {@link PropertyList.addDeclaration} without the shorthands:
 * - the invalid, unknown and preserved declarations, the custom properties, `composes` and the declarations of the
 *   properties preserved by `preserveDeclarations` or `removeDuplicateDeclarations` are kept
 * - a declaration is dropped when it follows an `!important` declaration of the same property and it is not
 *   `!important`: `color: red !important; color: blue` is `color: red!important`
 * - `all` resets every property: the declarations that precede it are kept
 *
 * the names are tracked for the rule being parsed: the declarations that follow a nested rule are not compared with
 * the declarations that precede it
 * @param arena
 * @param rule
 * @param declaration
 * @param options
 */
function dropFastDuplicate(arena: AstArena, rule: AstNode, declaration: AstNode, options: ParserOptions): void {
    if (arena.dataTypes[declaration] !== EnumToken.DeclarationNodeType) {
        return;
    }

    // the first child of the rule, or a nested rule precedes the declaration: the names are tracked again
    resetDeclarations(arena, rule, declaration);

    // the name of most of the declarations is not read
    const special: boolean = arena.stringFlag(
        arena.name[declaration],
        StringFlag.SpecialDeclaration,
        isSpecialDeclaration,
    );

    if (!special && parseMode(options) !== ParseMode.FAST) {
        return;
    }

    const key: number = arena.lowerStringId(arena.name[declaration]);
    const lower: string = special ? arena.resolveString(key) : "";

    // the custom properties are kept, like the minified ast does
    if (lower.charCodeAt(0) === 0x2d && lower.charCodeAt(1) === 0x2d) {
        return;
    }

    if (lower === "all") {
        clearDeclarations();
        return;
    }

    // a name is tracked below
    startDeclarations(arena, rule);

    // a `-ms-` alias that is not renamed
    const alias: [string, Map<string, string>] | undefined = special ? renamedPrefixedProperties.get(lower) : undefined;

    if (alias !== undefined) {
        const standard: number = arena.internString(alias[0]);

        if (msStandards.has(standard)) {
            arena.detach(declaration);
        } else {
            let aliases: AstNode[] | undefined = msAliases.get(standard);

            if (aliases === undefined) {
                aliases = [];
                msAliases.set(standard, aliases);
            }

            aliases.push(declaration);
        }

        return;
    }

    if (special && renamedStandardNames.has(lower)) {
        msStandards.add(key);

        const aliases: AstNode[] | undefined = msAliases.get(key);

        if (aliases !== undefined) {
            for (const node of aliases) {
                if (arena.parents[node] === rule) {
                    arena.detach(node);
                }
            }

            msAliases.delete(key);
        }
    }

    if (parseMode(options) !== ParseMode.FAST) {
        return;
    }

    const option: boolean | string | string[] | undefined = options.removeDuplicateDeclarations;

    if (
        option == null || typeof option === "string" || Array.isArray(option)
            ? ((options.features ?? Features.DEFAULT) & Features.REMOVE_DUPLICATE_DECLARATIONS) === 0
            : !option
    ) {
        return;
    }

    if (
        arena.flags[declaration] &
            (EnumAstNodeStatus.Invalid |
                EnumAstNodeStatus.Unknown |
                EnumAstNodeStatus.ValidationFailed |
                EnumAstNodeStatus.Preserve) ||
        lower === "composes" ||
        listIncludesDeclaration(arena, declaration, options.preserveDeclarations) ||
        (typeof option !== "boolean" && listIncludesDeclaration(arena, declaration, option))
    ) {
        return;
    }

    const previous: AstNode = trackedDeclaration(key);

    // the last valid declaration wins: the declarations are validated on demand (see validateOnDemand()), when a
    // duplicate follows. a valid declaration drops the declarations of its name that precede it, an invalid one is
    // kept: `color: red; color: foo` is kept, `color: red; color: foo; color: blue` is `color: blue`
    if (previous !== 0 && arena.parents[previous] === rule) {
        // a valid !important declaration wins over the declarations that follow it
        if (
            arena.flags[previous] & EnumAstNodeStatus.ImportantDeclaration &&
            !(arena.flags[declaration] & EnumAstNodeStatus.ImportantDeclaration) &&
            validateOnDemand(arena, previous, lower, options)
        ) {
            arena.detach(declaration);
            return;
        }

        // a value with a substitution (`var()`, `env()`, ...) is valid when it is parsed: the previous declaration does
        // not apply, whatever the value of the variable
        if (!isComputedLater(arena, declaration) && !validateOnDemand(arena, declaration, lower, options)) {
            let kept: AstNode[] | undefined = keptDeclarations.get(key);

            if (kept === undefined) {
                kept = [];
                keptDeclarations.set(key, kept);
            }

            kept.push(declaration);
            return;
        }

        arena.detach(previous);

        const kept: AstNode[] | undefined = keptDeclarations.get(key);

        if (kept !== undefined) {
            for (const node of kept) {
                if (arena.parents[node] === rule) {
                    arena.detach(node);
                }
            }

            keptDeclarations.delete(key);
        }
    }

    trackDeclaration(key, declaration);
}

/**
 * an at-rule whose prelude contains a dimension with an unknown unit (see {@link isKnownUnit}) is unknown, like a rule
 * whose selector contains an unknown pseudo: `@media (min-width: 10foo)`. it is preserved in lenient mode, rejected
 * otherwise. the prelude is unknown when it is valid, or when its errors are the errors of the dimensions with an
 * unknown unit: the validation of the prelude does not match the unknown unit. `@supports` tests the support of a
 * feature: its conditions are not checked. the dimensions of `@scope` are an+b expressions: `:nth-child(2n)`
 * @param arena
 * @param node
 * @param options
 * @param errors
 */
function checkUnknownUnit(arena: AstArena, node: AstNode, options: ParserOptions, errors: ErrorDescription[]): void {
    if (
        arena.dataTypes[node] !== EnumToken.AtRuleNodeType ||
        arena.flags[node] & (EnumAstNodeStatus.Unknown | EnumAstNodeStatus.Disallowed | EnumAstNodeStatus.Malformed) ||
        arena.stringEquals(arena.lowerStringId(arena.name[node]), "supports") ||
        arena.stringEquals(arena.lowerStringId(arena.name[node]), "scope")
    ) {
        return;
    }

    // the errors of some at-rules contain undefined entries
    const nodeErrors: ErrorDescription[] = (arena.getErrors(node) ?? []).filter(
        (error: ErrorDescription | undefined): boolean => error != null,
    );
    let unknownUnit: Token = findUnknownUnit(arena, arena.tokens(node));

    // the tokens of a prelude that is not valid may not be kept: the unknown unit is the node of an error
    for (let i = 0; unknownUnit === 0 && i < nodeErrors.length; i++) {
        if (nodeErrors[i].node != null) {
            unknownUnit = findUnknownUnit(arena, [nodeErrors[i].node as Token]);
        }
    }

    if (unknownUnit === 0) {
        return;
    }

    // the prelude is not valid for another reason
    if (
        arena.flags[node] & (EnumAstNodeStatus.Invalid | EnumAstNodeStatus.ValidationFailed) &&
        nodeErrors.some(
            (error: ErrorDescription): boolean =>
                error.node == null || findUnknownUnit(arena, [error.node as Token]) === 0,
        )
    ) {
        return;
    }

    // the errors of the unknown units are not reported: the at-rule is unknown. the errors of the node are copies of
    // the reported errors (see AstArena.getErrors()): they are compared by value
    for (const error of nodeErrors) {
        const index: number = errors.findIndex((reported: ErrorDescription): boolean => sameError(reported, error));

        if (index !== -1) {
            errors.splice(index, 1);
        }
    }

    const error: ErrorDescription = {
        action: options.lenient === false ? "drop" : "ignore",
        message: "unknown unit",
        node: unknownUnit,
        // inlined: options.source!.getSourceLocation(arena.getSpanStart(unknownUnit))
        location: [options.source!.file, ...options.source!.lineStarts.getOffsets(arena.getSpanStart(unknownUnit))],
    };

    if (options.lenient === false) {
        errors.push(error);
    }

    arena.flags[node] =
        (arena.flags[node] &
            ~(
                EnumAstNodeStatus.Validated |
                EnumAstNodeStatus.Invalid |
                EnumAstNodeStatus.ValidationFailed |
                EnumAstNodeStatus.Unvalidated
            )) |
        EnumAstNodeStatus.Unknown;
    arena.setErrors(node, [error]);
}

/**
 * two error descriptions have the same action, message, node, syntax and location
 * @param a
 * @param b
 */
function sameError(a: ErrorDescription, b: ErrorDescription): boolean {
    return (
        a.action === b.action &&
        a.message === b.message &&
        (a.node ?? null) === (b.node ?? null) &&
        (a.syntax ?? null) === (b.syntax ?? null) &&
        (a.location == null
            ? b.location == null
            : b.location != null &&
              a.location[0] === b.location[0] &&
              a.location[1] === b.location[1] &&
              a.location[2] === b.location[2])
    );
}

/**
 * the inputs of the invalid nodes of a parse: the invalid nodes from `starts[i]` are the nodes of the input whose stats
 * are `stats[i]`. `root` is the stats of the parse, it counts the nodes of every input
 */
interface InvalidNodeInputs {
    root: ParseResultStats;
    starts: number[];
    stats: ParseResultStats[];
}

/**
 * the stats of a parse
 * @param src the file of the css
 */
function createStats(src: string): ParseResultStats {
    return {
        src,
        bytesIn: 0,
        nodesCount: 0,
        tokensCount: 0,
        importedBytesIn: 0,
        dropped: 0,
        invalid: 0,
        unparsed: 0,
        malformed: 0,
        validationFailed: 0,
        droppedNodes: [],
        validationFailedNodes: [],
        tokenize: `0ms`,
        parse: `0ms`,
        minify: `0ms`,
        total: `0ms`,
        imports: [],
    };
}

/**
 * add the counters of the dropped nodes and of the nodes that failed the validation of an imported file or of an input
 * to the stats of the parse
 * @param stats
 * @param from
 */
function addNodeCounters(stats: ParseResultStats, from: ParseResultStats): void {
    stats.dropped += from.dropped;
    stats.invalid += from.invalid;
    stats.unparsed += from.unparsed;
    stats.malformed += from.malformed;
    stats.validationFailed += from.validationFailed;

    for (const node of from.droppedNodes) {
        stats.droppedNodes.push(node);
    }

    for (const node of from.validationFailedNodes) {
        stats.validationFailedNodes.push(node);
    }
}

/**
 * the file and the location of a node for the stats: the location in the source file of the node
 * @param arena
 * @param node
 * @param reason
 */
function nodeLocation(arena: AstArena, node: AstNode, reason: StatsNodeLocation["reason"]): StatsNodeLocation {
    const source: SourceFile | undefined =
        arena.flags[node] & EnumAstNodeStatus.HasLocation ? arena.sourceFiles.get(arena.getSource(node)) : undefined;
    const [line, column]: [number, number] =
        source == null ? [0, 0] : (source.lineStarts.getOffsets(arena.getSpanStart(node)) as [number, number]);

    return { src: source?.file ?? "", line, column, reason };
}

/**
 * the reason a node is dropped: the first of its states
 * @param flags the flags of the node
 */
function dropReason(flags: number): StatsNodeLocation["reason"] {
    return flags & EnumAstNodeStatus.Malformed
        ? "malformed"
        : flags & EnumAstNodeStatus.Unparsed
          ? "unparsed"
          : flags & EnumAstNodeStatus.Invalid
            ? "invalid"
            : flags & EnumAstNodeStatus.Disallowed
              ? "disallowed"
              : "unknown";
}

/**
 * keep a statement that is not parsed as a raw node (`EnumToken.RawNodeTokenType`) of its context: an at-rule whose
 * parenthesis is not closed, a block without a prelude... the raw node is an invalid node: it is dropped at the end of
 * the parse, unless a visitor or an `invalid` event handler keeps it. it is rendered as its original text
 * @param arena
 * @param context
 * @param tokens the tokens of the statement: the first token that is not a whitespace starts the statement
 * @param last the last token of the statement
 * @param state the state of the raw node
 * @param error the error of the statement
 * @param stats
 * @param invalidNodes
 */
function keepStatement(
    arena: AstArena,
    context: AstNode,
    tokens: Token[],
    last: Token,
    state: EnumAstNodeStatus,
    error: ErrorDescription | null,
    stats: ParseResultStats,
    invalidNodes: AstNode[],
): AstNode {
    let first: Token = last;

    for (let i = 0; i < tokens.length; i++) {
        if (arena.dataTypes[tokens[i]] !== EnumToken.WhitespaceTokenType) {
            first = tokens[i];
            break;
        }
    }

    const node: AstNode = arena.createDeclaration(EnumToken.RawNodeTokenType, "", [], state, error == null ? null : [error]);

    arena.spanLocation(node, first, last);
    arena.appendChildList(context, [node]);
    stats.nodesCount++;
    invalidNodes.push(node);

    return node;
}

/**
 * the code unit of the delimiter of a statement: `;`, `{` or `}`, -1 at the end of the input
 * @param arena
 * @param delim the last token of the statement
 * @param eof the statement ends at the end of the input
 */
function delimiterCode(arena: AstArena, delim: Token, eof: boolean): number {
    if (eof) {
        return -1;
    }

    switch (arena.dataTypes[delim]) {
        case EnumToken.SemiColonTokenType:
            return 0x3b;
        case EnumToken.BlockStartTokenType:
            return 0x7b;
        case EnumToken.BlockEndTokenType:
            return 0x7d;
        default:
            return -1;
    }
}

/**
 * extend the location of a node to the end of a token of the same source
 * @param arena
 * @param node
 * @param token
 */
function extendLocation(arena: AstArena, node: AstNode, token: Token): void {
    if (
        arena.flags[node] & EnumAstNodeStatus.HasLocation &&
        arena.flags[token] & EnumAstNodeStatus.HasLocation &&
        arena.getSourceId(node) === arena.getSourceId(token) &&
        arena.getSpanEnd(token) > arena.getSpanEnd(node)
    ) {
        arena.setSpanEnd(node, arena.getSpanEnd(token));
    }
}

/**
 * a node that is parsed: the nodes that are not valid, not parsed, malformed, not allowed or unknown are dropped at the
 * end of the parse (see {@link dropInvalidNodes}). the nodes that do not match their syntax and are kept are counted
 * @param arena
 * @param node
 * @param stats the stats of the input
 * @param invalidNodes
 */
function trackInvalidNode(arena: AstArena, node: AstNode, stats: ParseResultStats, invalidNodes: AstNode[]): void {
    const flags: number = arena.flags[node];

    if (
        flags &
        (EnumAstNodeStatus.Invalid |
            EnumAstNodeStatus.Disallowed |
            EnumAstNodeStatus.Unknown |
            EnumAstNodeStatus.Unparsed |
            EnumAstNodeStatus.Malformed)
    ) {
        invalidNodes.push(node);
    } else if (flags & EnumAstNodeStatus.ValidationFailed) {
        stats.validationFailed++;
        stats.validationFailedNodes.push(nodeLocation(arena, node, "validationFailed"));
    }
}

/**
 * the validation states of a node: the bits that an `invalid` event handler replaces, see {@link dropInvalidNodes}
 */
const validationStates: number =
    EnumAstNodeStatus.Validated |
    EnumAstNodeStatus.Invalid |
    EnumAstNodeStatus.Unvalidated |
    EnumAstNodeStatus.ValidationFailed |
    EnumAstNodeStatus.Unknown |
    EnumAstNodeStatus.Unparsed |
    EnumAstNodeStatus.Disallowed |
    EnumAstNodeStatus.Malformed;

/**
 * the states of the nodes that are dropped at the end of the parse, see {@link dropInvalidNodes}
 */
const droppedStates: number =
    EnumAstNodeStatus.Invalid |
    EnumAstNodeStatus.Unknown |
    EnumAstNodeStatus.Unparsed |
    EnumAstNodeStatus.Malformed |
    EnumAstNodeStatus.Disallowed;

/**
 * detach the invalid nodes: the nodes that are not valid, not parsed, malformed or not allowed. the unknown nodes are
 * kept in lenient mode. the dropped nodes are counted in the stats of their input and of the parse. the list is
 * emptied: the nodes are dropped once
 * @param arena
 * @param invalidNodes
 * @param options
 * @param inputs the inputs of the invalid nodes
 */
function dropInvalidNodes(
    arena: AstArena,
    invalidNodes: AstNode[],
    options: ParserOptions,
    inputs: InvalidNodeInputs,
): void {
    let input: number = 0;
    const invalid: ParserEvents["invalid"] = options.events?.invalid;

    for (let i: number = 0; i < invalidNodes.length; i++) {
        const node: AstNode = invalidNodes[i];
        let flags: number = arena.flags[node];

        if (options.lenient && flags & EnumAstNodeStatus.Unknown) {
            continue;
        }

        while (input + 1 < inputs.starts.length && inputs.starts[input + 1] <= i) {
            input++;
        }

        const stats: ParseResultStats = inputs.stats[input] ?? inputs.root;

        // the node is about to be dropped: the handler may replace its validation state (the other flags of the node,
        // `!important` included, are kept). a node whose new state is not a dropped state is kept
        if (invalid != null && flags & droppedStates) {
            const result: number | null | undefined | void = invalid(arena, node);

            if (result != null && (validationStates & result) !== 0) {
                flags = arena.flags[node] = (arena.flags[node] & ~validationStates) | (result & validationStates);

                if (!(flags & droppedStates) && flags & EnumAstNodeStatus.ValidationFailed) {
                    const location: StatsNodeLocation = nodeLocation(arena, node, "validationFailed");

                    stats.validationFailed++;
                    stats.validationFailedNodes.push(location);

                    if (stats !== inputs.root) {
                        inputs.root.validationFailed++;
                        inputs.root.validationFailedNodes.push(location);
                    }
                }
            }
        }

        if (flags & droppedStates) {
            // a bad token is removed from its value: the stats count the nodes
            if (isBadToken(arena.dataTypes[node])) {
                // the tokens that follow a bad url in its url() are the remnants of the bad url: `url(a b)`
                if (arena.dataTypes[node] === EnumToken.BadUrlTokenType) {
                    while (arena.nextSibling[node] !== 0) {
                        arena.detach(arena.nextSibling[node]);
                    }
                }

                arena.detach(node);
                continue;
            }

            const location: StatsNodeLocation = nodeLocation(arena, node, dropReason(flags));

            arena.detach(node);
            countDroppedNode(stats, flags, location);

            if (stats !== inputs.root) {
                countDroppedNode(inputs.root, flags, location);
            }
        }
    }

    invalidNodes.length = 0;
    inputs.starts.length = 0;
    inputs.stats.length = 0;
}

/**
 * count a dropped node: a node is counted once for each of its states
 * @param stats
 * @param flags the flags of the node
 * @param location the file and the location of the node
 */
function countDroppedNode(stats: ParseResultStats, flags: number, location: StatsNodeLocation): void {
    stats.dropped++;
    stats.droppedNodes.push(location);

    if (flags & EnumAstNodeStatus.Invalid) {
        stats.invalid++;
    }

    if (flags & EnumAstNodeStatus.Unparsed) {
        stats.unparsed++;
    }

    if (flags & EnumAstNodeStatus.Malformed) {
        stats.malformed++;
    }
}

/**
 * true if the node is an at-rule whose block is kept when it is empty: `@apply --mixin {}`, `@mixin --name {}`,
 * `@function --name() {}`
 * @param arena
 * @param node
 */
export function isDefinitionBlock(arena: AstArena, node: AstNode): boolean {
    return (
        arena.dataTypes[node] === EnumToken.AtRuleNodeType &&
        (arena.stringEquals(arena.name[node], "apply") ||
            arena.stringEquals(arena.name[node], "mixin") ||
            arena.stringEquals(arena.name[node], "function"))
    );
}

/**
 * true if a mixin can be defined in the node: the stylesheet, or a conditional group rule (`@media`, `@supports`,
 * `@container`, `@when`, `@else`) or a cascade layer (`@layer`) that is not nested in a style rule
 * @param arena
 * @param node
 */
function isMixinScope(arena: AstArena, node: AstNode): boolean {
    while (node !== 0 && arena.dataTypes[node] !== EnumToken.StyleSheetNodeType) {
        if (
            arena.dataTypes[node] !== EnumToken.AtRuleNodeType ||
            !conditionalAtRules.has(arena.resolveString(arena.name[node]))
        ) {
            return false;
        }

        node = arena.parents[node];
    }

    return true;
}

/**
 * parse the tokens of an at-rule and append the node to its parent. null when the at-rule is dropped
 * @param arena
 * @param stream
 * @param context
 * @param options
 * @param errors
 * @param parseAsBlock
 */

export function parseAtRule(
    arena: AstArena,
    stream: Token[],
    context: AstNode,
    options: ParserOptions,
    errors: ErrorDescription[],
    parseAsBlock: boolean | null = null,
): AstNode | null {
    let success: boolean = true;
    const contextType: EnumToken = arena.dataTypes[context];
    const contextName: string | null =
        contextType === EnumToken.AtRuleNodeType ? arena.resolveString(arena.name[context]) : null;
    const atRule: Token = stream.shift() as Token;

    // a parenthesis, a bracket or a function of the prelude is not closed: `@import "a" layer(x;}`. the at-rule is
    // malformed. the end of the input closes them, see parseNode()
    const unclosed: Token = unclosedToken(arena, stream);

    if (unclosed !== 0) {
        errors.push({
            action: "drop",
            message: "unbalanced token",
            node: unclosed,
            // inlined: options.source!.getSourceLocation(arena.getSpanStart(unclosed))
            location: [options.source!.file, ...options.source!.lineStarts.getOffsets(arena.getSpanStart(unclosed))],
        });

        return null;
    }

    // at-rule name
    const nam: string = arena.resolveString(arena.name[atRule]);
    let atRuleName: string = nam;

    // prelude tokens, state, errors and last token of the at-rule node
    let atRuleTokens: Token[] | null = null;
    let atRuleState: EnumAstNodeStatus = 0 as EnumAstNodeStatus;
    let atRuleErrors: ErrorDescription[] = [];
    let atRuleEnd: Token = atRule;

    if (atRuleName.startsWith("-")) {
        atRuleName = lowercase(atRuleName.replace(/^-[a-z]+-/, ""));
    }

    // the skip modes (see ParseMode.WHITE_SPACE): the prelude is parsed, it is not validated unless `validation: true`.
    // `@charset` is checked like the raw at-rules
    if (parseMode(options) & ParseMode.WHITE_SPACE && !options.validation && atRuleName !== "charset") {
        trimArray(arena, stream);

        // the tokens are nested: the functions contain their arguments
        // the colors of the preludes are not converted: `@supports (color: #ff0000)`
        const tokens: Token[] = parseTokens(arena, stream, { parseColor: false });

        if (atRuleName === "import") {
            importUrlAsString(arena, tokens);
            canonicalImport(arena, tokens);
        } else if (atRuleName === "media" || atRuleName === "custom-media") {
            canonicalPrelude(arena, tokens, CanonicalNames.All);
        } else if (atRuleName === "container") {
            canonicalPrelude(arena, tokens, CanonicalNames.Container);
        } else if (atRuleName === "supports") {
            canonicalPrelude(arena, tokens, CanonicalNames.Features);
        }

        return createAtRuleNode(
            arena,
            atRule,
            atRuleName === "keyframes" ? EnumToken.KeyframesAtRuleNodeType : EnumToken.AtRuleNodeType,
            tokens,
            // the prelude is not validated
            EnumAstNodeStatus.Unvalidated,
            [],
            tokens.at(-1) ?? atRule,
            // the colors of the preludes are not converted: `@supports (color: #ff0000)`
            renderTokens(arena, tokens, { ...options, convertColor: false }),
            !!parseAsBlock,
        );
    }

    const syntaxRules = getAtRuleSyntax(arena, arena.name[atRule]);
    const syntax: ValidationToken[] = syntaxRules?.getPreludeRules()?.slice?.(1) as ValidationToken[];
    const blockAllowed: boolean = syntaxRules?.getBlockRules() != null;

    if (syntaxRules == null) {
        const result = matchGenericSyntax(arena, stream, options);

        // an unknown at-rule is preserved in lenient mode, it is rejected otherwise
        errors.push({
            action: result.success && options.lenient !== false ? "ignore" : "drop",
            node: atRule,
            // inlined: options.source!.getSourceLocation(arena.getSpanStart(atRule))
            location: [options.source!.file, ...options.source!.lineStarts.getOffsets(arena.getSpanStart(atRule))],
            message: "unknown at-rule",
        });

        atRuleTokens = parseTokens(arena, stream);
        atRuleState = result.success ? EnumAstNodeStatus.Unknown : EnumAstNodeStatus.Invalid;
        atRuleErrors = result.success ? [errors[errors.length - 1]] : [errors[errors.length - 1], ...result.errors];

        return createAtRuleNode(
            arena,
            atRule,
            EnumToken.AtRuleNodeType,
            atRuleTokens,
            atRuleState,
            atRuleErrors,
            atRuleEnd,
            renderTokens(arena, trimArray(arena, stream), options),
            !!parseAsBlock,
        );
    } else if (contextName === "page" && pageMarginBoxType.has(lowercase(atRuleName))) {
        if (parseAsBlock === false && syntaxRules.optionalBody === false) {
            errors.push({
                action: "drop",
                node: atRule,
                // inlined: options.source!.getSourceLocation(arena.getSpanStart(atRule))
                location: [options.source!.file, ...options.source!.lineStarts.getOffsets(arena.getSpanStart(atRule))],
                message: parseAsBlock ? "at-rule block not supported" : "at-rule block is required",
            });

            atRuleTokens = parseTokens(arena, stream);
            atRuleState = EnumAstNodeStatus.Invalid;
            atRuleErrors = [errors[errors.length - 1]];

            return createAtRuleNode(
                arena,
                atRule,
                EnumToken.AtRuleNodeType,
                atRuleTokens,
                atRuleState,
                atRuleErrors,
                atRuleEnd,
                renderTokens(arena, trimArray(arena, stream), options),
                !!parseAsBlock,
            );
        }

        // the prelude is checked below: the whitespace and the comments are allowed
        // const token =
        //     stream.find(
        //         (t) =>
        //             arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
        //             arena.dataTypes[t] === EnumToken.CommentTokenType,
        //     ) ?? null;
        // if (token != null) {
        //     errors.push({
        //         action: "drop",
        //         node: token,
        //         // inlined: options.source!.getSourceLocation(arena.getSpanStart(token))
        //         location: [options.source!.file, ...options.source!.lineStarts.getOffsets(arena.getSpanStart(token))],
        //         message: `unexpected token`,
        //     });
        //
        //     atRuleTokens = parseTokens(arena, stream);
        //     atRuleState = EnumAstNodeStatus.Invalid;
        //     atRuleErrors = [errors[errors.length - 1]];
        //
        //     return createAtRuleNode(
        //         arena,
        //         atRule,
        //         EnumToken.AtRuleNodeType,
        //         atRuleTokens,
        //         atRuleState,
        //         atRuleErrors,
        //         atRuleEnd,
        //         renderTokens(arena, trimArray(arena, stream), options),
        //         !!parseAsBlock,
        //     );
        // }
    }

    // not reachable: the callers know if the at-rule has a block
    // if (parseAsBlock === null) {
    //     parseAsBlock = blockAllowed;
    // }

    if (syntax != null && nam !== "layer" && parseAsBlock !== blockAllowed && !syntaxRules.optionalBody) {
        errors.push({
            action: "drop",
            node: atRule,
            // inlined: options.source!.getSourceLocation(arena.getSpanStart(atRule))
            location: [options.source!.file, ...options.source!.lineStarts.getOffsets(arena.getSpanStart(atRule))],
            message: parseAsBlock ? "at-rule block not supported" : "at-rule block is required",
        });

        atRuleTokens = parseTokens(arena, stream);
        atRuleState = EnumAstNodeStatus.Invalid;
        atRuleErrors = [errors[errors.length - 1]];

        return createAtRuleNode(
            arena,
            atRule,
            EnumToken.AtRuleNodeType,
            atRuleTokens,
            atRuleState,
            atRuleErrors,
            atRuleEnd,
            renderTokens(arena, trimArray(arena, stream), options),
            !!parseAsBlock,
        );
    }

    switch (atRuleName) {
        case "charset": {
            let success: boolean = true;

            // exactly one space is expected. the whitespace text is not stored: check the source
            if (
                stream.length === 0 ||
                arena.dataTypes[stream[0]] !== EnumToken.WhitespaceTokenType ||
                arena.getSpanEnd(stream[0]) - arena.getSpanStart(stream[0]) !== 1 ||
                arena.sourceCodeAt(arena.getSourceId(stream[0]), arena.getSpanStart(stream[0])) !== 0x20
            ) {
                success = false;
                errors.push({
                    action: "drop",
                    node: stream[0] ?? atRule,
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[0] ?? atRule))
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[0] ?? atRule)),
                    ],
                    message: "expecting <space>",
                });
            } else if (arena.dataTypes[stream[1]] !== EnumToken.StringTokenType) {
                success = false;
                errors.push({
                    action: "drop",
                    node: stream[1] ?? atRule,
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[1] ?? atRule))
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[1] ?? atRule)),
                    ],
                    message: "expecting <string>",
                });
            }

            if (success && arena.resolveString(arena.stringValue[stream[1]]).charCodeAt(0) !== 0x22) {
                success = false;
                errors.push({
                    action: "drop",
                    node: stream[1] ?? atRule,
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[1] ?? atRule))
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[1] ?? atRule)),
                    ],
                    message: "expecting double-quoted string",
                });
            }

            if (!success) {
                atRuleTokens = stream;
                atRuleState = EnumAstNodeStatus.Invalid;
                atRuleErrors = [errors[errors.length - 1]];
                atRuleEnd = stream.at(-1) ?? atRule;

                return createAtRuleNode(
                    arena,
                    atRule,
                    EnumToken.AtRuleNodeType,
                    atRuleTokens,
                    atRuleState,
                    atRuleErrors,
                    atRuleEnd,
                    renderTokens(arena, trimArray(arena, stream), options),
                    false,
                );
            }

            if (options.features! & Features.REMOVE_CHARSET) {
                return null;
            }

            atRuleTokens = stream;
            atRuleState = success ? EnumAstNodeStatus.Validated : EnumAstNodeStatus.Invalid;
            atRuleErrors = [];
            atRuleEnd = stream.at(-1) ?? atRule;

            return createAtRuleNode(
                arena,
                atRule,
                EnumToken.AtRuleNodeType,
                atRuleTokens,
                atRuleState,
                atRuleErrors,
                atRuleEnd,
                renderTokens(arena, trimArray(arena, stream), options),
                false,
            );
        }

        case "font-feature-values": {
            const result = parseAtRuleFontFeatureValues(arena, stream, atRule, options);

            if (result.errors.length > 0) {
                for (const error of result.errors) {
                    errors.push(error);
                }
            }

            atRuleTokens = stream;
            atRuleState = result.success ? EnumAstNodeStatus.Validated : EnumAstNodeStatus.Invalid;
            atRuleErrors = result.success ? [] : result.errors;
            atRuleEnd = stream.at(-1) ?? atRule;

            return createAtRuleNode(
                arena,
                atRule,
                EnumToken.AtRuleNodeType,
                atRuleTokens,
                atRuleState,
                atRuleErrors,
                atRuleEnd,
                renderTokens(arena, trimWhiteSpaceTokens(arena, stream), options),
                true,
            );
        }

        case "stylistic":
        case "historical-forms":
        case "character-variant":
        case "swash":
        case "ornaments":
        case "annotation": {
            let success: boolean = contextName === "font-feature-values";

            if (!success) {
                errors.push({
                    action: "drop",
                    node: atRule,
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(atRule))
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(atRule)),
                    ],
                    message: `unexpected at-rule ${nam}`,
                });
            }

            if (success) {
                for (const token of stream) {
                    if (
                        arena.dataTypes[token] !== EnumToken.CommentTokenType &&
                        arena.dataTypes[token] !== EnumToken.WhitespaceTokenType
                    ) {
                        success = false;
                        errors.push({
                            action: "drop",
                            node: token,
                            // inlined: options.source!.getSourceLocation(arena.getSpanStart(token))
                            location: [
                                options.source!.file,
                                ...options.source!.lineStarts.getOffsets(arena.getSpanStart(token)),
                            ],
                            message: `unexpected token`,
                        });
                    }
                }
            }

            atRuleEnd = stream.at(-1) ?? atRule;
            atRuleTokens = stream;
            atRuleState = success ? EnumAstNodeStatus.Validated : EnumAstNodeStatus.Invalid;
            atRuleErrors = [errors[errors.length - 1]];

            return createAtRuleNode(
                arena,
                atRule,
                EnumToken.AtRuleNodeType,
                atRuleTokens,
                atRuleState,
                atRuleErrors,
                atRuleEnd,
                renderTokens(arena, trimWhiteSpaceTokens(arena, stream), options),
                true,
            );
        }

        case "container": {
            const result = parseAtRuleContainerQueryList(arena, stream, atRule, options);

            if (result.success) {
                minifyConditionList(arena, atRuleName, stream, options);
            }

            if (result.errors.length > 0) {
                for (const error of result.errors) {
                    errors.push(error);
                }
            }

            atRuleEnd = stream.at(-1) ?? atRule;
            atRuleTokens = stream;
            atRuleState = result.success ? EnumAstNodeStatus.Validated : EnumAstNodeStatus.Invalid;
            atRuleErrors = result.success ? [] : result.errors;

            return createAtRuleNode(
                arena,
                atRule,
                EnumToken.AtRuleNodeType,
                atRuleTokens,
                atRuleState,
                atRuleErrors,
                atRuleEnd,
                renderTokens(arena, trimWhiteSpaceTokens(arena, stream), options),
                true,
            );
        }
        case "custom-media": {
            const tokens = trimArray(arena, stream.slice(1));
            const result = matchAllSyntaxes(arena, syntax, createValidationContext(arena, tokens), options);

            if (result.errors.length > 0) {
                for (const error of result.errors) {
                    errors.push(error);
                }
            }

            const operatorError: ErrorDescription | null = matchOperatorFunction(arena, tokens, options);

            if (operatorError != null) {
                errors.push(operatorError);
                result.success = false;
                result.errors.push(operatorError);
            }

            separateOperators(arena, tokens);

            // @ts-expect-error
            options = { ...options, convertColor: false };

            atRuleEnd = tokens.at(-1) ?? atRule;
            atRuleTokens = tokens;
            // an invalid custom media query is not inlined, see Features.INLINE_CUSTOM_MEDIA
            atRuleState = result.success ? EnumAstNodeStatus.Validated : EnumAstNodeStatus.ValidationFailed;
            atRuleErrors = result.success ? [] : result.errors;

            return createAtRuleNode(
                arena,
                atRule,
                EnumToken.AtRuleNodeType,
                atRuleTokens,
                atRuleState,
                atRuleErrors,
                atRuleEnd,
                renderTokens(arena, trimWhiteSpaceTokens(arena, tokens), options),
                false,
            );
        }
        case "keyframes": {
            const tokens = trimArray(arena, stream.slice(1));
            const filtered: Token[] = stream.filter(
                (t) =>
                    arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
                    arena.dataTypes[t] !== EnumToken.CommentTokenType,
            );

            const validName: boolean =
                filtered.length > 0 &&
                (arena.dataTypes[filtered[0]] === EnumToken.IdenTokenType ||
                    arena.dataTypes[filtered[0]] === EnumToken.StringTokenType ||
                    arena.dataTypes[filtered[0]] === EnumToken.DashedIdenTokenType);

            if (filtered.length !== 1 || !validName) {
                // the token that is not expected: the name, or the token that follows it. the at-rule when the name is
                // missing
                const node: Token = filtered.length === 0 ? atRule : validName ? filtered[1] : filtered[0];

                errors.push({
                    action: "drop",
                    node,
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(node))
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(node)),
                    ],
                    message: `expected <keyframe-name>`,
                });
                success = false;
            }

            // @ts-expect-error
            options = { ...options, convertColor: false };

            atRuleEnd = tokens.at(-1) ?? atRule;
            atRuleTokens = tokens;
            atRuleState = success ? EnumAstNodeStatus.Validated : EnumAstNodeStatus.Invalid;
            atRuleErrors = success ? [] : [errors[errors.length - 1]];

            return createAtRuleNode(
                arena,
                atRule,
                EnumToken.KeyframesAtRuleNodeType,
                atRuleTokens,
                atRuleState,
                atRuleErrors,
                atRuleEnd,
                renderTokens(arena, tokens, options),
                true,
            );
        }

        case "namespace": {
            const result: ValidationMatch = matchAllSyntaxes(
                arena,
                syntax as ValidationToken[],
                createValidationContext(arena, stream),
                options,
            );

            if (!result.success) {
                for (const error of result.errors) {
                    errors.push(error);
                }
            }

            const valid: boolean = blockAllowed === parseAsBlock && result.success;

            if (valid) {
                let start: number = 0;
                let end: number = -1;
                let hasString: boolean = false;

                for (start = 0; start < stream.length; start++) {
                    if (arena.dataTypes[stream[start]] === EnumToken.UrlFunctionTokenDefType) {
                        start++;
                        for (end = start; end < stream.length; end++) {
                            if (arena.dataTypes[stream[end]] === EnumToken.EndParensTokenType) {
                                break;
                            }

                            if (arena.dataTypes[stream[end]] === EnumToken.StringTokenType) {
                                hasString = true;
                            }
                        }
                        break;
                    }
                }

                // replace url(string) -> string
                if (hasString) {
                    stream.splice(start - 1, end - start + 2, ...stream.slice(start, end));
                }
            }

            atRuleEnd = stream.at(-1) ?? atRule;
            atRuleTokens = stream.slice();
            atRuleState = valid ? EnumAstNodeStatus.Validated : EnumAstNodeStatus.Invalid;
            atRuleErrors = valid ? [] : result.errors;

            return createAtRuleNode(
                arena,
                atRule,
                EnumToken.AtRuleNodeType,
                atRuleTokens,
                atRuleState,
                atRuleErrors,
                atRuleEnd,
                trimArray(arena, stream).reduce(
                    (acc, t, index) =>
                        acc +
                        (arena.dataTypes[t] === EnumToken.CommentTokenType ||
                        (arena.dataTypes[t] === EnumToken.WhitespaceTokenType &&
                            arena.dataTypes[stream[index + 1]] === EnumToken.CommentTokenType &&
                            (stream.length < index + 3 ||
                                arena.dataTypes[stream[index + 2]] === EnumToken.WhitespaceTokenType))
                            ? ""
                            : renderValue(arena, t, options)),
                    "",
                ),
                !!parseAsBlock,
            );
        }

        case "import": {
            const result = matchAtRuleImportSyntax(arena, atRule, stream, options);

            // an @import precedes the other rules of the stylesheet: it is invalid, it is not resolved
            if (result.success && !isImportPosition(arena, context, options.inputStart ?? 0)) {
                const error: ErrorDescription = {
                    action: "drop",
                    message:
                        "@import is only valid at the beginning of the stylesheet, after @charset and @layer statements",
                    node: atRule,
                    location: errorLocation(arena, atRule, options),
                };

                result.success = false;
                result.errors.push(error);
            }

            if (result.errors.length > 0) {
                for (const error of result.errors) {
                    errors.push(error);
                }
            } else {
                importUrlAsString(arena, stream);
            }

            atRuleEnd = stream.at(-1) ?? atRule;
            atRuleTokens = stream.slice();
            atRuleState = result.success ? EnumAstNodeStatus.Validated : EnumAstNodeStatus.Invalid;
            atRuleErrors = result.success ? [] : result.errors;

            return createAtRuleNode(
                arena,
                atRule,
                EnumToken.AtRuleNodeType,
                atRuleTokens,
                atRuleState,
                atRuleErrors,
                atRuleEnd,
                stream.reduce(
                    (acc, t, index) =>
                        acc +
                        (arena.dataTypes[t] === EnumToken.CommentTokenType ||
                        (arena.dataTypes[t] === EnumToken.WhitespaceTokenType &&
                            arena.dataTypes[stream[index + 1]] === EnumToken.CommentTokenType &&
                            (stream.length < index + 3 ||
                                arena.dataTypes[stream[index + 2]] === EnumToken.WhitespaceTokenType))
                            ? ""
                            : renderValue(arena, t, options)),
                    "",
                ),
                false,
            );
        }

        case "supports":
        case "when":
        case "else": {
            trimWhiteSpaceTokens(arena, stream);

            const result =
                atRuleName === "supports"
                    ? parseAtRuleSupportSyntax(arena, stream, atRule, options)
                    : matchAtRuleWhenElseSyntax(arena, stream, atRule, options);

            if (result.success) {
                minifyConditionList(arena, atRuleName, stream, options);
            }

            if (result.errors.length > 0) {
                for (const error of result.errors) {
                    errors.push(error);
                }
            }

            let success: boolean = result.success;

            if (nam === "else") {
                let sibling: AstNode = arena.lastChild[context];

                while (sibling !== 0) {
                    if (
                        arena.dataTypes[sibling] === EnumToken.WhitespaceTokenType ||
                        arena.dataTypes[sibling] === EnumToken.CommentTokenType ||
                        arena.dataTypes[sibling] === EnumToken.CDOCOMMTokenType
                    ) {
                        sibling = arena.previousSibling[sibling];
                        continue;
                    }

                    break;
                }

                let missingWhen: boolean = false;
                let definedAfterLastElse: boolean = false;

                if (sibling === 0 || arena.dataTypes[sibling] !== EnumToken.AtRuleNodeType) {
                    missingWhen = true;
                } else if (arena.resolveString(arena.name[sibling]) !== "when") {
                    if (arena.resolveString(arena.name[sibling]) !== "else") {
                        missingWhen = true;
                    } else if (arena.stringValue[sibling] === 0) {
                        definedAfterLastElse = true;
                    }
                }

                if (missingWhen) {
                    success = false;
                    errors.push({
                        action: "drop",
                        node: atRule,
                        // inlined: options.source!.getSourceLocation(arena.getSpanStart(atRule))
                        location: [
                            options.source!.file,
                            ...options.source!.lineStarts.getOffsets(arena.getSpanStart(atRule)),
                        ],
                        message: "at-rule @when is required before @else block",
                    });
                } else if (definedAfterLastElse) {
                    success = false;
                    errors.push({
                        action: "drop",
                        node: atRule,
                        // inlined: options.source!.getSourceLocation(arena.getSpanStart(atRule))
                        location: [
                            options.source!.file,
                            ...options.source!.lineStarts.getOffsets(arena.getSpanStart(atRule)),
                        ],
                        message: "at-rule @else block is defined after last @else block",
                    });
                }
            }

            // the conditions are rendered as they are written: the values are not minified, `light-dark()` is not
            // replaced with its arguments. `@supports (color: light-dark(red, red))` is not `@supports (color: red)`
            // @ts-expect-error
            options = { ...options, minify: false, minifyValues: false, convertColor: false };

            atRuleEnd = stream.at(-1) ?? atRule;
            atRuleTokens = stream.slice();
            atRuleState = success ? EnumAstNodeStatus.Validated : EnumAstNodeStatus.Invalid;
            atRuleErrors = result.success ? [] : [errors[errors.length - 1]].concat(result.errors);

            return createAtRuleNode(
                arena,
                atRule,
                EnumToken.AtRuleNodeType,
                atRuleTokens,
                atRuleState,
                atRuleErrors,
                atRuleEnd,
                renderTokens(arena, stream, options),
                true,
            );
        }
        case "media": {
            options = { ...options, parseColor: false };

            let mixinOrFunctionBody: boolean = false;
            let parent = context;

            while (!mixinOrFunctionBody && parent != 0) {
                mixinOrFunctionBody =
                    arena.equalsIgnoreCase(parent, "nam", "function") ||
                    arena.equalsIgnoreCase(parent, "nam", "mixin") ||
                    arena.equalsIgnoreCase(parent, "nam", "apply");

                parent = arena.parents[parent];
            }

            const result = parseMediaqueryList(arena, stream, options, mixinOrFunctionBody);

            if (result.success) {
                minifyConditionList(arena, atRuleName, stream, options);
            }

            if (result.errors.length > 0) {
                for (const error of result.errors) {
                    errors.push(error);
                }
            }

            atRuleEnd = stream.at(-1) ?? atRule;
            atRuleTokens = stream.slice();
            atRuleState = result.success ? EnumAstNodeStatus.Validated : EnumAstNodeStatus.Invalid;
            atRuleErrors = result.success ? [] : result.errors;

            return createAtRuleNode(
                arena,
                atRule,
                EnumToken.AtRuleNodeType,
                atRuleTokens,
                atRuleState,
                atRuleErrors,
                atRuleEnd,
                renderTokens(arena, stream, options),
                true,
            );
        }
        case "scope": {
            let context = createValidationContext(arena, trimArray(arena, stream));

            let success: boolean = true;
            let range: Token[] = context.peekRange();

            if (arena.dataTypes[range[0]] !== EnumToken.StartParensTokenType) {
                errors.push({
                    action: "drop",
                    node: range[0] ?? atRule,
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(range[0] ?? atRule))
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(range[0] ?? atRule)),
                    ],
                    message: "expected '(' at start of @scope block",
                });
                success = false;
                // inlined: arena.typeOf(range.at(-1))
                // not reachable: the parentheses of the prelude of a block are balanced
                // } else if (arena.dataTypes[range.at(-1) as number] !== EnumToken.EndParensTokenType) {
                //     errors.push({
                //         action: "drop",
                //         node: range.at(-1) ?? atRule,
                //         // inlined: options.source!.getSourceLocation(arena.getSpanStart(range.at(-1) ?? atRule))
                //         location: [
                //             options.source!.file,
                //             ...options.source!.lineStarts.getOffsets(arena.getSpanStart(range.at(-1) ?? atRule)),
                //         ],
                //         message: "expected ')' at end of @scope block",
                //     });
                //     success = false;
            } else {
                const srange = range.slice(1, -1);

                if (!parseScopeSelector(arena, srange, options, errors)) {
                    success = false;
                } else {
                    const start: number = stream.indexOf(range[0]) + 1;

                    // the whitespace after a function is a combinator: `:not(.a) .b`. the range does not contain the comments of the stream
                    stream.splice(start, stream.indexOf(range.at(-1)!) - start, ...trimArray(arena, srange));
                }
            }

            let index: number = stream.indexOf(range.at(-1)!);

            if (stream.length > index + 1) {
                while (
                    arena.dataTypes[stream[++index]] === EnumToken.WhitespaceTokenType ||
                    arena.dataTypes[stream[index]] === EnumToken.CommentTokenType
                );

                if (index < stream.length) {
                    if (
                        arena.dataTypes[stream[index]] !== EnumToken.IdenTokenType ||
                        !arena.stringEqualsIgnoreCase(arena.stringValue[stream[index]], "to")
                    ) {
                        errors.push({
                            action: "drop",
                            node: stream[index],
                            // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[index]))
                            location: [
                                options.source!.file,
                                ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[index])),
                            ],
                            message: "expected 'to' at end of @scope block",
                        });
                        success = false;
                    } else {
                        while (
                            arena.dataTypes[stream[++index]] === EnumToken.WhitespaceTokenType ||
                            arena.dataTypes[stream[index]] === EnumToken.CommentTokenType
                        );

                        if (arena.dataTypes[stream[index]] !== EnumToken.StartParensTokenType) {
                            errors.push({
                                action: "drop",
                                node: stream[index],
                                // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[index]))
                                location: [
                                    options.source!.file,
                                    ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[index])),
                                ],
                                message: "expected 'to' at end of @scope block",
                            });
                            success = false;
                        } else {
                            context = createValidationContext(arena, stream, index);
                            range = context.peekRange();
                            // not reachable: the parentheses of the prelude of a block are balanced
                            // // inlined: arena.typeOf(range.at(-1))
                            // if (arena.dataTypes[range.at(-1) as number] !== EnumToken.EndParensTokenType) {
                            //     errors.push({
                            //         action: "drop",
                            //         node: range.at(-1) ?? atRule,
                            //         // inlined: options.source!.getSourceLocation(arena.getSpanStart(range.at(-1) ?? atRule))
                            //         location: [
                            //             options.source!.file,
                            //             ...options.source!.lineStarts.getOffsets(
                            //                 arena.getSpanStart(range.at(-1) ?? atRule),
                            //             ),
                            //         ],
                            //         message: "expected ')' at end of @scope block",
                            //     });
                            //     success = false;
                            // } else
                            {
                                const srange = range.slice(1, -1);

                                if (!parseScopeSelector(arena, srange, options, errors)) {
                                    success = false;
                                } else {
                                    const start: number = stream.indexOf(range[0]) + 1;

                                    // the whitespace after a function is a combinator: `:not(.a) .b`. the range does not contain the comments of the stream
                                    stream.splice(
                                        start,
                                        stream.indexOf(range.at(-1)!) - start,
                                        ...trimArray(arena, srange),
                                    );
                                }
                            }
                        }
                    }
                }
            }

            atRuleEnd = stream.at(-1) ?? atRule;
            atRuleTokens = stream.slice();
            atRuleState = success ? EnumAstNodeStatus.Validated : EnumAstNodeStatus.Invalid;
            atRuleErrors = success ? [] : [errors[errors.length - 1]];

            return createAtRuleNode(
                arena,
                atRule,
                EnumToken.AtRuleNodeType,
                atRuleTokens,
                atRuleState,
                atRuleErrors,
                atRuleEnd,
                renderTokens(arena, stream, options),
                true,
            );
        }
        case "page": {
            trimArray(arena, stream);

            atRuleEnd = stream.at(-1) ?? atRule;
            atRuleTokens = stream.slice();
            atRuleState = success ? EnumAstNodeStatus.Validated : EnumAstNodeStatus.Invalid;
            atRuleErrors = success ? [] : [errors[errors.length - 1]];

            return createAtRuleNode(
                arena,
                atRule,
                EnumToken.AtRuleNodeType,
                atRuleTokens,
                atRuleState,
                atRuleErrors,
                atRuleEnd,
                renderTokens(arena, stream, options),
                true,
            );
        }
        case "top-left-corner":
        case "top-left":
        case "top-center":
        case "top-right":
        case "top-right-corner":
        case "bottom-left-corner":
        case "bottom-left":
        case "bottom-right":
        case "bottom-right-corner":
        case "left-top":
        case "left-middle":
        case "left-bottom":
        case "right-top":
        case "right-middle":
        case "right-bottom": {
            if (contextName !== "page") {
                success = false;
                errors.push({
                    action: "drop",
                    node: atRule,
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(atRule))
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(atRule)),
                    ],
                    message: "node is allowed only in @page rule",
                });
            } else {
                trimArray(arena, stream);

                for (let i = 0; i < stream.length; i++) {
                    if (
                        arena.dataTypes[stream[i]] !== EnumToken.WhitespaceTokenType &&
                        arena.dataTypes[stream[i]] !== EnumToken.CommentTokenType
                    ) {
                        success = false;
                        errors.push({
                            action: "drop",
                            node: stream[i],
                            // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[i]))
                            location: [
                                options.source!.file,
                                ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[i])),
                            ],
                            message: "expected whitespace or comment",
                        });
                        break;
                    }
                }
            }

            atRuleEnd = stream.at(-1) ?? atRule;
            atRuleTokens = stream.slice();
            atRuleState = success ? EnumAstNodeStatus.Validated : EnumAstNodeStatus.Invalid;
            atRuleErrors = success ? [] : [errors[errors.length - 1]];

            return createAtRuleNode(
                arena,
                atRule,
                EnumToken.AtRuleNodeType,
                atRuleTokens,
                atRuleState,
                atRuleErrors,
                atRuleEnd,
                renderTokens(arena, stream, options),
                true,
            );
        }

        case "value": {
            let index: number = 0;
            let isVarDeclaration: boolean = false;

            for (; index < stream.length; index++) {
                // not reachable: the colon is a token, the tokens of the prelude are not parsed yet
                // if (arena.dataTypes[stream[index]] === EnumToken.PseudoClassTokenType) {
                //     const colon: Token = arena.createToken(EnumToken.ColonTokenType);
                //
                //     arena.copyLocation(colon, stream[index]);
                //     // inlined: arena.setStr(stream[index], arena.resolveString(arena.stringValue[stream[index]]).slice(1))
                //     arena.stringValue[stream[index]] = arena.internString(
                //         arena.resolveString(arena.stringValue[stream[index]]).slice(1),
                //     );
                //     arena.dataTypes[stream[index]] = EnumToken.IdenTokenType;
                //
                //     stream.splice(index, 0, colon);
                //
                //     isVarDeclaration = true;
                //     break;
                // }

                if (arena.dataTypes[stream[index]] === EnumToken.ColonTokenType) {
                    isVarDeclaration = true;
                    break;
                } else if (
                    arena.dataTypes[stream[index]] === EnumToken.IdenTokenType &&
                    equalsIgnoreCase("from", arena.resolveString(arena.stringValue[stream[index]]))
                ) {
                    break;
                }
            }

            // supported syntaxes:
            // @value <ident>: <string>; // import from file as alias
            // @value id : <declaration-value>; // variable declaration
            // @value <ident># from <ident>; // import variables from alias
            let result = matchAllSyntaxes(
                arena,
                syntaxRules?.getPreludeRules()?.slice?.(1) as ValidationToken[],
                createValidationContext(arena, stream),
                options,
            );
            atRuleState = success ? EnumAstNodeStatus.Validated : EnumAstNodeStatus.Invalid;
            atRuleErrors = success ? [] : [errors[errors.length - 1]];

            atRuleEnd = stream.at(-1) ?? atRule;

            if (!result.success) {
                for (const error of result.errors) {
                    errors.push(error);
                }

                atRuleTokens = stream;
                atRuleState = EnumAstNodeStatus.Invalid;
                atRuleErrors = result.errors;

                return createAtRuleNode(
                    arena,
                    atRule,
                    EnumToken.AtRuleNodeType,
                    atRuleTokens,
                    atRuleState,
                    atRuleErrors,
                    atRuleEnd,
                    renderTokens(arena, stream, options),
                    false,
                );
            }

            if (isVarDeclaration) {
                const nam: Token = stream.find((t) => arena.dataTypes[t] === EnumToken.IdenTokenType) as Token;
                const value: Token[] = trimArray(
                    arena,
                    stream.slice(index + 1).filter((t) => arena.dataTypes[t] !== EnumToken.CommentTokenType),
                );

                // import from file as alias: @value <ident>: <string>;
                // variable declaration: @value <ident>: <declaration-value>;
                // the variable value is stored as the node values
                const node: AstNode = arena.createDeclaration(
                    value.length === 1 && arena.dataTypes[value[0]] === EnumToken.StringTokenType
                        ? EnumToken.CssVariableImportTokenType
                        : EnumToken.CssVariableTokenType,
                    arena.stringValue[nam],
                    value,
                    EnumAstNodeStatus.Validated,
                    [],
                );

                arena.spanLocation(node, atRule, atRuleEnd);
                return node;
            }

            atRuleState = EnumAstNodeStatus.Validated;
            atRuleErrors = [];

            // import variables from alias: @value <ident># from <ident>;
            // the imported variable names are stored as the node values, the alias tokens as the `l` field
            const node: AstNode = arena.createDeclaration(
                EnumToken.CssVariableDeclarationMapTokenType,
                nam,
                trimArray(arena, stream.slice(0, index)),
                EnumAstNodeStatus.Validated,
                [],
            );

            // inlined: arena.setField(node, TokenField.L, ...stream.slice(index + 1))
            arena.setTokenList(arena.fieldList(node, TokenField.L), stream.slice(index + 1));
            arena.spanLocation(node, atRule, atRuleEnd);
            return node;
        }

        default: {
            options = { ...options, parseColor: false };

            let result = null;

            {
                result = matchAtRuleSyntax(arena, atRule, stream, options);

                if (result.errors.length > 0) {
                    for (const error of result.errors) {
                        errors.push(error);
                    }
                }

                if (result.success) {
                    let i: number = 0;
                    const stack: Token[] = [];

                    for (; i < stream.length; i++) {
                        if (
                            arena.dataTypes[stream[i]] === EnumToken.StartParensTokenType ||
                            isFunctionDefType(arena.dataTypes[stream[i]])
                        ) {
                            stack.push(stream[i]);
                            continue;
                        }

                        if (arena.dataTypes[stream[i]] === EnumToken.EndParensTokenType && stack.length > 0) {
                            const index = stream.indexOf(stack[stack.length - 1]);

                            // inlined: arena.setSpanEnd(stream[index], arena.getSpanEnd(stream[i]))
                            arena.setSpan(
                                stream[index],
                                arena.getSourceId(stream[index]),
                                arena.getSpanStart(stream[index]),
                                arena.getSpanEnd(stream[i]),
                            );
                            arena.dataTypes[stream[index]] = tokensfuncDefMap.get(arena.dataTypes[stream[index]])!;
                            // inlined: arena.setTokens(stream[index], ...trimWhiteSpaceTokens(arena, stream.splice(index + 1, i - index - 1)))
                            arena.setTokenList(
                                stream[index],
                                trimWhiteSpaceTokens(arena, stream.splice(index + 1, i - index - 1)),
                            );
                            i = index;
                            stream.splice(index + 1, 1);
                            stack.pop();
                        }
                    }
                }
            }

            atRuleEnd = stream.at(-1) ?? atRule;
            atRuleTokens = stream.slice();
            atRuleState = result.success ? EnumAstNodeStatus.Validated : EnumAstNodeStatus.Invalid;
            atRuleErrors = result.errors;

            switch (nam) {
                case "mixin":
                    // a mixin is defined at the top level of the stylesheet, or in a conditional group rule or a
                    // cascade layer that is not nested in a style rule
                    if (!isMixinScope(arena, context)) {
                        atRuleState |= EnumAstNodeStatus.Disallowed;
                        atRuleErrors.push({
                            action: "drop",
                            message: "mixin rule cannot be a nested group rule or rule style body",
                            // inlined: options.source!.getSourceLocation(arena.getSpanStart(atRule))
                            location: [
                                options.source!.file,
                                ...options.source!.lineStarts.getOffsets(arena.getSpanStart(atRule)),
                            ],
                        });
                    }
                    break;

                case "contents":
                case "result":
                    let parent: AstNode = context;
                    let valid = false;
                    while (parent !== 0) {
                        if (
                            arena.dataTypes[parent] === EnumToken.AtRuleNodeType &&
                            "mixin" === arena.resolveString(arena.name[parent])
                        ) {
                            valid = true;
                            break;
                        }

                        parent = arena.parents[parent];
                    }

                    if (!valid) {
                        atRuleState |= EnumAstNodeStatus.Disallowed;
                        atRuleErrors.push({
                            action: "drop",
                            message: `${nam} rule cannot be used outside mixin rule`,
                            // inlined: options.source!.getSourceLocation(arena.getSpanStart(atRule))
                            location: [
                                options.source!.file,
                                ...options.source!.lineStarts.getOffsets(arena.getSpanStart(atRule)),
                            ],
                        });
                    }
                    break;

                case "layer":
                    if (contextType !== EnumToken.StyleSheetNodeType) {
                        let parent: AstNode = context;

                        while (parent !== 0) {
                            if (
                                arena.dataTypes[parent] === EnumToken.AtRuleNodeType &&
                                arena.resolveString(arena.name[parent]) === "mixin"
                            ) {
                                atRuleState |= EnumAstNodeStatus.Disallowed;
                                atRuleErrors.push({
                                    action: "drop",
                                    message: "at-rule layer is not allowed inside mixin rule",
                                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(atRule))
                                    location: [
                                        options.source!.file,
                                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(atRule)),
                                    ],
                                });
                                break;
                            }

                            parent = arena.parents[parent];
                        }
                    }
            }

            return createAtRuleNode(
                arena,
                atRule,
                EnumToken.AtRuleNodeType,
                atRuleTokens,
                atRuleState,
                atRuleErrors,
                atRuleEnd,
                renderTokens(arena, trimWhiteSpaceTokens(arena, stream), options),
                !!parseAsBlock,
            );
        }
    }
}

/**
 * the declarations parsed by {@link parseDeclarations}
 */
export interface ParsedDeclarations {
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
 * the deprecation notice of {@link parseDeclarations} is written once
 */
let parseDeclarationsWarned: boolean = false;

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
export function parseDeclarations(arena: AstArena, declaration: string): ParsedDeclarations;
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
export function parseDeclarations(declaration: string): ParsedDeclarations;
/**
 * Parse a string as an array of declaration nodes, allocated in the given arena.
 *
 * @param declaration the declarations, without the braces of a rule
 * @param arena the arena the nodes are allocated in
 * @returns the arena and the declaration and comment nodes, in their order
 *
 * @deprecated the arena is the first argument: use `parseDeclarations(arena, declaration)`
 */
export function parseDeclarations(declaration: string, arena: AstArena): ParsedDeclarations;

/**
 * implementation of the overloads
 */
export function parseDeclarations(first: AstArena | string, second?: AstArena | string): ParsedDeclarations {
    // `parseDeclarations(declaration)` and the deprecated `parseDeclarations(declaration, arena)`: the declaration first
    if (typeof first === "string" && arguments.length > 1 && !parseDeclarationsWarned) {
        parseDeclarationsWarned = true;
        console.warn(
            "parseDeclarations(declaration, arena) is deprecated: use parseDeclarations(arena, declaration), or parseDeclarations(declaration) for a new arena",
        );
    }

    const [arena, declaration] = (typeof first === "string" ? [second, first] : [first, second]) as [
        AstArena | undefined,
        string,
    ];

    return parseDeclarationList(arena ?? new AstArena(), declaration);
}

/**
 * parse the declarations of a string without the parser: the tokens of the string (see {@link allocateStringTokens})
 * are split into statements at `;` (outside of the parentheses, the functions and the blocks of the custom property
 * values), each statement is parsed by {@link parseStatement} (`parseDeclaration()`) in a detached rule: only the
 * declarations and the comments are kept, the other statements are skipped, the nested rules and the at-rules with
 * their block. the invalid declarations are dropped like the parser drops them, see
 * {@link dropInvalidNodes}
 * @param arena
 * @param declaration the declarations, without the braces of a rule
 */
function parseDeclarationList(
    arena: AstArena,
    declaration: string,
    parsed: ArenaParseSettings = arena.parseSettings,
): ParsedDeclarations {
    // the same string is parsed once with the same settings: the nodes are cloned from the template of the memo. the
    // template keeps its source, a call adds no source to the arena
    const memos: ArenaMemos = ArenaMemos.of(arena);
    const key: string =
        parsed.mode + ":" + parsed.skip + ":" + (parsed.parseColor ? 1 : 0) + ":" + parsed.features + ":" + declaration;
    let template: number[] | undefined = memos.parsedDeclarations?.get(key);

    if (template === undefined) {
        template = parseDeclarationTemplate(arena, declaration, parsed).nodes;
        (memos.parsedDeclarations ??= new Map()).set(key, template);
    }

    const nodes: Array<AstDeclaration | AstComment> = new Array(template.length);

    for (let i: number = 0; i < template.length; i++) {
        nodes[i] = arena.clone(template[i], true) as AstDeclaration | AstComment;
    }

    return { arena, nodes };
}

/**
 * parse the declarations of a string, see {@link parseDeclarationList}: the nodes are the template of the memo
 * @param arena
 * @param declaration the declarations, without the braces of a rule
 */
function parseDeclarationTemplate(
    arena: AstArena,
    declaration: string,
    settings: ArenaParseSettings = arena.parseSettings,
): ParsedDeclarations {
    const source: SourceFile = new SourceFile("", [], "");
    const tokenizer: Tokenizer = new Tokenizer(createParseInfo(declaration as CssInput, source));
    // the settings: the mode of the parse that allocated the arena, the values are not parsed in a skip mode
    const options: ParserOptions = {
        ...parserDefaults,
        setParent: false,
        minify: false,
        mode: settings.mode,
        skip: settings.skip,
        parseColor: settings.parseColor,
        features: settings.features,
        arena,
        source,
        sourcesMap: new Map([[source.id, source]]),
    } as ParserOptions;
    const sourceIndex: number = arena.sourceIndex(tokenizer.sourceId);

    // the source maps and the text of the nodes, see doParseSync()
    arena.sourceFiles.set(tokenizer.sourceId, tokenizer.sourceFile);
    arena.setSourceText(sourceIndex, tokenizer.codes, tokenizer.utf8);

    // not patched: the end of the input closes the blocks that are open, see parseStatement()
    const all: Token[] = allocateStringTokens(arena, tokenizer, sourceIndex, true);
    const dataTypes: Uint8Array = arena.dataTypes;
    // the parent of the statements: detached, it is recycled
    const rule: AstNode = arena.createRule(EnumToken.RuleNodeType, "", null, null, null);
    const errors: ErrorDescription[] = [];
    const stats: ParseResultStats = createStats("");
    const invalidNodes: AstNode[] = [];
    // the open parentheses and functions, the blocks opened in them, the blocks of a custom property value
    let parensMatch: number = 0;
    let parensBlockMatch: number = 0;
    let valueBlockMatch: number = 0;
    // the first token of the statement
    let start: number = 0;

    for (let i: number = 0; i < all.length; i++) {
        const itemType: EnumToken = dataTypes[all[i]];

        // the bad token is malformed: it is removed with the invalid nodes
        if (isBadToken(itemType)) {
            arena.flags[all[i]] |= EnumAstNodeStatus.Malformed;
            invalidNodes.push(all[i]);
            continue;
        }

        let valueBlock: boolean = false;

        if (itemType === EnumToken.StartParensTokenType || isFunctionDefType(itemType)) {
            parensMatch++;
        } else if (itemType === EnumToken.EndParensTokenType && parensMatch > 0 && --parensMatch === 0) {
            parensBlockMatch = 0;
        }

        if (parensMatch > 0 && itemType === EnumToken.BlockStartTokenType) {
            parensBlockMatch++;
            valueBlock = true;
        } else if (parensMatch > 0 && parensBlockMatch > 0 && itemType === EnumToken.BlockEndTokenType) {
            parensBlockMatch--;
            valueBlock = true;
        } else if (
            itemType === EnumToken.BlockStartTokenType &&
            (valueBlockMatch > 0 || isCustomPropertyStatement(arena, all, rule, start, i))
        ) {
            // the value of a custom property may contain blocks: `--a: {b: c}` is a declaration
            valueBlockMatch++;
            valueBlock = true;
        } else if (valueBlockMatch > 0 && itemType === EnumToken.BlockEndTokenType) {
            valueBlockMatch--;
            valueBlock = true;
        }

        // the end of the input ends the statement: the blocks that are open are closed
        if (itemType !== EnumToken.EOFTokenType && (parensMatch !== 0 || valueBlockMatch !== 0 || valueBlock)) {
            continue;
        }

        if (itemType === EnumToken.SemiColonTokenType || itemType === EnumToken.EOFTokenType) {
            // the whitespace before `;` is not significant, see doParseSync()
            let end: number = i;

            while (end > start && dataTypes[all[end - 1]] === EnumToken.WhitespaceTokenType) {
                arena.recycle(all[--end]);
            }

            parseStatement(arena, all, start, end, all[i], rule, options, errors, invalidNodes, stats);
            start = i + 1;
        } else if (itemType === EnumToken.BlockStartTokenType || itemType === EnumToken.BlockEndTokenType) {
            // a nested rule or an at-rule is skipped with its block, a `}` that closes no block is dropped
            for (let depth: number = itemType === EnumToken.BlockStartTokenType ? 1 : 0; depth > 0 && i + 1 < all.length; ) {
                const type: EnumToken = dataTypes[all[++i]];

                if (type === EnumToken.BlockStartTokenType) {
                    depth++;
                } else if (type === EnumToken.BlockEndTokenType || type === EnumToken.EOFTokenType) {
                    depth -= type === EnumToken.EOFTokenType ? depth : 1;
                }
            }

            start = i + 1;
        }
    }

    dropInvalidNodes(arena, invalidNodes, options, { root: stats, starts: [0], stats: [stats] });

    const nodes: Array<AstDeclaration | AstComment> = [];

    for (let node: AstNode = arena.firstChild[rule]; node !== 0; ) {
        const next: AstNode = arena.nextSibling[node];

        arena.detach(node);

        if (
            arena.dataTypes[node] === EnumToken.DeclarationNodeType ||
            arena.dataTypes[node] === EnumToken.CommentNodeType
        ) {
            nodes.push(node);
        }

        node = next;
    }

    arena.recycle(rule);

    return { arena, nodes };
}

/**
 * parse a statement of {@link parseDeclarations}: `tokens[start]` to `tokens[end - 1]`. the leading comments are
 * appended to the rule, a declaration is appended to the rule, the other statements are skipped. the end of the input
 * closes the blocks that are open, see parseNode()
 * @param arena
 * @param tokens
 * @param start
 * @param end
 * @param delimiter the `;` or the end of the input
 * @param rule
 * @param options
 * @param errors
 * @param invalidNodes
 * @param stats
 */
function parseStatement(
    arena: AstArena,
    tokens: Token[],
    start: number,
    end: number,
    delimiter: Token,
    rule: AstNode,
    options: ParserOptions,
    errors: ErrorDescription[],
    invalidNodes: AstNode[],
    stats: ParseResultStats,
): void {
    const dataTypes: Uint8Array = arena.dataTypes;

    for (; start < end; start++) {
        const type: EnumToken = dataTypes[tokens[start]];

        if (type === EnumToken.CDOCOMMTokenType) {
            // the misplaced CDO / CDC comment is malformed, see parseNode()
            dataTypes[tokens[start]] = EnumToken.BadCdoTokenType;
            arena.flags[tokens[start]] |= EnumAstNodeStatus.Malformed;
            invalidNodes.push(tokens[start]);
        } else if (type === EnumToken.CommentTokenType) {
            appendNode(arena, rule, createCommentNode(arena, tokens[start]));
        } else if (type !== EnumToken.WhitespaceTokenType) {
            break;
        }
    }

    // an at-rule is skipped
    if (start === end || dataTypes[tokens[start]] === EnumToken.AtRuleTokenType) {
        return;
    }

    // the skip modes: the value is not parsed, see parseNode()
    if (options.skip) {
        const eof: boolean = dataTypes[delimiter] === EnumToken.EOFTokenType;
        const node: AstNode = parseRawNode(
            arena,
            tokens,
            EnumToken.RuleNodeType,
            false,
            options.skip,
            delimiterCode(arena, delimiter, eof),
            eof ? arena.getSpanEnd(tokens[end - 1]) : arena.getSpanStart(delimiter),
            start,
            end,
        );

        // a declaration without a value is dropped
        if (node !== 0) {
            if (node !== -1) {
                appendNode(arena, rule, node);
            }

            return;
        }
    }

    let last: number = end;

    if (dataTypes[delimiter] === EnumToken.EOFTokenType) {
        const closing: EnumToken[] = openBlocks(arena, tokens.slice(start, end));

        if (closing.length > 0) {
            // a `;` ends the input in a parenthesis, a bracket or a function that is open: the statement is malformed
            if (
                dataTypes[tokens[end - 1]] === EnumToken.SemiColonTokenType &&
                closing[closing.length - 1] !== EnumToken.BlockEndTokenType
            ) {
                return;
            }

            const location: Token = tokens[end - 1];

            tokens = tokens.slice(start, end);
            start = 0;

            while (closing.length > 0) {
                const token: Token = arena.createToken(closing.pop() as EnumToken);

                arena.copyLocation(token, location);
                tokens.push(token);
            }

            last = tokens.length;
        }
    }

    const node: AstNode = parseDeclaration(arena, tokens, rule, options, errors, start, last);

    // the other statements are skipped: the node is not referenced
    if (arena.dataTypes[node] !== EnumToken.DeclarationNodeType) {
        return;
    }

    // the end of the input is not a token of the statement
    extendLocation(arena, node, dataTypes[delimiter] === EnumToken.EOFTokenType ? tokens[last - 1] : delimiter);
    appendNode(arena, rule, node);
    trackInvalidNode(arena, node, stats, invalidNodes);
}

/**
 * Parse a string as the content of a style rule: declarations, nested rules and at-rules. the nested rules are
 * relative to the style rule (`&`). the nodes are allocated in the arena and detached, the comments are dropped. the
 * css is parsed with the mode of the arena (see {@link AstArena.parseSettings}): the values are not parsed in a skip mode
 * @param content
 * @param arena
 * @param options parser options: `parseColor`, the colors are parsed like the parse of the arena by default
 *
 * @internal
 */
export function parseRuleContent(
    content: string,
    arena: AstArena,
    options: Pick<ParserOptions, "parseColor"> = {},
): AstNode[] {
    const source: SourceFile = new SourceFile("", [], "");
    const settings: ArenaParseSettings = arena.parseSettings;
    const result = doParseSync(new Tokenizer(createParseInfo(`.x{${content}}` as CssInput, source)), {
        setParent: false,
        minify: false,
        validation: false,
        lenient: true,
        mode: settings.mode,
        // the features of the parse of the arena in ParseMode.WHITE_SPACE: the parse features, the features given
        features: settings.mode === ParseMode.WHITE_SPACE ? settings.features : Features.DEFAULT,
        parseColor: options.parseColor ?? settings.parseColor,
        arena,
        source,
        sourcesMap: new Map([[source.id, source]]),
    });

    // the settings of the parse that allocated the arena
    arena.parseSettings = settings;

    const rule: AstNode = arena.firstChild[result.ast];
    const nodes: AstNode[] = [];

    for (let node: AstNode = rule === 0 ? 0 : arena.firstChild[rule]; node !== 0; ) {
        const next: AstNode = arena.nextSibling[node];

        if (arena.dataTypes[node] !== EnumToken.CommentNodeType) {
            arena.detach(node);
            nodes.push(node);
        }

        node = next;
    }

    return nodes;
}

/**
 * the nodes parsed from a css text by {@link parseTextStatements}
 * @internal
 */
export interface ParsedTextStatements {
    /**
     * the new arena of the nodes
     */
    arena: AstArena;
    /**
     * the stylesheet
     */
    ast: AstStyleSheet;
    /**
     * the source of the text: the errors are located in it
     */
    source: SourceFile;
    /**
     * the errors of the parse
     */
    errors: ErrorDescription[];
    /**
     * the nodes and the tokens that the parser drops (see `dropInvalidNodes()`): they are kept in the arena
     */
    invalidNodes: AstNode[];
}

/**
 * parse and validate a css text in a new arena with the sub-parsers, not the parser: the statements are scanned like
 * {@link ParseMode.WHITE_SPACE} (see {@link parseRawInput}), each statement is tokenized and parsed by `parseNode()`:
 * the selectors, the preludes and the declarations are parsed by their sub-parsers. no visitor runs, the mixins, the
 * nesting and the minifier do not run, the invalid nodes are not dropped. the end of the input closes the blocks that
 * are open, unless `strict`: the first open block is malformed
 * @param css
 * @param options the options of the sub-parsers: `strict`, `features`, `traceValidation`
 * @internal
 */
export function parseTextStatements(css: string, options: ParserOptions = {}): ParsedTextStatements {
    const source: SourceFile = new SourceFile(css, [], null);
    const arena: AstArena = new AstArena();
    const tokenizer: Tokenizer = new Tokenizer(createParseInfo(css as CssInput, source));
    const parseOptions: ParserOptions = {
        ...parserDefaults,
        setParent: false,
        minify: false,
        mergeRules: MergeRulesEnum.None,
        resolveUrls: false,
        validation: true,
        lenient: true,
        ...options,
        arena,
        source,
        sourcesMap: new Map([[source.id, source]]),
    } as ParserOptions;
    const errors: ErrorDescription[] = [];
    const invalidNodes: AstNode[] = [];
    const open: AstNode[] = [];
    const sourceIndex: number = arena.sourceIndex(tokenizer.sourceId);
    const ast: AstStyleSheet = (arena.current === 1 ? arena.root : arena.createStyleSheet()) as AstStyleSheet;

    // the source maps and the text of the nodes, see doParseSync()
    arena.sourceFiles.set(tokenizer.sourceId, tokenizer.sourceFile);
    arena.setSourceText(sourceIndex, tokenizer.codes, tokenizer.utf8);
    arena.setLocation(ast, tokenizer.sourceId, 0, 0);

    parseRawInput(
        arena,
        sourceIndex,
        tokenizer.position,
        tokenizer.streamLength,
        ast,
        false,
        true,
        0,
        rawStatementParser(arena, tokenizer, sourceIndex, parseOptions, errors, createStats(""), invalidNodes, []),
        open,
    );

    // strict: the end of the input does not close the rules and the at-rules that are open, see doParseSync()
    if (parseOptions.strict === true && open.length > 0) {
        errors.push(unexpectedEnd(arena, open[0], parseOptions));
        arena.flags[open[0]] = (arena.flags[open[0]] & ~validationStates) | EnumAstNodeStatus.Malformed;
        arena.setErrors(open[0], [errors[errors.length - 1]]);
        invalidNodes.push(open[0]);
    }

    // the nodes that the parser drops, see dropInvalidNodes(): an unknown node is kept in lenient mode
    const dropped: AstNode[] = invalidNodes.filter(
        (node: AstNode) =>
            !(parseOptions.lenient && arena.flags[node] & EnumAstNodeStatus.Unknown) &&
            (arena.flags[node] & droppedStates) !== 0,
    );

    return { arena, ast, source, errors, invalidNodes: dropped };
}

/**
 * parse the tokens of a raw node (see {@link EnumAstNodeStatus.Raw}): the value of a declaration, the selector of a
 * rule, the prelude of an at-rule. the text of the node is parsed in the arena by the sub-parsers (the declaration
 * parser of {@link parseDeclarations}, {@link parseAtRulePrelude}, `parseSelector()`), not by the parser: no visitor
 * runs. the values, the selectors and the preludes are parsed in the mode of the arena, without validation: the tokens
 * replace the raw tokens, the flag {@link EnumAstNodeStatus.Raw} is removed. the children of the node are not parsed.
 * called by `validateSyntax()` only: the parser does not parse the raw nodes
 * @param arena
 * @param node a declaration, a rule or an at-rule
 * @returns true when the node was raw
 * @internal
 */
export function parseRawText(arena: AstArena, node: AstNode): boolean {
    if ((arena.flags[node] & EnumAstNodeStatus.Raw) === 0) {
        return false;
    }

    const type: EnumToken = arena.dataTypes[node];
    const atRule: boolean = type === EnumToken.AtRuleNodeType || type === EnumToken.KeyframesAtRuleNodeType;
    const settings: ArenaParseSettings = arena.parseSettings;
    // the mode of the arena, the values, the selectors and the preludes parsed: the tokens have their types, they are
    // not validated
    const parsedSettings: ArenaParseSettings = {
        ...settings,
        mode: settings.mode,
        skip: 0,
    };
    let parsed: AstNode | null = null;

    if (type === EnumToken.DeclarationNodeType) {
        // the value of a raw declaration is the text of its literal tokens
        let value: string = "";

        for (let token: Token = arena.firstToken[node]; token !== 0; token = arena.nextSibling[token]) {
            value += arena.getValue(token);
        }

        // the declaration parser of parseDeclarations(), memoized
        const nodes: AstNode[] = parseDeclarationList(arena, arena.getName(node) + ":" + value, parsedSettings).nodes;

        for (const item of nodes) {
            if (parsed === null && arena.dataTypes[item] === EnumToken.DeclarationNodeType) {
                parsed = item;
            } else {
                arena.release(item, true);
            }
        }
    } else {
        const options: ParserOptions = {
            ...parserDefaults,
            setParent: false,
            minify: false,
            validation: false,
            mode: parsedSettings.mode,
            skip: 0,
            parseColor: settings.parseColor,
            features: settings.features,
            arena,
        } as ParserOptions;
        const context: AstNode = arena.parents[node] === 0 ? arena.root : arena.parents[node];

        if (atRule) {
            parsed = parseAtRulePrelude(arena, arena.getName(node), arena.getValue(node), context, options);
        } else {
            const source: SourceFile = new SourceFile("", [], "");
            const tokens: Token[] = allocateStringTokens(
                arena,
                new Tokenizer(createParseInfo(arena.getSelector(node) as CssInput, source)),
                -1,
                false,
            );

            // the EOF token and the whitespace before it
            while (
                tokens.length > 0 &&
                (arena.dataTypes[tokens[tokens.length - 1]] === EnumToken.EOFTokenType ||
                    arena.dataTypes[tokens[tokens.length - 1]] === EnumToken.WhitespaceTokenType)
            ) {
                arena.recycle(tokens.pop() as Token);
            }

            parsed = parseSelector(arena, tokens, context, options, []);
        }
    }

    if (parsed != null && parsed !== 0 && arena.dataTypes[parsed] === type) {
        const tokens: Token[] = arena.firstToken[parsed] === 0 ? [] : arena.tokens(parsed);

        // the tokens are moved: they are not released with the parsed node
        arena.setTokenList(parsed, []);
        arena.setTokenList(node, tokens);

        // the name of a rule is its selector: it is kept
        if (type === EnumToken.DeclarationNodeType || atRule) {
            arena.name[node] = arena.name[parsed];
        }

        if (atRule) {
            arena.stringValue[node] = arena.stringValue[parsed];
        }

        // like the raw values that validateSyntax() parses: `!important` is a token of the value, written as it is in the source
        arena.flags[node] =
            (arena.flags[node] & ~EnumAstNodeStatus.Raw) |
            (arena.flags[parsed] & (EnumAstNodeStatus.ImportantDeclaration | EnumAstNodeStatus.SourceText));
    } else {
        // the text is not parsed into a node of its type: the node is no longer raw, its text is kept
        arena.flags[node] &= ~EnumAstNodeStatus.Raw;
    }

    if (parsed != null && parsed !== 0) {
        arena.release(parsed, true);
    }

    return true;
}

/**
 * the options of {@link parseString}
 */
export interface ParseStringOptions {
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
 * parse the prelude of an at-rule: the at-rule is parsed and validated like the at-rules of a stylesheet. the node is
 * not attached, it has no children. `parseAtRulePrelude(arena, 'media', '(color) or (hover)', context, options)`
 * @param arena
 * @param name the name of the at-rule, without `@`
 * @param prelude the prelude of the at-rule
 * @param context the parent of the at-rule
 * @param options
 * @param errors the parse errors are added to this array
 *
 * @private
 */
export function parseAtRulePrelude(
    arena: AstArena,
    name: string,
    prelude: string,
    context: AstNode,
    options: ParserOptions,
    errors: ErrorDescription[] = [],
): AstNode | null {
    const source: SourceFile = new SourceFile("", [], options.source?.file ?? "");
    const tokenizer: Tokenizer = new Tokenizer(createParseInfo(`@${name} ${prelude}`, source));
    const tokens: Token[] = [];

    // inlined: tokenizer.done()
    while (!(tokenizer.typ === EnumToken.EOF)) {
        tokenizer.next();

        // tokens parsed from a string have no location
        tokens.push(allocateToken(arena, tokenizer, -1));
    }

    // the EOF token and the whitespace before it
    while (
        tokens.length > 0 &&
        (arena.dataTypes[tokens[tokens.length - 1]] === EnumToken.EOFTokenType ||
            arena.dataTypes[tokens[tokens.length - 1]] === EnumToken.WhitespaceTokenType)
    ) {
        arena.recycle(tokens.pop() as Token);
    }

    return parseAtRule(arena, tokens, context, { ...options, source }, errors, true);
}

/**
 * the tokens parsed by {@link parseString}
 */
export interface ParsedString {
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
export function parseString(
    arena: AstArena,
    src: string,
    options?: ParseStringOptions | null,
    errors?: ErrorDescription[],
): ParsedString;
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
export function parseString(
    src: string,
    options?: ParseStringOptions | null,
    errors?: ErrorDescription[],
): ParsedString;

/**
 * implementation of the overloads
 */
export function parseString(
    ...args:
        | [string, (ParseStringOptions | null)?, ErrorDescription[]?]
        | [AstArena, string, (ParseStringOptions | null)?, ErrorDescription[]?]
): ParsedString {
    // `parseString(src, ...)`: the tokens are allocated in a new arena
    const offset: number = typeof args[0] === "string" ? 0 : 1;
    const arena: AstArena = offset === 0 ? new AstArena() : (args[0] as AstArena);
    const src: string = args[offset] as string;
    // the colors are parsed like the parse of the arena when the options are not set, see parseTokens()
    const options: ParseStringOptions | null = (args[offset + 1] as ParseStringOptions | null | undefined) ?? null;
    const errors: ErrorDescription[] | undefined = args[offset + 2] as ErrorDescription[] | undefined;
    const tokenizer: Tokenizer = new Tokenizer(createParseInfo(src, new SourceFile("", [], options?.src ?? "")));
    // tokens parsed from a string have no location
    const mapped: Token[] = allocateStringTokens(arena, tokenizer, -1, options?.strict === true);
    const tokens: Token[] = parseTokens(arena, mapped, options, errors);

    // remove the EOF token and the whitespace before it: their ids are recycled
    const removed: Token[] = tokens.splice(
        tokens.length - (arena.dataTypes[tokens[tokens.length - 2]] === EnumToken.WhitespaceTokenType ? 2 : 1),
        2,
    );

    for (let i = 0; i < removed.length; i++) {
        if (
            arena.parents[removed[i]] === 0 &&
            arena.firstToken[removed[i]] === 0 &&
            arena.firstChild[removed[i]] === 0
        ) {
            arena.recycle(removed[i]);
        }
    }

    return { arena, tokens };
}

/**
 * allocate the tokens of a string, the EOF token included: see {@link parseString}. the end of the input closes the
 * functions and the parentheses that are open, like parseNode(). strict: the input is not patched, parseTokens()
 * reports the unbalanced tokens
 * @param arena
 * @param tokenizer
 * @param sourceIndex the source index of the tokens, -1: the tokens have no location
 * @param strict
 * @internal
 */
export function allocateStringTokens(arena: AstArena, tokenizer: Tokenizer, sourceIndex: number, strict: boolean): Token[] {
    const mapped: Token[] = [];

    // inlined: tokenizer.done()
    while (!(tokenizer.typ === EnumToken.EOF)) {
        tokenizer.next();
        mapped.push(allocateToken(arena, tokenizer, sourceIndex));
    }

    if (!strict) {
        let open: number = 0;

        for (const token of mapped) {
            if (
                arena.dataTypes[token] === EnumToken.StartParensTokenType ||
                isFunctionDefType(arena.dataTypes[token])
            ) {
                open++;
            } else if (arena.dataTypes[token] === EnumToken.EndParensTokenType && open > 0) {
                open--;
            }
        }

        // before the EOF token
        while (open-- > 0) {
            mapped.splice(mapped.length - 1, 0, arena.createToken(EnumToken.EndParensTokenType));
        }
    }

    return mapped;
}

/**
 * the location of an error in the source. undefined when the source is not known: `parseTokens()` may be called
 * without the parser options (the validation of a color)
 * @param arena
 * @param node
 * @param options
 */
function errorLocation(
    arena: AstArena,
    node: Token,
    options?: { source?: SourceFile | null } | null,
): [string | null, number, number] | undefined {
    const source: SourceFile | null | undefined = options?.source;

    return source == null
        ? undefined
        : ([source.file, ...source.lineStarts.getOffsets(arena.getSpanStart(node))] as [string | null, number, number]);
}

/**
 * Parse function tokens in a token array
 * @param arena
 * @param tokens
 * @param options
 *    - parseColor: parse identifiers as colors. without options, the setting of the parse of the arena (see
 *      {@link AstArena.parseSettings})
 * @param errors parse errors
 *
 * @private
 */
export function parseTokens(
    arena: AstArena,
    tokens: Token[],
    options?: { parseColor?: boolean; source?: SourceFile } | null,
    errors?: ErrorDescription[],
): Token[] {
    const stack: Token[] = [];

    let i: number = 0;
    let index: number;
    let t: Token;
    let typ: EnumToken;

    // the colors are parsed like the parse of the arena, see AstArena.parseSettings
    options ??= { parseColor: arena.parseSettings.parseColor };

    for (; i < tokens.length; i++) {
        t = tokens[i];
        typ = arena.dataTypes[t];

        if (typ === EnumToken.FunctionTokenDefType) {
            if (
                i > 0 &&
                (arena.dataTypes[tokens[i - 1]] === EnumToken.ColonTokenType ||
                    arena.dataTypes[tokens[i - 1]] === EnumToken.DoubleColonTokenType)
            ) {
                // merge the colon and the function name into a pseudo class function
                const previous: Token = tokens[i - 1];

                // inlined: arena.setStr(previous, (arena.dataTypes[previous] === EnumToken.ColonTokenType ? ":" : "::") + arena.resolveString(arena.stringValue[t]))
                arena.stringValue[previous] = arena.internString(
                    (arena.dataTypes[previous] === EnumToken.ColonTokenType ? ":" : "::") +
                        arena.resolveString(arena.stringValue[t]),
                );
                arena.dataTypes[previous] = EnumToken.PseudoClassFunctionTokenDefType;
                // inlined: arena.setSpanEnd(previous, arena.getSpanEnd(t))
                arena.setSpan(previous, arena.getSourceId(previous), arena.getSpanStart(previous), arena.getSpanEnd(t));
                tokens.splice(i--, 1);
                t = previous;
                typ = EnumToken.PseudoClassFunctionTokenDefType;
            }
        }

        if (typ === EnumToken.AttrStartTokenType || typ === EnumToken.StartParensTokenType || isFunctionDefType(typ)) {
            stack.push(t);
            continue;
        }

        if (typ === EnumToken.EndParensTokenType) {
            if (
                stack.length === 0 ||
                (arena.dataTypes[stack[stack.length - 1]] !== EnumToken.StartParensTokenType &&
                    !isFunctionDefType(arena.dataTypes[stack[stack.length - 1]]))
            ) {
                // unbalanced parens
                const node: Token = stack[stack.length - 1] ?? t;
                errors?.push?.({
                    action: "drop",
                    message: `Unbalanced token ')'`,
                    node,
                    location: errorLocation(arena, node, options),
                });

                // return [];
                continue;
            }

            tokens.splice(i, 1);
            index = tokens.indexOf(stack[stack.length - 1]);

            const func: Token = tokens[index];

            arena.dataTypes[func] =
                arena.dataTypes[func] === EnumToken.StartParensTokenType
                    ? EnumToken.ParensTokenType
                    : (tokensfuncDefMap.get(arena.dataTypes[func]) as EnumToken);
            arena.setTokenList(func, trimArray(arena, tokens.splice(index + 1, i - index - 1)));
            // inlined: arena.setSpanEnd(func, arena.getSpanEnd(t))
            arena.setSpan(func, arena.getSourceId(func), arena.getSpanStart(func), arena.getSpanEnd(t));
            i = index;

            if (arena.dataTypes[func] === EnumToken.ColorTokenType) {
                aliasColorSpace(arena, func);
            }

            if (arena.dataTypes[func] === EnumToken.ColorTokenType && options?.parseColor) {
                // the arguments of the color are checked: an invalid color is marked, it is not parsed
                checkColor(arena, func);
                parseColor(arena, func);
            }

            stack.pop();
            continue;
        }

        if (typ === EnumToken.AttrEndTokenType) {
            if (stack.length === 0 || arena.dataTypes[stack[stack.length - 1]] !== EnumToken.AttrStartTokenType) {
                // unbalanced
                const node: Token = stack[stack.length - 1] ?? t;

                errors?.push?.({
                    action: "drop",
                    message: `Unbalanced token ']'`,
                    node,
                    location: errorLocation(arena, node, options),
                });
                continue;
            }

            const attr: Token = stack[stack.length - 1];

            index = tokens.indexOf(attr);
            // inlined: arena.setSpanEnd(attr, arena.getSpanEnd(t))
            arena.setSpan(attr, arena.getSourceId(attr), arena.getSpanStart(attr), arena.getSpanEnd(t));

            tokens.splice(i, 1);
            arena.dataTypes[attr] = EnumToken.AttrTokenType;
            arena.setTokenList(attr, tokens.splice(index + 1, i - index - 1));

            i = index;
            stack.pop();
            continue;
        }

        if (typ === EnumToken.IdenTokenType) {
            if (arena.resolveString(arena.stringValue[t]) === "from" && i > 0) {
                const left: Token[] = [];
                const right: Token[] = [];

                let foundLeft: number = 0;
                let foundRight: number = 0;
                let k: number = i;
                let l: number = i;

                while (k > 0) {
                    if (
                        arena.dataTypes[tokens[k - 1]] === EnumToken.CommentTokenType ||
                        arena.dataTypes[tokens[k - 1]] === EnumToken.WhitespaceTokenType
                    ) {
                        left.push(tokens[--k]);
                        continue;
                    }

                    if (
                        arena.dataTypes[tokens[k - 1]] === EnumToken.IdenTokenType ||
                        arena.dataTypes[tokens[k - 1]] === EnumToken.DashedIdenTokenType
                    ) {
                        foundLeft++;
                        left.push(tokens[--k]);
                        continue;
                    }

                    break;
                }

                while (++l < tokens.length) {
                    if (
                        arena.dataTypes[tokens[l]] === EnumToken.CommentTokenType ||
                        arena.dataTypes[tokens[l]] === EnumToken.WhitespaceTokenType
                    ) {
                        right.push(tokens[l]);
                        continue;
                    }

                    if (
                        arena.dataTypes[tokens[l]] === EnumToken.IdenTokenType ||
                        arena.dataTypes[tokens[l]] === EnumToken.StringTokenType
                    ) {
                        foundRight++;
                        right.push(tokens[l]);
                        continue;
                    }

                    break;
                }

                if (foundLeft > 0 && foundRight === 1) {
                    // the tokens are read backward
                    left.reverse();

                    // the whitespace that precedes the names is kept: `1px a from b`
                    while (left.length > 0 && arena.dataTypes[left[0]] === EnumToken.WhitespaceTokenType) {
                        left.shift();
                        k++;
                    }

                    while (
                        left.length > 0 &&
                        arena.dataTypes[left[left.length - 1]] === EnumToken.WhitespaceTokenType
                    ) {
                        left.pop();
                    }

                    // composes selector: l = <ident>+, r = <ident> | <string> | null
                    const composes: Token = arena.createToken(EnumToken.ComposesSelectorNodeType);
                    let from: Token = 0;

                    for (const b of right) {
                        if (
                            from === 0 ||
                            arena.dataTypes[b] === EnumToken.IdenTokenType ||
                            arena.dataTypes[b] === EnumToken.StringTokenType
                        ) {
                            from = b;
                        }
                    }

                    // inlined: arena.setField(composes, TokenField.L, ...left)
                    arena.setTokenList(arena.fieldList(composes, TokenField.L), left);

                    if (from !== 0) {
                        // inlined: arena.setField(composes, TokenField.R, from)
                        arena.setTokenList(arena.fieldList(composes, TokenField.R), [from]);
                    }

                    // the whitespace and the token that follow are kept: `a from b 3`
                    while (arena.dataTypes[tokens[l - 1]] === EnumToken.WhitespaceTokenType) {
                        l--;
                    }

                    tokens.splice(k, l - k, composes);

                    i = k;
                    continue;
                }
            } else if (options?.parseColor && isValidColor(arena, t)) {
                parseColor(arena, t);
            }
        }

        if (
            typ === EnumToken.WhitespaceTokenType &&
            (i === 0 ||
                i + 1 === tokens.length ||
                arena.dataTypes[tokens[i + 1]] === EnumToken.CommaTokenType ||
                arena.dataTypes[tokens[i + 1]] === EnumToken.GteTokenType ||
                arena.dataTypes[tokens[i + 1]] === EnumToken.LteTokenType ||
                arena.dataTypes[tokens[i + 1]] === EnumToken.ColumnCombinatorTokenType ||
                (i > 0 && trimWhiteSpace.includes(arena.dataTypes[tokens[i - 1]])) ||
                (i > 0 &&
                    arena.dataTypes[tokens[i - 1]] === EnumToken.CommentTokenType &&
                    !isSeparatorAfterComment(arena, tokens, i - 1)))
        ) {
            tokens.splice(i--, 1);
            continue;
        }

        if (typ === EnumToken.ColonTokenType) {
            const next: EnumToken | undefined = i + 1 < tokens.length ? arena.dataTypes[tokens[i + 1]] : undefined;

            if (next != null) {
                // not reachable: the functions are not parsed yet, the colon and the name are merged above
                // if (next === EnumToken.FunctionTokenType) {
                //     arena.dataTypes[tokens[i + 1]] = EnumToken.PseudoClassFuncTokenType;
                // } else
                if (next === EnumToken.IdenTokenType) {
                    // inlined: arena.setStr(tokens[i + 1], ":" + arena.resolveString(arena.stringValue[tokens[i + 1]]))
                    arena.stringValue[tokens[i + 1]] = arena.internString(
                        ":" + arena.resolveString(arena.stringValue[tokens[i + 1]]),
                    );
                    arena.dataTypes[tokens[i + 1]] = EnumToken.PseudoClassTokenType;
                }

                if (/* next === EnumToken.FunctionTokenType || */ next === EnumToken.IdenTokenType) {
                    tokens.splice(i, 1);
                    i--;
                }
            }
        }

        if (typ === EnumToken.CommaTokenType) {
            if (i + 1 < tokens.length && arena.dataTypes[tokens[i + 1]] === EnumToken.WhitespaceTokenType) {
                tokens.splice(i + 1, 1);
            }

            // not reachable: the whitespace that precedes a comma is removed above
            // if (i > 0 && arena.dataTypes[tokens[i - 1]] === EnumToken.WhitespaceTokenType) {
            //     tokens.splice(i - 1, 1);
            //     i--;
            // }
        }
    }

    if (stack.length > 0) {
        const node: Token = stack[stack.length - 1];

        errors?.push?.({
            action: "drop",
            message: `Unbalanced token. Expecting '${arena.dataTypes[node] === EnumToken.AttrStartTokenType ? "]" : ")"}'`,
            node,
            location: errorLocation(arena, node, options),
        });
    }

    return tokens;
}
