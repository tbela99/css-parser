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
 * the variable replaced with its value: `var(--a)` whose value is defined in a replaceable declaration
 * @param arena
 * @param value
 * @param variableScope
 */
function getReplaceableVariable(
    arena: AstArena,
    value: Token,
    variableScope: Map<string, VariableScopeInfo>,
): VariableScopeInfo | null {
    const typ: EnumToken = arena.dataTypes[value];

    if (
        typ === EnumToken.MathFunctionTokenType ||
        (typ === EnumToken.WildCardFunctionTokenType && arena.resolveString(arena.stringValue[value]) === "var")
    ) {
        const first: Token = arena.firstToken[value];

        if (
            first !== 0 &&
            arena.nextSibling[first] === 0 &&
            arena.dataTypes[first] === EnumToken.DashedIdenTokenType
        ) {
            const info: VariableScopeInfo | undefined = variableScope.get(
                arena.resolveString(arena.stringValue[first]),
            );

            // the variable declaration may have been released
            if (info?.replaceable && arena.name[info.node] !== 0 && arena.parents[value] !== 0) {
                return info;
            }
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
 * replace the variables of a declaration with their values
 * @param arena
 * @param node
 * @param variableScope
 * @param replacedVariables records the variables that are replaced
 * @returns true if a variable is replaced
 */
function replace(
    arena: AstArena,
    node: AstDeclaration,
    variableScope: Map<string, VariableScopeInfo>,
    replacedVariables: Set<VariableScopeInfo> | null = null,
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

        if (info != null) {
            arena.replaceToken(value, ...arena.tokens(info.node).map((t: Token): Token => arena.clone(t, true)));
            // the value of the variable contains an hdr color: the declaration is lowered, see Features.HDR_COLORS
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

export class InlineCssVariablesFeature {
    public accept: Set<EnumToken> = new Set([EnumToken.RuleNodeType, EnumToken.AtRuleNodeType]);

    get ordering() {
        return 2;
    }

    get processMode(): FeatureWalkMode {
        return FeatureWalkMode.Post;
    }

    static register(options: ParserOptions): void {
        if ((options.features ?? Features.DEFAULT) & Features.INLINE_CSS_VARIABLES) {
            // @ts-ignore
            options.featureList.push(new InlineCssVariablesFeature());
        }
    }

    /**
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
        // the variables of a mixin or a custom function body are private variables
        if (!(arena.flags[ast] & EnumAstNodeStatus.HasChildren) || isInTemplate(arena, ast)) {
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
     *
     * @param arena
     * @param _ast
     * @param _options
     * @param context
     */
    cleanup(arena: AstArena, _ast: AstStyleSheet, _options: ParserOptions = {}, context: { [key: string]: any }) {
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
