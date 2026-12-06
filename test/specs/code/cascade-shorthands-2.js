/**
 * differential test of the shorthand computation of mask, mask-border, -webkit-mask-box-image, -webkit-border-before and
 * contain-intrinsic-size:
 * random declarations are minified, the values of the longhands set by the input and by the output are compared with a
 * reference cascade. the minified declarations are valid
 */
export function run(describe, expect, it, transform) {
    const MASK_BORDER = [
        "mask-border-source",
        "mask-border-slice",
        "mask-border-width",
        "mask-border-outset",
        "mask-border-repeat",
        "mask-border-mode",
    ];
    const MASK = [
        "mask-image",
        "mask-position",
        "mask-size",
        "mask-repeat",
        "mask-origin",
        "mask-clip",
        "mask-composite",
        "mask-mode",
    ];
    const BORDER_BEFORE = ["-webkit-border-before-width", "-webkit-border-before-style", "-webkit-border-before-color"];
    const INTRINSIC_SIZE = ["contain-intrinsic-width", "contain-intrinsic-height"];
    // the logical property is not merged with the physical properties
    const longhands = [
        ...MASK,
        ...MASK_BORDER,
        ...BORDER_BEFORE,
        ...INTRINSIC_SIZE,
        "contain-intrinsic-block-size",
        "color",
    ];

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
    const repeats = ["stretch", "repeat", "round", "space"];
    const modes = ["alpha", "luminance"];
    const boxes = ["content-box", "padding-box", "border-box", "fill-box"];
    const composites = ["add", "subtract", "intersect", "exclude"];
    const maskModes = ["alpha", "luminance", "match-source"];
    const maskRepeats = ["repeat", "no-repeat", "repeat-x", "repeat-y", "space", "round"];
    const widths = ["0", "1px", "2px", "thin", "medium"];
    const styles = ["none", "solid", "dashed", "double", "hidden"];
    const sizes = ["none", "100px", "0", "0px", "2em"];

    /**
     * the components of a value: the functions are kept together, `/` is a component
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
     * the vertical value is the horizontal value when it is omitted
     */
    function repeatValue(values) {
        return values.length === 0 ? "stretch stretch" : [values[0], values[1] ?? values[0]].join(" ");
    }

    /**
     * the items of a list: `a, b`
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
     * a position: the second value of a position of one value is `50%`, `0%` is `0`
     */
    const position = (tokens) =>
        [tokens[0], tokens[1] ?? "50%"].map((value) => (value === "0%" ? "0" : number(value))).join(" ");

    /**
     * a size: the second value of a size of one value is `auto`
     */
    const size = (tokens) =>
        tokens[0] === "cover" || tokens[0] === "contain" ? tokens[0] : [tokens[0], tokens[1] ?? "auto"].map(number).join(" ");

    /**
     * a repeat: `repeat-x` is `repeat no-repeat`, the vertical value is the horizontal value when it is omitted
     */
    const maskRepeat = (tokens) =>
        tokens[0] === "repeat-x"
            ? "repeat no-repeat"
            : tokens[0] === "repeat-y"
              ? "no-repeat repeat"
              : [tokens[0], tokens[1] ?? tokens[0]].join(" ");

    /**
     * the longhands of a mask value: each layer sets every longhand. one box is the origin and the clip, `no-clip` is
     * the clip. mask resets mask-border
     */
    function mask(value) {
        const layers = items(value).map((tokens) => {
            const layer = { "mask-image": "none", "mask-composite": "add", "mask-mode": "match-source" };
            const positions = [];
            const sizes = [];
            const repeats = [];
            const layerBoxes = [];
            let slash = false;

            for (const token of tokens) {
                if (token === "/") {
                    slash = true;
                } else if (token === "none" || token.includes("(")) {
                    layer["mask-image"] = token;
                } else if (maskRepeats.includes(token)) {
                    repeats.push(token);
                } else if (boxes.includes(token) || token === "no-clip") {
                    layerBoxes.push(token);
                } else if (composites.includes(token)) {
                    layer["mask-composite"] = token;
                } else if (maskModes.includes(token)) {
                    layer["mask-mode"] = token;
                } else if (slash) {
                    sizes.push(token);
                } else {
                    positions.push(token);
                }
            }

            layer["mask-position"] = positions.length === 0 ? "0 0" : position(positions);
            layer["mask-size"] = sizes.length === 0 ? "auto auto" : size(sizes);
            layer["mask-repeat"] = repeats.length === 0 ? "repeat repeat" : maskRepeat(repeats);
            layer["mask-origin"] = layerBoxes[0] === undefined || layerBoxes[0] === "no-clip" ? "border-box" : layerBoxes[0];
            layer["mask-clip"] = layerBoxes.at(-1) ?? "border-box";

            return layer;
        });

        return {
            ...Object.fromEntries(MASK.map((longhand) => [longhand, layers.map((layer) => layer[longhand]).join(", ")])),
            ...maskBorder("none"),
        };
    }

    /**
     * the value of a longhand of mask
     */
    function maskLonghand(name, value) {
        const normalize = {
            "mask-position": position,
            "mask-size": size,
            "mask-repeat": maskRepeat,
        }[name];

        return items(value)
            .map((tokens) => (normalize === undefined ? tokens.join(" ") : normalize(tokens)))
            .join(", ");
    }

    /**
     * the longhands of a mask-border value: the initial values of the mask
     */
    function maskBorder(value) {
        const result = {
            "mask-border-source": "none",
            "mask-border-slice": ["0"],
            "mask-border-width": ["auto"],
            "mask-border-outset": ["0"],
            "mask-border-repeat": [],
            "mask-border-mode": "alpha",
        };
        const parts = [[], [], []];
        let fill = false;
        let slashes = 0;

        for (const token of split(value)) {
            if (token === "/") {
                slashes++;
            } else if (repeats.includes(token)) {
                result["mask-border-repeat"].push(token);
            } else if (modes.includes(token)) {
                result["mask-border-mode"] = token;
            } else if (token === "fill") {
                fill = true;
            } else if (token === "none" || token.includes("(")) {
                result["mask-border-source"] = token;
            } else {
                parts[slashes].push(token);
            }
        }

        MASK_BORDER.slice(1, 4).forEach((longhand, index) => {
            if (parts[index].length > 0) {
                result[longhand] = parts[index];
            }
        });

        return {
            "mask-border-source": result["mask-border-source"],
            "mask-border-slice": box(result["mask-border-slice"]) + (fill ? " fill" : ""),
            "mask-border-width": box(result["mask-border-width"]),
            "mask-border-outset": box(result["mask-border-outset"]),
            "mask-border-repeat": repeatValue(result["mask-border-repeat"]),
            "mask-border-mode": result["mask-border-mode"],
        };
    }

    /**
     * the value of a longhand of mask-border
     */
    function maskBorderLonghand(name, value) {
        const tokens = split(value);

        switch (name) {
            case "mask-border-slice": {
                const fill = tokens.includes("fill");

                return box(tokens.filter((token) => token !== "fill")) + (fill ? " fill" : "");
            }
            case "mask-border-width":
            case "mask-border-outset":
                return box(tokens);
            case "mask-border-repeat":
                return repeatValue(tokens);
        }

        return value;
    }

    /**
     * the longhands of a -webkit-border-before value
     */
    function borderBefore(value) {
        const result = {
            "-webkit-border-before-width": "medium",
            "-webkit-border-before-style": "none",
            "-webkit-border-before-color": "currentcolor",
        };

        for (const token of split(value)) {
            if (widths.includes(token) || /^[0-9.]+px$/.test(token)) {
                result["-webkit-border-before-width"] = number(token);
            } else if (styles.includes(token)) {
                result["-webkit-border-before-style"] = token;
            } else {
                result["-webkit-border-before-color"] = normalizedColors[token.toLowerCase()] ?? token;
            }
        }

        return result;
    }

    /**
     * the values of contain-intrinsic-size: `auto` is a part of the value that follows it, a value sets the width and
     * the height
     */
    function intrinsicSize(value) {
        const values = [];
        let auto = false;

        for (const token of split(value)) {
            if (token === "auto") {
                auto = true;
                continue;
            }

            values.push((auto ? "auto " : "") + number(token));
            auto = false;
        }

        return { "contain-intrinsic-width": values[0], "contain-intrinsic-height": values[1] ?? values[0] };
    }

    /**
     * the value of a longhand of contain-intrinsic-size
     */
    const intrinsicSizeLonghand = (value) => split(value).map(number).join(" ");

    /**
     * the longhands set by a declaration, with their value
     */
    function expand(name, value) {
        const wide = /^(inherit|initial|unset|revert|revert-layer)$/.test(value);
        const opaque = (properties) =>
            Object.fromEntries(properties.map((property) => [property, `${value}@${name}`]));

        // the longhands of the legacy alias are the longhands of the standard property
        if (name.startsWith("-webkit-mask-box-image-")) {
            name = name.replace("-webkit-mask-box-image-", "mask-border-");
        }

        // the identical values of the properties of a set that contain var() are merged into the shorthand:
        // `contain-intrinsic-width: var(--x); contain-intrinsic-height: var(--x)` is `contain-intrinsic-size: var(--x)`
        if (value.includes("var(") && !wide && INTRINSIC_SIZE.includes(name)) {
            return { [name]: `${value}@var` };
        }

        if (value.includes("var(") && !wide && name === "contain-intrinsic-size" && split(value).filter((token) => token !== "auto").length === 1) {
            return Object.fromEntries(INTRINSIC_SIZE.map((longhand) => [longhand, `${value}@var`]));
        }

        const shorthands = {
            // mask resets mask-border
            mask: [[...MASK, ...MASK_BORDER], mask],
            "mask-border": [MASK_BORDER, maskBorder],
            // the legacy alias of mask-border
            "-webkit-mask-box-image": [MASK_BORDER, maskBorder],
            "-webkit-border-before": [BORDER_BEFORE, borderBefore],
            "contain-intrinsic-size": [INTRINSIC_SIZE, intrinsicSize],
        };

        if (name in shorthands) {
            const [properties, parse] = shorthands[name];

            return wide || value.includes("var(") ? opaque(properties) : parse(value);
        }

        // the longhand of the standard property is the longhand of the alias
        if (name === "border-block-start-color") {
            name = "-webkit-border-before-color";
        }

        if (!longhands.includes(name)) {
            throw new Error(`unexpected property ${name}: ${value}`);
        }

        if (wide || value.includes("var(")) {
            return opaque([name]);
        }

        if (MASK_BORDER.includes(name)) {
            return { [name]: maskBorderLonghand(name, value) };
        }

        if (MASK.includes(name)) {
            return { [name]: maskLonghand(name, value) };
        }

        if (INTRINSIC_SIZE.includes(name) || name === "contain-intrinsic-block-size") {
            return { [name]: intrinsicSizeLonghand(value) };
        }

        if (name === "-webkit-border-before-width") {
            return { [name]: number(value) };
        }

        return { [name]: normalizedColors[value.toLowerCase()] ?? value };
    }

    /**
     * the values of the longhands after the cascade of the declarations. a border whose style is `none` or `hidden` has
     * no width: `-webkit-border-before: none` is `-webkit-border-before: 0`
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

        // the lists of the longhands of mask are repeated or truncated to the number of images (coordinated value lists)
        const images = state["mask-image"];

        if (images != null && !images.value.includes("@")) {
            const count = images.value.split(", ").length;

            for (const longhand of MASK.slice(1)) {
                if (state[longhand] != null && !state[longhand].value.includes("@")) {
                    const list = state[longhand].value.split(", ");

                    state[longhand].value = Array.from({ length: count }, (_, index) => list[index % list.length]).join(", ");
                }
            }
        }

        const style = state["-webkit-border-before-style"];
        const width = state["-webkit-border-before-width"];

        if (style != null && width != null && /^(none|hidden)$/.test(style.value)) {
            width.value = "0";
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

            return [
                declaration.slice(0, index).trim(),
                declaration
                    .slice(index + 1)
                    .replace(/!important$/, " !important")
                    .trim(),
            ];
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

        const slice = () => several(slices, 4) + (random() < 0.3 ? " fill" : "");
        const maskPositions = ["0 0", "10px 20px", "50%", "0 50%", "5% 0"];
        const maskSizes = ["auto", "10px", "10px auto", "cover", "auto 5%"];
        const list = (item) => Array.from({ length: random() < 0.8 ? 1 : 2 }, item).join(", ");
        const maskLayer = () => {
            const parts = [];

            if (random() < 0.7) {
                parts.push(pick(sources));
            }

            if (random() < 0.4) {
                parts.push(pick(maskPositions) + (random() < 0.4 ? " / " + pick(maskSizes) : ""));
            }

            if (random() < 0.4) {
                parts.push(pick(maskRepeats));
            }

            if (random() < 0.3) {
                const r = random();

                parts.push(r < 0.4 ? pick(boxes) : r < 0.7 ? pick(boxes) + " " + pick(boxes) : r < 0.9 ? pick(boxes) + " no-clip" : "no-clip");
            }

            if (random() < 0.2) {
                parts.push(pick(composites));
            }

            if (random() < 0.2) {
                parts.push(pick(maskModes));
            }

            return parts.length === 0 ? pick(sources) : shuffle(parts).join(" ");
        };
        const maskBorder = () => {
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

            if (random() < 0.3) {
                groups.push(pick(modes));
            }

            return groups.length === 0 ? pick(sources) : shuffle(groups).join(" ");
        };
        // the image, the slice and the repeat, or a value of mask-border
        const webkitMaskBoxImage = () => {
            if (random() < 0.2) {
                return maskBorder();
            }

            const groups = [];

            if (random() < 0.7) {
                groups.push(pick(sources));
            }

            if (random() < 0.6) {
                groups.push(slice());
            }

            if (random() < 0.5) {
                groups.push(several(repeats, 2));
            }

            return groups.length === 0 ? pick(sources) : shuffle(groups).join(" ");
        };
        const borderBefore = () => {
            const parts = [];

            if (random() < 0.6) {
                parts.push(pick(widths));
            }

            if (random() < 0.6) {
                parts.push(pick(styles));
            }

            if (random() < 0.6 || parts.length === 0) {
                parts.push(pick(colors));
            }

            return shuffle(parts).join(" ");
        };
        const size = () => (random() < 0.4 ? "auto " : "") + pick(sizes);
        const intrinsicSize = () => (random() < 0.5 ? size() : size() + " " + size());

        const declaration = () => {
            const r = random();
            let result;

            if (random() < 0.35) {
                const m = random();

                if (m < 0.3) {
                    result = ["mask", list(maskLayer)];
                } else if (m < 0.4) {
                    result = ["mask-image", list(() => pick(sources))];
                } else if (m < 0.48) {
                    result = ["mask-position", list(() => pick(maskPositions))];
                } else if (m < 0.56) {
                    result = ["mask-size", list(() => pick(maskSizes))];
                } else if (m < 0.64) {
                    result = ["mask-repeat", list(() => pick(maskRepeats))];
                } else if (m < 0.72) {
                    result = ["mask-origin", list(() => pick(boxes))];
                } else if (m < 0.8) {
                    result = ["mask-clip", list(() => pick([...boxes, "no-clip"]))];
                } else if (m < 0.88) {
                    result = ["mask-composite", list(() => pick(composites))];
                } else {
                    result = ["mask-mode", list(() => pick(maskModes))];
                }
            } else if (r < 0.1) {
                result = ["mask-border", maskBorder()];
            } else if (r < 0.14) {
                result = ["mask-border-source", pick(sources)];
            } else if (r < 0.18) {
                result = ["mask-border-slice", slice()];
            } else if (r < 0.22) {
                result = ["mask-border-width", several(imageWidths, 4)];
            } else if (r < 0.26) {
                result = ["mask-border-outset", several(outsets, 4)];
            } else if (r < 0.3) {
                result = ["mask-border-repeat", several(repeats, 2)];
            } else if (r < 0.33) {
                result = ["mask-border-mode", pick(modes)];
            } else if (r < 0.4) {
                const w = random();

                // the legacy alias and its longhands
                if (w < 0.3) {
                    result = ["-webkit-mask-box-image", webkitMaskBoxImage()];
                } else if (w < 0.5) {
                    result = ["-webkit-mask-box-image-source", pick(sources)];
                } else if (w < 0.7) {
                    result = ["-webkit-mask-box-image-slice", slice()];
                } else if (w < 0.85) {
                    result = ["-webkit-mask-box-image-repeat", several(repeats, 2)];
                } else {
                    result = ["-webkit-mask-box-image-width", several(imageWidths, 4)];
                }
            } else if (r < 0.44) {
                result = ["-webkit-border-before", borderBefore()];
            } else if (r < 0.5) {
                result = ["-webkit-border-before-width", pick(widths)];
            } else if (r < 0.56) {
                result = ["-webkit-border-before-style", pick(styles)];
            } else if (r < 0.62) {
                result = ["-webkit-border-before-color", pick(colors)];
            } else if (r < 0.64) {
                result = ["border-block-start-color", pick(colors)];
            } else if (r < 0.74) {
                result = ["contain-intrinsic-size", intrinsicSize()];
            } else if (r < 0.82) {
                result = ["contain-intrinsic-width", size()];
            } else if (r < 0.9) {
                result = ["contain-intrinsic-height", size()];
            } else if (r < 0.92) {
                result = ["contain-intrinsic-block-size", size()];
            } else {
                result = ["color", pick(colors)];
            }

            const modifier = random();

            if (modifier < 0.04) {
                result[1] = pick(["inherit", "initial", "unset"]);
            } else if (modifier < 0.07) {
                result[1] = "var(--x)";
            }

            if (random() < 0.1) {
                result[1] += " !important";
            }

            return result;
        };

        return Array.from({ length: count }, () => Array.from({ length: 1 + Math.floor(random() * 8) }, declaration));
    }

    describe("shorthand cascade: mask, mask-border, -webkit-mask-box-image, -webkit-border-before, contain-intrinsic-size", function () {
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
