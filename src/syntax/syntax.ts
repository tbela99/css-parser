import type { ErrorDescription, Token } from "../@types/index.d.ts";
import { type AstArena, TokenField } from "../ast/arena.ts";
import { StringFlag } from "../ast/strings.ts";
import { isOkLabClose } from "./color/utils/distance.ts";
import { ColorType, EnumAstNodeStatus, EnumToken, WalkerOptionEnum } from "../ast/types.ts";
import { toDegrees } from "../parser/utils/angle.ts";
import { memoize } from "../parser/utils/cache.ts";
import { equalsIgnoreCase, lowercase } from "../parser/utils/text.ts";
import { trimArray } from "../validation/match.ts";
import { splitTokenList } from "../validation/utils/list.ts";
import { getColorSpace } from "./color/utils/colorspace.ts";
import { getColorComponents } from "./color/utils/components.ts";
import {
    checkColorArguments,
    checkColorMixItem,
    ColorStatus,
    hasCheckedArguments,
    hasWildCard,
    invalidColor,
} from "./color/utils/validate.ts";
import {
    anglePrecision,
    colorFuncColorSpace,
    colorPrecision,
    COLORS_NAMES,
    colorsFunc,
    deprecatedSystemColors,
    epsilon,
    isSubstitutionType,
    nonStandardColors,
    systemColors,
} from "./constants.ts";
import { getSyntaxConfig } from "../validation/config.ts";
import { ValueWalker } from "../ast/walk.ts";

// https://www.w3.org/TR/CSS21/syndata.html#syntax
// https://www.w3.org/TR/2021/CRD-css-syntax-3-20211224/#typedef-ident-token

// '\\'
const REVERSE_SOLIDUS = 0x5c;
export const flexUnits: Array<string> = ["fr"];
export const frequencyUnits: Array<string> = ["Hz", "kHz"];
export const timeUnits: Array<string> = ["ms", "s"];
export const angleUnits: Array<string> = ["rad", "turn", "deg", "grad"];
export const resolutionUnits: Array<string> = ["dpi", "dpcm", "dppx", "x"];
export const dimensionUnits: Array<string> = [
    "cap",
    "ch",
    "cm",
    "cqb",
    "cqh",
    "cqi",
    "cqmax",
    "cqmin",
    "cqw",
    "dvb",
    "dvh",
    "dvi",
    "dvmax",
    "dvmin",
    "dvw",
    "em",
    "ex",
    "ic",
    "in",
    "lh",
    "lvb",
    "lvh",
    "lvi",
    "lvmax",
    "lvmin",
    "lvw",
    "mm",
    "pc",
    "pt",
    "px",
    "Q",
    "rcap",
    "rch",
    "rem",
    "rex",
    "ric",
    "rlh",
    "svb",
    "svh",
    "svi",
    "svmax",
    "svmin",
    "svw",
    "vb",
    "vh",
    "vi",
    "vmax",
    "vmin",
    "vw",
];

// https://developer.mozilla.org/en-US/docs/Web/CSS/WebKit_Extensions
// https://developer.mozilla.org/en-US/docs/Web/CSS/Mozilla_Extensions
export const pseudoAliasMap: Record<string, string> = {
    "-moz-center": "center",
    "-webkit-center": "center",
    "-ms-grid-columns": "grid-template-columns",
    "-ms-grid-rows": "grid-template-rows",
    "-ms-grid-row": "grid-row-start",
    "-ms-grid-column": "grid-column-start",
    "-ms-grid-row-align": "align-self",
    "-ms-grid-row-span": "grid-row-end",
    "-ms-grid-column-span": "grid-column-end",
    "-ms-grid-column-align": "justify-self",
    ":-ms-input-placeholder": "::placeholder",
    "::-ms-input-placeholder": "::placeholder",
    ":-moz-any()": ":is",
    "-moz-user-modify": "user-modify",
    "-webkit-match-parent": "match-parent",
    "-moz-background-clip": "background-clip",
    "-moz-background-origin": "background-origin",
    "-ms-input-placeholder": "placeholder",
    ":-webkit-autofill": ":autofill",
    ":-webkit-any()": ":is",
    "::-webkit-input-placeholder": "::placeholder",
    "::-webkit-file-upload-button": "::file-selector-button",
    "::-moz-placeholder": "::placeholder",
    ":-webkit-any-link": ":any-link",
    "-webkit-border-after": "border-block-end",
    "-webkit-border-after-color": "border-block-end-color",
    "-webkit-border-after-style": "border-block-end-style",
    "-webkit-border-after-width": "border-block-end-width",
    "-webkit-border-before": "border-block-start",
    "-webkit-border-before-color": "border-block-start-color",
    "-webkit-border-before-style": "border-block-start-style",
    "-webkit-border-before-width": "border-block-start-width",
    "-webkit-border-end": "border-inline-end",
    "-webkit-border-end-color": "border-inline-end-color",
    "-webkit-border-end-style": "border-inline-end-style",
    "-webkit-border-end-width": "border-inline-end-width",
    "-webkit-border-start": "border-inline-start",
    "-webkit-border-start-color": "border-inline-start-color",
    "-webkit-border-start-style": "border-inline-start-style",
    "-webkit-border-start-width": "border-inline-start-width",
    "-webkit-box-align": "align-items",
    "-webkit-box-direction": "flex-direction",
    "-webkit-box-flex": "flex-grow",
    "-webkit-box-lines": "flex-flow",
    "-webkit-box-ordinal-group": "order",
    "-webkit-box-orient": "flex-direction",
    "-webkit-box-pack": "justify-content",
    "-webkit-column-break-after": "break-after",
    "-webkit-column-break-before": "break-before",
    "-webkit-column-break-inside": "break-inside",
    "-webkit-font-feature-settings": "font-feature-settings",
    "-webkit-hyphenate-character": "hyphenate-character",
    "-webkit-initial-letter": "initial-letter",
    "-webkit-margin-end": "margin-inline-end",
    "-webkit-margin-start": "margin-inline-start",
    "-webkit-padding-after": "padding-block-end",
    "-webkit-padding-before": "padding-block-start",
    "-webkit-padding-end": "padding-inline-end",
    "-webkit-padding-start": "padding-inline-start",
    "-webkit-min-device-pixel-ratio": "min-resolution",
    "-webkit-max-device-pixel-ratio": "max-resolution",
    "-webkit-font-smoothing": "font-smooth",
    "-webkit-line-clamp": "line-clamp",
    ":-webkit-autofill-strong-password": ":autofill",
    ":-webkit-full-page-media": ":fullscreen",
    ":-webkit-full-screen": ":fullscreen",
    ":-webkit-full-screen-ancestor": ":fullscreen",
    ":-webkit-full-screen-document": ":fullscreen",
    ":-webkit-full-screen-controls-hidden": ":fullscreen",
    "-moz-background-inline-policy": "box-decoration-break",
    "-moz-background-size": "background-size",
    "-moz-border-end": "border-inline-end",
    "-moz-border-end-color": "border-inline-end-color",
    "-moz-border-end-style": "border-inline-end-style",
    "-moz-border-end-width": "border-inline-end-width",
    "-moz-border-image": "border-image",
    "-moz-border-start": "border-inline-start",
    "-moz-border-start-color": "border-inline-start-color",
    "-moz-border-start-style": "border-inline-start-style",
    "-moz-border-start-width": "border-inline-start-width",
    "-moz-column-count": "column-count",
    "-moz-column-fill": "column-fill",
    "-moz-column-gap": "column-gap",
    "-moz-column-width": "column-width",
    "-moz-column-rule": "column-rule",
    "-moz-column-rule-width": "column-rule-width",
    "-moz-column-rule-style": "column-rule-style",
    "-moz-column-rule-color": "column-rule-color",
    "-moz-margin-end": "margin-inline-end",
    "-moz-margin-start": "margin-inline-start",
    "-moz-opacity": "opacity",
    "-moz-outline": "outline",
    "-moz-outline-color": "outline-color",
    "-moz-outline-offset": "outline-offset",
    "-moz-outline-style": "outline-style",
    "-moz-outline-width": "outline-width",
    "-moz-padding-end": "padding-inline-end",
    "-moz-padding-start": "padding-inline-start",
    "-moz-tab-size": "tab-size",
    "-moz-text-align-last": "text-align-last",
    "-moz-text-decoration-color": "text-decoration-color",
    "-moz-text-decoration-line": "text-decoration-line",
    "-moz-text-decoration-style": "text-decoration-style",
    "-moz-transition": "transition",
    "-moz-transition-delay": "transition-delay",
    "-moz-transition-duration": "transition-duration",
    "-moz-transition-property": "transition-property",
    "-moz-transition-timing-function": "transition-timing-function",
    "-moz-user-select": "user-select",
    "-moz-initial": "initial",
    "-moz-linear-gradient()": "linear-gradient",
    "-moz-radial-gradient()": "radial-gradient",
    "-moz-element()": "element",
    "-moz-crisp-edges": "crisp-edges",
    "-moz-calc()": "calc",
    "-moz-min-content": "min-content",
    "-moz-fit-content": "fit-content",
    "-moz-max-content": "max-content",
    "-moz-available": "stretch",
    ":-moz-any-link": ":any-link",
    ":-moz-full-screen": ":fullscreen",
    ":-moz-full-screen-ancestor": ":fullscreen",
    ":-moz-placeholder": ":placeholder-shown",
    ":-moz-read-only": ":read-only",
    ":-moz-read-write": ":read-write",
    ":-moz-submit-invalid": ":invalid",
    ":-moz-ui-invalid": ":user-invalid",
    ":-moz-ui-valid": ":user-valid",
    "::-moz-selection": "::selection",
};

