import { eq, eqToken } from "../parser/utils/eq.ts";
import { hashRange } from "../parser/utils/codes.ts";
import { NodeRenderer, renderValue } from "../printer/render.ts";
import * as allFeatures from "./features/index.ts";
import type {
    AstNode,
    AstRule,
    ErrorDescription,
    MatchedSelector,
    MinifyFeature,
    MinifyFeatureOptions,
    OptimizedSelector,
    ParserOptions,
    RawSelectorTokens,
    RenderOptions,
    Token,
} from "../@types/index.d.ts";
import { EnumAstNodeStatus, EnumToken, MergeRulesEnum, Features, ParseMode } from "./types.ts";
import type { AstArena } from "./arena.ts";
import { StringBuilder, StringFlag, StringSource } from "./strings.ts";
import { escapeEnd, escapeEndInCodes, escapeEndInString, isFunction, isIdent, isIdentCodepoint, isIdentStart, isWhiteSpace } from "../syntax/syntax.ts";
import { FeatureWalkMode } from "./features/type.ts";
import { parseMode, resolveFeatures } from "../parser/feature-options.ts";
import { moveResult } from "./mixins/utils.ts";
import { trimArray } from "../validation/match.ts";
import { combinators } from "../syntax/constants.ts";
import { parseString } from "../parser/parse.ts";
import { equalsIgnoreCase } from "../parser/utils/text.ts";
import { ValueWalker } from "./walk.ts";

/**
 * a whitespace is not needed after these characters in a selector
 */
const notEndingWith: string[] = ["(", "["].concat(combinators);
/**
 * the minification features, by order of execution
 */
// @ts-ignore
const features: MinifyFeature[] = Object.values(allFeatures as Record<string, MinifyFeature>).sort(
    (a: MinifyFeature, b: MinifyFeature) => a.ordering - b.ordering,
) as MinifyFeature[];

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
export function minify(
    arena: AstArena,
    ast: AstNode,
    options: ParserOptions | MinifyFeatureOptions,
    recursive: boolean,
    errors?: ErrorDescription[],
    nestingContent?: boolean,
): AstNode;

/**
 * Apply minification rules to the ast tree
 * @param arena
 * @param ast
 * @param options
 * @param recursive
 * @param errors
 * @param nestingContent
 *
 * @param context
 * @private
 */
export function minify(
    arena: AstArena,
    ast: AstNode,
    options: ParserOptions | MinifyFeatureOptions = {},
    recursive: boolean = false,
    errors?: ErrorDescription[],
    nestingContent?: boolean,
    context: {
        [key: string]: any;
    } = {},
): AstNode {
    // the skip modes (see ParseMode.WHITE_SPACE): the ast is not minified, the tokens are written as they are in the
    // source. the mode of the options, or the mode of the parse that allocated the arena
    const mode: ParseMode =
        (options as ParserOptions).mode != null ? parseMode(options as ParserOptions) : arena.parseSettings.mode;

    if (mode & ParseMode.WHITE_SPACE) {
        return ast;
    }

    let preprocess: boolean = false;
    let postprocess: boolean = false;

    let { sourcemap, module, ...options2 } = options as ParserOptions;

    if (!((options2 as MinifyFeatureOptions).featureList != null)) {
        options2 = {
            features: Features.DEFAULT,
            featureList: [] as Function[],
            ...options2,
        } as MinifyFeatureOptions;

        // the deprecated options of the features set their flag, see FeaturesEnum
        const deprecations: ErrorDescription[] = resolveFeatures(options2);

        errors?.push(...deprecations);

        for (const feature of features) {
            feature.register(options2);
        }

        options2.featureList!.sort((a: MinifyFeature, b: MinifyFeature): number => a.ordering - b.ordering);
    }

    for (const feature of options2!.featureList as MinifyFeature[]) {
        if (feature.processMode & FeatureWalkMode.Pre) {
            preprocess = true;
        }

        if (feature.processMode & FeatureWalkMode.Post) {
            postprocess = true;
        }
    }

    // the optimized selectors are shared by the calls of the minification, see reduceRuleSelector()
    optimizedSelectors = context.optimizedSelectors ??= new Map<number | string, OptimizedSelector | null>();

    // the features report their errors: the colors that are invalid after the variables are inlined
    if (errors != null && context.errors == null) {
        context.errors = errors;
    }

    /**
     * run the features on every node of the tree
     * @param mode
     */
    const runFeatures = (mode: FeatureWalkMode): void => {
        // breadth first traversal
        const queue: AstNode[] = [ast];
        let node: AstNode;
        let typ: EnumToken;
        let replacement: AstNode | AstNode[] | null;

        for (let k = 0; k < queue.length; k++) {
            node = queue[k];
            typ = arena.dataTypes[node];

            if (typ === EnumToken.CommentTokenType || typ === EnumToken.CDOCOMMTokenType) {
                continue;
            }

            replacement = node;

            for (const feature of options2.featureList as MinifyFeature[]) {
                if ((feature.processMode & mode) === 0 || (feature.accept != null && !feature.accept.has(typ))) {
                    continue;
                }

                if (Array.isArray(replacement)) {
                    break;
                }

                // the prelude tokens of the rules whose selector has been rewritten are not parsed again:
                // the features and the renderer use the selector / prelude string

                const result = feature.run(
                    arena,
                    replacement,
                    options2,
                    arena.parents[node] === 0 ? ast : arena.parents[node],
                    context,
                    mode,
                );

                if (result != null) {
                    replacement = result;
                }
            }

            if (
                replacement != null &&
                (!Array.isArray(replacement) || replacement.length > 0) &&
                replacement != node &&
                arena.parents[node] !== 0
            ) {
                arena.replaceChild(node, ...(Array.isArray(replacement) ? replacement : [replacement]));
            }

            if (!Array.isArray(replacement) && arena.flags[replacement] & EnumAstNodeStatus.HasChildren) {
                for (let child = arena.firstChild[replacement]; child !== 0; child = arena.nextSibling[child]) {
                    queue.push(child);
                }
            }
        }

        for (const feature of options2.featureList as MinifyFeature[]) {
            if (feature.processMode & mode && "cleanup" in feature) {
                // @ts-ignore
                feature.cleanup(arena, ast, options2, context, mode);
            }
        }
    };

    if (preprocess) {
        runFeatures(FeatureWalkMode.Pre);
    }

    doMinify(arena, ast, options2, recursive, errors, nestingContent, context);

    if (postprocess) {
        runFeatures(FeatureWalkMode.Post);
    }

    return ast;
}

/**
 * `@apply --mixin()` is equivalent to `@apply --mixin`: a mixin applied without arguments is referenced by its name
 * https://drafts.csswg.org/css-mixins-1/#apply-rule
 * @param arena
 * @param node `@apply` rule
 */
function minifyApplyPrelude(arena: AstArena, node: AstNode): void {
    let reference: Token = arena.firstToken[node];

    while (
        reference !== 0 &&
        (arena.dataTypes[reference] === EnumToken.WhitespaceTokenType ||
            arena.dataTypes[reference] === EnumToken.CommentTokenType)
    ) {
        reference = arena.nextSibling[reference];
    }

    if (reference === 0 || arena.dataTypes[reference] !== EnumToken.CustomFunctionTokenType) {
        return;
    }

    // the comments and the whitespace are ignored: `@apply --mixin(/* comment */)` has no argument
    for (let token: Token = arena.firstToken[reference]; token !== 0; token = arena.nextSibling[token]) {
        if (
            arena.dataTypes[token] !== EnumToken.WhitespaceTokenType &&
            arena.dataTypes[token] !== EnumToken.CommentTokenType
        ) {
            return;
        }
    }

    const name: string = arena.resolveString(arena.stringValue[reference]);

    arena.setTokenList(node, [arena.createToken(EnumToken.DashedIdenTokenType, name)]);
    // inlined: arena.setValueString(node, name)
    arena.stringValue[node] = arena.internString(name);
}

/**
 * remove the redundant whitespace of a media query
 */
function transformAtRuleMediaPrelude(arena: AstArena, values: Token[]) {
    return { hasUpdates: false, values: trimArray(arena, values) };
}

/**
 * Minify at-rule media
 * - remove redundant tokens
 * - generate range queries
 *
 * @private
 * @param arena
 * @param tokens
 */
function minifyAtRuleMedia(arena: AstArena, tokens: Token[]): Token[] {
    let hasUpdates: boolean = false;

    const parts: Token[][] = [[]];

    for (const token of tokens) {
        if (arena.dataTypes[token] === EnumToken.CommaTokenType) {
            parts.push([]);
        } else {
            parts[parts.length - 1].push(token);
        }
    }

    const sections: Map<string, Token[]> = new Map();

    for (const values of parts) {
        if (sections.has("all")) {
            break;
        }

        const result = transformAtRuleMediaPrelude(arena, values);

        if (result.values.length === 0) {
            continue;
        }

        if (result.hasUpdates) {
            hasUpdates = true;
        }

        let key: string = "";

        for (const token of values) {
            key += renderValue(arena, token);
        }

        sections.set(key, result.values);
    }

    if (sections.has("all")) {
        tokens.length = 0;
    } else if (hasUpdates) {
        tokens.length = 0;
        let hasSection: boolean = false;

        for (const section of sections.values()) {
            if (hasSection) {
                tokens.push(arena.createToken(EnumToken.CommaTokenType));
            }

            for (const token of section) {
                tokens.push(token);
            }

            hasSection = true;
        }
    }

    // return ast;
    return tokens;
}

/**
 * Reduce selectors
 * @param acc
 * @param curr
 *
 * @private
 */
function reduce(acc: string[], curr: string[]): string[] {
    // trim :is()

    if (curr[0] === "&") {
        if (curr[1] === " " && !isIdent(curr[2]) && !isFunction(curr[2])) {
            const all = new Array(Math.max(curr.length - 2, 0));
            let write = 0;

            for (let read = 2; read < curr.length; read++) {
                all[write++] = curr[read];
            }

            curr.length = 0;
            for (let index = 0; index < write; index++) {
                curr[index] = all[index];
            }
        }
    }

    acc.push(curr.join(""));
    return acc;
}

/**
 * index of the parenthesis that closes the function of a selector part: `:not(.a)[b]`. -1 when it is not closed
 * @param part
 */
function functionEnd(part: string): number {
    let depth: number = 0;

    for (let i: number = part.indexOf("("); i !== -1 && i < part.length; i++) {
        switch (part.charCodeAt(i)) {
            case 0x5c:
                i++;
                break;

            case 0x28:
                depth++;
                break;

            case 0x29:
                if (--depth === 0) {
                    return i;
                }

                break;
        }
    }

    return -1;
}

/**
 * true if the selector part is `:is()`. the part may contain other selectors: `:is(.a,.b)[c]`
 * @param part
 */
function isIsFunction(part: string | null | undefined): boolean {
    return part != null && part.startsWith(":is(") && functionEnd(part) === part.length - 1;
}

/**
 * true if the selector part is a simple selector that can be moved into `:is()`: it is not a combinator, a whitespace
 * (descendant combinator), the nesting selector or a pseudo-element (a pseudo-element is not allowed in `:is()`)
 * @param part
 */
function isCompoundPart(part: string): boolean {
    return (
        part.trim() !== "" &&
        part !== "&" &&
        !combinators.includes(part) &&
        !part.startsWith("::") &&
        !/^:(before|after|first-line|first-letter)$/i.test(part)
    );
}

/**
 * the specificity of a complex selector, as a number: two selectors have the same specificity when the numbers are
 * equal. `&` is counted apart, its specificity is the specificity of the parent rule
 * @param selector
 */
function selectorSpecificity(selector: string): number {
    const codeAt = (index: number): number => selector.charCodeAt(index);
    const length: number = selector.length;
    let result: number = 0;
    let i: number = 0;

    // the index that follows a name
    const skipName = (position: number): number => {
        while (position < length && isIdentCodepoint(codeAt(position))) {
            position = codeAt(position) === 0x5c ? escapeEnd(codeAt, position) + 1 : position + 1;
        }

        return position;
    };

    while (i < length) {
        const code: number = codeAt(i);

        // #
        if (code === 0x23) {
            result += SPECIFICITY_ID;
            i = skipName(i + 1);
        }
        // .
        else if (code === 0x2e) {
            result += SPECIFICITY_CLASS;
            i = skipName(i + 1);
        }
        // [
        else if (code === 0x5b) {
            let quote: number = 0;

            result += SPECIFICITY_CLASS;

            while (++i < length && (quote !== 0 || codeAt(i) !== 0x5d)) {
                if (codeAt(i) === 0x5c) {
                    i++;
                } else if (quote !== 0) {
                    quote = codeAt(i) === quote ? 0 : quote;
                } else if (codeAt(i) === 0x22 || codeAt(i) === 0x27) {
                    quote = codeAt(i);
                }
            }

            i++;
        }
        // &
        else if (code === 0x26) {
            result += SPECIFICITY_NESTING;
            i++;
        }
        // :
        else if (code === 0x3a) {
            const element: boolean = codeAt(i + 1) === 0x3a;
            const start: number = element ? i + 2 : i + 1;

            i = skipName(start);

            const name: string = selector.slice(start, i).toLowerCase();
            let args: string = "";

            if (codeAt(i) === 0x28) {
                const end: number = functionEnd(selector.slice(i));

                args = end === -1 ? selector.slice(i + 1) : selector.slice(i + 1, i + end);
                i = end === -1 ? length : i + end + 1;
            }

            if (name === "where") {
                continue;
            }

            if (element || /^(before|after|first-line|first-letter)$/.test(name)) {
                result += SPECIFICITY_TYPE;
            } else if (!/^(is|not|has|matches|-webkit-any|-moz-any)$/.test(name)) {
                result += SPECIFICITY_CLASS;

                if (/^nth-(last-)?child$/.test(name)) {
                    // `:nth-child(2n of .a)`
                    args = args.match(/\sof\s+(.*)$/is)?.[1] ?? "";
                } else if (!/^host(-context)?$/.test(name)) {
                    args = "";
                }
            }

            // the most specific argument
            if (args !== "" && name !== "part") {
                result += splitRule(args).reduce(
                    (acc: number, curr: string[]): number => Math.max(acc, selectorSpecificity(curr.join(""))),
                    0,
                );
            }
        }
        // a type selector
        else if (isIdentCodepoint(code)) {
            i = skipName(i);

            // `svg|a`: the namespace is not a type selector
            if (codeAt(i) !== 0x7c || codeAt(i + 1) === 0x7c) {
                result += SPECIFICITY_TYPE;
            }
        } else {
            i++;
        }
    }

    return result;
}

