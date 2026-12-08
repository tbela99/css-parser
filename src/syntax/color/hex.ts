import type { Token } from "../../@types/index.d.ts";
import { lowercase } from "../../parser/utils/text.ts";
import type { AstArena } from "../../ast/arena.ts";
import { ColorType } from "../../ast/types.ts";

import { COLORS_NAMES, NAMES_COLORS } from "../constants.ts";

export function reduceHexValue(value: string): string {
    if (value[0] !== "#") {
        value = COLORS_NAMES[lowercase(value)] ?? value;
    }

    const named_color: string = NAMES_COLORS[expandHexValue(value)];

    if (value.length === 7) {
        if (value[1] === value[2] && value[3] === value[4] && value[5] === value[6]) {
            value = `#${value[1]}${value[3]}${value[5]}`;
        }
    } else if (value.length === 9) {
        if (value[1] === value[2] && value[3] === value[4] && value[5] === value[6] && value[7] === value[8]) {
            value = `#${value[1]}${value[3]}${value[5]}${value[7] === "f" ? "" : value[7]}`;
        }

        if (value.endsWith("ff")) {
            value = value.slice(0, -2);
        }
    }

    return named_color != null && named_color.length <= value.length ? named_color : value;
}

export function expandHexValue(value: string): string {
    if (value.length === 4) {
        return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`;
    }

    if (value.length === 5) {
        return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}${value[4]}${value[4]}`;
    }

    return value;
}

export function hexToken(arena: AstArena, value: string): Token {
    value = reduceHexValue(value);

    return arena.createColor(value, value[0] === "#" ? ColorType.HEX : ColorType.LIT);
}
