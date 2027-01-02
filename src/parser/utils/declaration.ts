import { parseMode } from "../feature-options.ts";
import type { AstDeclaration, AstNode, ErrorDescription, ParserOptions, Token } from "../../@types/index.d.ts";
import { ColorType, EnumAstNodeStatus, EnumToken, ParseMode } from "../../ast/types.ts";
import { type AstArena, TokenField } from "../../ast/arena.ts";
import {
    COLORS_NAMES,
    deprecatedSystemColors,
    nonStandardColors,
    systemColors,
    tokensfuncDefMap,
    tokensMap,
    trimTokenSpace,
    isFunctionDefType,
    isFunctionType,
    isSubstitutionType,
} from "../../syntax/constants.ts";
import {
    findUnknownUnit,
    getColorStatus,
    isColor,
    isColorName,
    isHexColor,
    isValidColor,
    isWhiteSpace,
    parseColor,
    renamedPrefixedProperties,
    renamedStandardProperties,
} from "../../syntax/syntax.ts";
import { ColorStatus, leafOperand, MathType, mathType } from "../../syntax/color/utils/validate.ts";
import type { MathTypeError } from "../../syntax/color/utils/validate.ts";
import { aliasColorSpace, isHdrColor } from "../../syntax/color/utils/color-type.ts";
import { StringFlag } from "../../ast/strings.ts";
import { StructuralMemo } from "../../ast/cache.ts";
import { getAtRuleSyntax, getParsedSyntax, isDescriptorName, ValidationSyntaxRule } from "../../validation/config.ts";
import { matchDeclarationSyntax, takeValidationTrace, trimArray, validationCache } from "../../validation/match.ts";
import type { ValidationTrace } from "../../validation/trace.ts";
import type { ValidationCache } from "../../validation/match.ts";
import type { ValidationMatch } from "../../validation/types.d.ts";
import { ValidationSyntaxGroupEnum, ValidationTokenEnum } from "../../validation/parser/typedef.ts";
import type { ValidationPropertyToken, ValidationToken } from "../../validation/parser/types.d.ts";
import { separateOperators } from "./at-rule-generic.ts";
import { equalsIgnoreCase, lowercase } from "./text.ts";
import { buildExpression } from "../../ast/math/expression.ts";
import { remapUnits, remapUnitsOf } from "../declaration/remap.ts";
import { renderValue } from "../../printer/render.ts";
import { splitTokenList } from "../../validation/utils/list.ts";
import { opt } from "../../validation/compiled/runtime.ts";

/**
 * collapse the whitespace of a `grid-template-areas` row, and write the empty cells with a single dot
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
 * the line names of a grid property: the identifiers between `[` and `]` are a line names token
 * ({@link EnumToken.LineNamesTokenType}), in the arguments of the functions too (`repeat(2, [a] 1fr)`)
 * @param arena
 * @param tokens
 * @returns the tokens, with the line names
 */
function parseLineNames(arena: AstArena, tokens: Token[]): Token[] {
    let result: Token[] = tokens;

    for (let i = 0; i < result.length; i++) {
        const token: Token = result[i];

        if (arena.dataTypes[token] === EnumToken.AttrStartTokenType) {
            let j: number = i + 1;

            while (
                j < result.length &&
                (arena.dataTypes[result[j]] === EnumToken.IdenTokenType ||
                    arena.dataTypes[result[j]] === EnumToken.WhitespaceTokenType ||
                    arena.dataTypes[result[j]] === EnumToken.CommentTokenType)
            ) {
                j++;
            }

            if (j === result.length || arena.dataTypes[result[j]] !== EnumToken.AttrEndTokenType) {
                continue;
            }

            const list: Token = arena.createToken(EnumToken.LineNamesTokenType);

            arena.setSpan(list, arena.getSourceId(token), arena.getSpanStart(token), arena.getSpanEnd(result[j]));
            // the identifiers, separated by a whitespace: `[a b]`
            const names: Token[] = [];

            for (let k = i + 1; k < j; k++) {
                if (arena.dataTypes[result[k]] === EnumToken.IdenTokenType) {
                    if (names.length > 0) {
                        names.push(arena.createToken(EnumToken.WhitespaceTokenType));
                    }

                    names.push(result[k]);
                }
            }

            arena.setTokenList(list, names);

            if (result === tokens) {
                result = tokens.slice();
            }

            result.splice(i, j - i + 1, list);
            continue;
        }

        if (arena.firstToken[token] !== 0 && arena.dataTypes[token] !== EnumToken.LineNamesTokenType) {
            const children: Token[] = arena.tokens(token);
            const values: Token[] = parseLineNames(arena, children);

            if (values !== children) {
                arena.setTokenList(token, values);
            }
        }
    }

    return result;
}

/**
 * the flags set by the check of the arguments of a color, see {@link checkColor}
 */
const colorCheckFlags: number =
    EnumAstNodeStatus.LegacyColorSyntax | EnumAstNodeStatus.ModernColorSyntax | EnumAstNodeStatus.ValidationFailed;

/**
 * the status of a color whose arguments are checked (see {@link getColorStatus}), the flags the check sets on the
 * color and the message of the last error
 *
 * @internal
 */
export interface ColorCheck {
    /**
     * the result of the check
     */
    status: ColorStatus;
    /**
     * the flags of the color node
     */
    flags: number;
    /**
     * the reason why the color is not valid
     */
    message: string | undefined;
}

/**
 * the token that makes an invalid color invalid (see {@link getColorStatus}), the color when it is valid. the color is
 * checked again: the check of a color marked as invalid stops at its flag, the flags are restored. a color that
 * contains an invalid color points to the token that makes that color invalid
 * @param arena
 * @param color
 */
export function colorErrorNode(arena: AstArena, color: Token): Token {
    while (
        arena.dataTypes[color] === EnumToken.ColorTokenType &&
        (arena.flags[color] & EnumAstNodeStatus.ValidationFailed) !== 0
    ) {
        const flags: number = arena.flags[color];
        const errors: ErrorDescription[] = [];

        arena.flags[color] &= ~EnumAstNodeStatus.ValidationFailed;
        getColorStatus(arena, color, errors, true);
        arena.flags[color] = flags;

        const node: Token | AstNode | null | undefined = errors.at(-1)?.node;

        if (typeof node !== "number" || node === color) {
            break;
        }

        color = node;
    }

    return color;
}

/**
 * the token an error points to, see {@link ErrorDescription.node}: the token of an invalid color that makes it invalid
 * (see {@link colorErrorNode}), the operand of a math function whose operands have incompatible types: `2deg` in
 * `min(1px, 2deg)`. other tokens are returned as they are
 * @param arena
 * @param node
 */
export function errorNode(arena: AstArena, node: Token): Token {
    if (node === 0 || node == null) {
        return node;
    }

    if (
        arena.dataTypes[node] === EnumToken.ColorTokenType &&
        (arena.flags[node] & EnumAstNodeStatus.ValidationFailed) !== 0
    ) {
        return colorErrorNode(arena, node);
    }

    if (arena.dataTypes[node] === EnumToken.MathFunctionTokenType) {
        const error: MathTypeError = { node: 0 };

        if (mathType(arena, node, null, error) === MathType.Invalid && error.node !== 0) {
            return leafOperand(arena, error.node);
        }
    }

    return node;
}

/**
 * point an error of the validation to the token that is not valid, with its location, see {@link errorNode}. an error
 * without a token (a value that ends before a mandatory syntax) is located at the last token of the value
 * @param arena
 * @param options
 * @param error
 * @param tokens the value tokens
 */
