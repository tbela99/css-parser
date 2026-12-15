/**
 * Generate shorthand computation rules
 */
import type {
    PropertyMapType,
    PropertySetType,
    ShorthandDef,
    ShorthandMapType,
    ShorthandPropertyType,
    ShorthandType,
    SinglePropertyTypeMapping,
} from "../src/@types/index.d.ts";
import { readFile, writeFile } from "node:fs/promises";
import process from "node:process";
import { info, warn } from "./terminal.ts";
// the modules of the library are loaded in the order of the entry point: syntax.ts has circular imports
import "../src/node.ts";
import { pseudoAliasMap } from "../src/syntax/constants.ts";

/**
 * the css definitions of the W3C Webref repository, see scripts/webref.ts (same version): the shorthands, the
 * properties they reset and the logical property groups. `CSS_WEBREF` is a local file or an url that replaces it
 */
const webrefUrl: string = process.env.CSS_WEBREF ?? "https://cdn.jsdelivr.net/npm/@webref/css@8.8.3/css.json";

function createProperties(data: ShorthandPropertyType) {
    const map: string = <string>data.map;
    return {
        [data.shorthand]: { ...data },
        ...data.properties.reduce(
            (acc, property: string) => {
                return Object.assign(acc, {
                    [property]: {
                        map,
                        shorthand: data.shorthand,
                    },
                });
            },
            <PropertySetType>{},
        ),
    };
}

function createMap(data: ShorthandDef, fields: Array<ShorthandType>) {
    return fields.reduce(
        (acc, curr: ShorthandType) => {
            Object.assign(acc[data.shorthand].properties, {
                [curr.shorthand]: { ...(<ShorthandType>curr).properties },
            });

            return Object.assign(acc, {
                [curr.shorthand]: {
                    // the parent shorthand: `grid-row-start` is merged into `grid-area`, `outline-color` into `outline`
                    map: (<ShorthandType>curr).properties.map ?? (<ShorthandDef>data).map ?? data.shorthand,
                    shorthand: data.shorthand,
                },
            });
        },
        {
            [data.shorthand]: {
                ...data,
                properties: {},
            },
        },
    );
}

/**
 * the mapped shorthands: the shorthands whose longhands are different properties (`font`, `background`, `border`,
 * `grid-area`), handled by PropertyMap (src/parser/declaration/map.ts), or by ModelMap when their values are lists or
 * positional. the json `map` key contains two kinds of entries:
 * - the definition of a shorthand, by shorthand name: its pattern, keywords and `default`: the values of the shorthand
 *   that set the initial values of every longhand, the shortest first. a value of the shorthand that is one of them is
 *   the first (`columns: auto auto` is `columns: auto`). in `properties` the
 *   definition of each longhand (types, default values, keywords, mapping, `remapUnits`...)
 * - a longhand, or a shorthand merged into a shorthand, by name: `{shorthand, map}`, the shorthand it belongs to and the
 *   parent shorthand (`grid-row-start` is `{shorthand: "grid-row", map: "grid-area"}`)
 *
 * PropertyList.add() routes the declarations of these properties to the PropertyMap of their group
 */
