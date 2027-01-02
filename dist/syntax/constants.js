/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { ColorType, EnumToken } from '../ast/types.js';
import config from '../data/validation.json.js';
import constants from '../data/constants.json.js';

/**
 * key of the position of a validation token in the syntax, see {@link ValidationToken}
 */
const LOC = Symbol.for("loc");
/**
 * the units of the validation data, in their canonical spelling (`Hz`, `Q`, `dB`)
 */
const validationUnits = config.units;
/**
 * the vendor prefixed linear gradients
 */
const regMatchLinearGradient = /^-((webkit)|o|moz)(-repeating)?-linear-gradient$/i;
/**
 * the vendor prefixed radial gradients
 */
const regMatchRadialGradient = /^-((webkit)|o|moz)(-repeating)?-radial-gradient$/i;
/**
 * the tokens `<` and `<=`
 */
const mFLT = new Set([EnumToken.LtTokenType, EnumToken.LteTokenType]);
/**
 * the tokens `>` and `>=`
 */
const mFGT = new Set([EnumToken.GtTokenType, EnumToken.GteTokenType]);
/**
 * the operator of a symbol in a calculation: `*` and `+`
 */
const tokensMap = new Map([
    [EnumToken.Star, EnumToken.Mul],
    [EnumToken.Plus, EnumToken.Add],
]);
/**
 * a url, with or without quotes, that does not require its quotes
 */
