import type { ErrorDescription, Token } from "../@types/index.d.ts";
import { type AstArena, TokenField } from "../ast/arena.ts";
import { StringDerived, StringFlag } from "../ast/strings.ts";
import { isOkLabClose } from "./color/utils/distance.ts";
import { ColorType, EnumAstNodeStatus, EnumToken, WalkerOptionEnum } from "../ast/types.ts";
import { toDegrees } from "../parser/utils/angle.ts";
import { memoize } from "../parser/utils/cache.ts";
import { equalsIgnoreCase, lowercase } from "../parser/utils/text.ts";
import { trimArray } from "../validation/match.ts";
import { splitTokenList } from "../validation/utils/list.ts";
import { getColorSpace } from "./color/utils/colorspace.ts";
import { getColorComponents } from "./color/utils/components.ts";
import {
    checkColorArguments,
    checkColorMixItem,
    ColorStatus,
    hasCheckedArguments,
    hasWildCard,
    invalidColor,
} from "./color/utils/validate.ts";
import {
    anglePrecision,
    colorFuncColorSpace,
    colorPrecision,
    hdrColorPrecision,
    COLORS_NAMES,
    colorFunctionNames,
    colorsFunc,
    deprecatedSystemColors,
    epsilon,
    isSubstitutionType,
    convertibleColorSpaces,
    nonStandardColors,
    rectangularColorSpaces,
    systemColors,
    validationUnits,
} from "./constants.ts";
import { getSyntaxConfig } from "../validation/config.ts";
import { ValueWalker } from "../ast/walk.ts";
import { colorTypeOf, isHdrColor } from "./color/utils/color-type.ts";

// https://www.w3.org/TR/CSS21/syndata.html#syntax
// https://www.w3.org/TR/2021/CRD-css-syntax-3-20211224/#typedef-ident-token

// '\\'
/**
 * the backslash
 */
const REVERSE_SOLIDUS = 0x5c;
/**
 * the units of `<flex>`
 */
export const flexUnits: Array<string> = ["fr"];
/**
 * the units of `<frequency>`
 */
export const frequencyUnits: Array<string> = ["Hz", "kHz"];
/**
 * the units of `<time>`
 */
export const timeUnits: Array<string> = ["ms", "s"];
/**
 * the units of `<angle>`
 */
export const angleUnits: Array<string> = ["rad", "turn", "deg", "grad"];
/**
 * the units of `<resolution>`
 */
export const resolutionUnits: Array<string> = ["dpi", "dpcm", "dppx", "x"];
/**
 * the units of `<length>`
 */
export const dimensionUnits: Array<string> = [
    "cap",
    "ch",
    "cm",
    "cqb",
    "cqh",
    "cqi",
    "cqmax",
    "cqmin",
    "cqw",
    "dvb",
    "dvh",
    "dvi",
    "dvmax",
    "dvmin",
    "dvw",
    "em",
    "ex",
    "ic",
    "in",
    "lh",
    "lvb",
    "lvh",
    "lvi",
    "lvmax",
    "lvmin",
    "lvw",
    "mm",
    "pc",
    "pt",
    "px",
    "Q",
    "rcap",
    "rch",
    "rem",
    "rex",
    "ric",
    "rlh",
    "svb",
    "svh",
    "svi",
    "svmax",
    "svmin",
    "svw",
    "vb",
    "vh",
    "vi",
    "vmax",
    "vmin",
    "vw",
];

// renamed standard properties: the legacy name aliases of webref that are not vendor prefixed (see scripts/webref.ts),
// updated manually. the vendor prefixed aliases are not renamed: they use the syntax of the standard property (alias)
/**
 * the standard name of the legacy properties
 */
export const renamedStandardProperties = new Map([
    ["color-adjust", "print-color-adjust"],
    ["font-stretch", "font-width"],
    ["grid-column-gap", "column-gap"],
    ["grid-gap", "gap"],
    ["grid-row-gap", "row-gap"],
    ["word-wrap", "overflow-wrap"],
]);

// the keywords of the renamed Internet Explorer 10 flexbox properties: `-ms-flex-pack: justify` is
// `justify-content: space-between`. the other keywords are the same
/**
 * the standard keywords of `-ms-flex-align`
 */
const flexAlignValues = new Map([
    ["start", "flex-start"],
    ["end", "flex-end"],
]);
/**
 * the standard keywords of `-ms-flex-pack`
 */
const flexPackValues = new Map([
    ["start", "flex-start"],
    ["end", "flex-end"],
    ["justify", "space-between"],
    ["distribute", "space-around"],
]);

/**
 * the flexbox properties of Internet Explorer 10: the standard property and the renamed keywords. the declaration is
 * renamed when its renamed value matches the syntax of the standard property, see parseDeclaration()
 */
export const renamedPrefixedProperties: Map<string, [string, Map<string, string>]> = new Map([
    ["-ms-flex-align", ["align-items", flexAlignValues]],
    ["-ms-flex-item-align", ["align-self", flexAlignValues]],
    ["-ms-flex-line-pack", ["align-content", flexPackValues]],
    ["-ms-flex-pack", ["justify-content", flexPackValues]],
]);

/**
 * the keywords of the properties of the 2009 flexbox syntax that are renamed, without their vendor prefix:
 * `-webkit-box-pack: justify` is `justify-content: space-between`. the standard properties are the aliases of
 * {@link pseudoAliasMap}. the other keywords are the same
 */
export const legacyFlexboxValues: Map<string, Map<string, string>> = new Map([
    ["box-align", flexAlignValues],
    ["box-pack", flexPackValues],
    [
        "box-orient",
        new Map([
            ["horizontal", "row"],
            ["inline-axis", "row"],
            ["vertical", "column"],
            ["block-axis", "column"],
        ]),
    ],
    [
        "box-direction",
        new Map([
            ["normal", "row"],
            ["reverse", "row-reverse"],
        ]),
    ],
    [
        "box-lines",
        new Map([
            ["single", "nowrap"],
            ["multiple", "wrap"],
        ]),
    ],
    ["box-flex", new Map()],
    ["box-ordinal-group", new Map()],
]);

/**
 * the standard properties of the `-ms-` aliases: `align-items`, `justify-content`...
 */
export const renamedStandardNames: Set<string> = new Set(
    [...renamedPrefixedProperties.values()].map((value: [string, Map<string, string>]): string => value[0]),
);

/**
 * the known units, lower case: the units of the syntax definitions (`validationUnits`) and the units of the dimension
 * tokens (lengths, angles, times, frequencies, resolutions, flex). created when it is used: the lists are initialized
 */
let knownUnits: Set<string> | null = null;

/**
 * true if a unit is known, ignoring the case: `px`, `PX`, `dB`, `cqw`. a declaration whose value contains a dimension
 * with an unknown unit is unknown (`width: 10foo`): it is preserved in lenient mode, it is rejected otherwise
 * @param unit
 */
export function isKnownUnit(unit: string): boolean {
    knownUnits ??= new Set(
        [
            ...validationUnits,
            ...dimensionUnits,
            ...angleUnits,
            ...timeUnits,
            ...frequencyUnits,
            ...resolutionUnits,
            ...flexUnits,
        ].map((unit: string) => unit.toLowerCase()),
    );

    return knownUnits.has(lowercase(unit));
}

/**
 * the arena of the units read by {@link computeKnownUnit}: the function passed to the string table is not a closure
 */
let unitArena: AstArena | null = null;

/**
 * see {@link isKnownUnit}
 * @param id the unit
 */
function computeKnownUnit(id: number): boolean {
    return isKnownUnit((unitArena as AstArena).resolveString(id));
}

/**
 * the first dimension whose unit is not known (see {@link isKnownUnit}) in the tokens and in the tokens they contain,
 * 0 if there is none. the user defined units (`10--a`) are not unknown. the result is computed once per unit
 * @param arena
 * @param tokens
 */
export function findUnknownUnit(arena: AstArena, tokens: Token[]): Token {
    for (let i: number = 0; i < tokens.length; i++) {
        const found: Token = findUnknownUnitToken(arena, tokens[i]);

        if (found !== 0) {
            return found;
        }
    }

    return 0;
}

/**
 * see {@link findUnknownUnit}
 * @param arena
 * @param token
 */
