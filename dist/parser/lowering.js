/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.5.0
	License: MIT
 */
import { EnumToken, EnumAstNodeStatus, SyntaxLoweredEnum, ColorType } from '../ast/types.js';
import { hdrConversionColorType } from '../syntax/constants.js';
import { convertColor, colorValues, valuesToken } from '../syntax/color/color.js';
import { convertValues } from '../syntax/color/hub.js';
import { isHdrColor } from '../syntax/color/utils/color-type.js';

/**
 * insert a converted copy before each declaration that contains an hdr color ({@link EnumAstNodeStatus.HdrColor}),
 * see {@link Features.HDR_COLORS}. the hdr colors of the copy are converted to `to`, the copy is flagged
 * {@link EnumAstNodeStatus.Preserve}: it is not removed as a duplicate declaration. its converted
 * colors are flagged {@link EnumAstNodeStatus.ColorFallback}: they are not converted when they are rendered. the copy is not flagged {@link EnumAstNodeStatus.HdrColor}
 * @param arena
 * @param root
 * @param to the color space of the converted colors, `xyz-d65` by default
 */
function lowerHdrColors(arena, root, to = hdrConversionColorType) {
    const stack = [root];
    while (stack.length > 0) {
        const node = stack.pop();
        if (arena.dataTypes[node] === EnumToken.DeclarationNodeType) {
            if (arena.flags[node] & EnumAstNodeStatus.HdrColor) {
                lowerDeclaration(arena, node, to);
            }
            continue;
        }
        for (let child = arena.firstChild[node]; child !== 0; child = arena.nextSibling[child]) {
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
function lowerDeclaration(arena, declaration, to) {
    if (arena.flags[declaration] & SyntaxLoweredEnum.HdrColorLowered) {
        return;
    }
    // the declaration is lowered once by this feature: its copy is inserted, or one of its hdr colors cannot be
    // converted. the other syntax lowering features may lower it
    arena.flags[declaration] |= SyntaxLoweredEnum.HdrColorLowered;
    const copy = arena.clone(declaration, true);
    const stack = [];
    for (let token = arena.firstToken[copy]; token !== 0; token = arena.nextSibling[token]) {
        stack.push(token);
    }
    while (stack.length > 0) {
        const token = stack.pop();
        if (isHdrColor(arena, token)) {
            const converted = lowerColor(arena, token, to);
            // the declaration is not copied: it would not be a fallback
            if (converted == null) {
                return;
            }
            arena.flags[converted] |= EnumAstNodeStatus.ColorFallback;
            arena.replaceToken(token, converted);
            continue;
        }
        // the hdr colors that are the arguments of a function: `linear-gradient(jzazbz(.2 .01 -.02), red)`
        for (let child = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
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
function lowerColor(arena, token, to) {
    const xyz = convertColor(arena, token, ColorType.XYZ_D65);
    if (xyz == null || to === ColorType.XYZ_D65) {
        return xyz;
    }
    const color = colorValues(arena, xyz);
    const values = color == null ? null : convertValues(color.type, to, color.values);
    return values == null ? null : valuesToken(arena, to, values, color.alpha, true);
}

export { lowerHdrColors };
