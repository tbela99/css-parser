import type { ShorthandModel } from "./model.ts";
import { modelOf } from "./grammar.ts";

/**
 * the shorthands whose values are lists or are positional: they are computed with the grammar of their configuration,
 * see {@link ModelMap}
 */
const shorthands: Set<string> = new Set([
    "background",
    "transition",
    "animation",
    "font",
    "container",
    "grid-area",
    "border-image",
    "mask-border",
    "mask",
    "view-timeline",
    "scroll-timeline",
    "-webkit-text-stroke",
    "-webkit-mask-box-image",
    "animation-range",
    "font-synthesis",
    "offset",
    "position-try",
]);

/**
 * the model of a group of declarations
 * @param group the shorthand of the group
 *
 * @internal
 */
export function modelFor(group: string): ShorthandModel | undefined {
    return shorthands.has(group) ? modelOf(group) : undefined;
}

export { ModelMap } from "./model.ts";