function findUnknownUnitToken(arena: AstArena, token: Token): Token {
    if (arena.dataTypes[token] === EnumToken.DimensionTokenType && arena.unit[token] !== 0) {
        const previousUnitArena: AstArena | null = unitArena;
        unitArena = arena;

        const known: boolean = arena.stringDerived(arena.unit[token], StringDerived.KnownUnit, computeKnownUnit);

        // the arena is not kept after the parse: the previous arena is restored (a nested call)
        unitArena = previousUnitArena;

        if (!known) {
            return token;
        }
    }

    for (let child: Token = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
        const found: Token = findUnknownUnitToken(arena, child);

        if (found !== 0) {
            return found;
        }
    }

    // the tokens of the structured fields (`l`, `r` of an expression, a media feature) and the child tokens, see
    // AstArena.subTokens(). the children of an ast node are nodes
    if (!(arena.flags[token] & EnumAstNodeStatus.HasChildren)) {
        for (let child: Token = arena.firstChild[token]; child !== 0; child = arena.nextSibling[child]) {
            const found: Token =
                arena.dataTypes[child] === EnumToken.ListTokenType
                    ? findUnknownUnit(arena, arena.tokens(child))
                    : findUnknownUnitToken(arena, child);

            if (found !== 0) {
                return found;
            }
        }
    }

    return 0;
}

/**
 * the units of each dimension, lower case: the units are case-insensitive (`Q`, `Hz`, `kHz`)
 */
const lengthUnitSet: Set<string> = new Set(dimensionUnits.map((unit: string) => unit.toLowerCase()));
/**
 * the units of `<resolution>`, in lowercase
 */
const resolutionUnitSet: Set<string> = new Set(resolutionUnits.map((unit: string) => unit.toLowerCase()));
/**
 * the units of `<angle>`, in lowercase
 */
const angleUnitSet: Set<string> = new Set(angleUnits.map((unit: string) => unit.toLowerCase()));
/**
 * the units of `<time>`, in lowercase
 */
const timeUnitSet: Set<string> = new Set(timeUnits.map((unit: string) => unit.toLowerCase()));
/**
 * the units of `<frequency>`, in lowercase
 */
const frequencyUnitSet: Set<string> = new Set(frequencyUnits.map((unit: string) => unit.toLowerCase()));
/**
 * the units of `<flex>`, in lowercase
 */
const flexUnitSet: Set<string> = new Set(flexUnits.map((unit: string) => unit.toLowerCase()));

/**
 * true if the unit is a length unit
 * @param unit
 */
export function isLengthUnit(unit: string): boolean {
    return lengthUnitSet.has(lowercase(unit));
}

/**
 * true if the unit is a resolution unit
 * @param unit
 */
export function isResolutionUnit(unit: string): boolean {
    return resolutionUnitSet.has(lowercase(unit));
}

/**
 * true if the unit is an angle unit
 * @param unit
 */
export function isAngleUnit(unit: string): boolean {
    return angleUnitSet.has(lowercase(unit));
}

/**
 * true if the unit is a time unit
 * @param unit
 */
export function isTimeUnit(unit: string): boolean {
    return timeUnitSet.has(lowercase(unit));
}

/**
 * true if the unit is a frequency unit
 * @param unit
 */
export function isFrequencyUnit(unit: string): boolean {
    return frequencyUnitSet.has(lowercase(unit));
}

/**
 * true if the unit is a flex unit
 * @param unit
 */
export function isFlexUnit(unit: string): boolean {
    return flexUnitSet.has(lowercase(unit));
}

/**
 * true if the unit is a length unit
 */
export function isLength(arena: AstArena, dimension: Token): boolean {
    return arena.unit[dimension] !== 0 && isLengthUnit(arena.resolveString(arena.unit[dimension]));
}

/**
 * true if the unit is a resolution unit
 */
export function isResolution(arena: AstArena, dimension: Token): boolean {
    return arena.unit[dimension] !== 0 && isResolutionUnit(arena.resolveString(arena.unit[dimension]));
}

/**
 * true if the unit is an angle unit
 */
export function isAngle(arena: AstArena, dimension: Token): boolean {
    return arena.unit[dimension] !== 0 && isAngleUnit(arena.resolveString(arena.unit[dimension]));
}

/**
 * true if the unit is a time unit
 */
export function isTime(arena: AstArena, dimension: Token): boolean {
    return arena.unit[dimension] !== 0 && isTimeUnit(arena.resolveString(arena.unit[dimension]));
}

/**
 * true if the unit is a frequency unit
 */
export function isFrequency(arena: AstArena, dimension: Token): boolean {
    return arena.unit[dimension] !== 0 && isFrequencyUnit(arena.resolveString(arena.unit[dimension]));
}

/**
 * Reduce color stops
 * @param arena
 * @param stops
 * @returns
 */
export function reduceColorStops(arena: AstArena, stops: Token[]) {
    const parts = splitTokenList(arena, stops);
    const n = parts.length === 1 ? 1 : parts.length - 1;

    let j: number;
    let i: number;
    let k: number = -1;
    let updated: boolean = false;

    for (i = 0; i < parts.length; i++) {
        k++;

        if (parts[i].length !== 3) {
            continue;
        }

        if (i > 0 && isOkLabClose(arena, parts[i - 1][0], parts[i][0])) {
            if (parts[i - 1].length === 1) {
                parts[i - 1].push(
                    arena.createToken(EnumToken.WhitespaceTokenType),
                    arena.createToken(EnumToken.PercentageTokenType, ((k - 1) * 100) / n),
                );
            }

            for (let m = 1; m < parts[i].length; m++) {
                parts[i - 1].push(parts[i][m]);
            }

            parts.splice(i--, 1);
            updated = true;
            continue;
        }

        for (j = 0; j < parts[i].length; j++) {
            const typ: EnumToken = arena.dataTypes[parts[i][j]];

            if (
                (typ === EnumToken.LengthTokenType && 0 === arena.numericValue[parts[i][j]]) ||
                typ === EnumToken.NumberTokenType ||
                typ === EnumToken.PercentageTokenType
            ) {
                if (arena.numericValue[parts[i][j]] === (k * 100) / n) {
                    parts[i].length = j;
                    trimArray(arena, parts[i]);
                    updated = true;
                    break;
                }
            }
        }
    }

    if (updated) {
        stops.length = 0;

        for (j = 0; j < parts.length; j++) {
            if (stops.length > 0) {
                stops.push(arena.createToken(EnumToken.CommaTokenType));
            }

            for (let m = 0; m < parts[j].length; m++) {
                stops.push(parts[j][m]);
            }
        }
    }

    return stops;
}

/**
 * Reduce background-position values.
 * @param arena
 * @param positions
 * @param position
 */
export function reducegradientBackgroundPosition(arena: AstArena, positions: Token[], position: string): void {
    switch (position) {
        case "50%":
        case "50% 50%":
        case "center":
        case "center center":
            positions.length = 0;
            break;
        case "0% 50%":
        case "0 50%":
        case "left":
        case "left center":
        case "center left":
            positions.length = 0;
            positions.push(arena.createToken(EnumToken.PercentageTokenType, 0));
            break;
        case "50% 0%":
        case "50% 0":
        case "top center":
        case "center top":
            positions.length = 0;
            positions.push(arena.createToken(EnumToken.IdenTokenType, "top"));
            break;
        case "bottom center":
        case "center bottom":
        case "bottom":
        case "50% 100%":
            positions.length = 0;
            positions.push(arena.createToken(EnumToken.IdenTokenType, "bottom"));
            break;
        case "right center":
        case "center right":
        case "100% 50%":
        case "right":
            positions.length = 0;
            positions.push(arena.createToken(EnumToken.PercentageTokenType, 100));
            break;
        case "bottom left":
        case "left bottom":
            positions.length = 0;
            positions.push(
                arena.createToken(EnumToken.PercentageTokenType, 0),
                arena.createToken(EnumToken.WhitespaceTokenType),
                arena.createToken(EnumToken.PercentageTokenType, 100),
            );
            break;
        case "bottom right":
        case "right bottom":
            positions.length = 0;
            positions.push(
                arena.createToken(EnumToken.PercentageTokenType, 100),
                arena.createToken(EnumToken.WhitespaceTokenType),
                arena.createToken(EnumToken.PercentageTokenType, 100),
            );
            break;
        case "top left":
        case "left top":
            positions.length = 0;
            positions.push(
                arena.createToken(EnumToken.PercentageTokenType, 0),
                arena.createToken(EnumToken.WhitespaceTokenType),
                arena.createToken(EnumToken.PercentageTokenType, 0),
            );
            break;
        case "top right":
        case "right top":
            positions.length = 0;
            positions.push(
                arena.createToken(EnumToken.PercentageTokenType, 100),
                arena.createToken(EnumToken.WhitespaceTokenType),
                arena.createToken(EnumToken.PercentageTokenType, 0),
            );
            break;
    }
}

/**
 * Reduce conic-gradient color stops
 * @param arena
 * @param stops
 * @returns
 */