/**
 * the specificity of a type selector or a pseudo element
 */
const SPECIFICITY_TYPE: number = 1;
/**
 * the specificity of a class, an attribute or a pseudo class
 */
const SPECIFICITY_CLASS: number = 0x400;
/**
 * the specificity of an id
 */
const SPECIFICITY_ID: number = 0x100000;
/**
 * the flag of a selector that contains `&`: its specificity depends on the parent rule
 */
const SPECIFICITY_NESTING: number = 0x40000000;

/**
 * true if the selectors have the same specificity. the specificity of `:is()` is the specificity of its most specific
 * argument: `.a:is(#b,.c)` is not `.a#b,.a.c`, the specificity of `.a.c` is lower
 * @param selectors
 */
function hasSameSpecificity(selectors: string[]): boolean {
    if (selectors.length < 2) {
        return true;
    }

    const specificity: number = selectorSpecificity(selectors[0]);

    return selectors.every(
        (selector: string, index: number): boolean => index === 0 || selectorSpecificity(selector) === specificity,
    );
}

/**
 * factor the common prefix of the selectors of a rule into `:is()`. the selectors are relative to the common prefix,
 * see {@link optimizeSelector}: `["&"]` is the prefix itself, `["&", ".a"]` is a compound selector (`.foo.a`),
 * `["&", " ", ".a"]` a descendant selector (`.foo .a`) and `[">", ".a"]` a child selector (`.foo>.a`).
 *
 * - `.foo.a,.foo.b` -> `.foo:is(.a,.b)`
 * - `.foo .a,.foo .b` -> `.foo :is(.a,.b)`, `.foo>.a,.foo>.b` -> `.foo>:is(.a,.b)`
 *
 * the selectors are factored only when the suffixes are compound selectors joined to the prefix with the same
 * combinator: `.foo .a .b,.foo .c` is not `.foo :is(.a .b,.c)`, and have the same specificity. null when
 * the selectors cannot be factored, or when the result is not shorter than the selector
 * @param optimized
 * @param length the length of the selector
 */
function factorSelector(optimized: OptimizedSelector, length: number): string | null {
    const prefix: string[] = optimized.optimized;

    if (
        prefix.length === 0 ||
        !prefix.every((part: string): boolean => part === " " || isCompoundPart(part) || combinators.includes(part))
    ) {
        return null;
    }

    let combinator: string | null = null;
    const members: string[] = [];

    for (const selector of optimized.selector) {
        // the parts that follow the prefix. the whitespace around the combinators is removed
        const suffix: string[] = (selector[0] === "&" ? selector.slice(1) : selector).filter(
            (part: string, index: number, parts: string[]): boolean =>
                part.trim() !== "" ||
                (!combinators.includes(parts[index - 1]) && !combinators.includes(parts[index + 1])),
        );

        // the prefix itself
        if (suffix.length === 0) {
            if (combinator != null && combinator !== "") {
                return null;
            }

            combinator = "";
            members.push("*");
            continue;
        }

        // the combinator that joins the suffix to the prefix. "" for a compound selector
        const current: string = suffix[0].trim() === "" ? " " : combinators.includes(suffix[0]) ? suffix[0] : "";
        const compound: string[] = current === "" ? suffix : suffix.slice(1);

        if (
            (combinator != null && combinator !== current) ||
            current === "|" ||
            compound.length === 0 ||
            !compound.every(isCompoundPart)
        ) {
            return null;
        }

        combinator = current;
        // `.a.b,.a:is(c,d)` is `.a:is(.b,c,d)`
        members.push(
            compound.length === 1 && isIsFunction(compound[0]) ? compound[0].slice(4, -1) : compound.join(""),
        );
    }

    const result: string = prefix.join("") + combinator + ":is(" + members.join(",") + ")";

    return result.length < length && hasSameSpecificity(members) ? result : null;
}

/**
 * Apply minification rules to the ast tree
 * @param arena
 * @param ast
 * @param options
 * @param recursive
 * @param errors
 * @param nestingContent
 * @param context
 *
 * @private
 */
/**
 * Merge the adjacent rules without minifying the ast: `minify: false` with {@link ParserOptions.mergeRules}. The style
 * rules that have the same selector, the keyframes rules that have the same selector, the at-rules that have the same
 * name and prelude (not `@font-face`) and, depending on `mergeRules`, the rules that share declarations are merged. Of
 * the `@keyframes` that have the same name, the last one is kept. The other minifications are not applied
 * @param arena
 * @param ast
 * @param options
 *
 * @private
 */
export function mergeRules(arena: AstArena, ast: AstNode, options: ParserOptions): AstNode {
    return doMinify(arena, ast, {
            ...options,
            // the rules are not nested
            features: ((options.features ?? Features.DEFAULT) | Features.EXPAND_NESTING_RULES) & ~Features.OPTIMIZE_SELECTORS,
        }, true, undefined, false, {
        mergeOnly: true,
    });
}

/**
 * minify a node and its children, see {@link minify}
 */
