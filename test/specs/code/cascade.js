/**
 * differential test of the shorthand computation: random declarations of the border, margin, gap, overflow, flex,
 * flex-flow and grid families are minified, the values of the longhands set by the input and by the output are compared with a
 * reference cascade, for a horizontal and a vertical writing mode (the flow-relative properties are different sides)
 */
export function run(describe, expect, it, transform) {
    const SIDES = ["top", "right", "bottom", "left"];
    const PROPERTIES = ["color", "style", "width"];
    const colors = ["red", "blue", "green", "currentcolor", "#f00", "rgb(0 0 255)"];
    const styles = ["solid", "dashed", "none", "dotted"];
    const widths = ["1px", "2px", "thin", "medium", "0"];
    const values = { color: colors, style: styles, width: widths };
    const directions = ["row", "column", "row-reverse", "column-reverse"];
    const wraps = ["wrap", "nowrap", "wrap-reverse"];
    const initial = { color: "currentcolor", style: "none", width: "medium" };
    const normalized = {
        red: "red",
        "#f00": "red",
        "#ff0000": "red",
        blue: "blue",
        "#00f": "blue",
        "#0000ff": "blue",
        "rgb(0 0 255)": "blue",
        green: "green",
        "#008000": "green",
        currentcolor: "currentcolor",
    };
    const aliases = { "grid-gap": "gap", "-webkit-flex-direction": "flex-direction" };
    const modes = {
        horizontal: { "block-start": "top", "block-end": "bottom", "inline-start": "left", "inline-end": "right" },
        vertical: { "block-start": "right", "block-end": "left", "inline-start": "top", "inline-end": "bottom" },
    };

    const longhands = [
        ...SIDES.flatMap((side) => PROPERTIES.map((property) => `border-${side}-${property}`)),
        "border-image",
        ...SIDES.map((side) => `margin-${side}`),
        "color",
        "flex-direction",
        "flex-wrap",
        "row-gap",
        "column-gap",
        "overflow-x",
        "overflow-y",
        "flex-grow",
        "flex-shrink",
        "flex-basis",
        "grid-row-start",
        "grid-column-start",
        "grid-row-end",
        "grid-column-end",
    ];

    // a shorthand computed from some longhands sets the other longhands to their initial value
    const initialValues = {
        "border-image": "none",
        "flex-grow": "0",
        "flex-shrink": "1",
        "flex-basis": "auto",
        "grid-row-start": "auto",
        "grid-column-start": "auto",
        "grid-row-end": "auto",
        "grid-column-end": "auto",
    };

    const normalize = (value) => normalized[value.toLowerCase()] ?? (value === "0px" ? "0" : value);

    /**
     * the values separated by whitespace, the functions are kept together
     */
    function split(value) {
        const result = [];
        let depth = 0;
        let current = "";

        for (const char of value) {
            if (char === "(") {
                depth++;
            } else if (char === ")") {
                depth--;
            }

            if (/\s/.test(char) && depth === 0) {
                if (current !== "") {
                    result.push(current);
                }

                current = "";
                continue;
            }

            current += char;

            if (char === ")" && depth === 0) {
                result.push(current);
                current = "";
            }
        }

        if (current !== "") {
            result.push(current);
        }

        return result;
    }

    /**
     * the values of the sides of a list of values: `top right bottom left` or `start end`
     */
    function box(list, count) {
        if (count === 2) {
            return [list[0], list[1] ?? list[0]];
        }

        const [top, right = top, bottom = top, left = right] = list;

        return [top, right, bottom, left];
    }

    /**
     * the longhands set by a declaration, with their value
     */
    function expand(name, value, mode) {
        const sides = modes[mode];
        const side = (logical) => sides[logical] ?? logical;
        const wide = /^(inherit|initial|unset|revert|revert-layer)$/.test(value);
        const result = {};
        let match;

        name = aliases[name] ?? name;

        // a CSS-wide keyword or var() in a shorthand of a side: the value is opaque
        const opaque = (properties) => {
            for (const property of properties) {
                result[property] = `${value}@${name}`;
            }

            return result;
        };
        const single = (property) => {
            result[property] = wide ? `${value}@${name}` : normalize(value);
            return result;
        };
        const list = (properties) => {
            if (wide) {
                return opaque(properties);
            }

            box(split(value), properties.length).forEach((value, index) => {
                result[properties[index]] = normalize(value);
            });
            return result;
        };
        const border = (list, image) => {
            const properties = list.flatMap((side) => PROPERTIES.map((property) => `border-${side}-${property}`));

            if (image) {
                properties.push("border-image");
            }

            if (wide || value.includes("var(")) {
                return opaque(properties);
            }

            const parsed = { ...initial };

            for (const token of split(value)) {
                const property = styles.includes(token)
                    ? "style"
                    : /^(thin|medium|thick|0|[0-9.]+px)$/.test(token)
                      ? "width"
                      : "color";

                parsed[property] = normalize(token);
            }

            for (const name of list) {
                for (const property of PROPERTIES) {
                    result[`border-${name}-${property}`] = parsed[property];
                }
            }

            if (image) {
                result["border-image"] = "none";
            }

            return result;
        };

        if (name === "all") {
            return Object.fromEntries(longhands.map((longhand) => [longhand, "unset"]));
        }

        if (name === "border") {
            return border(SIDES, true);
        }

        if ((match = /^border-(top|right|bottom|left)$/.exec(name))) {
            return border([match[1]]);
        }

        if ((match = /^border-(block|inline)$/.exec(name))) {
            return border([side(`${match[1]}-start`), side(`${match[1]}-end`)]);
        }

        if ((match = /^border-(block|inline)-(start|end)$/.exec(name))) {
            return border([side(`${match[1]}-${match[2]}`)]);
        }

        if ((match = /^border-(color|style|width)$/.exec(name))) {
            return list(SIDES.map((name) => `border-${name}-${match[1]}`));
        }

        if ((match = /^border-(block|inline)-(color|style|width)$/.exec(name))) {
            return list(["start", "end"].map((edge) => `border-${side(`${match[1]}-${edge}`)}-${match[2]}`));
        }

        if ((match = /^border-(block|inline)-(start|end)-(color|style|width)$/.exec(name))) {
            return single(`border-${side(`${match[1]}-${match[2]}`)}-${match[3]}`);
        }

        if (name === "border-image") {
            result[name] = wide ? `${value}@${name}` : value.replace(/\s+/g, "");
            return result;
        }

        if (name === "margin") {
            return list(SIDES.map((name) => `margin-${name}`));
        }

        if (name === "margin-inline") {
            return list([`margin-${side("inline-start")}`, `margin-${side("inline-end")}`]);
        }

        if ((match = /^margin-inline-(start|end)$/.exec(name))) {
            return single(`margin-${side(`inline-${match[1]}`)}`);
        }

        if (name === "gap") {
            return list(["row-gap", "column-gap"]);
        }

        if (name === "overflow") {
            return list(["overflow-x", "overflow-y"]);
        }

        if (name === "flex") {
            if (value === "initial" || value === "none" || value === "auto") {
                result["flex-grow"] = value === "auto" ? "1" : "0";
                result["flex-shrink"] = value === "none" ? "0" : "1";
                result["flex-basis"] = "auto";
                return result;
            }

            if (wide) {
                return opaque(["flex-grow", "flex-shrink", "flex-basis"]);
            }

            const numbers = [];
            let basis = "0%";

            for (const token of split(value)) {
                // a unitless zero that is not preceded by two flex factors is a flex factor
                if (/^[0-9.]+$/.test(token) && (numbers.length < 2 || token !== "0")) {
                    numbers.push(token);
                } else {
                    basis = token === "0" || token === "0px" ? "0px" : token;
                }
            }

            result["flex-grow"] = numbers[0] ?? "1";
            result["flex-shrink"] = numbers[1] ?? "1";
            result["flex-basis"] = basis;
            return result;
        }

        if (name === "flex-basis") {
            result[name] = wide ? `${value}@${name}` : value === "0" || value === "0px" ? "0px" : value;
            return result;
        }

        if (/^grid-(area|row|column)$/.test(name)) {
            const properties =
                name === "grid-area"
                    ? ["grid-row-start", "grid-column-start", "grid-row-end", "grid-column-end"]
                    : [`${name}-start`, `${name}-end`];

            if (wide) {
                return opaque(properties);
            }

            // an omitted line is auto: the lines are numbers
            const lines = value.split("/").map((line) => line.trim());

            properties.forEach((property, index) => {
                result[property] = lines[index] ?? "auto";
            });

            return result;
        }

        if (name === "flex-flow") {
            if (wide) {
                return opaque(["flex-direction", "flex-wrap"]);
            }

            result["flex-direction"] = "row";
            result["flex-wrap"] = "nowrap";

            for (const token of split(value)) {
                result[directions.includes(token) ? "flex-direction" : "flex-wrap"] = token;
            }

            return result;
        }

        if (longhands.includes(name)) {
            return single(name);
        }

        throw new Error(`unexpected property ${name}: ${value}`);
    }

    /**
     * the values of the longhands after the cascade of the declarations
     */
    function cascade(declarations, mode) {
        const state = {};

        for (let [name, value] of declarations) {
            const important = /!important$/.test(value);

            value = value.replace(/\s*!important$/, "").trim();

            for (const [longhand, result] of Object.entries(expand(name, value, mode))) {
                if (state[longhand]?.important && !important) {
                    continue;
                }

                state[longhand] = { value: result, important };
            }
        }

        // `border: none` is minified into `border: 0`: the width is compared as 0 when the style is none (the computed
        // width is 0)
        for (const side of SIDES) {
            const style = state[`border-${side}-style`];
            const width = state[`border-${side}-width`];

            if (style?.value === "none" && width != null && (width.value === "medium" || width.value === "0")) {
                width.value = "0";
            }
        }

        return Object.fromEntries(
            longhands.map((longhand) => [
                longhand,
                state[longhand] == null
                    ? "<unset>"
                    : `${state[longhand].value}${state[longhand].important ? " !important" : ""}`,
            ]),
        );
    }

    /**
     * the declarations of the minified rule `a{...}`
     */
    function parse(code) {
        if (code.trim() === "") {
            return [];
        }

        const body = /^a\{(.*)\}$/s.exec(code.trim())[1];
        const declarations = [];
        let depth = 0;
        let current = "";

        for (const char of body) {
            if (char === "(") {
                depth++;
            } else if (char === ")") {
                depth--;
            }

            if (char === ";" && depth === 0) {
                declarations.push(current);
                current = "";
                continue;
            }

            current += char;
        }

        if (current !== "") {
            declarations.push(current);
        }

        return declarations.map((declaration) => {
            const index = declaration.indexOf(":");

            return [declaration.slice(0, index).trim(), declaration.slice(index + 1).trim()];
        });
    }

    /**
     * random declarations
     */
    function generate(seed, count) {
        // mulberry32
        const random = () => {
            seed = (seed + 0x6d2b79f5) >>> 0;
            let t = seed;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        const pick = (list) => list[Math.floor(random() * list.length)];
        const several = (list, max) =>
            Array.from({ length: 1 + Math.floor(random() * max) }, () => pick(list)).join(" ");
        const border = () => {
            const parts = [];

            if (random() < 0.6) {
                parts.push(pick(widths));
            }

            if (random() < 0.7) {
                parts.push(pick(styles));
            }

            if (random() < 0.6) {
                parts.push(pick(colors));
            }

            if (parts.length === 0) {
                parts.push(pick(styles));
            }

            return parts.sort(() => random() - 0.5).join(" ");
        };
        const declaration = () => {
            const r = random();
            const property = pick(PROPERTIES);
            let result;

            if (r < 0.08) {
                result = ["border", border()];
            } else if (r < 0.16) {
                result = [`border-${pick(SIDES)}`, border()];
            } else if (r < 0.24) {
                result = [`border-${property}`, several(values[property], 4)];
            } else if (r < 0.36) {
                result = [`border-${pick(SIDES)}-${property}`, pick(values[property])];
            } else if (r < 0.42) {
                result = ["border-block", border()];
            } else if (r < 0.5) {
                result = [`border-block-${pick(["start", "end"])}`, border()];
            } else if (r < 0.56) {
                result = [`border-block-${property}`, several(values[property], 2)];
            } else if (r < 0.66) {
                result = [`border-block-${pick(["start", "end"])}-${property}`, pick(values[property])];
            } else if (r < 0.69) {
                result = ["border-inline", border()];
            } else if (r < 0.71) {
                result = [`border-inline-start-${property}`, pick(values[property])];
            } else if (r < 0.73) {
                result = ["border-image", pick(["none", "url(a.png) 30"])];
            } else if (r < 0.74) {
                result = ["all", "unset"];
            } else if (r < 0.79) {
                result = ["margin", several(["0", "1px", "2px", "auto"], 4)];
            } else if (r < 0.84) {
                result = [`margin-${pick(SIDES)}`, pick(["0", "1px", "2px"])];
            } else if (r < 0.88) {
                result = ["margin-inline", several(["0", "1px", "2px", "auto"], 2)];
            } else if (r < 0.92) {
                result = [`margin-inline-${pick(["start", "end"])}`, pick(["0", "1px", "2px", "auto"])];
            } else if (r < 0.935) {
                result = [
                    "flex-flow",
                    [pick(directions), pick(wraps)]
                        .slice(0, 1 + Math.floor(random() * 2))
                        .sort(() => random() - 0.5)
                        .join(" "),
                ];
            } else if (r < 0.95) {
                result = [pick(["flex-direction", "-webkit-flex-direction"]), pick(directions)];
            } else if (r < 0.96) {
                result = ["flex-wrap", pick(wraps)];
            } else if (r < 0.97) {
                result = [pick(["gap", "grid-gap"]), several(["0", "1px", "2px", "normal"], 2)];
            } else if (r < 0.98) {
                result = [pick(["row-gap", "column-gap"]), pick(["0", "1px", "2px"])];
            } else if (r < 0.985) {
                const name = pick(["overflow", "overflow-x", "overflow-y"]);

                result = [
                    name,
                    name === "overflow"
                        ? several(["auto", "hidden", "visible", "scroll"], 2)
                        : pick(["auto", "hidden", "visible", "scroll"]),
                ];
            } else {
                result = ["color", pick(colors)];
            }

            const r2 = random();

            if (r2 < 0.06) {
                result = [
                    "flex",
                    pick(["1", "1 0%", "1 1 0%", "0 0 auto", "auto", "none", "2 1 10px", "1 10px", "0%", "2", "1 0"]),
                ];
            } else if (r2 < 0.1) {
                result = [pick(["flex-grow", "flex-shrink"]), pick(["0", "1", "2"])];
            } else if (r2 < 0.12) {
                result = ["flex-basis", pick(["10px", "auto", "0px"])];
            } else if (r2 < 0.15) {
                result = ["grid-area", pick(["1/2/3/4", "1/2/3", "3/1/4/2"])];
            } else if (r2 < 0.18) {
                result = [pick(["grid-row", "grid-column"]), pick(["1/3", "3/4", "2/auto"])];
            } else if (r2 < 0.22) {
                result = [
                    pick(["grid-row-start", "grid-row-end", "grid-column-start", "grid-column-end"]),
                    pick(["1", "2", "auto", "3"]),
                ];
            }

            const modifier = random();

            if (result[0] !== "all") {
                if (modifier < 0.05) {
                    result[1] = pick(["inherit", "initial", "unset"]);
                } else if (
                    modifier < 0.1 &&
                    /^(border|border-(top|right|bottom|left|block|inline)(-start|-end)?|color)$/.test(result[0])
                ) {
                    // var() in a longhand that is merged is a value of a side: it is not used here
                    result[1] = "var(--x)";
                }
            }

            if (random() < 0.12) {
                result[1] += " !important";
            }

            return result;
        };

        return Array.from({ length: count }, () => Array.from({ length: 1 + Math.floor(random() * 8) }, declaration));
    }

    describe("shorthand cascade", function () {
        for (const seed of [1, 2, 3]) {
            it(`the minified declarations set the same values #${seed}`, async function () {
                const failures = [];

                for (const declarations of generate(seed, 300)) {
                    const css = `a{${declarations.map(([name, value]) => `${name}:${value}`).join(";")}}`;
                    const code = (await transform(css, { beautify: false })).code;

                    for (const mode of Object.keys(modes)) {
                        const expected = cascade(declarations, mode);
                        const actual = cascade(parse(code), mode);
                        const initial = (value, longhand) =>
                            longhand in initialValues && /^(unset|initial)(@|$)/.test(value)
                                ? initialValues[longhand]
                                : value;
                        const different = longhands.filter(
                            (longhand) =>
                                initial(expected[longhand], longhand) !== initial(actual[longhand], longhand) &&
                                !(expected[longhand] === "<unset>" && actual[longhand] === initialValues[longhand]),
                        );

                        if (different.length > 0) {
                            const values = different.map(
                                (longhand) => `${longhand}: ${expected[longhand]} != ${actual[longhand]}`,
                            );

                            failures.push(`[${mode}] ${css} => ${code}: ${values.join(", ")}`);
                            break;
                        }
                    }

                    if (code !== "") {
                        const validated = await transform(code, { validation: true, beautify: false, minify: false });

                        if (validated.errors.length > 0) {
                            failures.push(`invalid output: ${css} => ${code}`);
                        }
                    }
                }

                expect(failures.slice(0, 5)).deep.equals([]);
            });
        }
    });
}
