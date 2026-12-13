// the syntax lowering: the modern css syntax is converted into a syntax that the older browsers support, see
// Features. every feature is opt-in
import type { AstArena } from "../ast/arena.ts";
import { ColorType, EnumAstNodeStatus, EnumToken, SyntaxLoweredEnum } from "../ast/types.ts";
import { hdrConversionColorType } from "../syntax/constants.ts";
import { type ColorValues, colorValues, convertColor, valuesToken } from "../syntax/color/color.ts";
import { convertValues } from "../syntax/color/hub.ts";
import { isHdrColor } from "../syntax/color/utils/color-type.ts";

/**
 * insert a converted copy before each declaration that contains an hdr color ({@link EnumAstNodeStatus.HdrColor}),
 * see {@link Features.HDR_COLORS}. the hdr colors of the copy are converted to `to`, the copy is flagged
 * {@link EnumAstNodeStatus.Preserve}: it is not removed as a duplicate declaration. its converted
 * colors are flagged {@link EnumAstNodeStatus.ColorFallback}: they are not converted when they are rendered. the copy is not flagged {@link EnumAstNodeStatus.HdrColor}
 * @param arena
 * @param root
 * @param to the color space of the converted colors, `xyz-d65` by default
 */
export function lowerHdrColors(arena: AstArena, root: number, to: ColorType = hdrConversionColorType): void {
    const stack: number[] = [root];

    while (stack.length > 0) {
        const node: number = stack.pop()!;

        if (arena.dataTypes[node] === EnumToken.DeclarationNodeType) {
            if (arena.flags[node] & EnumAstNodeStatus.HdrColor) {
                lowerDeclaration(arena, node, to);
            }

            continue;
        }

        for (let child: number = arena.firstChild[node]; child !== 0; child = arena.nextSibling[child]) {
            stack.push(child);
        }
    }
}

/**
 * insert the converted copy of a declaration before it, see {@link lowerHdrColors}. it is flagged
 * {@link SyntaxLoweredEnum.HdrColorLowered}: it is not copied again when the ast is lowered again. it is not copied
 * when one of its hdr colors cannot be converted
 * @param arena
 * @param declaration
 * @param to
 */
function lowerDeclaration(arena: AstArena, declaration: number, to: ColorType): void {
    if (arena.flags[declaration] & SyntaxLoweredEnum.HdrColorLowered) {
        return;
    }

    // the declaration is lowered once by this feature: its copy is inserted, or one of its hdr colors cannot be
    // converted. the other syntax lowering features may lower it
    arena.flags[declaration] |= SyntaxLoweredEnum.HdrColorLowered;

    const copy: number = arena.clone(declaration, true);
    const stack: number[] = [];

    for (let token: number = arena.firstToken[copy]; token !== 0; token = arena.nextSibling[token]) {
        stack.push(token);
    }

    while (stack.length > 0) {
        const token: number = stack.pop()!;

        if (isHdrColor(arena, token)) {
            const converted: number | null = lowerColor(arena, token, to);

            // the declaration is not copied: it would not be a fallback
            if (converted == null) {
                return;
            }

            arena.flags[converted] |= EnumAstNodeStatus.ColorFallback;
            arena.replaceToken(token, converted);
            continue;
        }

        // the hdr colors that are the arguments of a function: `linear-gradient(jzazbz(.2 .01 -.02), red)`
        for (let child: number = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
            stack.push(child);
        }
    }

    arena.flags[copy] =
        (arena.flags[copy] & ~(EnumAstNodeStatus.HdrColor | SyntaxLoweredEnum.HdrColorLowered)) |
        EnumAstNodeStatus.Preserve;
    arena.insertBefore(declaration, copy);
}

/**
 * convert an hdr color, or a `color-mix()` that mixes hdr colors, to `to`. the color is converted to xyz-d65 by
 * {@link convertColor}: the hdr colors are not converted to the other color spaces by it
 * @param arena
 * @param token
 * @param to
 */
function lowerColor(arena: AstArena, token: number, to: ColorType): number | null {
    const xyz: number | null = convertColor(arena, token, ColorType.XYZ_D65);

    if (xyz == null || to === ColorType.XYZ_D65) {
        return xyz;
    }

    const color: ColorValues | null = colorValues(arena, xyz);
    const values: number[] | null = color == null ? null : convertValues(color.type, to, color.values);

    return values == null ? null : valuesToken(arena, to, values, color!.alpha, true);
}
