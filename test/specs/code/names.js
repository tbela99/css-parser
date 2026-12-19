import { EnumToken, Features } from "../../../dist/ast/types.js";

export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ...args) {
    const transformSync = args[4];
    const parseSync = args[5];

    // the names of the at-rules and of the declarations, sync and async
    async function names(css) {
        const lists = [await parse(css, { minify: false }), parseSync(css, { minify: false })].map(({ arena, ast }) => {
            const list = [];

            for (const node of arena.walk(ast)) {
                if (
                    arena.getType(node) === EnumToken.AtRuleNodeType ||
                    arena.getType(node) === EnumToken.DeclarationNodeType
                ) {
                    list.push(arena.getName(node));
                }
            }

            return list;
        });

        expect(lists[0]).deep.equals(lists[1]);
        return lists[0];
    }

    async function check(css, code, options = {}) {
        expect((await transform(css, options)).code).equals(code);
        expect(transformSync(css, options).code).equals(code);
    }

    describe("escaped names", function () {
        it("the name of an at-rule is decoded #1", async function () {
            expect(await names(String.raw`@\69mport "a.css";`)).deep.equals(["import"]);
            expect(await names(String.raw`@m\65 dia print{a{color:red}}`)).deep.equals(["media", "color"]);

            const result = await transform(String.raw`@\69mport "a.css";`);

            expect(result.code).equals('@import "a.css";');
            expect(result.errors).deep.equals([]);
        });

        it("the name of a declaration is decoded #2", async function () {
            expect(await names(String.raw`a{c\6flor:red;\63 olor:red;c\olor:red;col\00006Fr:red}`)).deep.equals([
                "color",
                "color",
                "color",
                "color",
            ]);

            await check(String.raw`a{c\6flor:blue;color:red}`, "a{color:red}");
            await check(String.raw`a{margin-t\6fp:1px;margin:2px}`, "a{margin:2px}");
        });

        it("a name without an escape is kept as it is written #3", async function () {
            expect(await names("@Foo{a{COLOR:red;--Foo:1}}")).deep.equals(["Foo", "COLOR", "--Foo"]);
        });

        it("the case of an escaped name is kept #4", async function () {
            expect(await names(String.raw`a{--\46oo:1;--\66oo:2}`)).deep.equals(["--Foo", "--foo"]);
        });

        it("a character that is not allowed in an identifier stays escaped #5", async function () {
            expect(
                await names(String.raw`a{--a\3a b:1;--a\:b:2;--\31 a:3;\31 a:4;-\31 a:5;\-1a:6;b\a c:7;b\0 c:8;b\1f600 c:9;b\5c c:1}`),
            ).deep.equals([
                String.raw`--a\:b`,
                String.raw`--a\:b`,
                "--1a",
                String.raw`\31 a`,
                String.raw`-\31 a`,
                String.raw`-\31 a`,
                String.raw`b\a c`,
                "b\ufffdc",
                "b\u{1f600}c",
                String.raw`b\\c`,
            ]);
        });

        it("the references of a custom property match its declaration #6", async function () {
            await check(String.raw`a{--f\6fo:1px;width:var(--foo)}`, "a{--foo:1px;width:var(--foo)}");
            await check(String.raw`a{--foo:1px;width:var(--f\6fo)}`, "a{--foo:1px;width:var(--foo)}");
            await check(String.raw`a{\--foo:1px;width:var(--foo)}`, "a{--foo:1px;width:var(--foo)}");
            await check(String.raw`:root{--f\6fo:1px}a{width:var(--foo)}`, "a{width:1px}", {
                features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
            });
        });

        it("the decoded names are stable #7", async function () {
            const css = String.raw`a{--a\3a b:1;\31 a:4;\-1a:6;b\a c:7;b\5c c:1}`;
            const { code } = await transform(css);

            await check(code, code);
        });

        it("a visitor reads the decoded names #8", async function () {
            const css = String.raw`@\69mport "a.css";a{c\6flor:red;width:1px}`;
            const visitor = { AtRule: { import: () => [] }, Declaration: { color: () => [] } };

            await check(css, "a{width:1px}", { visitor });
        });

        it("the created nodes are normalized #9", function () {
            const { arena } = parseSync("a{b:c}");

            expect(
                arena.getName(arena.createDeclaration(EnumToken.DeclarationNodeType, String.raw`c\6flor`, [], null, null)),
            ).equals("color");
        });
    });
}
