import type { Token } from "../../@types/index.d.ts";
import type { AstArena } from "../../ast/arena.ts";
import { convertColor, getNumber } from "./color.ts";
import { ColorType, EnumToken } from "../../ast/types.ts";
import { evaluate, evaluateFunc } from "../../ast/math/expression.ts";
import { colorFuncColorSpace, colorRange, colorsFunc, mathFuncs, predefinedRgbColorSpaces } from "../constants.ts";
import { equalsIgnoreCase } from "../../parser/utils/text.ts";
import { colorTypeKey, colorTypeOf } from "./utils/color-type.ts";
import { getColorComponents } from "./utils/components.ts";
import { ValueWalker } from "../../ast/walk.ts";
import { renderValue } from "../../node.ts";

type RGBKeyType = "r" | "g" | "b" | "alpha";
type HSLKeyType = "h" | "s" | "l" | "alpha";
type HWBKeyType = "h" | "w" | "b" | "alpha";
type LABKeyType = "l" | "a" | "b" | "alpha";
type OKLABKeyType = "l" | "a" | "b" | "alpha";
type XYZKeyType = "x" | "y" | "z" | "alpha";
type LCHKeyType = "l" | "c" | "h" | "alpha";
type OKLCHKeyType = "l" | "c" | "h" | "alpha";

export type RelativeColorTypes =
    | RGBKeyType
    | HSLKeyType
    | HWBKeyType
    | LABKeyType
    | OKLABKeyType
    | LCHKeyType
    | OKLCHKeyType
    | XYZKeyType;

/**
 * Parse relative color components
 * @param arena
 * @param relativeKeys
 * @param original
 * @param rExp
 * @param gExp
 * @param bExp
 * @param aExp
 * @returns
 */