export function preciseError(arena: AstArena, options: ParserOptions, error: ErrorDescription, tokens: Token[]): void {
    const node: Token | null = typeof error.node === "number" && error.node !== 0 ? errorNode(arena, error.node) : null;

    if (node != null && node !== error.node) {
        error.node = node;
        error.location = errorLocation(arena, options, node) ?? error.location;
    } else if (error.location == null) {
        error.location = errorLocation(arena, options, node ?? tokens[tokens.length - 1]);
    }
}

/**
 * the location of an error, see {@link ErrorDescription.location}: the location of the token, of the closest of its
 * parents that has one when it has none. undefined when there is no source
 * @param arena
 * @param options
 * @param node
 */
export function errorLocation(
    arena: AstArena,
    options: ParserOptions,
    node: Token | null | undefined,
): [string | null, number, number] | undefined {
    if (options.source == null) {
        return undefined;
    }

    while (node != null && node !== 0 && (arena.flags[node] & EnumAstNodeStatus.HasLocation) === 0) {
        node = arena.parents[node];
    }

    if (node == null || node === 0) {
        return undefined;
    }

    return [options.source.file, ...options.source.lineStarts.getOffsets(arena.getSpanStart(node))] as [
        string | null,
        number,
        number,
    ];
}

/**
 * check a color and its arguments when it is parsed, see {@link getColorStatus}. the check only depends on the
 * structure of the color (its tokens and the invalid colors it contains): identical colors are checked once per arena
 * (a memo of the validation cache of the arena, see {@link validationCache}), the flags of the check are set on the
 * other occurrences. a color already checked (a flag
 * of the check is set) is checked again
 * @param arena
 * @param token
 *
 * @internal
 */
export function checkColor(arena: AstArena, token: Token): ColorCheck {
    const memo: StructuralMemo<ColorCheck> | null =
        (arena.flags[token] & colorCheckFlags) === 0
            ? ((validationCache(arena, true) as ValidationCache).colors ??= new StructuralMemo())
            : null;
    const slot: number = memo === null ? -1 : memo.token(arena, token);
    // inlined: memo.get(slot)
    let check: ColorCheck | undefined = memo === null ? undefined : memo.values[slot];

    if (check !== undefined) {
        arena.flags[token] |= check.flags;
        return check;
    }

    const errors: ErrorDescription[] = [];
    const status: ColorStatus = getColorStatus(arena, token, errors, true);

    check = { status, flags: arena.flags[token] & colorCheckFlags, message: errors.at(-1)?.message };

    if (memo !== null) {
        memo.values[slot] = check;
    }

    return check;
}

/**
 * parse the color of an identifier or a color token, see {@link AstArena.visitValues}
 * @param arena
 * @param value
 */
/**
 * the kind of the arguments of `light-dark()`, see {@link lightDarkKind}
 */
const enum LightDarkKind {
    /**
     * an argument is not an image: `light-dark(red, url(a.png))`
     */
    NotImage,
    /**
     * the arguments are generic values (`var()`, `env()`, `attr()`, `--fn()`): the context tells whether it is a color
     * or an image: `light-dark(var(--a), var(--b))`
     */
    Generic,
    /**
     * the arguments are images (`<light-dark-image>`): `url()`, an image function, `none`, `light-dark()` of images, or
     * a generic value: `light-dark(var(--a), url(a.png))`
     */
    Image,
}

/**
 * the kind of the arguments of `light-dark()`
 * @param arena
 * @param token the `light-dark()` token
 *
 * @private
 */
function lightDarkKind(arena: AstArena, token: Token): LightDarkKind {
    let count: number = 0;
    let image: boolean = false;

    for (let curr: Token = arena.firstToken[token]; curr !== 0; curr = arena.nextSibling[curr]) {
        switch (arena.dataTypes[curr]) {
            case EnumToken.CommaTokenType:
            case EnumToken.WhitespaceTokenType:
            case EnumToken.CommentTokenType:
                continue;

            case EnumToken.UrlFunctionTokenType:
            case EnumToken.ImageFunctionTokenType:
            case EnumToken.ImageTokenType:
                image = true;
                break;

            case EnumToken.IdenTokenType:
                if (!equalsIgnoreCase(arena.resolveString(arena.stringValue[curr]), "none")) {
                    return LightDarkKind.NotImage;
                }

                image = true;
                break;

            case EnumToken.ColorTokenType: {
                // `light-dark()` of images: `light-dark(light-dark(url(a.png), none), url(b.png))`
                const kind: LightDarkKind =
                    arena.colorType[curr] === ColorType.LIGHT_DARK
                        ? lightDarkKind(arena, curr)
                        : LightDarkKind.NotImage;

                if (kind === LightDarkKind.NotImage) {
                    return kind;
                }

                image ||= kind === LightDarkKind.Image;
                break;
            }

            case EnumToken.WildCardFunctionTokenType:
            case EnumToken.AttrFunctionTokenType:
            case EnumToken.CustomFunctionTokenType:
                break;

            default:
                return LightDarkKind.NotImage;
        }

        count++;
    }

    return count !== 2 ? LightDarkKind.NotImage : image ? LightDarkKind.Image : LightDarkKind.Generic;
}

/**
 * `light-dark()` is an image: its arguments are images, or generic values where the declaration accepts an image and
 * not a color, see {@link isImageContext}
 * @param arena
 * @param token the `light-dark()` token
 * @param nam the name of the declaration
 * @param parent the node that contains the declaration
 * @param isAtRule the declaration is in the block of an at-rule
 * @param parentNam the name of the at-rule
 *
 * @private
 */
function isLightDarkImage(
    arena: AstArena,
    token: Token,
    nam: string,
    parent: AstNode | Token | null,
    isAtRule: boolean,
    parentNam: string | null,
): boolean {
    const kind: LightDarkKind = lightDarkKind(arena, token);

    if (kind !== LightDarkKind.Generic) {
        return kind === LightDarkKind.Image;
    }

    const syntax: ValidationToken[] | null = nam.startsWith("--")
        ? null
        : getDeclarationSyntax(arena, nam, parent, isAtRule, parentNam);

    return syntax != null && isImageContext(syntax);
}

/**
 * `none` is the alternative of `<image>` in the syntax of a declaration, by syntax, see {@link isNoneImageContext}
 */
const noneImageContexts: WeakMap<ValidationToken[], boolean> = new WeakMap();

/**
 * true if `none` is the alternative of `<image>` in the syntax of a declaration (`<bg-image> = <image> | none`), and
 * nowhere else: `background-image`, `mask-image`, `list-style-image`, `border-image-source`, `background`. `none` is a
 * constant that matches `<image>` there. `list-style: none` may be `list-style-type: none`, `content: none` is a keyword
 * @param syntax the syntax of the declaration
 *
 * @private
 */
