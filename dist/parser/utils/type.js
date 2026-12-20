/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { EnumToken } from '../../ast/types.js';
import { isColor } from '../../syntax/syntax.js';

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
function matchType(arena, val, properties) {
    const typ = arena.dataTypes[val];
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
    if (((typ === EnumToken.IdenTokenType || typ === EnumToken.ImageTokenType) &&
        // a property may have no keyword (`text-emphasis-color`)
        properties.keywords?.includes(arena.resolveString(arena.stringValue[val]))) ||
        properties.types?.some(
        // @ts-expect-error
        (t) => 
        // @ts-expect-error
        (typ === EnumToken.IdenTokenType && EnumToken[t] === EnumToken.ColorTokenType && isColor(arena, val)) ||
            // @ts-expect-error
            EnumToken[t] === typ)) {
        return true;
    }
    if (typ === EnumToken.NumberTokenType && arena.numericValue[val] === 0) {
        // @ts-ignore
        return (properties.types ?? []).some((type) => {
            // @ts-ignore
            const typ = EnumToken[type];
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

export { matchType };