export const map: ShorthandMapType = (<ShorthandMapType[][]>[
    [
        {
            shorthand: "flex-flow",
            pattern: `flex-direction flex-wrap`,
            keywords: [],
            default: ["row", "nowrap"],
        },
        [
            {
                shorthand: "flex-direction",
                properties: {
                    keywords: ["row", "row-reverse", "column", "column-reverse"],
                    default: ["row"],
                    types: [],
                },
            },
            {
                shorthand: "flex-wrap",
                properties: {
                    keywords: ["wrap", "nowrap", "wrap-reverse"],
                    default: ["nowrap"],
                    types: [],
                },
            },
        ],
    ],
    [
        {
            shorthand: "scroll-timeline",
            pattern: `scroll-timeline-name scroll-timeline-axis`,
            keywords: ["none", "block", "inline", "x", "y"],
            default: ["none", "block"],
            // a list of timelines: `scroll-timeline: --a x, --b`
            separator: {
                typ: "Comma",
            },
        },
        [
            {
                shorthand: "scroll-timeline-name",
                properties: {
                    // the syntax requires the name: `scroll-timeline: none x` is not `scroll-timeline: x`
                    keepDefault: true,
                    keywords: ["none"],
                    default: ["none"],
                    types: ["DashedIden"],
                },
            },
            {
                shorthand: "scroll-timeline-axis",
                properties: {
                    keywords: ["block", "inline", "x", "y"],
                    default: ["block"],
                    types: [],
                },
            },
        ],
    ],
    [
        {
            // `[ <'view-timeline-name'> [ <'view-timeline-axis'> || <'view-timeline-inset'> ]? ]#`
            shorthand: "view-timeline",
            pattern: `view-timeline-name view-timeline-axis view-timeline-inset`,
            keywords: ["none", "block", "inline", "x", "y", "auto"],
            default: ["none", "block", "auto"],
            // a list of timelines: `view-timeline: --a x, --b`
            separator: {
                typ: "Comma",
            },
        },
        [
            {
                shorthand: "view-timeline-name",
                properties: {
                    // the syntax requires the name: `view-timeline: none x` is not `view-timeline: x`
                    keepDefault: true,
                    keywords: ["none"],
                    default: ["none"],
                    types: ["DashedIden"],
                },
            },
            {
                shorthand: "view-timeline-axis",
                properties: {
                    keywords: ["block", "inline", "x", "y"],
                    default: ["block"],
                    types: [],
                },
            },
            {
                shorthand: "view-timeline-inset",
                properties: {
                    // one or two values: the start and the end insets
                    multiple: true,
                    keywords: ["auto"],
                    default: ["auto", "auto auto"],
                    types: ["Length", "Perc"],
                    constraints: {
                        mapping: {
                            max: 2,
                        },
                    },
                },
            },
        ],
    ],
    [
        {
            // `<line-width> || <color>`
            shorthand: "-webkit-text-stroke",
            pattern: "-webkit-text-stroke-width -webkit-text-stroke-color",
            keywords: [],
            default: ["0", "currentcolor"],
        },
        [
            {
                shorthand: "-webkit-text-stroke-width",
                properties: {
                    keywords: ["thin", "medium", "thick"],
                    default: ["0"],
                    types: ["Length"],
                },
            },
            {
                shorthand: "-webkit-text-stroke-color",
                properties: {
                    keywords: ["currentcolor"],
                    default: ["currentcolor"],
                    types: ["Color"],
                },
            },
        ],
    ],
    [
        {
            // `<'border-image-source'> || <'border-image-slice'> [ / <'border-image-width'> | / <'border-image-width'>?
            // / <'border-image-outset'> ]? || <'border-image-repeat'>`: the numbers of the slice, the width and the
            // outset are told apart by the prefix `/`
            shorthand: "border-image",
            pattern: "border-image-source border-image-slice border-image-width border-image-outset border-image-repeat",
            keywords: ["none"],
            default: ["none"],
        },
        [
            {
                shorthand: "border-image-source",
                properties: {
                    keywords: ["none"],
                    default: ["none"],
                    types: ["UrlFunc", "ImageFunc"],
                },
            },
            {
                shorthand: "border-image-slice",
                properties: {
                    multiple: true,
                    // fill is not a side
                    box: ["fill"],
                    keywords: ["fill"],
                    default: ["100%"],
                    types: ["Number", "Perc"],
                },
            },
            {
                shorthand: "border-image-width",
                properties: {
                    multiple: true,
                    box: true,
                    previous: "border-image-slice",
                    prefix: { typ: "Literal", val: "/" },
                    keywords: ["auto"],
                    default: ["1"],
                    types: ["Length", "Perc", "Number"],
                },
            },
            {
                shorthand: "border-image-outset",
                properties: {
                    multiple: true,
                    box: true,
                    previous: "border-image-width",
                    prefix: { typ: "Literal", val: "/" },
                    keywords: [],
                    default: ["0"],
                    types: ["Length", "Number"],
                },
            },
            {
                shorthand: "border-image-repeat",
                properties: {
                    multiple: true,
                    keywords: ["stretch", "repeat", "round", "space"],
                    default: ["stretch"],
                    types: [],
                    mapping: {
                        "stretch stretch": "stretch",
                        "repeat repeat": "repeat",
                        "round round": "round",
                        "space space": "space",
                    },
                },
            },
        ],
    ],
    [
        {
            // `<'mask-border-source'> || <'mask-border-slice'> [ / <'mask-border-width'>? [ / <'mask-border-outset'> ]?
            // ]? || <'mask-border-repeat'> || <'mask-border-mode'>`: the numbers of the slice, the width and the outset
            // are told apart by the prefix `/`
            shorthand: "mask-border",
            pattern:
                "mask-border-source mask-border-slice mask-border-width mask-border-outset mask-border-repeat mask-border-mode",
            keywords: ["none"],
            default: ["none"],
        },
        [
            {
                shorthand: "mask-border-source",
                properties: {
                    keywords: ["none"],
                    default: ["none"],
                    types: ["UrlFunc", "ImageFunc"],
                },
            },
            {
                shorthand: "mask-border-slice",
                properties: {
                    multiple: true,
                    // fill is not a side
                    box: ["fill"],
                    keywords: ["fill"],
                    default: ["0"],
                    types: ["Number", "Perc"],
                },
            },
            {
                shorthand: "mask-border-width",
                properties: {
                    multiple: true,
                    box: true,
                    previous: "mask-border-slice",
                    prefix: { typ: "Literal", val: "/" },
                    keywords: ["auto"],
                    default: ["auto"],
                    types: ["Length", "Perc", "Number"],
                },
            },
            {
                shorthand: "mask-border-outset",
                properties: {
                    multiple: true,
                    box: true,
                    previous: "mask-border-width",
                    prefix: { typ: "Literal", val: "/" },
                    keywords: [],
                    default: ["0"],
                    types: ["Length", "Number"],
                },
            },
            {
                shorthand: "mask-border-repeat",
                properties: {
                    multiple: true,
                    keywords: ["stretch", "repeat", "round", "space"],
                    default: ["stretch"],
                    types: [],
                    mapping: {
                        "stretch stretch": "stretch",
                        "repeat repeat": "repeat",
                        "round round": "round",
                        "space space": "space",
                    },
                },
            },
            {
                shorthand: "mask-border-mode",
                properties: {
                    keywords: ["luminance", "alpha"],
                    default: ["alpha"],
                    types: [],
                },
            },
        ],
    ],
    [
        {
            // the legacy alias of `mask-border` (webref), deprecated: `[ <url> | <gradient> | none ] [
            // <length-percentage>{4} <-webkit-mask-box-repeat>{2} ]?` (MDN), the image, the slice and the repeat. the
            // width and the outset are not merged: the value is kept as it is written when it contains `/`. the browsers
            // that implement it add `fill` to the slice of the shorthand: a slice of a longhand declaration is merged
            // when it contains `fill` (`requires`)
            shorthand: "-webkit-mask-box-image",
            pattern: "-webkit-mask-box-image-source -webkit-mask-box-image-slice -webkit-mask-box-image-repeat",
            keywords: ["none"],
            default: ["none"],
        },
        [
            {
                shorthand: "-webkit-mask-box-image-source",
                properties: {
                    keywords: ["none"],
                    default: ["none"],
                    types: ["UrlFunc", "ImageFunc"],
                },
            },
            {
                shorthand: "-webkit-mask-box-image-slice",
                properties: {
                    multiple: true,
                    // fill is not a side
                    box: ["fill"],
                    requires: ["fill"],
                    keywords: ["fill"],
                    default: ["0"],
                    types: ["Number", "Perc"],
                },
            },
            {
                shorthand: "-webkit-mask-box-image-repeat",
                properties: {
                    multiple: true,
                    keywords: ["stretch", "repeat", "round", "space"],
                    default: ["stretch"],
                    types: [],
                    mapping: {
                        "stretch stretch": "stretch",
                        "repeat repeat": "repeat",
                        "round round": "round",
                        "space space": "space",
                    },
                },
            },
        ],
    ],
    [
        {
            shorthand: "flex-flow",
            pattern: `flex-direction flex-wrap`,
            keywords: [],
            default: ["row", "nowrap"],
        },
        [
            {
                shorthand: "flex-direction",
                properties: {
                    keywords: ["row", "row-reverse", "column", "column-reverse"],
                    default: ["row"],
                    types: [],
                },
            },
            {
                shorthand: "flex-wrap",
                properties: {
                    keywords: ["wrap", "nowrap", "wrap-reverse"],
                    default: ["nowrap"],
                    types: [],
                },
            },
        ],
    ],
    [
        {
            shorthand: "container",
            pattern: "container-name container-type",
            keywords: [],
            default: [],
        },
        [
            {
                shorthand: "container-name",
                properties: {
                    required: true,
                    multiple: true,
                    keywords: ["none"],
                    default: ["none"],
                    types: ["Iden", "DashedIden"],
                },
            },
            {
                shorthand: "container-type",
                properties: {
                    previous: "container-name",
                    prefix: {
                        typ: "Literal",
                        val: "/",
                    },
                    keywords: ["size", "inline-size", "normal"],
                    default: ["normal"],
                    types: [],
                },
            },
        ],
    ],
    [
        {
            shorthand: "flex",
            pattern: `flex-grow flex-shrink flex-basis`,
            keywords: ["auto", "none", "initial"],
            // the values omitted from the shorthand: `1 1 0%`
            default: ["1"],
            // the well known values that have a shorter equivalent value
            mapping: {
                initial: "0 auto",
                "0 0 auto": "none",
                "1 1 auto": "auto",
            },
        },
        [
            {
                shorthand: "flex-grow",
                properties: {
                    keywords: [],
                    // the value when it is omitted from the shorthand: `flex: 10px` is `flex: 1 1 10px`
                    default: ["1"],
                    types: ["Number"],
                },
            },
            {
                shorthand: "flex-shrink",
                properties: {
                    keywords: [],
                    // the value when it is omitted from the shorthand: `flex: 2` is `flex: 2 1 0%`
                    default: ["1"],
                    types: ["Number"],
                },
            },
            {
                shorthand: "flex-basis",
                properties: {
                    keywords: ["max-content", "min-content", "fit-content", "fit-content", "content", "auto"],
                    // the value when it is omitted from the shorthand: `flex: 1` is `flex: 1 1 0%`
                    default: ["0%"],
                    types: ["Length", "Perc"],
                    // a zero percentage is not a zero length: the percentage of an indefinite size is `content`
                    keepZeroUnit: ["Perc"],
                },
            },
        ],
    ],
    [
        {
            shorthand: "columns",
            pattern: "column-count column-width",
            keywords: ["auto"],
            default: ["auto", "auto auto"],
        },
        [
            {
                shorthand: "column-count",
                properties: {
                    keywords: ["auto"],
                    default: ["auto"],
                    types: ["Number"],
                },
            },
            {
                shorthand: "column-width",
                properties: {
                    keywords: ["auto"],
                    default: ["auto"],
                    types: ["Length"],
                },
            },
        ],
    ],
    [
        {
            shorthand: "transition",
            multiple: true,
            separator: {
                typ: "Comma",
            },
            pattern:
                "transition-property transition-duration transition-timing-function transition-delay transition-behavior",
            keywords: ["none", "all"],
            default: ["0s", "0ms", "all", "ease", "normal"],
            mapping: {
                "cubic-bezier(.25,.1,.25,1)": "ease",
                "cubic-bezier(0,0,1,1)": "linear",
                "cubic-bezier(.42,0,1,1)": "ease-in",
                "cubic-bezier(0,0,.58,1)": "ease-out",
                "cubic-bezier(.42,0,.58,1)": "ease-in-out",
            },
        },
        [
            {
                shorthand: "transition-property",
                properties: {
                    keywords: ["none", "all"],
                    default: ["all"],
                    types: ["Iden"],
                },
            },
            {
                shorthand: "transition-duration",
                properties: {
                    keywords: [],
                    default: ["0s", "0ms"],
                    types: ["Time"],
                },
            },
            {
                shorthand: "transition-timing-function",
                properties: {
                    keywords: ["ease", "ease-in", "ease-out", "ease-in-out", "linear", "step-start", "step-end"],
                    default: ["ease"],
                    types: ["TimingFunction"],
                    mapping: {
                        "cubic-bezier(.25,.1,.25,1)": "ease",
                        "cubic-bezier(0,0,1,1)": "linear",
                        "cubic-bezier(.42,0,1,1)": "ease-in",
                        "cubic-bezier(0,0,.58,1)": "ease-out",
                        "cubic-bezier(.42,0,.58,1)": "ease-in-out",
                    },
                },
            },
            {
                shorthand: "transition-delay",
                properties: {
                    keywords: [],
                    default: ["0s"],
                    types: ["Time"],
                },
            },
            {
                shorthand: "transition-behavior",
                properties: {
                    keywords: ["normal", "allow-discrete"],
                    default: ["normal"],
                    types: [],
                },
            },
        ],
    ],
    [
        {
            shorthand: "animation",
            separator: {
                typ: "Comma",
            },
            // animation-timeline is reset by the shorthand, it is not one of its values in the browsers. a keyword is
            // a value of the other longhands before the name: `animation: none forwards` is a name `forwards`
            pattern:
                "animation-duration animation-timing-function animation-delay animation-iteration-count animation-direction animation-fill-mode animation-play-state animation-name",
            coordinator: "animation-name",
            keywords: ["none"],
            default: ["1", "0s", "0ms", "none", "ease", "normal", "running", "auto"],
        },
        [
            {
                shorthand: "animation-name",
                properties: {
                    keywords: ["none"],
                    default: ["none"],
                    types: ["Iden", "String"],
                },
            },
            {
                shorthand: "animation-duration",
                properties: {
                    keywords: ["auto"],
                    default: ["0s", "0ms", "auto"],
                    types: ["Time"],
                    mapping: {
                        auto: "0s",
                    },
                },
            },
            {
                shorthand: "animation-timing-function",
                properties: {
                    keywords: ["ease", "ease-in", "ease-out", "ease-in-out", "linear", "step-start", "step-end"],
                    default: ["ease"],
                    types: ["TimingFunction"],
                    mapping: {
                        "cubic-bezier(.25,.1,.25,1)": "ease",
                        "cubic-bezier(0,0,1,1)": "linear",
                        "cubic-bezier(.42,0,1,1)": "ease-in",
                        "cubic-bezier(0,0,.58,1)": "ease-out",
                        "cubic-bezier(.42,0,.58,1)": "ease-in-out",
                    },
                },
            },
            {
                shorthand: "animation-delay",
                properties: {
                    keywords: [],
                    default: ["0s", "0ms"],
                    types: ["Time"],
                },
            },
            {
                shorthand: "animation-iteration-count",
                properties: {
                    keywords: ["infinite"],
                    default: ["1"],
                    types: ["Number"],
                },
            },
            {
                shorthand: "animation-direction",
                properties: {
                    keywords: ["normal", "reverse", "alternate", "alternate-reverse"],
                    default: ["normal"],
                    types: [],
                },
            },
            {
                shorthand: "animation-fill-mode",
                properties: {
                    keywords: ["none", "forwards", "backwards", "both"],
                    default: ["none"],
                    types: [],
                },
            },
            {
                shorthand: "animation-play-state",
                properties: {
                    keywords: ["running", "paused"],
                    default: ["running"],
                    types: [],
                },
            },
        ],
    ],
    [
        {
            // `[ <'animation-range-start'> <'animation-range-end'>? ]#`: a value is `normal`, a length-percentage, or a
            // timeline range name followed by an optional length-percentage (`modifiers`). the end of a range whose
            // start contains a name is this name and `100%` when it is omitted (`implied`): `animation-range: entry` is
            // `animation-range: entry 0% entry 100%`, `animation-range: 10%` is `animation-range: 10% normal`
            shorthand: "animation-range",
            pattern: "animation-range-start animation-range-end",
            keywords: ["normal"],
            default: ["normal"],
            // a list of ranges: `animation-range: entry, exit 10%`
            separator: {
                typ: "Comma",
            },
        },
        [
            {
                shorthand: "animation-range-start",
                properties: {
                    modifiers: ["cover", "contain", "entry", "exit", "entry-crossing", "exit-crossing"],
                    keywords: ["normal", "cover", "contain", "entry", "exit", "entry-crossing", "exit-crossing"],
                    default: ["normal"],
                    types: ["Length", "Perc"],
                    // the offset of a name is 0% when it is omitted
                    mapping: {
                        "cover 0": "cover",
                        "contain 0": "contain",
                        "entry 0": "entry",
                        "exit 0": "exit",
                        "entry-crossing 0": "entry-crossing",
                        "exit-crossing 0": "exit-crossing",
                    },
                },
            },
            {
                shorthand: "animation-range-end",
                properties: {
                    implied: "animation-range-start",
                    impliedValue: "100%",
                    modifiers: ["cover", "contain", "entry", "exit", "entry-crossing", "exit-crossing"],
                    keywords: ["normal", "cover", "contain", "entry", "exit", "entry-crossing", "exit-crossing"],
                    default: ["normal"],
                    types: ["Length", "Perc"],
                    // the offset of a name is 100% when it is omitted
                    mapping: {
                        "cover 100%": "cover",
                        "contain 100%": "contain",
                        "entry 100%": "entry",
                        "exit 100%": "exit",
                        "entry-crossing 100%": "entry-crossing",
                        "exit-crossing 100%": "exit-crossing",
                    },
                },
            },
        ],
    ],
    [
        {
            shorthand: "text-emphasis",
            pattern: "text-emphasis-color text-emphasis-style",
            default: ["none", "currentcolor"],
        },
        [
            {
                shorthand: "text-emphasis-style",
                properties: {
                    keywords: ["none", "filled", "open", "dot", "circle", "double-circle", "triangle", "sesame"],
                    default: ["none"],
                    types: ["String"],
                },
            },
            {
                shorthand: "text-emphasis-color",
                properties: {
                    keywords: [],
                    default: ["currentcolor"],
                    types: ["Color"],
                },
            },
        ],
    ],
    [
        {
            shorthand: "border",
            pattern: "border-color border-style border-width",
            keywords: ["none"],
            default: ["none"],
        },
        [
            {
                shorthand: "border-color",
                properties: {},
            },
            {
                shorthand: "border-style",
                properties: {},
            },
            {
                shorthand: "border-width",
                properties: {},
            },
            // the longhands of the sides: border-top, border-right, border-bottom and border-left have the syntax of
            // border
            {
                shorthand: "border-top-color",
                properties: {
                    map: "border",
                    shorthand: "border-top",
                    types: ["Color"],
                    default: ["currentcolor"],
                    keywords: [],
                },
            },
            {
                shorthand: "border-top-style",
                properties: {
                    map: "border",
                    shorthand: "border-top",
                    types: [],
                    default: ["none"],
                    keywords: [
                        "none",
                        "hidden",
                        "dotted",
                        "dashed",
                        "solid",
                        "double",
                        "groove",
                        "ridge",
                        "inset",
                        "outset",
                    ],
                },
            },
            {
                shorthand: "border-top-width",
                properties: {
                    map: "border",
                    shorthand: "border-top",
                    types: ["Length", "Perc"],
                    default: ["medium"],
                    keywords: ["thin", "medium", "thick"],
                },
            },
            {
                shorthand: "border-right-color",
                properties: {
                    map: "border",
                    shorthand: "border-right",
                    types: ["Color"],
                    default: ["currentcolor"],
                    keywords: [],
                },
            },
            {
                shorthand: "border-right-style",
                properties: {
                    map: "border",
                    shorthand: "border-right",
                    types: [],
                    default: ["none"],
                    keywords: [
                        "none",
                        "hidden",
                        "dotted",
                        "dashed",
                        "solid",
                        "double",
                        "groove",
                        "ridge",
                        "inset",
                        "outset",
                    ],
                },
            },
            {
                shorthand: "border-right-width",
                properties: {
                    map: "border",
                    shorthand: "border-right",
                    types: ["Length", "Perc"],
                    default: ["medium"],
                    keywords: ["thin", "medium", "thick"],
                },
            },
            {
                shorthand: "border-bottom-color",
                properties: {
                    map: "border",
                    shorthand: "border-bottom",
                    types: ["Color"],
                    default: ["currentcolor"],
                    keywords: [],
                },
            },
            {
                shorthand: "border-bottom-style",
                properties: {
                    map: "border",
                    shorthand: "border-bottom",
                    types: [],
                    default: ["none"],
                    keywords: [
                        "none",
                        "hidden",
                        "dotted",
                        "dashed",
                        "solid",
                        "double",
                        "groove",
                        "ridge",
                        "inset",
                        "outset",
                    ],
                },
            },
            {
                shorthand: "border-bottom-width",
                properties: {
                    map: "border",
                    shorthand: "border-bottom",
                    types: ["Length", "Perc"],
                    default: ["medium"],
                    keywords: ["thin", "medium", "thick"],
                },
            },
            {
                shorthand: "border-left-color",
                properties: {
                    map: "border",
                    shorthand: "border-left",
                    types: ["Color"],
                    default: ["currentcolor"],
                    keywords: [],
                },
            },
            {
                shorthand: "border-left-style",
                properties: {
                    map: "border",
                    shorthand: "border-left",
                    types: [],
                    default: ["none"],
                    keywords: [
                        "none",
                        "hidden",
                        "dotted",
                        "dashed",
                        "solid",
                        "double",
                        "groove",
                        "ridge",
                        "inset",
                        "outset",
                    ],
                },
            },
            {
                shorthand: "border-left-width",
                properties: {
                    map: "border",
                    shorthand: "border-left",
                    types: ["Length", "Perc"],
                    default: ["medium"],
                    keywords: ["thin", "medium", "thick"],
                },
            },
        ],
    ],
    [
        {
            shorthand: "border-block",
            pattern: "border-block-color border-block-style border-block-width",
            keywords: ["none"],
            default: ["none"],
        },
        [
            {
                shorthand: "border-block-color",
                properties: {},
            },
            {
                shorthand: "border-block-style",
                properties: {},
            },
            {
                shorthand: "border-block-width",
                properties: {},
            },
            // the longhands of the sides: border-block-start and border-block-end have the syntax of border-block
            {
                shorthand: "border-block-start-color",
                properties: {
                    map: "border-block",
                    shorthand: "border-block-start",
                    types: ["Color"],
                    default: ["currentcolor"],
                    keywords: [],
                },
            },
            {
                shorthand: "border-block-start-style",
                properties: {
                    map: "border-block",
                    shorthand: "border-block-start",
                    types: [],
                    default: ["none"],
                    keywords: [
                        "none",
                        "hidden",
                        "dotted",
                        "dashed",
                        "solid",
                        "double",
                        "groove",
                        "ridge",
                        "inset",
                        "outset",
                    ],
                },
            },
            {
                shorthand: "border-block-start-width",
                properties: {
                    map: "border-block",
                    shorthand: "border-block-start",
                    types: ["Length", "Perc"],
                    default: ["medium"],
                    keywords: ["thin", "medium", "thick"],
                },
            },
            {
                shorthand: "border-block-end-color",
                properties: {
                    map: "border-block",
                    shorthand: "border-block-end",
                    types: ["Color"],
                    default: ["currentcolor"],
                    keywords: [],
                },
            },
            {
                shorthand: "border-block-end-style",
                properties: {
                    map: "border-block",
                    shorthand: "border-block-end",
                    types: [],
                    default: ["none"],
                    keywords: [
                        "none",
                        "hidden",
                        "dotted",
                        "dashed",
                        "solid",
                        "double",
                        "groove",
                        "ridge",
                        "inset",
                        "outset",
                    ],
                },
            },
            {
                shorthand: "border-block-end-width",
                properties: {
                    map: "border-block",
                    shorthand: "border-block-end",
                    types: ["Length", "Perc"],
                    default: ["medium"],
                    keywords: ["thin", "medium", "thick"],
                },
            },
        ],
    ],
    [
        {
            shorthand: "border-inline",
            pattern: "border-inline-color border-inline-style border-inline-width",
            keywords: ["none"],
            default: ["none"],
        },
        [
            {
                shorthand: "border-inline-color",
                properties: {},
            },
            {
                shorthand: "border-inline-style",
                properties: {},
            },
            {
                shorthand: "border-inline-width",
                properties: {},
            },
            // the longhands of the sides: border-inline-start and border-inline-end have the syntax of border-inline
            {
                shorthand: "border-inline-start-color",
                properties: {
                    map: "border-inline",
                    shorthand: "border-inline-start",
                    types: ["Color"],
                    default: ["currentcolor"],
                    keywords: [],
                },
            },
            {
                shorthand: "border-inline-start-style",
                properties: {
                    map: "border-inline",
                    shorthand: "border-inline-start",
                    types: [],
                    default: ["none"],
                    keywords: [
                        "none",
                        "hidden",
                        "dotted",
                        "dashed",
                        "solid",
                        "double",
                        "groove",
                        "ridge",
                        "inset",
                        "outset",
                    ],
                },
            },
            {
                shorthand: "border-inline-start-width",
                properties: {
                    map: "border-inline",
                    shorthand: "border-inline-start",
                    types: ["Length", "Perc"],
                    default: ["medium"],
                    keywords: ["thin", "medium", "thick"],
                },
            },
            {
                shorthand: "border-inline-end-color",
                properties: {
                    map: "border-inline",
                    shorthand: "border-inline-end",
                    types: ["Color"],
                    default: ["currentcolor"],
                    keywords: [],
                },
            },
            {
                shorthand: "border-inline-end-style",
                properties: {
                    map: "border-inline",
                    shorthand: "border-inline-end",
                    types: [],
                    default: ["none"],
                    keywords: [
                        "none",
                        "hidden",
                        "dotted",
                        "dashed",
                        "solid",
                        "double",
                        "groove",
                        "ridge",
                        "inset",
                        "outset",
                    ],
                },
            },
            {
                shorthand: "border-inline-end-width",
                properties: {
                    map: "border-inline",
                    shorthand: "border-inline-end",
                    types: ["Length", "Perc"],
                    default: ["medium"],
                    keywords: ["thin", "medium", "thick"],
                },
            },
        ],
    ],
    [
        {
            // the legacy alias of border-block-start: `<line-width> || <line-style> || <color>`
            shorthand: "-webkit-border-before",
            pattern: "-webkit-border-before-width -webkit-border-before-color -webkit-border-before-style",
            keywords: ["none"],
            default: ["none"],
        },
        [
            {
                shorthand: "-webkit-border-before-width",
                properties: {
                    types: ["Length", "Perc"],
                    default: ["medium"],
                    keywords: ["thin", "medium", "thick"],
                },
            },
            {
                shorthand: "-webkit-border-before-color",
                properties: {
                    types: ["Color"],
                    default: ["currentcolor"],
                    keywords: [],
                },
            },
            {
                shorthand: "-webkit-border-before-style",
                properties: {
                    types: [],
                    default: ["none"],
                    keywords: ["none", "hidden", "dotted", "dashed", "solid", "double", "groove", "ridge", "inset", "outset"],
                },
            },
        ],
    ],
    [
        {
            shorthand: "list-style",
            pattern: "list-style-type list-style-position list-style-image",
            keywords: ["none", "outside"],
            // `list-style: none` is not the initial value: `none` sets list-style-type and list-style-image
            default: ["disc", "outside"],
        },
        [
            {
                shorthand: "list-style-position",
                properties: {
                    types: [],
                    default: ["outside"],
                    keywords: ["inside", "outside"],
                },
            },
            {
                shorthand: "list-style-image",
                properties: {
                    default: ["none"],
                    keywords: ["none"],
                    types: ["UrlFunc", "ImageFunc"],
                },
            },
            {
                shorthand: "list-style-type",
                properties: {
                    types: ["String", "Iden", "Symbols"],
                    default: ["disc"],
                    keywords: [
                        "disc",
                        "circle",
                        "square",
                        "decimal",
                        "decimal-leading-zero",
                        "lower-roman",
                        "upper-roman",
                        "lower-greek",
                        "lower-latin",
                        "upper-latin",
                        "none",
                    ],
                },
            },
        ],
    ],

    [
        {
            shorthand: "outline",
            pattern: "outline-color outline-style outline-width",
            keywords: ["none"],
            default: ["none", "currentcolor"],
        },
        [
            {
                shorthand: "outline-color",
                properties: {
                    types: ["Color"],
                    default: ["currentcolor"],
                    keywords: ["currentcolor"],
                },
            },
            {
                shorthand: "outline-style",
                properties: {
                    types: [],
                    default: ["none"],
                    keywords: [
                        "auto",
                        "none",
                        "dotted",
                        "dashed",
                        "solid",
                        "double",
                        "groove",
                        "ridge",
                        "inset",
                        "outset",
                    ],
                },
            },
            {
                shorthand: "outline-width",
                properties: {
                    types: ["Length", "Perc"],
                    default: ["medium"],
                    keywords: ["thin", "medium", "thick"],
                },
            },
        ],
    ],
    [
        {
            // `<'column-rule-width'> || <'column-rule-style'> || <'column-rule-color'>`
            shorthand: "column-rule",
            pattern: "column-rule-color column-rule-style column-rule-width",
            keywords: ["none"],
            default: ["none", "medium", "currentcolor"],
        },
        [
            {
                shorthand: "column-rule-color",
                properties: {
                    types: ["Color"],
                    default: ["currentcolor"],
                    keywords: ["currentcolor"],
                },
            },
            {
                shorthand: "column-rule-style",
                properties: {
                    types: [],
                    default: ["none"],
                    keywords: ["none", "ridge", "inset", "solid", "dotted", "dashed", "double", "groove", "hidden", "outset"],
                },
            },
            {
                shorthand: "column-rule-width",
                properties: {
                    types: ["Length", "Perc"],
                    default: ["medium"],
                    keywords: ["thin", "thick", "medium"],
                },
            },
        ],
    ],
    [
        {
            // `<'text-decoration-line'> || <'text-decoration-thickness'> || <'text-decoration-style'> ||
            // <'text-decoration-color'>`
            shorthand: "text-decoration",
            pattern: "text-decoration-line text-decoration-style text-decoration-color text-decoration-thickness",
            keywords: ["none"],
            default: ["none", "auto", "solid", "currentcolor"],
        },
        [
            {
                shorthand: "text-decoration-line",
                properties: {
                    // `none | [ underline || overline || line-through || blink ] | spelling-error | grammar-error`
                    multiple: true,
                    types: [],
                    default: ["none"],
                    keywords: ["none", "blink", "overline", "underline", "line-through", "grammar-error", "spelling-error"],
                },
            },
            {
                shorthand: "text-decoration-style",
                properties: {
                    types: [],
                    default: ["solid"],
                    keywords: ["wavy", "solid", "double", "dotted", "dashed"],
                },
            },
            {
                shorthand: "text-decoration-color",
                properties: {
                    types: ["Color"],
                    default: ["currentcolor"],
                    keywords: ["currentcolor"],
                },
            },
            {
                shorthand: "text-decoration-thickness",
                properties: {
                    types: ["Length", "Perc"],
                    default: ["auto"],
                    keywords: ["auto", "from-font"],
                },
            },
        ],
    ],
    [
        {
            shorthand: "font",
            // font-stretch is renamed font-width by the parser. the style, the variant, the weight and the width
            // precede the size (`before`): `font: 12px Foo bold` is the family `Foo bold`. font-variant is merged into
            // font (see the definition of font-variant, like grid-row in grid-area): the value of font-variant in font
            // is a value of font-variant-caps, font resets the other longhands of font-variant (`reset`)
            pattern:
                "font-style font-variant-caps font-weight font-width font-size line-height font-family font-variant-ligatures font-variant-alternates font-variant-numeric font-variant-east-asian font-variant-position font-variant-emoji",
            keywords: [
                "caption",
                "icon",
                "menu",
                "message-box",
                "small-caption",
                "status-bar",
                "-moz-window",
                "-moz-document",
                "-moz-desktop",
                "-moz-info",
                "-moz-dialog",
                "-moz-button",
                "-moz-pull-down-menu",
                "-moz-list",
                "-moz-field",
            ],
            default: [],
        },
        [
            {
                shorthand: "font-style",
                properties: {
                    before: "font-size",
                    // `oblique 10deg`
                    multiple: true,
                    types: ["Angle"],
                    default: ["normal"],
                    keywords: ["normal", "italic", "oblique", "left", "right"],
                },
            },
            {
                shorthand: "font-variant-caps",
                properties: {
                    before: "font-size",
                    types: [],
                    default: ["normal"],
                    // <font-variant-css2>: the other values of font-variant are not values of font
                    keywords: ["normal", "small-caps"],
                },
            },
            {
                shorthand: "font-weight",
                properties: {
                    before: "font-size",
                    types: ["Number"],
                    default: ["400", "normal"],
                    keywords: ["normal", "bold", "lighter", "bolder"],
                    constraints: {
                        value: {
                            min: "1",
                            max: "1000",
                        },
                    },
                    mapping: {
                        thin: "100",
                        hairline: "100",
                        "extra light": "200",
                        "ultra light": "200",
                        light: "300",
                        normal: "400",
                        regular: "400",
                        medium: "500",
                        "semi bold": "600",
                        "demi bold": "600",
                        bold: "700",
                        "extra bold": "800",
                        "ultra bold": "800",
                        black: "900",
                        heavy: "900",
                        "extra black": "950",
                        "ultra black": "950",
                    },
                },
            },
            {
                shorthand: "font-width",
                properties: {
                    before: "font-size",
                    // <font-width-css3>: the percentages are not values of font, they are mapped to the keywords
                    types: [],
                    default: ["normal"],
                    keywords: [
                        "ultra-condensed",
                        "extra-condensed",
                        "condensed",
                        "semi-condensed",
                        "normal",
                        "semi-expanded",
                        "expanded",
                        "extra-expanded",
                        "ultra-expanded",
                    ],
                    mapping: {
                        "50%": "ultra-condensed",
                        "62.5%": "extra-condensed",
                        "75%": "condensed",
                        "87.5%": "semi-condensed",
                        "100%": "normal",
                        "112.5%": "semi-expanded",
                        "125%": "expanded",
                        "150%": "extra-expanded",
                        "200%": "ultra-expanded",
                    },
                },
            },
            {
                shorthand: "font-size",
                properties: {
                    types: ["Length", "Perc"],
                    default: [],
                    keywords: [
                        "xx-small",
                        "x-small",
                        "small",
                        "medium",
                        "large",
                        "x-large",
                        "xx-large",
                        "xxx-large",
                        "larger",
                        "smaller",
                    ],
                    required: true,
                },
            },
            {
                shorthand: "line-height",
                properties: {
                    types: ["Length", "Perc", "Number"],
                    default: ["normal"],
                    keywords: ["normal"],
                    previous: "font-size",
                    prefix: {
                        typ: "Literal",
                        val: "/",
                    },
                },
            },
            {
                shorthand: "font-family",
                properties: {
                    types: ["String", "Iden"],
                    default: [],
                    keywords: [
                        "serif",
                        "sans-serif",
                        "monospace",
                        "cursive",
                        "fantasy",
                        "system-ui",
                        "ui-serif",
                        "ui-sans-serif",
                        "ui-monospace",
                        "ui-rounded",
                        "math",
                        "emoji",
                        "fangsong",
                    ],
                    required: true,
                    multiple: true,
                    separator: {
                        typ: "Comma",
                    },
                },
            },
            // font resets the other longhands of font-variant
            {
                shorthand: "font-variant-ligatures",
                properties: {
                    reset: true,
                    types: [],
                    default: ["normal"],
                    keywords: ["normal"],
                },
            },
            {
                shorthand: "font-variant-alternates",
                properties: {
                    reset: true,
                    types: [],
                    default: ["normal"],
                    keywords: ["normal"],
                },
            },
            {
                shorthand: "font-variant-numeric",
                properties: {
                    reset: true,
                    types: [],
                    default: ["normal"],
                    keywords: ["normal"],
                },
            },
            {
                shorthand: "font-variant-east-asian",
                properties: {
                    reset: true,
                    types: [],
                    default: ["normal"],
                    keywords: ["normal"],
                },
            },
            {
                shorthand: "font-variant-position",
                properties: {
                    reset: true,
                    types: [],
                    default: ["normal"],
                    keywords: ["normal"],
                },
            },
            {
                shorthand: "font-variant-emoji",
                properties: {
                    reset: true,
                    types: [],
                    default: ["normal"],
                    keywords: ["normal"],
                },
            },
        ],
    ],
    [
        {
            // `normal | none | [ <common-lig-values> || <discretionary-lig-values> || <historical-lig-values> ||
            // <contextual-alt-values> ] || [ small-caps | ... ] || ...`: the keywords of a longhand are matched with the
            // longhand. `none` is the whole value, it is the ligatures (`exclusive`). font-variant is merged into font
            // when the values of its longhands are values of font (`map`), it is written when the longhands are not
            // merged into font
            shorthand: "font-variant",
            map: "font",
            pattern:
                "font-variant-ligatures font-variant-caps font-variant-alternates font-variant-numeric font-variant-east-asian font-variant-position font-variant-emoji",
            keywords: ["normal", "none"],
            default: ["normal"],
        },
        [
            {
                shorthand: "font-variant-ligatures",
                properties: {
                    multiple: true,
                    exclusive: ["normal", "none"],
                    keywords: [
                        "normal",
                        "none",
                        "common-ligatures",
                        "no-common-ligatures",
                        "discretionary-ligatures",
                        "no-discretionary-ligatures",
                        "historical-ligatures",
                        "no-historical-ligatures",
                        "contextual",
                        "no-contextual",
                    ],
                    default: ["normal"],
                    types: [],
                },
            },
            {
                shorthand: "font-variant-caps",
                properties: {
                    exclusive: ["normal"],
                    keywords: [
                        "normal",
                        "small-caps",
                        "all-small-caps",
                        "petite-caps",
                        "all-petite-caps",
                        "unicase",
                        "titling-caps",
                    ],
                    default: ["normal"],
                    types: [],
                },
            },
            {
                shorthand: "font-variant-alternates",
                properties: {
                    multiple: true,
                    exclusive: ["normal"],
                    // stylistic(), styleset(), character-variant(), swash(), ornaments(), annotation()
                    keywords: ["normal", "historical-forms"],
                    default: ["normal"],
                    types: ["FunctionTokenType"],
                },
            },
            {
                shorthand: "font-variant-numeric",
                properties: {
                    multiple: true,
                    exclusive: ["normal"],
                    keywords: [
                        "normal",
                        "lining-nums",
                        "oldstyle-nums",
                        "proportional-nums",
                        "tabular-nums",
                        "diagonal-fractions",
                        "stacked-fractions",
                        "ordinal",
                        "slashed-zero",
                    ],
                    default: ["normal"],
                    types: [],
                },
            },
            {
                shorthand: "font-variant-east-asian",
                properties: {
                    multiple: true,
                    exclusive: ["normal"],
                    keywords: [
                        "normal",
                        "jis78",
                        "jis83",
                        "jis90",
                        "jis04",
                        "simplified",
                        "traditional",
                        "full-width",
                        "proportional-width",
                        "ruby",
                    ],
                    default: ["normal"],
                    types: [],
                },
            },
            {
                shorthand: "font-variant-position",
                properties: {
                    exclusive: ["normal"],
                    keywords: ["normal", "sub", "super"],
                    default: ["normal"],
                    types: [],
                },
            },
            {
                shorthand: "font-variant-emoji",
                properties: {
                    exclusive: ["normal"],
                    keywords: ["normal", "text", "emoji", "unicode"],
                    default: ["normal"],
                    types: [],
                },
            },
        ],
    ],
    [
        {
            // `none | [ weight || style || small-caps || position ]`: a keyword sets its longhand to `auto`, the omitted
            // keywords set it to `none` (`flag`). the browsers that do not implement font-synthesis-position ignore a
            // value that contains `position`: a position of a longhand declaration is merged when it is `none`
            // (`requires`)
            shorthand: "font-synthesis",
            pattern: "font-synthesis-weight font-synthesis-style font-synthesis-small-caps font-synthesis-position",
            keywords: ["none"],
            default: ["none"],
        },
        [
            {
                shorthand: "font-synthesis-weight",
                properties: {
                    flag: "weight",
                    keywords: ["auto", "none"],
                    // the value of an omitted keyword
                    default: ["none"],
                    types: [],
                },
            },
            {
                shorthand: "font-synthesis-style",
                properties: {
                    flag: "style",
                    // oblique-only is not a value of font-synthesis
                    keywords: ["auto", "none", "oblique-only"],
                    default: ["none"],
                    types: [],
                },
            },
            {
                shorthand: "font-synthesis-small-caps",
                properties: {
                    flag: "small-caps",
                    keywords: ["auto", "none"],
                    default: ["none"],
                    types: [],
                },
            },
            {
                shorthand: "font-synthesis-position",
                properties: {
                    flag: "position",
                    requires: ["none"],
                    keywords: ["auto", "none"],
                    default: ["none"],
                    types: [],
                },
            },
        ],
    ],
    [
        {
            // `[ <'offset-position'>? [ <'offset-path'> [ <'offset-distance'> || <'offset-rotate'> ]? ]? ]! [ /
            // <'offset-anchor'> ]?`: the position precedes the path (`before`), the distance and the rotation follow
            // the path (`after`): `offset: 10px 20px` is a position, `offset: path("M0 0") 10px` is a distance. the
            // anchor follows a position
            shorthand: "offset",
            pattern: "offset-position offset-path offset-distance offset-rotate offset-anchor",
            keywords: ["normal", "auto", "none"],
            default: ["normal"],
        },
        [
            {
                shorthand: "offset-position",
                properties: {
                    before: "offset-path",
                    // `left 10px top 20px`
                    multiple: true,
                    keywords: ["normal", "auto", "left", "center", "right", "top", "bottom"],
                    default: ["normal"],
                    types: ["Length", "Perc"],
                },
            },
            {
                shorthand: "offset-path",
                properties: {
                    // `ray(45deg) border-box`
                    multiple: true,
                    keywords: ["none", "content-box", "padding-box", "border-box", "fill-box", "stroke-box", "view-box"],
                    default: ["none"],
                    // url(), ray(), the basic shapes
                    types: ["UrlFunc", "FunctionTokenType"],
                },
            },
            {
                shorthand: "offset-distance",
                properties: {
                    after: "offset-path",
                    keywords: [],
                    default: ["0"],
                    types: ["Length", "Perc"],
                },
            },
            {
                shorthand: "offset-rotate",
                properties: {
                    after: "offset-path",
                    // `reverse 45deg`
                    multiple: true,
                    keywords: ["auto", "reverse"],
                    default: ["auto"],
                    types: ["Angle"],
                    // the angle of a keyword is 0deg when it is omitted
                    mapping: {
                        "auto 0deg": "auto",
                        "0deg auto": "auto",
                        "reverse 0deg": "reverse",
                        "0deg reverse": "reverse",
                    },
                },
            },
            {
                shorthand: "offset-anchor",
                properties: {
                    previous: "offset-position",
                    prefix: { typ: "Literal", val: "/" },
                    multiple: true,
                    keywords: ["auto", "left", "center", "right", "top", "bottom"],
                    default: ["auto"],
                    types: ["Length", "Perc"],
                },
            },
        ],
    ],
    [
        {
            // `<'text-wrap-mode'> || <'text-wrap-style'>`
            shorthand: "text-wrap",
            pattern: "text-wrap-mode text-wrap-style",
            keywords: [],
            default: ["wrap"],
        },
        [
            {
                shorthand: "text-wrap-mode",
                properties: {
                    keywords: ["wrap", "nowrap"],
                    default: ["wrap"],
                    types: [],
                },
            },
            {
                shorthand: "text-wrap-style",
                properties: {
                    keywords: ["auto", "stable", "pretty", "balance", "avoid-short-last-line"],
                    default: ["auto"],
                    types: [],
                },
            },
        ],
    ],
    [
        {
            // `normal | <'text-box-trim'> || <'text-box-edge'>`: `normal` is `none auto`, an omitted trim is
            // `trim-both`: `text-box: cap alphabetic` is `text-box-trim: trim-both; text-box-edge: cap alphabetic`,
            // `text-box: none` is `text-box-trim: none; text-box-edge: auto`
            shorthand: "text-box",
            pattern: "text-box-trim text-box-edge",
            keywords: ["normal"],
            default: ["trim-both"],
        },
        [
            {
                shorthand: "text-box-trim",
                properties: {
                    // `text-box: normal` sets the trim to `none`
                    keywords: ["none", "normal", "trim-end", "trim-both", "trim-start"],
                    // the value of an omitted trim
                    default: ["trim-both"],
                    mapping: {
                        normal: "none",
                    },
                    types: [],
                },
            },
            {
                shorthand: "text-box-edge",
                properties: {
                    // `auto | [ text | ideographic | ideographic-ink ] | [ text | ideographic | ideographic-ink | cap |
                    // ex ] [ text | ideographic | ideographic-ink | alphabetic ]`
                    multiple: true,
                    keywords: ["ex", "cap", "auto", "text", "alphabetic", "ideographic", "ideographic-ink"],
                    default: ["auto"],
                    types: [],
                    // a single value sets both edges: `cap` and `ex` are followed by the under edge
                    mapping: {
                        "text text": "text",
                        "ideographic ideographic": "ideographic",
                        "ideographic-ink ideographic-ink": "ideographic-ink",
                    },
                },
            },
        ],
    ],
    [
        {
            // `<'position-try-order'>? <'position-try-fallbacks'>`: the fallbacks are a comma separated list
            shorthand: "position-try",
            pattern: "position-try-order position-try-fallbacks",
            keywords: ["none"],
            default: ["none"],
        },
        [
            {
                shorthand: "position-try-order",
                properties: {
                    keywords: ["normal", "most-width", "most-height", "most-block-size", "most-inline-size"],
                    default: ["normal"],
                    types: [],
                },
            },
            {
                shorthand: "position-try-fallbacks",
                properties: {
                    // `none | [ [<dashed-ident> || <try-tactic>] | <position-area> ]#`: a fallback has several values
                    // (`--a flip-block, top left`)
                    multiple: true,
                    keywords: [
                        "top", "end", "none", "left", "right", "x-end", "y-end", "start", "flip-x", "flip-y", "center",
                        "bottom", "x-start", "y-start", "span-all", "span-top", "span-end", "self-end", "span-left",
                        "block-end", "flip-block", "flip-start", "span-right", "span-x-end", "self-x-end", "span-y-end",
                        "self-y-end", "inline-end", "span-start", "self-start", "flip-inline", "span-bottom",
                        "block-start", "span-x-start", "self-x-start", "span-y-start", "self-y-start", "inline-start",
                        "span-self-end", "span-block-end", "self-block-end", "span-self-x-end", "span-self-y-end",
                        "span-inline-end", "self-inline-end", "span-self-start", "span-block-start", "self-block-start",
                        "span-self-x-start", "span-self-y-start", "span-inline-start", "self-inline-start",
                        "span-self-block-end", "span-self-inline-end", "span-self-block-start",
                        "span-self-inline-start",
                    ],
                    // the value used when the shorthand is expanded and the fallbacks are missing
                    default: ["none"],
                    // the shorthand cannot be constructed without the fallbacks: `position-try: most-width none` is not
                    // `position-try: most-width`
                    required: true,
                    types: ["DashedIden"],
                    separator: {
                        typ: "Comma",
                    },
                },
            },
        ],
    ],
    [
        {
            shorthand: "background",
            // the first longhand sets the number of layers
            pattern:
                "background-image background-attachment background-origin background-clip background-color background-repeat background-position background-size",
            keywords: ["none"],
            // the initial values of the longhands are omitted, a layer without a value is `0 0`. `background:
            // padding-box` sets background-origin and background-clip: it is not the initial value
            default: ["0 0", "none"],
            multiple: true,
            set: {
                "background-origin": ["background-clip"],
            },
            separator: { typ: "Comma" },
        },
        [
            {
                shorthand: "background-repeat",
                properties: {
                    types: [],
                    default: ["repeat"],
                    multiple: true,
                    keywords: ["repeat-x", "repeat-y", "repeat-block", "repeat-inline", "repeat", "space", "round", "no-repeat"],
                    mapping: {
                        "repeat no-repeat": "repeat-x",
                        "no-repeat repeat": "repeat-y",
                        "repeat repeat": "repeat",
                        "space space": "space",
                        "round round": "round",
                        "no-repeat no-repeat": "no-repeat",
                    },
                },
            },
            {
                shorthand: "background-color",
                properties: {
                    // a value of the final layer
                    final: true,
                    types: ["Color"],
                    default: ["#0000", "transparent"],
                    keywords: [],
                },
            },
            {
                shorthand: "background-image",
                properties: {
                    types: ["UrlFunc", "ImageFunc"],
                    default: ["none"],
                    keywords: ["none"],
                },
            },
            {
                shorthand: "background-attachment",
                properties: {
                    types: [],
                    default: ["scroll"],
                    multiple: true,
                    keywords: ["scroll", "fixed", "local"],
                },
            },
            {
                shorthand: "background-origin",
                properties: {
                    types: [],
                    default: ["padding-box"],
                    keywords: ["border-box", "padding-box", "content-box"],
                },
            },
            {
                shorthand: "background-clip",
                properties: {
                    types: [],
                    default: ["border-box"],
                    keywords: ["border-box", "padding-box", "content-box", "text", "border-area"],
                },
            },
            {
                shorthand: "background-position",
                properties: {
                    multiple: true,
                    types: ["Perc", "Length"],
                    default: ["0 0", "top left", "left top"],
                    keywords: ["top", "left", "center", "bottom", "right"],
                    // a keyword is mapped on its axis: `top` is `50% 0`, `left top` is `0 0`. the values of a position
                    // of two values are mapped one by one: `left 5%` is `0 5%`
                    mapping: {
                        left: "0",
                        right: "100%",
                        center: "50%",
                        top: "50% 0",
                        bottom: "50% 100%",
                        "0%": "0",
                        "left top": "0 0",
                        "top left": "0 0",
                        "right top": "100% 0",
                        "top right": "100% 0",
                        "left bottom": "0 100%",
                        "bottom left": "0 100%",
                        "right bottom": "100% 100%",
                        "bottom right": "100% 100%",
                        "center top": "50% 0",
                        "top center": "50% 0",
                        "center bottom": "50% 100%",
                        "bottom center": "50% 100%",
                        "left center": "0",
                        "center left": "0",
                        "right center": "100%",
                        "center right": "100%",
                        "center center": "50%",
                        "50% 50%": "50%",
                        "0 50%": "0",
                        "100% 50%": "100%",
                    },
                    constraints: {
                        mapping: {
                            max: 2,
                        },
                    },
                },
            },
            {
                shorthand: "background-size",
                properties: {
                    multiple: true,
                    previous: "background-position",
                    prefix: { typ: "Literal", val: "/" },
                    types: ["Perc", "Length"],
                    default: ["auto", "auto auto"],
                    keywords: ["auto", "cover", "contain"],
                    mapping: {
                        "auto auto": "auto",
                    },
                },
            },
        ],
    ],
    [
        {
            // `<mask-layer>#`: the first longhand sets the number of layers
            shorthand: "mask",
            pattern: "mask-image mask-mode mask-composite mask-origin mask-clip mask-repeat mask-position mask-size",
            keywords: ["none"],
            default: ["0 0", "none", "auto", "repeat", "border-box", "add", "match-source"],
            multiple: true,
            set: {
                "mask-origin": ["mask-clip"],
            },
            separator: { typ: "Comma" },
        },
        [
            {
                shorthand: "mask-image",
                properties: {
                    types: ["UrlFunc", "ImageFunc"],
                    default: ["none"],
                    keywords: ["none"],
                },
            },
            {
                shorthand: "mask-position",
                properties: {
                    multiple: true,
                    types: ["Perc", "Length"],
                    default: ["0 0", "top left", "left top"],
                    keywords: ["top", "left", "center", "bottom", "right"],
                    // see background-position
                    mapping: {
                        left: "0",
                        right: "100%",
                        center: "50%",
                        top: "50% 0",
                        bottom: "50% 100%",
                        "0%": "0",
                        "left top": "0 0",
                        "top left": "0 0",
                        "right top": "100% 0",
                        "top right": "100% 0",
                        "left bottom": "0 100%",
                        "bottom left": "0 100%",
                        "right bottom": "100% 100%",
                        "bottom right": "100% 100%",
                        "center top": "50% 0",
                        "top center": "50% 0",
                        "center bottom": "50% 100%",
                        "bottom center": "50% 100%",
                        "left center": "0",
                        "center left": "0",
                        "right center": "100%",
                        "center right": "100%",
                        "center center": "50%",
                        "50% 50%": "50%",
                        "0 50%": "0",
                        "100% 50%": "100%",
                    },
                    constraints: {
                        mapping: {
                            max: 2,
                        },
                    },
                },
            },
            {
                shorthand: "mask-size",
                properties: {
                    multiple: true,
                    previous: "mask-position",
                    prefix: { typ: "Literal", val: "/" },
                    types: ["Perc", "Length"],
                    default: ["auto", "auto auto"],
                    keywords: ["auto", "cover", "contain"],
                    mapping: {
                        "auto auto": "auto",
                    },
                },
            },
            {
                shorthand: "mask-repeat",
                properties: {
                    types: [],
                    default: ["repeat"],
                    multiple: true,
                    keywords: ["repeat-x", "repeat-y", "repeat-block", "repeat-inline", "repeat", "space", "round", "no-repeat"],
                    mapping: {
                        "repeat no-repeat": "repeat-x",
                        "no-repeat repeat": "repeat-y",
                        "repeat repeat": "repeat",
                        "space space": "space",
                        "round round": "round",
                        "no-repeat no-repeat": "no-repeat",
                    },
                },
            },
            {
                shorthand: "mask-origin",
                properties: {
                    types: [],
                    default: ["border-box"],
                    keywords: [
                        "content-box",
                        "padding-box",
                        "border-box",
                        "margin-box",
                        "half-border-box",
                        "fill-box",
                        "stroke-box",
                        "view-box",
                    ],
                },
            },
            {
                shorthand: "mask-clip",
                properties: {
                    types: [],
                    default: ["border-box"],
                    keywords: [
                        "content-box",
                        "padding-box",
                        "border-box",
                        "margin-box",
                        "half-border-box",
                        "fill-box",
                        "stroke-box",
                        "view-box",
                        "no-clip",
                    ],
                },
            },
            {
                shorthand: "mask-composite",
                properties: {
                    types: [],
                    default: ["add"],
                    keywords: ["add", "subtract", "intersect", "exclude"],
                },
            },
            {
                shorthand: "mask-mode",
                properties: {
                    types: [],
                    default: ["match-source"],
                    keywords: ["alpha", "luminance", "match-source"],
                },
            },
        ],
    ],
    [
        {
            shorthand: "grid-area",
            pattern: "grid-row-start grid-column-start grid-row-end grid-column-end",
            // the start and the end lines: an end line `span 1` is `auto`
            spans: [
                ["grid-row-start", "grid-row-end"],
                ["grid-column-start", "grid-column-end"],
            ],
            keywords: ["auto"],
            default: ["auto"],
            multiple: false,
            separator: { typ: "Literal", val: "/" },
            mapping: {
                "auto/auto": "auto",
                "auto/auto/auto": "auto",
                "auto/auto/auto/auto": "auto",
            },
        },
        [
            {
                shorthand: "grid-row-start",
                properties: {
                    map: "grid-area",
                    shorthand: "grid-row",
                    multiple: true,
                    types: ["Iden", "Number"],
                    default: ["auto"],
                    keywords: ["auto"],
                },
            },
            {
                shorthand: "grid-column-start",
                properties: {
                    map: "grid-area",
                    shorthand: "grid-column",
                    // the value of an omitted line
                    implied: "grid-row-start",
                    multiple: true,
                    types: ["Iden", "Number"],
                    prefix: { typ: "Literal", val: "/" },
                    default: ["auto"],
                    keywords: ["auto"],
                },
            },
            {
                shorthand: "grid-row-end",
                properties: {
                    map: "grid-area",
                    shorthand: "grid-row",
                    // the value of an omitted line
                    implied: "grid-row-start",
                    multiple: true,
                    types: ["Iden", "Number"],
                    prefix: { typ: "Literal", val: "/" },
                    default: ["auto"],
                    keywords: ["auto"],
                },
            },
            {
                shorthand: "grid-column-end",
                properties: {
                    map: "grid-area",
                    shorthand: "grid-column",
                    // the value of an omitted line
                    implied: "grid-column-start",
                    multiple: true,
                    types: ["Iden", "Number"],
                    prefix: { typ: "Literal", val: "/" },
                    default: ["auto"],
                    keywords: ["auto"],
                },
            },
        ],
    ],
    [
        {
            shorthand: "grid-row",
            map: "grid-area",
            pattern: "grid-row-start grid-row-end",
            spans: [["grid-row-start", "grid-row-end"]],
            types: ["Iden", "Number"],
            keywords: ["auto"],
            default: ["auto"],
            multiple: false,
            mapping: {
                "auto auto": "auto",
                "auto / auto": "auto",
            },
        },
        [
            {
                shorthand: "grid-row-start",
                properties: {
                    map: "grid-area",
                    types: ["Iden", "Number"],
                    default: ["auto"],
                    multiple: true,
                    keywords: ["auto"],
                },
            },
            {
                shorthand: "grid-row-end",
                properties: {
                    map: "grid-area",
                    // the value of an omitted line
                    implied: "grid-row-start",
                    types: ["Iden", "Number"],
                    default: ["auto"],
                    prefix: { typ: "Literal", val: "/" },
                    multiple: true,
                    keywords: ["auto"],
                },
            },
        ],
    ],
    [
        {
            shorthand: "grid-column",
            map: "grid-area",
            pattern: "grid-column-start grid-column-end",
            spans: [["grid-column-start", "grid-column-end"]],
            types: ["Iden", "Number"],
            keywords: ["auto"],
            default: ["auto"],
            multiple: false,
            mapping: {
                "auto / auto": "auto",
            },
        },
        [
            {
                shorthand: "grid-column-start",
                properties: {
                    map: "grid-area",
                    types: ["Iden", "Number"],
                    default: ["auto"],
                    multiple: true,
                    keywords: ["auto"],
                },
            },
            {
                shorthand: "grid-column-end",
                properties: {
                    map: "grid-area",
                    // the value of an omitted line
                    implied: "grid-column-start",
                    types: ["Iden", "Number"],
                    default: ["auto"],
                    multiple: true,
                    prefix: { typ: "Literal", val: "/" },
                    keywords: ["auto"],
                },
            },
        ],
    ],
    [
        {
            // `<'grid-template'> | <'grid-template-rows'> / [ auto-flow && dense? ] <'grid-auto-columns'>? | [
            // auto-flow && dense? ] <'grid-auto-rows'>? / <'grid-template-columns'>`. grid-template is a shorthand with
            // its own definition merged into grid, like grid-row in grid-area: its longhands are longhands of grid. the
            // values of grid are the values of grid-template when the implicit grid is its initial value: the other
            // values of grid-auto-rows, grid-auto-columns and grid-auto-flow are not matched, `grid: auto-flow / 1fr` is
            // kept as it is written
            shorthand: "grid",
            pattern:
                "grid-template-areas grid-template-rows grid-template-columns grid-auto-rows grid-auto-columns grid-auto-flow",
            keywords: ["none"],
            default: ["none"],
            multiple: false,
            mapping: {
                "none / none": "none",
            },
        },
        [
            {
                shorthand: "grid-template-areas",
                properties: {
                    map: "grid",
                    shorthand: "grid-template",
                    types: ["String"],
                    default: ["none"],
                    multiple: true,
                    keepDefault: true,
                    keywords: ["none"],
                },
            },
            {
                shorthand: "grid-template-rows",
                properties: {
                    map: "grid",
                    shorthand: "grid-template",
                    // a track list: the line names (`[a b]`, LineNames), the sizes, minmax(), repeat() and fit-content()
                    types: ["Perc", "Length", "Flex", "LineNames"],
                    default: ["none"],
                    // the rows are written before the columns: `none / 1fr` is not `/ 1fr`
                    keepDefault: true,
                    multiple: true,
                    keywords: [
                        "none", "auto", "subgrid", "masonry", "auto-fit", "auto-fill", "min-content", "max-content",
                    ],
                    // the size of a row follows its string: `'a' 10px 'b' 20px`. repeat() is not a size of a row
                    interleave: { with: "grid-template-areas", exclude: ["repeat"] },
                },
            },
            {
                shorthand: "grid-template-columns",
                properties: {
                    map: "grid",
                    shorthand: "grid-template",
                    types: ["Length", "Flex", "Perc", "Iden", "LineNames"],
                    default: ["none"],
                    keepDefault: true,
                    // the columns follow the rows: `1fr / 2fr`
                    previous: "grid-template-rows",
                    prefix: { typ: "Literal", val: "/" },
                    multiple: true,
                    keywords: ["none", "auto", "subgrid"],
                },
            },
            {
                shorthand: "grid-auto-rows",
                properties: {
                    // `auto` is a track size of the template: `grid: repeat(2, 1fr) / auto`
                    types: [],
                    default: ["auto"],
                    keywords: [],
                },
            },
            {
                shorthand: "grid-auto-columns",
                properties: {
                    // `auto` is a track size of the template: `grid: repeat(2, 1fr) / auto`
                    types: [],
                    default: ["auto"],
                    keywords: [],
                },
            },
            {
                shorthand: "grid-auto-flow",
                properties: {
                    types: [],
                    default: ["row"],
                    keywords: ["row"],
                },
            },
        ],
    ],
    [
        {
            // `none | [ <'grid-template-rows'> / <'grid-template-columns'> ] | [ <line-names>? <string> <track-size>?
            // <line-names>? ]+ [ / <explicit-track-list> ]?`. merged into grid, like grid-row in grid-area
            shorthand: "grid-template",
            map: "grid",
            pattern: "grid-template-areas grid-template-rows grid-template-columns",
            keywords: ["none"],
            default: ["none"],
            multiple: false,
        },
        [
            {
                shorthand: "grid-template-areas",
                properties: {
                    map: "grid",
                    shorthand: "grid-template",
                    types: ["String"],
                    default: ["none"],
                    multiple: true,
                    keepDefault: true,
                    keywords: ["none"],
                },
            },
            {
                shorthand: "grid-template-rows",
                properties: {
                    map: "grid",
                    shorthand: "grid-template",
                    // a track list: the line names (`[a b]`, LineNames), the sizes, minmax(), repeat() and fit-content()
                    types: ["Perc", "Length", "Flex", "LineNames"],
                    default: ["none"],
                    // the rows are written before the columns: `none / 1fr` is not `/ 1fr`
                    keepDefault: true,
                    multiple: true,
                    keywords: [
                        "none", "auto", "subgrid", "masonry", "auto-fit", "auto-fill", "min-content", "max-content",
                    ],
                    // the size of a row follows its string: `'a' 10px 'b' 20px`. repeat() is not a size of a row
                    interleave: { with: "grid-template-areas", exclude: ["repeat"] },
                },
            },
            {
                shorthand: "grid-template-columns",
                properties: {
                    map: "grid",
                    shorthand: "grid-template",
                    types: ["Length", "Flex", "Perc", "Iden", "LineNames"],
                    default: ["none"],
                    keepDefault: true,
                    // the columns follow the rows: `1fr / 2fr`
                    previous: "grid-template-rows",
                    prefix: { typ: "Literal", val: "/" },
                    multiple: true,
                    keywords: ["none", "auto", "subgrid"],
                },
            },
        ],
    ],
    // @ts-ignore
]).reduce(
    // @ts-expect-error
    (acc: ShorthandMapType, data: ShorthandMapType[]) => Object.assign(acc, createMap(...data)),
    <ShorthandMapType>{},
);