function doMinify(
    arena: AstArena,
    ast: AstNode,
    options: ParserOptions = {},
    recursive: boolean = false,
    errors?: ErrorDescription[],
    nestingContent?: boolean,
    context: {
        [key: string]: any;
    } = {},
): AstNode {
    if (!("nodes" in context)) {
        context.nodes = <Set<AstNode>>new Set();
    }

    if (context.nodes.has(ast)) {
        return ast;
    }

    context.nodes.add(ast);

    if (arena.flags[ast] & EnumAstNodeStatus.HasChildren && arena.firstChild[ast] !== 0) {
        const reducer = reduce.bind(ast);
        // the rules are nested unless the nested rules are expanded
        const nestingRules: boolean = ((options.features ?? Features.DEFAULT) & Features.EXPAND_NESTING_RULES) === 0;

        if (!nestingContent) {
            nestingContent = nestingRules && arena.dataTypes[ast] === EnumToken.RuleNodeType;
        }

        // the children list is modified while it is visited: every branch sets the next child to visit
        let cursor: AstNode = arena.firstChild[ast];
        let previous: AstNode | null = null;
        let node: AstNode | null = null;
        let nodeType: EnumToken;
        let previousType: EnumToken | null;

        // the rules that follow a rule and have its declarations, see appendToRun(): their selectors, by rule
        const runs: Map<AstNode, number[]> = (context.runs ??= new Map<AstNode, number[]>());

        // the rules whose selector is reduced, visited again after a run ends: the selector is not reduced again, a
        // rule is not wrapped twice (see wrapNodes())
        const reduced: Set<AstNode> = (context.reduced ??= new Set<AstNode>());

        while (cursor !== 0 || (previous != null && runs.has(previous))) {
            // the last rules are a run: the run ends, its first rule is visited again
            if (cursor === 0) {
                const target: AstNode = previous as AstNode;

                flushRun(arena, target, runs, options);
                previous = arena.previousSibling[target] || null;
                cursor = target;
                continue;
            }

            if (arena.dataTypes[cursor] === EnumToken.CommentNodeType) {
                cursor = arena.nextSibling[cursor];
                continue;
            }

            while (previous != null && arena.dataTypes[previous] === EnumToken.CommentNodeType) {
                previous = arena.previousSibling[previous] || null;
            }

            node = cursor;
            nodeType = arena.dataTypes[node];
            previousType = previous == null ? null : arena.dataTypes[previous];

            // the run of the previous rule ends unless the node may join it, see appendToRun()
            // the nesting may wrap the rules: the run ends first
            if (
                previous != null &&
                runs.has(previous) &&
                (!mayJoinRun(arena, previous, node, options) ||
                    (nestingRules && mayMatchSelectors(arena, previous as AstRule, node as AstRule)))
            ) {
                // the run ends, its first rule is visited again like a merged rule (see diff())
                const target: AstNode = previous;

                flushRun(arena, target, runs, options);
                previous = arena.previousSibling[target] || null;
                cursor = target;
                continue;
            }

            if (nodeType === EnumToken.AtRuleNodeType) {
                const nam: string = arena.resolveString(arena.name[node]);

                if (nam === "font-face") {
                    cursor = arena.nextSibling[node];
                    continue;
                }

                // there is no early return: the result that precedes the conditional rules is moved after them.
                // the conditional rules are never removed
                if (!context.mergeOnly && equalsIgnoreCase(nam, "function")) {
                    moveResult(arena, node);
                }
            }

            if (nodeType === EnumToken.KeyframesAtRuleNodeType) {
                if (
                    previousType === EnumToken.KeyframesAtRuleNodeType &&
                    arena.name[node] === arena.name[previous as AstNode] &&
                    arena.stringValue[node] === arena.stringValue[previous as AstNode]
                ) {
                    // the previous keyframes are dropped, the node is visited again
                    const previousNode: AstNode = arena.previousSibling[previous as AstNode];

                    cursor = arena.nextSibling[previous as AstNode];
                    arena.detach(previous as AstNode);
                    previous = previousNode || null;

                    continue;
                }
            } else if (nodeType === EnumToken.KeyframesRuleNodeType) {
                if (
                    previousType === EnumToken.KeyframesRuleNodeType &&
                    arena.name[node] === arena.name[previous as AstNode]
                ) {
                    // do not merge keyframes
                    // https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@keyframes#resolving_duplicates
                    arena.moveChildren(node, previous as AstNode);
                    options.cache?.delete(previous as AstNode);
                    arena.detach(node);
                    cursor = arena.nextSibling[previous as AstNode];

                    continue;
                }

                // merge only (see mergeRules()): the declarations are not removed
                let k: AstNode = context.mergeOnly ? 0 : arena.firstChild[node];

                while (k !== 0) {
                    const next: AstNode = arena.nextSibling[k];

                    if (arena.dataTypes[k] === EnumToken.DeclarationNodeType) {
                        let l: Token = arena.lastToken[k];

                        while (l !== 0) {
                            if (arena.dataTypes[l] === EnumToken.ImportantTokenType) {
                                arena.detach(k);
                                break;
                            }

                            if (
                                arena.dataTypes[l] === EnumToken.WhitespaceTokenType ||
                                arena.dataTypes[l] === EnumToken.CommentTokenType
                            ) {
                                l = arena.previousSibling[l];
                                continue;
                            }

                            break;
                        }
                    }

                    k = next;
                }
            } else if (nodeType === EnumToken.AtRuleNodeType) {
                const nam: string = arena.resolveString(arena.name[node]);
                const tokens: Token[] | null = arena.firstToken[node] === 0 ? null : arena.tokens(node);
                const renderPrelude = (acc: string, curr: Token, index: number, arr: Token[]): string =>
                    acc +
                    (arena.dataTypes[curr] === EnumToken.CommentTokenType ||
                    (arena.dataTypes[curr] === EnumToken.WhitespaceTokenType &&
                        // inlined: arena.typeOf(arr[index + 1])
                        arena.dataTypes[arr[index + 1]] === EnumToken.CommentTokenType &&
                        // inlined: arena.typeOf(arr[index + 2])
                        (index + 3 < arr.length || arena.dataTypes[arr[index + 2]] === EnumToken.WhitespaceTokenType))
                        ? ""
                        : renderValue(arena, curr));

                if (context.mergeOnly) {
                    // merge only (see mergeRules()): the preludes are not minified
                } else if (nam === "apply") {
                    // `@apply --mixin()` is equivalent to `@apply --mixin`
                    minifyApplyPrelude(arena, node);
                } else if (nam === "media") {
                    if (tokens != null) {
                        const slice = tokens.slice();
                        minifyAtRuleMedia(arena, slice);

                        if (slice.length !== tokens.length) {
                            arena.setTokenList(node, slice);
                            // inlined: arena.setValueString(node, slice.reduce(renderPrelude, ""))
                            arena.stringValue[node] = arena.internString(slice.reduce(renderPrelude, ""));
                        }
                    }

                    if (
                        arena.stringEquals(arena.stringValue[node], "all") ||
                        arena.stringEquals(arena.stringValue[node], "")
                    ) {
                        // the node is replaced by its children
                        cursor = arena.firstChild[node] || arena.nextSibling[node];
                        arena.moveChildren(node, ast, node);
                        arena.detach(node);
                        continue;
                    }
                } else if (nam === "import" && tokens != null) {
                    let l: number = 0;
                    let token: Token;

                    for (; l < tokens.length; l++) {
                        token = tokens[l];

                        if (
                            arena.dataTypes[token] === EnumToken.ParensTokenType ||
                            arena.dataTypes[token] === EnumToken.MediaQueryConditionTokenType ||
                            (arena.dataTypes[token] === EnumToken.IdenTokenType &&
                                "layer" !== arena.resolveString(arena.stringValue[token]))
                        ) {
                            break;
                        }
                    }

                    if (l < tokens.length) {
                        const slice = tokens.slice(l) as Token[];

                        tokens.splice(l, slice.length, ...minifyAtRuleMedia(arena, slice));
                        arena.setTokenList(node, tokens);
                        // inlined: arena.setValueString(node, trimArray(arena, tokens).reduce(renderPrelude, ""))
                        arena.stringValue[node] = arena.internString(
                            trimArray(arena, tokens).reduce(renderPrelude, ""),
                        );
                    }
                }

                if (
                    arena.dataTypes[ast] === nodeType &&
                    arena.name[ast] === arena.name[node] &&
                    arena.stringValue[ast] === arena.stringValue[node] &&
                    // the at-rules handled above are not replaced when the ast is minified
                    (context.mergeOnly || (nam !== "apply" && nam !== "media" && !(nam === "import" && tokens != null)))
                ) {
                    // the node is replaced by its children
                    cursor = arena.firstChild[node] || arena.nextSibling[node];
                    arena.moveChildren(node, ast, node);
                    arena.detach(node);
                    continue;
                }

                if (
                    previousType === EnumToken.AtRuleNodeType &&
                    nam !== "font-face" &&
                    arena.name[previous as AstNode] === arena.name[node] &&
                    arena.stringValue[previous as AstNode] === arena.stringValue[node]
                ) {
                    if (arena.flags[node] & EnumAstNodeStatus.HasChildren) {
                        arena.moveChildren(node, previous as AstNode);
                        options.cache?.delete(previous as AstNode);

                        if (!hasDeclaration(arena, previous as AstNode)) {
                            context.nodes.delete(previous);
                            doMinify(arena, previous as AstNode, options, recursive, errors, nestingContent, context);
                        }
                    }

                    cursor = arena.nextSibling[node];
                    arena.detach(node);
                    continue;
                }

                if (arena.flags[node] & EnumAstNodeStatus.HasChildren) {
                    doMinify(arena, node, options, recursive, errors, nestingContent, context);
                }

                previous = node;
                cursor = arena.nextSibling[node];
                continue;
            } else if (nodeType === EnumToken.RuleNodeType && !reduced.has(node)) {
                // a single selector that does not end with a combinator is not reduced (see isSimpleSelector()): the
                // selector is not read. the nesting reads the reduced selectors: OPTIMIZE_SELECTORS only applies without it
                if (
                    ((options.features ?? Features.DEFAULT) & Features.OPTIMIZE_SELECTORS || nestingRules) &&
                    !isSimpleSelector(arena, arena.name[node])
                ) {
                    reduceRuleSelector(arena, node);
                }

                let wrapper: AstRule | null = null;
                let match;

                if (nestingRules) {
                    // the rules that apply a mixin are not merged
                    if (
                        previousType === EnumToken.RuleNodeType &&
                        !hasAtRuleStatement(arena, previous as AstNode) &&
                        !hasAtRuleStatement(arena, node)
                    ) {
                        if (!isSimpleSelector(arena, arena.name[previous as AstNode])) {
                            reduceRuleSelector(arena, previous as AstNode);
                        }

                        // the selectors are split when their first parts are equal: they do not match otherwise
                        if (mayMatchSelectors(arena, previous as AstNode, node)) {
                            match = matchSelectors(rawSelector(arena, previous as AstNode), rawSelector(arena, node));

                            if (match != null) {
                                wrapper = wrapNodes(arena, previous as AstNode, node, match, reducer);
                                // the wrapper can be a node that was minified: it is minified again, its size is
                                // computed again
                                context.nodes.delete(wrapper);
                                options.cache?.delete(wrapper);
                            }
                        }
                    }

                    if (wrapper != null) {
                        // wrap the following rules that match the wrapper selector
                        let nextNode: AstNode = arena.nextSibling[wrapper];

                        while (
                            nextNode !== 0 &&
                            arena.dataTypes[nextNode] === EnumToken.RuleNodeType &&
                            !hasAtRuleStatement(arena, nextNode)
                        ) {
                            if (!isSimpleSelector(arena, arena.name[nextNode])) {
                                reduceRuleSelector(arena, nextNode);
                            }

                            // the selector is split when its first part matches the wrapper selector
                            match = mayMatchSelectors(arena, wrapper, nextNode)
                                ? matchSelectors(rawSelector(arena, wrapper), rawSelector(arena, nextNode))
                                : null;

                            if (match == null) {
                                break;
                            }

                            wrapper = wrapNodes(arena, wrapper, nextNode, match, reducer);
                            context.nodes.delete(wrapper);
                            options.cache?.delete(wrapper);
                            nextNode = arena.nextSibling[wrapper];
                        }

                        previous = wrapper;
                        cursor = arena.nextSibling[wrapper];
                        reduced.add(wrapper);
                        doMinify(arena, wrapper, options, recursive, errors, nestingContent, context);
                        continue;
                    } else if (
                        arena.optimized.get(node) != null &&
                        arena.optimized.get(node)!.match &&
                        arena.optimized.get(node)!.selector.length > 1
                    ) {
                        const optimized: OptimizedSelector = arena.optimized.get(node) as OptimizedSelector;

                        wrapper = arena.cloneNode(node);
                        arena.optimized.set(wrapper, arena.optimized.get(node));

                        // inlined: arena.setSelector(wrapper, optimized.optimized.join(""))
                        arena.name[wrapper] = arena.internString(optimized.optimized.join(""));
                        arena.raw.set(wrapper, [optimized.optimized.slice()]);
                        // inlined: arena.setTokens(wrapper)
                        arena.setTokenList(wrapper, []);

                        // inlined: arena.setSelector(node, optimized.selector.reduce(reducer, []).join(","))
                        arena.name[node] = arena.internString(optimized.selector.reduce(reducer, []).join(","));
                        arena.raw.set(node, optimized.selector.slice());
                        // inlined: arena.setTokens(node)
                        arena.setTokenList(node, []);

                        // the wrapper takes the place of the node
                        arena.insertBefore(node, wrapper);
                        arena.appendChild(wrapper, node);
                        reduced.add(wrapper);
                        node = wrapper as AstRule;
                        nodeType = EnumToken.RuleNodeType;
                    } else if (arena.optimized.get(node)?.reducible) {
                        const optimized: OptimizedSelector = arena.optimized.get(node) as OptimizedSelector;

                        if (optimized.optimized.length === 1) {
                            const sel1 =
                                optimized.optimized[0] +
                                ":is(" +
                                optimized.selector.reduce(reducer, []).join(",") +
                                ")";
                            const sel2 = optimized.selector.reduce(
                                (acc: string, curr: string[]) =>
                                    (acc.length > 0 ? acc + "," : "") + optimized.optimized[0] + curr.join(""),
                                "",
                            );

                            // inlined: arena.setSelector(node, sel1.length < sel2.length ? sel1 : sel2)
                            arena.name[node] = arena.internString(
                                sel1.length < sel2.length && hasSameSpecificity(optimized.selector.map((parts: string[]): string => parts.join("")))
                                    ? sel1
                                    : sel2,
                            );
                            // inlined: arena.setTokens(node)
                            arena.setTokenList(node, []);
                        } else if (optimized.optimized.length === 0) {
                            const testIdent = /^[a-zA-Z]/;
                            // inlined: arena.setSelector(node, optimized.selector.reduce((acc: string, curr: string[]) => (acc.length > 0 ? acc + "," : "") + (nestingContent && testIdent.test(curr[0]) ? "& " : "") + curr.join(""), ""))
                            arena.name[node] = arena.internString(
                                optimized.selector.reduce(
                                    (acc: string, curr: string[]) =>
                                        (acc.length > 0 ? acc + "," : "") +
                                        (nestingContent && testIdent.test(curr[0]) ? "& " : "") +
                                        curr.join(""),
                                    "",
                                ),
                            );
                            // inlined: arena.setTokens(node)
                            arena.setTokenList(node, []);
                        }
                    }
                } else if (arena.optimized.get(node)?.match) {
                    const sel: string | null = factorSelector(
                        arena.optimized.get(node) as OptimizedSelector,
                        arena.stringLength(arena.name[node]),
                    );

                    if (sel != null) {
                        // inlined: arena.setSelector(node, sel)
                        arena.name[node] = arena.internString(sel);
                        // inlined: arena.setTokens(node)
                        arena.setTokenList(node, []);
                    }
                } else if (arena.optimized.get(node)?.reducible) {
                    const optimized: OptimizedSelector = arena.optimized.get(node) as OptimizedSelector;

                    if (optimized.optimized.length === 1) {
                        const sel1 =
                            optimized.optimized[0] + ":is(" + optimized.selector.reduce(reducer, []).join(",") + ")";
                        const sel2 = optimized.selector.reduce(
                            (acc: string, curr: string[]) =>
                                (acc.length > 0 ? acc + "," : "") + optimized.optimized[0] + curr.join(""),
                            "",
                        );

                        // inlined: arena.setSelector(node, sel1.length < sel2.length ? sel1 : sel2)
                        arena.name[node] = arena.internString(
                                sel1.length < sel2.length && hasSameSpecificity(optimized.selector.map((parts: string[]): string => parts.join("")))
                                    ? sel1
                                    : sel2,
                            );
                        // inlined: arena.setTokens(node)
                        arena.setTokenList(node, []);
                    } else if (optimized.optimized.length === 0) {
                        const testIdent = /^[a-zA-Z]/;
                        // inlined: arena.setSelector(node, optimized.selector.reduce((acc: string, curr: string[]) => (acc.length > 0 ? acc + "," : "") + (nestingContent && testIdent.test(curr[0]) ? "& " : "") + curr.join(""), ""))
                        arena.name[node] = arena.internString(
                            optimized.selector.reduce(
                                (acc: string, curr: string[]) =>
                                    (acc.length > 0 ? acc + "," : "") +
                                    (nestingContent && testIdent.test(curr[0]) ? "& " : "") +
                                    curr.join(""),
                                "",
                            ),
                        );
                        // inlined: arena.setTokens(node)
                        arena.setTokenList(node, []);
                    }
                } else if ((arena.optimized.get(node)?.optimized.length as number) > 0) {
                    const optimized: OptimizedSelector = arena.optimized.get(node) as OptimizedSelector;
                    const sel = optimized.optimized.join("");

                    if (sel.length < arena.resolveString(arena.name[node]).length) {
                        // inlined: arena.setSelector(node, sel)
                        arena.name[node] = arena.internString(sel);
                        arena.raw.set(node, [optimized.optimized.slice()]);
                        // inlined: arena.setTokens(node)
                        arena.setTokenList(node, []);
                    }
                }

                doMinify(arena, node, options, recursive, errors, nestingContent, context);
            }

            // the node joins the run of the previous rule, or the run ends: the previous rule is not merged with its
            // selector, the other rules of the run are not in it yet
            if (previous != null && runs.has(previous)) {
                if (mayJoinRun(arena, previous, node, options) && sameDeclarations(arena, previous, node)) {
                    cursor = arena.nextSibling[node];
                    appendToRun(arena, previous, node, runs, options);
                    continue;
                }

                // the node is not reduced when it is visited again
                const target: AstNode = previous;

                reduced.add(node);
                flushRun(arena, target, runs, options);
                previous = arena.previousSibling[target] || null;
                cursor = target;
                continue;
            }

            if (previous != null) {
                previousType = arena.dataTypes[previous];

                if (
                    arena.flags[previous] & EnumAstNodeStatus.HasChildren &&
                    arena.flags[node] & EnumAstNodeStatus.HasChildren
                ) {
                    if (previousType === nodeType) {
                        let shouldMerge: boolean = true;
                        let k: AstNode = arena.lastChild[previous];

                        while (k !== 0) {
                            if (arena.dataTypes[k] === EnumToken.CommentNodeType) {
                                k = arena.previousSibling[k];
                                continue;
                            }

                            shouldMerge = arena.dataTypes[k] === EnumToken.DeclarationNodeType;
                            break;
                        }

                        // the rules that apply a mixin are not merged
                        if (
                            shouldMerge &&
                            (nodeType !== EnumToken.RuleNodeType ||
                                (!hasAtRuleStatement(arena, previous as AstNode) && !hasAtRuleStatement(arena, node)))
                        ) {
                            if (
                                ((nodeType === EnumToken.RuleNodeType ||
                                    nodeType === EnumToken.KeyframesRuleNodeType) &&
                                    arena.name[node] === arena.name[previous]) ||
                                ((nodeType as EnumToken) === EnumToken.AtRuleNodeType &&
                                    arena.resolveString(arena.name[node]) !== "font-face" &&
                                    arena.name[node] === arena.name[previous])
                            ) {
                                arena.moveChildren(previous, node, arena.firstChild[node]);
                                options.cache?.delete(node);

                                doMinify(arena, node, options, recursive, errors, nestingContent, context);

                                arena.detach(previous);
                                previous = node;
                                cursor = arena.nextSibling[node];

                                continue;
                            } else if (
                                options.mergeRules !== false &&
                                options.mergeRules !== MergeRulesEnum.None &&
                                nodeType === previousType &&
                                (nodeType === EnumToken.KeyframesRuleNodeType || nodeType === EnumToken.RuleNodeType)
                            ) {
                                // a rule that has the declarations of the previous rule joins its run: the rules
                                // are merged once, when the run ends. merging the rules one after the other is
                                // quadratic, the merged selector grows with each merge
                                if (mayJoinRun(arena, previous, node, options) && sameDeclarations(arena, previous, node)) {
                                    cursor = arena.nextSibling[node];
                                    appendToRun(arena, previous, node, runs, options);
                                    continue;
                                }

                                const intersect = diff(arena, previous, node, options, context);

                                if (intersect != null) {
                                    // the shared declarations precede both rules: [result, node1, node2]. the rules keep
                                    // their order, the declarations they still have override each other in the same
                                    // order: `.a{color:red;width:3px}.b{color:blue;width:3px}` is
                                    // `.a,.b{width:3px}.a{color:red}.b{color:blue}`
                                    const { node1, node2, result } = intersect;
                                    const keep1: boolean = arena.firstChild[node1] !== 0;
                                    const keep2: boolean = arena.firstChild[node2] !== 0;

                                    if (result != null) {
                                        arena.insertBefore(node1, result);
                                    }

                                    if (!keep2) {
                                        arena.detach(node2);
                                    }

                                    if (!keep1) {
                                        arena.detach(node1);
                                    }

                                    // the result is visited again: it is compared with the node that precedes it, then
                                    // node1 and node2 are compared with the result and with node1
                                    node = result == null ? null : arena.previousSibling[result] || null;
                                    previous = result;
                                }
                            }
                        }
                    }

                    if (recursive && previous != null && previous !== node) {
                        if (!hasDeclaration(arena, previous)) {
                            doMinify(arena, previous, options, recursive, errors, nestingContent, context);
                        }
                    }
                }
            }

            if (
                !nestingContent &&
                !context.mergeOnly &&
                previous != null &&
                arena.dataTypes[previous] === EnumToken.RuleNodeType &&
                arena.stringIndexOf(arena.name[previous], 0x26) !== -1
            ) {
                fixSelector(arena, previous);
            }

            previous = node;
            cursor = node == null ? arena.firstChild[ast] : arena.nextSibling[node];
        }

        if (recursive && node != null && arena.flags[node] & EnumAstNodeStatus.HasChildren) {
            if (arena.dataTypes[node] === EnumToken.KeyframesAtRuleNodeType || !hasDeclarationChild(arena, node)) {
                if (
                    !(
                        arena.dataTypes[node] === EnumToken.AtRuleNodeType &&
                        arena.resolveString(arena.name[node]) !== "font-face"
                    )
                ) {
                    doMinify(arena, node, options, recursive, errors, nestingContent, context);
                }
            }
        }

        if (
            !nestingContent &&
            !context.mergeOnly &&
            node != null &&
            arena.dataTypes[node] === EnumToken.RuleNodeType &&
            arena.stringIndexOf(arena.name[node], 0x26) !== -1
        ) {
            fixSelector(arena, node);
        }
    }

    return ast;
}

