// the constants of the library that are derived from the syntax file (src/data/validation.json) and from the local
// patch (scripts/local-patch.json). they are written to src/data/constants.json, which is read by
// src/syntax/constants.ts:
//
// - colorFunctions: the color functions, the functions that the definition of <color> references (`rgb()`,
//   `color-mix()`, `light-dark()`), and the functions of `colorFunctions` in the local patch (`color-layers()`)
// - imageFunctions: the image functions, the functions that the definition of <image> references (`linear-gradient()`,
//   `image-set()`) that are not urls or colors, and the functions of `imageFunctions` in the local patch (`paint()`)
// - colorSpaces: the color spaces of `color()` (<predefined-rgb> and <xyz-space>) and the rectangular color spaces
//   (<rectangular-color-space>: `lab`, `oklab`)
// - rectangularColorSpaces: the color spaces of the interpolation method of `color-mix()` (<rectangular-color-space>)
// - predefinedRgbColorSpaces: the rgb color spaces of `color()` (<predefined-rgb>), their channels are `r`, `g`, `b`
// - namedColors: the named colors (<named-color>) and their hex value, and the named colors of the local patch
//   (`transparent`). the hex values are resolved from colorNamesUrl when they are not defined by the local patch: a
//   named color whose value is not resolved is not added
// - pseudoAliases, vendorExtensions: copied from the local patch
//
// the module has no side effect: it is used by scripts/webref.ts (`npm run syntax-update`) and by
// scripts/update-constants.ts (`npm run constants-update`)

import { warn as terminalWarn } from "./terminal.ts";

/**
 * the values of the named colors (name -> [r, g, b]), a module of the color-name package, which follows the named
 * colors of CSS Color. the version is pinned: the generated file must not change when a new version is published
 */
export const colorNamesUrl = "https://cdn.jsdelivr.net/npm/color-name@2.1.1/index.js";

/**
 * the definitions of the syntax file that are read: the types (`color`, `named-color`) and the functions (`rgb()`).
 * the types added by the patches are stored in `syntaxes`, without their angle brackets
 */
export interface ConstantsSyntaxFile {
    types?: Record<string, { syntax?: string }>;
    syntaxes?: Record<string, { syntax?: string }>;
    selectors?: Record<string, unknown>;
}

/**
 * the constants of the local patch
 */
export interface ConstantsPatch {
    /**
     * the color functions that the definition of <color> does not reference: `color-layers()`
     */
    colorFunctions?: Record<string, { comment?: string }>;
    /**
     * the image functions that the definition of <image> does not reference: `paint()`, `-webkit-image-set()`
     */
    imageFunctions?: Record<string, { comment?: string }>;
    /**
     * the color spaces of `color()` that the syntaxes do not define
     */
    colorSpaces?: Record<string, { comment?: string }>;
    /**
     * the named colors that are not <named-color> (`transparent`), or whose value is not resolved from colorNamesUrl
     */
    namedColors?: Record<string, { comment?: string; value: string }>;
    /**
     * the vendor prefixed aliases of the standard pseudo classes, pseudo elements, properties, values and functions,
     * see pseudoAliasMap in src/syntax/constants.ts
     */
    pseudoAliases?: Record<string, string>;
    /**
     * the vendor extensions, by vendor: the vendor prefixed pseudo classes, pseudo elements, properties, values and
     * media features documented by MDN, see webkitExtensions and mozExtensions in src/syntax/constants.ts
     */
    vendorExtensions?: Record<string, string[]>;
}

/**
 * the generated file: src/data/constants.json
 */
export interface ConstantsFile {
    colorFunctions: string[];
    imageFunctions: string[];
    colorSpaces: string[];
    rectangularColorSpaces: string[];
    predefinedRgbColorSpaces: string[];
    namedColors: Record<string, string>;
    pseudoAliases: Record<string, string>;
    vendorExtensions: Record<string, string[]>;
}

/**
 * split a syntax at its top level `|`: the `|` inside `[ ]`, `( )` and `{ }` are not separators
 * @param syntax
 */
