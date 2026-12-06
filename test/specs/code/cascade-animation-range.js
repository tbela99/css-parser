/**
 * differential test of the shorthand computation of animation-range: random declarations are minified, the values of
 * the longhands set by the input and by the output are compared with a reference cascade. the minified declarations
 * are valid
 */
export function run(describe, expect, it, transform) {
    const RANGE = ["animation-range-start", "animation-range-end"];
    const longhands = [...RANGE, "color"];
    const names = ["cover", "contain", "entry", "exit", "entry-crossing", "exit-crossing"];
    const offsets = ["0%", "0", "0px", "10%", "100%", "50px", "calc(10% + 5px)"];
    const colors = ["red", "blue"];

    /**
     * the components of a value: the functions are kept together, `,` is a component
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
            if (depth === 0 && char === ",") {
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
     * an offset: `0%`, `0px` and `0` are `0`
     */
    const offset = (value) => (/^0[a-z%]*$/.test(value) ? "0" : value);

    /**
     * the value of a point of a range: `normal`, an offset, or a range name and an offset. the offset of a name is `0%`
     * for the start and `100%` for the end when it is omitted
     * @param tokens
     * @param end
     */
    function point(tokens, end) {
        if (names.includes(tokens[0])) {
            return tokens[0] + " " + (tokens[1] === undefined ? (end ? "100%" : "0") : offset(tokens[1]));
        }

        return tokens[0] === "normal" ? "normal" : offset(tokens[0]);
    }

    /**
     * a list repeated to any number of animations is its shortest period: `a, b, a, b` is `a, b`
     */
    function period(list) {
        for (let length = 1; length < list.length; length++) {
            if (list.length % length === 0 && list.every((item, index) => item === list[index % length])) {
                return list.slice(0, length);
            }
        }

        return list;
    }

    /**
     * the longhands of an animation-range value: the start is a name followed by an optional offset, or a single
     * value. the end is the name of the start and `100%` when it is omitted, `normal` when the start has no name
     */
    function range(value) {
        const starts = [];
        const ends = [];

        for (const tokens of items(value)) {
            const length = names.includes(tokens[0]) && tokens[1] !== undefined && !names.includes(tokens[1]) && tokens[1] !== "normal" ? 2 : 1;
            const start = tokens.slice(0, length);
            const end = tokens.slice(length);

            starts.push(point(start, false));
            ends.push(end.length > 0 ? point(end, true) : names.includes(start[0]) ? start[0] + " 100%" : "normal");
        }

        return { "animation-range-start": starts.join(", "), "animation-range-end": ends.join(", ") };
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

        // animation resets animation-range
        if (name === "animation") {
            return Object.fromEntries(RANGE.map((longhand) => [longhand, wide ? `${value}@${name}` : "normal"]));
        }

        if (name === "animation-range") {
            return wide || value.includes("var(") ? opaque(RANGE) : range(value);
        }

        if (!longhands.includes(name)) {
            throw new Error(`unexpected property ${name}: ${value}`);
        }

        if (wide || value.includes("var(")) {
            return opaque([name]);
        }

        if (RANGE.includes(name)) {
            return { [name]: items(value).map((tokens) => point(tokens, name === "animation-range-end")).join(", ") };
        }

        return { [name]: value };
    }

    /**
     * the values of the longhands after the cascade of the declarations. the lists are repeated or truncated to the
     * number of animations, which is not known: a list is compared with its shortest period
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
                    : `${RANGE.includes(longhand) ? period(state[longhand].value.split(", ")).join(", ") : state[longhand].value}${state[longhand].important ? " !important" : ""}`,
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
                    // `calc(10% + 5px)exit` is `calc(10% + 5px) exit`
                    .replace(/\)(?=[a-z0-9])/g, ") ")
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
        const list = (item) => Array.from({ length: random() < 0.75 ? 1 : 1 + Math.ceil(random() * 2) }, item).join(", ");

        // `normal`, an offset, or a name followed by an optional offset
        const rangePoint = () => {
            const r = random();

            return r < 0.15 ? "normal" : r < 0.35 ? pick(offsets) : r < 0.65 ? pick(names) : pick(names) + " " + pick(offsets);
        };
        const rangeItem = () => (random() < 0.6 ? rangePoint() + " " + rangePoint() : rangePoint());

        const declaration = () => {
            const r = random();
            let result;

            if (r < 0.3) {
                result = ["animation-range", list(rangeItem)];
            } else if (r < 0.6) {
                result = ["animation-range-start", list(rangePoint)];
            } else if (r < 0.9) {
                result = ["animation-range-end", list(rangePoint)];
            } else if (r < 0.94) {
                result = ["animation", "a 1s"];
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

        return Array.from({ length: count }, () => Array.from({ length: 1 + Math.floor(random() * 6) }, declaration));
    }

    describe("shorthand cascade: animation-range", function () {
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

        it("the longhands are merged", async function () {
            // the random declarations merge the longhands into the shorthand
            let merged = 0;

            for (const declarations of generate(5, 400)) {
                const css = `a{${declarations.map(([name, value]) => `${name}:${value}`).join(";")}}`;
                const code = (await transform(css, { beautify: false })).code;

                if (!css.includes("animation-range:") && code.includes("animation-range:")) {
                    merged++;
                }
            }

            expect(merged).to.be.above(10);
        });
    });
}
