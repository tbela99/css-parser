import type { ErrorDescription, Token } from "../../../@types/index.d.ts";
import type { AstArena } from "../../../ast/arena.ts";
import { TokenField } from "../../../ast/arena.ts";
import { EnumAstNodeStatus, EnumToken } from "../../../ast/types.ts";
import { colorFuncColorSpace, isSubstitutionType } from "../../constants.ts";
import { lowercase } from "../../../parser/utils/text.ts";

/**
 * the result of the validation of a color, see {@link getColorStatus}
 * @internal
 */
export enum ColorStatus {
    /**
     * the arguments of the color are invalid: the color is marked with the flag
     * {@link EnumAstNodeStatus.ValidationFailed}, the declaration that contains it is invalid
     */
    Invalid,
    /**
     * the token is not a color
     */
    NotColor,
    /**
     * the color is valid, it cannot be converted: it contains a wildcard function (`var()`, `env()`, `if()`), or it is
     * a relative color whose origin cannot be converted (`rgb(from currentcolor r g b)`)
     */
    Valid,
    /**
     * the color is valid, it can be converted by {@link convertColor}
     */
    Convertible,
}

/**
 * the arguments of a color function: the number of channels, the index of the hue channel (-1 when there is none) and
 * the channel keywords of the relative color syntax (`rgb(from red r g b)`)
 */
interface ChannelSyntax {
    channels: number;
    hue: number;
    keywords: string[];
    // the number of channels is a minimum: `color(--custom 1 2 3 4)`
    variadic?: boolean;
}

const rgbSyntax: ChannelSyntax = { channels: 3, hue: -1, keywords: ["r", "g", "b"] };
const hslSyntax: ChannelSyntax = { channels: 3, hue: 0, keywords: ["h", "s", "l"] };
const labSyntax: ChannelSyntax = { channels: 3, hue: -1, keywords: ["l", "a", "b"] };
const lchSyntax: ChannelSyntax = { channels: 3, hue: 2, keywords: ["l", "c", "h"] };

/**
 * the syntax of the color functions whose arguments are checked by {@link checkColorArguments}, by function name.
 * `color()` depends on its color space, see {@link colorSyntax}
 */
const colorSyntaxes: Map<string, ChannelSyntax | null> = new Map([
    ["rgb", rgbSyntax],
    ["rgba", rgbSyntax],
    ["hsl", hslSyntax],
    ["hsla", hslSyntax],
    ["hwb", { channels: 3, hue: 0, keywords: ["h", "w", "b"] }],
    ["lab", labSyntax],
    ["oklab", labSyntax],
    ["lch", lchSyntax],
    ["oklch", lchSyntax],
    // device-cmyk() has no relative color syntax
    ["device-cmyk", { channels: 4, hue: -1, keywords: [] }],
    ["color", null],
]);

/**
 * the color functions that accept comma separated arguments: `rgb(255, 0, 0)`, `hsla(120, 50%, 50%, .5)`
 */
const commaColorFunctions: Set<string> = new Set(["rgb", "rgba", "hsl", "hsla"]);

/**
 * the color spaces of `color()`: the predefined rgb color spaces, the xyz color spaces and the color spaces the library
 * supports (`lab`, `oklab`), see {@link colorFuncColorSpace}
 */
const colorSpaces: Set<string> = new Set(colorFuncColorSpace);

/**
 * true if the arguments of the color function are checked by {@link checkColorArguments}
 * @param name the name of the color function, lowercase
 */
export function hasCheckedArguments(name: string): boolean {
    return colorSyntaxes.has(name);
}

/**
 * true if the token is a function that may be substituted by any number of values: a wildcard function (`var()`,
 * `env()`, `if()`, `attr()`) or a custom function call (`--fn()`). the number of arguments of a color that contains
 * such a function is not known
 * @param arena
 * @param token
 */
export function isWildCard(arena: AstArena, token: Token): boolean {
    return isSubstitutionType(arena.dataTypes[token]);
}