export function parseRelativeColorComponents(
    arena: AstArena,
    relativeKeys: string,
    original: Token,
    rExp: Token,
    gExp: Token,
    bExp: Token,
    aExp: Token | null,
): Record<RelativeColorTypes, Token> | null {
    let r: Token;
    let g: Token;
    let b: Token;
    let alpha: Token | null = null;

    let keys: Record<RelativeColorTypes, Token> = <Record<RelativeColorTypes, Token>>{};
    let values: Record<RelativeColorTypes, number | Token | null> = <
        Record<RelativeColorTypes, number | Token | null>
    >{};

    // colorFuncColorSpace x,y,z or r,g,b
    const names: string = relativeKeys.startsWith("xyz")
        ? "xyz"
        : ["rgb", ...predefinedRgbColorSpaces].some((t) => equalsIgnoreCase(t, relativeKeys))
          ? "rgb"
          : relativeKeys.slice(-3);

    const allComponents: Token[] = aExp == null ? [rExp, gExp, bExp] : [rExp, gExp, bExp, aExp];
    // the channel keywords of a relative origin are the keywords of its own color space, they are checked when the
    // origin is converted: `oklch(from rgb(from red r g b) l c h)`
    const components: Token[] | null =
        arena.resolveString(arena.unit[original]) === "rel" ? null : getColorComponents(arena, original);

    const validKeys = names.split("");
    let val: string = "";

    if (components != null) {
        for (const component of components) {
            allComponents.push(component);
        }
    }

    // ensure all components are valid for the color space
    for (const component of allComponents) {
        if (component == null) {
            continue;
        }
        if (arena.dataTypes[component] === EnumToken.IdenTokenType) {
            val = arena.resolveString(arena.stringValue[component]);

            if (
                // @ts-expect-error
                typeof Math[val.toUpperCase()] !== "number" &&
                !equalsIgnoreCase(val, "in") &&
                !equalsIgnoreCase(val, "hue") &&
                !equalsIgnoreCase(val, "from") &&
                !equalsIgnoreCase(val, "alpha") &&
                !equalsIgnoreCase(val, "none") &&
                !equalsIgnoreCase(val, "shorter") &&
                !equalsIgnoreCase(val, "longer") &&
                !equalsIgnoreCase(val, "increasing") &&
                !equalsIgnoreCase(val, "decreasing") &&
                !colorsFunc.some((t) => equalsIgnoreCase(t, val)) &&
                !colorFuncColorSpace.includes(val) &&
                !validKeys.includes(val)
            ) {
                return null;
            }

            continue;
        }

        if (
            arena.dataTypes[component] === EnumToken.MathFunctionTokenType &&
            equalsIgnoreCase("calc", arena.resolveString(arena.stringValue[component]))
        ) {
            // inlined: arena.walkValues(arena.tokens(component))
            for (const value of new ValueWalker(arena, arena.tokens(component))) {
                if (arena.dataTypes[value] === EnumToken.IdenTokenType) {
                    val = arena.resolveString(arena.lowerStringId(arena.stringValue[value]));

                    if (
                        // @ts-expect-error
                        typeof Math[val.toUpperCase()] !== "number" &&
                        val !== "in" &&
                        val !== "hue" &&
                        val !== "from" &&
                        val !== "alpha" &&
                        val !== "none" &&
                        val !== "shorter" &&
                        val !== "longer" &&
                        val !== "increasing" &&
                        val !== "decreasing" &&
                        !colorsFunc.includes(val) &&
                        !colorFuncColorSpace.includes(val) &&
                        !validKeys.includes(val)
                    ) {
                        return null;
                    }
                }
            }
        }
    }

    const converted: Token | null = convertColor(arena, original, colorTypeOf(relativeKeys) ?? ColorType.NONE);

    if (converted == null) {
        return null;
    }

    const children: Token[] = arena
        .tokens(converted)
        .filter(
            (t) =>
                arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
                arena.dataTypes[t] !== EnumToken.LiteralTokenType &&
                arena.dataTypes[t] !== EnumToken.CommentTokenType,
        );
    [r, g, b, alpha] = arena.colorType[converted] === ColorType.COLOR ? children.slice(1) : children;

    values = <Record<RelativeColorTypes, number | Token | null>>{
        [names[0]]: getValue(arena, r, converted, names[0]),
        [names[1]]: getValue(arena, g, converted, names[1]), // string,
        [names[2]]: getValue(arena, b, converted, names[2]),
        // @ts-ignore
        alpha:
            alpha == null
                ? numberToken(arena, 1, b)
                : arena.dataTypes[alpha] === EnumToken.IdenTokenType &&
                    arena.resolveString(arena.stringValue[alpha]) === "none"
                  ? numberToken(arena, 0, alpha)
                  : arena.dataTypes[alpha] === EnumToken.PercentageTokenType
                    ? numberToken(arena, getNumber(arena, alpha), alpha)
                    : alpha,
    };

    keys = <Record<RelativeColorTypes, Token>>{
        [names[0]]: getValue(arena, rExp, converted, names[0]),
        [names[1]]: getValue(arena, gExp, converted, names[1]),
        [names[2]]: getValue(arena, bExp, converted, names[2]),
        // @ts-ignore
        alpha: getValue(
            arena,
            aExp == null
                ? numberToken(arena, 1, bExp)
                : arena.dataTypes[aExp] === EnumToken.IdenTokenType &&
                    arena.resolveString(arena.stringValue[aExp]) === "none"
                  ? numberToken(arena, 0, aExp)
                  : aExp,
        ),
    };

    const result = computeComponentValue(arena, keys, values);

    if (result != null) {
        if ("hsl" === relativeKeys) {
            toPercentage(arena, result.s);
            toPercentage(arena, result.l);
        } else if ("hwb" === relativeKeys) {
            toPercentage(arena, result.w);
            toPercentage(arena, result.b);
        }
    }

    // @ts-ignore
    if (
        result != null &&
        arena.dataTypes[result.alpha] === EnumToken.NumberTokenType &&
        arena.numericValue[result.alpha] === 1
    ) {
        // @ts-ignore
        const { alpha, ...components } = result;
        return components as Record<RelativeColorTypes, Token>;
    }

    return result;
}

/**
 * Get token numeric value
 * @param arena
 * @param t
 * @param converted
 * @param component
 * @returns
 */
function getValue(arena: AstArena, t: Token, converted?: Token, component?: string): Token {
    if (arena.dataTypes[t] === EnumToken.PercentageTokenType) {
        let value: number = getNumber(arena, t);

        if (converted != null) {
            let colorSpace: string = colorTypeKey(arena.colorType[converted]);

            if (colorSpace in colorRange) {
                // @ts-ignore
                value *= colorRange[colorSpace as keyof typeof colorRange][component].at(-1);
            }
        }

        return numberToken(arena, value, t);
    }

    return t;
}

/**
 * Compute component value
 * @param arena
 * @param expr
 * @param values
 * @returns
 */
