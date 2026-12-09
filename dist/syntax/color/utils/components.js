/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.5.0
	License: MIT
 */
import { ColorType, EnumToken } from '../../../ast/types.js';
import { COLORS_NAMES, isSubstitutionType } from '../../constants.js';
import { expandHexValue } from '../hex.js';
import { equalsIgnoreCase, lowercase } from '../../../parser/utils/text.js';

/**
 * the arguments of a color as tokens, without the whitespace, the comments, the commas and the `/` of the alpha. the
 * tokens are not converted: their numeric value is read with `getNumber()`, `getAngle()`, or `colorValues()` for the
 * channels of the color in its color space.
 *
 * - a hex or named color: new number tokens, the red, green and blue channels (0 - 255) and the alpha (0 - 1)
 * - a color function: its arguments, in their order. the color space of `color()` is the first token:
 *   `color(rec2100-pq .58 0 0)` is `rec2100-pq`, `.58`, `0`, `0`. `ictcp(44.6% -.129 .399)` is `44.6%`, `-.129`, `.399`
 *
 * @param arena the arena of the color
 * @param token the color
 * @returns the tokens, null for `currentcolor` and when an argument is substituted (`var()`, `env()`, `attr()`, `if()`,
 * a custom function)
 */
function getColorComponents(arena, token) {
    if (arena.colorType[token] === ColorType.HEX || arena.colorType[token] === ColorType.LIT) {
        const val = arena.resolveString(arena.stringValue[token]);
        if (equalsIgnoreCase("currentcolor", val)) {
            return null;
        }
        const value = expandHexValue(arena.colorType[token] === ColorType.LIT ? COLORS_NAMES[lowercase(val)] : val);
        // @ts-ignore
        return value
            .slice(1)
            .match(/([a-fA-F0-9]{2})/g)
            .map((t, index) => arena.createToken(EnumToken.Number, index < 3 ? parseInt(t, 16) : parseInt(t, 16) / 255));
    }
    const result = [];
    for (let child = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
        const typ = arena.dataTypes[child];
        if (typ === EnumToken.LiteralTokenType ||
            typ === EnumToken.CommentTokenType ||
            typ === EnumToken.CommaTokenType ||
            typ === EnumToken.WhitespaceTokenType) {
            continue;
        }
        // the value of var(), env(), if(), attr() and of a custom function call is not known
        if (isSubstitutionType(typ)) {
            return null;
        }
        if (typ === EnumToken.ColorTokenType &&
            equalsIgnoreCase("currentcolor", arena.resolveString(arena.stringValue[child]))) {
            return null;
        }
        result.push(child);
    }
    return result;
}

export { getColorComponents };
