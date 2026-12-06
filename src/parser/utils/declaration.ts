import type { AstDeclaration, AstNode, ErrorDescription, ParserOptions, Token } from "../../@types/index.d.ts";
import { ColorType, EnumAstNodeStatus, EnumToken } from "../../ast/types.ts";
import { type AstArena, TokenField } from "../../ast/arena.ts";
import { COLORS_NAMES, deprecatedSystemColors, nonStandardColors, systemColors, tokensfuncDefMap, tokensMap, trimTokenSpace, isFunctionDefType } from "../../syntax/constants.ts";
import {
    getColorStatus,
    isColor,
    isColorName,
    isValidColor,
    isWhiteSpace,
    parseColor,
    renamedStandardProperties,
} from "../../syntax/syntax.ts";
import { ColorStatus } from "../../syntax/color/utils/validate.ts";
import { StringFlag } from "../../ast/strings.ts";
import { getParsedSyntax, getSyntaxRule, ValidationSyntaxRule } from "../../validation/config.ts";
import { matchDeclarationSyntax, trimArray } from "../../validation/match.ts";
import type { ValidationMatch } from "../../validation/types.d.ts";
import { ValidationSyntaxGroupEnum, ValidationTokenEnum } from "../../validation/parser/typedef.ts";
import type { ValidationPropertyToken, ValidationToken } from "../../validation/parser/types.d.ts";
import { equalsIgnoreCase, lowercase } from "./text.ts";
import { buildExpression } from "../../ast/math/expression.ts";
import { splitTokenList } from "../../validation/utils/list.ts";

/**
 *
 * @param template
 * @returns
 */
function parseGridTemplate(template: string): string {
    let result: string = "";
    let buffer: string = "";

    for (let i = 0; i < template.length; i++) {
        const char: string = template[i];

        if (isWhiteSpace(<number>char.charCodeAt(0))) {
            while (i + 1 < template.length && isWhiteSpace(<number>template[i + 1].charCodeAt(0))) {
                i++;
            }

            result += buffer + " ";
            buffer = "";
        } else if (char === ".") {
            while (i + 1 < template.length && template[i + 1] === ".") {
                i++;
            }

            if (isWhiteSpace(<number>result.at(-1)?.charCodeAt(0))) {
                result = result.slice(0, -1);
            }

            result += buffer + char;
            buffer = "";
        } else {
            buffer += char;
        }
    }

    return buffer.length > 0 ? result + buffer : result;
}

/**
 * parse the color of an identifier or a color token, see {@link AstArena.visitValues}
 * @param arena
 * @param value
 */
function parseColorToken(arena: AstArena, value: Token): void {
    if (arena.dataTypes[value] === EnumToken.IdenTokenType && isColor(arena, value)) {
        parseColor(arena, value);
    } else if (arena.dataTypes[value] === EnumToken.ColorTokenType) {
        // a valid color that cannot be converted is parsed: rgb(var(--a) 0 0)
        if (isValidColor(arena, value)) {
            parseColor(arena, value);
        }
    }
}

/**
 * parse the color of an identifier, see {@link AstArena.visitValues}
 * @param arena
 * @param value
 */
function parseColorIdent(arena: AstArena, value: Token): void {
    if (arena.dataTypes[value] === EnumToken.IdenTokenType && isColor(arena, value)) {
        parseColor(arena, value);
    }
}

/**
 * Build the declaration node from the name token and the value tokens.
 * @param arena
 * @param name name token id
 * @param tokens
 * @param state
 * @param errors
 */
function createDeclarationNode(
    arena: AstArena,
    name: Token,
    tokens: Token[],
    state: EnumAstNodeStatus,
    errors: ErrorDescription[] | null,
): AstDeclaration {
    // the name is an interned string id: the string is not created
    const node: AstDeclaration = arena.createDeclaration(
        EnumToken.DeclarationNodeType,
        arena.stringValue[name],
        tokens,
        state,
        errors,
    );

    arena.copyLocation(node, name);
    return node;
}

/**
 * the syntax of a declaration: the syntax of the property, or of the descriptor of the at-rule that contains it. null
 * when the property or the descriptor is not known
 * @param nam the name of the declaration
 * @param isAtRule the declaration is in the block of an at-rule
 * @param parentNam the name of the at-rule
 */