// the shorthands of the properties of a shorthand that have no definition are merged into the shorthand:
// `border-block-start` into `border-block`. the shorthands with their own definition (`grid-row`) are merged by their
// definition
for (const definition of Object.values(map)) {
    // @ts-ignore
    for (const property of Object.values(definition.properties ?? {}) as PropertyMapType[]) {
        // @ts-ignore
        if (property.shorthand != null && map[property.shorthand] == null) {
            // @ts-ignore
            map[property.shorthand] = { map: definition.map ?? definition.shorthand, shorthand: definition.shorthand };
        }
    }
}

/**
 * the property sets: the shorthands whose longhands are the same property for different sides or axes (`margin`,
 * `padding`, `gap`, `border-width`), handled by PropertySet (src/parser/declaration/set.ts). the json `properties` key
 * contains two kinds of entries:
 * - the definition of a shorthand, by shorthand name: its longhands in order, the token types and keywords of the
 *   values, whether the values are a list and their separator, `remapUnits` (the longhands share their syntax)
 * - a longhand, by name: `{shorthand}`, the shorthand it belongs to, and `map` when the set is itself a longhand of a
 *   mapped shorthand (`border-width` in `border`)
 *
 * PropertyList.add() routes the declarations of these properties to the PropertySet of their group
 */