export function reduceConicColorStops(arena: AstArena, stops: Token[]): Token[] {
    const parts = splitTokenList(arena, stops);
    const n = parts.length === 1 ? 1 : parts.length - 1;

    let j: number;
    let i: number;
    let k: number = -1;
    let updated: boolean = false;

    for (i = 0; i < parts.length; i++) {
        k++;

        if (parts[i].length !== 3) {
            continue;
        }

        if (i > 0 && isOkLabClose(arena, parts[i - 1][0], parts[i][0])) {
            if (parts[i - 1].length === 1) {
                parts[i - 1].push(
                    arena.createToken(EnumToken.WhitespaceTokenType),
                    arena.createToken(EnumToken.AngleTokenType, ((k - 1) * 100) / n, "deg"),
                );
            }

            for (let m = 1; m < parts[i].length; m++) {
                parts[i - 1].push(parts[i][m]);
            }

            parts.splice(i--, 1);
            updated = true;
            continue;
        }

        for (j = 0; j < parts[i].length; j++) {
            const typ: EnumToken = arena.dataTypes[parts[i][j]];

            if (
                (typ === EnumToken.NumberTokenType && 0 === arena.numericValue[parts[i][j]]) ||
                typ === EnumToken.AngleTokenType
            ) {
                if (arena.numericValue[toDegrees(arena, parts[i][j])] === (k * 360) / n) {
                    parts[i].length = j;
                    trimArray(arena, parts[i]);
                    updated = true;
                    break;
                }
            }
        }
    }

    if (updated) {
        stops.length = 0;

        for (j = 0; j < parts.length; j++) {
            if (stops.length > 0) {
                stops.push(arena.createToken(EnumToken.CommaTokenType));
            }

            for (const token of parts[j]) {
                stops.push(token);
            }
        }
    }

    return stops;
}

/**
 * is rectangular orthogonal colorspace
 * @param arena
 * @param token
 * @returns
 */
export function isRectangularOrthogonalColorspace(arena: AstArena, token: Token): boolean {
    // `<rectangular-color-space>`: the rec2100 color spaces of `color()` are not interpolation color spaces
    return (
        arena.dataTypes[token] === EnumToken.IdenTokenType &&
        rectangularColorSpaces.some((t) => equalsIgnoreCase(t, arena.resolveString(arena.stringValue[token])))
    );
}

/**
 * Is polar colorspace
 * @param arena
 * @param token
 * @returns
 */
export function isPolarColorspace(arena: AstArena, token: Token): boolean {
    return (
        arena.dataTypes[token] === EnumToken.IdenTokenType &&
        (arena.stringEqualsIgnoreCase(arena.stringValue[token], "hsl") ||
            arena.stringEqualsIgnoreCase(arena.stringValue[token], "hwb") ||
            arena.stringEqualsIgnoreCase(arena.stringValue[token], "lch") ||
            arena.stringEqualsIgnoreCase(arena.stringValue[token], "oklch"))
    );
}

/**
 * Is ident color
 * @param arena
 * @param token
 * @returns
 */
export function isIdentColor(arena: AstArena, token: Token): boolean {
    return (
        arena.dataTypes[token] === EnumToken.ColorTokenType &&
        arena.colorType[token] !== ColorType.NONE &&
        (arena.colorType[token] === ColorType.SYS ||
            arena.colorType[token] === ColorType.DPSYS ||
            arena.colorType[token] === ColorType.LIT) &&
        isIdent(arena.resolveString(arena.stringValue[token]))
    );
}

/**
 * true if the identifier is a color: a system color, a named color, `currentcolor` or `transparent`, ignoring the case
 * @param str
 */
export function isColorName(str: string): boolean {
    const val: string = lowercase(str);

    if (systemColors.has(val) || deprecatedSystemColors.has(val) || nonStandardColors.has(val)) {
        return true;
    }

    // named color
    return val in COLORS_NAMES || "currentcolor" === val || "transparent" === val;
}

/**
 * color function arguments without whitespace and comments
 * @param arena
 * @param token
 * @param types accepted token types
 */
function filterChildren(arena: AstArena, token: Token, types: EnumToken[]): Token[] {
    const children: Token[] = [];

    for (let t = arena.firstToken[token]; t !== 0; t = arena.nextSibling[t]) {
        if (types.includes(arena.dataTypes[t])) {
            children.push(t);
        }
    }

    return children;
}

/**
 * the keywords of the arguments of the color functions
 */
const colorKeywords: string[] = ["in", "hue", "from", "alpha", "none", "shorter", "longer", "increasing", "decreasing"];

/**
 * true if the token is a valid color that can be converted by {@link convertColor}. a color that is valid but cannot be
 * converted (`rgb(var(--a) 0 0)`, `rgb(from currentcolor r g b)`) is not a color for this function, see
 * {@link isValidColor} and {@link getColorStatus}
 * @param arena
 * @param token
 * @param errors
 */
export function isColor(arena: AstArena, token: Token, errors?: ErrorDescription[]): boolean {
    return getColorStatus(arena, token, errors) === ColorStatus.Convertible;
}

/**
 * true if the token is a valid color, whether it can be converted or not: `rgb(var(--a) 0 0)`, `rgb(from currentcolor
 * r g b)`, see {@link getColorStatus}
 * @param arena
 * @param token
 * @param errors
 */
export function isValidColor(arena: AstArena, token: Token, errors?: ErrorDescription[]): boolean {
    return getColorStatus(arena, token, errors) >= ColorStatus.Valid;
}

/**
 * validate a color:
 * - {@link ColorStatus.Invalid}: the arguments of the color are invalid (see {@link checkColorArguments}): the color
 *   is marked with the flag {@link EnumAstNodeStatus.ValidationFailed}, the declaration that contains it is invalid
 * - {@link ColorStatus.NotColor}: the token is not a color
 * - {@link ColorStatus.Valid}: the color is valid, it cannot be converted: it contains a wildcard function, or it is a
 *   relative color whose origin cannot be converted, see {@link isConvertible}
 * - {@link ColorStatus.Convertible}: the color is valid, it can be converted by {@link convertColor}
 *
 * the arguments of a color are checked when it is parsed (`checkArguments`), the result is kept in the flag
 * {@link EnumAstNodeStatus.ValidationFailed}: the colors created by the library (the result of a conversion,
 * {@link AstArena.fromObject}) write the alpha after the channels without a `/`, their arguments are not checked
 * @param arena
 * @param token
 * @param errors
 * @param checkArguments check the arguments of the color: the color is parsed
 */
export function getColorStatus(
    arena: AstArena,
    token: Token,
    errors?: ErrorDescription[],
    checkArguments: boolean = false,
): ColorStatus {
    const typ: EnumToken = arena.dataTypes[token];

    // var(), env(), if(), attr(), --fn(): the value is substituted
    if (isSubstitutionType(typ)) {
        return ColorStatus.Valid;
    }

    // the arguments of the color are invalid, see checkColorArguments()
    if ((arena.flags[token] & EnumAstNodeStatus.ValidationFailed) !== 0) {
        return ColorStatus.Invalid;
    }

    if (
        checkArguments &&
        (typ === EnumToken.FunctionTokenType ||
            (typ === EnumToken.ColorTokenType &&
                arena.colorType[token] !== ColorType.HEX &&
                arena.colorType[token] !== ColorType.LIT &&
                arena.colorType[token] !== ColorType.SYS &&
                arena.colorType[token] !== ColorType.DPSYS &&
                arena.colorType[token] !== ColorType.NON_STD)) &&
        arena.stringValue[token] !== 0
    ) {
        const name: string = arena.resolveString(arena.lowerStringId(arena.stringValue[token]));

        // a color that contains an invalid color is invalid: `color-mix(in srgb, red, rgb(1 2))`
        for (let child: Token = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
            if (
                arena.dataTypes[child] === EnumToken.ColorTokenType &&
                (arena.flags[child] & EnumAstNodeStatus.ValidationFailed) !== 0
            ) {
                return (invalidColor(arena, token, `invalid color in ${name}()`, errors, child), ColorStatus.Invalid);
            }
        }

        // rgb(), rgba(), hsl(), hsla(), hwb(), lab(), lch(), oklab(), oklch(), device-cmyk() and color(): the commas,
        // the number and the type of the arguments. `rgb()` has no argument
        if (
            hasCheckedArguments(name) &&
            !checkColorArguments(arena, token, name, (t: Token) => isValidColor(arena, t), errors)
        ) {
            return ColorStatus.Invalid;
        }

        // the items of color-mix(): a color and an optional percentage
        if (name === "color-mix" && !checkColorMixItems(arena, token, errors)) {
            return ColorStatus.Invalid;
        }
    }

    if (!isColorSyntax(arena, token, errors)) {
        return ColorStatus.NotColor;
    }

    return isConvertible(arena, token) ? ColorStatus.Convertible : ColorStatus.Valid;
}

/**
 * check the items of color-mix(), see {@link checkColorMixItem}. the first item may be the interpolation method
 * (`in srgb`), it is checked by {@link isColorSyntax}
 * @param arena
 * @param token
 * @param errors
 */