// https://developer.mozilla.org/en-US/docs/Web/CSS/WebKit_Extensions
// https://developer.mozilla.org/en-US/docs/Web/CSS/::-webkit-scrollbar
// export const webkitExtensions = new Set([
//     "-webkit-app-region",
//     "-webkit-border-horizontal-spacing",
//     "-webkit-border-vertical-spacing",
//     "-webkit-box-reflect",
//     "-webkit-column-axis",
//     "-webkit-column-progression",
//     "-webkit-cursor-visibility",
//     "-webkit-font-smoothing",
//     "-webkit-hyphenate-limit-after",
//     "-webkit-hyphenate-limit-before",
//     "-webkit-hyphenate-limit-lines",
//     "-webkit-line-align",
//     "-webkit-line-box-contain",
//     "-webkit-line-clamp",
//     "-webkit-line-grid",
//     "-webkit-line-snap",
//     "-webkit-locale",
//     "-webkit-logical-height",
//     "-webkit-logical-width",
//     "-webkit-margin-after",
//     "-webkit-margin-before",
//     "-webkit-mask-box-image-outset",
//     "-webkit-mask-box-image-repeat",
//     "-webkit-mask-box-image-slice",
//     "-webkit-mask-box-image-source",
//     "-webkit-mask-box-image-width",
//     "-webkit-mask-box-image",
//     "-webkit-mask-composite",
//     "-webkit-mask-position-x",
//     "-webkit-mask-position-y",
//     "-webkit-mask-repeat-x",
//     "-webkit-mask-repeat-y",
//     "-webkit-mask-source-type",
//     "-webkit-max-logical-height",
//     "-webkit-max-logical-width",
//     "-webkit-min-logical-height",
//     "-webkit-min-logical-width",
//     "-webkit-nbsp-mode",
//     "-webkit-match-parent",
//     "-webkit-perspective-origin-x",
//     "-webkit-perspective-origin-y",
//     "-webkit-rtl-ordering",
//     "-webkit-tap-highlight-color",
//     "-webkit-text-decoration-skip",
//     "-webkit-text-decorations-in-effect",
//     "-webkit-text-fill-color",
//     "-webkit-text-security",
//     "-webkit-text-stroke-color",
//     "-webkit-text-stroke-width",
//     "-webkit-text-stroke",
//     "-webkit-text-zoom",
//     "-webkit-touch-callout",
//     "-webkit-transform-origin-x",
//     "-webkit-transform-origin-y",
//     "-webkit-transform-origin-z",
//     "-webkit-user-drag",
//     "-webkit-user-modify",
//     "-webkit-border-after",
//     "-webkit-border-after-color",
//     "-webkit-border-after-style",
//     "-webkit-border-after-width",
//     "-webkit-border-before",
//     "-webkit-border-before-color",
//     "-webkit-border-before-style",
//     "-webkit-border-before-width",
//     "-webkit-border-end",
//     "-webkit-border-end-color",
//     "-webkit-border-end-style",
//     "-webkit-border-end-width",
//     "-webkit-border-start",
//     "-webkit-border-start-color",
//     "-webkit-border-start-style",
//     "-webkit-border-start-width",
//     "-webkit-box-align",
//     "-webkit-box-direction",
//     "-webkit-box-flex-group",
//     "-webkit-box-flex",
//     "-webkit-box-lines",
//     "-webkit-box-ordinal-group",
//     "-webkit-box-orient",
//     "-webkit-box-pack",
//     "-webkit-column-break-after",
//     "-webkit-column-break-before",
//     "-webkit-column-break-inside",
//     "-webkit-font-feature-settings",
//     "-webkit-hyphenate-character",
//     "-webkit-initial-letter",
//     "-webkit-margin-end",
//     "-webkit-margin-start",
//     "-webkit-padding-after",
//     "-webkit-padding-before",
//     "-webkit-padding-end",
//     "-webkit-padding-start",
//     "-webkit-fill-available",
//     ":-webkit-animating-full-screen-transition",
//     ":-webkit-any",
//     ":-webkit-any-link",
//     ":-webkit-autofill",
//     ":-webkit-autofill-strong-password",
//     ":-webkit-drag",
//     ":-webkit-full-page-media",
//     ":-webkit-full-screen*",
//     ":-webkit-full-screen-ancestor",
//     ":-webkit-full-screen-document",
//     ":-webkit-full-screen-controls-hidden",
//     "::-webkit-file-upload-button*",
//     "::-webkit-inner-spin-button",
//     "::-webkit-input-placeholder",
//     "::-webkit-meter-bar",
//     "::-webkit-meter-even-less-good-value",
//     "::-webkit-meter-inner-element",
//     "::-webkit-meter-optimum-value",
//     "::-webkit-meter-suboptimum-value",
//     "::-webkit-progress-bar",
//     "::-webkit-progress-inner-element",
//     "::-webkit-progress-value",
//     "::-webkit-search-cancel-button",
//     "::-webkit-search-results-button",
//     "::-webkit-slider-runnable-track",
//     "::-webkit-slider-thumb",
//     "-webkit-animation",
//     "-webkit-device-pixel-ratio",
//     "-webkit-transform-2d",
//     "-webkit-transform-3d",
//     "-webkit-transition",
//     "::-webkit-scrollbar",
//     "::-webkit-scrollbar-button",
//     "::-webkit-scrollbar",
//     "::-webkit-scrollbar-thumb",
//     "::-webkit-scrollbar-track",
//     "::-webkit-scrollbar-track-piece",
//     "::-webkit-scrollbar:vertical",
//     "::-webkit-scrollbar-corner ",
//     "::-webkit-resizer",
//     ":vertical",
//     ":horizontal",
// ]);

