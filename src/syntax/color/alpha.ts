import type { Token } from "../../@types/index.d.ts";
import type { AstArena } from "../../ast/arena.ts";
import { ColorType, EnumToken } from "../../ast/types.ts";
import { convertColor } from "./color.ts";
import { getColorComponents } from "./utils/components.ts";
import { makeColor } from "./utils/make-color.ts";
import { getColorType } from "./utils/color-type.ts";
import { equalsIgnoreCase } from "../../parser/utils/text.ts";
import { evaluate } from "../../ast/math/expression.ts";
import { ValueWalker } from "../../ast/walk.ts";

/**
 * Compute alpha color
 * @param arena
 * @param color
 * @param alpha
 * @returns
 */
export function alpha(arena: AstArena, color: Token, alpha: Token): Token | null {
    if (alpha == null) {
        return color;
    }

    // https://www.w3.org/TR/css-color-5/#:~:text=There%20is%20no%20relative%20device%2Dcmyk%28%29%20syntax
    if (arena.colorType[color] === ColorType.DEVICE_CMYK) {
        return null;
    }

    let components = getColorComponents(arena, color);

    if (arena.dataTypes[alpha] === EnumToken.MathFunctionTokenType) {
        // inlined: arena.walkValues(arena.tokens(alpha))
        for (const value of new ValueWalker(arena, arena.tokens(alpha))) {
            if (arena.dataTypes[value] === EnumToken.IdenTokenType) {
                if (equalsIgnoreCase(arena.resolveString(arena.stringValue[value]), "alpha")) {
                    // replace the identifier with the alpha value
                    if (components?.[3]) {
                        arena.copyToken(value, components[3]);
                    } else {
                        arena.resetToken(value, EnumToken.NumberTokenType, 1);
                    }
                    // continue;
                }
                // else if (equalsIgnoreCase(arena.resolveString(arena.stringValue[value]), "none")) {
                //     Object.assign(value, {
                //         typ: EnumToken.NumberTokenType,
                //         val: 0,
                //     });
                // }
            }
        }

        const result = evaluate(arena, [alpha]);

        if (result.length === 1) {
            alpha = result[0];
        }
        // else {
        //     // @ts-expect-error
        //     alpha = originalAlpha;
        // }
    }

    // console.error({ alpha });

    if (
        arena.dataTypes[alpha] !== EnumToken.IdenTokenType &&
        arena.dataTypes[alpha] !== EnumToken.NumberTokenType &&
        arena.dataTypes[alpha] !== EnumToken.PercentageTokenType
    ) {
        return null;
    }

    if (arena.dataTypes[alpha] === EnumToken.IdenTokenType) {
        if (
            equalsIgnoreCase(arena.resolveString(arena.stringValue[alpha]), "NaN") ||
            equalsIgnoreCase(arena.resolveString(arena.stringValue[alpha]), "Infinity") ||
            equalsIgnoreCase(arena.resolveString(arena.stringValue[alpha]), "-Infinity")
        ) {
            return null;
        }
    }

    // a calculation that is NaN is 0, the infinities are clamped to the range of the alpha channel (0 to 1)
    if (
        (arena.dataTypes[alpha] === EnumToken.NumberTokenType ||
            arena.dataTypes[alpha] === EnumToken.PercentageTokenType) &&
        !arena.hasFraction(alpha) &&
        !Number.isFinite(arena.numericValue[alpha])
    ) {
        const value: number = arena.numericValue[alpha];
        const clamped: number = Number.isNaN(value) || value < 0 ? 0 : 1;

        arena.resetToken(
            alpha,
            arena.dataTypes[alpha],
            arena.dataTypes[alpha] === EnumToken.PercentageTokenType ? clamped * 100 : clamped,
        );
    }

    if (arena.colorType[color] === ColorType.COLOR_MIX || arena.resolveString(arena.unit[color]) === "rel") {
        const converted: Token | null = convertColor(arena, color, getColorType(arena, color) as ColorType);

        if (converted == null) {
            return null;
        }

        color = converted;
        components = getColorComponents(arena, color);
    }

    if (components == null) {
        return null;
    }

    if (arena.dataTypes[alpha] === EnumToken.IdenTokenType) {
        // if (equalsIgnoreCase(arena.resolveString(arena.stringValue[alpha]), "alpha")) {
        //     alpha = components[3] ?? {
        //         typ: EnumToken.NumberTokenType,
        //         val: 1,
        //     };
        // } else
        if (equalsIgnoreCase(arena.resolveString(arena.stringValue[alpha]), "none")) {
            arena.resetToken(alpha, EnumToken.NumberTokenType, 0);
        }
    }

    return makeColor(arena, arena.colorType[color], components, alpha);
}