/**
 * true if the token, or a token it contains, is a function that may be substituted by any number of values, see
 * {@link isWildCard}: `calc(var(--a) * 2)`
 * @param arena
 * @param token
 */
export function hasWildCard(arena: AstArena, token: Token): boolean {
    if (isSubstitutionType(arena.dataTypes[token])) {
        return true;
    }

    for (let child: Token = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
        if (hasWildCard(arena, child)) {
            return true;
        }
    }

    // the operands of a binary expression
    for (let child: Token = arena.firstChild[token]; child !== 0; child = arena.nextSibling[child]) {
        if (hasWildCard(arena, child)) {
            return true;
        }
    }

    return false;
}

/**
 * true if the token is a math function, or the result of a math function that is not fully computed
 * @param type
 */
function isMath(type: EnumToken): boolean {
    return (
        type === EnumToken.MathFunctionTokenType ||
        type === EnumToken.BinaryExpressionTokenType ||
        type === EnumToken.FractionTokenType
    );
}

/**
 * true if the token is a valid channel: a number, a percentage (an angle for a hue), `none`, a math function or a
 * function that may be substituted by any value (see {@link isWildCard}). a channel of a relative color may be a channel
 * keyword of its color space or `alpha`. the type of a math function is checked, see {@link mathType}
 * @param arena
 * @param token
 * @param hue
 * @param keywords the channel keywords, when the color is relative
 */
function isChannel(arena: AstArena, token: Token, hue: boolean, keywords: string[] | null): boolean {
    const type: EnumToken = arena.dataTypes[token];

    switch (type) {
        case EnumToken.NumberTokenType:
            return true;

        case EnumToken.PercentageTokenType:
            return !hue;

        case EnumToken.AngleTokenType:
            return hue;

        case EnumToken.IdenTokenType: {
            const value: string = arena.resolveString(arena.lowerStringId(arena.stringValue[token]));

            return value === "none" || (keywords != null && (value === "alpha" || keywords.includes(value)));
        }
    }

    if (isMath(type)) {
        const result: number = mathType(arena, token, keywords);

        // a hue is a number or an angle, the other channels a number or a percentage
        return (
            result === MathType.Any ||
            result === EnumToken.NumberTokenType ||
            result === (hue ? EnumToken.AngleTokenType : EnumToken.PercentageTokenType)
        );
    }

    return isSubstitutionType(type);
}

/**
 * the error of an invalid channel, see {@link isChannel}
 * @param arena
 * @param token
 * @param keywords the channel keywords, when the color is relative
 */
function channelError(arena: AstArena, token: Token, keywords: string[] | null): string {
    return isMath(arena.dataTypes[token]) && mathType(arena, token, keywords) === MathType.Invalid
        ? "incompatible types in math function"
        : "invalid argument";
}

/**
 * the type of a math expression that is not a token type, see {@link mathType}
 */
enum MathType {
    /**
     * the operands have incompatible types: `min(h, 10deg)`, `calc(l + 10%)`
     */
    Invalid = -1,
    /**
     * the type is not known: a substitution function (`var()`), an identifier that is not a channel keyword (the
     * rounding strategy of `round()`)
     */
    Any = -2,
}

/**
 * the math functions whose result is a number: the type of their arguments is checked, it does not propagate
 */
const numberMathFunctions: Set<string> = new Set(["sin", "cos", "tan", "exp", "log", "pow", "sqrt", "sign"]);

/**
 * the math functions whose result is an angle
 */
const angleMathFunctions: Set<string> = new Set(["asin", "acos", "atan", "atan2"]);

/**
 * the math constants, they are numbers
 */
const mathConstants: Set<string> = new Set(["pi", "e", "infinity", "-infinity", "nan"]);

