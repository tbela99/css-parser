import type {
    AstAtRule,
    AstDeclaration,
    AstNode,
    AstRule,
    AstStyleSheet,
    ErrorDescription,
    ParserOptions,
    Token,
    VariableScopeInfo,
} from "../../@types/index.d.ts";
import { EnumAstNodeStatus, EnumToken, Features } from "../types.ts";
import { renderValue } from "../../printer/render.ts";
import { splitRule } from "../minify.ts";
import { FeatureWalkMode } from "./type.ts";
import { mathFuncs } from "../../syntax/constants.ts";
import { type AstArena, TokenField } from "../arena.ts";
import { ValueWalker } from "../walk.ts";
import { isInTemplate } from "../mixins/utils.ts";
import { getColorStatus } from "../../syntax/syntax.ts";
import { ColorStatus } from "../../syntax/color/utils/validate.ts";
import { parseAtRulePrelude } from "../../parser/parse.ts";

/**
 * a custom media query defined with `@custom-media --name <media-query-list>`, see {@link Features.INLINE_CUSTOM_MEDIA}
 */
interface CustomMediaDefinition {
    /**
     * the `@custom-media` at-rule
     */
    node: AstAtRule;
    /**
     * the name of the custom media query
     */
    name: string;
    /**
     * the media queries of the definition, as they are written
     */
    queries: string[];
    /**
     * the definition is replaced in a scope: it is replaced with a comment when it is not used
     */
    resolvable?: boolean;
    /**
     * the definition is part of a circular chain of references in a scope: it is invalid in that scope, and it is kept
     */
    circular?: boolean;
    /**
     * the definition is used by an at-rule that is not inlined: it is kept
     */
    referenced?: boolean;
}

/**
 * the custom media queries in scope at a position of the stylesheet: a definition is in scope until a new definition
 * with the same name replaces it
 */
interface CustomMediaScope {
    /**
     * the definitions in scope
     */
    definitions: Map<string, CustomMediaDefinition>;
    /**
     * the media queries of the definitions with the custom media queries they use replaced. null when they cannot be
     * replaced
     */
    resolved: Map<CustomMediaDefinition, string[] | null>;
    /**
     * the definitions that are part of a circular chain of references in this scope. the scopes before are not updated
     */
    circular: Set<CustomMediaDefinition>;
}

/**
 * the custom media queries of a stylesheet
 */
interface CustomMediaRegistry {
    /**
     * the definitions in document order
     */
    definitions: CustomMediaDefinition[];
    /**
     * the custom media queries in scope at each `@media` rule
     */
    scopes: Map<AstNode, CustomMediaScope>;
}

/**
 * a custom media query in parens: `(--name)`
 */
const customMediaRegExp: RegExp = /\(\s*(--(?:[a-zA-Z0-9_-]|[^\x00-\x7f]|\\.)+)\s*\)/g;

/**
 * the first custom media query of a media query. the arguments of a function are ignored: `(width: var(--a))`
 * @param query
 */
function findCustomMedia(query: string): RegExpExecArray | null {
    customMediaRegExp.lastIndex = 0;

    for (let match = customMediaRegExp.exec(query); match != null; match = customMediaRegExp.exec(query)) {
        if (match.index === 0 || !/[a-zA-Z0-9_\\-]|[^\x00-\x7f]/.test(query.charAt(match.index - 1))) {
            return match;
        }

        customMediaRegExp.lastIndex = match.index + 1;
    }

    return null;
}

/**
 * split a media query list at its top level commas
 * @param text
 */
function splitMediaQueryList(text: string): string[] {
    const result: string[] = [];
    let depth: number = 0;
    let quote: string = "";
    let start: number = 0;

    for (let i = 0; i < text.length; i++) {
        const char: string = text.charAt(i);

        if (char === "\\") {
            i++;
        } else if (quote !== "") {
            if (char === quote) {
                quote = "";
            }
        } else if (char === '"' || char === "'") {
            quote = char;
        } else if (char === "(" || char === "[") {
            depth++;
        } else if (char === ")" || char === "]") {
            depth--;
        } else if (char === "," && depth === 0) {
            result.push(text.slice(start, i).trim());
            start = i + 1;
        }
    }

    result.push(text.slice(start).trim());
    return result;
}

