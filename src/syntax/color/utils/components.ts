import type { Token } from "../../../@types/index.d.ts";
import type { AstArena } from "../../../ast/arena.ts";
import { ColorType, EnumToken } from "../../../ast/types.ts";
import { COLORS_NAMES, isSubstitutionType } from "../../constants.ts";
import { expandHexValue } from "../hex.ts";
import { equalsIgnoreCase, lowercase } from "../../../parser/utils/text.ts";

export function getColorComponents(arena: AstArena, token: Token): Token[] | null {
    if (arena.colorType[token] === ColorType.HEX || arena.colorType[token] === ColorType.LIT) {
        const val: string = arena.resolveString(arena.stringValue[token]);

        if (equalsIgnoreCase("currentcolor", val)) {
            return null;
        }

        const value: string = expandHexValue(
            arena.colorType[token] === ColorType.LIT ? COLORS_NAMES[lowercase(val)] : val,
        );
        // @ts-ignore
        return value
            .slice(1)
            .match(/([a-fA-F0-9]{2})/g)
            .map((t: string, index: number) =>
                arena.createToken(EnumToken.Number, index < 3 ? parseInt(t, 16) : parseInt(t, 16) / 255),
            );
    }

    const result: Token[] = [];

    for (let child = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
        const typ: EnumToken = arena.dataTypes[child];

        if (
            typ === EnumToken.LiteralTokenType ||
            typ === EnumToken.CommentTokenType ||
            typ === EnumToken.CommaTokenType ||
            typ === EnumToken.WhitespaceTokenType
        ) {
            continue;
        }

        // the value of var(), env(), if(), attr() and of a custom function call is not known
        if (isSubstitutionType(typ)) {
            return null;
        }

        if (
            typ === EnumToken.ColorTokenType &&
            equalsIgnoreCase("currentcolor", arena.resolveString(arena.stringValue[child]))
        ) {
            return null;
        }

        result.push(child);
    }

    return result;
}