/**
 * the type of a math expression (https://drafts.csswg.org/css-values-4/#calc-type-checking): the token type of its
 * result (number, percentage, angle, length, ...), {@link MathType.Invalid} when the operands of an addition, a
 * subtraction or a comparison function (`min()`, `max()`, `clamp()`, ...) have incompatible types, or
 * {@link MathType.Any} when it is not known.
 *
 * the channel keywords of a relative color and `alpha` are numbers: `lch(from red l c min(h, 10deg))` and
 * `lch(from red calc(l + 10%) c h)` are invalid, a percentage is not resolved against a number in a color
 * @param arena
 * @param token
 * @param keywords the channel keywords, when the color is relative
 */
export function mathType(arena: AstArena, token: Token, keywords: string[] | null): number {
    const type: EnumToken = arena.dataTypes[token];

    switch (type) {
        case EnumToken.NumberTokenType:
        case EnumToken.PercentageTokenType:
        case EnumToken.LengthTokenType:
        case EnumToken.AngleTokenType:
        case EnumToken.TimeTokenType:
        case EnumToken.FrequencyTokenType:
        case EnumToken.ResolutionTokenType:
        case EnumToken.FlexTokenType:
        case EnumToken.DimensionTokenType:
            return type;

        case EnumToken.IdenTokenType: {
            let value: string = arena.resolveString(arena.lowerStringId(arena.stringValue[token]));

            if (mathConstants.has(value)) {
                return EnumToken.NumberTokenType;
            }

            // `calc(-h * 2)`
            if (value.charAt(0) === "-" || value.charAt(0) === "+") {
                value = value.slice(1);
            }

            return keywords != null && (value === "alpha" || keywords.includes(value))
                ? EnumToken.NumberTokenType
                : MathType.Any;
        }

        case EnumToken.BinaryExpressionTokenType:
            return combineMathTypes(
                arena.numericValue[token],
                mathListType(arena, arena.fieldTokens(token, TokenField.L), keywords),
                mathListType(arena, arena.fieldTokens(token, TokenField.R), keywords),
            );

        case EnumToken.FractionTokenType:
            return combineMathTypes(
                EnumToken.Div,
                mathType(arena, arena.firstChild[token], keywords),
                mathType(arena, arena.lastChild[token], keywords),
            );

        case EnumToken.UnaryExpressionTokenType:
            return arena.firstChild[token] === 0 ? MathType.Any : mathType(arena, arena.firstChild[token], keywords);

        case EnumToken.ParensTokenType:
            return mathListType(arena, arena.tokens(token), keywords);

        case EnumToken.MathFunctionTokenType:
            return mathFunctionType(arena, token, keywords);
    }

    return MathType.Any;
}

/**
 * the type of a math function: its arguments are separated by commas, see {@link mathType}
 * @param arena
 * @param token
 * @param keywords
 */
function mathFunctionType(arena: AstArena, token: Token, keywords: string[] | null): number {
    const name: string = arena.resolveString(arena.lowerStringId(arena.stringValue[token]));
    let args: Token[] = [];
    let result: number = MathType.Any;

    for (let child: Token = arena.firstToken[token]; ; child = arena.nextSibling[child]) {
        if (child !== 0 && arena.dataTypes[child] !== EnumToken.CommaTokenType) {
            args.push(child);
            continue;
        }

        const type: number = mathListType(arena, args, keywords);

        if (type === MathType.Invalid) {
            return MathType.Invalid;
        }

        // the arguments of the comparison functions (min(), max(), clamp(), round(), mod(), rem(), hypot(), atan2())
        // have the same type
        result = combineMathTypes(EnumToken.Add, result, type);

        if (result === MathType.Invalid) {
            return MathType.Invalid;
        }

        if (child === 0) {
            break;
        }

        args = [];
    }

    if (numberMathFunctions.has(name)) {
        return EnumToken.NumberTokenType;
    }

    if (angleMathFunctions.has(name)) {
        return EnumToken.AngleTokenType;
    }

    return result;
}

/**
 * the type of a list of tokens: operands separated by operators (`h + 10deg`), whitespace and comments. the multiplications
 * and the divisions are computed before the additions and the subtractions
 * @param arena
 * @param tokens
 * @param keywords
 */