/**
 * the media query is a media condition: `(color)`, `not (color)`, `(color) and (hover)`
 * @param query
 */
function isMediaCondition(query: string): boolean {
    return query.startsWith("(") || /^not\s*\(/i.test(query);
}

/**
 * the media condition in parens: `(color)` is kept, `(color) and (hover)` is `((color) and (hover))`
 * @param condition
 */
function wrapMediaCondition(condition: string): string {
    if (condition.startsWith("(")) {
        let depth: number = 0;

        for (let i = 0; i < condition.length; i++) {
            const char: string = condition.charAt(i);

            if (char === "\\") {
                i++;
            } else if (char === "(") {
                depth++;
            } else if (char === ")" && --depth === 0) {
                // the first parens span the condition
                if (i === condition.length - 1) {
                    return condition;
                }

                break;
            }
        }
    }

    return `(${condition})`;
}

/**
 * replace a custom media query of a media query with its definition
 * @param query the media query
 * @param match the custom media query in parens
 * @param definition the media queries of the custom media query
 * @returns the media queries, null when the custom media query cannot be replaced
 */
function replaceCustomMedia(query: string, match: RegExpExecArray, definition: string[]): string[] | null {
    // '(--modern)': the media queries of the definition
    if (match[0].length === query.length) {
        return definition.slice();
    }

    const before: string = query.slice(0, match.index);
    const after: string = query.slice(match.index + match[0].length);

    // 'not (--modern)'
    if (after === "" && /^not\s*$/i.test(before) && definition.length === 1 && !isMediaCondition(definition[0])) {
        const negated: RegExpMatchArray | null = definition[0].match(/^not\s+(.*)$/is);

        // 'not screen' is 'screen'
        if (negated != null) {
            return [negated[1]];
        }

        return /^only\s/i.test(definition[0]) ? null : [`not ${definition[0]}`];
    }

    // a media type cannot be used in a media condition
    if (!definition.every(isMediaCondition)) {
        return null;
    }

    // ',' is 'or'
    const condition: string =
        definition.length === 1
            ? wrapMediaCondition(definition[0])
            : `(${definition.map(wrapMediaCondition).join(" or ")})`;

    return [before + condition + after];
}

/**
 * replace the custom media queries of a media query list
 * @param queries
 * @param lookup the media queries of a custom media query, null when it cannot be replaced
 * @param names the names of the custom media queries that are used
 * @returns the media queries, null when a custom media query cannot be replaced
 */
function replaceCustomMediaList(
    queries: string[],
    lookup: (name: string) => string[] | null,
    names: Set<string> | null = null,
): string[] | null {
    const result: string[] = [];
    // the queries that contain custom media queries are processed again
    const stack: string[] = queries.slice().reverse();
    let failed: boolean = false;

    while (stack.length > 0) {
        const query: string = stack.pop() as string;
        const match: RegExpExecArray | null = findCustomMedia(query);

        if (match == null) {
            result.push(query);
            continue;
        }

        names?.add(match[1]);

        const definition: string[] | null = lookup(match[1]);
        const replaced: string[] | null = definition == null ? null : replaceCustomMedia(query, match, definition);

        if (replaced == null) {
            failed = true;

            // the other custom media queries are recorded
            if (names == null) {
                break;
            }

            stack.push(query.slice(match.index + match[0].length));
            continue;
        }

        for (let i = replaced.length - 1; i >= 0; i--) {
            stack.push(replaced[i]);
        }
    }

    return failed ? null : result;
}

/**
 * inline a binary expression into a parens token: (l op r)
 * @param arena
 * @param token
 */
function inlineExpression(arena: AstArena, token: Token): Token[] {
    const result: Token[] = [];

    if (arena.dataTypes[token] === EnumToken.BinaryExpressionTokenType) {
        const chi: Token[] = inlineExpression(arena, arena.field(token, TokenField.L));

        chi.push(arena.createToken(arena.numericValue[token] as EnumToken));

        for (const child of inlineExpression(arena, arena.field(token, TokenField.R))) {
            chi.push(child);
        }

        result.push(arena.createList(EnumToken.ParensTokenType, chi));
    } else {
        result.push(token);
    }

    return result;
}

/**
 * the token that follows a token, whitespace and comments skipped
 * @param arena
 * @param token
 */
function nextSignificantToken(arena: AstArena, token: Token): Token {
    while (
        token !== 0 &&
        (arena.dataTypes[token] === EnumToken.WhitespaceTokenType ||
            arena.dataTypes[token] === EnumToken.CommentTokenType)
    ) {
        token = arena.nextSibling[token];
    }

    return token;
}

/**
 * the variable replaced with its value: `var(--a)` or `var(--a, fallback)` whose value is defined in a replaceable
 * declaration. the fallback is not used: the value of a declaration of `:root` is never the guaranteed-invalid value
 * @param arena
 * @param value
 * @param variableScope
 */
function getReplaceableVariable(
    arena: AstArena,
    value: Token,
    variableScope: Map<string, VariableScopeInfo>,
): VariableScopeInfo | null {
    const name: string | null = getVariableName(arena, value);

    if (name != null) {
        const info: VariableScopeInfo | undefined = variableScope.get(name);

        // the variable declaration may have been released
        if (info?.replaceable && arena.name[info.node] !== 0 && arena.parents[value] !== 0) {
            return info;
        }
    }

    return null;
}

/**
 * the name of the variable of `var(--a)` or `var(--a, fallback)`
 * @param arena
 * @param value
 */
function getVariableName(arena: AstArena, value: Token): string | null {
    const typ: EnumToken = arena.dataTypes[value];

    if (
        typ === EnumToken.MathFunctionTokenType ||
        (typ === EnumToken.WildCardFunctionTokenType && arena.resolveString(arena.stringValue[value]) === "var")
    ) {
        const first: Token = nextSignificantToken(arena, arena.firstToken[value]);
        const next: Token = first === 0 ? 0 : nextSignificantToken(arena, arena.nextSibling[first]);

        if (
            first !== 0 &&
            arena.dataTypes[first] === EnumToken.DashedIdenTokenType &&
            // var(--a) or var(--a, fallback)
            (next === 0 || arena.dataTypes[next] === EnumToken.CommaTokenType)
        ) {
            return arena.resolveString(arena.stringValue[first]);
        }
    }

    return null;
}

/**
 * the declaration contains a variable that can be replaced with its value
 * @param arena
 * @param node
 * @param variableScope
 */
function hasReplaceableVariable(
    arena: AstArena,
    node: AstDeclaration,
    variableScope: Map<string, VariableScopeInfo>,
): boolean {
    // inlined: arena.walkValues(node)
    for (const value of new ValueWalker(arena, node)) {
        if (getReplaceableVariable(arena, value, variableScope) != null) {
            return true;
        }
    }

    return false;
}

/**
 * replace the variables that are declared after the declaration of the variable that references them:
 * `--a: var(--b); --b: red`. a circular reference is not replaced
 * @param arena
 * @param info
 * @param variableScope
 * @param stack the declarations of the variables that are being resolved
 */
function resolveVariable(
    arena: AstArena,
    info: VariableScopeInfo,
    variableScope: Map<string, VariableScopeInfo>,
    stack: AstNode[],
): void {
    if (!stack.includes(info.node) && hasReplaceableVariable(arena, info.node, variableScope)) {
        stack.push(info.node);
        replace(arena, info.node, variableScope, null, stack);
        stack.pop();
    }
}

/**
 * the declaration of a variable is important
 * @param arena
 * @param node
 */
function isImportant(arena: AstArena, node: AstDeclaration): boolean {
    for (let token = arena.lastToken[node]; token !== 0; token = arena.previousSibling[token]) {
        if (arena.dataTypes[token] === EnumToken.ImportantTokenType) {
            return true;
        }
    }

    return false;
}

/**
 * a copy of the value of a variable. `!important` applies to the declaration of the variable, it is not a part of its
 * value: `--a: red !important` is `red`
 * @param arena
 * @param node
 */
function cloneVariableValue(arena: AstArena, node: AstDeclaration): Token[] {
    const tokens: Token[] = arena.tokens(node);

    if (isImportant(arena, node)) {
        while (
            tokens.length > 0 &&
            (arena.dataTypes[tokens[tokens.length - 1]] === EnumToken.ImportantTokenType ||
                arena.dataTypes[tokens[tokens.length - 1]] === EnumToken.WhitespaceTokenType)
        ) {
            tokens.pop();
        }
    }

    return tokens.map((t: Token): Token => arena.clone(t, true));
}

/**
 * replace the variables of a declaration with their values
 * @param arena
 * @param node
 * @param variableScope
 * @param replacedVariables records the variables that are replaced
 * @param stack the declarations of the variables that are being resolved, see {@link resolveVariable}
 * @returns true if a variable is replaced
 */
function replace(
    arena: AstArena,
    node: AstDeclaration,
    variableScope: Map<string, VariableScopeInfo>,
    replacedVariables: Set<VariableScopeInfo> | null = null,
    stack: AstNode[] = [],
): boolean {
    let replaced: boolean = false;

    // inlined: arena.walkValues(node)
    for (const value of new ValueWalker(arena, node)) {
        // the parent of a detached token is the declaration
        const parentValue: Token = arena.getValueParent(value) || node;

        if (
            arena.dataTypes[value] === EnumToken.BinaryExpressionTokenType &&
            parentValue != null &&
            parentValue !== node &&
            // the token belongs to the parent token list (function arguments)
            arena.parents[value] === parentValue
        ) {
            arena.replaceToken(value, ...inlineExpression(arena, value));
        }
    }

    // inlined: arena.walkValues(node)
    for (const value of new ValueWalker(arena, node)) {
        const info: VariableScopeInfo | null = getReplaceableVariable(arena, value, variableScope);

        if (info != null && info.node !== node) {
            resolveVariable(arena, info, variableScope, stack);
            arena.replaceToken(value, ...cloneVariableValue(arena, info.node));
            // the value of the variable contains an hdr color: the declaration is lowered, see Features.LOWER_HDR_COLORS
            arena.flags[node] |= arena.flags[info.node] & EnumAstNodeStatus.HdrColor;
            replacedVariables?.add(info);
            replaced = true;
        }
    }

    return replaced;
}

/**
 * check the colors of a declaration whose variables are replaced: the number of their arguments may have changed,
 * their commas may come from a variable (see {@link EnumAstNodeStatus.ModernColorSyntax}). `rgba(var(--rgb) .03)` is
 * `rgba(0, 0, 0 .03)` with `--rgb: 0, 0, 0`: the color is invalid, the substitution is not completed
 * @param arena
 * @param node
 * @param errors
 * @param options
 * @returns true if a color is invalid
 */
function hasInvalidColor(
    arena: AstArena,
    node: AstDeclaration,
    errors: ErrorDescription[] | undefined,
    options: ParserOptions,
): boolean {
    const colors: Token[] = [];

    // inlined: arena.walkValues(node)
    for (const value of new ValueWalker(arena, node)) {
        if (arena.dataTypes[value] === EnumToken.ColorTokenType && arena.firstToken[value] !== 0) {
            colors.push(value);
        }
    }

    let invalid: boolean = false;

    // a color is checked after the colors it contains: `color-mix(in srgb, red, rgb(var(--a) 0 / .5))`
    for (let i = colors.length - 1; i >= 0; i--) {
        const colorErrors: ErrorDescription[] = [];

        // a color may be invalid before the variables are inlined: the value of a variable is a custom property
        if (getColorStatus(arena, colors[i], colorErrors, true) === ColorStatus.Invalid) {
            invalid = true;

            // the substitution is not completed: the declaration is kept as it is written
            errors?.push({
                action: "ignore",
                message: colorErrors[colorErrors.length - 1]?.message ?? "invalid color",
                node,
                location:
                    options.source == null
                        ? undefined
                        : [
                              options.source.file,
                              ...options.source.lineStarts.getOffsets(arena.getSpanStart(node)),
                          ],
            });
        }
    }

    return invalid;
}

/**
 * replace `var()` with the value of the custom properties, see {@link Features.INLINE_CSS_VARIABLES}
 */
export class InlineCssVariablesFeature {
    /**
     * the node types the feature is applied to
     */
    public accept: Set<EnumToken> = new Set([EnumToken.RuleNodeType, EnumToken.AtRuleNodeType]);

    /**
     * the features run in ascending order
     */
    get ordering() {
        return 2;
    }

    /**
     * when the feature runs: before or after the children of the node are minified
     */
    get processMode(): FeatureWalkMode {
        return FeatureWalkMode.Post;
    }

    /**
     * the enabled features: {@link Features.INLINE_CSS_VARIABLES} and {@link Features.INLINE_CUSTOM_MEDIA}
     */
    public features: number;

    /**
     * @param features the features to apply
     */
    constructor(features: number = Features.INLINE_CSS_VARIABLES) {
        this.features = features;
    }

    /**
     * add the feature to the list when it is enabled by the options
     */
    static register(options: ParserOptions): void {
        const features: number =
            (options.features ?? Features.DEFAULT) & (Features.INLINE_CSS_VARIABLES | Features.INLINE_CUSTOM_MEDIA);

        if (features !== 0) {
            // @ts-ignore
            options.featureList.push(new InlineCssVariablesFeature(features));
        }
    }

    /**
     * the custom media queries of the stylesheet. the circular chains of references are reported
     * @param arena
     * @param ast
     * @param options
     * @param errors
     */
    private static getCustomMedia(
        arena: AstArena,
        ast: AstNode,
        options: ParserOptions,
        errors: ErrorDescription[] | undefined,
    ): CustomMediaRegistry {
        const registry: CustomMediaRegistry = { definitions: [], scopes: new Map() };
        let root: AstNode = ast;

        while (arena.parents[root] !== 0 && arena.dataTypes[root] !== EnumToken.StyleSheetNodeType) {
            root = arena.parents[root];
        }

        InlineCssVariablesFeature.collectCustomMedia(arena, root, registry, {
            definitions: new Map(),
            resolved: new Map(),
            circular: new Set(),
        });

        for (const definition of registry.definitions) {
            if (definition.circular) {
                // a circular chain of references invalidates the custom media queries involved
                arena.flags[definition.node] =
                    (arena.flags[definition.node] & ~EnumAstNodeStatus.StateMask) | EnumAstNodeStatus.ValidationFailed;

                errors?.push({
                    action: "ignore",
                    message: `circular custom media reference: ${definition.name}`,
                    node: definition.node,
                    location:
                        options.source == null
                            ? undefined
                            : [
                                  options.source.file,
                                  ...options.source.lineStarts.getOffsets(arena.getSpanStart(definition.node)),
                              ],
                });
            }
        }

        return registry;
    }

    /**
     * collect the custom media queries of a node in document order. `@custom-media` has no body: the scope of a
     * definition is its first ancestor at-rule or the stylesheet. it is used by the `@media` rules that follow it in
     * that scope, until a new definition with the same name replaces it
     * @param arena
     * @param parent
     * @param registry
     * @param scope the custom media queries in scope before the children of the node
     * @returns the custom media queries in scope after the children of the node
     */
    private static collectCustomMedia(
        arena: AstArena,
        parent: AstNode,
        registry: CustomMediaRegistry,
        scope: CustomMediaScope,
    ): CustomMediaScope {
        for (let node = arena.firstChild[parent]; node !== 0; node = arena.nextSibling[node]) {
            const typ: EnumToken = arena.dataTypes[node];

            if (typ === EnumToken.RuleNodeType) {
                // a style rule is not a scope: its definitions are in scope after it
                if (arena.flags[node] & EnumAstNodeStatus.HasChildren) {
                    scope = InlineCssVariablesFeature.collectCustomMedia(arena, node, registry, scope);
                }

                continue;
            }

            if (typ !== EnumToken.AtRuleNodeType) {
                continue;
            }

            const name: string = arena.resolveString(arena.name[node]);

            if (name === "custom-media") {
                const definition: CustomMediaDefinition | null = InlineCssVariablesFeature.createCustomMedia(arena, node);

                if (definition == null) {
                    continue;
                }

                registry.definitions.push(definition);

                // the new definition replaces the previous one. the scopes before are not updated
                scope = {
                    definitions: new Map(scope.definitions),
                    resolved: new Map(),
                    circular: new Set(),
                };

                scope.definitions.set(definition.name, definition);

                // the circular chains of references are detected in every scope
                for (const name of scope.definitions.keys()) {
                    InlineCssVariablesFeature.resolveCustomMedia(scope, name, []);
                }

                continue;
            }

            if (name === "media") {
                registry.scopes.set(node, scope);
            }

            // an at-rule is a scope: its definitions are not used after it
            if (arena.flags[node] & EnumAstNodeStatus.HasChildren) {
                InlineCssVariablesFeature.collectCustomMedia(arena, node, registry, scope);
            }
        }

        return scope;
    }

    /**
     * the definition of a valid `@custom-media` at-rule
     * @param arena
     * @param node
     */
    private static createCustomMedia(arena: AstArena, node: AstNode): CustomMediaDefinition | null {
        // an invalid custom media query is not inlined
        if ((arena.flags[node] & EnumAstNodeStatus.StateMask) !== EnumAstNodeStatus.Validated) {
            return null;
        }

        const match: RegExpMatchArray | null = arena
            .resolveString(arena.stringValue[node])
            .match(/^(--(?:[a-zA-Z0-9_-]|[^\x00-\x7f]|\\.)+)\s*(.*)$/s);

        if (match == null || match[2] === "") {
            return null;
        }

        // custom property names are case sensitive
        const value: string = match[2]; //.trim(); 

        return {
            node: <AstAtRule>node,
            name: match[1],
            // 'true' matches all media, 'false' matches no media
            queries: value === "true" ? ["all"] : value === "false" ? ["not all"] : splitMediaQueryList(match[2]),
        };
    }

    /**
     * the media queries of a custom media query with the custom media queries it uses replaced
     * @param scope the custom media queries in scope
     * @param name
     * @param stack the definitions being resolved: used to detect circular chains of references
     * @returns null when the custom media query is not defined, when it is part of a circular chain of references, or
     * when a custom media query cannot be replaced
     */
    private static resolveCustomMedia(
        scope: CustomMediaScope,
        name: string,
        stack: CustomMediaDefinition[],
    ): string[] | null {
        const definition: CustomMediaDefinition | undefined = scope.definitions.get(name);

        if (definition == null) {
            return null;
        }

        const index: number = stack.indexOf(definition);

        if (index !== -1) {
            // the definitions of the loop are invalid
            for (let i = index; i < stack.length; i++) {
                stack[i].circular = true;
                scope.circular.add(stack[i]);
            }

            return null;
        }

        if (!scope.resolved.has(definition)) {
            stack.push(definition);

            const resolved: string[] | null = replaceCustomMediaList(
                definition.queries,
                (name: string): string[] | null => InlineCssVariablesFeature.resolveCustomMedia(scope, name, stack),
            );

            stack.pop();
            scope.resolved.set(definition, scope.circular.has(definition) ? null : resolved);

            if (resolved != null && !scope.circular.has(definition)) {
                definition.resolvable = true;
            }
        }

        return scope.circular.has(definition) ? null : (scope.resolved.get(definition) as string[] | null);
    }

    /**
     * the custom media queries are used by an at-rule that is not inlined: they are kept, and so are the custom media
     * queries they use
     * @param scope the custom media queries in scope
     * @param names
     */
    private static keepCustomMedia(scope: CustomMediaScope, names: Set<string>): void {
        for (const name of names) {
            const definition: CustomMediaDefinition | undefined = scope.definitions.get(name);

            if (definition == null || definition.referenced) {
                continue;
            }

            definition.referenced = true;

            const used: Set<string> = new Set();

            replaceCustomMediaList(definition.queries, (): null => null, used);
            InlineCssVariablesFeature.keepCustomMedia(scope, used);
        }
    }

    /**
     * replace the custom media queries of a `@media` rule with the definitions in scope. the rule is unchanged when a
     * custom media query cannot be replaced, or when the media query list is invalid
     * @param arena
     * @param ast
     * @param options
     * @param context
     */
    private static inlineCustomMedia(
        arena: AstArena,
        ast: AstAtRule,
        options: ParserOptions,
        context: { [key: string]: any },
    ): void {
        if (!("customMedia" in context)) {
            context.customMedia = InlineCssVariablesFeature.getCustomMedia(arena, ast, options, context.errors);
        }

        const registry: CustomMediaRegistry = context.customMedia;
        const scope: CustomMediaScope | undefined = registry.scopes.get(ast);
        const prelude: string = arena.resolveString(arena.stringValue[ast]);

        if (scope == null || scope.definitions.size === 0 || findCustomMedia(prelude) == null) {
            return;
        }
        const queries: string[] | null = replaceCustomMediaList(
            splitMediaQueryList(prelude),
            (name: string): string[] | null => InlineCssVariablesFeature.resolveCustomMedia(scope, name, []),
        );
        const node: AstNode | null =
            queries == null
                ? null
                : parseAtRulePrelude(
                      arena,
                      arena.resolveString(arena.name[ast]),
                      queries.join(","),
                      arena.parents[ast],
                      options,
                  );

        if (node == null || (arena.flags[node] & EnumAstNodeStatus.StateMask) !== EnumAstNodeStatus.Validated) {
            const names: Set<string> = new Set();

            replaceCustomMediaList(splitMediaQueryList(prelude), (): null => null, names);
            InlineCssVariablesFeature.keepCustomMedia(scope, names);

            if (node != null) {
                arena.release(node, true);
            }

            return;
        }

        const tokens: Token[] = arena.tokens(node);
        const replaced: Token[] = arena.tokens(ast);

        arena.setTokenList(node, []);
        arena.setTokenList(ast, tokens);
        arena.stringValue[ast] = arena.stringValue[node];

        for (const token of replaced) {
            arena.release(token, true);
        }

        arena.release(node, true);
    }

    /**
     * apply the feature to a node
     *
     * @param arena
     * @param ast
     * @param _options
     * @param parent
     * @param context
     */
    run(
        arena: AstArena,
        ast: AstRule | AstAtRule,
        _options: ParserOptions = {},
        parent: AstRule | AstAtRule | AstStyleSheet,
        context: {
            [key: string]: any;
        },
    ): AstNode | null {
        if (
            this.features & Features.INLINE_CUSTOM_MEDIA &&
            arena.dataTypes[ast] === EnumToken.AtRuleNodeType &&
            arena.resolveString(arena.name[ast]) === "media"
        ) {
            InlineCssVariablesFeature.inlineCustomMedia(arena, <AstAtRule>ast, _options, context);
        }

        // the variables of a mixin or a custom function body are private variables
        if (
            !(this.features & Features.INLINE_CSS_VARIABLES) ||
            !(arena.flags[ast] & EnumAstNodeStatus.HasChildren) ||
            isInTemplate(arena, ast)
        ) {
            return null;
        }

        if (!("variableScope" in context)) {
            context.variableScope = <Map<string, VariableScopeInfo>>new Map();
        }

        // [':root', 'html']
        const isRoot: boolean =
            arena.dataTypes[parent] === EnumToken.StyleSheetNodeType &&
            arena.dataTypes[ast] === EnumToken.RuleNodeType &&
            (arena.raw.get(ast) ?? splitRule(arena.resolveString(arena.name[ast]))).some((segment) =>
                segment.some((s) => s === ":root" || s === "html"),
            );
        const variableScope = context.variableScope;
        let next: AstNode;

        for (let node = arena.firstChild[ast]; node !== 0; node = next) {
            next = arena.nextSibling[node];

            if (arena.dataTypes[node] !== EnumToken.DeclarationNodeType) {
                continue;
            }

            const name: string = arena.resolveString(arena.name[node]);

            // css variable
            if (name.startsWith("--")) {
                const previous: VariableScopeInfo | undefined = variableScope.get(name);

                // an important declaration is not overridden: `:root{--a:red!important}:root{--a:blue}`
                if (
                    isRoot &&
                    previous?.globalScope &&
                    arena.name[previous.node] !== 0 &&
                    isImportant(arena, previous.node) &&
                    !isImportant(arena, node)
                ) {
                    continue;
                }

                // the last declaration wins
                const info = {
                    globalScope: isRoot,
                    // @ts-ignore
                    parent: <Set<AstRule | AstAtRule>>new Set(),
                    declarationCount: 1,
                    replaceable: isRoot,
                    node: <AstDeclaration>node,
                    values: arena.tokens(node).map((t: Token): Token => arena.clone(t, true)),
                };

                info.parent.add(ast);

                variableScope.set(name, info);

                let recursive: boolean = false;

                // inlined: arena.walkValues(node)
                for (const value of new ValueWalker(arena, node)) {
                    if (
                        arena.dataTypes[value] === EnumToken.MathFunctionTokenDefType ||
                        (arena.dataTypes[value] === EnumToken.WildCardFunctionTokenType &&
                            (mathFuncs.includes(arena.resolveString(arena.stringValue[value])) ||
                                arena.resolveString(arena.stringValue[value]) === "var"))
                    ) {
                        recursive = true;
                        break;
                    }
                }

                // a custom property is any value: its invalid colors are not converted, it is kept
                if (recursive && replace(arena, node, variableScope)) {
                    hasInvalidColor(arena, node, undefined, _options);
                }
            } else if (hasReplaceableVariable(arena, node, variableScope)) {
                // the values are restored when the substitution produces an invalid value
                const values: Token[] = arena.tokens(node).map((t: Token): Token => arena.clone(t, true));
                const replacedVariables: Set<VariableScopeInfo> = new Set();

                if (
                    replace(arena, node, variableScope, replacedVariables) &&
                    hasInvalidColor(arena, node, context.errors, _options)
                ) {
                    // the substitution produces an invalid color: the declaration is kept as it is written
                    const substituted: Token[] = arena.tokens(node);

                    arena.setTokenList(node, values);

                    for (const token of substituted) {
                        arena.release(token, true);
                    }

                    // the declarations of the variables are still referenced, they are not removed
                    for (const info of replacedVariables) {
                        info.referenced = true;
                    }
                } else {
                    for (const token of values) {
                        arena.release(token, true);
                    }
                }
            } else {
                replace(arena, node, variableScope);
            }
        }

        return null;
    }

    /**
     * replace the definitions that are no longer used with a comment: the custom media queries and the custom
     * properties
     *
     * @param arena
     * @param _ast
     * @param _options
     * @param context
     */
    cleanup(arena: AstArena, _ast: AstStyleSheet, _options: ParserOptions = {}, context: { [key: string]: any }) {
        // the custom media queries are replaced with a comment, even when they are not used
        if (this.features & Features.INLINE_CUSTOM_MEDIA && !("customMedia" in context)) {
            context.customMedia = InlineCssVariablesFeature.getCustomMedia(arena, _ast, _options, context.errors);
        }

        const registry = <CustomMediaRegistry | undefined>context.customMedia;

        if (registry != null) {
            for (const definition of registry.definitions) {
                // the definitions that are invalid, never replaced, or still used, are kept
                if (
                    definition.circular ||
                    !definition.resolvable ||
                    definition.referenced ||
                    arena.parents[definition.node] === 0
                ) {
                    continue;
                }

                const comment: AstNode = arena.createComment(
                    EnumToken.CommentTokenType,
                    `/* @custom-media ${arena.resolveString(arena.stringValue[definition.node])} */`,
                );

                arena.replaceChild(definition.node, comment);
                arena.detach(definition.node);
            }
        }

        const variableScope = <Map<string, VariableScopeInfo>>context.variableScope;

        if (variableScope == null) {
            return;
        }

        for (const info of variableScope.values()) {
            // the declarations of the variables that are still referenced are kept
            if (info.replaceable && !info.referenced) {
                // drop declarations from :root{}
                for (const parent of info.parent) {
                    if (arena.parents[info.node] === parent) {
                        const comment: AstNode = arena.createComment(
                            EnumToken.CommentTokenType,
                            `/* ${arena.resolveString(arena.name[info.node])}: ${info.values.reduce((acc: string, curr: Token): string => acc + renderValue(arena, curr, { convertColor: false }), "")} */`,
                        );

                        arena.replaceChild(info.node, comment);
                        arena.detach(info.node);
                    }
                }
            }
        }
    }
}