function computeComponentValue(
    arena: AstArena,
    expr: Record<RelativeColorTypes, Token>,
    values: Record<RelativeColorTypes, number | Token | null>,
): Record<RelativeColorTypes, Token> | null {
    for (const object of [values, expr]) {
        if ("h" in object) {
            // inlined: arena.walkValues([object.h as Token])
            for (const k of new ValueWalker(arena, [object.h as Token])) {
                // if it is a math function, ensure all arguments are compatible
                if (arena.dataTypes[k] === EnumToken.MathFunctionTokenType) {
                    for (const t of arena.tokens(k)) {
                        switch (arena.dataTypes[t]) {
                            // only numbers are allowed
                            case EnumToken.PercentageTokenType:
                            case EnumToken.AngleTokenType:
                                return null;
                        }
                    }
                }

                // normalizeHueValue(arena, k);
            }
        }
    }

    let k: RelativeColorTypes;

    for (const [key, exp] of Object.entries(expr)) {
        k = arena.resolveString(arena.stringValue[exp]) as RelativeColorTypes;

        if (
            arena.dataTypes[exp] === EnumToken.NumberTokenType ||
            arena.dataTypes[exp] === EnumToken.PercentageTokenType ||
            arena.dataTypes[exp] === EnumToken.AngleTokenType ||
            arena.dataTypes[exp] === EnumToken.LengthTokenType
        ) {
        } else if (arena.dataTypes[exp] === EnumToken.IdenTokenType && values[k] != null) {
            expr[<RelativeColorTypes>key] = values[k] as Token;
        } else if (
            arena.dataTypes[exp] === EnumToken.MathFunctionTokenType ||
            (arena.dataTypes[exp] === EnumToken.FunctionTokenType && mathFuncs.includes(k))
        ) {
            // inlined: arena.walkValues(arena.tokens(exp))
            for (const value of new ValueWalker(arena, arena.tokens(exp))) {
                if (arena.dataTypes[value] === EnumToken.IdenTokenType) {
                    const name: string = arena.resolveString(arena.stringValue[value]);
                    const replacement: number | Token | null | undefined = values[name as RelativeColorTypes];

                    // replace the identifier by its value
                    if (replacement != null) {
                        arena.copyToken(value, replacement as Token);
                    } else {
                        // @ts-ignore
                        const constant: number = Math[name.toUpperCase()] as number;

                        arena.resetToken(value, EnumToken.NumberTokenType, constant);
                    }
                }
            }

            const result: Token[] =
                (arena.dataTypes[exp] === EnumToken.MathFunctionTokenType ||
                    (arena.dataTypes[exp] === EnumToken.FunctionTokenType && mathFuncs.includes(k))) &&
                // @ts-ignore
                k !== "calc"
                    ? (evaluateFunc(arena, exp) as Token[])
                    : evaluate(arena, arena.tokens(exp));

            if (result.length === 1 && arena.dataTypes[result[0]] !== EnumToken.BinaryExpressionTokenType) {
                expr[<RelativeColorTypes>key] = result[0];
            }
        }
    }

    return <Record<RelativeColorTypes, Token>>expr;
}

// function normalizeHueValue(arena: AstArena, token: Token): void {
//     if (arena.dataTypes[token] !== EnumToken.AngleTokenType) {
//         return;
//     }

//     const unit: string = arena.resolveString(arena.lowerStringId(arena.unit[token]));
//     let value: number = getNumber(arena, token);

//     switch (unit) {
//         case "deg":
//             break;
//         case "rad":
//             value *= 180 / Math.PI;
//             break;
//         case "grad":
//             value *= 0.9;
//             break;
//         case "turn":
//             value *= 360;
//             break;
//         default:
//             return;
//     }

//     arena.setFraction(token, null);
//     arena.numericValue[token] = value;
//     arena.unit[token] = 0;
//     arena.dataTypes[token] = EnumToken.NumberTokenType;
// }

/**
 * allocate a number token with the location of another token
 * @param arena
 * @param val
 * @param location
 */
function numberToken(arena: AstArena, val: number, location: Token | null | undefined): Token {
    const token: Token = arena.createToken(EnumToken.NumberTokenType, val);

    if (location != null) {
        arena.copyLocation(token, location);
    }

    return token;
}

/**
 * convert a number token to a percentage (in place)
 * @param arena
 * @param token
 */
function toPercentage(arena: AstArena, token: Token): void {
    arena.numericValue[token] = getNumber(arena, token) * 100;
    arena.dataTypes[token] = EnumToken.PercentageTokenType;
}