function mathListType(arena: AstArena, tokens: Token[], keywords: string[] | null): number {
    // the type of the sum and of the current product
    let sum: number = MathType.Any;
    let product: number | null = null;
    let operator: EnumToken = EnumToken.Mul;
    let empty: boolean = true;

    for (const token of tokens) {
        const type: EnumToken = arena.dataTypes[token];

        switch (type) {
            case EnumToken.WhitespaceTokenType:
            case EnumToken.CommentTokenType:
                continue;

            case EnumToken.Add:
            case EnumToken.Sub:
                if (product != null) {
                    sum = combineMathTypes(EnumToken.Add, sum, product);
                    product = null;
                }

                operator = EnumToken.Mul;
                continue;

            case EnumToken.Mul:
            case EnumToken.Div:
                operator = type;
                continue;
        }

        const operand: number = mathType(arena, token, keywords);

        empty = false;
        product = product == null ? operand : combineMathTypes(operator, product, operand);

        if (product === MathType.Invalid) {
            return MathType.Invalid;
        }
    }

    if (product != null) {
        sum = combineMathTypes(EnumToken.Add, sum, product);
    }

    return empty ? MathType.Any : sum;
}

/**
 * the type of the result of an operation, see {@link mathType}
 * @param operator {@link EnumToken.Add}, {@link EnumToken.Sub}, {@link EnumToken.Mul} or {@link EnumToken.Div}
 * @param left
 * @param right
 */
function combineMathTypes(operator: number, left: number, right: number): number {
    if (left === MathType.Invalid || right === MathType.Invalid) {
        return MathType.Invalid;
    }

    switch (operator) {
        case EnumToken.Add:
        case EnumToken.Sub:
            if (left === MathType.Any) {
                return right;
            }

            return right === MathType.Any || left === right ? left : MathType.Invalid;

        case EnumToken.Mul:
            if (left === EnumToken.NumberTokenType) {
                return right;
            }

            if (right === EnumToken.NumberTokenType) {
                return left;
            }

            // the product of two dimensions is not a valid channel: `calc(1deg * 1deg)`
            return left === MathType.Any || right === MathType.Any ? MathType.Any : MathType.Invalid;

        case EnumToken.Div:
            if (right === EnumToken.NumberTokenType) {
                return left;
            }

            // `calc(10deg / 1deg)` is a number
            if (left === right && left !== MathType.Any) {
                return EnumToken.NumberTokenType;
            }

            return left === MathType.Any || right === MathType.Any ? MathType.Any : MathType.Invalid;
    }

    return MathType.Any;
}

/**
 * the syntax of the arguments of `color()`, from its color space: `color(srgb 1 0 0)`, `color(--custom 1 2 3 4)`. null
 * when the color space is invalid, undefined when the color space is a substitution function (`var()`)
 * @param arena
 * @param colorSpace
 */
function colorSyntax(arena: AstArena, colorSpace: Token | undefined): ChannelSyntax | null | undefined {
    if (colorSpace == null) {
        return null;
    }

    if (isSubstitutionType(arena.dataTypes[colorSpace])) {
        return undefined;
    }

    switch (arena.dataTypes[colorSpace]) {
        case EnumToken.DashedIdenTokenType:
            // the channel keywords of a custom color space are not known
            return { channels: 1, hue: -1, keywords: [], variadic: true };

        case EnumToken.IdenTokenType: {
            const value: string = arena.resolveString(arena.lowerStringId(arena.stringValue[colorSpace]));

            if (!colorSpaces.has(value)) {
                return null;
            }

            return value.startsWith("xyz")
                ? { channels: 3, hue: -1, keywords: ["x", "y", "z"] }
                : value === "lab" || value === "oklab"
                  ? labSyntax
                  : rgbSyntax;
        }
    }

    return null;
}

/**
 * true if the token is the `/` that precedes the alpha
 * @param arena
 * @param token
 */
function isSlash(arena: AstArena, token: Token): boolean {
    return arena.dataTypes[token] === EnumToken.LiteralTokenType && arena.resolveString(arena.stringValue[token]) === "/";
}

