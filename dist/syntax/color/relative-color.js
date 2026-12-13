/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.5.0
	License: MIT
 */
import { convertColor, getNumber } from './color.js';
import { EnumToken, ColorType } from '../../ast/types.js';
import { evaluateFunc, evaluate } from '../../ast/math/expression.js';
import { predefinedRgbColorSpaces, colorsFunc, colorFuncColorSpace, colorRange, mathFuncs } from '../constants.js';
import { equalsIgnoreCase } from '../../parser/utils/text.js';
import { colorTypeOf, colorTypeKey } from './utils/color-type.js';
import { getColorComponents } from './utils/components.js';
import { ValueWalker } from '../../ast/walk.js';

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
function parseRelativeColorComponents(arena, relativeKeys, original, rExp, gExp, bExp, aExp) {
    let r;
    let g;
    let b;
    let alpha = null;
    let keys = {};
    let values = {};
    // colorFuncColorSpace x,y,z or r,g,b
    const names = relativeKeys.startsWith("xyz")
        ? "xyz"
        : ["rgb", ...predefinedRgbColorSpaces].some((t) => equalsIgnoreCase(t, relativeKeys))
            ? "rgb"
            : relativeKeys.slice(-3);
    const allComponents = aExp == null ? [rExp, gExp, bExp] : [rExp, gExp, bExp, aExp];
    // the channel keywords of a relative origin are the keywords of its own color space, they are checked when the
    // origin is converted: `oklch(from rgb(from red r g b) l c h)`
    const components = arena.resolveString(arena.unit[original]) === "rel" ? null : getColorComponents(arena, original);
    const validKeys = names.split("");
    let val = "";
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
                !validKeys.includes(val)) {
                return null;
            }
            continue;
        }
        if (arena.dataTypes[component] === EnumToken.MathFunctionTokenType &&
            equalsIgnoreCase("calc", arena.resolveString(arena.stringValue[component]))) {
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
                        !validKeys.includes(val)) {
                        return null;
                    }
                }
            }
        }
    }
    const converted = convertColor(arena, original, colorTypeOf(relativeKeys) ?? ColorType.NONE);
    if (converted == null) {
        return null;
    }
    const children = arena
        .tokens(converted)
        .filter((t) => arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
        arena.dataTypes[t] !== EnumToken.LiteralTokenType &&
        arena.dataTypes[t] !== EnumToken.CommentTokenType);
    [r, g, b, alpha] = arena.colorType[converted] === ColorType.COLOR ? children.slice(1) : children;
    values = {
        [names[0]]: getValue(arena, r, converted, names[0]),
        [names[1]]: getValue(arena, g, converted, names[1]), // string,
        [names[2]]: getValue(arena, b, converted, names[2]),
        // @ts-ignore
        alpha: alpha == null
            ? numberToken(arena, 1, b)
            : arena.dataTypes[alpha] === EnumToken.IdenTokenType &&
                arena.resolveString(arena.stringValue[alpha]) === "none"
                ? numberToken(arena, 0, alpha)
                : arena.dataTypes[alpha] === EnumToken.PercentageTokenType
                    ? numberToken(arena, getNumber(arena, alpha), alpha)
                    : alpha,
    };
    keys = {
        [names[0]]: getValue(arena, rExp, converted, names[0]),
        [names[1]]: getValue(arena, gExp, converted, names[1]),
        [names[2]]: getValue(arena, bExp, converted, names[2]),
        // @ts-ignore
        alpha: getValue(arena, aExp == null
            ? numberToken(arena, 1, bExp)
            : arena.dataTypes[aExp] === EnumToken.IdenTokenType &&
                arena.resolveString(arena.stringValue[aExp]) === "none"
                ? numberToken(arena, 0, aExp)
                : aExp),
    };
    const result = computeComponentValue(arena, keys, values);
    if (result != null) {
        if ("hsl" === relativeKeys) {
            toPercentage(arena, result.s);
            toPercentage(arena, result.l);
        }
        else if ("hwb" === relativeKeys) {
            toPercentage(arena, result.w);
            toPercentage(arena, result.b);
        }
    }
    // @ts-ignore
    if (result != null &&
        arena.dataTypes[result.alpha] === EnumToken.NumberTokenType &&
        arena.numericValue[result.alpha] === 1) {
        // @ts-ignore
        const { alpha, ...components } = result;
        return components;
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
function getValue(arena, t, converted, component) {
    if (arena.dataTypes[t] === EnumToken.PercentageTokenType) {
        let value = getNumber(arena, t);
        if (converted != null) {
            let colorSpace = colorTypeKey(arena.colorType[converted]);
            if (colorSpace in colorRange) {
                // @ts-ignore
                value *= colorRange[colorSpace][component].at(-1);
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
function computeComponentValue(arena, expr, values) {
    for (const object of [values, expr]) {
        if ("h" in object) {
            // inlined: arena.walkValues([object.h as Token])
            for (const k of new ValueWalker(arena, [object.h])) {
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
    let k;
    for (const [key, exp] of Object.entries(expr)) {
        k = arena.resolveString(arena.stringValue[exp]);
        if (arena.dataTypes[exp] === EnumToken.NumberTokenType ||
            arena.dataTypes[exp] === EnumToken.PercentageTokenType ||
            arena.dataTypes[exp] === EnumToken.AngleTokenType ||
            arena.dataTypes[exp] === EnumToken.LengthTokenType) ;
        else if (arena.dataTypes[exp] === EnumToken.IdenTokenType && values[k] != null) {
            expr[key] = values[k];
        }
        else if (arena.dataTypes[exp] === EnumToken.MathFunctionTokenType ||
            (arena.dataTypes[exp] === EnumToken.FunctionTokenType && mathFuncs.includes(k))) {
            // inlined: arena.walkValues(arena.tokens(exp))
            for (const value of new ValueWalker(arena, arena.tokens(exp))) {
                if (arena.dataTypes[value] === EnumToken.IdenTokenType) {
                    const name = arena.resolveString(arena.stringValue[value]);
                    const replacement = values[name];
                    // replace the identifier by its value
                    if (replacement != null) {
                        arena.copyToken(value, replacement);
                    }
                    else {
                        // @ts-ignore
                        const constant = Math[name.toUpperCase()];
                        arena.resetToken(value, EnumToken.NumberTokenType, constant);
                    }
                }
            }
            const result = (arena.dataTypes[exp] === EnumToken.MathFunctionTokenType ||
                (arena.dataTypes[exp] === EnumToken.FunctionTokenType && mathFuncs.includes(k))) &&
                // @ts-ignore
                k !== "calc"
                ? evaluateFunc(arena, exp)
                : evaluate(arena, arena.tokens(exp));
            if (result.length === 1 && arena.dataTypes[result[0]] !== EnumToken.BinaryExpressionTokenType) {
                expr[key] = result[0];
            }
        }
    }
    return expr;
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
function numberToken(arena, val, location) {
    const token = arena.createToken(EnumToken.NumberTokenType, val);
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
function toPercentage(arena, token) {
    arena.numericValue[token] = getNumber(arena, token) * 100;
    arena.dataTypes[token] = EnumToken.PercentageTokenType;
}

export { parseRelativeColorComponents };
