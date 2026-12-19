import { ColorType, EnumToken, ModuleCaseTransformEnum, ModuleScopeEnumOptions, Features } from "../../../dist/ast/types.js";

export function run(
    describe,
    expect,
    it,
    transform,
    parse,
    render,
    dirname,
    readFile,
    resolve,
    ColorType,
    EnumToken,
    ModuleCaseTransformEnum,
    ModuleScopeEnumOptions,
    transformSync,
    parseSync,
) {
    const root = new URL(dirname(import.meta.url) + "/../../../");

    describe("sourcemap", function () {
        const url = new URL(dirname(import.meta.url) + "/../../files/css/nested.css"); // const file = `@import '${dir}/files/css/line-awesome.css`;

        const options = {
            features: Features.DEFAULT | Features.EXPAND_NESTING_RULES | Features.EXPAND_IF_SYNTAX,
            input: `
@import '${url.pathname.replace(root.pathname, "")}';
h1 {
  text-transform: uppercase;
}
button {
	background: linear-gradient(
		if(media(min-width: 768px): to right; else: to bottom),
		if(style(--dark-mode): #333; else: #fff),
		if(style(--dark-mode): #000; else: #ccc)
	);
}
    `,
            beautify: true,
            sourcemap: "inline",
            resolveImport: true,
            output: "test/sourcemap.html",
        };

        it("sourcemap unminified #1", async () => {
            return transform(options).then(async (result) => {
                // result.map.computePositions();
                let positions = result.map.find(40, 2);
                expect(positions?.length == 1 && positions[0].slice(0, 3)).deep.equals([null, 6, 1]);
            });
        });

        it("sourcemap minified #2", async () => {
            return transform(options).then(async (result) => {
                const result2 = transformSync({
                    input: result.code,
                    features: Features.DEFAULT | Features.EXPAND_NESTING_RULES,
                    sourcemap: "inline",
                    output: "test/sourcemap.html",
                });

                // result2.map.computePositions();
                let positions = result2.map.find(1, 254);
                expect(positions?.[0]?.slice?.(0, 3)).deep.equals(["files/css/nested.css", 1, 207]);

                positions = result2.map.find(100, 255);
                expect(positions).equals(null);
            });
        });
    });

    describe("sourcemap with identical values", function () {
        // identical declaration values are rendered once: each declaration must still be mapped to its own location
        const input = `@page :first {
  margin: 1cm;
  color: rgb(255 0 0);
}
.s {

width: 10px;
}
@page :left {
  margin: 1cm;
  color: rgb(255 0 0);
}
`;

        it("identical values are mapped to their own location #1", function () {
            const result = transformSync({ input, sourcemap: true, beautify: true, src: "in.css" });

            expect(result.code).equals(
                "@page :first {\n margin: 1cm;\n color: red\n}\n.s {\n width: 10px\n}\n@page :left {\n margin: 1cm;\n color: red\n}",
            );

            // first occurrences
            expect(result.map.find(2, 2)?.map((p) => p.slice(0, 3))).deep.equals([["in.css", 2, 3]]);
            expect(result.map.find(3, 2)?.map((p) => p.slice(0, 3))).deep.equals([["in.css", 3, 3]]);
            // second occurrences
            expect(result.map.find(9, 2)?.map((p) => p.slice(0, 3))).deep.equals([["in.css", 10, 3]]);
            expect(result.map.find(10, 2)?.map((p) => p.slice(0, 3))).deep.equals([["in.css", 11, 3]]);
        });

        it("the source map of a parsed stylesheet is rendered by render() #4", async () => {
            // the stylesheet is parsed without source map: the locations of the nodes are kept
            const result = await parse(".a {\n color: red\n}\n.b {\n width: 10px\n}", { src: "in.css" });
            const rendered = render(result.arena, result.ast, { sourcemap: true, beautify: true });

            expect(rendered.code).equals(".a {\n color: red\n}\n.b {\n width: 10px\n}");
            expect(rendered.map.toJSON().sources).deep.equals(["in.css"]);
            expect(rendered.map.find(1, 1)?.map((p) => p.slice(0, 3))).deep.equals([["in.css", 1, 1]]);
            expect(rendered.map.find(4, 1)?.map((p) => p.slice(0, 3))).deep.equals([["in.css", 4, 1]]);
            // the same source map as transform()
            expect(rendered.map.toJSON()).deep.equals(
                (await transform(".a {\n color: red\n}\n.b {\n width: 10px\n}", { src: "in.css", sourcemap: true, beautify: true })).map.toJSON(),
            );

            // rendered again: the same source map
            expect(render(result.arena, result.ast, { sourcemap: true, beautify: true }).map.toJSON()).deep.equals(
                rendered.map.toJSON(),
            );
        });

        it("a missing input source map file is logged, it does not reject", async function () {
            const error = console.error;
            const errors = [];

            console.error = (...args) => errors.push(...args);

            try {
                const result = await transform(`.a{color:red}\n/*# sourceMappingURL=missing.css.map */`, {
                    src: "a.css",
                    sourcemap: true,
                    load: () => Promise.reject(new Error("File not found")),
                });

                await new Promise((resolve) => setTimeout(resolve, 10));

                expect(result.code.startsWith(".a{color:red}")).equals(true);
                expect(errors.map(({ error }) => error.message)).deep.equals(["File not found"]);
            } finally {
                console.error = error;
            }
        });

        it("an input source map without sourcesContent is rendered #3", async () => {
            // the sources of the input map have no content: sourcesContent is null
            const map = {
                version: 3,
                sources: ["a.css"],
                sourcesContent: [null],
                names: [],
                mappings: "AAAA",
            };
            const css = `.a{color:red}\n/*# sourceMappingURL=data:application/json;base64,${btoa(JSON.stringify(map))} */`;
            const result = await transform(css, { sourcemap: true });

            expect(result.code).equals(".a{color:red}");
            expect(result.map.toJSON().sources).includes("a.css");
        });
    });

    /**
     * the segments of a source map, decoded like the browsers do: the fields are relative to the previous segment
     */
    function segments(map) {
        const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        const result = [];
        let source = 0;
        let ln = 0;
        let col = 0;

        map.mappings.split(";").forEach((line, index) => {
            let column = 0;

            for (const mapping of line.split(",").filter(Boolean)) {
                const fields = [];
                let value = 0;
                let shift = 0;

                for (const char of mapping) {
                    const digit = chars.indexOf(char);

                    value += (digit & 31) << shift;
                    shift += 5;

                    if (!(digit & 32)) {
                        fields.push(value & 1 ? -(value >>> 1) : value >>> 1);
                        value = shift = 0;
                    }
                }

                column += fields[0];
                source += fields[1];
                ln += fields[2];
                col += fields[3];
                result.push([index, column, map.sources[source], ln, col]);
            }
        });

        return result;
    }

    describe("sourcemap positions", function () {
        const input = `/*! x
 é😀 */
.aa{color:red;.n1{top:0}&.n2{left:0}}
.zz{}
@layer q;
.bb{content:"é😀"}
@media print{.cc{top:0}
  .dd{top:1px}}
.ee{left:1px}`;
        // the start of the nodes, in the source and in the generated css
        const nodes = [".aa", ".n1", "&.n2", "@layer q", ".bb", "@media print", ".cc", ".dd", ".ee"];

        for (const [name, options] of Object.entries({
            minified: {},
            beautified: { beautify: true },
            "not minified": { minify: false },
        })) {
            it(`every segment is the position of a node: ${name}`, function () {
                const result = transformSync(input, { ...options, removeComments: false, sourcemap: true, src: "in.css" });
                const generated = result.code.split("\n");
                const original = input.split("\n");
                const positions = segments(result.map.toJSON());

                expect(positions.length).equals(nodes.length);
                positions.forEach(([line, column, source, ln, col], index) => {
                    expect(source).equals("in.css");
                    expect(generated[line].slice(column, column + nodes[index].length)).equals(nodes[index]);
                    expect(original[ln].slice(col, col + nodes[index].length)).equals(nodes[index]);
                    // the same position
                    expect(result.map.find(line + 1, column + 1).map((p) => p.slice(0, 3))).deep.equals([["in.css", ln + 1, col + 1]]);
                });
            });
        }
    });

    describe("input source map", function () {
        // `.a` is line 11 of a.scss, `.b` is line 21 of b.scss, `.c` is line 31 of a.scss. the mappings are relative
        const map = {
            version: 3,
            sources: ["a.scss", "b.scss"],
            sourcesContent: ["é", null],
            names: ["n"],
            mappings: "AAUAA,aCUEA,aDUFA;A",
        };
        const css = ".a{color:red}.b{color:red}.c{top:0}";
        const expected = [
            [0, 0, "a.scss", 10, 0],
            [0, 13, "b.scss", 20, 2],
            [0, 26, "a.scss", 30, 0],
        ];
        const options = { src: "a.css", sourcemap: true, fastMode: true };
        const base64 = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
        const check = (result) => {
            expect(result.code).equals(css);

            const json = result.map.toJSON();

            expect(segments(json)).deep.equals(expected);
            expect(json.sourcesContent).deep.equals(["é", null]);
        };

        it("an object, or json #1", async function () {
            check(transformSync(css, { ...options, inputSourceMap: map }));
            check(transformSync(css, { ...options, inputSourceMap: JSON.stringify(map) }));
            check(await transform(css, { ...options, inputSourceMap: map }));
            check(await transform(css, { ...options, inputSourceMap: JSON.stringify(map) }));
        });

        it("a data url #2", async function () {
            const json = JSON.stringify(map);

            for (const url of [
                `data:application/json;base64,${base64(json)}`,
                `data:application/json;charset=utf-8;base64,${base64(json)}`,
                `data:application/json,${encodeURIComponent(json)}`,
            ]) {
                check(transformSync(css, { ...options, inputSourceMap: url }));
                check(transformSync(`${css}\n/*# sourceMappingURL=${url} */`, options));
                check(await transform(`${css}\n/*# sourceMappingURL=${url} */`, options));
            }
        });

        it("the url of a .map file #3", async function () {
            for (const [url, src, absolute] of [
                ["https://cdn.example.com/css/a.css.map", "a.css", "https://cdn.example.com/css/a.css.map"],
                ["a.css.map", "https://cdn.example.com/css/a.css", "https://cdn.example.com/css/a.css.map"],
                ["maps/a.map", "/css/a.css", "css/maps/a.map"],
            ]) {
                const urls = [];

                // the loader returns an object, or the text of the file
                for (const content of [map, JSON.stringify(map)]) {
                    const result = await transform(`${css}\n/*# sourceMappingURL=${url} */`, {
                        ...options,
                        src,
                        load: async (file) => {
                            urls.push(file);
                            return content;
                        },
                    });

                    expect(result.code).equals(css);
                    expect(segments(result.map.toJSON())).deep.equals(expected);
                }

                expect(urls.map((url) => url.endsWith(absolute))).deep.equals([true, true]);
            }
        });

        it("the path of a .map file #4", async function () {
            const file = new URL(dirname(import.meta.url) + "/../../files/css/input-map.css").pathname;
            const result = await transform({ file, sourcemap: true, fastMode: true });

            check(result);
        });

        it("the option inputSourceMap is the path or the url of a .map file #5", async function () {
            const file = new URL(dirname(import.meta.url) + "/../../files/css/input-map.css.map").pathname;

            // the default loader
            check(await transform(css, { ...options, inputSourceMap: file }));

            for (const [inputSourceMap, absolute] of [
                // relative to the working directory, not to the css
                ["maps/a.css.map", "/dir/maps/a.css.map"],
                ["/maps/a.map", "/maps/a.map"],
                ["https://cdn.example.com/a.css.map", "https://cdn.example.com/a.css.map"],
            ]) {
                for (const content of [map, JSON.stringify(map)]) {
                    const urls = [];
                    const result = await transform(`${css}\n/*# sourceMappingURL=ignored.css.map */`, {
                        ...options,
                        cwd: "/dir",
                        src: "/css/a.css",
                        inputSourceMap,
                        load: async (url) => {
                            urls.push(url);
                            return content;
                        },
                    });

                    expect(result.code).equals(css);
                    expect(segments(result.map.toJSON()).map((p) => p.slice(3))).deep.equals(expected.map((p) => p.slice(3)));
                    expect(urls).deep.equals([absolute]);
                }
            }
        });

        it("the option inputSourceMap is ignored by the sync functions when it is a .map file #6", function () {
            const { inputSourceMap, ...opt } = { ...options, inputSourceMap: "a.css.map" };

            expect(transformSync(css, { ...opt, inputSourceMap }).map.toJSON()).deep.equals(transformSync(css, opt).map.toJSON());

            const result = parseSync(css, { ...opt, inputSourceMap });

            expect(segments(render(result.arena, result.ast, { sourcemap: true }).map.toJSON())[0]).deep.equals([0, 0, "a.css", 0, 0]);
            // the inline source map is used
            check(
                transformSync(`${css}\n/*# sourceMappingURL=data:application/json;base64,${base64(JSON.stringify(map))} */`, {
                    ...opt,
                    inputSourceMap,
                }),
            );
        });

        it("a missing inputSourceMap file is logged, it does not reject #7", async function () {
            const error = console.error;
            const errors = [];

            console.error = (...args) => errors.push(...args);

            try {
                const result = await transform(css, {
                    ...options,
                    inputSourceMap: "missing.css.map",
                    load: () => Promise.reject(new Error("File not found")),
                });

                expect(result.code).equals(css);
                expect(segments(result.map.toJSON())[0]).deep.equals([0, 0, "a.css", 0, 0]);
                expect(errors.map(({ error }) => error.message)).deep.equals(["File not found"]);
            } finally {
                console.error = error;
            }
        });

        it("the .map file is not loaded by the sync functions, nor without source map #8", async function () {
            const result = transformSync(`${css}\n/*# sourceMappingURL=a.css.map */`, options);

            expect(segments(result.map.toJSON())[1]).deep.equals([0, 13, "a.css", 0, 13]);

            let count = 0;
            const load = async () => {
                count++;
                return map;
            };

            await transform(`${css}\n/*# sourceMappingURL=a.css.map */`, { load });
            // not a .map file
            await transform(`${css}\n/*# sourceMappingURL=a.css.json */`, { ...options, load });
            // the option is used, not the comment
            check(await transform(`${css}\n/*# sourceMappingURL=a.css.map */`, { ...options, load, inputSourceMap: map }));
            expect(count).equals(0);
        });

        it("parse() ignores the input source map, render() reads it #9", async function () {
            const css = "a{color:red}\nb{color:blue}";
            const map = { version: 3, sources: ["orig.scss"], names: [], mappings: "AAAA;AACA" };
            const url = `data:application/json;base64,${base64(JSON.stringify(map))}`;
            const sources = (result, options) =>
                render(result.arena, result.ast, { sourcemap: true, ...options }).map.toJSON().sources;

            for (const result of [
                parseSync(css, { src: "style.css" }),
                await parse(css, { src: "style.css" }),
                // the options of the source map are ignored by the parser
                parseSync(css, { src: "style.css", sourcemap: true, inputSourceMap: map }),
                await parse(css, { src: "style.css", sourcemap: true, inputSourceMap: map }),
            ]) {
                // the locations are kept
                expect(render(result.arena, result.ast, { sourcemap: true }).map.toJSON().mappings).equals("AAAA,YACA");
                expect(sources(result)).deep.equals(["style.css"]);
                // an object, its json, a data url
                expect(sources(result, { inputSourceMap: map })).deep.equals(["orig.scss"]);
                expect(sources(result, { inputSourceMap: JSON.stringify(map) })).deep.equals(["orig.scss"]);
                expect(sources(result, { inputSourceMap: url })).deep.equals(["orig.scss"]);
                // a file is not loaded
                expect(sources(result, { inputSourceMap: "a.css.map" })).deep.equals(["style.css"]);
            }

            // the comment that ends the css
            for (const result of [
                parseSync(`${css}\n/*# sourceMappingURL=${url} */`, { src: "style.css" }),
                await parse(`${css}\n/*# sourceMappingURL=${url} */`, { src: "style.css" }),
            ]) {
                expect(sources(result)).deep.equals(["orig.scss"]);
                // the option is used instead
                expect(sources(result, { inputSourceMap: { ...map, sources: ["other.scss"] } })).deep.equals(["other.scss"]);
            }

            // the file of the comment is not loaded by parse()
            let count = 0;
            await parse(`${css}\n/*# sourceMappingURL=a.css.map */`, {
                src: "style.css",
                sourcemap: true,
                load: async () => {
                    count++;
                    return map;
                },
            });
            expect(count).equals(0);
        });
    });

    describe("async arguments of the sync functions", function () {
        for (const [name, run] of Object.entries({ parseSync, transformSync })) {
            it(`${name}() throws`, function () {
                for (const [options, key] of [
                    [{ load: async () => "" }, "options.load"],
                    [{ visitor: { Declaration: async () => null } }, "options.visitor.Declaration"],
                    [{ visitor: [{ Rule: () => null }, { Rule: async () => null }] }, "options.visitor.1.Rule"],
                    [{ input: Promise.resolve(".a{}") }, "options.input"],
                    [Promise.resolve(".a{}"), "options.input"],
                ]) {
                    expect(() => ("input" in options || options instanceof Promise ? run(options) : run(".a{color:red}", options))).throw(
                        `[${key}]: Async functions are not supported in sync mode. Use parse() or transform() instead.`,
                    );
                }
            });
        }
    });
}