/**
 * check the arguments of `rgb()`, `rgba()`, `hsl()`, `hsla()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()`,
 * `device-cmyk()` and `color()`, see {@link getColorStatus}:
 *
 * - the arguments are separated by commas only in `rgb()`, `rgba()`, `hsl()` and `hsla()`, when the color is not
 *   relative: `lab(54.291, 80.805, 69.891)` and `rgb(from red r, g, b)` are invalid
 * - a relative color is `<function>(from <color> <channels>)`: the origin is a color, the channels may be the channel
 *   keywords of the color space: `rgb(from red b g r)`. `device-cmyk()` has no relative color syntax
 * - the number of arguments is the number of channels, or the number of channels and the alpha, after a `/`
 *   (`rgb(255 0 0 / 50%)`), or separated by commas (`rgb(255, 0, 0, .5)`). `rgb(300 0 0 / 2 3)`, `rgb(255 0 0 0.5)`,
 *   `rgba(255, 0, 0, 1, 1)` and `rgb(from red r g b 1 2)` are invalid. when the arguments contain a function that may be
 *   substituted by any number of values (`var()`, `env()`, `if()`, `attr()`, `--fn()`), there are at least one and at
 *   most the channels and the alpha: `rgb(var(--a) 0 / .5)` and `rgb(var(--a) 0 0 0)` are valid, `rgb(var(--a) 0 0 0
 *   0)` and `rgb(var(--a) / 1 2)` are invalid
 * - the type of the arguments: a channel is a number, a percentage (an angle for a hue), `none`, a math function or a
 *   substitution function. `rgb(10px 0 0)` is invalid
 *
 * a color that does not pass the check is marked with the flag {@link EnumAstNodeStatus.ValidationFailed}: it is not
 * parsed again (see {@link parseColor}), it is not converted (see {@link convertColor}) and the declaration that
 * contains it is invalid
 *
 * @param arena
 * @param token the color function
 * @param name the name of the color function, lowercase
 * @param isColorValue true if a token is a valid color: the origin of a relative color
 * @param errors
 * @returns false if the arguments are invalid
 */
export function checkColorArguments(
    arena: AstArena,
    token: Token,
    name: string,
    isColorValue: (token: Token) => boolean,
    errors?: ErrorDescription[],
): boolean {
    if (!colorSyntaxes.has(name)) {
        return true;
    }

    const args: Token[] = [];
    let commas: number = 0;

    for (let child: Token = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
        const type: EnumToken = arena.dataTypes[child];

        if (type === EnumToken.WhitespaceTokenType || type === EnumToken.CommentTokenType) {
            continue;
        }

        if (type === EnumToken.CommaTokenType) {
            commas++;
        }

        args.push(child);
    }

    const relative: boolean =
        args.length > 0 &&
        arena.dataTypes[args[0]] === EnumToken.IdenTokenType &&
        arena.resolveString(arena.lowerStringId(arena.stringValue[args[0]])) === "from";

    recordColorSyntax(arena, token, args, commas);

    // the color is written with the modern syntax: the commas come from an inlined variable.
    // `rgba(var(--rgb) .5)` is `rgba(0, 0, 0 .5)` with `--rgb: 0, 0, 0`
    if (commas > 0 && (arena.flags[token] & EnumAstNodeStatus.ModernColorSyntax) !== 0) {
        return invalidColor(
            arena,
            token,
            `comma separated arguments are not allowed in ${name}() written with space separated arguments`,
            errors,
        );
    }

    if (commas > 0 && (relative || !commaColorFunctions.has(name))) {
        return invalidColor(
            arena,
            token,
            relative
                ? `comma separated arguments are not allowed in a relative color`
                : `comma separated arguments are not allowed in ${name}()`,
            errors,
        );
    }

    let start: number = 0;

    // rgb(from <color> r g b)
    if (relative) {
        if (name === "device-cmyk") {
            return invalidColor(arena, token, `relative color syntax is not allowed in ${name}()`, errors);
        }

        if (args.length < 2 || !isColorValue(args[1])) {
            return invalidColor(arena, token, `invalid origin color in ${name}()`, errors);
        }

        start = 2;
    }

    let syntax: ChannelSyntax | null | undefined = colorSyntaxes.get(name);

    // color(srgb 1 0 0): the syntax depends on the color space
    if (syntax === null) {
        syntax = colorSyntax(arena, args[start]);
        start++;

        if (syntax === null) {
            return invalidColor(arena, token, `invalid color space in ${name}()`, errors);
        }
    }

    const message: string | null =
        commas > 0
            ? checkCommaArguments(arena, args, syntax as ChannelSyntax)
            : checkSpaceArguments(arena, args, start, syntax, relative);

    return message == null || invalidColor(arena, token, `${message} in ${name}()`, errors);
}