function getDeclarationSyntax(nam: string, isAtRule: boolean, parentNam: string | null): ValidationToken[] | null {
    let rules: ValidationSyntaxRule | null;
    let syntaxRules: ValidationToken[] | null | undefined = null;

    if (isAtRule && parentNam !== "import" && parentNam !== "supports" && parentNam !== "media") {
        // check @at-rule description
        // pick up the syntax or reject immediately

        // else do this
        rules = getSyntaxRule(ValidationSyntaxGroupEnum.AtRules, "@" + parentNam);

        if (rules != null) {
            const propertyDescriptors = rules.getPropertyDescriptors();

            if (propertyDescriptors != null) {
                syntaxRules = propertyDescriptors[lowercase(nam)];
            } else {
                syntaxRules =
                    rules.acceptAnyDeclaration && rules.acceptAnyRule
                        ? getParsedSyntax(ValidationSyntaxGroupEnum.Declarations, lowercase(nam))
                        : rules.getBlockRules();
            }
        }
    } else {
        syntaxRules = getParsedSyntax(ValidationSyntaxGroupEnum.Declarations, lowercase(nam));
    }

    // <declaration-list>, <declaration-rule-list> or <block-contents>
    // else
    if (
        syntaxRules == null ||
        (syntaxRules.length === 1 &&
            syntaxRules[0].typ === ValidationTokenEnum.PropertyType &&
            ((syntaxRules[0] as ValidationPropertyToken).val === "declaration-list" ||
                (syntaxRules[0] as ValidationPropertyToken).val === "declaration-rule-list" ||
                (syntaxRules[0] as ValidationPropertyToken).val === "block-contents"))
    ) {
        if (
            isAtRule &&
            (parentNam === "swash" ||
                parentNam === "annotation" ||
                parentNam === "ornaments" ||
                parentNam === "stylistic" ||
                parentNam === "historical-forms")
        ) {
            syntaxRules = getParsedSyntax(ValidationSyntaxGroupEnum.Syntaxes, "font-feature-custom-ident");
        } else if (isAtRule && parentNam === "styleset") {
            syntaxRules = getParsedSyntax(ValidationSyntaxGroupEnum.Syntaxes, "font-feature-custom-ident-list");
        } else if (isAtRule && parentNam === "character-variant") {
            syntaxRules = getParsedSyntax(
                ValidationSyntaxGroupEnum.Syntaxes,
                "font-feature-custom-ident-character-variant",
            );
        } else {
            syntaxRules = getParsedSyntax(ValidationSyntaxGroupEnum.Declarations, lowercase(nam));
        }
    }

    return syntaxRules ?? null;
}

/**
 * Parse declaration
 * @param arena
 * @param tokens
 * @param parent parent node id or at-rule token
 * @param options
 * @param errors
 */