function isNoneImageContext(syntax: ValidationToken[]): boolean {
    let result: boolean | undefined = noneImageContexts.get(syntax);

    if (result === undefined) {
        // `<image> | none` is found
        let found: boolean = false;
        // `none` is found elsewhere
        let other: boolean = false;
        // the types and the properties that are visited
        const visited: Set<string> = new Set();
        const visit = (value: unknown): void => {
            if (Array.isArray(value)) {
                for (const item of value) {
                    visit(item);
                }

                return;
            }

            if (value == null || typeof value !== "object") {
                return;
            }

            const token = value as ValidationToken & { val?: unknown; chi?: unknown };

            if (token.typ === ValidationTokenEnum.PipeToken && Array.isArray(token.chi)) {
                // the alternatives that are a single token
                const single: Array<ValidationToken & { val?: unknown }> = (token.chi as unknown[])
                    .filter((alternative: unknown) => Array.isArray(alternative) && alternative.length === 1)
                    .map((alternative: unknown) => (alternative as Array<ValidationToken & { val?: unknown }>)[0]);

                if (
                    single.some((t) => t.typ === ValidationTokenEnum.PropertyType && t.val === "image") &&
                    single.some((t) => t.typ === ValidationTokenEnum.Keyword && t.val === "none")
                ) {
                    found = true;

                    // the other alternatives
                    for (const alternative of token.chi as unknown[]) {
                        if (
                            !(
                                Array.isArray(alternative) &&
                                alternative.length === 1 &&
                                alternative[0].typ === ValidationTokenEnum.Keyword
                            )
                        ) {
                            visit(alternative);
                        }
                    }

                    return;
                }
            }

            if (token.typ === ValidationTokenEnum.Keyword && token.val === "none") {
                other = true;
                return;
            }

            if (
                (token.typ === ValidationTokenEnum.PropertyType || token.typ === ValidationTokenEnum.DeclarationType) &&
                typeof token.val === "string" &&
                token.val !== "image"
            ) {
                const key: string = token.typ + ":" + token.val;

                if (!visited.has(key)) {
                    visited.add(key);
                    visit(
                        getParsedSyntax(
                            token.typ === ValidationTokenEnum.PropertyType
                                ? ValidationSyntaxGroupEnum.Syntaxes
                                : ValidationSyntaxGroupEnum.Declarations,
                            token.val,
                        ),
                    );
                }
            }

            for (const key in token) {
                if (
                    key !== "typ" &&
                    key !== "val" &&
                    typeof (token as unknown as Record<string, unknown>)[key] === "object"
                ) {
                    visit((token as unknown as Record<string, unknown>)[key]);
                }
            }
        };

        visit(syntax);
        result = found && !other;
        noneImageContexts.set(syntax, result);
    }

    return result;
}

/**
 * the syntax of a declaration accepts `<image>` and does not accept `<color>`, by syntax, see {@link isImageContext}
 */
const imageContexts: WeakMap<ValidationToken[], boolean> = new WeakMap();

/**
 * true if the syntax of a declaration accepts `<image>` and does not accept `<color>`: `background-image`,
 * `mask-image`, `list-style-image`. `light-dark(var(--a), var(--b))` is an image there. `background` accepts both: it
 * is a color
 * @param syntax the syntax of the declaration
 *
 * @private
 */
function isImageContext(syntax: ValidationToken[]): boolean {
    let result: boolean | undefined = imageContexts.get(syntax);

    if (result === undefined) {
        let image: boolean = false;
        let color: boolean = false;
        // the types and the properties that are visited
        const visited: Set<string> = new Set();
        const visit = (value: unknown): void => {
            if (Array.isArray(value)) {
                for (const item of value) {
                    visit(item);
                }

                return;
            }

            if (value == null || typeof value !== "object") {
                return;
            }

            const token = value as ValidationToken & { val?: unknown };

            if (
                (token.typ === ValidationTokenEnum.PropertyType || token.typ === ValidationTokenEnum.DeclarationType) &&
                typeof token.val === "string"
            ) {
                if (token.typ === ValidationTokenEnum.PropertyType && token.val === "image") {
                    image = true;
                } else if (token.typ === ValidationTokenEnum.PropertyType && token.val === "color") {
                    color = true;
                } else {
                    const key: string = token.typ + ":" + token.val;

                    if (!visited.has(key)) {
                        visited.add(key);
                        visit(
                            getParsedSyntax(
                                token.typ === ValidationTokenEnum.PropertyType
                                    ? ValidationSyntaxGroupEnum.Syntaxes
                                    : ValidationSyntaxGroupEnum.Declarations,
                                token.val,
                            ),
                        );
                    }
                }
            }

            for (const key in token) {
                if (
                    key !== "typ" &&
                    key !== "val" &&
                    typeof (token as unknown as Record<string, unknown>)[key] === "object"
                ) {
                    visit((token as unknown as Record<string, unknown>)[key]);
                }
            }
        };

        visit(syntax);
        result = image && !color;
        imageContexts.set(syntax, result);
    }

    return result;
}

/**
 * parse a color: an identifier or a color function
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
 * the value visited by {@link parseColorIdent} contains an hdr color, see {@link EnumAstNodeStatus.HdrColor}
 */
let hasHdrColor: boolean = false;

/**
 * parse the color of an identifier, see {@link AstArena.visitValues}
 * @param arena
 * @param value
 */