/**
 * record the syntax of the arguments of a color, when it is parsed (see {@link EnumAstNodeStatus.LegacyColorSyntax}
 * and {@link EnumAstNodeStatus.ModernColorSyntax}): the arguments are separated by commas, or by spaces (several
 * arguments, or a `/`). the syntax is not known when the arguments are a single value: `rgb(var(--a))`. the syntax is
 * recorded once: the arguments are checked again with it after the variables are inlined
 * @param arena
 * @param token
 * @param args the arguments, without whitespace and comments
 * @param commas the number of commas
 */
function recordColorSyntax(arena: AstArena, token: Token, args: Token[], commas: number): void {
    if ((arena.flags[token] & (EnumAstNodeStatus.LegacyColorSyntax | EnumAstNodeStatus.ModernColorSyntax)) !== 0) {
        return;
    }

    if (commas > 0) {
        arena.flags[token] |= EnumAstNodeStatus.LegacyColorSyntax;
    } else if (args.length > 1) {
        arena.flags[token] |= EnumAstNodeStatus.ModernColorSyntax;
    }
}

/**
 * check the space separated arguments of a color: the channels, then an optional alpha after a `/`
 * @param arena
 * @param args the arguments, without whitespace and comments
 * @param start the index of the first channel
 * @param syntax the syntax of the arguments, undefined when the color space of `color()` is a substitution function
 * @param relative the color is relative: the channels may be channel keywords
 * @returns the error, null when the arguments are valid
 */
function checkSpaceArguments(
    arena: AstArena,
    args: Token[],
    start: number,
    syntax: ChannelSyntax | undefined,
    relative: boolean,
): string | null {
    const slash: number = args.findIndex((arg: Token, index: number) => index >= start && isSlash(arena, arg));
    const end: number = slash === -1 ? args.length : slash;
    // the channel keywords of a custom color space are not known
    const keywords: string[] | null =
        !relative ? null : syntax == null || syntax.variadic ? null : syntax.keywords;
    let wildCard: boolean = syntax === undefined;

    for (let i = start; i < args.length; i++) {
        if (i === slash) {
            continue;
        }

        // the channels before the `/`, the alpha after it
        if (
            !(relative && (syntax == null || syntax.variadic) && arena.dataTypes[args[i]] === EnumToken.IdenTokenType) &&
            !isChannel(arena, args[i], syntax != null && i - start === syntax.hue && i < end, keywords)
        ) {
            return channelError(arena, args[i], keywords);
        }

        // a substitution function after the `/` is the alpha, it is not replaced with channels: `rgb(/ var(--a))`
        if (i < end) {
            wildCard ||= isWildCard(arena, args[i]);
        }
    }

    // the alpha: exactly one value after the `/`
    if (slash !== -1 && args.length - slash - 1 !== 1) {
        return "invalid number of arguments";
    }

    // the color space of color() is a substitution function: the number of channels is not known
    if (syntax === undefined) {
        return null;
    }

    const channels: number = end - start;
    const count: number = args.length - start - (slash === -1 ? 0 : 1);

    if (wildCard) {
        // at least one and at most the channels and the alpha: the substitution function may be replaced with
        // several channels, the `/` and the alpha. the values after the `/` are the alpha
        if (
            channels < 1 ||
            (!syntax.variadic && (count > syntax.channels + 1 || (slash !== -1 && channels > syntax.channels)))
        ) {
            return "invalid number of arguments";
        }

        return null;
    }

    if (syntax.variadic ? channels < syntax.channels : channels !== syntax.channels) {
        return "invalid number of arguments";
    }

    return null;
}

