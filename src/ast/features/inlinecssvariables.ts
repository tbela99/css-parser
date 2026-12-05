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
import { EnumAstNodeStatus, EnumToken } from "../types.ts";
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
 * replace the variables of a declaration with their values
 * @param arena
 * @param node
 * @param variableScope
 * @returns true if a variable is replaced
 */
function replace(arena: AstArena, node: AstDeclaration, variableScope: Map<string, VariableScopeInfo>): boolean {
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
                const info: VariableScopeInfo = <VariableScopeInfo>(
                    variableScope.get(arena.resolveString(arena.stringValue[first]))
                );

                // the variable declaration may have been released
                if (info?.replaceable && arena.name[info.node] !== 0 && arena.parents[value] !== 0) {
                    arena.replaceToken(
                        value,
                        ...arena.tokens(info.node).map((t: Token): Token => arena.clone(t, true)),
                    );
                    replaced = true;
                }
            }
        }
    }

    return replaced;
}

/**
 * check the colors of a declaration whose variables are replaced: the number of their arguments may have changed,
 * their commas may come from a variable (see {@link EnumAstNodeStatus.ModernColorSyntax}). `rgba(var(--rgb) .03)` is
 * `rgba(0, 0, 0 .03)` with `--rgb: 0, 0, 0`: the color is invalid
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

            errors?.push({
                action: "drop",
                message: colorErrors[colorErrors.length - 1]?.message ?? "invalid color",
                node: colors[i],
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
        if (options.inlineCssVariables) {
            // @ts-ignore
            options.features.push(new InlineCssVariablesFeature());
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
            } else if (replace(arena, node, variableScope) && hasInvalidColor(arena, node, context.errors, _options)) {
                // a declaration that contains an invalid color is invalid
                arena.flags[node] |= EnumAstNodeStatus.Invalid;
                arena.detach(node);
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
            if (info.replaceable) {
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