// https://developer.mozilla.org/en-US/docs/Web/CSS/Mozilla_Extensions
// export const mozExtensions = new Set([
//     "-moz-box-align",
//     "-moz-box-direction",
//     "-moz-box-flex",
//     "-moz-box-ordinal-group",
//     "-moz-box-orient",
//     "-moz-box-pack",
//     "-moz-float-edge",
//     "-moz-force-broken-image-icon",
//     "-moz-image-region",
//     "-moz-orient",
//     "-moz-osx-font-smoothing",
//     "-moz-user-focus",
//     "-moz-user-input",
//     "-moz-user-modify",
//     "-moz-animation",
//     "-moz-animation-delay",
//     "-moz-animation-direction",
//     "-moz-animation-duration",
//     "-moz-animation-fill-mode",
//     "-moz-animation-iteration-count",
//     "-moz-animation-name",
//     "-moz-animation-play-state",
//     "-moz-animation-timing-function",
//     "-moz-appearance",
//     "-moz-backface-visibility",
//     "-moz-background-clip",
//     "-moz-background-origin",
//     "-moz-background-inline-policy",
//     "-moz-background-size",
//     "-moz-border-end",
//     "-moz-border-end-color",
//     "-moz-border-end-style",
//     "-moz-border-end-width",
//     "-moz-border-image",
//     "-moz-border-start",
//     "-moz-border-start-color",
//     "-moz-border-start-style",
//     "-moz-border-start-width",
//     "-moz-box-sizing",
//     "clip-path",
//     "-moz-column-count",
//     "-moz-column-fill",
//     "-moz-column-gap",
//     "-moz-column-width",
//     "-moz-column-rule",
//     "-moz-column-rule-width",
//     "-moz-column-rule-style",
//     "-moz-column-rule-color",
//     "filter",
//     "-moz-font-feature-settings",
//     "-moz-font-language-override",
//     "-moz-hyphens",
//     "-moz-margin-end",
//     "-moz-margin-start",
//     "mask",
//     "-moz-opacity",
//     "-moz-outline",
//     "-moz-outline-color",
//     "-moz-outline-offset",
//     "-moz-outline-style",
//     "-moz-outline-width",
//     "-moz-padding-end",
//     "-moz-padding-start",
//     "-moz-perspective",
//     "-moz-perspective-origin",
//     "pointer-events",
//     "-moz-tab-size",
//     "-moz-text-align-last",
//     "-moz-text-decoration-color",
//     "-moz-text-decoration-line",
//     "-moz-text-decoration-style",
//     "-moz-text-size-adjust",
//     "-moz-transform",
//     "-moz-transform-origin",
//     "-moz-transform-style",
//     "-moz-transition",
//     "-moz-transition-delay",
//     "-moz-transition-duration",
//     "-moz-transition-property",
//     "-moz-transition-timing-function",
//     "-moz-user-select",
//     "-moz-initial",
//     "-moz-appearance",
//     "-moz-linear-gradient",
//     "-moz-radial-gradient",
//     "-moz-element",
//     "-moz-image-rect",
//     "::-moz-anonymous-block",
//     "::-moz-anonymous-positioned-block",
//     ":-moz-any",
//     ":-moz-any-link",
//     ":-moz-broken",
//     "::-moz-canvas",
//     "::-moz-color-swatch",
//     "::-moz-cell-content",
//     ":-moz-drag-over",
//     ":-moz-first-node",
//     "::-moz-focus-inner",
//     "::-moz-focus-outer",
//     ":-moz-full-screen",
//     ":-moz-full-screen-ancestor",
//     ":-moz-handler-blocked",
//     ":-moz-handler-crashed",
//     ":-moz-handler-disabled",
//     "::-moz-inline-table",
//     ":-moz-last-node",
//     "::-moz-list-bullet",
//     "::-moz-list-number",
//     ":-moz-loading",
//     ":-moz-locale-dir",
//     ":-moz-locale-dir",
//     ":-moz-lwtheme",
//     ":-moz-lwtheme-brighttext",
//     ":-moz-lwtheme-darktext",
//     "::-moz-meter-bar",
//     ":-moz-native-anonymous",
//     ":-moz-only-whitespace",
//     "::-moz-pagebreak",
//     "::-moz-pagecontent",
//     ":-moz-placeholder",
//     "::-moz-placeholder",
//     "::-moz-progress-bar",
//     "::-moz-range-progress",
//     "::-moz-range-thumb",
//     "::-moz-range-track",
//     ":-moz-read-only",
//     ":-moz-read-write",
//     "::-moz-scrolled-canvas",
//     "::-moz-scrolled-content",
//     "::-moz-selection",
//     ":-moz-submit-invalid",
//     ":-moz-suppressed",
//     "::-moz-svg-foreign-content",
//     "::-moz-table",
//     "::-moz-table-cell",
//     "::-moz-table-column",
//     "::-moz-table-column-group",
//     "::-moz-table-outer",
//     "::-moz-table-row",
//     "::-moz-table-row-group",
//     ":-moz-ui-invalid",
//     ":-moz-ui-valid",
//     ":-moz-user-disabled",
//     "::-moz-viewport",
//     "::-moz-viewport-scroll",
//     ":-moz-window-inactive",
//     "-moz-device-pixel-ratio",
//     "-moz-os-version",
//     "-moz-touch-enabled",
//     "-moz-windows-glass",
//     "-moz-alt-content",
// ]);

// renamed standard properties: the legacy name aliases of webref that are not vendor prefixed (see scripts/webref.ts),
// updated manually. the vendor prefixed aliases are not renamed: they use the syntax of the standard property (alias)
export const renamedStandardProperties = new Map([
    ["color-adjust", "print-color-adjust"],
    ["font-stretch", "font-width"],
    ["grid-column-gap", "column-gap"],
    ["grid-gap", "gap"],
    ["grid-row-gap", "row-gap"],
    ["word-wrap", "overflow-wrap"],
]);

/**
 * the units of each dimension, lower case: the units are case-insensitive (`Q`, `Hz`, `kHz`)
 */
const lengthUnitSet: Set<string> = new Set(dimensionUnits.map((unit: string) => unit.toLowerCase()));
const resolutionUnitSet: Set<string> = new Set(resolutionUnits.map((unit: string) => unit.toLowerCase()));
const angleUnitSet: Set<string> = new Set(angleUnits.map((unit: string) => unit.toLowerCase()));
const timeUnitSet: Set<string> = new Set(timeUnits.map((unit: string) => unit.toLowerCase()));
const frequencyUnitSet: Set<string> = new Set(frequencyUnits.map((unit: string) => unit.toLowerCase()));
const flexUnitSet: Set<string> = new Set(flexUnits.map((unit: string) => unit.toLowerCase()));

/**
 * true if the unit is a length unit
 * @param unit
 */
export function isLengthUnit(unit: string): boolean {
    return lengthUnitSet.has(unit.toLowerCase());
}

/**
 * true if the unit is a resolution unit
 * @param unit
 */
export function isResolutionUnit(unit: string): boolean {
    return resolutionUnitSet.has(unit.toLowerCase());
}

/**
 * true if the unit is an angle unit
 * @param unit
 */
export function isAngleUnit(unit: string): boolean {
    return angleUnitSet.has(unit.toLowerCase());
}

/**
 * true if the unit is a time unit
 * @param unit
 */
export function isTimeUnit(unit: string): boolean {
    return timeUnitSet.has(unit.toLowerCase());
}

/**
 * true if the unit is a frequency unit
 * @param unit
 */
export function isFrequencyUnit(unit: string): boolean {
    return frequencyUnitSet.has(unit.toLowerCase());
}

/**
 * true if the unit is a flex unit
 * @param unit
 */
export function isFlexUnit(unit: string): boolean {
    return flexUnitSet.has(unit.toLowerCase());
}

export function isLength(arena: AstArena, dimension: Token): boolean {
    return arena.unit[dimension] !== 0 && isLengthUnit(arena.resolveString(arena.unit[dimension]));
}

export function isResolution(arena: AstArena, dimension: Token): boolean {
    return arena.unit[dimension] !== 0 && isResolutionUnit(arena.resolveString(arena.unit[dimension]));
}

export function isAngle(arena: AstArena, dimension: Token): boolean {
    return arena.unit[dimension] !== 0 && isAngleUnit(arena.resolveString(arena.unit[dimension]));
}

export function isTime(arena: AstArena, dimension: Token): boolean {
    return arena.unit[dimension] !== 0 && isTimeUnit(arena.resolveString(arena.unit[dimension]));
}

export function isFrequency(arena: AstArena, dimension: Token): boolean {
    return arena.unit[dimension] !== 0 && isFrequencyUnit(arena.resolveString(arena.unit[dimension]));
}

/**
 * Reduce color stops
 * @param arena
 * @param stops
 * @returns
 */
export function reduceColorStops(arena: AstArena, stops: Token[]) {
    const parts = splitTokenList(arena, stops);
    const n = parts.length === 1 ? 1 : parts.length - 1;

    let j: number;
    let i: number;
    let k: number = -1;
    let updated: boolean = false;

    for (i = 0; i < parts.length; i++) {
        k++;

        if (parts[i].length !== 3) {
            continue;
        }

        if (i > 0 && isOkLabClose(arena, parts[i - 1][0], parts[i][0])) {
            if (parts[i - 1].length === 1) {
                parts[i - 1].push(
                    arena.createToken(EnumToken.WhitespaceTokenType),
                    arena.createToken(EnumToken.PercentageTokenType, ((k - 1) * 100) / n),
                );
            }

            for (let m = 1; m < parts[i].length; m++) {
                parts[i - 1].push(parts[i][m]);
            }

            parts.splice(i--, 1);
            updated = true;
            continue;
        }

        for (j = 0; j < parts[i].length; j++) {
            const typ: EnumToken = arena.dataTypes[parts[i][j]];

            if (
                (typ === EnumToken.LengthTokenType && 0 === arena.numericValue[parts[i][j]]) ||
                typ === EnumToken.NumberTokenType ||
                typ === EnumToken.PercentageTokenType
            ) {
                if (arena.numericValue[parts[i][j]] === (k * 100) / n) {
                    parts[i].length = j;
                    trimArray(arena, parts[i]);
                    updated = true;
                    break;
                }
            }
        }
    }

    if (updated) {
        stops.length = 0;

        for (j = 0; j < parts.length; j++) {
            if (stops.length > 0) {
                stops.push(arena.createToken(EnumToken.CommaTokenType));
            }

            for (let m = 0; m < parts[j].length; m++) {
                stops.push(parts[j][m]);
            }
        }
    }

    return stops;
}

/**
 * Reduce background-position values.
 * @param arena
 * @param positions
 * @param position
 */