/**
 * check the comma separated arguments of a color: the channels and an optional alpha
 * @param arena
 * @param args the arguments, without whitespace and comments
 * @param syntax
 * @returns the error, null when the arguments are valid
 */
function checkCommaArguments(arena: AstArena, args: Token[], syntax: ChannelSyntax): string | null {
    const values: Token[][] = [[]];

    for (const arg of args) {
        if (arena.dataTypes[arg] === EnumToken.CommaTokenType) {
            values.push([]);
        } else {
            values[values.length - 1].push(arg);
        }
    }

    let count: number = 0;
    let wildCard: boolean = false;

    for (let i = 0; i < values.length; i++) {
        // a leading, a trailing or a repeated comma
        if (values[i].length === 0) {
            return "invalid number of arguments";
        }

        for (const value of values[i]) {
            if (!isChannel(arena, value, i === syntax.hue, null)) {
                return channelError(arena, value, null);
            }

            wildCard ||= isWildCard(arena, value);
            count++;
        }
    }

    // a value is a single argument, unless a substitution function is used: rgba(var(--rgb), .5)
    if (
        count > syntax.channels + 1 ||
        (!wildCard && (count < syntax.channels || values.some((value: Token[]) => value.length > 1)))
    ) {
        return "invalid number of arguments";
    }

    return null;
}

/**
 * check an item of `color-mix()`: a color and an optional percentage. the percentage may precede the color, nothing
 * follows the percentage that follows the color: `color-mix(in srgb, red 10% 20%, blue)` is invalid
 * @param arena
 * @param token the color-mix() function
 * @param item the tokens of the item, without whitespace and comments
 * @param isColorValue true if a token is a color
 * @param errors
 * @returns false if the item is invalid
 */
export function checkColorMixItem(
    arena: AstArena,
    token: Token,
    item: Token[],
    isColorValue: (token: Token) => boolean,
    errors?: ErrorDescription[],
): boolean {
    const isPercentage = (t: Token): boolean =>
        arena.dataTypes[t] === EnumToken.PercentageTokenType || isMath(arena.dataTypes[t]) || isWildCard(arena, t);

    const valid: boolean =
        item.length > 0 &&
        (item.some((t: Token) => isWildCard(arena, t))
            ? item.length <= 2
            : item.length === 1
              ? isColorValue(item[0])
              : item.length === 2 &&
                ((isColorValue(item[0]) && isPercentage(item[1])) || (isPercentage(item[0]) && isColorValue(item[1]))));

    return valid || invalidColor(arena, token, "invalid argument in color-mix()", errors);
}

/**
 * mark a color as invalid, see {@link checkColorArguments}
 * @param arena
 * @param token
 * @param message
 * @param errors
 * @returns false
 */
export function invalidColor(arena: AstArena, token: Token, message: string, errors?: ErrorDescription[]): false {
    arena.flags[token] |= EnumAstNodeStatus.ValidationFailed;

    errors?.push({
        action: "drop",
        message,
        node: token,
    });

    return false;
}

/**
 * true if the color, or a color it contains (`color-mix(in srgb, red, rgb(1 2))`), is marked as invalid, see
 * {@link checkColorArguments}. such a color is not converted nor minified
 * @param arena
 * @param token
 */
export function isInvalidColor(arena: AstArena, token: Token): boolean {
    if ((arena.flags[token] & EnumAstNodeStatus.ValidationFailed) !== 0) {
        return true;
    }

    for (let child: Token = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
        if (arena.dataTypes[child] === EnumToken.ColorTokenType && isInvalidColor(arena, child)) {
            return true;
        }
    }

    return false;
}