export const properties: PropertySetType = [
    {
        shorthand: "gap",
        properties: ["row-gap", "column-gap"],
        types: ["Length", "Perc"],
        multiple: false,
        separator: null,
        keywords: ["normal"],
    },
    {
        shorthand: "inset",
        properties: ["top", "right", "bottom", "left"],
        types: ["Length", "Perc"],
        multiple: false,
        separator: null,
        keywords: ["auto"],
    },
    {
        shorthand: "margin",
        properties: ["margin-top", "margin-right", "margin-bottom", "margin-left"],
        types: ["Length", "Perc"],
        multiple: false,
        separator: null,
        keywords: ["auto"],
    },
    {
        // a value sets both properties: `overflow: auto` is `overflow-x: auto; overflow-y: auto`
        shorthand: "overflow",
        properties: ["overflow-x", "overflow-y"],
        types: [],
        multiple: false,
        separator: null,
        keywords: ["auto", "visible", "hidden", "clip", "scroll"],
    },
    {
        // a value sets both properties: `overscroll-behavior: contain` is `overscroll-behavior-x: contain;
        // overscroll-behavior-y: contain`
        shorthand: "overscroll-behavior",
        properties: ["overscroll-behavior-x", "overscroll-behavior-y"],
        types: [],
        multiple: false,
        separator: null,
        keywords: ["auto", "contain", "none"],
    },
    {
        // `[ auto? [ none | <length [0,∞]> ] ]{1,2}`: `auto` is a modifier of the value of each side
        shorthand: "contain-intrinsic-size",
        properties: ["contain-intrinsic-width", "contain-intrinsic-height"],
        types: ["Length"],
        multiple: false,
        separator: null,
        keywords: ["none"],
        modifiers: ["auto"],
    },
    {
        shorthand: "margin-inline",
        properties: ["margin-inline-start", "margin-inline-end"],
        types: ["Length", "Perc"],
        multiple: false,
        separator: null,
        keywords: ["auto"],
    },
    {
        shorthand: "margin-block",
        properties: ["margin-block-start", "margin-block-end"],
        types: ["Length", "Perc"],
        multiple: false,
        separator: null,
        keywords: ["auto"],
    },
    {
        shorthand: "padding",
        properties: ["padding-top", "padding-right", "padding-bottom", "padding-left"],
        types: ["Length", "Perc"],
        // multiple: false,
        // separator:null ,
        keywords: [],
    },
    {
        shorthand: "padding-inline",
        properties: ["padding-inline-start", "padding-inline-end"],
        types: ["Length", "Perc"],
        // multiple: false,
        // separator:null ,
        keywords: [],
    },
    {
        shorthand: "padding-block",
        properties: ["padding-block-start", "padding-block-end"],
        types: ["Length", "Perc"],
        // multiple: false,
        // separator:null ,
        keywords: [],
    },
    {
        shorthand: "scroll-margin",
        properties: ["scroll-margin-top", "scroll-margin-right", "scroll-margin-bottom", "scroll-margin-left"],
        types: ["Length", "Perc"],
        default: ["0"],
        // multiple: false,
        // separator:null ,
        keywords: ["auto"],
    },
    {
        shorthand: "scroll-padding",
        properties: ["scroll-padding-top", "scroll-padding-right", "scroll-padding-bottom", "scroll-padding-left"],
        types: ["Length", "Perc"],
        // multiple: false,
        // separator:null ,
        keywords: ["auto"],
    },
    {
        shorthand: "scroll-margin-block",
        properties: ["scroll-margin-block-start", "scroll-margin-block-end"],
        types: ["Length"],
        keywords: [],
    },
    {
        shorthand: "scroll-margin-inline",
        properties: ["scroll-margin-inline-start", "scroll-margin-inline-end"],
        types: ["Length"],
        keywords: [],
    },
    {
        shorthand: "scroll-padding-block",
        properties: ["scroll-padding-block-start", "scroll-padding-block-end"],
        types: ["Length", "Perc"],
        keywords: ["auto"],
    },
    {
        shorthand: "scroll-padding-inline",
        properties: ["scroll-padding-inline-start", "scroll-padding-inline-end"],
        types: ["Length", "Perc"],
        keywords: ["auto"],
    },
    {
        // `[ auto | <length-percentage> ]{1,2}#`, merged into view-timeline like border-width into border: the end inset
        // is the start inset when it is omitted, `view-timeline-inset: 10px 10px` is `view-timeline-inset: 10px`. each
        // item of the list is minified. the property has no longhands, the names of the start and the end insets are
        // internal
        shorthand: "view-timeline-inset",
        map: "view-timeline",
        properties: ["view-timeline-inset-start", "view-timeline-inset-end"],
        types: ["Length", "Perc"],
        multiple: true,
        separator: {
            typ: "Comma",
        },
        default: ["auto", "auto auto"],
        keywords: ["auto"],
    },
    {
        shorthand: "inset-block",
        properties: ["inset-block-start", "inset-block-end"],
        types: ["Length", "Perc"],
        keywords: ["auto"],
    },
    {
        shorthand: "inset-inline",
        properties: ["inset-inline-start", "inset-inline-end"],
        types: ["Length", "Perc"],
        keywords: ["auto"],
    },
    {
        shorthand: "border-radius",
        properties: [
            "border-top-left-radius",
            "border-top-right-radius",
            "border-bottom-right-radius",
            "border-bottom-left-radius",
        ],
        types: ["Length", "Perc"],
        multiple: true,
        separator: {
            typ: "Literal",
            val: "/",
        },
        keywords: [],
    },
    {
        shorthand: "border-width",
        map: "border",
        properties: ["border-top-width", "border-right-width", "border-bottom-width", "border-left-width"],
        types: ["Length", "Perc"],
        // multiple: false,
        // separator: null,
        default: ["medium"],
        keywords: ["thin", "medium", "thick"],
    },
    {
        shorthand: "border-style",
        map: "border",
        properties: ["border-top-style", "border-right-style", "border-bottom-style", "border-left-style"],
        types: [],
        // multiple: false,
        // separator: null,
        default: ["none"],
        keywords: ["none", "hidden", "dotted", "dashed", "solid", "double", "groove", "ridge", "inset", "outset"],
    },
    {
        shorthand: "border-color",
        map: "border",
        properties: ["border-top-color", "border-right-color", "border-bottom-color", "border-left-color"],
        types: ["Color"],
        // multiple: false,
        // separator: null,
        default: ["currentcolor"],
        keywords: [],
    },
    {
        shorthand: "border-block-width",
        map: "border-block",
        properties: ["border-block-start-width", "border-block-end-width"],
        types: ["Length", "Perc"],
        default: ["medium"],
        keywords: ["thin", "medium", "thick"],
    },
    {
        shorthand: "border-block-style",
        map: "border-block",
        properties: ["border-block-start-style", "border-block-end-style"],
        types: [],
        default: ["none"],
        keywords: ["none", "hidden", "dotted", "dashed", "solid", "double", "groove", "ridge", "inset", "outset"],
    },
    {
        shorthand: "border-block-color",
        map: "border-block",
        properties: ["border-block-start-color", "border-block-end-color"],
        types: ["Color"],
        default: ["currentcolor"],
        keywords: [],
    },
    {
        shorthand: "border-inline-width",
        map: "border-inline",
        properties: ["border-inline-start-width", "border-inline-end-width"],
        types: ["Length", "Perc"],
        default: ["medium"],
        keywords: ["thin", "medium", "thick"],
    },
    {
        shorthand: "border-inline-style",
        map: "border-inline",
        properties: ["border-inline-start-style", "border-inline-end-style"],
        types: [],
        default: ["none"],
        keywords: ["none", "hidden", "dotted", "dashed", "solid", "double", "groove", "ridge", "inset", "outset"],
    },
    {
        shorthand: "border-inline-color",
        map: "border-inline",
        properties: ["border-inline-start-color", "border-inline-end-color"],
        types: ["Color"],
        default: ["currentcolor"],
        keywords: [],
    },
    {
        // `<'align-content'> <'justify-content'>?`: an omitted value is the first value, `start` when the first value
        // is a baseline position (`place-content: baseline` is `align-content: baseline; justify-content: start`):
        // `baseline` is not a keyword, a value that contains it is not expanded
        shorthand: "place-content",
        properties: ["align-content", "justify-content"],
        types: [],
        multiple: false,
        separator: null,
        keywords: [
            "end", "left", "start", "right", "normal", "center", "stretch", "flow-end", "flex-end", "flow-start",
            "flex-start", "space-around", "space-evenly", "space-between",
        ],
        // `first baseline`, `safe center`
        modifiers: ["last", "safe", "first", "unsafe"],
    },
    {
        // `<'align-items'> <'justify-items'>?`: an omitted value is the first value. `legacy left` is not merged
        shorthand: "place-items",
        properties: ["align-items", "justify-items"],
        types: [],
        multiple: false,
        separator: null,
        keywords: [
            "end", "left", "start", "right", "normal", "center", "legacy", "stretch", "baseline", "self-end",
            "flow-end", "flex-end", "self-start", "flow-start", "flex-start", "anchor-origin",
        ],
        modifiers: ["last", "safe", "first", "unsafe"],
    },
    {
        // `<'align-self'> <'justify-self'>?`: an omitted value is the first value
        shorthand: "place-self",
        properties: ["align-self", "justify-self"],
        types: [],
        multiple: false,
        separator: null,
        keywords: [
            "end", "auto", "left", "start", "right", "normal", "center", "stretch", "baseline", "self-end", "flow-end",
            "flex-end", "self-start", "flow-start", "flex-start", "anchor-origin", "anchor-center",
        ],
        modifiers: ["last", "safe", "first", "unsafe"],
    },
].reduce(
    (acc: PropertySetType, data) => {
        if (data.map) {
            // console.debug({data});

            // @ts-ignore
            (<PropertyMapType>map[data.map].properties[data.shorthand]).types = data.types;
            // @ts-ignore
            (<PropertyMapType>map[data.map].properties[data.shorthand]).default = data.default;
            // @ts-ignore
            (<PropertyMapType>map[data.map].properties[data.shorthand]).keywords = data.keywords;

            // @ts-ignore
            // (<PropertyMapType>map[data.shorthand]).types = data.types;
            // @ts-ignore
            // (<PropertyMapType>map[data.shorthand]).keywords = data.keywords;
        }

        return Object.assign(acc, createProperties(<ShorthandPropertyType>data));
    },
    <PropertySetType>{},
);

