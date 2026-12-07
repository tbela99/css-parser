import type { Token } from "../../../@types/index.d.ts";
import type { AstArena } from "../../../ast/arena.ts";
import { ColorType } from "../../../ast/types.ts";

/**
 * Return the color type of the color components
 * @param arena
 * @param color
 */
export function getColorType(arena: AstArena, color: Token): ColorType | null {
    if (arena.colorType[color] === ColorType.COLOR_MIX || arena.resolveString(arena.unit[color]) === "rel") {
        const token: Token | null = arena.getTokenAt(color, 2);

        if (token == null) {
            return null;
        }

        return arena.colorType[color] === ColorType.COLOR_MIX
            ? (ColorType[
                  arena.resolveString(arena.stringValue[token])
                      ?.toUpperCase?.()
                      ?.replace?.("-", "_") as keyof typeof ColorType
              ] as ColorType)
            : getColorType(arena, token);
    }

    return arena.colorType[color];
}

/**
 * lowercase names of the color types, by color type, see {@link colorTypeKey}
 */
const colorTypeKeys: string[] = [];

/**
 * css names of the color types, by color type, see {@link colorTypeName}
 */
const colorTypeNames: string[] = [];

/**
 * the lowercase name of a color type, like `ColorType[type].toLowerCase()`: `prophoto_rgb`. the name is created once
 * @param type
 */
export function colorTypeKey(type: ColorType): string {
    return (colorTypeKeys[type] ??= ColorType[type].toLowerCase());
}

/**
 * the css name of a color type, like `ColorType[type].toLowerCase().replaceAll("_", "-")`: `prophoto-rgb`. the name
 * is created once
 * @param type
 */
export function colorTypeName(type: ColorType): string {
    return (colorTypeNames[type] ??= colorTypeKey(type).replaceAll("_", "-"));
}