export function splitTopLevelAlternatives(syntax: string): string[] {
    const parts: string[] = [];
    let depth: number = 0;
    let start: number = 0;
    let quote: string | null = null;

    for (let i = 0; i < syntax.length; i++) {
        const char: string = syntax.charAt(i);

        if (quote != null) {
            if (char === quote) {
                quote = null;
            }
        } else if (char === "'" || char === '"') {
            quote = char;
        } else if (char === "[" || char === "(" || char === "{") {
            depth++;
        } else if (char === "]" || char === ")" || char === "}") {
            depth--;
        } else if (
            char === "|" &&
            depth === 0 &&
            syntax.charAt(i - 1) !== "|" &&
            syntax.charAt(i + 1) !== "|"
        ) {
            parts.push(syntax.slice(start, i).trim());
            start = i + 1;
        }
    }

    parts.push(syntax.slice(start).trim());

    return parts;
}

/**
 * the syntax of a type (`color`) or of a function (`rgb()`), like lookupNode() in src/validation/config.ts: the
 * `syntaxes` group first, then the `types` group
 * @param json
 * @param name
 */
function syntaxOf(json: ConstantsSyntaxFile, name: string): string | null {
    return json.syntaxes?.[name]?.syntax ?? json.types?.[name]?.syntax ?? null;
}

/**
 * the top level alternatives of a syntax, the alternatives of a bracketed group are expanded: `[ a | b ] | c` is
 * `a`, `b`, `c`
 * @param syntax
 */
function alternativesOf(syntax: string): string[] {
    const result: string[] = [];

    for (const alternative of splitTopLevelAlternatives(syntax)) {
        if (alternative.startsWith("[") && alternative.endsWith("]") && isEnclosed(alternative)) {
            result.push(...alternativesOf(alternative.slice(1, -1)));
        } else {
            result.push(alternative);
        }
    }

    return result;
}

/**
 * true if the first bracket of the syntax is closed by its last character: `[ a | b ]`, not `[ a ] | [ b ]`
 * @param syntax
 */
function isEnclosed(syntax: string): boolean {
    let depth: number = 0;

    for (let i = 0; i < syntax.length; i++) {
        if (syntax[i] === "[") {
            depth++;
        } else if (syntax[i] === "]" && --depth === 0) {
            return i === syntax.length - 1;
        }
    }

    return false;
}

/**
 * the reference of an alternative: `<color-base>` is `color-base`, `<rgb()>` is `rgb()`. null if the alternative is
 * not a single reference
 * @param alternative
 */
function referenceOf(alternative: string): string | null {
    return alternative.match(/^<([a-zA-Z0-9-]+(?:\(\))?)>$/)?.[1] ?? null;
}

/**
 * the keywords of a type, and of the types it references: `<rectangular-color-space>` is `srgb`, ..., `lab`, `oklab`,
 * `xyz`, `xyz-d50`, `xyz-d65`. lowercase, in the order of the syntax
 * @param json
 * @param name the name of the type, without the angle brackets
 * @param warn
 */
export function keywordsOf(json: ConstantsSyntaxFile, name: string, warn: (message: string) => void): string[] {
    const keywords: string[] = [];
    const visited: Set<string> = new Set();

    const visit = (name: string) => {
        if (visited.has(name)) {
            return;
        }

        visited.add(name);

        const syntax: string | null = syntaxOf(json, name);

        if (syntax == null) {
            warn(`>> constants: undefined type >> <${name}>`);
            return;
        }

        for (const alternative of alternativesOf(syntax)) {
            const reference: string | null = referenceOf(alternative);

            if (reference != null) {
                visit(reference);
            } else if (/^[a-zA-Z][a-zA-Z0-9-]*$/.test(alternative)) {
                keywords.push(alternative.toLowerCase());
            }
        }
    };

    visit(name);

    return [...new Set(keywords)];
}

/**
 * the functions that a type references, and the functions of the types it references, without visiting the
 * arguments of the functions: `<color>` is `rgb`, `rgba`, ..., `color-mix`, `contrast-color`, `device-cmyk`,
 * `light-dark`. the name of a function is the name of the function token of its syntax (`<hdr-color()> = color-hdr(
 * ... )` is `color-hdr`). lowercase, in the order of the syntax
 * @param json
 * @param name the name of the type, without the angle brackets
 * @param warn
 */