function checkColorMixItems(arena: AstArena, token: Token, errors?: ErrorDescription[]): boolean {
    const items: Token[][] = [[]];

    for (let t: Token = arena.firstToken[token]; t !== 0; t = arena.nextSibling[t]) {
        if (arena.dataTypes[t] === EnumToken.CommaTokenType) {
            items.push([]);
        } else if (
            arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
            arena.dataTypes[t] !== EnumToken.CommentTokenType
        ) {
            items[items.length - 1].push(t);
        }
    }

    for (let i = 0; i < items.length; i++) {
        if (
            i === 0 &&
            items[i].length > 0 &&
            arena.dataTypes[items[i][0]] === EnumToken.IdenTokenType &&
            equalsIgnoreCase("in", arena.resolveString(arena.stringValue[items[i][0]]))
        ) {
            continue;
        }

        if (!checkColorMixItem(arena, token, items[i], (t: Token) => isValidColor(arena, t), errors)) {
            return false;
        }
    }

    return true;
}

/**
 * true if a valid color can be converted by {@link convertColor}. a color that contains a wildcard function
 * (`rgb(var(--a) 0 0)`), a relative color whose origin cannot be converted (`rgb(from currentcolor r g b)`), a
 * `color-mix()` whose colors cannot be converted or whose percentage precedes a color, a color in a custom color space
 * (`color(--custom 1 2 3)`) cannot be converted
 * @param arena
 * @param token a valid color, see {@link isColorSyntax}
 */
function isConvertible(arena: AstArena, token: Token): boolean {
    const typ: EnumToken = arena.dataTypes[token];

    // named colors, hex colors, system colors
    if (typ === EnumToken.IdenTokenType || (typ === EnumToken.ColorTokenType && arena.firstToken[token] === 0)) {
        return true;
    }

    // a color function that the library does not convert (its color type is not known): `color-hdr()`, the color
    // functions added by the syntax update script. the hdr colors (`ictcp()`, `jzazbz()`, `jzczhz()`) are validated
    // like the other colors, their conversion is opt-in: see convertColor() and Features.LOWER_HDR_COLORS
    if (
        typ !== EnumToken.ColorTokenType ||
        arena.colorType[token] === ColorType.NONE ||
        arena.colorType[token] === ColorType.CUSTOM_COLOR ||
        hasWildCard(arena, token)
    ) {
        return false;
    }

    const children: Token[] = [];

    for (let t: Token = arena.firstToken[token]; t !== 0; t = arena.nextSibling[t]) {
        if (arena.dataTypes[t] !== EnumToken.WhitespaceTokenType && arena.dataTypes[t] !== EnumToken.CommentTokenType) {
            children.push(t);
        }
    }

    const name: string = arena.resolveString(arena.lowerStringId(arena.stringValue[token]));

    // a custom color space: `color(from red --custom a b c d)`
    if (name === "color" && children.some((child: Token) => arena.dataTypes[child] === EnumToken.DashedIdenTokenType)) {
        return false;
    }

    // a color space that the library does not convert: `color(rec2100-pq 1 0 0)`, `color(from red rec2100-hlg r g b)`
    if (name === "color") {
        const relative: boolean =
            children.length > 0 &&
            arena.dataTypes[children[0]] === EnumToken.IdenTokenType &&
            equalsIgnoreCase("from", arena.resolveString(arena.stringValue[children[0]]));
        const colorSpace: Token | undefined = children[relative ? 2 : 0];

        if (
            colorSpace == null ||
            arena.dataTypes[colorSpace] !== EnumToken.IdenTokenType ||
            !convertibleColorSpaces.has(arena.resolveString(arena.lowerStringId(arena.stringValue[colorSpace])))
        ) {
            return false;
        }
    }

    // the conversion of the hdr colors is opt-in
    if (name === "light-dark") {
        return children.every(
            (child: Token) =>
                arena.dataTypes[child] === EnumToken.CommaTokenType ||
                (isColor(arena, child) && !isHdrColor(arena, child)),
        );
    }

    // rgb(from <color> r g b): the origin is a color that can be converted
    if (
        children.length > 1 &&
        arena.dataTypes[children[0]] === EnumToken.IdenTokenType &&
        equalsIgnoreCase("from", arena.resolveString(arena.stringValue[children[0]]))
    ) {
        return isConvertibleColorArgument(arena, children[1]);
    }

    // the items of color-mix() are a color and an optional percentage that follows it (see colorMix()):
    // `color-mix(in srgb, 10% red, blue)` cannot be converted. the hdr colors are mixed in the xyz color spaces only:
    // the colors are converted to them without losing information, see convertColor()
    if (name === "color-mix") {
        const hdr: boolean =
            children.length > 1 &&
            arena.dataTypes[children[0]] === EnumToken.IdenTokenType &&
            equalsIgnoreCase("in", arena.resolveString(arena.stringValue[children[0]])) &&
            arena.dataTypes[children[1]] === EnumToken.IdenTokenType &&
            xyzColorSpaces.has(arena.resolveString(arena.lowerStringId(arena.stringValue[children[1]])));
        let item: Token[] = [];

        for (let i = 0; i <= children.length; i++) {
            if (i < children.length && arena.dataTypes[children[i]] !== EnumToken.CommaTokenType) {
                item.push(children[i]);
                continue;
            }

            // the interpolation method
            if (
                !(
                    item.length > 0 &&
                    arena.dataTypes[item[0]] === EnumToken.IdenTokenType &&
                    equalsIgnoreCase("in", arena.resolveString(arena.stringValue[item[0]]))
                ) &&
                !(
                    item.length > 0 &&
                    item.length <= 2 &&
                    isConvertibleColorArgument(arena, item[0], hdr) &&
                    (item.length === 1 ||
                        arena.dataTypes[item[1]] === EnumToken.PercentageTokenType ||
                        (arena.dataTypes[item[1]] === EnumToken.NumberTokenType && arena.numericValue[item[1]] === 0))
                )
            ) {
                return false;
            }

            item = [];
        }
    }

    return true;
}

/**
 * the color spaces of `color-mix()` that mix the hdr colors, see {@link isConvertible}
 */
const xyzColorSpaces: ReadonlySet<string> = new Set(["xyz", "xyz-d65", "xyz-d50"]);

/**
 * true if a color that is the argument of another color can be converted: the origin of a relative color, a color of
 * `color-mix()`. `currentcolor` and the system colors cannot be converted
 * @param arena
 * @param token
 * @param hdr the color may be an hdr color: it is mixed in an xyz color space
 */
function isConvertibleColorArgument(arena: AstArena, token: Token, hdr: boolean = false): boolean {
    return (
        arena.dataTypes[token] === EnumToken.ColorTokenType &&
        // the hdr colors would lose information: the color that contains them is not converted
        (hdr || !isHdrColor(arena, token)) &&
        arena.colorType[token] !== ColorType.SYS &&
        arena.colorType[token] !== ColorType.DPSYS &&
        arena.colorType[token] !== ColorType.NON_STD &&
        arena.colorType[token] !== ColorType.CUSTOM_COLOR &&
        !equalsIgnoreCase("currentcolor", arena.resolveString(arena.stringValue[token])) &&
        isColor(arena, token)
    );
}

/**
 * the syntax of a color, see {@link getColorStatus}
 * @param arena
 * @param token
 * @param errors
 */
