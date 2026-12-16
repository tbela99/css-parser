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
}