export function reducegradientBackgroundPosition(arena: AstArena, positions: Token[], position: string): void {
    switch (position) {
        case "50%":
        case "50% 50%":
        case "center":
        case "center center":
            positions.length = 0;
            break;
        case "0% 50%":
        case "0 50%":
        case "left":
        case "left center":
        case "center left":
            positions.length = 0;
            positions.push(arena.createToken(EnumToken.PercentageTokenType, 0));
            break;
        case "50% 0%":
        case "50% 0":
        case "top center":
        case "center top":
            positions.length = 0;
            positions.push(arena.createToken(EnumToken.IdenTokenType, "top"));
            break;
        case "bottom center":
        case "center bottom":
        case "bottom":
        case "50% 100%":
            positions.length = 0;
            positions.push(arena.createToken(EnumToken.IdenTokenType, "bottom"));
            break;
        case "right center":
        case "center right":
        case "100% 50%":
        case "right":
            positions.length = 0;
            positions.push(arena.createToken(EnumToken.PercentageTokenType, 100));
            break;
        case "bottom left":
        case "left bottom":
            positions.length = 0;
            positions.push(
                arena.createToken(EnumToken.PercentageTokenType, 0),
                arena.createToken(EnumToken.WhitespaceTokenType),
                arena.createToken(EnumToken.PercentageTokenType, 100),
            );
            break;
        case "bottom right":
        case "right bottom":
            positions.length = 0;
            positions.push(
                arena.createToken(EnumToken.PercentageTokenType, 100),
                arena.createToken(EnumToken.WhitespaceTokenType),
                arena.createToken(EnumToken.PercentageTokenType, 100),
            );
            break;
        case "top left":
        case "left top":
            positions.length = 0;
            positions.push(
                arena.createToken(EnumToken.PercentageTokenType, 0),
                arena.createToken(EnumToken.WhitespaceTokenType),
                arena.createToken(EnumToken.PercentageTokenType, 0),
            );
            break;
        case "top right":
        case "right top":
            positions.length = 0;
            positions.push(
                arena.createToken(EnumToken.PercentageTokenType, 100),
                arena.createToken(EnumToken.WhitespaceTokenType),
                arena.createToken(EnumToken.PercentageTokenType, 0),
            );
            break;
    }
}

/**
 * Reduce conic-gradient color stops
 * @param arena
 * @param stops
 * @returns
 */
export function reduceConicColorStops(arena: AstArena, stops: Token[]): Token[] {
    const parts = splitTokenList(arena, stops);
    const n = parts.length === 1 ? 1 : parts.length - 1;

    let j: number;
    let i: number;
    let k: number = -1;
    let updated: boolean = false;

    for (i = 0; i < parts.length; i++) {
        k++;

        if (parts[i].length !== 3) {
            continue;
        }

        if (i > 0 && isOkLabClose(arena, parts[i - 1][0], parts[i][0])) {
            if (parts[i - 1].length === 1) {
                parts[i - 1].push(
                    arena.createToken(EnumToken.WhitespaceTokenType),
                    arena.createToken(EnumToken.AngleTokenType, ((k - 1) * 100) / n, "deg"),
                );
            }

            for (let m = 1; m < parts[i].length; m++) {
                parts[i - 1].push(parts[i][m]);
            }

            parts.splice(i--, 1);
            updated = true;
            continue;
        }

        for (j = 0; j < parts[i].length; j++) {
            const typ: EnumToken = arena.dataTypes[parts[i][j]];

            if (
                (typ === EnumToken.NumberTokenType && 0 === arena.numericValue[parts[i][j]]) ||
                typ === EnumToken.AngleTokenType
            ) {
                if (arena.numericValue[toDegrees(arena, parts[i][j])] === (k * 360) / n) {
                    parts[i].length = j;
                    trimArray(arena, parts[i]);
                    updated = true;
                    break;
                }
            }
        }
    }

    if (updated) {
        stops.length = 0;

        for (j = 0; j < parts.length; j++) {
            if (stops.length > 0) {
                stops.push(arena.createToken(EnumToken.CommaTokenType));
            }

            for (const token of parts[j]) {
                stops.push(token);
            }
        }
    }

    return stops;
}

/**
 * is rectangular orthogonal colorspace
 * @param arena
 * @param token
 * @returns
 */
export function isRectangularOrthogonalColorspace(arena: AstArena, token: Token): boolean {
    return (
        arena.dataTypes[token] === EnumToken.IdenTokenType &&
        colorFuncColorSpace.some((t) => equalsIgnoreCase(t, arena.resolveString(arena.stringValue[token])))
    );
}

/**
 * Is polar colorspace
 * @param arena
 * @param token
 * @returns
 */
export function isPolarColorspace(arena: AstArena, token: Token): boolean {
    return (
        arena.dataTypes[token] === EnumToken.IdenTokenType &&
        ["hsl", "hwb", "lch", "oklch"].some((t) => equalsIgnoreCase(t, arena.resolveString(arena.stringValue[token])))
    );
}

/**
 * Is ident color
 * @param arena
 * @param token
 * @returns
 */
export function isIdentColor(arena: AstArena, token: Token): boolean {
    return (
        arena.dataTypes[token] === EnumToken.ColorTokenType &&
        arena.colorType[token] !== ColorType.NONE &&
        [ColorType.SYS, ColorType.DPSYS, ColorType.LIT].includes(arena.colorType[token]) &&
        isIdent(arena.resolveString(arena.stringValue[token]))
    );
}

/**
 * true if the identifier is a color: a system color, a named color, `currentcolor` or `transparent`, ignoring the case
 * @param str
 */
export function isColorName(str: string): boolean {
    const val: string = lowercase(str);

    if (systemColors.has(val) || deprecatedSystemColors.has(val) || nonStandardColors.has(val)) {
        return true;
    }

    // named color
    return val in COLORS_NAMES || "currentcolor" === val || "transparent" === val;
}

/**
 * color function arguments without whitespace and comments
 * @param arena
 * @param token
 * @param types accepted token types
 */
function filterChildren(arena: AstArena, token: Token, types: EnumToken[]): Token[] {
    const children: Token[] = [];

    for (let t = arena.firstToken[token]; t !== 0; t = arena.nextSibling[t]) {
        if (types.includes(arena.dataTypes[t])) {
            children.push(t);
        }
    }

    return children;
}

const colorKeywords: string[] = [
    "in",
    "hue",
    "from",
    "alpha",
    "none",
    "shorter",
    "longer",
    "increasing",
    "decreasing",
];

/**
 * true if the token is a valid color that can be converted by {@link convertColor}. a color that is valid but cannot be
 * converted (`rgb(var(--a) 0 0)`, `rgb(from currentcolor r g b)`) is not a color for this function, see
 * {@link isValidColor} and {@link getColorStatus}
 * @param arena
 * @param token
 * @param errors
 */
export function isColor(arena: AstArena, token: Token, errors?: ErrorDescription[]): boolean {
    return getColorStatus(arena, token, errors) === ColorStatus.Convertible;
}

/**
 * true if the token is a valid color, whether it can be converted or not: `rgb(var(--a) 0 0)`, `rgb(from currentcolor
 * r g b)`, see {@link getColorStatus}
 * @param arena
 * @param token
 * @param errors
 */
export function isValidColor(arena: AstArena, token: Token, errors?: ErrorDescription[]): boolean {
    return getColorStatus(arena, token, errors) >= ColorStatus.Valid;
}

/**
 * validate a color:
 * - {@link ColorStatus.Invalid}: the arguments of the color are invalid (see {@link checkColorArguments}): the color
 *   is marked with the flag {@link EnumAstNodeStatus.ValidationFailed}, the declaration that contains it is invalid
 * - {@link ColorStatus.NotColor}: the token is not a color
 * - {@link ColorStatus.Valid}: the color is valid, it cannot be converted: it contains a wildcard function, or it is a
 *   relative color whose origin cannot be converted, see {@link isConvertible}
 * - {@link ColorStatus.Convertible}: the color is valid, it can be converted by {@link convertColor}
 *
 * the arguments of a color are checked when it is parsed (`checkArguments`), the result is kept in the flag
 * {@link EnumAstNodeStatus.ValidationFailed}: the colors created by the library (the result of a conversion,
 * {@link AstArena.fromObject}) write the alpha after the channels without a `/`, their arguments are not checked
 * @param arena
 * @param token
 * @param errors
 * @param checkArguments check the arguments of the color: the color is parsed
 */
