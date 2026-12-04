/**
 * differential test of the shorthand computation of border-image, view-timeline, scroll-timeline and
 * -webkit-text-stroke: random declarations are minified, the values of the longhands set by the input and by the output
 * are compared with a reference cascade. the minified declarations are valid
 */
export function run(describe, expect, it, transform) {
    const BORDER_IMAGE = [
        "border-image-source",
        "border-image-slice",
        "border-image-width",
        "border-image-outset",
        "border-image-repeat",
    ];
    const VIEW_TIMELINE = ["view-timeline-name", "view-timeline-axis", "view-timeline-inset"];
    const SCROLL_TIMELINE = ["scroll-timeline-name", "scroll-timeline-axis"];
    const TEXT_STROKE = ["-webkit-text-stroke-width", "-webkit-text-stroke-color"];
    const longhands = [...BORDER_IMAGE, ...VIEW_TIMELINE, ...SCROLL_TIMELINE, ...TEXT_STROKE, "color"];

    const initialValues = {
        "border-image-source": "none",
        "border-image-slice": "100% 100% 100% 100%",
        "border-image-width": "1 1 1 1",
        "border-image-outset": "0 0 0 0",
        "border-image-repeat": "stretch stretch",
        "view-timeline-name": "none",
        "view-timeline-axis": "block",
        "view-timeline-inset": "auto auto",
        "scroll-timeline-name": "none",
        "scroll-timeline-axis": "block",
        "-webkit-text-stroke-width": "0",
        "-webkit-text-stroke-color": "currentcolor",
    };

    const colors = ["red", "#f00", "blue", "rgb(0 0 255)", "currentcolor", "green"];
    const normalizedColors = {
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
    const axes = ["block", "inline", "x", "y"];
    const repeats = ["stretch", "repeat", "round", "space"];
    const widths = ["0", "1px", "2px", "thin", "medium"];

    /**
     * the components of a value: the functions are kept together, `/` and `,` are components
     */
    function split(value) {
        const result = [];
        let depth = 0;
        let current = "";
        const flush = () => {
            if (current !== "") {
                result.push(current);
            }

            current = "";
        };

        for (const char of value) {
            if (depth === 0 && (char === "/" || char === ",")) {
                flush();
                result.push(char);
                continue;
            }

            if (depth === 0 && /\s/.test(char)) {
                flush();
                continue;
            }

            current += char;

            if (char === "(") {
                depth++;
            } else if (char === ")" && --depth === 0) {
                flush();
            }
        }

        flush();
        return result;
    }

    /**
     * a number or a length: `0px` is `0`
     */
    const number = (value) => (/^0[a-z]*$/.test(value) ? "0" : value.replace(/^0\./, "."));

    /**
     * the four sides of a box: `top right bottom left`
     */
    function box(values) {
        const [top, right = top, bottom = top, left = right] = values.map(number);

        return [top, right, bottom, left].join(" ");
    }

    /**
     * the longhands of a border-image value
     */
    function borderImage(value) {
        const result = {
            "border-image-source": "none",
            "border-image-slice": ["100%"],
            "border-image-width": ["1"],
            "border-image-outset": ["0"],
            "border-image-repeat": [],
        };
        const parts = [[], [], []];
        let fill = false;
        let slashes = 0;

        for (const token of split(value)) {
            if (token === "/") {
                slashes++;
            } else if (repeats.includes(token)) {
                result["border-image-repeat"].push(token);
            } else if (token === "fill") {
                fill = true;
            } else if (token === "none" || token.includes("(")) {
                result["border-image-source"] = token;
            } else {
                parts[slashes].push(token);
            }
        }

        BORDER_IMAGE.slice(1, 4).forEach((longhand, index) => {
            if (parts[index].length > 0) {
                result[longhand] = parts[index];
            }
        });

        return {
            "border-image-source": result["border-image-source"],
            "border-image-slice": box(result["border-image-slice"]) + (fill ? " fill" : ""),
            "border-image-width": box(result["border-image-width"]),
            "border-image-outset": box(result["border-image-outset"]),
            "border-image-repeat": repeatValue(result["border-image-repeat"]),
        };
    }

    /**
     * border-image-repeat: the vertical value is the horizontal value when it is omitted
     */
    function repeatValue(values) {
        if (values.length === 0) {
            return "stretch stretch";
        }

        return [values[0], values[1] ?? values[0]].join(" ");
    }

    /**
     * the value of a longhand of border-image
     */
    function borderImageLonghand(name, value) {
        const tokens = split(value);

        switch (name) {
            case "border-image-slice": {
                const fill = tokens.includes("fill");

                return box(tokens.filter((token) => token !== "fill")) + (fill ? " fill" : "");
            }
            case "border-image-width":
            case "border-image-outset":
                return box(tokens);
            case "border-image-repeat":
                return repeatValue(tokens);
        }

        return value;
    }

    /**
     * the items of a list of timelines: `--a x, --b`
     */
    function items(value) {
        const result = [[]];

        for (const token of split(value)) {
            if (token === ",") {
                result.push([]);
            } else {
                result[result.length - 1].push(token);
            }
        }

        return result;
    }

    /**
     * an inset: one or two values, the end inset is the start inset when it is omitted
     */
    const inset = (values) => (values.length === 0 ? "auto auto" : [values[0], values[1] ?? values[0]].map(number).join(" "));

    /**
     * the longhands of a view-timeline or a scroll-timeline value
     */
    function timeline(prefix, value) {
        const names = [];
        const axisValues = [];
        const insets = [];

        for (const item of items(value)) {
            const [name, ...rest] = item;

            names.push(name);
            axisValues.push(rest.find((token) => axes.includes(token)) ?? "block");
            insets.push(inset(rest.filter((token) => !axes.includes(token))));
        }

        const result = {
            [`${prefix}-name`]: names.join(", "),
            [`${prefix}-axis`]: axisValues.join(", "),
        };

        if (prefix === "view-timeline") {
            result["view-timeline-inset"] = insets.join(", ");
        }

        return result;
    }

    /**
     * the value of a longhand of a timeline
     */
    function timelineLonghand(name, value) {
        const list = items(value);

        return name.endsWith("-inset") ? list.map(inset).join(", ") : list.map((item) => item.join(" ")).join(", ");
    }

    /**
     * the longhands of a -webkit-text-stroke value
     */
    function textStroke(value) {
        const result = { "-webkit-text-stroke-width": "0", "-webkit-text-stroke-color": "currentcolor" };

        for (const token of split(value)) {
            if (widths.includes(token) || /^[0-9.]+px$/.test(token)) {
                result["-webkit-text-stroke-width"] = number(token);
            } else {
                result["-webkit-text-stroke-color"] = normalizedColors[token.toLowerCase()] ?? token;
            }
        }

        return result;
    }

    /**
     * the longhands set by a declaration, with their value
     */
    function expand(name, value) {
        const wide = /^(inherit|initial|unset|revert|revert-layer)$/.test(value);
        const opaque = (properties) =>
            Object.fromEntries(properties.map((property) => [property, `${value}@${name}`]));

        if (name === "all") {
            return Object.fromEntries(longhands.map((longhand) => [longhand, "unset"]));
        }

        // border resets border-image
        if (name === "border") {
            return Object.fromEntries(BORDER_IMAGE.map((longhand) => [longhand, initialValues[longhand]]));
        }

        const shorthands = {
            "border-image": [BORDER_IMAGE, borderImage],
            "view-timeline": [VIEW_TIMELINE, (value) => timeline("view-timeline", value)],
            "scroll-timeline": [SCROLL_TIMELINE, (value) => timeline("scroll-timeline", value)],
            "-webkit-text-stroke": [TEXT_STROKE, textStroke],
        };

        if (name in shorthands) {
            const [properties, parse] = shorthands[name];

            return wide || value.includes("var(") ? opaque(properties) : parse(value);
        }

        if (!longhands.includes(name)) {
            throw new Error(`unexpected property ${name}: ${value}`);
        }

        if (wide || value.includes("var(")) {
            return opaque([name]);
        }

        if (BORDER_IMAGE.includes(name)) {
            return { [name]: borderImageLonghand(name, value) };
        }

        if (name.includes("-timeline-")) {
            return { [name]: timelineLonghand(name, value) };
        }

        if (name === "-webkit-text-stroke-width") {
            return { [name]: number(value) };
        }

        return { [name]: normalizedColors[value.toLowerCase()] ?? value };
    }

    /**
     * the values of the longhands after the cascade of the declarations. the lists of a timeline are repeated or
     * truncated to the number of names (coordinated value lists)
     */
    function cascade(declarations) {
        const state = {};

        for (let [name, value] of declarations) {
            const important = /!important$/.test(value);

            value = value.replace(/\s*!important$/, "").trim();

            for (const [longhand, result] of Object.entries(expand(name, value))) {
                if (state[longhand]?.important && !important) {
                    continue;
                }

                state[longhand] = { value: result, important };
            }
        }

        const values = Object.fromEntries(
            longhands.map((longhand) => [
                longhand,
                state[longhand] == null
                    ? "<unset>"
                    : `${state[longhand].value}${state[longhand].important ? " !important" : ""}`,
            ]),
        );

        for (const [name, others] of [
            ["view-timeline-name", ["view-timeline-axis", "view-timeline-inset"]],
            ["scroll-timeline-name", ["scroll-timeline-axis"]],
        ]) {
            const count = state[name] == null || state[name].value.includes("@") ? 0 : state[name].value.split(", ").length;

            // the number of names is not known: a list of identical items is repeated to any number of items
            for (const other of count === 0 ? others : []) {
                const list = values[other].replace(/ !important$/, "").split(", ");

                if (list.every((item) => item === list[0])) {
                    values[other] = list[0] + (state[other]?.important ? " !important" : "");
                }
            }

            for (const other of count === 0 ? [] : others) {
                if (state[other] != null && !state[other].value.includes("@")) {
                    const list = state[other].value.split(", ");

                    values[other] =
                        Array.from({ length: count }, (_, index) => list[index % list.length]).join(", ") +
                        (state[other].important ? " !important" : "");
                }
            }
        }

        return values;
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

            return [declaration.slice(0, index).trim(), declaration.slice(index + 1).replace(/!important$/, " !important").trim()];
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
        const shuffle = (list) => list.sort(() => random() - 0.5);

        const sources = ["none", "url(a.png)", "linear-gradient(red,blue)"];
        const slices = ["30", "100%", "10%", "0", "1"];
        const imageWidths = ["1", "2px", "auto", "10%", "0"];
        const outsets = ["0", "1px", "2", "0px"];
        const names = ["none", "--a", "--b"];
        const insets = ["auto", "0", "10px", "5%"];

        const slice = () => several(slices, 4) + (random() < 0.3 ? " fill" : "");
        const borderImage = () => {
            const groups = [];

            if (random() < 0.7) {
                groups.push(pick(sources));
            }

            if (random() < 0.7) {
                let group = slice();
                const r = random();

                if (r < 0.3) {
                    group += " / " + several(imageWidths, 4);
                } else if (r < 0.5) {
                    group += " / " + several(imageWidths, 4) + " / " + several(outsets, 4);
                } else if (r < 0.6) {
                    group += " / / " + several(outsets, 4);
                }

                groups.push(group);
            }

            if (random() < 0.5) {
                groups.push(several(repeats, 2));
            }

            return groups.length === 0 ? pick(sources) : shuffle(groups).join(" ");
        };
        const timelineItem = (view) => {
            const parts = [];

            if (random() < 0.5) {
                parts.push(pick(axes));
            }

            if (view && random() < 0.5) {
                parts.push(several(insets, 2));
            }

            return [pick(names), ...shuffle(parts)].join(" ");
        };
        const list = (item) => Array.from({ length: random() < 0.8 ? 1 : 2 }, item).join(", ");
        const textStroke = () => {
            const parts = [];

            if (random() < 0.7) {
                parts.push(pick(widths));
            }

            if (random() < 0.7 || parts.length === 0) {
                parts.push(pick(colors));
            }

            return shuffle(parts).join(" ");
        };

        const declaration = () => {
            const r = random();
            let result;

            if (r < 0.12) {
                result = ["border-image", borderImage()];
            } else if (r < 0.18) {
                result = ["border-image-source", pick(sources)];
            } else if (r < 0.24) {
                result = ["border-image-slice", slice()];
            } else if (r < 0.29) {
                result = ["border-image-width", several(imageWidths, 4)];
            } else if (r < 0.34) {
                result = ["border-image-outset", several(outsets, 4)];
            } else if (r < 0.39) {
                result = ["border-image-repeat", several(repeats, 2)];
            } else if (r < 0.41) {
                result = ["border", "0"];
            } else if (r < 0.49) {
                result = ["view-timeline", list(() => timelineItem(true))];
            } else if (r < 0.54) {
                result = ["view-timeline-name", list(() => pick(names))];
            } else if (r < 0.59) {
                result = ["view-timeline-axis", list(() => pick(axes))];
            } else if (r < 0.64) {
                result = ["view-timeline-inset", list(() => several(insets, 2))];
            } else if (r < 0.7) {
                result = ["scroll-timeline", list(() => timelineItem(false))];
            } else if (r < 0.74) {
                result = ["scroll-timeline-name", list(() => pick(names))];
            } else if (r < 0.78) {
                result = ["scroll-timeline-axis", list(() => pick(axes))];
            } else if (r < 0.86) {
                result = ["-webkit-text-stroke", textStroke()];
            } else if (r < 0.9) {
                result = ["-webkit-text-stroke-width", pick(widths)];
            } else if (r < 0.94) {
                result = ["-webkit-text-stroke-color", pick(colors)];
            } else if (r < 0.95) {
                result = ["all", "unset"];
            } else {
                result = ["color", pick(colors)];
            }

            const modifier = random();

            if (result[0] !== "all") {
                if (modifier < 0.04) {
                    result[1] = pick(["inherit", "initial", "unset"]);
                } else if (modifier < 0.07) {
                    result[1] = "var(--x)";
                }
            }

            if (random() < 0.1) {
                result[1] += " !important";
            }

            return result;
        };

        return Array.from({ length: count }, () => Array.from({ length: 1 + Math.floor(random() * 8) }, declaration));
    }

    describe("shorthand cascade: border-image, view-timeline, scroll-timeline, -webkit-text-stroke", function () {
        for (const seed of [1, 2, 3, 4]) {
            it(`the minified declarations set the same values #${seed}`, async function () {
                const failures = [];

                for (const declarations of generate(seed, 400)) {
                    const css = `a{${declarations.map(([name, value]) => `${name}:${value}`).join(";")}}`;
                    const code = (await transform(css, { beautify: false })).code;
                    const expected = cascade(declarations);
                    const actual = cascade(parse(code));
                    const different = longhands.filter((longhand) => expected[longhand] !== actual[longhand]);

                    if (different.length > 0) {
                        const values = different.map(
                            (longhand) => `${longhand}: ${expected[longhand]} != ${actual[longhand]}`,
                        );

                        failures.push(`${css} => ${code}: ${values.join(", ")}`);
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
