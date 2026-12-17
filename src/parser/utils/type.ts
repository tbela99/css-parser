import { EnumToken } from "../../ast/types.ts";
import type { PropertyMapType, Token } from "../../@types/index.d.ts";
import { isColor } from "../../syntax/syntax.ts";
import type { AstArena } from "../../ast/arena.ts";

// const mathTokenTypes: EnumToken[] = [
//     EnumToken.Add,
//     EnumToken.Mul,
//     EnumToken.Div,
//     EnumToken.Sub,
//     EnumToken.LiteralTokenType,
//     EnumToken.CommaTokenType,
//     EnumToken.WhitespaceTokenType,
//     EnumToken.DimensionTokenType,
//     EnumToken.NumberTokenType,
//     EnumToken.LengthTokenType,
//     EnumToken.AngleTokenType,
//     EnumToken.PercentageTokenType,
//     EnumToken.ResolutionTokenType,
//     EnumToken.TimeTokenType,
//     EnumToken.BinaryExpressionTokenType,
// ];

/**
 * check if a token matches a shorthand property type
 * @param arena
 * @param val
 * @param properties
 */
export function matchType(arena: AstArena, val: Token, properties: PropertyMapType): boolean {
    const typ: EnumToken = arena.dataTypes[val];

    // not reachable: the parser converts `light-dark()` of images to an image (EnumToken.ImageFunctionTokenType), see
    // `isLightDarkImage()`
    // if (
    //     typ === EnumToken.ColorTokenType &&
    //     arena.colorType[val] === ColorType.LIGHT_DARK &&
    //     !isValidColor(arena, val)
    // ) {
    //     typ = EnumToken.ImageFunctionTokenType;
    // }

    // `none`, a constant that matches `<image>`, is the keyword `none` of the property: `background-image: none`
    if (
        ((typ === EnumToken.IdenTokenType || typ === EnumToken.ImageTokenType) &&
            // a property may have no keyword (`text-emphasis-color`)
            properties.keywords?.includes(arena.resolveString(arena.stringValue[val]))) ||
        properties.types?.some(
            // @ts-expect-error
            (t: keyof EnumToken) =>
                // @ts-expect-error
                (typ === EnumToken.IdenTokenType && EnumToken[t] === EnumToken.ColorTokenType && isColor(arena, val)) ||
                // @ts-expect-error
                EnumToken[t] === typ,
        )
    ) {
        return true;
    }

    if (typ === EnumToken.NumberTokenType && arena.numericValue[val] === 0) {
        // @ts-ignore
        return (properties.types ?? []).some((type: keyof EnumToken) => {
            // @ts-ignore
            const typ = EnumToken[type] as EnumToken;
            return typ === EnumToken.LengthTokenType || typ === EnumToken.AngleTokenType;
        });
    }

    // not reachable: the type of a math function is checked by the caller, see `Grammar.type()`
    // if (isFunctionType(typ) && typ === EnumToken.MathFunctionTokenType) {
    //     for (let t = arena.firstToken[val]; t !== 0; t = arena.nextSibling[t]) {
    //         if (!mathTokenTypes.includes(arena.dataTypes[t]) && !matchType(arena, t, properties)) {
    //             return false;
    //         }
    //     }
    //
    //     return true;
    // }

    return false;
}