export function getColorStatus(
    arena: AstArena,
    token: Token,
    errors?: ErrorDescription[],
    checkArguments: boolean = false,
): ColorStatus {
    const typ: EnumToken = arena.dataTypes[token];

    // var(), env(), if(), attr(), --fn(): the value is substituted
    if (isSubstitutionType(typ)) {
        return ColorStatus.Valid;
    }

    // the arguments of the color are invalid, see checkColorArguments()
    if ((arena.flags[token] & EnumAstNodeStatus.ValidationFailed) !== 0) {
        return ColorStatus.Invalid;
    }

    if (
        checkArguments &&
        (typ === EnumToken.FunctionTokenType ||
            (typ === EnumToken.ColorTokenType &&
                arena.colorType[token] !== ColorType.HEX &&
                arena.colorType[token] !== ColorType.LIT &&
                arena.colorType[token] !== ColorType.SYS &&
                arena.colorType[token] !== ColorType.DPSYS &&
                arena.colorType[token] !== ColorType.NON_STD)) &&
        arena.stringValue[token] !== 0
    ) {
        const name: string = lowercase(arena.resolveString(arena.stringValue[token]));

        // a color that contains an invalid color is invalid: `color-mix(in srgb, red, rgb(1 2))`
        for (let child: Token = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
            if (
                arena.dataTypes[child] === EnumToken.ColorTokenType &&
                (arena.flags[child] & EnumAstNodeStatus.ValidationFailed) !== 0
            ) {
                return (invalidColor(arena, token, `invalid color in ${name}()`, errors), ColorStatus.Invalid);
            }
        }

        // rgb(), rgba(), hsl(), hsla(), hwb(), lab(), lch(), oklab(), oklch(), device-cmyk() and color(): the commas,
        // the number and the type of the arguments. `rgb()` has no argument
        if (
            hasCheckedArguments(name) &&
            !checkColorArguments(arena, token, name, (t: Token) => isValidColor(arena, t), errors)
        ) {
            return ColorStatus.Invalid;
        }

        // the items of color-mix(): a color and an optional percentage
        if (name === "color-mix" && !checkColorMixItems(arena, token, errors)) {
            return ColorStatus.Invalid;
        }
    }

    if (!isColorSyntax(arena, token, errors)) {
        return ColorStatus.NotColor;
    }

    return isConvertible(arena, token) ? ColorStatus.Convertible : ColorStatus.Valid;
}

/**
 * check the items of color-mix(), see {@link checkColorMixItem}. the first item may be the interpolation method
 * (`in srgb`), it is checked by {@link isColorSyntax}
 * @param arena
 * @param token
 * @param errors
 */
function checkColorMixItems(arena: AstArena, token: Token, errors?: ErrorDescription[]): boolean {
    const items: Token[][] = [[]];

    for (let t: Token = arena.firstToken[token]; t !== 0; t = arena.nextSibling[t]) {
        if (arena.dataTypes[t] === EnumToken.CommaTokenType) {
            items.push([]);
        } else if (arena.dataTypes[t] !== EnumToken.WhitespaceTokenType && arena.dataTypes[t] !== EnumToken.CommentTokenType) {
            items[items.length - 1].push(t);
        }
    }

    for (let i = 0; i < items.length; i++) {
        if (
            i === 0 &&
            items[i].length > 0 &&
            arena.dataTypes[items[i][0]] === EnumToken.IdenTokenType &&
            equalsIgnoreCase("in", arena.resolveString(arena.stringValue[items[i][0]]))
        ) {
            continue;
        }

        if (!checkColorMixItem(arena, token, items[i], (t: Token) => isValidColor(arena, t), errors)) {
            return false;
        }
    }

    return true;
}

/**
 * true if a valid color can be converted by {@link convertColor}. a color that contains a wildcard function
 * (`rgb(var(--a) 0 0)`), a relative color whose origin cannot be converted (`rgb(from currentcolor r g b)`), a
 * `color-mix()` whose colors cannot be converted or whose percentage precedes a color, a color in a custom color space
 * (`color(--custom 1 2 3)`) cannot be converted
 * @param arena
 * @param token a valid color, see {@link isColorSyntax}
 */
function isConvertible(arena: AstArena, token: Token): boolean {
    const typ: EnumToken = arena.dataTypes[token];

    // named colors, hex colors, system colors
    if (typ === EnumToken.IdenTokenType || (typ === EnumToken.ColorTokenType && arena.firstToken[token] === 0)) {
        return true;
    }

    if (typ !== EnumToken.ColorTokenType || arena.colorType[token] === ColorType.CUSTOM_COLOR || hasWildCard(arena, token)) {
        return false;
    }

    const children: Token[] = [];

    for (let t: Token = arena.firstToken[token]; t !== 0; t = arena.nextSibling[t]) {
        if (arena.dataTypes[t] !== EnumToken.WhitespaceTokenType && arena.dataTypes[t] !== EnumToken.CommentTokenType) {
            children.push(t);
        }
    }

    const name: string = lowercase(arena.resolveString(arena.stringValue[token]));

    // a custom color space: `color(from red --custom a b c d)`
    if (
        name === "color" &&
        children.some((child: Token) => arena.dataTypes[child] === EnumToken.DashedIdenTokenType)
    ) {
        return false;
    }

    if (name === "light-dark") {
        return children.every(
            (child: Token) => arena.dataTypes[child] === EnumToken.CommaTokenType || isColor(arena, child),
        );
    }

    // rgb(from <color> r g b): the origin is a color that can be converted
    if (
        children.length > 1 &&
        arena.dataTypes[children[0]] === EnumToken.IdenTokenType &&
        equalsIgnoreCase("from", arena.resolveString(arena.stringValue[children[0]]))
    ) {
        return isConvertibleColorArgument(arena, children[1]);
    }

    // the items of color-mix() are a color and an optional percentage that follows it (see colorMix()):
    // `color-mix(in srgb, 10% red, blue)` cannot be converted
    if (name === "color-mix") {
        let item: Token[] = [];

        for (let i = 0; i <= children.length; i++) {
            if (i < children.length && arena.dataTypes[children[i]] !== EnumToken.CommaTokenType) {
                item.push(children[i]);
                continue;
            }

            // the interpolation method
            if (
                !(
                    item.length > 0 &&
                    arena.dataTypes[item[0]] === EnumToken.IdenTokenType &&
                    equalsIgnoreCase("in", arena.resolveString(arena.stringValue[item[0]]))
                ) &&
                !(
                    item.length > 0 &&
                    item.length <= 2 &&
                    isConvertibleColorArgument(arena, item[0]) &&
                    (item.length === 1 ||
                        arena.dataTypes[item[1]] === EnumToken.PercentageTokenType ||
                        (arena.dataTypes[item[1]] === EnumToken.NumberTokenType && arena.numericValue[item[1]] === 0))
                )
            ) {
                return false;
            }

            item = [];
        }
    }

    return true;
}

/**
 * true if a color that is the argument of another color can be converted: the origin of a relative color, a color of
 * `color-mix()`. `currentcolor` and the system colors cannot be converted
 * @param arena
 * @param token
 */
function isConvertibleColorArgument(arena: AstArena, token: Token): boolean {
    return (
        arena.dataTypes[token] === EnumToken.ColorTokenType &&
        arena.colorType[token] !== ColorType.SYS &&
        arena.colorType[token] !== ColorType.DPSYS &&
        arena.colorType[token] !== ColorType.NON_STD &&
        arena.colorType[token] !== ColorType.CUSTOM_COLOR &&
        !equalsIgnoreCase("currentcolor", arena.resolveString(arena.stringValue[token])) &&
        isColor(arena, token)
    );
}

/**
 * the syntax of a color, see {@link getColorStatus}
 * @param arena
 * @param token
 * @param errors
 */
