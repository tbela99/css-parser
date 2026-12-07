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