/**
 * the properties that are not a part of any shorthand but whose values have a special handling, by property name,
 * applied by PropertyList.mapValues() (src/parser/declaration/list.ts):
 * - `pattern`: the orders of the values, the values are reordered by the first pattern they match (`transform-origin`)
 * - `mapping`: the keywords replaced by an equivalent value (`transform-origin: left top` is `transform-origin: 0 0`)
 * - `units`: the lengths whose unit has the meaning of another token type (`stroke-width: 2px` is `stroke-width: 2`)
 * - `keepZeroUnit`: the token types whose zero keeps its unit (`["Perc"]`: `0%` is not `0`)
 * - `remapUnits`: the token types whose values are the equivalent values of another token type
 *   (`{"Perc": {"typ": "Number"}}`): a percentage is divided by 100 (`50%` is `.5`), `keepValue` keeps the value
 *   (`{"Perc": {"typ": "Number", "keepValue": true}}`: `50%` is `50`), generated below from
 *   the specifications, applied when the declarations are minified (`opacity: 50%` is `opacity: .5`)
 *
 * the special handling of a longhand of a shorthand belongs to the definition of the longhand in `map`, or to the
 * definition of its set in `properties`
 */
export const property = {
    // a number is a length in px: `stroke-width: 2px` is `stroke-width: 2`
    "stroke-width": {
        units: {
            px: { typ: "Number" },
        },
    },
    "transform-origin": {
        pattern: [
            ["left|center|right", "top|center|bottom", "<length>"],
            ["left|center|right", "top|center|bottom"],
            ["center|left|right|center|top|bottom|<length>"],
        ],
        mapping: {
            center: {
                typ: "Perc",
                val: 50,
            },
            left: {
                typ: "Perc",
                val: 0,
            },
            right: {
                typ: "Perc",
                val: 100,
            },
            top: {
                typ: "Perc",
                val: 0,
            },
            bottom: {
                typ: "Perc",
                val: 100,
            },
        },
    },
} as Record<string, SinglePropertyTypeMapping>;