const urlTokenMatcher = /^(["']?)[a-zA-Z0-9_/.-][a-zA-Z0-9_/:.#?-]+(\1)$/;
/**
 * the function token type of each function definition token type: `FunctionTokenDefType` (`foo(`) is
 * `FunctionTokenType` (`foo()`)
 */
const tokensfuncDefMap = new Map([
    [EnumToken.FunctionTokenDefType, EnumToken.FunctionTokenType],
    [EnumToken.ColorFunctionTokenDefType, EnumToken.ColorTokenType],
    [EnumToken.UrlFunctionTokenDefType, EnumToken.UrlFunctionTokenType],
    [EnumToken.MathFunctionTokenDefType, EnumToken.MathFunctionTokenType],
    [EnumToken.ImageFunctionTokenDefType, EnumToken.ImageFunctionTokenType],
    [EnumToken.TimingFunctionTokenDefType, EnumToken.TimingFunctionTokenType],
    [EnumToken.CustomFunctionTokenDefType, EnumToken.CustomFunctionTokenType],
    [EnumToken.WildCardFunctionTokenDefType, EnumToken.WildCardFunctionTokenType],
    [EnumToken.AttrFunctionTokenDefType, EnumToken.AttrFunctionTokenType],
    [EnumToken.TimelineFunctionTokenDefType, EnumToken.TimelineFunctionTokenType],
    [EnumToken.GridTemplateFuncTokenDefType, EnumToken.GridTemplateFuncTokenType],
    [EnumToken.SupportsFunctionTokenDefType, EnumToken.SupportsFunctionTokenType],
    [EnumToken.WhenElseFunctionTokenDefType, EnumToken.WhenElseFunctionTokenType],
    [EnumToken.ContainerFunctionTokenDefType, EnumToken.ContainerFunctionTokenType],
    [EnumToken.PseudoClassFunctionTokenDefType, EnumToken.PseudoClassFuncTokenType],
    [EnumToken.TransformFunctionTokenDefType, EnumToken.TransformFunctionTokenType],
    [EnumToken.GeneralEnclosedFunctionTokenDefType, EnumToken.GeneralEnclosedFunctionTokenType],
]);
/**
 * the function token types
 */
const tokensfuncSet = new Set(tokensfuncDefMap.values());
/**
 * function definition token types (the keys of {@link tokensfuncDefMap}) and function token types (the values), by
 * token type: a typed array lookup is faster than a Map lookup
 */
const functionTypes = new Uint8Array(256);
for (const [def, type] of tokensfuncDefMap) {
    functionTypes[def] |= 1;
    functionTypes[type] |= 2;
}
/**
 * true if the token type is a function definition (`name(`), like `tokensfuncDefMap.has(type)`
 * @param type
 */
function isFunctionDefType(type) {
    return (functionTypes[type] & 1) === 1;
}
/**
 * true if the token type is a function, like `tokensfuncSet.has(type)`
 * @param type
 */
function isFunctionType(type) {
    return (functionTypes[type] & 2) === 2;
}
/**
 * Epsilon
 */
const epsilon = 1e-5;
/**
 * Color distance precision: the standardized oklab ε of css color 4 (https://www.w3.org/TR/css-color-4/#comparing-color-values), the default threshold of `isOkLabClose()`
 */
const colorDistancePrecision = epsilon;
/**
 * Color precision
 */
const colorPrecision = 6;
/**
 * the precision of a color converted from an hdr color space, when it is rendered: 8 decimals keep the bit depth
 * required by css color hdr 1 (10 bits for rec2100-pq and rec2100-hlg, 16 bits for rec2100-linear, jzazbz and ictcp)
 * down to the black of the hdr color spaces
 */
const hdrColorPrecision = 8;
/**
 * Angle precision
 */
const anglePrecision = 3;
/**
 * Color range definitions
 */
const colorRange = {
    rgb: {
        r: [0, 255],
        g: [0, 255],
        b: [0, 255],
    },
    lab: {
        l: [0, 100],
        a: [-125, 125],
        b: [-125, 125],
    },
    lch: {
        l: [0, 100],
        c: [0, 150],
        h: [0, 360],
    },
    oklab: {
        l: [0, 1],
        a: [-0.4, 0.4],
        b: [-0.4, 0.4],
    },
    oklch: {
        l: [0, 1],
        a: [0, 0.4],
        b: [0, 0.4],
    },
};
// https://www.w3.org/TR/css-values-4/#math-function
/**
 * the pseudo elements that are also written with a single colon, and the known pseudo elements
 */
const pseudoElements = [
    ":before",
    ":after",
    ":first-line",
    ":first-letter",
    "::before",
    "::after",
    "::first-line",
    "::first-letter",
];
/**
 * the functions that can be used in place of any value
 */
const wildCardFuncs = ["var", "env", "if"];
/**
 * the functions of the token type {@link EnumToken.AttrFunctionTokenType}
 */
const attrFuncs = ["attr"];
/**
 * a constant that matches `<image>` ({@link EnumToken.ImageTokenType}): `none` in `light-dark(none, url(a.png))`,
 * `background-image: none`
 * @param arena
 * @param token
 *
 * @private
 */
function isImageConstant(arena, token) {
    return arena.dataTypes[token] === EnumToken.ImageTokenType;
}
/**
 * true if the token type is a wildcard function, substituted by any value: `var()`, `env()`, `if()` and `attr()`
 * @param type
 */
function isWildCardType(type) {
    return (type === EnumToken.WildCardFunctionTokenType ||
        type === EnumToken.WildCardFunctionTokenDefType ||
        type === EnumToken.AttrFunctionTokenType ||
        type === EnumToken.AttrFunctionTokenDefType);
}
/**
 * true if `light-dark()` has generic arguments only (`var()`, `env()`, `if()`, `attr()`, `--fn()`, or `light-dark()`
 * of generic arguments): `light-dark(var(--a), var(--b))`. its type is not known until the arguments are substituted,
 * it is a color or an image: it is matched like `var()`. `background: light-dark(var(--a), var(--b)) none` and
 * `background: light-dark(var(--a), var(--b)) red` are kept as they are written
 * @param arena
 * @param token
 *
 * @private
 */
function isGenericLightDark(arena, token) {
    const type = arena.dataTypes[token];
    if (!((type === EnumToken.ColorTokenType && arena.colorType[token] === ColorType.LIGHT_DARK) ||
        (type === EnumToken.ImageFunctionTokenType &&
            arena.resolveString(arena.lowerStringId(arena.stringValue[token])) === "light-dark"))) {
        return false;
    }
    let count = 0;
    for (let curr = arena.firstToken[token]; curr !== 0; curr = arena.nextSibling[curr]) {
        const typ = arena.dataTypes[curr];
        if (typ === EnumToken.CommaTokenType ||
            typ === EnumToken.WhitespaceTokenType ||
            typ === EnumToken.CommentTokenType) {
            continue;
        }
        if (!isSubstitutionType(typ) && !isGenericLightDark(arena, curr)) {
            return false;
        }
        count++;
    }
    return count === 2;
}
/**
 * true if the token type is a function that may be substituted by any value: a wildcard function (see
 * {@link isWildCardType}) or a custom function call (`--fn()`)
 * @param type
 */
function isSubstitutionType(type) {
    return (isWildCardType(type) ||
        type === EnumToken.CustomFunctionTokenType ||
        type === EnumToken.CustomFunctionTokenDefType);
}
/**
 * true if the value of a node contains var(), env(), if() or attr(), at any depth: the value is computed when it is
 * used. `light-dark()` of generic arguments is matched like var(): `light-dark(var(--a), var(--b))`
 * @param arena
 * @param node a declaration or a token
 * @internal
 */
function isComputedLater(arena, node) {
    for (let token = arena.firstToken[node]; token !== 0; token = arena.nextSibling[token]) {
        if (isWildCardType(arena.dataTypes[token]) ||
            isGenericLightDark(arena, token) ||
            (arena.firstToken[token] !== 0 && isComputedLater(arena, token))) {
            return true;
        }
    }
    return false;
}
/**
 * the math functions
 */
const mathFuncs = [
    "minmax",
    "repeat",
    "fit-content",
    "calc",
    "clamp",
    "min",
    "max",
    "round",
    "mod",
    "rem",
    "sin",
    "cos",
    "tan",
    "asin",
    "acos",
    "atan",
    "atan2",
    "tan",
    "pow",
    "sqrt",
    "hypot",
    "log",
    "exp",
    "abs",
    "sign",
    "anchor",
];
// export const fontFormat: string[] = ['collection', 'embedded-opentype', 'opentype', 'svg', 'truetype', 'woff', 'woff2'];
// export const colorFontTech: string[] = ['color-colrv0', 'color-colrv1', 'color-svg', 'color-sbix', 'color-cbdt'];
// export const fontFeaturesTech: string[] = ['features-opentype', 'features-aat', 'features-graphite', 'incremental-patch', 'incremental-range', 'incremental-auto', 'variations', 'palettes'];
// https://drafts.csswg.org/mediaqueries/#media-types
/**
 * the media types
 */
const mediaTypes = [
    "all",
    "print",
    "screen",
    /* deprecated */
    "aural",
    "braille",
    "embossed",
    "handheld",
    "projection",
    "tty",
    "tv",
    "speech",
];
/**
 * the margin at-rules of `@page`
 */
const pageMarginBoxType = new Set([
    "top-left-corner",
    "top-left",
    "top-center",
    "top-right",
    "top-right-corner",
    "bottom-left-corner",
    "bottom-left",
    "bottom-center",
    "bottom-right",
    "bottom-right-corner",
    "left-top",
    "left-middle",
    "left-bottom",
    "right-top",
    "right-middle",
    "right-bottom",
]);
/**
 * the url functions
 */
const urlFunc = ["url"];
/**
 * the functions of `animation-timeline`
 */
const timelineFunc = ["view", "scroll"];
/**
 * the functions of the grid track lists
 */
const gridTemplateFunc = ["minmax", "fit-content", "repeat"];
// export const generalEnclosedFunc: string[] = [];
/**
 * the functions of `@supports`
 */
const supportFunc = ["selector", "font-tech", "font-format", "at-rule", "named-feature"];
/**
 * the functions of `@when` and `@else`
 */
const whenElseFunc = ["media", "supports"];
/**
 * the functions of `@container`
 */
const containerFunc = ["style", "scroll-state"];
/**
 * the easing functions and keywords
 */
const timingFunc = [
    "ease",
    "ease-in",
    "ease-out",
    "ease-in-out",
    "linear",
    "step-start",
    "step-end",
    "steps",
    "cubic-bezier",
];
/**
 * the color functions: the functions referenced by the definition of `<color>` (`rgb()`, `color-mix()`, `light-dark()`)
 * and the color functions of the local patch (`color-layers()`). updated by the syntax update script
 */
const colorsFunc = constants.colorFunctions;
/**
 * the names of the functions that are colors, see {@link colorsFunc}. the other functions are not colors:
 * `color: foo(1)`
 */
const colorFunctionNames = new Set(colorsFunc);
/**
 * the image functions: the functions referenced by the definition of `<image>` (`linear-gradient()`, `image-set()`) and
 * the image functions of the local patch (`paint()`). updated by the syntax update script
 */
const imageFunc = constants.imageFunctions;
/**
 * the transform functions
 */
const transformFunctions = [
    "translate",
    "scale",
    "rotate",
    "skew",
    "perspective",
    "translateX",
    "translateY",
    "translateZ",
    "scaleX",
    "scaleY",
    "scaleZ",
    "rotateX",
    "rotateY",
    "rotateZ",
    "skewX",
    "skewY",
    "rotate3d",
    "translate3d",
    "scale3d",
    "matrix",
    "matrix3d",
];
/**
 * the token types rendered with parentheses
 */
const funcLike = [
    EnumToken.ParensTokenType,
    EnumToken.FunctionTokenType,
    EnumToken.UrlFunctionTokenType,
    EnumToken.StartParensTokenType,
    EnumToken.ImageFunctionTokenType,
    EnumToken.TimingFunctionTokenType,
    EnumToken.TimingFunctionTokenType,
    EnumToken.PseudoClassFuncTokenType,
    EnumToken.GridTemplateFuncTokenType,
];
/**
 * the color spaces of `color()` (`<predefined-rgb>`, `<xyz-space>`) and the rectangular color spaces (`lab`, `oklab`).
 * updated by the syntax update script
 */
const colorFuncColorSpace = constants.colorSpaces;
/**
 * the color spaces of the interpolation method of `color-mix()`: `<rectangular-color-space>`. updated by the syntax
 * update script
 */
const rectangularColorSpaces = constants.rectangularColorSpaces;
/**
 * the rgb color spaces of `color()`: `<predefined-rgb>`, their channels are `r`, `g` and `b`. updated by the syntax
 * update script
 */
const predefinedRgbColorSpaces = constants.predefinedRgbColorSpaces;
/**
 * the color spaces of `color()` that the library converts (see `convertValues()`), maintained manually. a color in
 * another color space is valid, it is kept as it is written: the color spaces added by the syntax update script. the
 * rec2100 color spaces (`rec2100-pq`, `rec2100-hlg`, `rec2100-linear`) are validated like the other color spaces, their
 * conversion is opt-in: see `hdrColorTypes` and `Features.LOWER_HDR_COLORS`
 */
const convertibleColorSpaces = new Set([
    "srgb",
    "srgb-linear",
    "display-p3",
    "display-p3-linear",
    "a98-rgb",
    "prophoto-rgb",
    "rec2020",
    "rec2100-pq",
    "rec2100-hlg",
    "rec2100-linear",
    "xyz",
    "xyz-d50",
    "xyz-d65",
    "lab",
    "oklab",
    "lch",
    "oklch",
]);
/**
 * the D50 reference white
 */
const D50 = [0.3457 / 0.3585, 1.0, (1.0 - 0.3457 - 0.3585) / 0.3585];
/**
 * the color keywords that are not standard, in lowercase
 */
const nonStandardColors = new Set(config.syntaxes["-non-standard-color"].syntax.split(/[\s|]+/g).map((m) => m.toLowerCase()));
// color module v4
/**
 * the system colors, in lowercase
 */
const systemColors = new Set([
    "ActiveText",
    "ButtonBorder",
    "ButtonFace",
    "ButtonText",
    "Canvas",
    "CanvasText",
    "Field",
    "FieldText",
    "GrayText",
    "Highlight",
    "HighlightText",
    "LinkText",
    "Mark",
    "MarkText",
    "VisitedText",
    "-webkit-focus-ring-color",
].map((m) => m.toLowerCase()));
// deprecated
/**
 * the deprecated system colors, in lowercase
 */
const deprecatedSystemColors = new Set([
    "ActiveBorder",
    "ActiveCaption",
    "AppWorkspace",
    "Background",
    "ButtonFace",
    "ButtonHighlight",
    "ButtonShadow",
    "ButtonText",
    "CaptionText",
    "GrayText",
    "Highlight",
    "HighlightText",
    "InactiveBorder",
    "InactiveCaption",
    "InactiveCaptionText",
    "InfoBackground",
    "InfoText",
    "Menu",
    "MenuText",
    "Scrollbar",
    "ThreeDDarkShadow",
    "ThreeDFace",
    "ThreeDHighlight",
    "ThreeDLightShadow",
    "ThreeDShadow",
    "Window",
    "WindowFrame",
    "WindowText",
].map((t) => t.toLowerCase()));
/**
 * the named colors (`<named-color>`, `transparent`) and their hex value, name to color. updated by the syntax update
 * script
 */
const COLORS_NAMES = Object.seal({ ...constants.namedColors });
// color to name
/**
 * the names of the colors, by hex value
 */
const NAMES_COLORS = Object.seal(Object.entries(COLORS_NAMES).reduce((acc, [key, value]) => {
    acc[value] = key;
    return acc;
}, Object.create(null)));
/**
 * the tokens whose surrounding whitespace is removed
 */
const trimTokenSpace = new Set([
    EnumToken.Add,
    EnumToken.Mul,
    EnumToken.Div,
    EnumToken.Sub,
    EnumToken.ColonTokenType,
    EnumToken.CommaTokenType,
    EnumToken.SemiColonTokenType,
    EnumToken.DeclarationNodeType,
    EnumToken.SupportsQueryConditionTokenType,
    EnumToken.SupportsQueryUnaryConditionTokenType,
]);
/**
 * the combinators of the selectors
 */
const combinators = ["+", ">", "~", "||", "|"];
/**
 * the vendor prefixed aliases of the standard pseudo classes, pseudo elements, properties, values and functions:
 * `::-moz-selection` is `::selection`, `-webkit-box-orient` is `flex-direction`. maintained in
 * scripts/local-patch.json (`pseudoAliases`), copied by the syntax update script
 *
 * - https://developer.mozilla.org/en-US/docs/Web/CSS/WebKit_Extensions
 * - https://developer.mozilla.org/en-US/docs/Web/CSS/Mozilla_Extensions
 */
const pseudoAliasMap = constants.pseudoAliases;
/**
 * the WebKit extensions documented by MDN: the vendor prefixed pseudo classes, pseudo elements, properties, values and
 * media features. maintained in scripts/local-patch.json (`vendorExtensions.webkit`), copied by the syntax update
 * script
 *
 * - https://developer.mozilla.org/en-US/docs/Web/CSS/WebKit_Extensions
 * - https://developer.mozilla.org/en-US/docs/Web/CSS/::-webkit-scrollbar
 */
const webkitExtensions = new Set(constants.vendorExtensions.webkit);
/**
 * the Mozilla extensions documented by MDN: the vendor prefixed pseudo classes, pseudo elements, properties, values
 * and media features. maintained in scripts/local-patch.json (`vendorExtensions.moz`), copied by the syntax update
 * script
 *
 * - https://developer.mozilla.org/en-US/docs/Web/CSS/Mozilla_Extensions
 */
const mozExtensions = new Set(constants.vendorExtensions.moz);
/**
 * the hdr color types (css-color-hdr-1). their conversion is opt-in: the colors are kept as they are written, see
 * {@link hdrConversionColorType}
 */
const hdrColorTypes = new Set([
    ColorType.REC2100_PQ,
    ColorType.REC2100_HLG,
    ColorType.REC2100_LINEAR,
    ColorType.JZAZBZ,
    ColorType.JZCZHZ,
    ColorType.ICTCP,
]);
/**
 * the color type the hdr colors are converted to when their conversion is enabled, unless another one is given:
 * xyz-d65 is the conversion hub of the color spaces, it keeps the hdr values (no gamut mapping)
 */
const hdrConversionColorType = ColorType.XYZ_D65;

export { COLORS_NAMES, D50, LOC, NAMES_COLORS, anglePrecision, attrFuncs, colorDistancePrecision, colorFuncColorSpace, colorFunctionNames, colorPrecision, colorRange, colorsFunc, combinators, containerFunc, convertibleColorSpaces, deprecatedSystemColors, epsilon, funcLike, gridTemplateFunc, hdrColorPrecision, hdrColorTypes, hdrConversionColorType, imageFunc, isComputedLater, isFunctionDefType, isFunctionType, isGenericLightDark, isImageConstant, isSubstitutionType, isWildCardType, mFGT, mFLT, mathFuncs, mediaTypes, mozExtensions, nonStandardColors, pageMarginBoxType, predefinedRgbColorSpaces, pseudoAliasMap, pseudoElements, rectangularColorSpaces, regMatchLinearGradient, regMatchRadialGradient, supportFunc, systemColors, timelineFunc, timingFunc, tokensMap, tokensfuncDefMap, tokensfuncSet, transformFunctions, trimTokenSpace, urlFunc, urlTokenMatcher, validationUnits, webkitExtensions, whenElseFunc, wildCardFuncs };
