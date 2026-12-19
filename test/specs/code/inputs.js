import { Features } from "../../../dist/ast/types.js";

export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ColorType, EnumToken, ModuleCaseTransformEnum, ModuleScopeEnumOptions, transformSync, parseSync, bundle) {
    const root = new URL(dirname(import.meta.url) + "/../../../");
    const path = (file) => new URL(dirname(import.meta.url) + "/../../files/css/inputs/" + file).pathname.replace(root.pathname, "");
    const features = Features.DEFAULT | Features.INLINE_CSS_VARIABLES;

    describe("multiple inputs", function () {
        it("an array of inputs is merged into one stylesheet #1", async function () {
            const result = await transform({ input: [":root{--c:red}", ".a{color:var(--c)}", ".b{color:var(--c)}"], features });

            expect(result.code).equals(".a,.b{color:red}");
            expect(result.stats.inputs.length).equals(2);
            expect(result.stats.bytesIn).equals(50);
        });

        it("an array of inputs is merged into one stylesheet, sync #2", function () {
            expect(transformSync({ input: [".a{color:red}", ".b{color:red}"] }).code).equals(".a,.b{color:red}");
            expect(render(...Object.values(parseSync({ input: [".a{color:red}", ".b{color:blue}"] })).slice(0, 2).reverse()).code).equals(".a{color:red}.b{color:blue}");
        });

        it("an empty array is an empty stylesheet #3", async function () {
            expect((await transform({ input: [] })).code).equals("");
            expect((await transform({ file: [] })).code).equals("");
            expect(transformSync({ input: [] }).code).equals("");
        });

        it("the mixins of an input are used by the next inputs #4", async function () {
            const result = await transform({ input: ["@mixin --m { color: red }", ".a { @apply --m; }"], features: Features.DEFAULT | Features.MIXINS });

            expect(result.code).equals(".a{color:red}");
        });

        it("the errors of an input are located in the input #5", async function () {
            const result = await transform({ input: [".a{color:red}", ".b{color:red}\n\n.c{width: calc(1px +)}"], src: "x.css", validation: true });

            expect(result.errors.map((error) => [error.message, error.location])).deep.equals([["malformed calc() expression", ["x.css", 3, 11]]]);
        });

        it("an array of files is merged into one stylesheet, the imports of a file are resolved against the file #6", async function () {
            const result = await transform({ file: [path("a.css"), path("sub/b.css")], resolveImport: true, features });

            expect(result.code).equals(".a{color:red}.c{color:blue}.b{color:red}");
            expect(result.errors).deep.equals([]);
            expect(result.stats.inputs.map((stats) => stats.src)).deep.equals([path("sub/b.css")]);
        });

        it("the @import of each input must be at the beginning of the input #8", async function () {
            const message = "@import is only valid at the beginning of the stylesheet, after @charset and @layer statements";
            const c = path("sub/c.css");

            // valid in its input: it is resolved
            let result = await transform({ input: [".a{color:red}", `@import "${c}";.b{color:red}`], resolveImport: true });

            expect(result.code).equals(".a{color:red}.c{color:blue}.b{color:red}");
            expect(result.errors).deep.equals([]);

            // invalid in its input: it is dropped, it is not resolved
            result = await transform({ input: [".a{color:red}", `.b{color:red}@import "${c}";`], resolveImport: true });

            expect(result.code).equals(".a,.b{color:red}");
            expect(result.errors.map((error) => error.message)).deep.equals([message]);

            // invalid in the first input
            result = await transform({ input: ['.a{color:red}@import "x.css";', ".b{color:red}"] });

            expect(result.code).equals(".a,.b{color:red}");
            expect(result.errors.map((error) => error.message)).deep.equals([message]);
        });

        it("the inputs are merged once when the first input imports a file #9", async function () {
            const c = path("sub/c.css");
            const result = await transform({ input: [`@import "${c}";.a{color:red}`, ".b{color:green}"], resolveImport: true });

            expect(result.code).equals(".c{color:blue}.a{color:red}.b{color:green}");
            expect(result.errors).deep.equals([]);
            expect(result.stats.inputs.length).equals(1);
        });

        it("an @import is only valid in the first input when the imports are not resolved #7", async function () {
            const result = await transform({ input: ['@import "a.css";.a{color:red}', '@import "b.css";.b{color:blue}'], src: "x.css" });

            expect(result.code).equals('@import "a.css";.a{color:red}.b{color:blue}');
            expect(result.errors.map((error) => [error.action, error.message, error.location])).deep.equals([
                ["drop", "@import is only valid in the first input: set resolveImport: true to resolve it", ["x.css", 1, 2]],
            ]);
        });
    });

    describe("bundle", function () {
        it("bundle() merges the files and resolves the imports #1", async function () {
            const expected = ":root{--c:red}.a{color:var(--c)}.c{color:blue}.b{color:var(--c)}";

            expect((await bundle([path("a.css"), path("sub/b.css")])).code).equals(expected);
            expect((await bundle({ file: [path("a.css"), path("sub/b.css")] })).code).equals(expected);
            expect((await bundle(path("sub/b.css"))).code).equals(".c{color:blue}.b{color:var(--c)}");
        });

        it("bundle() takes the options of transform(), resolveImport can be disabled #2", async function () {
            expect((await bundle([path("a.css"), path("sub/b.css")], { features })).code).equals(".a{color:red}.c{color:blue}.b{color:red}");
            expect((await bundle(path("sub/b.css"), { resolveImport: false })).code).equals('@import "c.css";.b{color:var(--c)}');
        });
    });

    describe("append css", function () {
        it("appendText() parses the css with the options of the stylesheet #1", async function () {
            const result = await parse(".a{color:red}", { features });
            const appended = await result.arena.appendText(".b{color:#ff0000}");

            expect(appended.ast).equals(result.ast);
            expect(render(result.arena, result.ast).code).equals(".a{color:red}.b{color:red}");
        });

        it("appendText() acts as a separate parse: the variables of the stylesheet are not inlined #2", async function () {
            const result = parseSync(":root{--c:red}", { features });

            await result.arena.appendText(".a{color:var(--c)}");
            expect(render(result.arena, result.ast).code).equals(".a{color:var(--c)}");
        });

        it("appendFile() resolves the imports against the file #3", async function () {
            const result = await parse({ file: path("a.css"), resolveImport: true, features });
            const appended = await result.arena.appendFile(path("sub/b.css"));

            expect(appended.stats.src).equals(path("sub/b.css"));
            expect(render(result.arena, result.ast).code).equals(".a{color:red}.c{color:blue}.b{color:var(--c)}");
        });

        it("the @import of an appended css is dropped when the imports are not resolved #4", async function () {
            const result = await parse('@import "a.css";.a{color:red}');
            const appended = await result.arena.appendText('@import "b.css";.b{color:blue}');

            expect(appended.errors.map((error) => error.message)).deep.equals(["@import is only valid in the first input: set resolveImport: true to resolve it"]);
            expect(render(result.arena, result.ast).code).equals('@import "a.css";.a{color:red}.b{color:blue}');
        });

        it("an arena that is not created by the parser cannot append css #5", async function () {
            const { arena } = parseSync(".a{color:red}");
            const other = new arena.constructor();

            await expect(other.appendText(".b{color:red}")).to.be.rejectedWith("the arena was not created by the parser");
        });
    });
}