export function parseDeclaration(
    arena: AstArena,
    tokens: Token[],
    parent: AstNode | Token | null,
    options: ParserOptions,
    errors: ErrorDescription[],
): AstDeclaration {
    const name: Token = tokens.shift() as Token;
    let i: number;
    let nam: string = arena.resolveString(arena.stringValue[name]);

    // parent at-rule name
    const isAtRule: boolean =
        parent != null && typeof parent === "number" && arena.dataTypes[parent] === EnumToken.AtRuleNodeType;
    const parentNam: string | null = isAtRule ? arena.resolveString(arena.name[parent as AstNode]) : null;
    let syntaxRules: ValidationToken[] | null = null;
    let success: boolean = true;
    // the value contains a color whose arguments are invalid: the declaration is invalid
    let invalidColor: boolean = false;
    let hasImportantFlag: boolean = false;

    let validate: boolean = !!options.validation;

    if (renamedStandardProperties.has(nam)) {
        nam = renamedStandardProperties.get(nam) as string;
        // inlined: arena.setStr(name, nam)
        arena.stringValue[name] = arena.internString(nam);
    }

    for (i = 0; i < tokens.length; i++) {
        const token = tokens[i];

        if (
            arena.dataTypes[token] === EnumToken.WhitespaceTokenType ||
            arena.dataTypes[token] === EnumToken.CommentTokenType ||
            arena.dataTypes[token] === EnumToken.BadCdoTokenType
        ) {
            continue;
        }

        break;
    }

    if (
        // inlined: arena.typeOf(name)
        (arena.dataTypes[name] !== EnumToken.IdenTokenType &&
            arena.dataTypes[name] !== EnumToken.DashedIdenTokenType) ||
        arena.dataTypes[tokens[i]] !== EnumToken.ColonTokenType
    ) {
        if (tokens.length > 0) {
            arena.spanLocation(name, name, tokens[tokens.length - 1]);
        }

        // unparsed declaration: stored as a raw node
        const node: AstNode = arena.createDeclaration(EnumToken.RawNodeTokenType, "", tokens, null, null);

        arena.copyLocation(node, name);
        return node;
    }

    // value tokens, without the leading and trailing whitespace: a single copy
    let start: number = i + 1;
    let end: number = tokens.length;

    while (start < end && arena.dataTypes[tokens[start]] === EnumToken.WhitespaceTokenType) {
        start++;
    }

    while (end > start && arena.dataTypes[tokens[end - 1]] === EnumToken.WhitespaceTokenType) {
        end--;
    }

    tokens = tokens.slice(start, end);

    // `composes` is a declaration of the CSS modules, it is parsed below: it is not validated
    // inlined: arena.typeOf(name)
    if (validate && arena.dataTypes[name] === EnumToken.IdenTokenType && !equalsIgnoreCase("composes", nam)) {
        syntaxRules = getDeclarationSyntax(nam, isAtRule, parentNam);
    }

    // inlined: arena.typeOf(name)
    if (
        tokens.length === 0 &&
        arena.dataTypes[name] !== EnumToken.DashedIdenTokenType &&
        // the result of a custom function may be empty: `result: <declaration-value>?`
        !(parentNam === "function" && equalsIgnoreCase(arena.resolveString(arena.stringValue[name]), "result"))
    ) {
        errors.push({
            action: "drop",
            message: "declaration value missing",
            node: name,
            // inlined: options.source!.getSourceLocation(arena.getSpanStart(name))
            location: [options.source!.file, ...options.source!.lineStarts.getOffsets(arena.getSpanStart(name))],
        });

        return createDeclarationNode(arena, name, tokens, EnumAstNodeStatus.Invalid, [errors[errors.length - 1]]);
    }

    const stack: Token[] = [];

    let result: ValidationMatch | null = null;
    let token: Token;
    let index: number;

    if (syntaxRules != null) {
        const doNotValidate: boolean = options.validation === false;
        result = doNotValidate ? null : matchDeclarationSyntax(arena, syntaxRules, tokens, options);

        if (doNotValidate || result != null) {
            success = doNotValidate || (result?.success as boolean);

            if (success) {
                arena.visitValues(tokens, parseColorToken);
            }

            if (!doNotValidate && !result?.success && result!.errors!.length > 0) {
                for (index = 0; index < result!.errors!.length; index++) {
                    errors.push(result!.errors![index]);
                }
            }
        }
    }

    for (i = 0; i < tokens.length; i++) {
        token = tokens[i];

        if (
            isFunctionDefType(arena.dataTypes[token]) ||
            arena.dataTypes[token] === EnumToken.StartParensTokenType ||
            arena.dataTypes[token] === EnumToken.BlockStartTokenType
        ) {
            stack.push(token);
            continue;
        }

        if (arena.dataTypes[token] === EnumToken.ColonTokenType && stack.length === 0) {
            stack.push(token);
            continue;
        }

        switch (arena.dataTypes[token]) {
            case EnumToken.Literal:
                // inlined: arena.typeOf(stack.at(-1))
                if (
                    arena.resolveString(arena.stringValue[token]) === "/" &&
                    arena.dataTypes[stack.at(-1) as number] === EnumToken.MathFunctionTokenDefType
                ) {
                    arena.dataTypes[token] = EnumToken.Div;
                } else if (
                    arena.resolveString(arena.stringValue[token]) === "-" &&
                    // inlined: arena.typeOf(stack.at(-1))
                    arena.dataTypes[stack.at(-1) as number] === EnumToken.MathFunctionTokenDefType
                ) {
                    arena.dataTypes[token] = EnumToken.Sub;
                }

                break;

            case EnumToken.Star:
            case EnumToken.Plus:
                arena.dataTypes[token] = tokensMap.get(arena.dataTypes[token]) as EnumToken;

                break;

            case EnumToken.BlockEndTokenType:
                // inlined: arena.typeOf(stack.at(-1))
                if (arena.dataTypes[stack.at(-1) as number] === EnumToken.BlockStartTokenType) {
                    // stack.pop();index = tokens.indexOf(stack.at(-1)!);
                    index = tokens.indexOf(stack.at(-1)!);
                    tokens.splice(i, 1);

                    arena.dataTypes[tokens[index]] = EnumToken.WrappedValuesTokenType;
                    arena.setTokenList(tokens[index], trimArray(arena, tokens.splice(index + 1, i - index - 1)));

                    i = index;
                    stack.pop();
                }

                break;

            case EnumToken.EndParensTokenType:
                if (
                    stack.length > 0 &&
                    (arena.dataTypes[stack[stack.length - 1]] === EnumToken.StartParensTokenType ||
                        isFunctionDefType(arena.dataTypes[stack[stack.length - 1]]))
                ) {
                    index = tokens.indexOf(stack.at(-1)!);

                    tokens.splice(i, 1);

                    arena.dataTypes[tokens[index]] =
                        arena.dataTypes[stack[stack.length - 1]] === EnumToken.StartParensTokenType
                            ? EnumToken.ParensTokenType
                            : (tokensfuncDefMap.get(arena.dataTypes[stack[stack.length - 1]]) as EnumToken);
                    arena.setTokenList(tokens[index], trimArray(arena, tokens.splice(index + 1, i - index - 1)));

                    if (
                        arena.dataTypes[tokens[index]] === EnumToken.WildCardFunctionTokenType &&
                        equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[index]]), "if")
                    ) {
                        const last: Token = arena.lastToken[tokens[index]];

                        if (last !== 0 && arena.dataTypes[last] === EnumToken.SemiColonTokenType) {
                            arena.detach(last);
                        }

                        let foundElse: boolean = false;

                        // inlined: arena.setTokens(tokens[index], ...splitTokenList(...)), the array is passed as is
                        arena.setTokenList(
                            tokens[index],
                            splitTokenList(
                                arena,
                                arena.tokens(tokens[index]),
                                [EnumToken.SemiColonTokenType],
                                true,
                            ).reduce((acc: Token[], curr: Token[]) => {
                                if (foundElse) {
                                    // else already found
                                    // ignore everything after else
                                    // if(media(any-pointer: fine): 30px; else: 44px; media(any-pointer: fine): 23px); -> if(media(any-pointer: fine): 30px; else: 44px;);
                                    return acc;
                                }

                                let index = -1;

                                while (++index < curr.length) {
                                    if (
                                        arena.dataTypes[curr[index]] === EnumToken.IdenTokenType &&
                                        equalsIgnoreCase("else", arena.resolveString(arena.stringValue[curr[index]]))
                                    ) {
                                        foundElse = true;
                                    }

                                    if (arena.dataTypes[curr[index]] === EnumToken.ColonTokenType) {
                                        break;
                                    }
                                }

                                if (foundElse && acc.length > 0) {
                                    const condition: Token = arena.createToken(EnumToken.IfConditionTokenType);

                                    // inlined: arena.setField(condition, TokenField.L, ...trimArray(arena, curr.slice(0, index)))
                                    arena.setTokenList(
                                        arena.fieldList(condition, TokenField.L),
                                        trimArray(arena, curr.slice(0, index)),
                                    );
                                    // inlined: arena.setField(condition, TokenField.R, ...trimArray(arena, arena.typeOf(curr.at(-1)) === EnumToken.SemiColonTokenType ? curr.slice(index + 1, -1) : curr.slice(index + 1)))
                                    arena.setTokenList(
                                        arena.fieldList(condition, TokenField.R),
                                        trimArray(
                                            arena,
                                            arena.dataTypes[curr.at(-1) as number] === EnumToken.SemiColonTokenType
                                                ? curr.slice(index + 1, -1)
                                                : curr.slice(index + 1),
                                        ),
                                    );

                                    const ifElse: Token = arena.createToken(EnumToken.IfElseConditionTokenType);

                                    // inlined: arena.setField(ifElse, TokenField.L, acc[acc.length - 1])
                                    arena.setTokenList(arena.fieldList(ifElse, TokenField.L), [acc[acc.length - 1]]);
                                    // inlined: arena.setField(ifElse, TokenField.R, condition)
                                    arena.setTokenList(arena.fieldList(ifElse, TokenField.R), [condition]);
                                    acc[acc.length - 1] = ifElse;
                                } else {
                                    const condition: Token = arena.createToken(EnumToken.IfConditionTokenType);

                                    // inlined: arena.setField(condition, TokenField.L, ...trimArray(arena, curr.slice(0, index)))
                                    arena.setTokenList(
                                        arena.fieldList(condition, TokenField.L),
                                        trimArray(arena, curr.slice(0, index)),
                                    );
                                    // inlined: arena.setField(condition, TokenField.R, ...trimArray(arena, curr.slice(index + 1)))
                                    arena.setTokenList(
                                        arena.fieldList(condition, TokenField.R),
                                        trimArray(arena, curr.slice(index + 1)),
                                    );
                                    acc.push(condition);
                                }

                                return acc;
                            }, [] as Token[]),
                        );
                    } else if (arena.dataTypes[tokens[index]] === EnumToken.UrlFunctionTokenType) {
                        const url: Token | null = arena.findToken(
                            tokens[index],
                            (arena: AstArena, t: Token) => arena.dataTypes[t] === EnumToken.StringTokenType,
                        );

                        if (
                            url != null &&
                            /^[a-zA-Z0-9/_.-]+$/.test(arena.resolveString(arena.stringValue[url]).slice(1, -1))
                        ) {
                            arena.dataTypes[url] = EnumToken.UrlTokenTokenType;
                            // inlined: arena.setStr(url, arena.resolveString(arena.stringValue[url]).slice(1, -1))
                            arena.stringValue[url] = arena.internString(
                                arena.resolveString(arena.stringValue[url]).slice(1, -1),
                            );
                        }
                    }

                    i = index;

                    if (
                        arena.dataTypes[tokens[index]] === EnumToken.MathFunctionTokenType &&
                        equalsIgnoreCase("calc", arena.resolveString(arena.stringValue[tokens[index]]))
                    ) {
                        // inlined: arena.setTokens(tokens[index], buildExpression(arena, arena.tokens(tokens[index])))
                        arena.setTokenList(tokens[index], [buildExpression(arena, arena.tokens(tokens[index]))]);
                    } else if (arena.dataTypes[tokens[index]] === EnumToken.ColorTokenType) {
                        // the color type is set from the name of the function
                        const unit: number = arena.unit[tokens[index]];
                        const colorErrors: ErrorDescription[] = [];
                        // a valid color may not be converted: `rgb(var(--a) 0 0)`, `rgb(from currentcolor r g b)`
                        const status: ColorStatus = getColorStatus(arena, tokens[index], colorErrors, true);

                        parseColor(arena, tokens[index]);

                        // the arguments of the color are invalid (see checkColorArguments()): `rgb(300 0 0 / 2 3)`.
                        // the color is kept, it is not converted. the declaration is invalid, except a custom
                        // property: its value is any value, it is validated where it is used
                        if (status === ColorStatus.Invalid) {
                            if (arena.dataTypes[name] !== EnumToken.DashedIdenTokenType) {
                                invalidColor = true;

                                errors.push({
                                    action: "drop",
                                    message: colorErrors.at(-1)?.message ?? "invalid color",
                                    node: tokens[index],
                                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(tokens[index]))
                                    location: [
                                        options.source!.file,
                                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(tokens[index])),
                                    ],
                                });
                            }
                        }
                        // `light-dark()` is a color or an image, it is validated with its definition
                        // (`light-dark() = <light-dark-color> | <light-dark-image>`):
                        // `light-dark(url(a.png), var(--a))`
                        else if (
                            status === ColorStatus.NotColor &&
                            !(
                                arena.dataTypes[tokens[index]] === EnumToken.ColorTokenType &&
                                arena.colorType[tokens[index]] === ColorType.LIGHT_DARK
                            )
                        ) {
                            arena.colorType[tokens[index]] = ColorType.NONE;
                            arena.unit[tokens[index]] = unit;
                            arena.dataTypes[tokens[index]] = EnumToken.FunctionTokenType;

                            // a legacy Microsoft filter named like a color function (`name=value` arguments) is a value
                            // of the syntax of the declaration: `filter: alpha(opacity=50)`
                            // (`<-ms-filter-function-legacy>`). the other functions are invalid colors
                            if (
                                result?.success !== true ||
                                arena.findToken(
                                    tokens[index],
                                    (arena: AstArena, t: Token) => arena.dataTypes[t] === EnumToken.DelimTokenType,
                                ) == null
                            ) {
                                success = false;

                                errors.push({
                                    action: "drop",
                                    message: `invalid color`,
                                    node: tokens[index],
                                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(tokens[index]))
                                    location: [
                                        options.source!.file,
                                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(tokens[index])),
                                    ],
                                });
                            }
                        }
                    }

                    stack.pop();
                }

                break;

            case EnumToken.IdenTokenType:
                // the identifiers that are not colors are skipped without reading the string (computed once per id)
                if (arena.stringFlag(arena.stringValue[token], StringFlag.Color, isColorName)) {
                    const val: string = lowercase(arena.resolveString(arena.stringValue[token]));

                    if (val in COLORS_NAMES || val === "currentcolor") {
                        // the lowercase string id: no string is created
                        arena.stringValue[token] = arena.lowerStringId(arena.stringValue[token]);
                        arena.dataTypes[token] = EnumToken.ColorTokenType;
                        // inlined: arena.setColorType(token, ColorType.LIT)
                        arena.colorType[token] = ColorType.LIT;
                    } else if (nonStandardColors.has(val)) {
                        arena.dataTypes[token] = EnumToken.ColorTokenType;
                        // inlined: arena.setColorType(token, ColorType.NON_STD)
                        arena.colorType[token] = ColorType.NON_STD;
                    } else if (systemColors.has(val)) {
                        arena.dataTypes[token] = EnumToken.ColorTokenType;
                        // inlined: arena.setColorType(token, ColorType.SYS)
                        arena.colorType[token] = ColorType.SYS;
                    } else if (deprecatedSystemColors.has(val)) {
                        arena.dataTypes[token] = EnumToken.ColorTokenType;
                        // inlined: arena.setColorType(token, ColorType.DPSYS)
                        arena.colorType[token] = ColorType.DPSYS;
                    }
                }

                break;

            case EnumToken.ImportantTokenType:
                hasImportantFlag = true;
                break;
        }

        if (trimTokenSpace.has(arena.dataTypes[token])) {
            if (arena.dataTypes[tokens[i + 1]] === EnumToken.WhitespaceTokenType) {
                for (let index = i + 1; index < tokens.length - 1; index++) {
                    tokens[index] = tokens[index + 1];
                }

                tokens.length--;
                i--;
                continue;
            }

            if (arena.dataTypes[tokens[i - 1]] === EnumToken.WhitespaceTokenType) {
                for (let index = i - 1; index < tokens.length - 1; index++) {
                    tokens[index] = tokens[index + 1];
                }

                tokens.length--;
                i--;
            }
        }
    }

    if (stack.length > 0) {
        errors.push({
            action: "drop",
            message: "unbalanced token",
            node: stack[stack.length - 1],
            // inlined: options.source!.getSourceLocation(arena.getSpanStart(stack[stack.length - 1]))
            location: [
                options.source!.file,
                ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stack[stack.length - 1])),
            ],
        });

        if (tokens.length > 0) {
            arena.spanLocation(name, name, tokens[tokens.length - 1]);
        }

        return createDeclarationNode(arena, name, tokens, EnumAstNodeStatus.Invalid, result?.errors ?? null);
    }

    arena.visitValues(tokens, parseColorIdent);

    if (
        nam === "grid" ||
        nam === "grid-template-areas" ||
        nam === "grid-template-rows" ||
        nam === "grid-template-columns"
    ) {
        let i: number = 0;

        for (; i < tokens.length; i++) {
            if (arena.dataTypes[tokens[i]] === EnumToken.StringTokenType) {
                if (/[\s.]/.test(arena.resolveString(arena.stringValue[tokens[i]]))) {
                    // inlined: arena.setStr(tokens[i], parseGridTemplate(arena.resolveString(arena.stringValue[tokens[i]])))
                    arena.stringValue[tokens[i]] = arena.internString(
                        parseGridTemplate(arena.resolveString(arena.stringValue[tokens[i]])),
                    );
                }

                if (
                    arena.dataTypes[tokens[i + 1]] === EnumToken.WhitespaceTokenType &&
                    arena.dataTypes[tokens[i + 2]] === EnumToken.StringTokenType
                ) {
                    tokens.splice(i + 1, 1);
                }
            }
        }
    }

    // inlined: arena.typeOf(name)
    // an unknown declaration: the property, or the descriptor of the at-rule, has no syntax definition. it is looked up
    // when the declarations are validated, or when the unknown declarations are rejected (`lenient: false`). it is
    // preserved in lenient mode. `composes` is a declaration of the CSS modules
    if (
        arena.dataTypes[name] === EnumToken.IdenTokenType &&
        !equalsIgnoreCase("composes", nam) &&
        (validate
            ? syntaxRules == null
            : options.lenient === false && getDeclarationSyntax(nam, isAtRule, parentNam) == null)
    ) {
        if (tokens.length > 0) {
            arena.spanLocation(name, name, tokens[tokens.length - 1]);
        }

        if (options.lenient === false && !invalidColor) {
            errors.push({
                action: "drop",
                message: "unknown declaration",
                node: name,
                // inlined: options.source!.getSourceLocation(arena.getSpanStart(name))
                location: [options.source!.file, ...options.source!.lineStarts.getOffsets(arena.getSpanStart(name))],
            });
        }

        return createDeclarationNode(
            arena,
            name,
            tokens,
            (invalidColor ? EnumAstNodeStatus.Invalid : EnumAstNodeStatus.Unknown) |
                (hasImportantFlag ? EnumAstNodeStatus.ImportantDeclaration : 0),
            result?.errors ?? null,
        );
    }

    if (equalsIgnoreCase("composes", nam)) {
        let index: number = -1;

        for (let i = 0; i < tokens.length; i++) {
            if (
                arena.dataTypes[tokens[i]] === EnumToken.IdenTokenType &&
                equalsIgnoreCase("from", arena.resolveString(arena.stringValue[tokens[i]]))
            ) {
                index = i;
                break;
            }
        }

        const left: Token[] = trimArray(arena, index === -1 ? tokens : tokens.slice(0, index));
        const right: Token[] | null = index === -1 ? null : trimArray(arena, tokens.slice(index + 1));
        const composes: Token = arena.createToken(EnumToken.ComposesSelectorNodeType);
        const first: Token = tokens[0];
        const last: Token = index !== -1 && right!.length > 0 ? right![right!.length - 1] : left[left.length - 1];

        // inlined: arena.setField(composes, TokenField.L, ...left)
        arena.setTokenList(arena.fieldList(composes, TokenField.L), left);

        if (right != null && right.length > 0) {
            // inlined: arena.setField(composes, TokenField.R, right[0])
            arena.setTokenList(arena.fieldList(composes, TokenField.R), [right[0]]);
        }

        if (first != null && last != null) {
            arena.spanLocation(composes, first, last);
        }

        tokens = [composes];
    }

    if (tokens.length > 0) {
        arena.spanLocation(name, name, tokens[tokens.length - 1]);
    }

    // a declaration that does not match its syntax is invalid when the declarations are validated (`validation: true`):
    // it is dropped, like the error says. a visitor may preserve it with the state `ValidationFailed`
    let state: EnumAstNodeStatus = invalidColor
        ? EnumAstNodeStatus.Invalid
        : success
          ? result == null
              ? EnumAstNodeStatus.Unvalidated
              : EnumAstNodeStatus.Validated
          : validate
            ? EnumAstNodeStatus.Invalid
            : EnumAstNodeStatus.ValidationFailed;

    if (hasImportantFlag) {
        state |= EnumAstNodeStatus.ImportantDeclaration;
    }

    return createDeclarationNode(arena, name, tokens, state, result?.errors ?? null);
}