/**
 * Check if the first non comment child is a declaration
 * @param arena
 * @param node
 *
 * @private
 */
function hasDeclaration(arena: AstArena, node: AstNode): boolean {
    for (let child = arena.firstChild[node]; child !== 0; child = arena.nextSibling[child]) {
        if (arena.dataTypes[child] === EnumToken.CommentNodeType) {
            continue;
        }

        return arena.dataTypes[child] === EnumToken.DeclarationNodeType;
    }

    return true;
}

/**
 * Check if the node has a declaration child
 * @param arena
 * @param node
 *
 * @private
 */
function hasDeclarationChild(arena: AstArena, node: AstNode): boolean {
    for (let child = arena.firstChild[node]; child !== 0; child = arena.nextSibling[child]) {
        if (arena.dataTypes[child] === EnumToken.DeclarationNodeType) {
            return true;
        }
    }

    return false;
}

/**
 * the selectors `:is()` is replaced by, when it is the last part of a selector: `a:is(.b,.c)` is `a.b,a.c`. null when
 * they do not match the same elements:
 *
 * - a complex selector is not relative to the part that precedes `:is()`: `.a:is(.b .c)` is not `.a.b .c`
 * - a type selector must be the first part of a compound selector: `.a:is(b)` is not `.ab`, `&b` is not valid
 * - in a nested rule, `& ` is added before a selector that does not contain `&`: `:is(&.b,.c)` is not `&.b,.c`
 * - the selectors have the same specificity, see {@link hasSameSpecificity}
 * @param part the parts that precede `:is()`
 * @param rules the selectors of `:is()`
 * @param nested the selector is the selector of a nested rule
 */
function expandIs(part: string[], rules: string[][], nested: boolean): string[][] | null {
    const last: string | undefined = part.at(-1);
    const isCompound = (rule: string[]): boolean =>
        rule.every((token: string): boolean => token !== " " && !combinators.includes(token));

    if (!hasSameSpecificity(rules.map((rule: string[]): string => rule.join("")))) {
        return null;
    }

    if (last === undefined) {
        const count: number = nested ? rules.filter((rule: string[]): boolean => rule.join("").includes("&")).length : 0;

        return !nested || (count === 0 ? rules.every(isCompound) : count === rules.length) ? rules : null;
    }

    if (!rules.every(isCompound)) {
        return null;
    }

    if (last === " " || combinators.includes(last)) {
        return rules.map((rule: string[]): string[] => part.concat(rule));
    }

    return rules.every((rule: string[]): boolean => rule.length > 0 && ".#[:&".includes(rule[0].charAt(0)))
        ? rules.map((rule: string[]): string[] => part.concat(last === "&" && rule[0] === "&" ? rule.slice(1) : rule))
        : null;
}

/**
 * true if a part of the selector that is not the first part contains `&`: `.a &`, `&.a:not(&.b)`. `&` is the parent of
 * the rule: the parts of the selector cannot be moved into the selector of another rule. `.a &,.a .b` is not
 * `.a{&,.b}`
 * @param selector
 * @param start index of the first part tested
 */
function hasNestingSelector(selector: string[], start: number): boolean {
    for (let i: number = start; i < selector.length; i++) {
        const code: number = selector[i].charCodeAt(0);

        // `&` is a part, or it is in the arguments of a function: `:not(&)`
        if ((code === 0x26 && i > 0) || (code === 0x3a && selector[i].includes("&"))) {
            return true;
        }
    }

    return false;
}

/**
 * true if the rule is nested in a rule, directly or in an at-rule
 * @param arena
 * @param node
 */
function isNestedRule(arena: AstArena, node: AstNode): boolean {
    let parent: AstNode = arena.parents[node];

    while (arena.dataTypes[parent] === EnumToken.AtRuleNodeType) {
        parent = arena.parents[parent];
    }

    return arena.dataTypes[parent] === EnumToken.RuleNodeType;
}

/**
 * Optimize a single selector that does not end with `:is()`.
 * do not inline it in {@link optimizeSelector}: V8 (node 26+) deoptimizes the function in a loop, which is slower
 * @param current
 *
 * @private
 */
function optimizeSingleSelector(current: string[]): OptimizedSelector {
    let end: number = current.length;

    while (end > 0 && (current[end - 1] === " " || combinators.includes(current[end - 1]))) {
        end--;
    }

    const optimized: string[] = [];
    const remainder: string[] = [];
    let i: number = end > 1 && current[0] === "&" && current[1] === " " ? 2 : 0;

    for (; i < end; i++) {
        optimized.push(current[i]);
    }

    for (i = current[end] === "&" && current[end + 1] === " " ? end + 2 : end; i < current.length; i++) {
        remainder.push(current[i]);
    }

    return {
        match: false,
        optimized,
        selector: [remainder],
        reducible: false,
    };
}

/**
 * Optimize selector
 * @param selector
 * @param nested the selector is the selector of a nested rule
 *
 * @private
 */
export function optimizeSelector(selector: string[][], nested: boolean = false): OptimizedSelector | null {
    if (selector.length === 0) {
        return null;
    }

    // outside of a nested rule, `&` is `:scope`: `& .b` is not `.b`
    if (!nested) {
        for (const parts of selector) {
            if (parts[0] === "&") {
                return null;
            }
        }
    }

    if (selector.length === 1) {
        if (hasNestingSelector(selector[0], 0)) {
            return null;
        }

        if (!isIsFunction(selector[0].at(-1))) {
            return optimizeSingleSelector(selector[0]);
        }
    }

    // plain loops: the array callbacks caused repeated deoptimizations
    const seen: Set<string> = new Set();
    const selectors: string[][] = [];
    let k: number = 0;

    for (const current of selector) {
        const rules: string[][] | null = isIsFunction(current.at(-1))
            ? expandIs(current.slice(0, -1), splitRule(current[current.length - 1].slice(4, -1)), nested)
            : null;
        const count: number = rules === null ? 1 : rules.length;

        for (let n: number = 0; n < count; n++) {
            const parts: string[] = rules === null ? current : rules[n];
            const str: string = parts.join("");

            if (seen.has(str)) {
                continue;
            }

            if (hasNestingSelector(parts, 0)) {
                return null;
            }

            seen.add(str);
            selectors.push(parts);

            // the length of the shortest selector
            if (k === 0 || (parts.length !== 0 && parts.length < k)) {
                k = parts.length;
            }
        }
    }

    selector = selectors;

    const optimized: string[] = [];
    let i: number = 0;
    let j;
    let match;
    for (; i < k; i++) {
        const item: string = selector[0][i];
        match = true;
        for (j = 1; j < selector.length; j++) {
            if (item !== selector[j][i]) {
                match = false;
                break;
            }
        }
        if (!match) {
            break;
        }

        optimized.push(item);
    }

    while (optimized.length > 0) {
        const last: string = <string>optimized.at(-1);

        if (last === " " || combinators.includes(<string>last)) {
            const all = new Array(Math.max(optimized.length - 1, 0));
            let write = 0;

            for (let read = 0; read < optimized.length - 1; read++) {
                all[write++] = optimized[read];
            }

            optimized.length = 0;
            for (let index = 0; index < write; index++) {
                optimized[index] = all[index];
            }
            continue;
        }

        break;
    }

    for (let i1 = 0; i1 < selector.length; i1++) {
        const all = new Array(Math.max(selector[i1].length - optimized.length, 0));
        let write = 0;

        for (let read = optimized.length; read < selector[i1].length; read++) {
            all[write++] = selector[i1][read];
        }

        selector[i1].length = 0;
        for (let index = 0; index < write; index++) {
            selector[i1][index] = all[index];
        }
    }

    let reducible: boolean = optimized.length === 1;

    if (optimized[0] === "&") {
        if (optimized[1] === " ") {
            const all = new Array(Math.max(optimized.length - 2, 0));
            let write = 0;

            for (let read = 2; read < optimized.length; read++) {
                all[write++] = optimized[read];
            }

            optimized.length = 0;
            for (let index = 0; index < write; index++) {
                optimized[index] = all[index];
            }
        }
    }

    if (optimized.length === 0 || optimized[0].charAt(0) === "&" || selector.length === 1) {
        return {
            match: false,
            optimized,
            selector: selector.map((selector: string[]): string[] =>
                selector[0] === "&" && selector[1] === " " ? selector.slice(2) : selector,
            ),
            reducible:
                selector.length > 1 && selector.every((selector: string[]) => !combinators.includes(selector[0])),
        };
    }

    return {
        match: true,
        optimized,
        selector: selector.reduce(
            (acc: string[][], curr: string[]) => {
                let hasCompound: boolean = true;

                if (hasCompound && curr.length > 0) {
                    hasCompound = curr[0].charAt(0) !== "&" && !combinators.includes(curr[0].charAt(0));
                }

                // @ts-ignore
                if (hasCompound && curr[0] === " ") {
                    hasCompound = false;
                    curr.unshift("&");
                }

                if (curr.length === 0) {
                    curr.push("&");
                    hasCompound = false;
                }

                if (reducible) {
                    const chr = curr[0].charAt(0);
                    // @ts-ignore
                    reducible = chr === "." || chr === ":" || isIdentStart(chr.charCodeAt(0));
                }

                acc.push(hasCompound ? ["&"].concat(curr) : curr);
                return acc;
            },
            <string[][]>[],
        ),
        reducible: selector.every(
            (selector: string[]) =>
                selector[0] !== ">" && selector[0] !== "+" && selector[0] !== "~" && selector[0] !== "&",
        ),
    };
}

/**
 * true if the selector part separates two compound selectors: a whitespace or a combinator. `|` is the namespace
 * separator of a type selector
 * @param part
 */
function isSelectorSeparator(part: string | undefined): boolean {
    return part === " " || (part !== undefined && part !== "|" && combinators.includes(part));
}

/**
 * the selector that represents `&` in a compound selector: the selector of the parent rule, or `:is()` when the selector
 * cannot be part of the compound selector
 * @param parents the selectors of the parent rule
 * @param start `&` is the first part of the selector
 * @param first `&` is the first part of the compound selector
 */
function nestingSelector(parents: string[][], start: boolean, first: boolean): string {
    const selector: string = parents.map((parent: string[]): string => parent.join("")).join(",");

    if (
        parents.length === 1 &&
        // `.a .b` is followed by the other parts: `.a .b:hover`. `.c .a .b` is not `.c :is(.a .b)`
        (start || !parents[0].some(isSelectorSeparator)) &&
        // a type selector is the first part of a compound selector: `.c:is(a)`
        (first || ".#[:".includes(selector.charAt(0)))
    ) {
        return selector;
    }

    return ":is(" + selector + ")";
}

/**
 * replace the nesting selectors `&` of the parts of a selector
 * @param parents the selectors of the parent rule
 * @param selector the parts of the selector
 */