function isColorSyntax(arena: AstArena, token: Token, errors?: ErrorDescription[]): boolean {
    const typ: EnumToken = arena.dataTypes[token];

    if (typ === EnumToken.ColorTokenType) {
        if (arena.colorType[token] !== ColorType.NONE && arena.firstToken[token] === 0) {
            return true;
        }
    }

    if (typ === EnumToken.IdenTokenType) {
        // computed once per string id
        return arena.stringFlag(arena.stringValue[token], StringFlag.Color, isColorName);
    }

    if (typ === EnumToken.FunctionTokenType || typ === EnumToken.ColorTokenType) {
        if (arena.firstToken[token] !== 0) {
            const name: string = arena.resolveString(arena.stringValue[token]);

            // a function is a color only when it is a color function: `color: foo(1)` does not match `<color>`
            if (typ === EnumToken.FunctionTokenType && !colorFunctionNames.has(lowercase(name))) {
                return false;
            }

            if (name === "light-dark") {
                const children: Token[] = filterChildren(arena, token, [
                    EnumToken.IdenTokenType,
                    EnumToken.NumberTokenType,
                    EnumToken.LiteralTokenType,
                    EnumToken.ColorTokenType,
                    EnumToken.FunctionTokenType,
                    EnumToken.PercentageTokenType,
                    EnumToken.WildCardFunctionTokenType,
                    EnumToken.AttrFunctionTokenType,
                    EnumToken.CustomFunctionTokenType,
                ]);

                if (children.length !== 2) {
                    errors?.push({
                        message: "light-dark function must have 2 arguments",
                        node: token,
                        action: "drop",
                    });
                    return false;
                }

                // the arguments are colors: `light-dark(red, none)` is not a color, `none` is not a color channel
                return isValidColor(arena, children[0]) && isValidColor(arena, children[1]);
            }

            // adding numbers and percentages is disallowed
            // https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/color_value/lch#defining_relative_color_output_channel_components:~:text=Adding%20a%20%3Cpercentage%3E%20to%20a%20%3Cnumber%3E%2C%20for%20example%2C%20doesn%27t%20work

            const components = getColorComponents(arena, token);

            if (components !== null) {
                const colorSpace = getColorSpace(arena, token)?.split?.("") as string[] | null;

                // the channel keywords of a custom color space are the components of its color profile:
                // `@color-profile --custom { components: a b c d }`, `color(from red --custom a b c d)`
                if (
                    colorSpace != null &&
                    !components.some((component: Token) => arena.dataTypes[component] === EnumToken.DashedIdenTokenType)
                ) {
                    for (const value of components) {
                        if (arena.dataTypes[value] === EnumToken.IdenTokenType) {
                            const val = arena.resolveString(arena.lowerStringId(arena.stringValue[value]));

                            if (
                                // @ts-expect-error
                                typeof Math[val.toUpperCase()] !== "number" &&
                                !colorKeywords.includes(val) &&
                                !colorsFunc.includes(val) &&
                                !colorSpace.includes(val) &&
                                !colorFuncColorSpace.includes(val)
                            ) {
                                errors?.push({
                                    action: "drop",
                                    message: `Unexpected constant '${val}'`,
                                    node: value,
                                });

                                return false;
                            }
                        } else if (
                            arena.dataTypes[value] === EnumToken.MathFunctionTokenType &&
                            equalsIgnoreCase("calc", arena.resolveString(arena.stringValue[value]))
                        ) {
                            let val: string;
                            // inlined: arena.walkValues(arena.tokens(value))
                            for (const v of new ValueWalker(arena, arena.tokens(value))) {
                                if (arena.dataTypes[v] === EnumToken.IdenTokenType) {
                                    val = arena.resolveString(arena.lowerStringId(arena.stringValue[v]));

                                    if (
                                        // @ts-expect-error
                                        typeof Math[val.toUpperCase()] !== "number" &&
                                        !colorKeywords.includes(val) &&
                                        !colorsFunc.includes(val) &&
                                        !colorSpace.includes(val) &&
                                        !colorFuncColorSpace.includes(val)
                                    ) {
                                        errors?.push({
                                            action: "drop",
                                            message: `Unexpected constant '${val}'`,
                                            node: v,
                                        });

                                        return false;
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // inlined: arena.walkValues(arena.tokens(token), filter)
            for (const value of new ValueWalker(arena, arena.tokens(token), (arena: AstArena, value: Token) =>
                isSubstitutionType(arena.dataTypes[value])
                    ? WalkerOptionEnum.Ignore | WalkerOptionEnum.IgnoreChildren
                    : null,
            )) {
                // the parent of a detached token is the root token
                const parent: Token = arena.getValueParent(value) || token;
                let k: number = 0;
                let l: number;

                let tk: Token = 0;
                let tl: Token = 0;

                if (arena.dataTypes[value] === EnumToken.BinaryExpressionTokenType) {
                    tk = arena.field(value, TokenField.L);
                    tl = arena.field(value, TokenField.R);
                } else if (
                    parent != null &&
                    parent !== token &&
                    arena.dataTypes[parent] === EnumToken.MathFunctionTokenType &&
                    arena.resolveString(arena.stringValue[parent]) === "calc"
                ) {
                    const children: Token[] = arena.tokens(parent);

                    l = k + 1;

                    while (l + 1 < children.length) {
                        const tk = arena.dataTypes[children[l]];
                        if (
                            tk === EnumToken.WhitespaceTokenType ||
                            tk === EnumToken.CommentTokenType ||
                            tk === EnumToken.Add ||
                            tk === EnumToken.Sub ||
                            tk === EnumToken.Div ||
                            tk === EnumToken.Mul
                        ) {
                            l++;
                            continue;
                        }

                        break;
                    }

                    tk = children[k];
                    tl = children[l];
                }

                if (tk !== 0 && tl !== 0 && tk != null && tl != null) {
                    if (
                        (arena.dataTypes[tk] === EnumToken.PercentageTokenType ||
                            arena.dataTypes[tl] === EnumToken.PercentageTokenType) &&
                        arena.dataTypes[tk] !== arena.dataTypes[tl]
                    ) {
                        errors?.push({
                            action: "drop",
                            message: "adding percentage and number is not allowed",
                            node: token,
                        });

                        return false;
                    }
                }
            }

            if (name === "color") {
                const children: Token[] = filterChildren(arena, token, [
                    EnumToken.DashedIdenTokenType,
                    EnumToken.IdenTokenType,
                    EnumToken.NumberTokenType,
                    EnumToken.LiteralTokenType,
                    EnumToken.ColorTokenType,
                    EnumToken.FunctionTokenType,
                    EnumToken.MathFunctionTokenType,
                    EnumToken.PercentageTokenType,
                ]);
                const isRelative: boolean =
                    arena.dataTypes[children[0]] === EnumToken.IdenTokenType &&
                    arena.resolveString(arena.stringValue[children[0]]) === "from";

                let offset = 0;
                if (isRelative) {
                    offset = 2;
                }

                if (offset < children.length && arena.dataTypes[children[offset]] === EnumToken.DashedIdenTokenType) {
                    if (children.length <= offset + 1) {
                        errors?.push({
                            action: "drop",
                            message: `Invalid color`,
                            node: token,
                        });
                        return false;
                    }

                    for (let i = offset + 1; i < children.length; i++) {
                        const childType: EnumToken = arena.dataTypes[children[i]];

                        if (
                            childType === EnumToken.NumberTokenType ||
                            childType === EnumToken.LiteralTokenType ||
                            childType === EnumToken.ColorTokenType ||
                            childType === EnumToken.FunctionTokenType ||
                            childType === EnumToken.MathFunctionTokenType ||
                            childType === EnumToken.PercentageTokenType ||
                            isValidColor(arena, children[i]) ||
                            (childType === EnumToken.IdenTokenType &&
                                // the channel keywords of a relative color in a custom color space are the
                                // components of its color profile
                                (isRelative ||
                                    equalsIgnoreCase("none", arena.resolveString(arena.stringValue[children[i]]))))
                        ) {
                            continue;
                        }

                        return false;
                    }

                    return true;
                }

                if (children.length === 4 || (isRelative && children.length === 6)) {
                    return true;
                }

                return true;
            } else if (name === "color-mix") {
                const children: Token[][] = [[]];

                for (let t = arena.firstToken[token]; t !== 0; t = arena.nextSibling[t]) {
                    if (arena.dataTypes[t] === EnumToken.CommaTokenType) {
                        children.push([]);
                    } else if (
                        arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
                        arena.dataTypes[t] !== EnumToken.CommentTokenType
                    ) {
                        children[children.length - 1].push(t);
                    }
                }

                let j: number = 0;
                let k: number = 0;

                if (
                    children[j].length > 0 &&
                    arena.dataTypes[children[j][0]] === EnumToken.IdenTokenType &&
                    equalsIgnoreCase("in", arena.resolveString(arena.stringValue[children[j][k]]))
                ) {
                    k++;

                    if (k < children[j].length && arena.dataTypes[children[j][k]] === EnumToken.IdenTokenType) {
                        if (!isRectangularOrthogonalColorspace(arena, children[j][k])) {
                            // the interpolation color space is a rectangular, a polar or a custom color space:
                            // `color-mix(in rec2100-pq, red, blue)` is not valid
                            if (!isPolarColorspace(arena, children[j][k])) {
                                errors?.push({
                                    action: "drop",
                                    message: "invalid interpolation color space in color-mix()",
                                    node: children[j][k],
                                });

                                return false;
                            }

                            if (isPolarColorspace(arena, children[j][k++])) {
                                if (k === children[j].length) {
                                } else if (arena.dataTypes[children[j][k]] !== EnumToken.IdenTokenType) {
                                    return false;
                                } else if (
                                    equalsIgnoreCase("hue", arena.resolveString(arena.stringValue[children[j][k]]))
                                ) {
                                    k++;
                                } else {
                                    switch (arena.resolveString(arena.stringValue[children[j][k]])) {
                                        case "increasing":
                                        case "decreasing":
                                        case "longer":
                                        case "shorter":
                                            k++;
                                            break;
                                        default:
                                            return false;
                                    }

                                    if (
                                        k >= children[j].length ||
                                        arena.dataTypes[children[j][k]] !== EnumToken.IdenTokenType ||
                                        !equalsIgnoreCase("hue", arena.resolveString(arena.stringValue[children[j][k]]))
                                    ) {
                                        return false;
                                    }
                                    k++;
                                }
                            }
                        } else {
                            k++;
                        }
                    }

                    j++;
                }

                return true;
            }

            return true;
        }
    }

    return false;
}

/**
 * parse a color token: set the color type of identifiers and color functions
 * @param arena
 * @param token
 */
export function parseColor(arena: AstArena, token: Token): Token {
    // the arguments of the color are invalid (see isColor()): `rgb(300 0 0 / 2 3)`
    if ((arena.flags[token] & EnumAstNodeStatus.ValidationFailed) !== 0) {
        return token;
    }

    const typ: EnumToken = arena.dataTypes[token];

    if (typ === EnumToken.IdenTokenType) {
        const val: string = arena.resolveString(arena.lowerStringId(arena.stringValue[token]));

        if (nonStandardColors.has(val)) {
            arena.dataTypes[token] = EnumToken.ColorTokenType;
            // inlined: arena.setColorType(token, ColorType.NON_STD)
            arena.colorType[token] = ColorType.NON_STD;
            return token;
        }

        if (systemColors.has(val)) {
            arena.dataTypes[token] = EnumToken.ColorTokenType;
            // inlined: arena.setColorType(token, ColorType.SYS)
            arena.colorType[token] = ColorType.SYS;
            return token;
        }

        if (deprecatedSystemColors.has(val)) {
            arena.dataTypes[token] = EnumToken.ColorTokenType;
            // inlined: arena.setColorType(token, ColorType.DPSYS)
            arena.colorType[token] = ColorType.DPSYS;
            return token;
        }

        if (val in COLORS_NAMES || val === "currentcolor") {
            arena.dataTypes[token] = EnumToken.ColorTokenType;
            // inlined: arena.setStr(token, val)
            arena.stringValue[token] = arena.internString(val);
            // inlined: arena.setColorType(token, ColorType.LIT)
            arena.colorType[token] = ColorType.LIT;
            return token;
        }
    }

    if (typ === EnumToken.ColorTokenType) {
        const val: string = arena.resolveString(arena.stringValue[token]);

        if (arena.colorType[token] === ColorType.NONE && arena.stringValue[token] !== 0) {
            // inlined: arena.setColorType(token, colorTypeOf(val) ?? ColorType.NONE)
            arena.colorType[token] = colorTypeOf(val) ?? ColorType.NONE;
        }

        if (arena.firstToken[token] !== 0) {
            const tk: Token | null = arena.findToken(
                token,
                (arena: AstArena, t: Token) =>
                    arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
                    arena.dataTypes[t] !== EnumToken.CommentTokenType,
            );

            if (
                tk != null &&
                arena.dataTypes[tk] === EnumToken.IdenTokenType &&
                arena.resolveString(arena.stringValue[tk]) === "from"
            ) {
                // inlined: arena.setUnitString(token, "rel")
                arena.unit[token] = "rel" == null ? 0 : arena.internString("rel");
            } else if (val === "color-mix" && tk != null && arena.resolveString(arena.stringValue[tk]) === "in") {
                // inlined: arena.setUnitString(token, "mix")
                arena.unit[token] = "mix" == null ? 0 : arena.internString("mix");
            }

            if (val === "color") {
                if (tk != null && EnumToken.DashedIdenTokenType === arena.dataTypes[tk]) {
                    // inlined: arena.setColorType(token, ColorType.CUSTOM_COLOR)
                    arena.colorType[token] = ColorType.CUSTOM_COLOR;
                }
            }
        }
    }

    return token;
}

/**
 * true if the code point is an ascii letter
 */
export function isLetter(codepoint: number): boolean {
    // lowercase
    return (
        (codepoint >= 0x61 && codepoint <= 0x7a) ||
        // uppercase
        (codepoint >= 0x41 && codepoint <= 0x5a)
    );
}

/**
 * true if the code point is not an ascii character
 */
function isNonAscii(codepoint: number): boolean {
    return codepoint >= 0x80;
}

/**
 * true if the code point can start an identifier
 */
export function isIdentStart(codepoint: number): boolean {
    // _
    return codepoint === 0x5f || isLetter(codepoint) || isNonAscii(codepoint) || codepoint === REVERSE_SOLIDUS;
}

/**
 * true if the code point is an ascii digit
 */
export function isDigit(codepoint: number): boolean {
    return codepoint >= 0x30 && codepoint <= 0x39;
}

/**
 * true if the code point is allowed in an identifier
 */
export function isIdentCodepoint(codepoint: number): boolean {
    // -
    return codepoint === 0x2d || isDigit(codepoint) || isIdentStart(codepoint);
}

/**
 * the index of the last code unit of an escape: the character that follows the backslash, or one to six hexadecimal
 * digits followed by an optional whitespace, `\\31 ` is `1`. the whitespace ends the escape, it is not a separator
 * @param codeAt the code unit at an index, NaN or undefined after the end
 * @param position the index of the backslash
 */
export function escapeEnd(codeAt: (index: number) => number, position: number): number {
    let end: number = position + 1;

    if (!isHexDigit(codeAt(end))) {
        return end;
    }

    while (end - position < 6 && isHexDigit(codeAt(end + 1))) {
        end++;
    }

    if (isWhiteSpace(codeAt(end + 1))) {
        end++;

        // \r\n is a single whitespace
        if (codeAt(end) === 0xd && codeAt(end + 1) === 0xa) {
            end++;
        }
    }

    return end;
}

/**
 * {@link escapeEnd} in a list of code units. the code units are read without a function: the tokenizer and the selector
 * scanners do not allocate a closure for each escape
 * @param codes
 * @param position the index of the backslash
 */
export function escapeEndInCodes(codes: ArrayLike<number>, position: number): number {
    let end: number = position + 1;

    if (!isHexDigit(codes[end])) {
        return end;
    }

    while (end - position < 6 && isHexDigit(codes[end + 1])) {
        end++;
    }

    if (isWhiteSpace(codes[end + 1])) {
        end++;

        // \r\n is a single whitespace
        if (codes[end] === 0xd && codes[end + 1] === 0xa) {
            end++;
        }
    }

    return end;
}

/**
 * {@link escapeEnd} in a string, see {@link escapeEndInCodes}
 * @param str
 * @param position the index of the backslash
 */
export function escapeEndInString(str: string, position: number): number {
    return escapeEnd((index: number): number => str.charCodeAt(index), position);
}

/**
 * index of the last code unit of the escape decoded by {@link decodeEscape}
 */
let decodedEnd: number = 0;

/**
 * the character of an escape: U+FFFD for the surrogates and the values out of range. the end of the escape is
 * {@link decodedEnd}
 * @param str
 * @param position the index of the backslash
 */
function decodeEscape(str: string, position: number): number {
    let codepoint: number = str.codePointAt(position + 1) as number;

    if (!isHexDigit(codepoint)) {
        decodedEnd = position + (codepoint > 0xffff ? 2 : 1);
        return codepoint;
    }

    let end: number = position + 1;

    codepoint = 0;

    // no string is created
    for (let code: number; end < position + 7 && isHexDigit((code = str.charCodeAt(end))); end++) {
        codepoint = codepoint * 16 + (code <= 0x39 ? code - 0x30 : (code | 0x20) - 0x57);
    }

    // the whitespace that ends the escape, \r\n is a single whitespace
    if (isWhiteSpace(str.charCodeAt(end))) {
        end += str.charCodeAt(end) === 0xd && str.charCodeAt(end + 1) === 0xa ? 2 : 1;
    }

    decodedEnd = end - 1;

    return (codepoint >= 0xd800 && codepoint <= 0xdfff) || codepoint > 0x10ffff ? 0xfffd : codepoint;
}

/**
 * true if an escaped character is not decoded: the control characters, the tab and the new lines (U+2028 and U+2029 are
 * new lines of the tokenizer)
 * @param codepoint
 */
export function isEscapeKept(codepoint: number): boolean {
    return (
        codepoint < 0x20 ||
        (codepoint >= 0x7f && codepoint <= 0x9f) ||
        codepoint === 0x2028 ||
        codepoint === 0x2029
    );
}

/**
 * decode the escapes of a name: `\\63olor` is `color`. the case is kept. the characters that are not printable stay
 * escaped (see {@link isEscapeKept}), and a delimiter is written with a backslash: the name is valid css, `--a\\3a b` is
 * `--a\\:b`
 * @param name a name that contains a backslash. a class or a hash starts with `.` or `#`
 */
export function normalizeName(name: string): string {
    const first: number = name.charCodeAt(0);

    // `.`, `#`
    if (first === 0x2e || first === 0x23) {
        return name.charAt(0) + normalizeName(name.slice(1));
    }

    let result: string = "";
    // the result ends with the hexadecimal digits of an escape
    let hexadecimal: boolean = false;

    for (let i: number = 0; i < name.length; i++) {
        let codepoint: number = name.charCodeAt(i);
        let escaped: boolean = false;

        if (codepoint === REVERSE_SOLIDUS && i + 1 < name.length) {
            escaped = true;
            codepoint = decodeEscape(name, i);
            i = decodedEnd;
        }

        if (
            // `\\-1` is not the number `-1`
            (isDigit(codepoint) && (result === "-" || (escaped && result === ""))) ||
            (escaped && isEscapeKept(codepoint))
        ) {
            result += "\\" + codepoint.toString(16);
            hexadecimal = true;
            continue;
        }

        if (
            escaped &&
            (codepoint === REVERSE_SOLIDUS ||
                !isIdentCodepoint(codepoint) ||
                // a hyphen is not an identifier
                (codepoint === 0x2d && result === "" && i === name.length - 1))
        ) {
            result += "\\";
        } else if (hexadecimal && isHexDigit(codepoint)) {
            // the space ends the escape
            result += " ";
        }

        result += escaped ? String.fromCodePoint(codepoint) : name.charAt(i);
        hexadecimal = false;
    }

    // the whitespace that ends the last escape of the name is kept: what follows the name is not known
    return hexadecimal && isWhiteSpace(name.charCodeAt(name.length - 1)) ? result + " " : result;
}

/**
 * true if a character is always escaped in an unquoted url: the space, the quotes, the parentheses and the backslash
 * @param codepoint
 */
export function isUrlDelimiter(codepoint: number): boolean {
    return (
        codepoint === 0x20 ||
        codepoint === 0x22 ||
        codepoint === 0x27 ||
        codepoint === 0x28 ||
        codepoint === 0x29 ||
        codepoint === REVERSE_SOLIDUS
    );
}

/**
 * decode the escapes of an unquoted url: `\\61.png` is `a.png`. a character that is not allowed in an unquoted url stays
 * escaped: `a\\29 b.png` is `a\\)b.png`
 * @param url an url that contains a backslash
 */
export function normalizeUrl(url: string): string {
    let result: string = "";
    let hexadecimal: boolean = false;

    for (let i: number = 0; i < url.length; i++) {
        let next: number = url.indexOf("\\", i);

        // a backslash that ends the url is not an escape
        if (next === -1 || next === url.length - 1) {
            next = url.length;
        }

        // the characters before the next escape: a data url may be long
        if (next > i) {
            result += (hexadecimal && isHexDigit(url.charCodeAt(i)) ? " " : "") + url.slice(i, next);
            hexadecimal = false;
            i = next - 1;
            continue;
        }

        const codepoint: number = decodeEscape(url, i);

        i = decodedEnd;

        if (isEscapeKept(codepoint)) {
            result += "\\" + codepoint.toString(16);
            hexadecimal = true;
            continue;
        }

        if (isUrlDelimiter(codepoint)) {
            result += "\\";
        } else if (hexadecimal && isHexDigit(codepoint)) {
            result += " ";
        }

        result += String.fromCodePoint(codepoint);
        hexadecimal = false;
    }

    return result;
}

/**
 * true if the code point is a hexadecimal digit
 */
function isHexDigit(codepoint: number): boolean {
    return (
        isDigit(codepoint) || (codepoint >= 0x41 && codepoint <= 0x46) || (codepoint >= 0x61 && codepoint <= 0x66)
    );
}

/**
 * true if the name is an identifier
 */
export const isIdent = memoize(function (name: string): boolean {
    const j: number = name.length - 1;
    let i: number = 0;
    let codepoint: number = name.charCodeAt(0) as number;

    // -
    if (codepoint === 0x2d) {
        const nextCodepoint: number = name.charCodeAt(1) as number;

        if (Number.isNaN(nextCodepoint)) {
            return false;
        }

        // if (nextCodepoint == REVERSE_SOLIDUS) {
        //     return name.length > 2 && !isNewLine(name.charCodeAt(2) as number);
        // }

        if (isDigit(nextCodepoint)) {
            return false;
        }

        codepoint = nextCodepoint;
        i = 1;
    }

    if (codepoint !== 0x2d && !isIdentStart(codepoint)) {
        return false;
    }

    if (codepoint === REVERSE_SOLIDUS) {
        if (i + 1 > j) {
            return false;
        }

        i = escapeEndInString(name, i);

        // if (i < j) {
        //     codepoint = name.charCodeAt(i) as number;

        //     if (!isIdentCodepoint(codepoint)) {
        //         return false;
        //     }
        // }
    }

    while (i < j) {
        i += codepoint < 0x80 ? 1 : String.fromCodePoint(codepoint).length;
        codepoint = name.charCodeAt(i) as number;

        if (codepoint === REVERSE_SOLIDUS) {
            if (i + 1 > j) {
                return false;
            }

            i = escapeEndInString(name, i);
            codepoint = 0;
            continue;
        }

        if (codepoint !== 0x2d && !isIdentCodepoint(codepoint)) {
            return false;
        }
    }

    return true;
}) as (name: string) => boolean;

/**
 * true if the code point is not allowed in an unquoted url
 */
export function isNonPrintable(codepoint: number): boolean {
    // null -> backspace
    return (
        (codepoint >= 0 && codepoint <= 0x8) ||
        // tab
        codepoint === 0xb ||
        // delete
        codepoint === 0x7f ||
        (codepoint >= 0xe && codepoint <= 0x1f)
    );
}

// export function isURLToken(str: string): boolean {
//     let i: number = -1;
//     let c: number;
//
//     while (++i < str.length) {
//         c = str.charCodeAt(i) as number;
//
//         // single quote or double quote or start parenthesis or close parenthesis
//         if (isNonPrintable(c) || c == 0x27 || c == 0x22 || c == 0x28 || c == 0x29) {
//             return false;
//         }
//
//         // valid escape
//         if (c == REVERSE_SOLIDUS) {
//             i++;
//
//             if (i >= str.length) {
//                 return false;
//             }
//
//             c = str.charCodeAt(i) as number;
//
//             // c is not '\n' or '\r' or '\f'
//             if (c == 0x6e || c == 0x72 || c == 0x66) {
//                 return false;
//             }
//
//             continue;
//         }
//
//         // is white space
//         if (c == 0x20 || c == 0x09) {
//             break;
//         }
//     }
//
//     return i == str.length;
// }

/**
 * true if the name is a pseudo class or a pseudo element: `:name`, `::name`, `:name(`
 */
export function isPseudo(name: string): boolean {
    return (
        name.charAt(0) === ":" &&
        ((name.endsWith("(") && isIdent(name.charAt(1) === ":" ? name.slice(2, -1) : name.slice(1, -1))) ||
            isIdent(name.charAt(1) === ":" ? name.slice(2) : name.slice(1)))
    );
}

/**
 * true if the name starts like an id selector: `#` and the start of an identifier
 */
export function isHash(name: string): boolean {
    return name.charAt(0) === "#" && isIdentStart(name.charCodeAt(1));
}

// export const isNumber = memoize(function (name: string): boolean {
//     let codepoint: number = name.charCodeAt(0) as number;
//     let i: number = 0;
//     const j: number = name.length;
//
//     if (j == 1 && !isDigit(codepoint)) {
//         return false;
//     }
//
//     // '+' '-'
//     if ([0x2b, 0x2d].includes(codepoint)) {
//         i++;
//     }
//
//     // consume digits
//     while (i < j) {
//         codepoint = name.charCodeAt(i) as number;
//
//         if (isDigit(codepoint)) {
//             i++;
//             continue;
//         }
//
//         // '.' 'E' 'e'
//         if (codepoint == 0x2e || codepoint == 0x45 || codepoint == 0x65) {
//             break;
//         }
//
//         return false;
//     }
//
//     // '.'
//     if (codepoint == 0x2e) {
//         if (!isDigit(name.charCodeAt(++i) as number)) {
//             return false;
//         }
//     }
//
//     while (i < j) {
//         codepoint = name.charCodeAt(i) as number;
//
//         if (isDigit(codepoint)) {
//             i++;
//             continue;
//         }
//
//         // 'E' 'e'
//         if (codepoint == 0x45 || codepoint == 0x65) {
//             i++;
//             break;
//         }
//
//         return false;
//     }
//
//     // 'E' 'e'
//     if (codepoint == 0x45 || codepoint == 0x65) {
//         // if (i == j) {
//         //     return false;
//         // }
//
//         codepoint = name.charCodeAt(i + 1) as number;
//
//         // '+' '-'
//         // if ([0x2b, 0x2d].includes(codepoint)) {
//         //     i++;
//         // }
//
//         codepoint = name.charCodeAt(i + 1) as number;
//
//         if (!isDigit(codepoint)) {
//             return false;
//         }
//     }
//
//     // while (++i < j) {
//     //     codepoint = name.charCodeAt(i) as number;
//
//     //     if (!isDigit(codepoint)) {
//     //         return false;
//     //     }
//     // }
//
//     return true;
// }) as (name: string) => boolean;

// export function isPercentage(name: string) {
//     return name.endsWith("%") && isNumber(name.slice(0, -1));
// }

/**
 * parse a dimension: its type, its value and its unit. null when it is not a dimension
 */
export function parseDimension(name: string): { typ: EnumToken; val: number; unit: string } | null {
    let index: number = name.length;

    while (index--) {
        if (isLetter(name.charCodeAt(index) as number)) {
            continue;
        }

        index++;
        break;
    }

    if (index < 0) {
        return null;
    }

    const unit: string = name.slice(index);

    const dimension = {
        typ: EnumToken.DimensionTokenType,
        val: +name.slice(0, index),
        // @ts-ignore
        unit: getSyntaxConfig().units.find((u) => equalsIgnoreCase(u, unit)) || lowercase(unit),
    };

    if (Number.isNaN(dimension.val)) {
        return null;
    }

    if (isAngleUnit(dimension.unit)) {
        dimension.typ = EnumToken.AngleTokenType;
    } else if (isLengthUnit(dimension.unit)) {
        dimension.typ = EnumToken.LengthTokenType;
    } else if (isTimeUnit(dimension.unit)) {
        dimension.typ = EnumToken.TimeTokenType;
    } else if (isResolutionUnit(dimension.unit)) {
        dimension.typ = EnumToken.ResolutionTokenType;
    } else if (isFrequencyUnit(dimension.unit)) {
        dimension.typ = EnumToken.FrequencyTokenType;
    } else if (isFlexUnit(dimension.unit)) {
        dimension.typ = EnumToken.FlexTokenType;
    }

    return dimension;
}

/**
 * true if the value is a hex color: `#` and 3, 4, 6 or 8 hexadecimal digits
 * @param value
 */
export function isHexColor(value: string): boolean {
    return /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value);
}

/**
 * true if the name is the start of a function: `foo(`
 */
export function isFunction(name: string): boolean {
    return name.endsWith("(") && isIdent(name.slice(0, -1));
}

// export function isAtKeyword(name: string): boolean {
//     return name.charCodeAt(0) == 0x40 && isIdent(name.slice(1));
// }

/**
 * true if the code point is a new line
 */
export function isNewLine(codepoint: number): boolean {
    // \n \r \f \v
    return (
        codepoint === 0xa ||
        codepoint === 0xb ||
        codepoint === 0xc ||
        codepoint === 0xd ||
        codepoint === 0x2028 ||
        codepoint === 0x2029
    );
}

/**
 * true if the code point is a whitespace
 */
export function isWhiteSpace(codepoint: number): boolean {
    return (
        codepoint === 0x9 ||
        codepoint === 0x20 ||
        // isNewLine
        codepoint === 0xa ||
        codepoint === 0xb ||
        codepoint === 0xc ||
        codepoint === 0xd ||
        codepoint === 0x2028 ||
        codepoint === 0x2029
    );
}

// export function isValue(token: Token) {
//     if (token == null) {
//         return false;
//     }
//
//     return (
//         token.typ === EnumToken.IdenTokenType ||
//         token.typ === EnumToken.DimensionTokenType ||
//         token.typ === EnumToken.LengthTokenType ||
//         token.typ === EnumToken.AngleTokenType ||
//         token.typ === EnumToken.FlexTokenType ||
//         token.typ === EnumToken.TimeTokenType ||
//         token.typ === EnumToken.ResolutionTokenType ||
//         token.typ === EnumToken.FrequencyTokenType ||
//         token.typ === EnumToken.NumberTokenType ||
//         token.typ === EnumToken.ColorTokenType ||
//         token.typ === EnumToken.FunctionTokenType ||
//         token.typ === EnumToken.UrlFunctionTokenType ||
//         token.typ === EnumToken.GridTemplateFuncTokenType ||
//         token.typ === EnumToken.ImageFunctionTokenType ||
//         token.typ === EnumToken.TimelineFunctionTokenType ||
//         token.typ === EnumToken.TimingFunctionTokenType ||
//         token.typ === EnumToken.MathFunctionTokenType ||
//         token.typ === EnumToken.TransformFunctionTokenType
//     );
// }

// https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics/Values_and_units#absolute_length_units
/**
 * Convert length to px
 * @param value
 * @returns
 */
export function length2Px(arena: AstArena, value: Token): number | null {
    let result: number | null = null;
    const val: number = arena.numericValue[value];

    if (arena.dataTypes[value] === EnumToken.NumberTokenType) {
        result = val;
    } else {
        // the absolute length units: 1in = 2.54cm = 96px. the units are case-insensitive
        switch (arena.resolveString(arena.lowerStringId(arena.unit[value]))) {
            case "cm":
                result = (val * 96) / 2.54;
                break;
            case "mm":
                result = (val * 96) / 25.4;
                break;
            case "q":
                // 1Q = 1/40cm
                result = (val * 96) / 101.6;
                break;
            case "in":
                result = val * 96;
                break;
            case "pc":
                // 1pc = 1/6in
                result = val * 16;
                break;
            case "pt":
                // 1pt = 1/72in
                result = (val * 4) / 3;
                break;
            case "px":
                result = val;
                break;
        }
    }

    return isNaN(result as number) ? null : result;
}

/**
 * minify number
 * @param val
 */

export function minifyNumber(val: string | number): string {
    if (typeof val !== "number") {
        return minifyNumberValue(val);
    }

    // the same numbers are rendered many times (0, 1, .5, 100, ...): the result only depends on the number
    let result: string | undefined = minifiedNumbers.get(val);

    if (result === undefined) {
        result = minifyNumberValue(val);

        if (minifiedNumbers.size >= minifiedNumbersSize) {
            minifiedNumbers.clear();
        }

        // 0 and -0 share the same key: both are minified to "0"
        minifiedNumbers.set(val, result);
    }

    return result;
}

/**
 * minified numbers, see {@link minifyNumber}
 */
const minifiedNumbers: Map<number, string> = new Map();

/**
 * maximum number of minified numbers kept
 */
const minifiedNumbersSize: number = 4096;

/**
 * 10 ** colorPrecision, see {@link toPrecisionValue}
 */
const colorPrecisionFactor: number = Math.pow(10, colorPrecision);

/**
 * minify a number, see {@link minifyNumber}
 * @param val
 */
function minifyNumberValue(val: string | number): string {
    return stripLeadingZero(String(toPrecisionValue(val)));
}

/**
 * 10 ** hdrColorPrecision, see {@link minifyHdrNumber}
 */
const hdrColorPrecisionFactor: number = Math.pow(10, hdrColorPrecision);

/**
 * minify a channel of a color converted from an hdr color space: the number is rounded to {@link hdrColorPrecision}
 * decimals and the values close to 0 are kept, see {@link EnumAstNodeStatus.HdrPrecision}
 * @param val
 */
export function minifyHdrNumber(val: number): string {
    return stripLeadingZero(String(Math.round(val * hdrColorPrecisionFactor) / hdrColorPrecisionFactor));
}

/**
 * remove the leading zero of a number: `0.5` is `.5`, `-0.5` is `-.5`
 * @param val
 */
function stripLeadingZero(val: string): string {
    if (val === "0") {
        return "0";
    }

    const chr: string = val.charAt(0);

    if (chr === "-") {
        const slice: string = val.slice(0, 2);

        if (slice === "-0") {
            return val.length === 2 ? "0" : "-" + val.slice(2);
        }
    }

    if (chr === "0") {
        return val.slice(1);
    }

    return val;
}

/**
 * round a number, a number that is almost zero is zero
 */
export function toPrecisionValue(value: number | string, precision: number = colorPrecision): number {
    const div: number = precision === colorPrecision ? colorPrecisionFactor : Math.pow(10, precision);
    // @ts-ignore
    value = Math.round(value * div) / div;

    return -epsilon < value && value < epsilon ? 0 : value;
}

/**
 * round an angle. it is reduced to one turn when `correctValue` is true
 */
export function toPrecisionAngle(
    angle: number,
    precision: number = anglePrecision,
    correctValue: boolean = true,
): number {
    angle = toPrecisionValue(angle, precision);

    if (correctValue && Math.abs(angle) >= 360) {
        angle %= 360;
    }

    if (correctValue && angle < 0) {
        angle += 360;
    }

    return angle;
}
