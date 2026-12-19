/**
 * differential test of the shorthand computation of font-variant (merged into font), font-synthesis and offset: random
 * declarations are minified, the values of the longhands set by the input and by the output are compared with a
 * reference cascade. the minified declarations are valid
 */
export function run(describe, expect, it, transform) {
    const FONT = ["font-style", "font-weight", "font-size", "line-height", "font-family"];
    // the quotes of a family name made of identifiers are removed by the minification: `"Segoe UI"` is `Segoe UI`
    const family = (value) =>
        value
            .split(/\s*,\s*/)
            .map((name) => name.replace(/^(["'])(.*)\1$/, "$2"))
            .join(", ");
    const VARIANT = [
        "font-variant-ligatures",
        "font-variant-caps",
        "font-variant-alternates",
        "font-variant-numeric",
        "font-variant-east-asian",
        "font-variant-position",
        "font-variant-emoji",
    ];
    const SYNTHESIS = ["font-synthesis-weight", "font-synthesis-style", "font-synthesis-small-caps", "font-synthesis-position"];
    const OFFSET = ["offset-position", "offset-path", "offset-distance", "offset-rotate", "offset-anchor"];
    const longhands = [...FONT, ...VARIANT, ...SYNTHESIS, ...OFFSET, "color"];

    // the keywords of the longhands of font-variant
    const variantKeywords = {
        "font-variant-ligatures": [
            "common-ligatures",
            "no-common-ligatures",
            "discretionary-ligatures",
            "no-discretionary-ligatures",
            "historical-ligatures",
            "no-historical-ligatures",
            "contextual",
            "no-contextual",
        ],
        "font-variant-caps": ["small-caps", "all-small-caps", "petite-caps", "all-petite-caps", "unicase", "titling-caps"],
        "font-variant-alternates": ["historical-forms"],
        "font-variant-numeric": [
            "lining-nums",
            "oldstyle-nums",
            "proportional-nums",
            "tabular-nums",
            "diagonal-fractions",
            "stacked-fractions",
            "ordinal",
            "slashed-zero",
        ],
        "font-variant-east-asian": [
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
        "font-variant-position": ["sub", "super"],
        "font-variant-emoji": ["text", "emoji", "unicode"],
    };
    const boxes = ["content-box", "padding-box", "border-box", "fill-box", "stroke-box", "view-box"];

    /**
     * the components of a value: the functions and the strings are kept together, `/` is a component
     */
    function split(value) {
        const result = [];
        let depth = 0;
        let quote = null;
        let current = "";
        const flush = () => {
            if (current !== "") {
                result.push(current);
            }

            current = "";
        };

        for (const char of value) {
            if (quote !== null) {
                current += char;

                if (char === quote) {
                    quote = null;
                }

                continue;
            }

            if (char === '"' || char === "'") {
                quote = char;
                current += char;
                continue;
            }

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
     * a length or a percentage: `0px` and `0%` are `0`
     */
    const number = (value) => (/^0[a-z%]*$/.test(value) ? "0" : value);

    /**
     * the order of the keywords of a longhand is not significant
     */
    const sorted = (tokens) => [...tokens].sort().join(" ");

    // font

    const fontWeights = { normal: "400", bold: "700" };

    /**
     * the longhands of a font value: font resets the longhands of font-variant, its variant is the caps
     */
    function font(value) {
        const tokens = split(value);
        const result = {
            "font-style": "normal",
            "font-weight": "400",
            "line-height": "normal",
            ...Object.fromEntries(VARIANT.map((longhand) => [longhand, "normal"])),
        };
        let index = 0;

        for (; index < tokens.length; index++) {
            const token = tokens[index];

            if (token === "normal") {
                continue;
            }

            if (token === "italic") {
                result["font-style"] = token;
            } else if (token === "small-caps") {
                result["font-variant-caps"] = token;
            } else if (token in fontWeights || /^[0-9]+$/.test(token)) {
                result["font-weight"] = fontWeights[token] ?? token;
            } else {
                break;
            }
        }

        result["font-size"] = number(tokens[index++]);

        if (tokens[index] === "/") {
            result["line-height"] = number(tokens[index + 1]);
            index += 2;
        }

        result["font-family"] = family(tokens.slice(index).join(" "));
        return result;
    }

    /**
     * the longhands of a font-variant value: `none` is the ligatures, a keyword is a value of its longhand
     */
    function variant(value) {
        const result = Object.fromEntries(VARIANT.map((longhand) => [longhand, []]));

        if (value === "none") {
            return { ...variant("normal"), "font-variant-ligatures": "none" };
        }

        for (const token of split(value)) {
            if (token === "normal") {
                continue;
            }

            const longhand =
                VARIANT.find((longhand) => variantKeywords[longhand].includes(token)) ??
                // stylistic(), swash(), ...
                "font-variant-alternates";

            result[longhand].push(token);
        }

        return Object.fromEntries(
            VARIANT.map((longhand) => [longhand, result[longhand].length === 0 ? "normal" : sorted(result[longhand])]),
        );
    }

    /**
     * the longhands of a font-synthesis value: a keyword sets its longhand to `auto`, the omitted keywords set it to
     * `none`
     */
    function synthesis(value) {
        const tokens = split(value);

        return Object.fromEntries(
            SYNTHESIS.map((longhand) => [longhand, tokens.includes(longhand.slice("font-synthesis-".length)) ? "auto" : "none"]),
        );
    }

    // offset

    /**
     * a rotation: `auto 0deg` is `auto`, the order of the keyword and the angle is not significant
     */
    function rotate(tokens) {
        const keyword = tokens.find((token) => token === "auto" || token === "reverse");
        const angle = tokens.find((token) => token !== keyword);

        return angle === undefined || /^0[a-z]*$/.test(angle) ? (keyword ?? "0deg") : keyword === undefined ? angle : keyword + " " + angle;
    }

    /**
     * the longhands of an offset value: the position precedes the path, the distance and the rotation follow the path,
     * the anchor follows `/`
     */
    function offset(value) {
        const tokens = split(value);
        const slash = tokens.indexOf("/");
        const main = slash === -1 ? tokens : tokens.slice(0, slash);
        const isPath = (token) => token === "none" || token.includes("(") || boxes.includes(token);
        const start = main.findIndex(isPath);
        const position = start === -1 ? main : main.slice(0, start);
        let index = start === -1 ? main.length : start;
        const path = [];

        while (index < main.length && isPath(main[index])) {
            path.push(main[index++]);
        }

        const rest = main.slice(index);
        const distance = rest.find((token) => /^-?[0-9.]+(px|%)?$/.test(token) && !/deg$/.test(token));
        const rotation = rest.filter((token) => token !== distance);

        return {
            "offset-position": position.length === 0 ? "normal" : position.map(number).join(" "),
            "offset-path": path.length === 0 ? "none" : sorted(path),
            "offset-distance": distance === undefined ? "0" : number(distance),
            "offset-rotate": rotation.length === 0 ? "auto" : rotate(rotation),
            "offset-anchor": slash === -1 ? "auto" : tokens.slice(slash + 1).map(number).join(" "),
        };
    }

    /**
     * the value of a longhand
     */
    function longhand(name, value) {
        if (VARIANT.includes(name)) {
            return value === "normal" || value === "none" ? value : sorted(split(value));
        }

        switch (name) {
            case "font-weight":
                return fontWeights[value] ?? value;
            case "font-size":
            case "line-height":
            case "offset-distance":
                return number(value);
            case "font-family":
                return family(value);
            case "offset-position":
            case "offset-anchor":
                return split(value).map(number).join(" ");
            case "offset-path":
                return sorted(split(value));
            case "offset-rotate":
                return rotate(split(value));
        }

        return value;
    }

    /**
     * the longhands set by a declaration, with their value
     */
    function expand(name, value) {
        const wide = /^(inherit|initial|unset|revert|revert-layer)$/.test(value);
        const opaque = (properties) => Object.fromEntries(properties.map((property) => [property, `${value}@${name}`]));

        if (name === "all") {
            return Object.fromEntries(longhands.map((longhand) => [longhand, "unset"]));
        }

        const shorthands = {
            // font resets the longhands of font-variant
            font: [[...FONT, ...VARIANT], font],
            "font-variant": [VARIANT, variant],
            "font-synthesis": [SYNTHESIS, synthesis],
            offset: [OFFSET, offset],
        };

        if (name in shorthands) {
            const [properties, parse] = shorthands[name];

            return wide || value.includes("var(") ? opaque(properties) : parse(value);
        }

        if (!longhands.includes(name)) {
            throw new Error(`unexpected property ${name}: ${value}`);
        }

        return wide || value.includes("var(") ? opaque([name]) : { [name]: longhand(name, value) };
    }

    /**
     * the values of the longhands after the cascade of the declarations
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
     * the initial values of the longhands that font sets when the longhands are merged into font: font-size and
     * font-family are required, the others are their initial value
     */
    const initialValues = {
        "font-style": "normal",
        "font-weight": "400",
        "line-height": "normal",
        ...Object.fromEntries(VARIANT.map((longhand) => [longhand, "normal"])),
    };

    /**
     * true if the values of a longhand are the same: a longhand of font that is not set by the input is set to its
     * initial value by the output, when the output merges the declarations into font
     */
    function same(expected, actual, longhand) {
        return expected === actual || (expected === "<unset>" && actual.replace(/ !important$/, "") === initialValues[longhand]);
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
        let quote = null;
        let current = "";

        for (const char of body) {
            if (quote !== null) {
                quote = char === quote ? null : quote;
            } else if (char === '"' || char === "'") {
                quote = char;
            } else if (char === "(") {
                depth++;
            } else if (char === ")") {
                depth--;
            } else if (char === ";" && depth === 0) {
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
                    // `path("M0 0")10px` is `path("M0 0") 10px`
                    .replace(/\)(?=[a-z0-9-])/g, ") ")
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
        const shuffle = (list) => list.sort(() => random() - 0.5);
        const maybe = (probability, value) => (random() < probability ? value() : null);
        const join = (parts) => parts.filter((part) => part !== null).join(" ");

        const families = ["serif", "Arial, sans-serif", '"Segoe UI", serif', "Foo bold"];
        const fontValue = () =>
            join([
                ...shuffle([
                    maybe(0.3, () => pick(["normal", "italic"])),
                    maybe(0.4, () => pick(["normal", "small-caps"])),
                    maybe(0.4, () => pick(["normal", "bold", "700", "300"])),
                ]),
                pick(["12px", "1em", "small"]) + (random() < 0.4 ? "/" + pick(["normal", "1.5", "20px"]) : ""),
                pick(families),
            ]);

        // the values of the longhands of font-variant: a group of values is written together
        const variantValues = {
            "font-variant-ligatures": () =>
                join([
                    maybe(0.6, () => pick(["common-ligatures", "no-common-ligatures"])),
                    maybe(0.4, () => pick(["discretionary-ligatures", "no-discretionary-ligatures"])),
                    maybe(0.3, () => pick(["contextual", "no-contextual"])),
                ]) || "historical-ligatures",
            "font-variant-caps": () => pick(variantKeywords["font-variant-caps"]),
            "font-variant-alternates": () => pick(["historical-forms", "stylistic(foo)", "swash(bar) historical-forms"]),
            "font-variant-numeric": () =>
                join([
                    maybe(0.5, () => pick(["lining-nums", "oldstyle-nums"])),
                    maybe(0.4, () => pick(["proportional-nums", "tabular-nums"])),
                    maybe(0.3, () => "slashed-zero"),
                ]) || "ordinal",
            "font-variant-east-asian": () =>
                join([maybe(0.6, () => pick(["jis78", "simplified"])), maybe(0.5, () => pick(["full-width", "proportional-width"]))]) ||
                "ruby",
            "font-variant-position": () => pick(["sub", "super"]),
            "font-variant-emoji": () => pick(["text", "emoji", "unicode"]),
        };
        const variantValue = () => {
            const r = random();

            if (r < 0.1) {
                return "normal";
            }

            if (r < 0.2) {
                return "none";
            }

            const groups = VARIANT.filter((longhand) => random() < (longhand === "font-variant-caps" ? 0.6 : 0.25));

            return groups.length === 0 ? "small-caps" : shuffle(groups.map((longhand) => variantValues[longhand]())).join(" ");
        };
        const variantLonghand = (name) => {
            const r = random();

            return r < 0.35 ? "normal" : name === "font-variant-ligatures" && r < 0.45 ? "none" : variantValues[name]();
        };

        const synthesisValue = () => {
            const flags = ["weight", "style", "small-caps", "position"].filter(() => random() < 0.5);

            return flags.length === 0 ? "none" : shuffle(flags).join(" ");
        };

        const positions = ["auto", "normal", "10px 20px", "left top", "center", "0 50%"];
        const paths = ["none", "path('M0 0')", "ray(45deg)", "url(#p)", "circle(50%) border-box", "border-box"];
        const distances = ["0", "10px", "50%", "0%"];
        const rotations = ["auto", "reverse", "45deg", "reverse 45deg", "auto 0deg", "0deg"];
        const anchors = ["auto", "center", "10px 20px"];
        const offsetValue = () => {
            const position = maybe(0.5, () => pick(positions));
            let path = maybe(0.7, () => pick(paths));

            if (position === null && path === null) {
                path = pick(paths);
            }

            const parts = [position, path];

            if (path !== null) {
                parts.push(...shuffle([maybe(0.5, () => pick(distances)), maybe(0.4, () => pick(rotations))]));
            }

            return join(parts) + (random() < 0.2 ? " / " + pick(anchors) : "");
        };
        const offsetLonghands = {
            "offset-position": positions,
            "offset-path": paths,
            "offset-distance": distances,
            "offset-rotate": rotations,
            "offset-anchor": anchors,
        };

        const declaration = () => {
            const r = random();
            let result;

            if (r < 0.08) {
                result = ["font", fontValue()];
            } else if (r < 0.12) {
                const name = pick(FONT);
                const values = {
                    "font-style": ["normal", "italic"],
                    "font-weight": ["normal", "bold", "700"],
                    "font-size": ["12px", "small"],
                    "line-height": ["normal", "1.5"],
                    "font-family": families,
                };

                result = [name, pick(values[name])];
            } else if (r < 0.24) {
                result = ["font-variant", variantValue()];
            } else if (r < 0.42) {
                const name = pick(VARIANT);

                result = [name, variantLonghand(name)];
            } else if (r < 0.5) {
                result = ["font-synthesis", synthesisValue()];
            } else if (r < 0.64) {
                const name = pick(SYNTHESIS);

                result = [name, pick(name === "font-synthesis-style" ? ["auto", "none", "oblique-only"] : ["auto", "none"])];
            } else if (r < 0.76) {
                result = ["offset", offsetValue()];
            } else if (r < 0.94) {
                const name = pick(OFFSET);

                result = [name, pick(offsetLonghands[name])];
            } else if (r < 0.95) {
                result = ["all", "unset"];
            } else {
                result = ["color", pick(["red", "blue"])];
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

        // the declarations of a family of properties: the longhands are merged more often
        return Array.from({ length: count }, () => {
            const declarations = Array.from({ length: 1 + Math.floor(random() * 10) }, declaration);
            const family = pick([VARIANT, SYNTHESIS, OFFSET, null]);

            // every longhand of a family
            if (family !== null && random() < 0.5) {
                for (const name of shuffle([...family])) {
                    const value =
                        family === VARIANT
                            ? variantLonghand(name)
                            : family === SYNTHESIS
                              ? pick(name === "font-synthesis-position" ? ["none", "none", "auto"] : ["auto", "none"])
                              : pick(offsetLonghands[name]);

                    declarations.splice(Math.floor(random() * (declarations.length + 1)), 0, [name, value]);
                }
            }

            return declarations;
        });
    }

    describe("shorthand cascade: font-variant, font-synthesis, offset", function () {
        for (const seed of [1, 2, 3, 4]) {
            it(`the minified declarations set the same values #${seed}`, async function () {
                const failures = [];

                for (const declarations of generate(seed, 400)) {
                    const css = `a{${declarations.map(([name, value]) => `${name}:${value}`).join(";")}}`;
                    const code = (await transform(css, { beautify: false })).code;
                    const expected = cascade(declarations);
                    const actual = cascade(parse(code));
                    const different = longhands.filter((longhand) => !same(expected[longhand], actual[longhand], longhand));

                    if (different.length > 0) {
                        const values = different.map(
                            (longhand) => `${longhand}: ${expected[longhand]} != ${actual[longhand]}`,
                        );

                        failures.push(`${css} => ${code}: ${values.join(", ")}`);
                    }

                    if (code !== "") {
                        const validated = await transform(code, { validation: true, beautify: false, minify: false });

                        if (validated.errors.length > 0) {
                            failures.push(`invalid output: ${css} => ${code}: ${validated.errors.map((error) => error.message)}`);
                        }
                    }
                }

                expect(failures.slice(0, 5)).deep.equals([]);
            });
        }

        it("the longhands are merged", async function () {
            // the random declarations merge the longhands into the shorthands
            const merged = { "font-variant": 0, "font-synthesis": 0, offset: 0 };

            for (const declarations of generate(5, 400)) {
                const css = `a{${declarations.map(([name, value]) => `${name}:${value}`).join(";")}}`;
                const code = (await transform(css, { beautify: false })).code;

                for (const shorthand of Object.keys(merged)) {
                    if (!css.includes(`{${shorthand}:`) && !css.includes(`;${shorthand}:`) && code.includes(`${shorthand}:`)) {
                        merged[shorthand]++;
                    }
                }
            }

            for (const [shorthand, count] of Object.entries(merged)) {
                expect(count, shorthand).to.be.above(5);
            }
        });
    });
}
