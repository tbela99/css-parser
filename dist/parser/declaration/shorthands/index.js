/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.5.0
	License: MIT
 */
import { modelOf } from './grammar.js';

/**
 * the shorthands whose values are lists or are positional: they are computed with the grammar of their configuration,
 * see {@link ModelMap}
 */
const shorthands = new Set([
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
function modelFor(group) {
    return shorthands.has(group) ? modelOf(group) : undefined;
}

export { modelFor };