function replaceNesting(parents: string[][], selector: string[]): string {
    // the type selector is the first part of the compound selector: `&b` is `b&`
    if (selector.length > 1 && selector[0] === "&" && /^[^.#[:&*+>~| ]/.test(selector[1])) {
        selector = [selector[1], "&", ...selector.slice(2)];
    }

    return selector
        .map((part: string, index: number): string => {
            if (part === "&") {
                return nestingSelector(
                    parents,
                    index === 0,
                    index === 0 || isSelectorSeparator(selector[index - 1]),
                );
            }

            // the arguments of a function: `:not(&)`, `:has(> &)`
            if (part.charCodeAt(0) !== 0x3a || !part.includes("&")) {
                return part;
            }

            const start: number = part.indexOf("(") + 1;
            const end: number = functionEnd(part);

            return (
                part.slice(0, start) +
                splitRule(part.slice(start, end))
                    .map((argument: string[]): string =>
                        argument.length === 1 && argument[0] === "&"
                            ? parents.map((parent: string[]): string => parent.join("")).join(",")
                            : replaceNesting(parents, argument),
                    )
                    .join(",") +
                part.slice(end)
            );
        })
        .join("");
}

/**
 * resolve the selectors of a nested rule against the selectors of the parent rule:
 *
 * - a selector that does not contain `&` is relative to the parent: `.a{.b{…}}` is `.a .b`, `.a{>.b{…}}` is `.a>.b`
 * - `&` is replaced by the selector of the parent, or by `:is()` when the parent has several selectors or when its
 *   selector cannot be part of the compound selector: `.a .b{.c &{…}}` is `.c :is(.a .b)`
 * - the descendants of the parent that are compound selectors and have the same specificity are grouped:
 *   `.a{.b,.c{…}}` is `.a :is(.b,.c)`
 * @param parents the selectors of the parent rule
 * @param selectors the selectors of the nested rule
 * @internal
 */
export function expandSelector(parents: string[][], selectors: string[][]): string {
    const result: string[] = [];
    // the descendants that have the same specificity, by specificity: they are grouped in `:is()`
    const descendants: Map<number, { index: number; selectors: string[] }> = new Map();

    for (const selector of selectors) {
        let parts: string[] = selector;

        if (parts[0] !== "&" && !hasNestingSelector(parts, 0)) {
            parts = isSelectorSeparator(parts[0]) ? ["&", ...parts] : ["&", " ", ...parts];
        }

        if (parts[0] === "&" && parts[1] === " " && parts.length > 2 && parts.slice(2).every(isCompoundPart)) {
            const descendant: string = parts.slice(2).join("");
            const specificity: number = selectorSpecificity(descendant);
            const group = descendants.get(specificity);

            if (group === undefined) {
                descendants.set(specificity, { index: result.length, selectors: [descendant] });
                result.push("");
            } else {
                group.selectors.push(descendant);
            }

            continue;
        }

        result.push(replaceNesting(parents, parts));
    }

    for (const { index, selectors } of descendants.values()) {
        result[index] =
            nestingSelector(parents, true, true) +
            " " +
            (selectors.length === 1 ? selectors[0] : ":is(" + selectors.join(",") + ")");
    }

    return result.join(",");
}

/**
 * Split selector string
 * @param buffer
 *
 * @internal
 */
export function splitRule(buffer: string): string[][] {
    const result: string[][] = [[]];
    const length: number = buffer.length;
    let group: string[] = result[0];
    // the start of the current part, -1 when it is empty: a part is a contiguous range of the buffer
    let start: number = -1;
    let code: number;

    for (let i = 0; i < length; i++) {
        code = buffer.charCodeAt(i);

        if (isWhiteSpace(code)) {
            if (start !== -1) {
                group.push(buffer.slice(start, i));
                start = -1;
            }

            if (group.length > 0) {
                group.push(" ");
            }

            continue;
        }

        // ,
        if (code === 0x2c) {
            if (start !== -1) {
                group.push(buffer.slice(start, i));
                start = -1;
            }

            group = [];
            result.push(group);
            continue;
        }

        // .
        if (code === 0x2e) {
            if (start !== -1) {
                group.push(buffer.slice(start, i));
            }

            start = i;
            continue;
        }

        // the combinators: + > ~ | ||
        if (code === 0x2b || code === 0x3e || code === 0x7e || code === 0x7c) {
            if (start !== -1) {
                group.push(buffer.slice(start, i));
                start = -1;
            }

            if (code === 0x7c && buffer.charCodeAt(i + 1) === 0x7c) {
                group.push("||");
                i++;
            } else {
                group.push(code === 0x2b ? "+" : code === 0x3e ? ">" : code === 0x7e ? "~" : "|");
            }

            continue;
        }

        // &: a part
        if (code === 0x26) {
            if (start !== -1) {
                group.push(buffer.slice(start, i));
                start = -1;
            }

            group.push("&");
            continue;
        }

        // : ::
        if (code === 0x3a) {
            if (start !== -1) {
                group.push(buffer.slice(start, i));
            }

            start = i;

            if (buffer.charCodeAt(i + 1) === 0x3a) {
                i++;
            }

            continue;
        }

        if (start === -1) {
            start = i;
        }

        // \: the escaped character
        if (code === 0x5c) {
            i = escapeEndInString(buffer, i);
            continue;
        }

        // ( [: the part ends with the matching ) ]
        if (code === 0x28 || code === 0x5b) {
            const close: number = code === 0x28 ? 0x29 : 0x5d;
            let depth: number = 1;
            let k: number = i;
            let c: number;

            while (++k < length) {
                c = buffer.charCodeAt(k);

                if (c === 0x5c) {
                    k++;
                    continue;
                }

                if (c === code) {
                    depth++;
                } else if (c === close) {
                    depth--;
                }

                if (depth === 0) {
                    break;
                }
            }

            i = k;
        }
    }

    if (start !== -1) {
        group.push(buffer.slice(start, length));
    }

    return result;
}

/**
 * Reduce selector
 * @param acc
 * @param curr
 *
 * @private
 */
function reduceSelector(acc: string[][], curr: string[]): string[][] | null {
    let hasCompoundSelector: boolean = true;

    // @ts-ignore
    curr = curr.slice(this.match[0].length);

    while (curr.length > 0) {
        if (curr[0] === " ") {
            hasCompoundSelector = false;
            curr.unshift("&");
            continue;
        }

        break;
    }

    if (hasCompoundSelector && curr.length > 0) {
        hasCompoundSelector = curr[0].charAt(0) !== "&" && !combinators.includes(curr[0].charAt(0));
    }

    if (curr[0] === ":is(") {
        let inFunction: number = 0;
        let canReduce: boolean = true;
        const isCompound: string[][] = curr.reduce(
            (acc, token, index: number) => {
                if (index === 0) {
                    inFunction++;
                    canReduce = curr[1] === "&";
                } else if (token === ")") {
                    inFunction--;
                } else if (token === ",") {
                    if (!canReduce) {
                        canReduce = curr[index + 1] === "&";
                    }

                    acc.push([]);
                } else acc.at(-1)?.push(token);

                return acc;
            },
            <string[][]>[[]],
        );

        if (canReduce) {
            curr = isCompound.reduce((acc, curr) => {
                if (acc.length > 0) {
                    acc.push(",");
                }

                for (const c of curr) {
                    acc.push(c);
                }

                return acc;
            }, []);
        }
    }

    acc.push(
        // @ts-ignore
        this.match.length == 0
            ? ["&"]
            : hasCompoundSelector && curr[0] !== "&" && (curr.length === 0 || !combinators.includes(curr[0].charAt(0)))
              ? ["&"].concat(curr)
              : curr,
    );
    return acc;
}

/**
 * Match selectors
 * @param selector1
 * @param selector2
 *
 * @private
 */
function matchSelectors(selector1: string[][], selector2: string[][]): null | MatchedSelector {
    let match: string[][] = [[]];
    const j: number = Math.min(
        selector1.reduce(
            (acc: number, curr: string[]): number => Math.min(acc, curr.length),
            selector1.length > 0 ? selector1[0].length : 0,
        ),
        selector2.reduce(
            (acc: number, curr: string[]): number => Math.min(acc, curr.length),
            selector2.length > 0 ? selector2[0].length : 0,
        ),
    );

    let i: number = 0;
    let k: number;
    let l: number;
    let token: string;
    let matching: boolean = true;
    let matchFunction: number = 0;
    let inAttr: number = 0;
    const regEx = /^:is\(([:.][^\s,]+)\)$/;

    for (const _1 of selector1) {
        if (_1[0] !== "&") {
            continue;
        }

        for (let i = 1; i < _1.length; i++) {
            const token = _1[i];
            if (token.startsWith(":is(")) {
                const match = regEx.exec(token);

                if (match != null) {
                    _1[i] = match[1];
                }
            }
        }
    }

    for (const _1 of selector2) {
        if (_1[0] !== "&") {
            continue;
        }

        for (let i = 1; i < _1.length; i++) {
            const token = _1[i];
            if (token.startsWith(":is(")) {
                const match = regEx.exec(token);

                if (match != null) {
                    _1[i] = match[1];
                }
            }
        }
    }

    for (; i < j; i++) {
        k = 0;
        token = selector1[0][i];

        for (; k < selector1.length; k++) {
            if (selector1[k][i] !== token) {
                matching = false;
                break;
            }
        }

        if (matching) {
            l = 0;
            for (; l < selector2.length; l++) {
                if (selector2[l][i] !== token) {
                    matching = false;
                    break;
                }
            }
        }

        if (!matching) {
            break;
        }

        if (token.endsWith("(")) {
            matchFunction++;
        }

        (<string[]>match.at(-1)).push(token);
    }

    // invalid function
    if (matchFunction !== 0 || inAttr !== 0) {
        return null;
    }

    for (const part of match) {
        while (part.length > 0) {
            const token: string = <string>part.at(-1);

            if (token === " " || combinators.includes(token) || notEndingWith.includes(<string>token.at(-1))) {
                part.pop();
                continue;
            }

            break;
        }
    }

    if (match.every((t) => t.length === 0)) {
        return null;
    }

    if (eq([["&"]], match)) {
        return null;
    }

    // the selectors relative to the common prefix must not contain `&`
    for (const selectors of [selector1, selector2]) {
        for (const selector of selectors) {
            if (hasNestingSelector(selector, match[0].length)) {
                return null;
            }
        }
    }

    const reducer = reduceSelector.bind({ match });

    // @ts-ignore
    selector1 = selector1.reduce(reducer, [] as string[][]) as string[][];
    // @ts-ignore
    selector2 = selector2.reduce(reducer, [] as string[][]);

    return selector1 == null || selector2 == null
        ? null
        : {
              eq: eq(selector1, selector2),
              match,
              selector1,
              selector2,
          };
}

/**
 * Fix selector
 * @param arena
 * @param node
 *
 * @private
 */
function fixSelector(arena: AstArena, node: AstRule): void {
    const sel: string = arena.resolveString(arena.name[node]);

    if (sel.includes("&")) {
        const attributes: Token[] = parseString(arena, sel).tokens;

        // inlined: arena.walkValues(attributes)
        for (const attr of new ValueWalker(arena, attributes)) {
            if (
                arena.dataTypes[attr] === EnumToken.PseudoClassFuncTokenType &&
                arena.resolveString(arena.stringValue[attr]) === ":is"
            ) {
                let child: Token = arena.lastToken[attr];

                while (child !== 0) {
                    const previous: Token = arena.previousSibling[child];

                    if (arena.dataTypes[child] === EnumToken.NestingSelectorTokenType) {
                        arena.detach(child);
                    }

                    child = previous;
                }
            }
        }

        // inlined: arena.setSelector(node, attributes.reduce((acc: string, curr: Token) => acc + renderValue(arena, curr), ""))
        arena.name[node] = arena.internString(
            attributes.reduce((acc: string, curr: Token) => acc + renderValue(arena, curr), ""),
        );
        // inlined: arena.setTokens(node)
        arena.setTokenList(node, []);
    }
}

/**
 * Wrap two sibling rules into a new rule. the wrapper takes the place of node, previous is removed
 * @param arena
 * @param previous
 * @param node
 * @param match
 * @param reducer
 *
 * @private
 */
function wrapNodes(
    arena: AstArena,
    previous: AstRule,
    node: AstRule,
    match: MatchedSelector,
    reducer: Function,
): AstRule {
    // @ts-ignore
    let pSel: string = match.selector1.reduce(reducer, []).join(",");

    // @ts-ignore
    let nSel: string = match.selector2.reduce(reducer, []).join(",");

    // when the selector of previous is the matched selector and node follows it, previous is the wrapper: its children
    // are not moved (the following rules that match are added to the same wrapper)
    const reuse: boolean = (pSel === "&" || pSel === "") && arena.nextSibling[previous] === node;
    const wrapper: AstRule = reuse ? previous : arena.cloneNode(previous);

    // the selector of the wrapper is the common part of both selectors: it has no unknown pseudo (see diff()) when one
    // of the selectors has none
    if (!(arena.flags[node] & EnumAstNodeStatus.Unknown)) {
        arena.flags[wrapper] &= ~EnumAstNodeStatus.Unknown;
    }

    // inlined: arena.setSelector(wrapper, match.match.reduce(reducer, []).join(","))
    // @ts-ignore
    arena.name[wrapper] = arena.internString(match.match.reduce(reducer, []).join(","));
    arena.raw.set(wrapper, match.match.map((t) => t.slice()));
    // not copied by cloneNode()
    if (arena.optimized.get(wrapper) != null) {
        arena.optimized.set(wrapper, null);
    }
    // inlined: arena.setTokens(wrapper)
    arena.setTokenList(wrapper, []);

    const parent: AstNode = arena.parents[node];

    if (reuse) {
        if (nSel === "&" || nSel === "") {
            arena.moveChildren(node, wrapper);
            arena.detach(node);
        } else {
            arena.appendChild(wrapper, node);
            // inlined: arena.setSelector(node, nSel)
            arena.name[node] = arena.internString(nSel);
            arena.raw.set(node, match.selector2);
            // inlined: arena.setTokens(node)
            arena.setTokenList(node, []);
        }

        reduceRuleSelector(arena, wrapper);
        // inlined: arena.setTokens(wrapper)
        arena.setTokenList(wrapper, []);
        return wrapper;
    }

    // the wrapper takes the place of node
    arena.insertBefore(node, wrapper);

    if (pSel === "&" || pSel === "") {
        arena.moveChildren(previous, wrapper);

        if (nSel === "&" || nSel === "") {
            arena.moveChildren(node, wrapper);
        } else {
            arena.appendChild(wrapper, node);
        }
    } else {
        arena.appendChild(wrapper, previous);
        arena.appendChild(wrapper, node);
    }

    // the nodes whose children were moved into the wrapper are dropped
    if (arena.parents[previous] === parent) {
        arena.detach(previous);
    }

    if (arena.parents[node] === parent) {
        arena.detach(node);
    }

    // update the selectors of the wrapped nodes
    if (arena.parents[previous] === wrapper) {
        // inlined: arena.setSelector(previous, pSel)
        arena.name[previous] = arena.internString(pSel);
        arena.raw.set(previous, match.selector1);
        // inlined: arena.setTokens(previous)
        arena.setTokenList(previous, []);
    }

    if (arena.parents[node] === wrapper) {
        // inlined: arena.setSelector(node, nSel)
        arena.name[node] = arena.internString(nSel);
        arena.raw.set(node, match.selector2);
        // inlined: arena.setTokens(node)
        arena.setTokenList(node, []);
    }

    reduceRuleSelector(arena, wrapper);
    // inlined: arena.setTokens(wrapper)
    arena.setTokenList(wrapper, []);
    return wrapper;
}

/**
 * true if a child of the node is an at-rule without a block or an `@apply` rule: `@apply --mixin;`,
 * `@apply --mixin { color: red }`
 * @param arena
 * @param node
 */
function hasAtRuleStatement(arena: AstArena, node: AstNode): boolean {
    for (let child: AstNode = arena.firstChild[node]; child !== 0; child = arena.nextSibling[child]) {
        if (
            arena.dataTypes[child] === EnumToken.AtRuleNodeType &&
            (!(arena.flags[child] & EnumAstNodeStatus.HasChildren) || arena.stringEquals(arena.name[child], "apply"))
        ) {
            return true;
        }
    }

    return false;
}

/**
 * Diff nodes: move the declarations shared by both rules into a new rule
 * @param arena
 * @param n1
 * @param n2
 * @param options
 * @param context minification context
 *
 * @private
 */
/**
 * the number of declarations of a rule: its children that are not comments
 * @param arena
 * @param node
 */
function declarationCount(arena: AstArena, node: AstNode): number {
    let count: number = 0;

    for (let child: AstNode = arena.firstChild[node]; child !== 0; child = arena.nextSibling[child]) {
        if (arena.dataTypes[child] !== EnumToken.CommentNodeType) {
            count++;
        }
    }

    return count;
}

/**
 * clear the matched flag of the children of a rule
 * @param arena
 * @param node
 */
function clearMatched(arena: AstArena, node: AstNode): void {
    for (let child: AstNode = arena.firstChild[node]; child !== 0; child = arena.nextSibling[child]) {
        arena.flags[child] &= ~EnumAstNodeStatus.Matched;
    }
}

/**
 * the optimized selectors of the minification, by the parts of their selector, see reduceRuleSelector()
 */
let optimizedSelectors: Map<number | string, OptimizedSelector | null> = new Map<number | string, OptimizedSelector | null>();

/**
 * the string ids the keys of {@link optimizedSelectors} are valid for, see {@link AstArena.stringEpoch}
 */
let optimizedEpoch: object | null = null;

/**
 * the string id of the selector the parts of a selector were split from, see reduceRuleSelector()
 */
let splitSelectors: WeakMap<string[][], number> = new WeakMap<string[][], number>();

/**
 * a copy of an optimized selector: its arrays are copied
 * @param optimized
 */
function copyOptimizedSelector(optimized: OptimizedSelector): OptimizedSelector {
    return {
        match: optimized.match,
        optimized: optimized.optimized.slice(),
        selector: optimized.selector.map((parts: string[]): string[] => parts.slice()),
        reducible: optimized.reducible,
    };
}

/**
 * every child of a rule that is not a comment is matched (see diff()): the rule is empty once they are moved
 * @param arena
 * @param node
 */
function emptied(arena: AstArena, node: AstNode): boolean {
    for (let child: AstNode = arena.firstChild[node]; child !== 0; child = arena.nextSibling[child]) {
        if (arena.dataTypes[child] !== EnumToken.CommentNodeType && !(arena.flags[child] & EnumAstNodeStatus.Matched)) {
            return false;
        }
    }

    return true;
}

/**
 * the selectors of both rules have the same vendor prefixes: the rules that do not are not merged (a browser drops a
 * selector list that contains a pseudo class with an unknown prefix)
 * @param arena
 * @param node1
 * @param node2
 */
function samePrefixes(arena: AstArena, node1: AstRule, node2: AstRule): boolean {
    const raw1: RawSelectorTokens = <RawSelectorTokens>arena.raw.get(node1);
    const raw2: RawSelectorTokens = <RawSelectorTokens>arena.raw.get(node2);

    if (raw1 == null || raw2 == null) {
        // the selectors that are not split (see isSimpleSelector()): the vendor prefixes of the pseudo classes are
        // read from the code units of the selectors
        const prefixes1: Set<string> =
            raw1 == null ? selectorPrefixes(arena, arena.name[node1]) : rawSelectorPrefixes(raw1);
        const prefixes2: Set<string> =
            raw2 == null ? selectorPrefixes(arena, arena.name[node2]) : rawSelectorPrefixes(raw2);

        if (prefixes1.size !== prefixes2.size) {
            return false;
        }

        for (const prefix of prefixes1) {
            if (!prefixes2.has(prefix)) {
                return false;
            }
        }
    } else {
        const prefixes1: Set<string> = new Set();
        const prefixes2: Set<string> = new Set();

        for (const token1 of raw1) {
            for (const t of token1) {
                if (t.includes(":")) {
                    const matches = t.match(/::?-([a-z]+)-/);

                    if (matches == null) {
                        continue;
                    }

                    prefixes1.add(matches[1]);

                    if (prefixes1.size > 1) {
                        break;
                    }
                }
            }

            if (prefixes1.size > 1) {
                break;
            }
        }

        for (const token2 of raw2) {
            for (const t of token2) {
                if (t.includes(":")) {
                    const matches = t.match(/::?-([a-z]+)-/);

                    if (matches == null) {
                        continue;
                    }

                    prefixes2.add(matches[1]);

                    if (prefixes2.size > 1) {
                        break;
                    }
                }
            }

            if (prefixes2.size > 1) {
                break;
            }
        }

        if (prefixes1.size !== prefixes2.size) {
            return false;
        }

        for (const prefix of prefixes1) {
            if (!prefixes2.has(prefix)) {
                return false;
            }
        }
    }

    return true;
}

/**
 * move the declarations shared by two rules to a new rule when the output is shorter. null when the rules are not
 * modified
 */
function diff(
    arena: AstArena,
    n1: AstRule,
    n2: AstRule,
    options: ParserOptions,
    context: {
        [key: string]: any;
    },
): { result: AstRule | null; node1: AstRule; node2: AstRule } | null {
    // the declarations of a rule that applies a mixin are not moved: `@apply` inserts declarations at its position,
    // the declarations that follow it override them
    if (hasAtRuleStatement(arena, n1) || hasAtRuleStatement(arena, n2)) {
        return null;
    }

    // a rule whose selector contains an unknown pseudo class or pseudo element (preserved in lenient mode) is not
    // merged: a browser that does not support the pseudo drops the whole selector list, the merged rule would not
    // apply to the selectors of the other rule. `.a{color:red} b:foo{color:red}` is not `.a,b:foo{color:red}`
    if ((arena.flags[n1] | arena.flags[n2]) & EnumAstNodeStatus.Unknown) {
        return null;
    }

    // only the rules that have the same declarations are merged: the rules that have a different number of
    // declarations are not compared
    if (options.mergeRules === MergeRulesEnum.Identical && declarationCount(arena, n1) !== declarationCount(arena, n2)) {
        return null;
    }

    if (!("cache" in options)) {
        options.cache = new Map<AstNode, number>();
    }

    let node1: AstRule = n1;
    let node2: AstRule = n2;
    let exchanged: boolean = false;

    if (arena.childCount(node1) > arena.childCount(node2)) {
        const t: AstRule = node1;
        node1 = node2;
        node2 = t;
        exchanged = true;
    }

    // match the declarations of both rules, from the last to the first
    let matches: number = 0;

    for (let child1: AstNode = arena.lastChild[node1]; child1 !== 0; child1 = arena.previousSibling[child1]) {
        if (arena.dataTypes[child1] === EnumToken.CommentNodeType) {
            continue;
        }

        for (let child2: AstNode = arena.lastChild[node2]; child2 !== 0; child2 = arena.previousSibling[child2]) {
            if (
                arena.dataTypes[child2] === EnumToken.CommentNodeType ||
                arena.flags[child2] & EnumAstNodeStatus.Matched
            ) {
                continue;
            }

            if (arena.name[child1] === arena.name[child2] && eqNode(arena, child1, child2)) {
                arena.flags[child1] |= EnumAstNodeStatus.Matched;
                arena.flags[child2] |= EnumAstNodeStatus.Matched;
                matches++;
                break;
            }
        }

        // a declaration without a match: the rules are not identical
        if (options.mergeRules === MergeRulesEnum.Identical && !(arena.flags[child1] & EnumAstNodeStatus.Matched)) {
            clearMatched(arena, node1);
            clearMatched(arena, node2);
            return null;
        }
    }

    // nothing is shared. the empty rules are not merged: they are removed (see Features.REMOVE_EMPTY_RULES), merging
    // their selectors is quadratic, the merged selector grows with each merge
    if (matches === 0) {
        return null;
    }

    // every declaration of both rules is matched: the merged rule replaces both rules, it is always smaller, the sizes
    // are not computed
    const identical: boolean = matches === declarationCount(arena, node1) && matches === declarationCount(arena, node2);

    if (!identical && options.mergeRules === MergeRulesEnum.Identical) {
        // the rules are not merged: the matched declarations are released
        clearMatched(arena, node1);
        clearMatched(arena, node2);
        return null;
    }

    // the vendor prefixes are compared once the rules share declarations
    if (!samePrefixes(arena, node1, node2)) {
        clearMatched(arena, node1);
        clearMatched(arena, node2);
        return null;
    }

    // the rules are rendered with the same options during the minification: the options are resolved once and
    // identical values are rendered once
    const renderer: NodeRenderer = (context.renderer ??= new NodeRenderer(options as RenderOptions));
    const renderedSize = (node: AstRule, cache: boolean): number => {
        let size: number | undefined = cache ? options.cache!.get(node) : undefined;

        if (size === undefined) {
            size = renderer.size(arena, node);

            if (cache) {
                options.cache!.set(node, size);
            }
        }

        return arena.firstChild[node] === 0 ? 0 : size;
    };

    // the distinct selectors of both rules, in the order of the rules (node1 and node2 are exchanged when the first rule
    // has more children): built from the code units of the selectors when they are normalized
    const buildMergedSelector = (): number => {
        const merged: number = mergeSelectors(arena, arena.name[n1], arena.name[n2]);

        if (merged !== -1) {
            return merged;
        }

        // inlined: arena.setSelector(result, [ ...new Set(splitRule(arena.resolveString(arena.name[n1])) .concat(splitRule(arena.resolveString(arena.name[n2]))) .map((s) => s.join(""))), ].join(","))
        return arena.internString(
            [
                ...new Set(
                    splitRule(arena.resolveString(arena.name[n1]))
                        .concat(splitRule(arena.resolveString(arena.name[n2])))
                        .map((s) => s.join("")),
                ),
            ].join(","),
        );
    };
    // built once the merge is not rejected
    let merged: number = -1;

    // the merge adds a rule: its selector and its braces. it saves at most the shared declarations of node2 and their
    // separators, and the moves of the shared declarations of node1 change at most a separator each: the merged output
    // is larger than the rules when the selector is longer, and the rules are not rendered. a rule that is emptied is
    // removed, its selector is saved too: the sizes are computed
    if (!identical && renderer.compact && !emptied(arena, node1) && !emptied(arena, node2)) {
        let saved: number = 0;

        for (let child: AstNode = arena.firstChild[node2]; child !== 0; child = arena.nextSibling[child]) {
            if (arena.flags[child] & EnumAstNodeStatus.Matched) {
                saved += renderer.size(arena, child) + 2;
            }
        }

        // the length of the merged selector is counted, it is not built, when the selectors are rendered as they are
        // written (they have no comment that is removed)
        let length: number =
            renderer.rendersAsWritten(arena, arena.name[n1]) && renderer.rendersAsWritten(arena, arena.name[n2])
                ? mergedSelectorLength(arena, arena.name[n1], arena.name[n2])
                : -1;

        if (length === -1) {
            merged = buildMergedSelector();
            length = renderer.selectorLength(arena, merged);
        }

        if (length > saved + 1) {
            clearMatched(arena, node1);
            clearMatched(arena, node2);
            return null;
        }
    }

    // size of the original nodes
    const size: number = identical ? 0 : renderedSize(n1, true) + renderedSize(n2, true);

    // the shared declarations are moved into the result node
    const result: AstRule = arena.cloneNode(node1);

    arena.name[result] = merged === -1 ? buildMergedSelector() : merged;

    // the matched declarations of node1 are moved into the result, the duplicates in node2 are dropped.
    // the moves are recorded (node, parent, next sibling) to be undone when the result is not smaller
    const moves: number[] = [];
    const moveMatched = (parent: AstRule, target: AstRule | null): void => {
        let child: AstNode = arena.firstChild[parent];

        while (child !== 0) {
            const next: AstNode = arena.nextSibling[child];

            if (arena.flags[child] & EnumAstNodeStatus.Matched) {
                arena.flags[child] &= ~EnumAstNodeStatus.Matched;
                moves.push(child, parent, next);

                if (target == null) {
                    arena.detach(child);
                } else {
                    arena.appendChild(target, child);
                }
            }

            child = next;
        }
    };

    moveMatched(node1, result);
    moveMatched(node2, null);

    arena.insertBefore(n1, result);

    options.cache!.delete(node1);
    options.cache!.delete(node2);

    // the merge is kept when the output is smaller, or when it has the same size and removes a rule (an emptied rule is
    // removed, its size is 0). the other rule keeps its selector, which is repeated in the merged selector: the merge of
    // `html{margin:0}` and `body,div,...{margin:0;font:inherit}` is larger than the rules
    const mergedSize: number = identical
        ? 0
        : renderedSize(node1, false) + renderedSize(node2, false) + renderedSize(result, false);

    if (
        size < mergedSize ||
        (size === mergedSize && arena.firstChild[node1] !== 0 && arena.firstChild[node2] !== 0)
    ) {
        // restore the nodes: undo the moves in reverse order
        for (let k = moves.length - 3; k >= 0; k -= 3) {
            if (moves[k + 2] === 0) {
                arena.appendChild(moves[k + 1], moves[k]);
            } else {
                arena.insertBefore(moves[k + 2], moves[k]);
            }
        }

        arena.detach(result);

        return null;
    }

    // inlined: arena.setTokens(result)
    arena.setTokenList(result, []);
    // the raw and optimized selectors are not copied by cloneNode()
    if (arena.raw.get(result) != null) {
        arena.raw.set(result, null);
    }

    if (arena.optimized.get(result) != null) {
        arena.optimized.set(result, null);
    }

    const optimized =
        ((options.features ?? Features.DEFAULT) & Features.OPTIMIZE_SELECTORS) === 0
            ? null
            : optimizeSelector(
                  splitRule(arena.resolveString(arena.name[result])),
                  isNestedRule(arena, node1),
              );

    if (optimized?.match) {
        const sel: string | null = factorSelector(optimized, arena.stringLength(arena.name[result]));

        if (sel != null) {
            // inlined: arena.setSelector(result, sel)
            arena.name[result] = arena.internString(sel);
            // inlined: arena.setTokens(result)
            arena.setTokenList(result, []);
        }
    }

    arena.detach(result);

    return { result, node1: exchanged ? node2 : node1, node2: exchanged ? node1 : node2 };
}

/**
 * compare two nodes
 * @param arena
 * @param a
 * @param b
 *
 * @private
 */
function eqNode(arena: AstArena, a: AstNode, b: AstNode): boolean {
    if (a === b) {
        return true;
    }

    if (
        arena.dataTypes[a] !== arena.dataTypes[b] ||
        arena.name[a] !== arena.name[b] ||
        arena.stringValue[a] !== arena.stringValue[b]
    ) {
        return false;
    }

    if (arena.flags[a] & EnumAstNodeStatus.HasValues) {
        let token1: Token = arena.firstToken[a];
        let token2: Token = arena.firstToken[b];

        while (token1 !== 0 && token2 !== 0) {
            if (!eqToken(arena, token1, token2)) {
                return false;
            }

            token1 = arena.nextSibling[token1];
            token2 = arena.nextSibling[token2];
        }

        if (token1 !== token2) {
            return false;
        }
    }

    if (arena.flags[a] & EnumAstNodeStatus.HasChildren) {
        let child1: AstNode = arena.firstChild[a];
        let child2: AstNode = arena.firstChild[b];

        while (child1 !== 0 && child2 !== 0) {
            if (!eqNode(arena, child1, child2)) {
                return false;
            }

            child1 = arena.nextSibling[child1];
            child2 = arena.nextSibling[child2];
        }

        return child1 === child2;
    }

    return true;
}

/**
 * builder of the merged selectors, see {@link mergeSelectors}
 */
const mergedSelectors: StringBuilder = new StringBuilder();

/**
 * start and end of the selectors read by {@link selectorRanges}, in {@link mergedSelectors}
 */
let selectorBounds: Int32Array = new Int32Array(64);

/**
 * the first selector of each hash written by {@link mergeSelectors}: an index of {@link selectorBounds}
 */
const seenSelectors: Map<number, number> = new Map();

/**
 * the next selector that has the hash of a selector written by {@link mergeSelectors}, -1 at the end of the chain
 */
let nextSelector: Int32Array = new Int32Array(64);

/**
 * append the comma separated selectors of a selector string to {@link mergedSelectors} and record their bounds. the
 * selectors are the selectors of splitRule() joined: false when the selector string is not normalized (whitespace
 * other than a single space between two parts, a space after a comma)
 * @param arena
 * @param id selector string id
 * @param count number of selectors recorded
 * @returns the number of selectors recorded, -1 when the selector string is not normalized
 */
function selectorRanges(arena: AstArena, id: number, count: number): number {
    const length: number = arena.stringLength(id);
    const offset: number = mergedSelectors.length;

    arena.appendString(mergedSelectors, id);

    const codes: Uint16Array = mergedSelectors.codes;
    let start: number = offset;

    const add = (end: number): void => {
        if ((count + 1) * 2 > selectorBounds.length) {
            const bounds: Int32Array = new Int32Array(selectorBounds.length * 2);

            bounds.set(selectorBounds);
            selectorBounds = bounds;
        }

        selectorBounds[count * 2] = start;
        selectorBounds[count * 2 + 1] = end;
        count++;
    };

    for (let i: number = offset; i < offset + length; i++) {
        const code: number = codes[i];

        if (isWhiteSpace(code)) {
            // a single space between two parts
            if (code !== 0x20 || i === start || isWhiteSpace(codes[i - 1])) {
                return -1;
            }

            continue;
        }

        if (code === 0x2c) {
            add(i);
            start = i + 1;
            continue;
        }

        if (code === 0x5c) {
            i = escapeEndInCodes(codes, i);
            continue;
        }

        // ( [: the part ends with the matching ) ]
        if (code === 0x28 || code === 0x5b) {
            const close: number = code === 0x28 ? 0x29 : 0x5d;
            let depth: number = 1;
            let k: number = i;
            let c: number;

            while (++k < offset + length) {
                c = codes[k];

                if (c === 0x5c) {
                    k++;
                    continue;
                }

                if (c === code) {
                    depth++;
                } else if (c === close) {
                    depth--;
                }

                if (depth === 0) {
                    break;
                }
            }

            i = k;
        }
    }

    add(offset + length);
    return count;
}

/**
 * true if a rule may join the run of the rule that precedes it (see {@link appendToRun}): two rules that only hold
 * declarations, whose selectors differ and have the same vendor prefixes, the rules are merged
 * @param arena
 * @param previous
 * @param node
 * @param options
 */
function mayJoinRun(arena: AstArena, previous: AstNode, node: AstNode, options: ParserOptions): boolean {
    if (
        arena.dataTypes[previous] !== EnumToken.RuleNodeType ||
        arena.dataTypes[node] !== EnumToken.RuleNodeType ||
        options.mergeRules === false ||
        options.mergeRules === MergeRulesEnum.None ||
        arena.name[previous] === arena.name[node] ||
        // a rule whose selector contains an unknown pseudo is not merged, see diff()
        (arena.flags[previous] | arena.flags[node]) & EnumAstNodeStatus.Unknown ||
        !onlyDeclarations(arena, previous) ||
        !onlyDeclarations(arena, node)
    ) {
        return false;
    }

    return arena.childCount(previous) === arena.childCount(node) && samePrefixes(arena, previous, node);
}

/**
 * true if a rule holds declarations only, at least one
 * @param arena
 * @param node
 */
function onlyDeclarations(arena: AstArena, node: AstNode): boolean {
    let child: AstNode = arena.firstChild[node];

    if (child === 0) {
        return false;
    }

    for (; child !== 0; child = arena.nextSibling[child]) {
        if (arena.dataTypes[child] !== EnumToken.DeclarationNodeType) {
            return false;
        }
    }

    return true;
}

/**
 * true if two rules have the same declarations, in the same order
 * @param arena
 * @param node1
 * @param node2
 */
function sameDeclarations(arena: AstArena, node1: AstNode, node2: AstNode): boolean {
    let child1: AstNode = arena.firstChild[node1];
    let child2: AstNode = arena.firstChild[node2];

    for (; child1 !== 0 && child2 !== 0; child1 = arena.nextSibling[child1], child2 = arena.nextSibling[child2]) {
        if (arena.name[child1] !== arena.name[child2] || !eqNode(arena, child1, child2)) {
            return false;
        }
    }

    return child1 === 0 && child2 === 0;
}

/**
 * a rule that has the declarations of the rule that precedes it joins its run: its selector is recorded, the rule is
 * removed. the selector of the first rule is built when the run ends, see {@link flushRun}
 * @param arena
 * @param previous the first rule of the run
 * @param node
 * @param runs the selectors of the runs, by first rule
 * @param options
 */
function appendToRun(arena: AstArena, previous: AstNode, node: AstNode, runs: Map<AstNode, number[]>, options: ParserOptions): void {
    let selectors: number[] | undefined = runs.get(previous);

    if (selectors === undefined) {
        selectors = [arena.name[previous]];
        runs.set(previous, selectors);
    }

    selectors.push(arena.name[node]);
    options.cache?.delete(node);
    arena.detach(node);
}

/**
 * the end of a run (see {@link appendToRun}): the selector of the first rule is the distinct selectors of the rules,
 * optimized once, like the selector of the rules merged by diff()
 * @param arena
 * @param node the first rule of the run
 * @param runs the selectors of the runs, by first rule
 * @param options
 */
function flushRun(arena: AstArena, node: AstNode, runs: Map<AstNode, number[]>, options: ParserOptions): void {
    const selectors: number[] = runs.get(node)!;

    runs.delete(node);

    let merged: number = mergeSelectorList(arena, selectors);

    if (merged === -1) {
        const distinct: Set<string> = new Set();

        for (const selector of selectors) {
            for (const parts of splitRule(arena.resolveString(selector))) {
                distinct.add(parts.join(""));
            }
        }

        merged = arena.internString([...distinct].join(","));
    }

    arena.name[node] = merged;
    arena.setTokenList(node, []);
    options.cache?.delete(node);

    if (arena.raw.get(node) != null) {
        arena.raw.set(node, null);
    }

    if (arena.optimized.get(node) != null) {
        arena.optimized.set(node, null);
    }

    if (((options.features ?? Features.DEFAULT) & Features.OPTIMIZE_SELECTORS) === 0) {
        return;
    }

    const nested: boolean = isNestedRule(arena, node);
    const parts: string[][] = splitRule(arena.resolveString(arena.name[node]));
    const sel: string | null = factorParts(parts, nested);

    // two rules: the selector is optimized once, like the rules merged by diff()
    if (sel != null || selectors.length === 2) {
        if (sel != null) {
            arena.name[node] = arena.internString(sel);
            arena.setTokenList(node, []);
        }

        return;
    }

    // the consecutive selectors that have the same first part are factored: `.s [a],.s [b],.s [c]+b` is
    // `.s :is([a],[b]),.s [c]+b`, like the rules merged one after the other. the longest list that is factored is
    // found by a binary search: a list is not factored when one of its selectors is not, the time is O(n log n)
    let factored: boolean = false;
    const groups: string[] = [];

    for (let i: number = 0; i < parts.length; ) {
        let end: number = i + 1;

        while (end < parts.length && parts[end][0] === parts[i][0]) {
            end++;
        }

        // the selectors parts[i .. end - 1] have the same first part. the size is checked once the list is found: a
        // list may be smaller once factored when a part of it is not
        while (i < end) {
            let factor: string | null = null;
            let next: number = i + 1;

            if (end - i > 1) {
                // the whole list is not factored: it is not tried again. a pair is the list of two selectors
                if (!(i === 0 && end === parts.length) && factorParts(parts.slice(i, end), nested, Infinity) != null) {
                    next = end;
                } else if (end - i > 2 && factorParts(parts.slice(i, i + 2), nested, Infinity) != null) {
                    // parts[i .. low - 1] is factored, parts[i .. high - 1] is not
                    let low: number = i + 2;
                    let high: number = end;

                    while (high - low > 1) {
                        const middle: number = (low + high) >>> 1;

                        if (factorParts(parts.slice(i, middle), nested, Infinity) == null) {
                            high = middle;
                        } else {
                            low = middle;
                        }
                    }

                    next = low;
                }

                if (next > i + 1 && (factor = factorParts(parts.slice(i, next), nested)) == null) {
                    // not smaller: the selectors are kept
                    for (let k: number = i; k < next; k++) {
                        groups.push(parts[k].join(""));
                    }

                    i = next;
                    continue;
                }
            }

            if (factor != null) {
                factored = true;
                groups.push(factor);
            } else {
                groups.push(parts[i].join(""));
            }

            i = next;
        }
    }

    if (factored) {
        arena.name[node] = arena.internString(groups.join(","));
        arena.setTokenList(node, []);
    }
}

/**
 * the factored selector of a list of selectors (see factorSelector()), null when it is not smaller
 * @param parts the parts of the selectors, see splitRule()
 * @param nested true for a nested rule
 * @param length the factored selector is shorter, the length of the selectors by default
 */
function factorParts(parts: string[][], nested: boolean, length?: number): string | null {
    const optimized: OptimizedSelector | null = optimizeSelector(
        parts.map((selector: string[]): string[] => selector.slice()),
        nested,
    );

    return optimized?.match
        ? factorSelector(
              optimized,
              length ??
                  parts.reduce((total: number, selector: string[]): number => total + selector.join("").length + 1, -1),
          )
        : null;
}

/**
 * the distinct selectors of two selector strings, comma separated, like
 * `[...new Set(splitRule(sel1).concat(splitRule(sel2)).map((s) => s.join("")))].join(",")`. the selectors are read
 * from the string table and the result is interned: no string is created
 * @param arena
 * @param id1
 * @param id2
 * @returns the string id, -1 when a selector string is not normalized (see {@link selectorRanges})
 */
function mergeSelectors(arena: AstArena, id1: number, id2: number): number {
    return mergeSelectorList(arena, [id1, id2]);
}

/**
 * the length of the selector {@link mergeSelectors} builds (UTF-16 code units): the selector is not built
 * @param arena
 * @param id1
 * @param id2
 * @returns the length, -1 when a selector string is not normalized (see {@link selectorRanges})
 */
function mergedSelectorLength(arena: AstArena, id1: number, id2: number): number {
    return mergeSelectorList(arena, [id1, id2], true);
}

/**
 * the distinct selectors of selector strings, comma separated, see {@link mergeSelectors}
 * @param arena
 * @param ids the string ids of the selectors
 * @param lengthOnly the length of the result is returned, the result is not built
 * @returns the string id (the length with lengthOnly), -1 when a selector string is not normalized (see
 * {@link selectorRanges})
 */
function mergeSelectorList(arena: AstArena, ids: number[], lengthOnly: boolean = false): number {
    mergedSelectors.reset();

    let count: number = 0;

    for (const id of ids) {
        if ((count = selectorRanges(arena, id, count)) === -1) {
            return -1;
        }
    }

    const codes: Uint16Array = mergedSelectors.codes;
    const end: number = mergedSelectors.length;

    // the selectors already written, by hash: a selector is compared with the selectors that have its hash only. the
    // rules of a run of rules that have the same declarations are merged one after the other, the merged selector grows
    // with each merge: comparing each selector with all the others is quadratic
    seenSelectors.clear();

    // the length of the result
    let length: number = 0;

    // the result is built after the selectors
    for (let i: number = 0, written: number = 0; i < count; i++) {
        const start1: number = selectorBounds[i * 2];
        const end1: number = selectorBounds[i * 2 + 1];
        const hash: number = hashRange(codes, start1, end1);
        let duplicate: boolean = false;
        // the index of the first selector that has the hash, then the next ones, see nextSelector
        let k: number | undefined = seenSelectors.get(hash);

        for (; k !== undefined && k !== -1 && !duplicate; k = nextSelector[k]) {
            const start2: number = selectorBounds[k * 2];
            const end2: number = selectorBounds[k * 2 + 1];

            if (end2 - start2 === end1 - start1) {
                let j: number = 0;

                while (j < end1 - start1 && codes[start1 + j] === codes[start2 + j]) {
                    j++;
                }

                duplicate = j === end1 - start1;
            }
        }

        if (duplicate) {
            continue;
        }

        if (nextSelector.length <= i) {
            const next: Int32Array = new Int32Array(Math.max(nextSelector.length * 2, i + 1));

            next.set(nextSelector);
            nextSelector = next;
        }

        // the selectors that have the same hash are chained
        nextSelector[i] = seenSelectors.get(hash) ?? -1;
        seenSelectors.set(hash, i);

        if (lengthOnly) {
            length += (written++ > 0 ? 1 : 0) + end1 - start1;
            continue;
        }

        if (written++ > 0) {
            mergedSelectors.appendCode(0x2c);
        }

        for (let j: number = start1; j < end1; j++) {
            // the builder may have been reallocated
            mergedSelectors.appendCode(mergedSelectors.codes[j]);
        }
    }

    if (lengthOnly) {
        return length;
    }

    // intern the result only
    const result: Uint16Array = mergedSelectors.codes;

    return arena.internRange(result, end, mergedSelectors.length, StringSource.Pool);
}

/**
 * the split selector of a rule (see splitRule()): computed when it is not cached
 * @param arena
 * @param node
 */
function rawSelector(arena: AstArena, node: AstRule): string[][] {
    let raw: RawSelectorTokens | null | undefined = arena.raw.get(node);

    if (raw == null) {
        raw = splitRule(arena.resolveString(arena.name[node]));
        arena.raw.set(node, raw);
        splitSelectors.set(raw as string[][], arena.name[node]);
    }

    return raw as string[][];
}

/**
 * the end of an escape in an interned string, see {@link escapeEndInCodes}
 * @param arena
 * @param id
 * @param position the index of the backslash
 */
function escapeEndInInterned(arena: AstArena, id: number, position: number): number {
    return escapeEnd((index: number): number => arena.stringCodeAt(id, index), position);
}

/**
 * start and end of the first part of a selector (see splitRule()): the leading whitespace is
 * skipped. the end is -1 when the first selector is empty
 * @param arena
 * @param id selector string id
 * @param part
 */
function firstPartRange(arena: AstArena, id: number, part: FirstPart): void {
    // the code units are read until the end of the first part: the selector is not copied
    const length: number = arena.stringLength(id);
    let start: number = -1;
    let i: number = 0;

    part.end = -1;

    while (i < length && isWhiteSpace(arena.stringCodeAt(id, i))) {
        i++;
    }

    part.start = i;

    for (; i < length; i++) {
        const code: number = arena.stringCodeAt(id, i);

        if (isWhiteSpace(code)) {
            part.end = i;
            return;
        }

        // ,
        if (code === 0x2c) {
            part.end = start === -1 ? -1 : i;
            return;
        }

        // . :
        if (code === 0x2e || code === 0x3a) {
            if (start !== -1) {
                part.end = i;
                return;
            }

            start = i;

            if (code === 0x3a && arena.stringCodeAt(id, i + 1) === 0x3a) {
                i++;
            }

            continue;
        }

        // the combinators: a part
        if (code === 0x2b || code === 0x3e || code === 0x7e || code === 0x7c) {
            part.end = start !== -1 ? i : code === 0x7c && arena.stringCodeAt(id, i + 1) === 0x7c ? i + 2 : i + 1;
            return;
        }

        if (start === -1) {
            start = i;
        }

        // \: the escaped character
        if (code === 0x5c) {
            i = escapeEndInInterned(arena, id, i);
            continue;
        }

        // ( [: the part ends with the matching ) ]
        if (code === 0x28 || code === 0x5b) {
            const close: number = code === 0x28 ? 0x29 : 0x5d;
            let depth: number = 1;
            let k: number = i;
            let c: number;

            while (++k < length) {
                c = arena.stringCodeAt(id, k);

                if (c === 0x5c) {
                    k++;
                    continue;
                }

                if (c === code) {
                    depth++;
                } else if (c === close) {
                    depth--;
                }

                if (depth === 0) {
                    break;
                }
            }

            i = k;
        }
    }

    part.end = start === -1 ? -1 : Math.min(i, length);
}

/**
 * first part of the first selector of a rule, see {@link mayMatchSelectors}: a string when the selector is split, a
 * range of the selector string otherwise
 */
interface FirstPart {
    /**
     * the text of the part, null when the part is a range of the selector
     */
    str: string | null;
    /**
     * start of the range in the selector
     */
    start: number;
    /**
     * end of the range in the selector
     */
    end: number;
}

/**
 * first part of the first rule, reused by each comparison
 */
const firstPart1: FirstPart = { str: null, start: 0, end: 0 };
/**
 * first part of the second rule, reused by each comparison
 */
const firstPart2: FirstPart = { str: null, start: 0, end: 0 };

/**
 * the first part of the first selector of a rule. false when the first selector is empty
 * @param arena
 * @param node
 * @param part
 */
function firstPart(arena: AstArena, node: AstRule, part: FirstPart): boolean {
    const raw: RawSelectorTokens | null | undefined = arena.raw.get(node);

    if (raw != null) {
        // the split selector: the first part is a string
        part.str = raw.length > 0 && raw[0].length > 0 ? raw[0][0] : null;
        return part.str != null;
    }

    part.str = null;
    firstPartRange(arena, arena.name[node], part);

    return part.end !== -1;
}

/**
 * false when the selectors of two rules cannot match (see matchSelectors()): the first parts of their first selectors
 * are different. the selectors that are not split are read from the string table: they are not split
 * @param arena
 * @param node1
 * @param node2
 */
function mayMatchSelectors(arena: AstArena, node1: AstRule, node2: AstRule): boolean {
    if (!firstPart(arena, node1, firstPart1)) {
        return false;
    }

    const id1: number = arena.name[node1];
    const id2: number = arena.name[node2];

    // the second selector is only split when it starts with the first part of the first selector
    if (firstPart1.str === null && arena.raw.get(node2) == null) {
        const start: number = firstPart1.start;

        for (let i: number = start; i < firstPart1.end; i++) {
            const code: number = arena.stringCodeAt(id2, i - start);

            if (code !== arena.stringCodeAt(id1, i)) {
                // the leading whitespace is not a part of the selector
                if (i === start && isWhiteSpace(code)) {
                    break;
                }

                return false;
            }
        }
    }

    if (!firstPart(arena, node2, firstPart2)) {
        return false;
    }

    const str1: string | null = firstPart1.str;
    const str2: string | null = firstPart2.str;
    const length1: number = str1 != null ? str1.length : firstPart1.end - firstPart1.start;
    const length2: number = str2 != null ? str2.length : firstPart2.end - firstPart2.start;

    if (length1 !== length2) {
        return false;
    }

    for (let i: number = 0; i < length1; i++) {
        const code1: number = str1 != null ? str1.charCodeAt(i) : arena.stringCodeAt(id1, firstPart1.start + i);
        const code2: number = str2 != null ? str2.charCodeAt(i) : arena.stringCodeAt(id2, firstPart2.start + i);

        if (code1 !== code2) {
            return false;
        }
    }

    // outside of a nested rule, `&` is `:scope`: the selectors are not relative to a parent rule
    return arena.stringCodeAt(id1, 0) !== 0x26 || isNestedRule(arena, node2);
}

/**
 * code units of the selector read by {@link selectorPrefixes}
 */
let selectorCodes: Uint16Array = new Uint16Array(256);

/**
 * copy the code units of a selector to {@link selectorCodes}
 * @param arena
 * @param id
 * @returns the number of code units
 */
function readSelector(arena: AstArena, id: number): number {
    const length: number = arena.stringLength(id);

    if (selectorCodes.length < length) {
        selectorCodes = new Uint16Array(length * 2);
    }

    return arena.copyString(id, selectorCodes, 0);
}

/**
 * true if a rule selector is not modified by {@link reduceRuleSelector}: a single selector (no comma), that does not
 * start with `&`, does not end with `)` (`:is()`), a combinator or a whitespace, and has no whitespace other than single
 * spaces. the selector is read from the string table, the result is computed once per string id
 * @param arena
 * @param id selector string id
 */
function isSimpleSelector(arena: AstArena, id: number): boolean {
    const previousSelectorArena: AstArena | null = selectorArena;
    selectorArena = arena;

    const simple: boolean = arena.stringFlagId(id, StringFlag.SimpleSelector, computeSimpleSelector);

    // the arena is not kept after the minification: the previous arena is restored (a nested call)
    selectorArena = previousSelectorArena;
    return simple;
}

/**
 * the arena of the selector read by {@link computeSimpleSelector} and {@link hasVendorPrefix}: the functions passed to
 * the string table are not closures (no allocation per call)
 */
let selectorArena: AstArena | null = null;

/**
 * see {@link isSimpleSelector}
 * @param id selector string id
 */
function computeSimpleSelector(id: number): boolean {
    {
        const length: number = readSelector(selectorArena as AstArena, id);
        const codes: Uint16Array = selectorCodes;

        if (length === 0 || codes[0] === 0x26) {
            return false;
        }

        let previous: number = 0;

        for (let i: number = 0; i < length; i++) {
            const code: number = codes[i];

            if (code === 0x2c) {
                return false;
            }

            if (isWhiteSpace(code)) {
                // a single space between two parts
                if (code !== 0x20 || i === 0 || isWhiteSpace(previous)) {
                    return false;
                }
            }

            previous = code;
        }

        // ) + > ~ | and the whitespace
        return !(
            previous === 0x29 ||
            previous === 0x2b ||
            previous === 0x3e ||
            previous === 0x7e ||
            previous === 0x7c ||
            isWhiteSpace(previous)
        );
    }
}

/**
 * the first vendor prefix of a part of a selector: `::?-([a-z]+)-`, null when there is none
 * @param codes
 * @param start
 * @param end
 */
function partPrefix(codes: Uint16Array, start: number, end: number): string | null {
    for (let p: number = start; p < end; p++) {
        if (codes[p] !== 0x3a) {
            continue;
        }

        let q: number = p + 1;

        if (q < end && codes[q] === 0x3a) {
            q++;
        }

        if (q >= end || codes[q] !== 0x2d) {
            continue;
        }

        let k: number = q + 1;

        while (k < end && codes[k] >= 0x61 && codes[k] <= 0x7a) {
            k++;
        }

        if (k > q + 1 && k < end && codes[k] === 0x2d) {
            return String.fromCharCode.apply(null, codes.subarray(q + 1, k) as unknown as number[]);
        }
    }

    return null;
}

/**
 * no vendor prefix. read only
 */
const emptyPrefixes: Set<string> = new Set();

/**
 * true if a selector contains `:-` (`::?-([a-z]+)-` matches `:-`)
 * @param id
 */
function hasVendorPrefix(id: number): boolean {
    const length: number = readSelector(selectorArena as AstArena, id);

    for (let i: number = 0; i + 1 < length; i++) {
        if (selectorCodes[i] === 0x3a && selectorCodes[i + 1] === 0x2d) {
            return true;
        }
    }

    return false;
}

/**
 * the vendor prefixes of the pseudo classes of a selector, like the prefixes read from the parts of the split selector
 * in diff(): the parts are the parts of splitRule(), the first prefix of each part that contains `:`. the selector is
 * read from the string table, it is not split into strings
 * @param arena
 * @param id selector string id
 */
function selectorPrefixes(arena: AstArena, id: number): Set<string> {
    // the selectors without `:-` are skipped: computed once per string id
    const previousSelectorArena: AstArena | null = selectorArena;
    selectorArena = arena;

    const prefixed: boolean = arena.stringFlagId(id, StringFlag.VendorPrefix, hasVendorPrefix);

    // the arena is not kept after the minification: the previous arena is restored (a nested call)
    selectorArena = previousSelectorArena;

    if (!prefixed) {
        return emptyPrefixes;
    }

    const prefixes: Set<string> = new Set();
    const length: number = readSelector(arena, id);
    const codes: Uint16Array = selectorCodes;

    // the part boundaries of splitRule()
    let start: number = -1;
    let code: number;

    const addPart = (end: number): boolean => {
        for (let k: number = start; k < end; k++) {
            if (codes[k] === 0x3a) {
                const prefix: string | null = partPrefix(codes, start, end);

                if (prefix != null) {
                    prefixes.add(prefix);
                }

                break;
            }
        }

        return prefixes.size > 1;
    };

    for (let i: number = 0; i < length; i++) {
        code = codes[i];

        if (isWhiteSpace(code) || code === 0x2c) {
            if (start !== -1 && addPart(i)) {
                return prefixes;
            }

            start = -1;
            continue;
        }

        if (code === 0x2e || code === 0x3a) {
            if (start !== -1 && addPart(i)) {
                return prefixes;
            }

            start = i;

            if (code === 0x3a && codes[i + 1] === 0x3a) {
                i++;
            }

            continue;
        }

        if (code === 0x2b || code === 0x3e || code === 0x7e || code === 0x7c) {
            if (start !== -1 && addPart(i)) {
                return prefixes;
            }

            start = -1;

            if (code === 0x7c && codes[i + 1] === 0x7c) {
                i++;
            }

            continue;
        }

        if (start === -1) {
            start = i;
        }

        if (code === 0x5c) {
            i++;
            continue;
        }

        if (code === 0x28 || code === 0x5b) {
            const close: number = code === 0x28 ? 0x29 : 0x5d;
            let depth: number = 1;
            let k: number = i;
            let c: number;

            while (++k < length) {
                c = codes[k];

                if (c === 0x5c) {
                    k++;
                    continue;
                }

                if (c === code) {
                    depth++;
                } else if (c === close) {
                    depth--;
                }

                if (depth === 0) {
                    break;
                }
            }

            i = k;
        }
    }

    if (start !== -1) {
        addPart(length);
    }

    return prefixes;
}

/**
 * the vendor prefixes of the pseudo classes of a split selector, see diff()
 * @param raw
 */
function rawSelectorPrefixes(raw: RawSelectorTokens): Set<string> {
    const prefixes: Set<string> = new Set();

    for (const token of raw) {
        for (const t of token) {
            if (t.includes(":")) {
                const matches = t.match(/::?-([a-z]+)-/);

                if (matches == null) {
                    continue;
                }

                prefixes.add(matches[1]);

                if (prefixes.size > 1) {
                    break;
                }
            }
        }

        if (prefixes.size > 1) {
            break;
        }
    }

    return prefixes;
}

/**
 * Reduce rule selector
 * @param arena
 * @param node
 *
 * @private
 */
function reduceRuleSelector(arena: AstArena, node: AstRule) {
    // the string ids are renumbered: the keys that are string ids are not valid
    if (optimizedEpoch !== arena.stringEpoch) {
        optimizedEpoch = arena.stringEpoch;
        optimizedSelectors.clear();
        splitSelectors = new WeakMap<string[][], number>();
    }

    let raw: string[][] | null | undefined = arena.raw.get(node);

    if (raw == null) {
        raw = splitRule(arena.resolveString(arena.name[node]));
        arena.raw.set(node, raw);
        splitSelectors.set(raw, arena.name[node]);
    }

    const nested: boolean = isNestedRule(arena, node);
    // the optimized selector depends on the parts of the selector and on the nesting: it is computed once. the parts
    // split from the selector of the rule are read from its string id, the other parts are read from their code units,
    // separated by code units that are not in a selector
    let key: number | string;

    if (splitSelectors.get(raw) === arena.name[node]) {
        key = arena.name[node] * 2 + (nested ? 1 : 0);
    } else {
        key = nested ? "\u0001" : "\u0002";

        for (let i = 0; i < raw.length; i++) {
            key += (i > 0 ? "\u0003" : "") + raw[i].join("\u0004");
        }
    }

    let optimized: OptimizedSelector | null | undefined = optimizedSelectors.get(key);

    if (optimized === undefined) {
        const singleSelectorWithoutIs: boolean = raw.length === 1 && !isIsFunction(raw[0].at(-1));

        optimized = optimizeSelector(
            singleSelectorWithoutIs ? raw : raw.map((curr: string[]) => curr.slice()),
            nested,
        );

        // the cached copy is not shared: the arrays of an optimized selector are modified by their users, see reduce()
        optimizedSelectors.set(key, optimized == null ? null : copyOptimizedSelector(optimized));
    } else if (optimized != null) {
        optimized = copyOptimizedSelector(optimized);
    }

    if (optimized != null) {
        arena.optimized.set(node, optimized);
    }

    if (optimized != null && optimized.match && optimized.reducible && optimized.selector.length > 1) {
        // `a.b,a.c` -> `a:is(.b,.c)`
        const sel: string | null = factorSelector(optimized, arena.stringLength(arena.name[node]));

        if (sel != null) {
            // inlined: arena.setSelector(node, sel)
            arena.name[node] = arena.internString(sel);
            raw = splitRule(sel);
            arena.raw.set(node, raw);
            splitSelectors.set(raw, arena.name[node]);
            // inlined: arena.setTokens(node)
            arena.setTokenList(node, []);
        }
    }
}