function isColorSyntax(arena: AstArena, token: Token, errors?: ErrorDescription[]): boolean {
    const typ: EnumToken = arena.dataTypes[token];

    if (typ === EnumToken.ColorTokenType) {
        if (arena.colorType[token] !== ColorType.NONE && arena.firstToken[token] === 0) {
            return true;
        }
    }

    if (typ === EnumToken.IdenTokenType) {
        // computed once per string id
        return arena.stringFlag(arena.stringValue[token], StringFlag.Color, isColorName);
    }

    if (typ === EnumToken.FunctionTokenType || typ === EnumToken.ColorTokenType) {
        if (arena.firstToken[token] !== 0) {
            const name: string = arena.resolveString(arena.stringValue[token]);

            if (name === "light-dark") {
                const children: Token[] = filterChildren(arena, token, [
                    EnumToken.IdenTokenType,
                    EnumToken.NumberTokenType,
                    EnumToken.LiteralTokenType,
                    EnumToken.ColorTokenType,
                    EnumToken.FunctionTokenType,
                    EnumToken.PercentageTokenType,
                    EnumToken.WildCardFunctionTokenType,
                    EnumToken.AttrFunctionTokenType,
                    EnumToken.CustomFunctionTokenType,
                ]);

                if (children.length !== 2) {
                    errors?.push({
                        message: "light-dark function must have 2 arguments",
                        node: token,
                        action: "drop",
                    });
                    return false;
                }

                // the arguments are colors: `light-dark(red, none)` is not a color, `none` is not a color channel
                return isValidColor(arena, children[0]) && isValidColor(arena, children[1]);
            }

            // adding numbers and percentages is disallowed
            // https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/color_value/lch#defining_relative_color_output_channel_components:~:text=Adding%20a%20%3Cpercentage%3E%20to%20a%20%3Cnumber%3E%2C%20for%20example%2C%20doesn%27t%20work

            const components = getColorComponents(arena, token);

            if (components !== null) {
                const colorSpace = getColorSpace(arena, token)?.split?.("") as string[] | null;

                // the channel keywords of a custom color space are the components of its color profile:
                // `@color-profile --custom { components: a b c d }`, `color(from red --custom a b c d)`
                if (
                    colorSpace != null &&
                    !components.some((component: Token) => arena.dataTypes[component] === EnumToken.DashedIdenTokenType)
                ) {
                    for (const value of components) {
                        if (arena.dataTypes[value] === EnumToken.IdenTokenType) {
                            const val = arena.resolveString(arena.stringValue[value]).toLowerCase();

                            if (
                                // @ts-expect-error
                                typeof Math[val.toUpperCase()] !== "number" &&
                                !colorKeywords.includes(val) &&
                                !colorsFunc.includes(val) &&
                                !colorSpace.includes(val) &&
                                !colorFuncColorSpace.includes(val)
                            ) {
                                errors?.push({
                                    action: "drop",
                                    message: `Unexpected constant '${val}'`,
                                    node: value,
                                });

                                return false;
                            }
                        } else if (
                            arena.dataTypes[value] === EnumToken.MathFunctionTokenType &&
                            equalsIgnoreCase("calc", arena.resolveString(arena.stringValue[value]))
                        ) {
                            let val: string;
                            // inlined: arena.walkValues(arena.tokens(value))
                            for (const v of new ValueWalker(arena, arena.tokens(value))) {
                                if (arena.dataTypes[v] === EnumToken.IdenTokenType) {
                                    val = arena.resolveString(arena.stringValue[v]).toLowerCase();

                                    if (
                                        // @ts-expect-error
                                        typeof Math[val.toUpperCase()] !== "number" &&
                                        !colorKeywords.includes(val) &&
                                        !colorsFunc.includes(val) &&
                                        !colorSpace.includes(val) &&
                                        !colorFuncColorSpace.includes(val)
                                    ) {
                                        errors?.push({
                                            action: "drop",
                                            message: `Unexpected constant '${val}'`,
                                            node: v,
                                        });

                                        return false;
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // inlined: arena.walkValues(arena.tokens(token), filter)
            for (const value of new ValueWalker(arena, arena.tokens(token), (arena: AstArena, value: Token) =>
                isSubstitutionType(arena.dataTypes[value])
                    ? WalkerOptionEnum.Ignore | WalkerOptionEnum.IgnoreChildren
                    : null,
            )) {
                // the parent of a detached token is the root token
                const parent: Token = arena.getValueParent(value) || token;
                let k: number = 0;
                let l: number;

                let tk: Token = 0;
                let tl: Token = 0;

                if (arena.dataTypes[value] === EnumToken.BinaryExpressionTokenType) {
                    tk = arena.field(value, TokenField.L);
                    tl = arena.field(value, TokenField.R);
                } else if (
                    parent != null &&
                    parent !== token &&
                    arena.dataTypes[parent] === EnumToken.MathFunctionTokenType &&
                    arena.resolveString(arena.stringValue[parent]) === "calc"
                ) {
                    const children: Token[] = arena.tokens(parent);

                    l = k + 1;

                    while (l + 1 < children.length) {
                        const tk = arena.dataTypes[children[l]];
                        if (
                            tk === EnumToken.WhitespaceTokenType ||
                            tk === EnumToken.CommentTokenType ||
                            tk === EnumToken.Add ||
                            tk === EnumToken.Sub ||
                            tk === EnumToken.Div ||
                            tk === EnumToken.Mul
                        ) {
                            l++;
                            continue;
                        }

                        break;
                    }

                    tk = children[k];
                    tl = children[l];
                }

                if (tk !== 0 && tl !== 0 && tk != null && tl != null) {
                    if (
                        (arena.dataTypes[tk] === EnumToken.PercentageTokenType ||
                            arena.dataTypes[tl] === EnumToken.PercentageTokenType) &&
                        arena.dataTypes[tk] !== arena.dataTypes[tl]
                    ) {
                        errors?.push({
                            action: "drop",
                            message: "adding percentage and number is not allowed",
                            node: token,
                        });

                        return false;
                    }
                }
            }

            if (name === "color") {
                const children: Token[] = filterChildren(arena, token, [
                    EnumToken.DashedIdenTokenType,
                    EnumToken.IdenTokenType,
                    EnumToken.NumberTokenType,
                    EnumToken.LiteralTokenType,
                    EnumToken.ColorTokenType,
                    EnumToken.FunctionTokenType,
                    EnumToken.MathFunctionTokenType,
                    EnumToken.PercentageTokenType,
                ]);
                const isRelative: boolean =
                    arena.dataTypes[children[0]] === EnumToken.IdenTokenType &&
                    arena.resolveString(arena.stringValue[children[0]]) === "from";

                let offset = 0;
                if (isRelative) {
                    offset = 2;
                }

                if (offset < children.length && arena.dataTypes[children[offset]] === EnumToken.DashedIdenTokenType) {
                    if (children.length <= offset + 1) {
                        errors?.push({
                            action: "drop",
                            message: `Invalid color`,
                            node: token,
                        });
                        return false;
                    }

                    for (let i = offset + 1; i < children.length; i++) {
                        const childType: EnumToken = arena.dataTypes[children[i]];

                        if (
                            childType === EnumToken.NumberTokenType ||
                            childType === EnumToken.LiteralTokenType ||
                            childType === EnumToken.ColorTokenType ||
                            childType === EnumToken.FunctionTokenType ||
                            childType === EnumToken.MathFunctionTokenType ||
                            childType === EnumToken.PercentageTokenType ||
                            isValidColor(arena, children[i]) ||
                            (childType === EnumToken.IdenTokenType &&
                                // the channel keywords of a relative color in a custom color space are the
                                // components of its color profile
                                (isRelative ||
                                    equalsIgnoreCase("none", arena.resolveString(arena.stringValue[children[i]]))))
                        ) {
                            continue;
                        }

                        return false;
                    }

                    return true;
                }

                if (children.length === 4 || (isRelative && children.length === 6)) {
                    return true;
                }

                return true;
            } else if (name === "color-mix") {
                const children: Token[][] = [[]];

                for (let t = arena.firstToken[token]; t !== 0; t = arena.nextSibling[t]) {
                    if (arena.dataTypes[t] === EnumToken.CommaTokenType) {
                        children.push([]);
                    } else if (
                        ![EnumToken.WhitespaceTokenType, EnumToken.CommentTokenType].includes(arena.dataTypes[t])
                    ) {
                        children[children.length - 1].push(t);
                    }
                }

                let j: number = 0;
                let k: number = 0;

                if (
                    children[j].length > 0 &&
                    arena.dataTypes[children[j][0]] === EnumToken.IdenTokenType &&
                    equalsIgnoreCase("in", arena.resolveString(arena.stringValue[children[j][k]]))
                ) {
                    k++;

                    if (k < children[j].length && arena.dataTypes[children[j][k]] === EnumToken.IdenTokenType) {
                        if (!isRectangularOrthogonalColorspace(arena, children[j][k])) {
                            if (isPolarColorspace(arena, children[j][k++])) {
                                if (k === children[j].length) {
                                } else if (arena.dataTypes[children[j][k]] !== EnumToken.IdenTokenType) {
                                    return false;
                                } else if (equalsIgnoreCase("hue", arena.resolveString(arena.stringValue[children[j][k]]))) {
                                    k++;
                                } else {
                                    switch (arena.resolveString(arena.stringValue[children[j][k]])) {
                                        case "increasing":
                                        case "decreasing":
                                        case "longer":
                                        case "shorter":
                                            k++;
                                            break;
                                        default:
                                            return false;
                                    }

                                    if (
                                        k >= children[j].length ||
                                        arena.dataTypes[children[j][k]] !== EnumToken.IdenTokenType ||
                                        !equalsIgnoreCase("hue", arena.resolveString(arena.stringValue[children[j][k]]))
                                    ) {
                                        return false;
                                    }
                                    k++;
                                }
                            }
                        } else {
                            k++;
                        }
                    }

                    j++;
                }

                return true;
            }

            return true;
        }
    }

    return false;
}

/**
 * parse a color token: set the color type of identifiers and color functions
 * @param arena
 * @param token
 */
export function parseColor(arena: AstArena, token: Token): Token {
    // the arguments of the color are invalid (see isColor()): `rgb(300 0 0 / 2 3)`
    if ((arena.flags[token] & EnumAstNodeStatus.ValidationFailed) !== 0) {
        return token;
    }

    const typ: EnumToken = arena.dataTypes[token];

    if (typ === EnumToken.IdenTokenType) {
        const val: string = arena.resolveString(arena.stringValue[token]).toLowerCase();

        if (nonStandardColors.has(val)) {
            arena.dataTypes[token] = EnumToken.ColorTokenType;
            // inlined: arena.setColorType(token, ColorType.NON_STD)
            arena.colorType[token] = ColorType.NON_STD;
            return token;
        }

        if (systemColors.has(val)) {
            arena.dataTypes[token] = EnumToken.ColorTokenType;
            // inlined: arena.setColorType(token, ColorType.SYS)
            arena.colorType[token] = ColorType.SYS;
            return token;
        }

        if (deprecatedSystemColors.has(val)) {
            arena.dataTypes[token] = EnumToken.ColorTokenType;
            // inlined: arena.setColorType(token, ColorType.DPSYS)
            arena.colorType[token] = ColorType.DPSYS;
            return token;
        }

        if (val in COLORS_NAMES || val === "currentcolor") {
            arena.dataTypes[token] = EnumToken.ColorTokenType;
            // inlined: arena.setStr(token, val)
            arena.stringValue[token] = arena.internString(val);
            // inlined: arena.setColorType(token, ColorType.LIT)
            arena.colorType[token] = ColorType.LIT;
            return token;
        }
    }

    if (typ === EnumToken.ColorTokenType) {
        const val: string = arena.resolveString(arena.stringValue[token]);

        if (arena.colorType[token] === ColorType.NONE && arena.stringValue[token] !== 0) {
            // inlined: arena.setColorType(token, ColorType[val.replaceAll("-", "_").toUpperCase()] ?? 0)
            // @ts-expect-error
            arena.colorType[token] = (ColorType[val.replaceAll("-", "_").toUpperCase()] ?? 0);
        }

        if (arena.firstToken[token] !== 0) {
            const tk: Token | null = arena.findToken(
                token,
                (arena: AstArena, t: Token) =>
                    arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
                    arena.dataTypes[t] !== EnumToken.CommentTokenType,
            );

            if (
                tk != null &&
                arena.dataTypes[tk] === EnumToken.IdenTokenType &&
                arena.resolveString(arena.stringValue[tk]) === "from"
            ) {
                // inlined: arena.setUnitString(token, "rel")
                arena.unit[token] = "rel" == null ? 0 : arena.internString("rel");
            } else if (val === "color-mix" && tk != null && arena.resolveString(arena.stringValue[tk]) === "in") {
                // inlined: arena.setUnitString(token, "mix")
                arena.unit[token] = "mix" == null ? 0 : arena.internString("mix");
            }

            if (val === "color") {
                if (tk != null && EnumToken.DashedIdenTokenType === arena.dataTypes[tk]) {
                    // inlined: arena.setColorType(token, ColorType.CUSTOM_COLOR)
                    arena.colorType[token] = ColorType.CUSTOM_COLOR;
                }
            }
        }
    }

    return token;
}

export function isLetter(codepoint: number): boolean {
    // lowercase
    return (
        (codepoint >= 0x61 && codepoint <= 0x7a) ||
        // uppercase
        (codepoint >= 0x41 && codepoint <= 0x5a)
    );
}

function isNonAscii(codepoint: number): boolean {
    return codepoint >= 0x80;
}

export function isIdentStart(codepoint: number): boolean {
    // _
    return codepoint === 0x5f || isLetter(codepoint) || isNonAscii(codepoint) || codepoint === REVERSE_SOLIDUS;
}

export function isDigit(codepoint: number): boolean {
    return codepoint >= 0x30 && codepoint <= 0x39;
}

export function isIdentCodepoint(codepoint: number): boolean {
    // -
    return codepoint === 0x2d || isDigit(codepoint) || isIdentStart(codepoint);
}

export const isIdent = memoize(function (name: string): boolean {
    const j: number = name.length - 1;
    let i: number = 0;
    let codepoint: number = name.charCodeAt(0) as number;

    // -
    if (codepoint === 0x2d) {
        const nextCodepoint: number = name.charCodeAt(1) as number;

        if (Number.isNaN(nextCodepoint)) {
            return false;
        }

        // if (nextCodepoint == REVERSE_SOLIDUS) {
        //     return name.length > 2 && !isNewLine(name.charCodeAt(2) as number);
        // }

        if (isDigit(nextCodepoint)) {
            return false;
        }

        codepoint = nextCodepoint;
        i = 1;
    }

    if (codepoint !== 0x2d && !isIdentStart(codepoint)) {
        return false;
    }

    if (codepoint === REVERSE_SOLIDUS) {
        if (i + 1 > j) {
            return false;
        }

        codepoint = name.charCodeAt(i + 1) as number;

        // if (!isIdentCodepoint(codepoint)) {
        //     return false;
        // }
        i += String.fromCodePoint(codepoint).length;

        // if (i < j) {
        //     codepoint = name.charCodeAt(i) as number;

        //     if (!isIdentCodepoint(codepoint)) {
        //         return false;
        //     }
        // }
    }

    while (i < j) {
        i += codepoint < 0x80 ? 1 : String.fromCodePoint(codepoint).length;
        codepoint = name.charCodeAt(i) as number;

        if (codepoint === REVERSE_SOLIDUS) {
            i += codepoint < 0x80 ? 1 : String.fromCodePoint(codepoint).length;
            codepoint = name.charCodeAt(i) as number;

            i += codepoint < 0x80 ? 1 : String.fromCodePoint(codepoint).length;

            continue;
        }

        if (codepoint !== 0x2d && !isIdentCodepoint(codepoint)) {
            return false;
        }
    }

    return true;
}) as (name: string) => boolean;

export function isNonPrintable(codepoint: number): boolean {
    // null -> backspace
    return (
        (codepoint >= 0 && codepoint <= 0x8) ||
        // tab
        codepoint === 0xb ||
        // delete
        codepoint === 0x7f ||
        (codepoint >= 0xe && codepoint <= 0x1f)
    );
}

// export function isURLToken(str: string): boolean {
//     let i: number = -1;
//     let c: number;
//
//     while (++i < str.length) {
//         c = str.charCodeAt(i) as number;
//
//         // single quote or double quote or start parenthesis or close parenthesis
//         if (isNonPrintable(c) || c == 0x27 || c == 0x22 || c == 0x28 || c == 0x29) {
//             return false;
//         }
//
//         // valid escape
//         if (c == REVERSE_SOLIDUS) {
//             i++;
//
//             if (i >= str.length) {
//                 return false;
//             }
//
//             c = str.charCodeAt(i) as number;
//
//             // c is not '\n' or '\r' or '\f'
//             if (c == 0x6e || c == 0x72 || c == 0x66) {
//                 return false;
//             }
//
//             continue;
//         }
//
//         // is white space
//         if (c == 0x20 || c == 0x09) {
//             break;
//         }
//     }
//
//     return i == str.length;
// }

export function isPseudo(name: string): boolean {
    return (
        name.charAt(0) === ":" &&
        ((name.endsWith("(") && isIdent(name.charAt(1) === ":" ? name.slice(2, -1) : name.slice(1, -1))) ||
            isIdent(name.charAt(1) === ":" ? name.slice(2) : name.slice(1)))
    );
}

export function isHash(name: string): boolean {
    return name.charAt(0) === "#" && isIdentStart(name.charCodeAt(1));
}

// export const isNumber = memoize(function (name: string): boolean {
//     let codepoint: number = name.charCodeAt(0) as number;
//     let i: number = 0;
//     const j: number = name.length;
//
//     if (j == 1 && !isDigit(codepoint)) {
//         return false;
//     }
//
//     // '+' '-'
//     if ([0x2b, 0x2d].includes(codepoint)) {
//         i++;
//     }
//
//     // consume digits
//     while (i < j) {
//         codepoint = name.charCodeAt(i) as number;
//
//         if (isDigit(codepoint)) {
//             i++;
//             continue;
//         }
//
//         // '.' 'E' 'e'
//         if (codepoint == 0x2e || codepoint == 0x45 || codepoint == 0x65) {
//             break;
//         }
//
//         return false;
//     }
//
//     // '.'
//     if (codepoint == 0x2e) {
//         if (!isDigit(name.charCodeAt(++i) as number)) {
//             return false;
//         }
//     }
//
//     while (i < j) {
//         codepoint = name.charCodeAt(i) as number;
//
//         if (isDigit(codepoint)) {
//             i++;
//             continue;
//         }
//
//         // 'E' 'e'
//         if (codepoint == 0x45 || codepoint == 0x65) {
//             i++;
//             break;
//         }
//
//         return false;
//     }
//
//     // 'E' 'e'
//     if (codepoint == 0x45 || codepoint == 0x65) {
//         // if (i == j) {
//         //     return false;
//         // }
//
//         codepoint = name.charCodeAt(i + 1) as number;
//
//         // '+' '-'
//         // if ([0x2b, 0x2d].includes(codepoint)) {
//         //     i++;
//         // }
//
//         codepoint = name.charCodeAt(i + 1) as number;
//
//         if (!isDigit(codepoint)) {
//             return false;
//         }
//     }
//
//     // while (++i < j) {
//     //     codepoint = name.charCodeAt(i) as number;
//
//     //     if (!isDigit(codepoint)) {
//     //         return false;
//     //     }
//     // }
//
//     return true;
// }) as (name: string) => boolean;

// export function isPercentage(name: string) {
//     return name.endsWith("%") && isNumber(name.slice(0, -1));
// }

export function isFlex(arena: AstArena, dimension: Token): boolean {
    return arena.unit[dimension] !== 0 && isFlexUnit(arena.resolveString(arena.unit[dimension]));
}

export function parseDimension(
    name: string,
): { typ: EnumToken; val: number; unit: string } | null {
    let index: number = name.length;

    while (index--) {
        if (isLetter(name.charCodeAt(index) as number)) {
            continue;
        }

        index++;
        break;
    }

    if (index < 0) {
        return null;
    }

    const unit: string = name.slice(index);

    const dimension = {
        typ: EnumToken.DimensionTokenType,
        val: +name.slice(0, index),
        // @ts-ignore
        unit: getSyntaxConfig().units.find((u) => equalsIgnoreCase(u, unit)) || unit.toLowerCase(),
    };

    if (Number.isNaN(dimension.val)) {
        return null;
    }

    if (isAngleUnit(dimension.unit)) {
        dimension.typ = EnumToken.AngleTokenType;
    } else if (isLengthUnit(dimension.unit)) {
        dimension.typ = EnumToken.LengthTokenType;
    } else if (isTimeUnit(dimension.unit)) {
        dimension.typ = EnumToken.TimeTokenType;
    } else if (isResolutionUnit(dimension.unit)) {
        dimension.typ = EnumToken.ResolutionTokenType;
    } else if (isFrequencyUnit(dimension.unit)) {
        dimension.typ = EnumToken.FrequencyTokenType;
    } else if (isFlexUnit(dimension.unit)) {
        dimension.typ = EnumToken.FlexTokenType;
    }

    return dimension;
}

// export function isHexColor(name: string): boolean {
//     if (name.charAt(0) != "#" || ![4, 5, 7, 9].includes(name.length)) {
//         return false;
//     }
//
//     for (let chr of name.slice(1)) {
//         let codepoint: number = chr.charCodeAt(0) as number;
//
//         if (
//             !isDigit(codepoint) &&
//             // A-F
//             !(codepoint >= 0x41 && codepoint <= 0x46) &&
//             // a-f
//             !(codepoint >= 0x61 && codepoint <= 0x66)
//         ) {
//             return false;
//         }
//     }
//
//     return true;
// }

export function isFunction(name: string): boolean {
    return name.endsWith("(") && isIdent(name.slice(0, -1));
}

// export function isAtKeyword(name: string): boolean {
//     return name.charCodeAt(0) == 0x40 && isIdent(name.slice(1));
// }

export function isNewLine(codepoint: number): boolean {
    // \n \r \f \v
    return (
        codepoint === 0xa ||
        codepoint === 0xb ||
        codepoint === 0xc ||
        codepoint === 0xd ||
        codepoint === 0x2028 ||
        codepoint === 0x2029
    );
}

export function isWhiteSpace(codepoint: number): boolean {
    return (
        codepoint === 0x9 ||
        codepoint === 0x20 ||
        // isNewLine
        codepoint === 0xa ||
        codepoint === 0xb ||
        codepoint === 0xc ||
        codepoint === 0xd ||
        codepoint === 0x2028 ||
        codepoint === 0x2029
    );
}

// export function isValue(token: Token) {
//     if (token == null) {
//         return false;
//     }
//
//     return (
//         token.typ === EnumToken.IdenTokenType ||
//         token.typ === EnumToken.DimensionTokenType ||
//         token.typ === EnumToken.LengthTokenType ||
//         token.typ === EnumToken.AngleTokenType ||
//         token.typ === EnumToken.FlexTokenType ||
//         token.typ === EnumToken.TimeTokenType ||
//         token.typ === EnumToken.ResolutionTokenType ||
//         token.typ === EnumToken.FrequencyTokenType ||
//         token.typ === EnumToken.NumberTokenType ||
//         token.typ === EnumToken.ColorTokenType ||
//         token.typ === EnumToken.FunctionTokenType ||
//         token.typ === EnumToken.UrlFunctionTokenType ||
//         token.typ === EnumToken.GridTemplateFuncTokenType ||
//         token.typ === EnumToken.ImageFunctionTokenType ||
//         token.typ === EnumToken.TimelineFunctionTokenType ||
//         token.typ === EnumToken.TimingFunctionTokenType ||
//         token.typ === EnumToken.MathFunctionTokenType ||
//         token.typ === EnumToken.TransformFunctionTokenType
//     );
// }

// https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics/Values_and_units#absolute_length_units
/**
 * Convert length to px
 * @param value
 * @returns
 */
export function length2Px(arena: AstArena, value: Token): number | null {
    let result: number | null = null;
    const val: number = arena.numericValue[value];

    if (arena.dataTypes[value] === EnumToken.NumberTokenType) {
        result = val;
    } else {
        // the absolute length units: 1in = 2.54cm = 96px. the units are case-insensitive
        switch (arena.resolveString(arena.unit[value])?.toLowerCase()) {
            case "cm":
                result = (val * 96) / 2.54;
                break;
            case "mm":
                result = (val * 96) / 25.4;
                break;
            case "q":
                // 1Q = 1/40cm
                result = (val * 96) / 101.6;
                break;
            case "in":
                result = val * 96;
                break;
            case "pc":
                // 1pc = 1/6in
                result = val * 16;
                break;
            case "pt":
                // 1pt = 1/72in
                result = (val * 4) / 3;
                break;
            case "px":
                result = val;
                break;
        }
    }

    return isNaN(result as number) ? null : result;
}

/**
 * minify number
 * @param val
 */

export function minifyNumber(val: string | number): string {
    if (typeof val !== "number") {
        return minifyNumberValue(val);
    }

    // the same numbers are rendered many times (0, 1, .5, 100, ...): the result only depends on the number
    let result: string | undefined = minifiedNumbers.get(val);

    if (result === undefined) {
        result = minifyNumberValue(val);

        if (minifiedNumbers.size >= minifiedNumbersSize) {
            minifiedNumbers.clear();
        }

        // 0 and -0 share the same key: both are minified to "0"
        minifiedNumbers.set(val, result);
    }

    return result;
}

/**
 * minified numbers, see {@link minifyNumber}
 */
const minifiedNumbers: Map<number, string> = new Map();

/**
 * maximum number of minified numbers kept
 */
const minifiedNumbersSize: number = 4096;

/**
 * 10 ** colorPrecision, see {@link toPrecisionValue}
 */
const colorPrecisionFactor: number = Math.pow(10, colorPrecision);

/**
 * minify a number, see {@link minifyNumber}
 * @param val
 */
function minifyNumberValue(val: string | number): string {
    val = String(toPrecisionValue(val));

    if (val === "0") {
        return "0";
    }

    const chr: string = val.charAt(0);

    if (chr === "-") {
        const slice: string = val.slice(0, 2);

        if (slice === "-0") {
            return val.length === 2 ? "0" : "-" + val.slice(2);
        }
    }

    if (chr === "0") {
        return val.slice(1);
    }

    return val;
}

export function toPrecisionValue(value: number | string, precision: number = colorPrecision): number {
    const div: number = precision === colorPrecision ? colorPrecisionFactor : Math.pow(10, precision);
    // @ts-ignore
    value = Math.round(value * div) / div;

    return Math.abs(value) < epsilon ? 0 : value;
}

export function toPrecisionAngle(
    angle: number,
    precision: number = anglePrecision,
    correctValue: boolean = true,
): number {
    angle = toPrecisionValue(angle, precision);

    if (correctValue && Math.abs(angle) >= 360) {
        angle %= 360;
    }

    if (correctValue && angle < 0) {
        angle += 360;
    }

    return angle;
}