function parseColorIdent(arena: AstArena, value: Token): void {
    if (arena.dataTypes[value] === EnumToken.IdenTokenType && isColor(arena, value)) {
        parseColor(arena, value);
    } else if (!hasHdrColor && isHdrColor(arena, value) && isColor(arena, value)) {
        // the hdr colors are validated like the other colors: the colors that have a valid syntax are lowered
        hasHdrColor = true;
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
 * true if an at-rule has at least one descriptor, see {@link isDisallowedDescriptor}
 * @param descriptors the descriptors of the at-rule
 */
function hasDescriptors(descriptors: Record<string, ValidationToken[]>): boolean {
    for (const _ in descriptors) {
        return true;
    }

    return false;
}

/**
 * true if a declaration exists but is not allowed in the block of an at-rule: the at-rule has descriptors and its body
 * syntax is a `<declaration-list>` (`@font-face`, `@property`), its declarations are its descriptors. `color` is not
 * allowed in `@font-face`, neither is `size` (a descriptor of `@page`). `foo` is unknown. the properties are allowed in a `<declaration-rule-list>` (`@page`) or a
 * `<rule-list>` (`@container`)
 * @param arena
 * @param nam the name of the declaration
 * @param parent the at-rule
 * @param isAtRule the declaration is in the block of an at-rule
 * @param parentNam the name of the at-rule
 */
export function isDisallowedDescriptor(
    arena: AstArena,
    nam: string,
    parent: AstNode | Token | null,
    isAtRule: boolean,
    parentNam: string | null,
): boolean {
    if (!isAtRule || parent == null || parentNam === "import" || parentNam === "supports" || parentNam === "media") {
        return false;
    }

    const rules: ValidationSyntaxRule | null = getAtRuleSyntax(arena, arena.name[parent as AstNode]);
    const descriptors: Record<string, ValidationToken[]> | null = rules?.getPropertyDescriptors() ?? null;
    const block: ValidationToken[] | null = rules?.getBlockRules() ?? null;

    return (
        descriptors != null &&
        descriptors[nam] == null &&
        // a user at-rule without descriptors has an empty list: its body syntax decides
        hasDescriptors(descriptors) &&
        // the declaration exists: a property, or the descriptor of another at-rule (`font-display` in `@counter-style`)
        (getParsedSyntax(ValidationSyntaxGroupEnum.Declarations, nam) != null || isDescriptorName(nam)) &&
        block !== null &&
        block.length === 1 &&
        block[0].typ === ValidationTokenEnum.PropertyType &&
        (block[0] as ValidationPropertyToken).val === "declaration-list"
    );
}

/**
 * the syntax of a declaration: the syntax of the property, or of the descriptor of the at-rule that contains it. null
 * when the property or the descriptor is not known
 * @param arena
 * @param nam the name of the declaration
 * @param parent the node that contains the declaration
 * @param isAtRule the declaration is in the block of an at-rule
 * @param parentNam the name of the at-rule
 */
export function getDeclarationSyntax(
    arena: AstArena,
    nam: string,
    parent: AstNode | Token | null,
    isAtRule: boolean,
    parentNam: string | null,
): ValidationToken[] | null {
    let rules: ValidationSyntaxRule | null;
    let syntaxRules: ValidationToken[] | null | undefined = null;

    if (isAtRule && parentNam !== "import" && parentNam !== "supports" && parentNam !== "media") {
        // check @at-rule description
        // pick up the syntax or reject immediately

        // else do this
        rules = getAtRuleSyntax(arena, arena.name[parent as AstNode]);

        if (rules != null) {
            const propertyDescriptors = rules.getPropertyDescriptors();

            if (propertyDescriptors != null) {
                syntaxRules = propertyDescriptors[nam];
            } else {
                syntaxRules =
                    rules.acceptAnyDeclaration && rules.acceptAnyRule
                        ? getParsedSyntax(ValidationSyntaxGroupEnum.Declarations, nam)
                        : rules.getBlockRules();
            }
        }
    } else {
        syntaxRules = getParsedSyntax(ValidationSyntaxGroupEnum.Declarations, nam);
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
            syntaxRules = getParsedSyntax(ValidationSyntaxGroupEnum.Declarations, nam);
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

/**
 * the text of a token in an error message: `solid`, `5px`, `rgb()`
 * @param arena
 * @param token
 */
function unexpectedTokenText(arena: AstArena, token: Token): string {
    return renderValue(arena, token) + (isFunctionDefType(arena.dataTypes[token]) ? ")" : "");
}

/**
 * `!important` may contain whitespace and comments: `top: 0 ! important`. the tokens are replaced by a single token
 * @param arena
 * @param tokens
 */
function joinImportant(arena: AstArena, tokens: Token[]): void {
    const last: Token = tokens[tokens.length - 1];

    if (
        tokens.length < 2 ||
        arena.dataTypes[last] !== EnumToken.IdenTokenType ||
        !arena.stringEqualsIgnoreCase(arena.stringValue[last], "important")
    ) {
        return;
    }

    let i: number = tokens.length - 2;

    while (
        i > 0 &&
        (arena.dataTypes[tokens[i]] === EnumToken.WhitespaceTokenType ||
            arena.dataTypes[tokens[i]] === EnumToken.CommentTokenType)
    ) {
        i--;
    }

    if (
        arena.dataTypes[tokens[i]] !== EnumToken.LiteralTokenType ||
        !arena.stringEquals(arena.stringValue[tokens[i]], "!")
    ) {
        return;
    }

    arena.dataTypes[tokens[i]] = EnumToken.ImportantTokenType;
    arena.stringValue[tokens[i]] = arena.internString("!important");
    arena.spanLocation(tokens[i], tokens[i], last);
    tokens.length = i + 1;
}

/**
 * the hash tokens whose name starts with an escaped digit are colors: `#\\31 23` is `#123`
 * @param arena
 * @param tokens
 */
function parseEscapedColors(arena: AstArena, tokens: Token[]): void {
    for (const token of tokens) {
        if (arena.dataTypes[token] !== EnumToken.HashTokenType) {
            continue;
        }

        const value: string = arena
            .resolveString(arena.stringValue[token])
            .replace(/\\([\da-f]{1,6})\s?/i, (_: string, digits: string) => String.fromCodePoint(parseInt(digits, 16)));

        if (isHexColor(value)) {
            arena.dataTypes[token] = EnumToken.ColorTokenType;
            arena.colorType[token] = ColorType.HEX;
            arena.stringValue[token] = arena.internString(value);
        }
    }
}

/**
 * true if a value token is vendor prefixed: an identifier or a function whose name starts with a vendor prefix,
 * `-webkit-box`, `-moz-calc()`
 * @param arena
 * @param token
 */
function isVendorPrefixed(arena: AstArena, token: Token): boolean {
    const type: EnumToken = arena.dataTypes[token];

    if (type !== EnumToken.IdenTokenType && !isFunctionType(type) && !isFunctionDefType(type)) {
        return false;
    }

    const value: string = arena.resolveString(arena.stringValue[token]);

    return value.charCodeAt(0) === 0x2d && value.charCodeAt(1) !== 0x2d && value.indexOf("-", 2) > 1;
}

/**
 * the innermost parenthesis, bracket or function of a list of tokens that is not closed, 0 when they are balanced. a
 * block (`{`) may be open: it is a token of the list
 * @param arena
 * @param tokens
 */
export function unclosedToken(arena: AstArena, tokens: Token[]): Token {
    const dataTypes: Uint8Array = arena.dataTypes;
    const open: Token[] = [];

    for (let i = 0; i < tokens.length; i++) {
        const type: EnumToken = dataTypes[tokens[i]];

        if (type === EnumToken.StartParensTokenType || type === EnumToken.AttrStartTokenType || isFunctionDefType(type)) {
            open.push(tokens[i]);
        } else if (
            open.length > 0 &&
            (type === EnumToken.AttrEndTokenType
                ? dataTypes[open[open.length - 1]] === EnumToken.AttrStartTokenType
                : type === EnumToken.EndParensTokenType &&
                  dataTypes[open[open.length - 1]] !== EnumToken.AttrStartTokenType)
        ) {
            open.pop();
        }
    }

    return open.length > 0 ? open[open.length - 1] : 0;
}

/**
 * map the tokens of a value parsed in a skip mode (see {@link ParseMode.WHITE_SPACE}) in one pass: the functions and
 * the parentheses take their types and their arguments (`FunctionTokenDefType` is `FunctionTokenType`), the blocks are
 * wrapped values, `*` and `+` are operators. nothing else is done: the expressions are not built, the colors are not
 * checked, the values are not validated, the tokens are written as they are in the source. the whitespace around `*`,
 * `/`, `,`, `:` and `;` is removed like the other skip mode values
 * @param arena
 * @param tokens the tokens of the value
 * @param stack the tokens that are not closed: a function, a parenthesis, a block, a colon out of a function that is
 * not in a custom property. the declaration is invalid when it is not empty
 * @param custom the declaration is a custom property: its value is any value
 * @returns the tokens of the value
 */
function mapValueTokens(arena: AstArena, tokens: Token[], stack: Token[], custom: boolean): Token[] {
    const dataTypes: Uint8Array = arena.dataTypes;
    const out: Token[] = [];
    // the index in `out` of the tokens of the stack
    const starts: number[] = [];

    for (let i: number = 0; i < tokens.length; i++) {
        const token: Token = tokens[i];
        let type: EnumToken = dataTypes[token];

        if (isFunctionDefType(type) || type === EnumToken.StartParensTokenType || type === EnumToken.BlockStartTokenType) {
            stack.push(token);
            starts.push(out.length);
            out.push(token);
            continue;
        }

        if (type === EnumToken.EndParensTokenType || type === EnumToken.BlockEndTokenType) {
            const open: EnumToken = stack.length > 0 ? dataTypes[stack[stack.length - 1]] : EnumToken.EOFTokenType;

            if (
                type === EnumToken.EndParensTokenType
                    ? open === EnumToken.StartParensTokenType || isFunctionDefType(open)
                    : open === EnumToken.BlockStartTokenType
            ) {
                const start: number = starts.pop() as number;
                const opener: Token = stack.pop() as Token;

                dataTypes[opener] =
                    open === EnumToken.StartParensTokenType
                        ? EnumToken.ParensTokenType
                        : open === EnumToken.BlockStartTokenType
                          ? EnumToken.WrappedValuesTokenType
                          : (tokensfuncDefMap.get(open) as EnumToken);
                arena.setTokenList(opener, trimArray(arena, out.splice(start + 1)));
                continue;
            }
        } else if (type === EnumToken.Star || type === EnumToken.Plus) {
            type = dataTypes[token] = tokensMap.get(type) as EnumToken;
        } else if (type === EnumToken.ColonTokenType && stack.length === 0 && !custom) {
            // a colon that is not in a function is not balanced
            stack.push(token);
        }

        // the whitespace around the separators is removed, not around `+` and `-`
        if (type === EnumToken.WhitespaceTokenType) {
            if (out.length > 0 && isTrimmedSeparator(dataTypes[out[out.length - 1]])) {
                continue;
            }
        } else if (isTrimmedSeparator(type) && out.length > 0 && dataTypes[out[out.length - 1]] === EnumToken.WhitespaceTokenType) {
            out.pop();
        }

        out.push(token);
    }

    return out;
}

/**
 * true if the whitespace around a token of a skip mode value is removed, see {@link mapValueTokens}
 * @param type
 */
function isTrimmedSeparator(type: EnumToken): boolean {
    return type !== EnumToken.Add && type !== EnumToken.Sub && trimTokenSpace.has(type);
}

/**
 * the children of a function or a block of the value tokens, between its opener and its closing token: they are
 * replaced by holes (0), with the closing token, see parseDeclaration()
 * @param tokens the value tokens
 * @param open the index of the opener
 * @param close the index of the closing token
 * @returns the children, without the holes
 */
function closeTokens(tokens: Token[], open: number, close: number): Token[] {
    const children: Token[] = [];

    for (let index: number = open + 1; index < close; index++) {
        if (tokens[index] !== 0) {
            children.push(tokens[index]);
            tokens[index] = 0;
        }
    }

    tokens[close] = 0;

    return children;
}

/**
 * parse a declaration and validate its value. the statement is `tokens[first]` to `tokens[last - 1]`: the array is not
 * changed, the value is copied
 * @param arena
 * @param tokens
 * @param parent
 * @param options
 * @param errors
 * @param first the index of the name
 * @param last the index after the last token of the statement
 */
export function parseDeclaration(
    arena: AstArena,
    tokens: Token[],
    parent: AstNode | Token | null,
    options: ParserOptions,
    errors: ErrorDescription[],
    first: number = 0,
    last: number = tokens.length,
): AstDeclaration {
    const name: Token = tokens[first];

    let i: number;

    if (arena.dataTypes[name] == EnumToken.IdenTokenType) {
        // force lower case
        const loweredId = arena.lowerStringId(arena.stringValue[name]);

        if (arena.stringValue[name] != loweredId) {
            arena.stringValue[name] = loweredId;
        }
    }

    let nam: string = arena.resolveString(arena.stringValue[name]);

    // parent at-rule name
    const isAtRule: boolean =
        parent != null && typeof parent === "number" && arena.dataTypes[parent] === EnumToken.AtRuleNodeType;
    const parentNam: string | null = isAtRule ? arena.resolveString(arena.name[parent as AstNode]) : null;
    let syntaxRules: ValidationToken[] | null = null;
    let success: boolean = true;
    // the value contains a color whose arguments are invalid, or a malformed calc() expression: the declaration is
    // invalid
    let invalidValue: boolean = false;
    // the value contains a malformed calc() expression: the declaration is malformed, it is always dropped, whatever the
    // values of `validation` and `lenient`, a custom property included
    let malformedValue: boolean = false;
    let hasImportantFlag: boolean = false;

    let validate: boolean = !!options.validation;

    // the skip modes (see ParseMode.WHITE_SPACE): the names are kept as they are written
    const rename: boolean = !(parseMode(options) & ParseMode.WHITE_SPACE);

    if (rename && renamedStandardProperties.has(nam)) {
        nam = renamedStandardProperties.get(nam) as string;
        // inlined: arena.setStr(name, nam)
        arena.stringValue[name] = arena.internString(nam);
    }

    for (i = first + 1; i < last; i++) {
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
        i >= last ||
        arena.dataTypes[tokens[i]] !== EnumToken.ColonTokenType
    ) {
        // the tokens after the name: a copy, the statement is not a declaration
        tokens = tokens.slice(first + 1, last);

        if (tokens.length > 0) {
            arena.spanLocation(name, name, tokens[tokens.length - 1]);
        }

        // a parenthesis, a bracket or a function is not closed when the statement ends: `.a:is(.b}`. the statement is
        // malformed. the end of the input closes them, see parseNode()
        const unclosed: Token = unclosedToken(arena, tokens);
        let error: ErrorDescription | null = null;

        if (unclosed !== 0) {
            error = {
                action: "drop",
                message: "unbalanced token",
                node: unclosed,
                // inlined: options.source!.getSourceLocation(arena.getSpanStart(unclosed))
                location: [
                    options.source!.file,
                    ...options.source!.lineStarts.getOffsets(arena.getSpanStart(unclosed)),
                ],
            };

            errors.push(error);
        }

        // unparsed declaration: stored as a raw node
        const node: AstNode = arena.createDeclaration(
            EnumToken.RawNodeTokenType,
            "",
            tokens,
            error === null ? null : EnumAstNodeStatus.Invalid,
            error === null ? null : [error],
        );

        arena.copyLocation(node, name);
        return node;
    }

    // value tokens, without the leading and trailing whitespace: a single copy
    let start: number = i + 1;
    let end: number = last;

    while (start < end && arena.dataTypes[tokens[start]] === EnumToken.WhitespaceTokenType) {
        start++;
    }

    while (end > start && arena.dataTypes[tokens[end - 1]] === EnumToken.WhitespaceTokenType) {
        end--;
    }

    tokens = tokens.slice(start, end);

    joinImportant(arena, tokens);

    if (arena.hasEscapedHash) {
        parseEscapedColors(arena, tokens);
    }

    // an Internet Explorer 10 flexbox property is renamed when its value does not contain a vendor prefixed value:
    // `-ms-flex-pack: justify` is `justify-content: space-between`. it precedes the standard property, it is dropped as
    // a duplicate. with the validation, the renamed value matches the syntax of the standard property
    const prefixed: [string, Map<string, string>] | undefined =
        // `-m`: the custom properties are not read
        rename &&
        nam.charCodeAt(0) === 0x2d && (nam.charCodeAt(1) | 0x20) === 0x6d
            ? renamedPrefixedProperties.get(nam)
            : undefined;

    if (
        prefixed !== undefined &&
        tokens.length > 0 &&
        !tokens.some((token: Token): boolean => isVendorPrefixed(arena, token))
    ) {
        const first: Token = tokens[0];
        const value: number = arena.stringValue[first];
        const renamed: string | undefined =
            arena.dataTypes[first] === EnumToken.IdenTokenType
                ? prefixed[1].get(lowercase(arena.resolveString(value)))
                : undefined;

        if (renamed !== undefined) {
            arena.stringValue[first] = arena.internString(renamed);
        }

        const rules: ValidationToken[] | null = validate
            ? getDeclarationSyntax(arena, prefixed[0], parent, isAtRule, parentNam)
            : null;

        if (!validate || (rules !== null && matchDeclarationSyntax(arena, rules, tokens, options).success)) {
            nam = prefixed[0];
            // inlined: arena.setStr(name, nam)
            arena.stringValue[name] = arena.internString(nam);
        } else {
            arena.stringValue[first] = value;
        }
    }

    // a dimension whose unit is not known: the declaration is unknown, like a rule that contains an unknown pseudo
    // (`width: 10foo`). it is preserved in lenient mode, rejected otherwise, whatever the value of `validation`: its
    // syntax is not matched. the value of a custom property is any value
    const unknownUnit: Token =
        arena.dataTypes[name] === EnumToken.IdenTokenType && !equalsIgnoreCase("composes", nam)
            ? findUnknownUnit(arena, tokens)
            : 0;

    // a declaration that is not a descriptor of an at-rule whose declarations are its descriptors: `color` in
    // `@font-face`. it is dropped, whatever the value of `validation` and `lenient`
    if (
        arena.dataTypes[name] === EnumToken.IdenTokenType &&
        !equalsIgnoreCase("composes", nam) &&
        isDisallowedDescriptor(arena, nam, parent, isAtRule, parentNam)
    ) {
        const error: ErrorDescription = {
            action: "drop",
            message: `<declaration> not allowed in @${parentNam}`,
            node: name,
            // inlined: options.source!.getSourceLocation(arena.getSpanStart(name))
            location: [options.source!.file, ...options.source!.lineStarts.getOffsets(arena.getSpanStart(name))],
        };

        if (tokens.length > 0) {
            arena.spanLocation(name, name, tokens[tokens.length - 1]);
        }

        errors.push(error);
        return createDeclarationNode(
            arena,
            name,
            tokens,
            EnumAstNodeStatus.Disallowed,
            [error],
        );
    }

    // `composes` is a declaration of the CSS modules, it is parsed below: it is not validated
    // inlined: arena.typeOf(name)
    if (validate && arena.dataTypes[name] === EnumToken.IdenTokenType && !equalsIgnoreCase("composes", nam)) {
        syntaxRules = getDeclarationSyntax(arena, nam, parent, isAtRule, parentNam);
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
    // the state of the open calc() expression, reset when it is closed: malformed (an operator without an operand,
    // operands without an operator), or containing a substitution function that may complete it:
    // `calc(1px var(--op) 2px)`
    let calcMalformed: boolean = false;
    let calcSubstitution: boolean = false;

    let result: ValidationMatch | null = null;
    // the entries of the trace of the validation, see Features.TRACE_VALIDATION
    let trace: ValidationTrace | null = null;
    let token: Token;
    let index: number;
    // the children of a function or a block, removed from the tokens when it is closed
    let children: Token[];
    // the errors of the validation of the value: they are removed when the value is malformed, the malformed
    // expression is reported
    const validationStart: number = errors.length;
    let validationEnd: number = validationStart;
    // the value contains an hdr color, see EnumAstNodeStatus.HdrColor
    let hdrColor: boolean = false;

    if (syntaxRules != null && unknownUnit === 0) {
        const doNotValidate: boolean = options.validation === false;
        result = doNotValidate ? null : matchDeclarationSyntax(arena, syntaxRules, tokens, options);
        trace = doNotValidate ? null : takeValidationTrace();

        if (doNotValidate || result != null) {
            success = doNotValidate || (result?.success as boolean);

            // `parseColor: false`: the colors are kept as they are written
            if (success && options.parseColor !== false) {
                arena.visitValues(tokens, parseColorToken);
            }

            if (!doNotValidate && !result?.success && result!.errors!.length > 0) {
                // the errors are shared by the properties that have the same syntax: the property is added here
                result!.errors = result!.errors!.map((error: ErrorDescription) =>
                    error.message === "unexpected token" && error.node != null
                        ? {
                              ...error,
                              message: `unexpected token '${unexpectedTokenText(arena, error.node as Token)}' in '${nam}'`,
                          }
                        : error,
                );

                for (index = 0; index < result!.errors!.length; index++) {
                    errors.push(result!.errors![index]);
                }

                validationEnd = errors.length;
            }
        }
    }

    // the skip modes (see ParseMode.WHITE_SPACE): the tokens are written as they are in the source, the functions are
    // only mapped to their types, see mapValueTokens()
    const mapOnly: boolean = !rename && result == null && options.parseColor === false;

    if (mapOnly) {
        tokens = mapValueTokens(arena, tokens, stack, arena.dataTypes[name] === EnumToken.DashedIdenTokenType);
    }

    // the tokens that are removed from the value are replaced by 0 (a hole): the array is compacted once, after the
    // loop. the whitespace that is removed is never next to another whitespace: the neighbors of a token are read as
    // they are read without holes
    let holes: boolean = false;

    for (i = mapOnly ? tokens.length : 0; i < tokens.length; i++) {
        token = tokens[i];

        if (token === 0) {
            continue;
        }

        // the top of the stack is a calc() expression, an expression in parentheses or an operator of the expression:
        // the operators are checked. an operator is on the stack until the next operator or `)`, like `(` until `)`
        let expression: boolean = false;

        if (
            stack.length > 0 &&
            (arena.dataTypes[token] === EnumToken.EndParensTokenType ||
                arena.dataTypes[token] === EnumToken.LiteralTokenType ||
                arena.dataTypes[token] === EnumToken.Plus ||
                arena.dataTypes[token] === EnumToken.Star ||
                arena.dataTypes[token] === EnumToken.Add ||
                arena.dataTypes[token] === EnumToken.Sub ||
                arena.dataTypes[token] === EnumToken.Mul ||
                arena.dataTypes[token] === EnumToken.Div ||
                arena.dataTypes[token] === EnumToken.MathFunctionTokenDefType ||
                isSubstitutionType(arena.dataTypes[token]))
        ) {
            expression =
                arena.dataTypes[stack[stack.length - 1]] === EnumToken.StartParensTokenType ||
                arena.dataTypes[stack[stack.length - 1]] === EnumToken.Add ||
                arena.dataTypes[stack[stack.length - 1]] === EnumToken.Sub ||
                arena.dataTypes[stack[stack.length - 1]] === EnumToken.Mul ||
                arena.dataTypes[stack[stack.length - 1]] === EnumToken.Div ||
                (arena.dataTypes[stack[stack.length - 1]] === EnumToken.MathFunctionTokenDefType &&
                    arena.stringEqualsIgnoreCase(arena.stringValue[stack[stack.length - 1]], "calc"));
        }

        if (
            isFunctionDefType(arena.dataTypes[token]) ||
            arena.dataTypes[token] === EnumToken.StartParensTokenType ||
            arena.dataTypes[token] === EnumToken.BlockStartTokenType
        ) {
            // a substitution function may complete the calc() expression: `calc(1px var(--op) 2px)`
            if (expression && isSubstitutionType(arena.dataTypes[token])) {
                calcSubstitution = true;
            }
            // the outermost calc() expression
            else if (
                !expression &&
                arena.dataTypes[token] === EnumToken.MathFunctionTokenDefType &&
                arena.stringEqualsIgnoreCase(arena.stringValue[token], "calc")
            ) {
                calcMalformed = false;
                calcSubstitution = false;
            }

            stack.push(token);
            continue;
        }

        // a colon that is not in a function is not balanced: the declaration is invalid. the value of a custom property
        // is any value: `--a: b:c`
        if (
            arena.dataTypes[token] === EnumToken.ColonTokenType &&
            stack.length === 0 &&
            arena.dataTypes[name] !== EnumToken.DashedIdenTokenType
        ) {
            stack.push(token);
            continue;
        }

        switch (arena.dataTypes[token]) {
            case EnumToken.Literal:
                // inlined: arena.typeOf(stack.at(-1))
                if (
                    arena.resolveString(arena.stringValue[token]) === "/" &&
                    (expression || arena.dataTypes[stack.at(-1) as number] === EnumToken.MathFunctionTokenDefType)
                ) {
                    arena.dataTypes[token] = EnumToken.Div;
                } else if (
                    arena.resolveString(arena.stringValue[token]) === "-" &&
                    // inlined: arena.typeOf(stack.at(-1))
                    (expression || arena.dataTypes[stack.at(-1) as number] === EnumToken.MathFunctionTokenDefType)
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
                    // the opener precedes the token: it is searched backwards. the children and the closing token are
                    // removed at once, the closing token is dropped
                    index = tokens.lastIndexOf(stack.at(-1)!, i - 1);
                    children = closeTokens(tokens, index, i);
                    holes = true;

                    arena.dataTypes[tokens[index]] = EnumToken.WrappedValuesTokenType;
                    arena.setTokenList(tokens[index], trimArray(arena, children));

                    stack.pop();
                }

                break;

            case EnumToken.EndParensTokenType:
                // the end of a calc() expression or of its parentheses: one value follows the operator on the stack,
                // or the start of the expression, and the operator is closed: `calc(1px +)`, `calc()`, `calc(1px 2px)`
                // are malformed
                if (expression) {
                    let values: number = 0;

                    for (index = i - 1; tokens[index] !== stack[stack.length - 1]; index--) {
                        if (
                            tokens[index] !== 0 &&
                            arena.dataTypes[tokens[index]] !== EnumToken.WhitespaceTokenType &&
                            arena.dataTypes[tokens[index]] !== EnumToken.CommentTokenType
                        ) {
                            values++;
                        }
                    }

                    if (values !== 1) {
                        calcMalformed = true;
                    }

                    if (
                        arena.dataTypes[stack[stack.length - 1]] === EnumToken.Add ||
                        arena.dataTypes[stack[stack.length - 1]] === EnumToken.Sub ||
                        arena.dataTypes[stack[stack.length - 1]] === EnumToken.Mul ||
                        arena.dataTypes[stack[stack.length - 1]] === EnumToken.Div
                    ) {
                        stack.pop();
                    }

                    // the calc() expression is closed, not the parentheses
                    expression = arena.dataTypes[stack[stack.length - 1]] === EnumToken.MathFunctionTokenDefType;
                }

                if (
                    stack.length > 0 &&
                    (arena.dataTypes[stack[stack.length - 1]] === EnumToken.StartParensTokenType ||
                        isFunctionDefType(arena.dataTypes[stack[stack.length - 1]]))
                ) {
                    // the opener precedes the token: it is searched backwards. the children and the closing token are
                    // removed at once, the closing token is dropped
                    index = tokens.lastIndexOf(stack.at(-1)!, i - 1);
                    children = closeTokens(tokens, index, i);
                    holes = true;

                    arena.dataTypes[tokens[index]] =
                        arena.dataTypes[stack[stack.length - 1]] === EnumToken.StartParensTokenType
                            ? EnumToken.ParensTokenType
                            : (tokensfuncDefMap.get(arena.dataTypes[stack[stack.length - 1]]) as EnumToken);
                    arena.setTokenList(tokens[index], trimArray(arena, children));

                    if (arena.dataTypes[tokens[index]] === EnumToken.ColorTokenType) {
                        aliasColorSpace(arena, tokens[index]);
                    }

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
                                        separateOperators(arena, trimArray(arena, curr.slice(0, index))),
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
                                        separateOperators(arena, trimArray(arena, curr.slice(0, index))),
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

                    // the skip modes: the expression is kept as it is written, it is not built (see ParseMode.WHITE_SPACE)
                    if (expression && (calcMalformed || rename)) {
                        // the expression is checked while its tokens are read
                        const expression: Token | null = calcMalformed
                            ? null
                            : buildExpression(arena, arena.tokens(tokens[index]));

                        if (expression != null) {
                            // inlined: arena.setTokens(tokens[index], buildExpression(arena, arena.tokens(tokens[index])))
                            arena.setTokenList(tokens[index], [expression]);
                        }
                        // a substituted function may complete the expression: `calc(1px var(--op) 2px)`. the expression
                        // is kept as it is, it is not evaluated
                        else if (calcSubstitution) {
                            arena.flags[tokens[index]] |= EnumAstNodeStatus.Malformed;
                            calcMalformed = false;
                        }
                        // a malformed expression: `calc(1px +)`, `calc( / 1px)`, `calc( + )`. the declaration is
                        // malformed, a custom property included
                        else {
                            // the errors of the validation are not reported: the value is malformed
                            if (!malformedValue && validationEnd > validationStart) {
                                errors.splice(validationStart, validationEnd - validationStart);
                            }

                            malformedValue = true;
                            // the expressions that contain the expression are not reported
                            calcMalformed = false;

                            errors.push({
                                action: "drop",
                                message: "malformed calc() expression",
                                node: tokens[index],
                                // inlined: options.source!.getSourceLocation(arena.getSpanStart(tokens[index]))
                                location: [
                                    options.source!.file,
                                    ...options.source!.lineStarts.getOffsets(arena.getSpanStart(tokens[index])),
                                ],
                            });
                        }
                    } else if (
                        arena.dataTypes[tokens[index]] === EnumToken.ColorTokenType &&
                        // the skip modes: the colors are not parsed unless they are converted (see applySkipModeOptions())
                        (rename || options.parseColor !== false)
                    ) {
                        // the color type is set from the name of the function
                        const unit: number = arena.unit[tokens[index]];
                        // a valid color may not be converted: `rgb(var(--a) 0 0)`, `rgb(from currentcolor r g b)`
                        const check: ColorCheck = checkColor(arena, tokens[index]);
                        const status: ColorStatus = check.status;

                        // `parseColor: false`: the arguments are checked, the color is kept as it is written
                        if (options.parseColor !== false) {
                            parseColor(arena, tokens[index]);
                        }

                        // the arguments of the color are invalid (see checkColorArguments()): `rgb(300 0 0 / 2 3)`.
                        // the color is kept, it is not converted. the declaration is invalid, except a custom
                        // property: its value is any value, it is validated where it is used
                        if (status === ColorStatus.Invalid) {
                            if (arena.dataTypes[name] !== EnumToken.DashedIdenTokenType) {
                                // the token that makes the color invalid: `50%` in `hsl(from red h s l / max(alpha, 50%))`
                                const node: Token = colorErrorNode(arena, tokens[index]);

                                invalidValue = true;

                                errors.push({
                                    action: "drop",
                                    message: check.message ?? "invalid color",
                                    node,
                                    // the location of the color when the token has none
                                    location: [
                                        options.source!.file,
                                        ...options.source!.lineStarts.getOffsets(
                                            arena.getSpanStart(
                                                (arena.flags[node] & EnumAstNodeStatus.HasLocation) !== 0
                                                    ? node
                                                    : tokens[index],
                                            ),
                                        ),
                                    ],
                                });
                            }
                        }
                        // `light-dark()` whose arguments are images is an image: `light-dark(url(a.png), none)`.
                        // a query of the images retrieves it, a query of the colors does not.
                        // the arguments are generic values: the syntax of the declaration tells whether it is a color or
                        // an image. `background-image: light-dark(var(--a), var(--b))` is an image
                        else if (
                            arena.colorType[tokens[index]] === ColorType.LIGHT_DARK &&
                            isLightDarkImage(arena, tokens[index], nam, parent, isAtRule, parentNam)
                        ) {
                            arena.colorType[tokens[index]] = ColorType.NONE;
                            arena.unit[tokens[index]] = unit;
                            arena.dataTypes[tokens[index]] = EnumToken.ImageFunctionTokenType;

                            // `none` is a constant that matches `<image>` (`image(transparent)`), it is not a function, like
                            // a named color is a color: `light-dark(none, url(a.png))`
                            for (
                                let curr: Token = arena.firstToken[tokens[index]];
                                curr !== 0;
                                curr = arena.nextSibling[curr]
                            ) {
                                if (
                                    arena.dataTypes[curr] === EnumToken.IdenTokenType &&
                                    equalsIgnoreCase(arena.resolveString(arena.stringValue[curr]), "none")
                                ) {
                                    arena.stringValue[curr] = arena.lowerStringId(arena.stringValue[curr]);
                                    arena.dataTypes[curr] = EnumToken.ImageTokenType;
                                }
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
                // the identifiers that are not colors are skipped without reading the string (computed once per id).
                // `parseColor: false`: the colors are kept as they are written
                if (
                    options.parseColor !== false &&
                    arena.stringFlag(arena.stringValue[token], StringFlag.Color, isColorName)
                ) {
                    const val: string = arena.resolveString(arena.lowerStringId(arena.stringValue[token]));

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

            // a string that contains a newline: `content: "a`. the error is reported by the parser. an invalid url is
            // rendered as `url()`
            case EnumToken.BadStringTokenType:
                if (!malformedValue && validationEnd > validationStart) {
                    errors.splice(validationStart, validationEnd - validationStart);
                }

                malformedValue = true;
                break;
        }

        // an operator of the calc() expression: one value follows the operator on the stack, or the start of the
        // expression, and the operator is closed. the operator is on the stack until the next operator or `)`, like `(`
        // until `)`: `calc( + 1px)`, `calc(1px + * 2px)`, `calc(1px 2px + 3px)` are malformed. the operator is read
        // again when the whitespace that follows it is removed
        if (
            expression &&
            token !== stack[stack.length - 1] &&
            (arena.dataTypes[token] === EnumToken.Add ||
                arena.dataTypes[token] === EnumToken.Sub ||
                arena.dataTypes[token] === EnumToken.Mul ||
                arena.dataTypes[token] === EnumToken.Div)
        ) {
            let values: number = 0;

            for (index = i - 1; tokens[index] !== stack[stack.length - 1]; index--) {
                if (
                    tokens[index] !== 0 &&
                    arena.dataTypes[tokens[index]] !== EnumToken.WhitespaceTokenType &&
                    arena.dataTypes[tokens[index]] !== EnumToken.CommentTokenType
                ) {
                    values++;
                }
            }

            if (values !== 1) {
                calcMalformed = true;
            }

            if (
                arena.dataTypes[stack[stack.length - 1]] === EnumToken.Add ||
                arena.dataTypes[stack[stack.length - 1]] === EnumToken.Sub ||
                arena.dataTypes[stack[stack.length - 1]] === EnumToken.Mul ||
                arena.dataTypes[stack[stack.length - 1]] === EnumToken.Div
            ) {
                stack.pop();
            }

            stack.push(token);
        }

        // the skip modes: the expressions are not built, the whitespace around `+` and `-` is kept
        if (
            trimTokenSpace.has(arena.dataTypes[token]) &&
            (rename || (arena.dataTypes[token] !== EnumToken.Add && arena.dataTypes[token] !== EnumToken.Sub))
        ) {
            if (arena.dataTypes[tokens[i + 1]] === EnumToken.WhitespaceTokenType) {
                tokens[i + 1] = 0;
                holes = true;
                // the token is read again
                i--;
                continue;
            }

            if (arena.dataTypes[tokens[i - 1]] === EnumToken.WhitespaceTokenType) {
                tokens[i - 1] = 0;
                holes = true;
            }
        }
    }

    if (holes) {
        let write: number = 0;

        for (let read: number = 0; read < tokens.length; read++) {
            if (tokens[read] !== 0) {
                tokens[write++] = tokens[read];
            }
        }

        tokens.length = write;
    }

    // the errors of the validation point to the token that is not valid, now that the math functions are parsed and
    // the colors are checked: the operand of a math function, the token that makes a color invalid
    if (result != null && !result.success) {
        for (const error of result.errors) {
            preciseError(arena, options, error, tokens);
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

    hasHdrColor = false;

    // `parseColor: false`: the colors are kept as they are written. the skip modes: the colors are not parsed unless they
    // are converted (see applySkipModeOptions())
    if (options.parseColor !== false) {
        arena.visitValues(tokens, parseColorIdent);
    }

    hdrColor = hasHdrColor;

    // `none` is the alternative of `<image>` (`<image> | none`): it is a constant that matches `<image>`, like in
    // `light-dark(none, url(a.png))`. `background-image: none`, `mask-image: none`. `content: none` and
    // `list-style: none` (`list-style-type: none`) are keywords
    if (arena.dataTypes[name] === EnumToken.IdenTokenType) {
        let syntax: ValidationToken[] | null | undefined;

        for (const token of tokens) {
            if (
                arena.dataTypes[token] === EnumToken.IdenTokenType &&
                equalsIgnoreCase(arena.resolveString(arena.stringValue[token]), "none")
            ) {
                syntax ??= getDeclarationSyntax(arena, nam, parent, isAtRule, parentNam);

                if (syntax == null || !isNoneImageContext(syntax)) {
                    break;
                }

                arena.stringValue[token] = arena.lowerStringId(arena.stringValue[token]);
                arena.dataTypes[token] = EnumToken.ImageTokenType;
            }
        }
    }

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

    // the line names of the grid properties: `[a b]` is `'[' <custom-ident>* ']'`, see
    // {@link EnumToken.LineNamesTokenType}, matched by the type `<line-names>` of the validation
    if (nam.startsWith("grid")) {
        tokens = parseLineNames(arena, tokens);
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
            : options.lenient === false && getDeclarationSyntax(arena, nam, parent, isAtRule, parentNam) == null)
    ) {
        if (tokens.length > 0) {
            arena.spanLocation(name, name, tokens[tokens.length - 1]);
        }

        let error: ErrorDescription | null = null;

        if (options.lenient === false && (result == null || (!invalidValue && !malformedValue))) {
            error = {
                action: "drop",
                message: "unknown declaration",
                node: name,
                // inlined: options.source!.getSourceLocation(arena.getSpanStart(name))
                location: [options.source!.file, ...options.source!.lineStarts.getOffsets(arena.getSpanStart(name))],
            };

            errors.push(error);
        }

        return createDeclarationNode(
            arena,
            name,
            tokens,
            (malformedValue
                ? EnumAstNodeStatus.Malformed
                : invalidValue
                  ? options.lenient === true
                      ? EnumAstNodeStatus.ValidationFailed
                      : EnumAstNodeStatus.Invalid
                  : EnumAstNodeStatus.Unknown) | (hasImportantFlag ? EnumAstNodeStatus.ImportantDeclaration : 0),
            result?.errors ?? (error ? [error] : null),
        );
    }

    // a dimension whose unit is not known, see above. an invalid or a malformed value is not unknown
    if (unknownUnit !== 0 && !invalidValue && !malformedValue) {
        if (tokens.length > 0) {
            arena.spanLocation(name, name, tokens[tokens.length - 1]);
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

        return createDeclarationNode(
            arena,
            name,
            tokens,
            EnumAstNodeStatus.Unknown | (hasImportantFlag ? EnumAstNodeStatus.ImportantDeclaration : 0),
            [error],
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

    // a declaration that does not match its syntax is invalid when the declarations are validated (`validation: true`): and lenient is false
    // it is dropped, like the error says. a visitor may preserve it with the state `ValidationFailed`
    let state: EnumAstNodeStatus = malformedValue
        ? EnumAstNodeStatus.Malformed
        : invalidValue
          ? options.lenient === true
              ? EnumAstNodeStatus.ValidationFailed
              : EnumAstNodeStatus.Invalid
          : success
            ? result == null
                ? EnumAstNodeStatus.Unvalidated
                : EnumAstNodeStatus.Validated
            : validate && options.lenient !== true
              ? EnumAstNodeStatus.Invalid
              : EnumAstNodeStatus.ValidationFailed;

    // a value that is the equivalent value of another token type is replaced when it is not longer (`remapUnits`):
    // `opacity: 50%` is `opacity: .5`. the values that do not match the syntax are kept
    if (options.minify && (state === EnumAstNodeStatus.Validated || state === EnumAstNodeStatus.Unvalidated)) {
        remapUnits(
            arena,
            tokens,
            // the lowercase name, computed once per name. the string of the token is the name
            remapUnitsOf(arena.resolveString(arena.lowerStringId(arena.stringValue[name]))),
        );
    }

    // the hdr colors of a valid declaration are lowered, see Features.LOWER_HDR_COLORS
    const lowersHdrColor: boolean =
        hdrColor && (state === EnumAstNodeStatus.Validated || state === EnumAstNodeStatus.Unvalidated);

    if (hasImportantFlag) {
        state |= EnumAstNodeStatus.ImportantDeclaration;
    }

    const node: AstDeclaration = createDeclarationNode(arena, name, tokens, state, result?.errors ?? null);

    // the trace is shared with the declarations that have the same value: it is resolved with the tokens of the
    // declaration when it is read
    if (trace !== null && (state & EnumAstNodeStatus.Validated) !== 0) {
        arena.setTrace(node, trace);
    }

    // the flag is not a state: it is set on the node
    if (lowersHdrColor) {
        arena.flags[node] |= EnumAstNodeStatus.HdrColor;
    }

    return node;
}