export function functionsOf(json: ConstantsSyntaxFile, name: string, warn: (message: string) => void): string[] {
    const functions: string[] = [];
    const visited: Set<string> = new Set();

    const visit = (name: string) => {
        if (visited.has(name)) {
            return;
        }

        visited.add(name);

        const syntax: string | null = syntaxOf(json, name);

        if (syntax == null) {
            // the types without a syntax (`<hex-color>`) are tokens
            if (name.endsWith("()")) {
                warn(`>> constants: undefined function >> ${name}`);
            }

            return;
        }

        for (const alternative of alternativesOf(syntax)) {
            const reference: string | null = referenceOf(alternative);

            if (reference != null) {
                visit(reference);
                continue;
            }

            const func: string | undefined = alternative.match(/^([a-zA-Z-][a-zA-Z0-9-]*)\(/)?.[1]?.toLowerCase();

            if (func == null) {
                continue;
            }

            if (name.endsWith("()") && name.slice(0, -2).toLowerCase() !== func) {
                warn(`>> constants: the function token differs from the name of the definition >> ${name} >> ${func}(`);
            }

            functions.push(func);
        }
    };

    visit(name);

    return [...new Set(functions)];
}

/**
 * the named colors of a module of the color-name package (`aliceblue: [240, 248, 255],`), as hex values: `#f0f8ff`
 * @param source
 */
export function parseColorNames(source: string): Record<string, string> {
    const colors: Record<string, string> = {};

    for (const match of source.matchAll(/^\s*["']?([a-zA-Z]+)["']?\s*:\s*\[\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\]/gm)) {
        const channels: number[] = [match[2], match[3], match[4]].map(Number);

        if (channels.every((channel: number) => channel >= 0 && channel <= 255)) {
            colors[match[1].toLowerCase()] =
                "#" + channels.map((channel: number) => channel.toString(16).padStart(2, "0")).join("");
        }
    }

    return colors;
}

/**
 * true if the value is a hex color: `#f0f8ff`, `#00000000`
 * @param value
 */
function isHexColor(value: string): boolean {
    return /^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(value);
}

/**
 * add the functions of the local patch to the functions that a type references
 * @param type the name of the type, without the angle brackets
 * @param functions the functions that the type references
 * @param patch the functions of the local patch
 * @param warn
 */
function addFunctions(
    type: string,
    functions: string[],
    patch: Record<string, { comment?: string }> = {},
    warn: (message: string) => void,
): void {
    for (const name of Object.keys(patch)) {
        const func: string = name.replace(/\(\)$/, "").toLowerCase();

        if (functions.includes(func)) {
            warn(`>> constants: the ${type} function of the local patch is referenced by <${type}> >> ${name}`);
        } else {
            functions.push(func);
        }
    }
}

/**
 * build the constants from the syntax file and from the local patch
 * @param json the syntax file
 * @param patch the constants of the local patch
 * @param colorValues the values of the named colors (see parseColorNames()), name -> hex
 * @param warn reports the problems
 */
export function buildConstants(
    json: ConstantsSyntaxFile,
    patch: ConstantsPatch,
    colorValues: Record<string, string>,
    warn: (message: string) => void = terminalWarn,
): ConstantsFile {
    const colorFunctions: string[] = functionsOf(json, "color", warn);

    addFunctions("color", colorFunctions, patch.colorFunctions, warn);

    // the urls (`url()`, `src()`) and the colors (`light-dark()`) have their own token type
    const urlFunctions: string[] = functionsOf(json, "url", warn);
    const imageFunctions: string[] = functionsOf(json, "image", warn).filter(
        (func: string): boolean => !urlFunctions.includes(func) && !colorFunctions.includes(func),
    );

    addFunctions("image", imageFunctions, patch.imageFunctions, warn);

    const rectangularColorSpaces: string[] = keywordsOf(json, "rectangular-color-space", warn);
    const predefinedRgbColorSpaces: string[] = keywordsOf(json, "predefined-rgb", warn);
    const colorSpaces: string[] = [
        ...new Set([
            ...predefinedRgbColorSpaces,
            ...keywordsOf(json, "xyz-space", warn),
            ...rectangularColorSpaces,
            ...Object.keys(patch.colorSpaces ?? {}).map((name: string) => name.toLowerCase()),
        ]),
    ];

    const namedColors: Record<string, string> = {};

    for (const name of keywordsOf(json, "named-color", warn)) {
        const value: string | undefined = patch.namedColors?.[name]?.value ?? colorValues[name];

        if (value == null || !isHexColor(value)) {
            // the named color is not added: a named color is converted to its value
            warn(`>> constants: the value of the named color is not resolved >> ${name}`);
            continue;
        }

        namedColors[name] = value;
    }

    for (const [name, color] of Object.entries(patch.namedColors ?? {})) {
        if (!(name in namedColors)) {
            if (!isHexColor(color.value)) {
                warn(`>> constants: invalid value of the named color of the local patch >> ${name} >> ${color.value}`);
                continue;
            }

            namedColors[name] = color.value;
        }
    }

    for (const name of Object.keys(colorValues)) {
        if (!(name in namedColors)) {
            warn(`>> constants: named color of ${colorNamesUrl} that is not a <named-color> >> ${name}`);
        }
    }

    // the pseudo classes and the pseudo elements of the aliases are defined
    for (const [alias, target] of Object.entries(patch.pseudoAliases ?? {})) {
        if (
            target.startsWith(":") &&
            json.selectors != null &&
            !(target in json.selectors) &&
            !(target + "()" in json.selectors)
        ) {
            warn(`>> constants: the target of the pseudo alias is not a defined selector >> ${alias} >> ${target}`);
        }
    }

    return {
        colorFunctions,
        imageFunctions,
        colorSpaces,
        rectangularColorSpaces,
        predefinedRgbColorSpaces,
        namedColors,
        pseudoAliases: { ...patch.pseudoAliases },
        vendorExtensions: Object.fromEntries(
            Object.entries(patch.vendorExtensions ?? {}).map(([vendor, names]): [string, string[]] => [
                vendor,
                [...names],
            ]),
        ),
    };
}

/**
 * the lines of the markdown summary of the changes of the constants, empty if there is none
 * @param previous the previous constants file, null if there is none
 * @param current
 */
export function summarizeConstantsChanges(previous: Partial<ConstantsFile> | null, current: ConstantsFile): string[] {
    if (previous == null) {
        return [];
    }

    const code = (value: string): string => "`" + value + "`";
    const lines: string[] = [];

    const compareList = (title: string, before: string[] = [], after: string[]) => {
        const added: string[] = after.filter((value: string) => !before.includes(value));
        const removed: string[] = before.filter((value: string) => !after.includes(value));

        if (added.length > 0) {
            lines.push(`- ${title}: added ${added.map(code).join(", ")}`);
        }

        if (removed.length > 0) {
            lines.push(`- ${title}: removed ${removed.map(code).join(", ")}`);
        }
    };

    const compareMap = (title: string, before: Record<string, string> = {}, after: Record<string, string>) => {
        compareList(title, Object.keys(before), Object.keys(after));

        for (const [name, value] of Object.entries(after)) {
            if (name in before && before[name] !== value) {
                lines.push(`- ${title}: changed ${code(name)}: ${code(before[name])} -> ${code(value)}`);
            }
        }
    };

    compareList("color functions", previous.colorFunctions, current.colorFunctions);
    compareList("image functions", previous.imageFunctions, current.imageFunctions);
    compareList("color spaces", previous.colorSpaces, current.colorSpaces);
    compareList("rectangular color spaces", previous.rectangularColorSpaces, current.rectangularColorSpaces);
    compareList("rgb color spaces", previous.predefinedRgbColorSpaces, current.predefinedRgbColorSpaces);
    compareMap("named colors", previous.namedColors, current.namedColors);
    compareMap("pseudo aliases", previous.pseudoAliases, current.pseudoAliases);

    for (const vendor of new Set([
        ...Object.keys(previous.vendorExtensions ?? {}),
        ...Object.keys(current.vendorExtensions),
    ])) {
        compareList(
            `${vendor} extensions`,
            previous.vendorExtensions?.[vendor],
            current.vendorExtensions[vendor] ?? [],
        );
    }

    return lines.length === 0 ? [] : ["", "### constants (src/data/constants.json)", "", ...lines];
}