/**
 * webref property definition
 */
interface WebrefProperty {
    name: string;
    syntax?: string;
    computedValue?: string;
    longhands?: string[];
    resetLonghands?: string[];
    legacyAliasOf?: string;
    logicalPropertyGroup?: string;
}

/**
 * webref type definition
 */
interface WebrefType {
    name: string;
    syntax?: string;
}

const webref: { properties: WebrefProperty[]; types?: WebrefType[] } = JSON.parse(
    /^https?:/.test(webrefUrl)
        ? await fetch(webrefUrl).then((response: Response) => {
              if (!response.ok) {
                  throw new Error(`${webrefUrl}: ${response.status} ${response.statusText}`);
              }

              return response.text();
          })
        : await readFile(webrefUrl, { encoding: "utf-8" }),
);

const definitions: Map<string, WebrefProperty> = new Map(
    webref.properties.map((property: WebrefProperty) => [property.name, property]),
);

// the vendor prefixed aliases: the webref legacy aliases, then the local aliases of the properties
const aliases: Map<string, string> = new Map();

for (const property of webref.properties) {
    if (property.legacyAliasOf != null) {
        aliases.set(property.name, property.legacyAliasOf);
    }
}

for (const [alias, name] of Object.entries(pseudoAliasMap)) {
    if (alias.startsWith("-") && !aliases.has(alias) && !definitions.has(alias) && definitions.has(name)) {
        aliases.set(alias, name);
    }
}

