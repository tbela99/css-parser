/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.5.0
	License: MIT
 */
import { EnumToken, EnumAstNodeStatus } from '../types.js';
import { renderValue } from '../../printer/render.js';
import { splitRule } from '../minify.js';
import { FeatureWalkMode } from './type.js';
import { mathFuncs } from '../../syntax/constants.js';
import { TokenField } from '../arena.js';
import { ValueWalker } from '../walk.js';
import { isInTemplate } from '../mixins/utils.js';
import { getColorStatus } from '../../syntax/syntax.js';
import { ColorStatus } from '../../syntax/color/utils/validate.js';

/**
 * inline a binary expression into a parens token: (l op r)
 * @param arena
 * @param token
 */
function inlineExpression(arena, token) {
    const result = [];
    if (arena.dataTypes[token] === EnumToken.BinaryExpressionTokenType) {
        const chi = inlineExpression(arena, arena.field(token, TokenField.L));
        chi.push(arena.createToken(arena.numericValue[token]));
        for (const child of inlineExpression(arena, arena.field(token, TokenField.R))) {
            chi.push(child);
        }
        result.push(arena.createList(EnumToken.ParensTokenType, chi));
    }
    else {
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
function replace(arena, node, variableScope) {
    let replaced = false;
    // inlined: arena.walkValues(node)
    for (const value of new ValueWalker(arena, node)) {
        // the parent of a detached token is the declaration
        const parentValue = arena.getValueParent(value) || node;
        if (arena.dataTypes[value] === EnumToken.BinaryExpressionTokenType &&
            parentValue != null &&
            parentValue !== node &&
            // the token belongs to the parent token list (function arguments)
            arena.parents[value] === parentValue) {
            arena.replaceToken(value, ...inlineExpression(arena, value));
        }
    }
    // inlined: arena.walkValues(node)
    for (const value of new ValueWalker(arena, node)) {
        const typ = arena.dataTypes[value];
        if (typ === EnumToken.MathFunctionTokenType ||
            (typ === EnumToken.WildCardFunctionTokenType && arena.resolveString(arena.stringValue[value]) === "var")) {
            const first = arena.firstToken[value];
            if (first !== 0 &&
                arena.nextSibling[first] === 0 &&
                arena.dataTypes[first] === EnumToken.DashedIdenTokenType) {
                const info = (variableScope.get(arena.resolveString(arena.stringValue[first])));
                // the variable declaration may have been released
                if (info?.replaceable && arena.name[info.node] !== 0 && arena.parents[value] !== 0) {
                    arena.replaceToken(value, ...arena.tokens(info.node).map((t) => arena.clone(t, true)));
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
function hasInvalidColor(arena, node, errors, options) {
    const colors = [];
    // inlined: arena.walkValues(node)
    for (const value of new ValueWalker(arena, node)) {
        if (arena.dataTypes[value] === EnumToken.ColorTokenType && arena.firstToken[value] !== 0) {
            colors.push(value);
        }
    }
    let invalid = false;
    // a color is checked after the colors it contains: `color-mix(in srgb, red, rgb(var(--a) 0 / .5))`
    for (let i = colors.length - 1; i >= 0; i--) {
        const colorErrors = [];
        // a color may be invalid before the variables are inlined: the value of a variable is a custom property
        if (getColorStatus(arena, colors[i], colorErrors, true) === ColorStatus.Invalid) {
            invalid = true;
            errors?.push({
                action: "drop",
                message: colorErrors[colorErrors.length - 1]?.message ?? "invalid color",
                node: colors[i],
                location: options.source == null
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
class InlineCssVariablesFeature {
    accept = new Set([EnumToken.RuleNodeType, EnumToken.AtRuleNodeType]);
    get ordering() {
        return 2;
    }
    get processMode() {
        return FeatureWalkMode.Post;
    }
    static register(options) {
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
    run(arena, ast, _options = {}, parent, context) {
        // the variables of a mixin or a custom function body are private variables
        if (!(arena.flags[ast] & EnumAstNodeStatus.HasChildren) || isInTemplate(arena, ast)) {
            return null;
        }
        if (!("variableScope" in context)) {
            context.variableScope = new Map();
        }
        // [':root', 'html']
        const isRoot = arena.dataTypes[parent] === EnumToken.StyleSheetNodeType &&
            arena.dataTypes[ast] === EnumToken.RuleNodeType &&
            (arena.raw.get(ast) ?? splitRule(arena.resolveString(arena.name[ast]))).some((segment) => segment.some((s) => s === ":root" || s === "html"));
        const variableScope = context.variableScope;
        let next;
        for (let node = arena.firstChild[ast]; node !== 0; node = next) {
            next = arena.nextSibling[node];
            if (arena.dataTypes[node] !== EnumToken.DeclarationNodeType) {
                continue;
            }
            const name = arena.resolveString(arena.name[node]);
            // css variable
            if (name.startsWith("--")) {
                // the last declaration wins
                const info = {
                    globalScope: isRoot,
                    // @ts-ignore
                    parent: new Set(),
                    declarationCount: 1,
                    replaceable: isRoot,
                    node: node,
                    values: arena.tokens(node).map((t) => arena.clone(t, true)),
                };
                info.parent.add(ast);
                variableScope.set(name, info);
                let recursive = false;
                // inlined: arena.walkValues(node)
                for (const value of new ValueWalker(arena, node)) {
                    if (arena.dataTypes[value] === EnumToken.MathFunctionTokenDefType ||
                        (arena.dataTypes[value] === EnumToken.WildCardFunctionTokenType &&
                            (mathFuncs.includes(arena.resolveString(arena.stringValue[value])) ||
                                arena.resolveString(arena.stringValue[value]) === "var"))) {
                        recursive = true;
                        break;
                    }
                }
                // a custom property is any value: its invalid colors are not converted, it is kept
                if (recursive && replace(arena, node, variableScope)) {
                    hasInvalidColor(arena, node, undefined, _options);
                }
            }
            else if (replace(arena, node, variableScope) && hasInvalidColor(arena, node, context.errors, _options)) {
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
    cleanup(arena, _ast, _options = {}, context) {
        const variableScope = context.variableScope;
        if (variableScope == null) {
            return;
        }
        for (const info of variableScope.values()) {
            if (info.replaceable) {
                // drop declarations from :root{}
                for (const parent of info.parent) {
                    if (arena.parents[info.node] === parent) {
                        const comment = arena.createComment(EnumToken.CommentTokenType, `/* ${arena.resolveString(arena.name[info.node])}: ${info.values.reduce((acc, curr) => acc + renderValue(arena, curr, { convertColor: false }), "")} */`);
                        arena.replaceChild(info.node, comment);
                        arena.detach(info.node);
                    }
                }
            }
        }
    }
}

export { InlineCssVariablesFeature };