/**
 * the longhands a property sets or resets, expanded recursively: `border` resets `border-image`
 * @param name
 */
function affected(name: string): Set<string> {
    const result: Set<string> = new Set();
    const property: WebrefProperty | undefined = definitions.get(aliases.get(name) ?? name);
    const stack: string[] = [aliases.get(name) ?? name, ...(property?.resetLonghands ?? [])];

    while (stack.length > 0) {
        const current: string = stack.pop() as string;
        const longhands: string[] | undefined = definitions.get(current)?.longhands;

        if (longhands == null || longhands.length === 0) {
            result.add(current);
        } else {
            stack.push(...longhands);
        }
    }

    return result;
}

/**
 * true if two longhands may set the same value: the same property, or a flow-relative (logical) and a physical
 * property of the same logical property group, depending on the writing mode (`margin-block-start` and `margin-top`)
 * @param a
 * @param b
 */
function overlap(a: string, b: string): boolean {
    const logical = (name: string): boolean => /(^|-)(block|inline|start|end)(-|$)/.test(name);
    const group: string | undefined = definitions.get(a)?.logicalPropertyGroup;

    return a === b || (group != null && group === definitions.get(b)?.logicalPropertyGroup && logical(a) !== logical(b));
}

/**
 * the key of the group of declarations a property is merged into: the parent shorthand (`map`), or the shorthand
 * @param name
 */
function groupOf(name: string): string | null {
    // @ts-ignore
    const definition: { map?: string; shorthand: string } | undefined = properties[name] ?? map[name];

    return definition == null ? null : (definition.map ?? definition.shorthand);
}

/**
 * the properties that set or reset a longhand of a group of declarations and that are not in the group, by group: the
 * longhands of the group that follow such a property are not merged with the longhands that precede it. `all`
 * overrides every group
 */
export const overrides: Record<string, string[]> = {};

const members: Map<string, Set<string>> = new Map();

for (const name of new Set([...Object.keys(properties), ...Object.keys(map)])) {
    const group: string | null = groupOf(name);

    if (group != null) {
        if (!members.has(group)) {
            members.set(group, new Set());
        }

        members.get(group)!.add(name);
    }
}

const names: string[] = [...new Set([...definitions.keys(), ...aliases.keys()])].sort();

for (const [group, properties] of members) {
    const longhands: string[] = [...properties].flatMap((property: string) => [...affected(property)]);

    overrides[group] = [
        "all",
        ...names.filter(
            (name: string) =>
                name !== "all" &&
                !properties.has(name) &&
                [...affected(name)].some((value: string) =>
                    longhands.some((longhand: string) => overlap(value, longhand)),
                ),
        ),
    ];
}

/**
 * the longhands set by a standard shorthand, expanded recursively: `border-block` sets `border-block-start-color`, ...
 * a declaration that follows an `!important` declaration is overridden when the `!important` declaration sets every
 * longhand it sets, see PropertyList.addDeclaration(). the longhands that are only reset (`resetLonghands`) are not
 * included: some are defined by drafts that the browsers do not implement (`background` resets
 * `background-blend-mode`). the legacy aliases and the vendor prefixed properties are not expanded: they are
 * fallbacks. `all` is handled separately
 */
export const longhands: Record<string, string[]> = {};

/**
 * the longhands set by a property, expanded recursively, without the longhands that are only reset
 * @param name
 */
function setLonghands(name: string): Set<string> {
    const result: Set<string> = new Set();
    const stack: string[] = [name];

    while (stack.length > 0) {
        const current: string = stack.pop() as string;
        const values: string[] | undefined = definitions.get(current)?.longhands;

        if (values == null || values.length === 0) {
            result.add(current);
        } else {
            stack.push(...values);
        }
    }

    return result;
}

for (const property of webref.properties) {
    if (property.name !== "all" && property.legacyAliasOf == null && !property.name.startsWith("-")) {
        const values: string[] = [...setLonghands(property.name)].sort();

        if (values.length > 1 || values[0] !== property.name) {
            longhands[property.name] = values;
        }
    }
}

// the longhands of the values of a shorthand that webref does not list: the syntax of `view-timeline` includes
// `view-timeline-inset`, webref only lists `view-timeline-name` and `view-timeline-axis`. `view-timeline-name: --a
// !important; view-timeline-axis: x !important; view-timeline: --b 10px` sets `view-timeline-inset`
for (const definition of Object.values(map) as Array<{ shorthand: string; pattern?: string }>) {
    if (definition.pattern == null || !(definition.shorthand in longhands)) {
        continue;
    }

    const values: Set<string> = new Set(longhands[definition.shorthand]);

    for (const property of definition.pattern.split(" ")) {
        for (const longhand of setLonghands(property)) {
            values.add(longhand);
        }
    }

    longhands[definition.shorthand] = [...values].sort();
}

/**
 * the shorthands closed by a property, by property: the shorthand resets the property without setting it. the reset
 * properties are the longhands that the shorthand, or a property of its group, resets (`resetLonghands`: `border`
 * resets `border-image`, `font` resets `font-kerning`), and the properties that set the same values (the vendor
 * prefixed aliases). a closed shorthand is not constructed from the longhands that follow the property, it would reset
 * it: `border-image: url(a.png); border-width: 1px; border-style: solid; border-color: red` is not
 * `border-image: url(a.png); border: 1px solid red`, see PropertyList.add(), PropertyMap.close() and
 * PropertySet.close(). a property that closes a shorthand overrides its group (`overrides`): PropertyList.add() looks
 * it up only for the declarations that close groups
 */
export const resets: Record<string, string[]> = {};

for (const [group, groupMembers] of members) {
    // @ts-ignore
    const definition: { properties?: string[] | Record<string, unknown> } | undefined =
        // @ts-ignore
        map[group] ?? properties[group];

    if (definition == null) {
        continue;
    }

    // the properties of the group and the properties of the shorthand: `grid-template` is a property of `grid`
    const own: Set<string> = new Set([
        ...groupMembers,
        ...(Array.isArray(definition.properties) ? definition.properties : Object.keys(definition.properties ?? {})),
    ]);
    const set: Set<string> = new Set();
    const reset: Set<string> = new Set();

    for (const property of own) {
        const values: Set<string> = setLonghands(aliases.get(property) ?? property);

        // the values of the shorthand are the values of the other properties of the group: the shorthand resets the
        // values that they do not set (`-webkit-mask-box-image` resets `-webkit-mask-box-image-width`)
        if (property !== group) {
            for (const value of values) {
                set.add(value);
            }
        }

        for (const value of affected(property)) {
            if (property === group || !values.has(value)) {
                reset.add(value);
            }
        }
    }

    // the values that a property of the group sets are not reset: `font` sets `font-variant-caps`, a property of its
    // group
    const values: string[] = [...reset].filter((value: string): boolean => !set.has(value));

    if (values.length === 0) {
        continue;
    }

    for (const name of names) {
        if (
            name !== "all" &&
            !own.has(name) &&
            [...affected(name)].some((value: string): boolean =>
                values.some((longhand: string): boolean => overlap(value, longhand)),
            )
        ) {
            (resets[name] ??= []).push(group);
        }
    }
}

/**
 * the types and the properties referenced by a syntax, expanded recursively: `<opacity-value>` is `number`,
 * `percentage`. the ranges are ignored: `<number [0,∞]>` is `number`
 * @param syntax
 * @param visited
 */
function referencedTypes(syntax: string, visited: Set<string> = new Set()): Set<string> {
    const result: Set<string> = new Set();

    for (const [, quoted, type] of syntax.matchAll(/<(?:'([a-z-]+)'|([a-z-]+(?:\(\))?))(?:\s+\[[^\]]*\])?>/g)) {
        const key: string = quoted == null ? type : `'${quoted}'`;

        if (visited.has(key)) {
            continue;
        }

        visited.add(key);
        result.add(key);

        const referenced: string | undefined =
            quoted == null
                ? webrefTypes.get(type)
                : definitions.get(aliases.get(quoted) ?? quoted)?.syntax;

        if (referenced != null) {
            for (const value of referencedTypes(referenced, visited)) {
                result.add(value);
            }
        }
    }

    return result;
}

const webrefTypes: Map<string, string> = new Map(
    (webref.types ?? [])
        .filter((type: WebrefType): boolean => type.syntax != null)
        .map((type: WebrefType): [string, string] => [type.name, type.syntax as string]),
);

/**
 * the computed value of a property: the computed value of the property its syntax is when it has none
 * (`stop-opacity: <'opacity'>`)
 * @param name
 */
function computedValueOf(name: string): string | undefined {
    const definition: WebrefProperty | undefined = definitions.get(aliases.get(name) ?? name);
    const reference: string | undefined = definition?.syntax?.match(/^<'([a-z-]+)'>$/)?.[1];

    return definition?.computedValue ?? (reference == null ? undefined : computedValueOf(reference));
}

// a percentage is the equivalent number for the properties whose syntax accepts a number and a percentage and whose
// computed value is a number, as their specifications define it (webref `computedValue`): `opacity: 50%` is
// `opacity: .5`, `zoom: 150%` is `zoom: 1.5`. `line-height: 150%` is not `line-height: 1.5`: the computed value of a
// percentage is a length, which is inherited, a number is inherited as a factor. the lengths of the computed value
// exclude the property
for (const name of names) {
    const syntax: string | undefined = definitions.get(aliases.get(name) ?? name)?.syntax;
    const computed: string | undefined = computedValueOf(name);

    if (syntax == null || computed == null) {
        continue;
    }

    const types: Set<string> = referencedTypes(syntax);

    if (
        types.has("number") &&
        types.has("percentage") &&
        /\bnumbers?\b|<number>/.test(computed) &&
        // the percentage is converted to a number: `<percentage> converted to the equivalent <number>`
        !/length|percentage/.test(computed.replace(/<percentage>s? converted to [^,.;]*<number>/g, ""))
    ) {
        // the information belongs to the configuration that handles the property: the definition of the longhand in
        // its mapped shorthand (PropertyMap), the property set (PropertySet), `property` for the properties that are
        // not a part of a shorthand (PropertyList)
        // @ts-ignore
        const mapped: { shorthand: string } | undefined = map[name];
        // @ts-ignore
        const set: { shorthand: string } | undefined = properties[name];
        let target: { remapUnits?: Record<string, { typ: string; keepValue?: boolean }> };

        if (mapped != null) {
            if (mapped.shorthand === name) {
                continue;
            }

            // @ts-ignore
            target = map[mapped.shorthand].properties[name];
        } else if (set != null) {
            if (set.shorthand === name) {
                continue;
            }

            // the longhands of a set have the same syntax
            // @ts-ignore
            target = properties[set.shorthand];
        } else {
            // @ts-ignore
            target = property[name] ??= {};
        }

        // the equivalent number of a percentage: `100%` is `1`, the default conversion
        target.remapUnits = { ...target.remapUnits, Perc: { typ: "Number" } };
        info(`>> a percentage is the equivalent number >> ${name}`);
    }
}

// PropertyList.add() looks up the shorthands closed by a property only when the property overrides a group
for (const [name, groups] of Object.entries(resets)) {
    for (const group of groups) {
        if (!overrides[group]?.includes(name)) {
            warn(`>> a property that closes a shorthand does not override its group >> ${name} >> ${group}`);
        }
    }
}

/**
 * the shorthands of a width, a style and a color (`border`, `border-top`, `border-block-start`, `outline`,
 * `column-rule`), with the properties that set their style. `none` is minified into `0`: the shorthand accepts `none`
 * and its width accepts `0`, a border, an outline or a column rule whose style is `none` is not drawn. `none` is
 * kept when a declaration that sets the style overrides it, see PropertyList.minifyNone(): the width would be used,
 * `border-style: solid !important; border: none` has a medium border, `border: 0` has no border
 */
export const zero: Record<string, string[]> = {};

for (const name of names) {
    const values: string[] = [...setLonghands(aliases.get(name) ?? name)];

    if (
        values.length > 1 &&
        values.every((value: string): boolean => /-(width|style|color)$/.test(value)) &&
        values.some((value: string): boolean => value.endsWith("-style")) &&
        values.some((value: string): boolean => value.endsWith("-width"))
    ) {
        const styles: string[] = values.filter((value: string): boolean => value.endsWith("-style"));

        zero[name] = names.filter((other: string): boolean =>
            [...affected(other)].some((value: string): boolean =>
                styles.some((style: string): boolean => overlap(value, style)),
            ),
        );
    }
}

const result = JSON.stringify({ properties, map, property, overrides, resets, longhands, zero });

const outputDirectory = process.env.CSS_DATA_OUTPUT_DIR ?? import.meta.dirname + "/../src/data";
await writeFile(outputDirectory + "/properties.json", result);

console.debug(result);
