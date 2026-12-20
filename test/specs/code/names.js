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
                String.raw`b\0 c`,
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

        it("the name of a known at-rule is matched ignoring the case #10", async function () {
            expect(await names("@MEDIA print{a{color:red}}@FONT-FACE{src:url(a)}")).deep.equals([
                "media",
                "color",
                "font-face",
                "src",
            ]);

            await check("@MEDIA print{a{color:red}}@media print{b{color:red}}", "@media print{a,b{color:red}}");
            await check("@-WEBKIT-Keyframes Foo{FROM{top:0}}", "@-webkit-keyframes Foo{0%{top:0}}");
            await check(String.raw`@M\45 dia print{a{color:red}}`, "@media print{a{color:red}}");
            await check('@PAGE{@TOP-LEFT{content:"a"}}', '@page{@top-left{content:"a"}}');

            expect(transformSync("@MEDIA print{a{color:red}}").errors).deep.equals([]);
        });

        it("the name of an unknown at-rule is kept #11", async function () {
            expect(await names("@Foo a;@-FOO-Bar a;@constructor a;@toString a;")).deep.equals([
                "Foo",
                "-FOO-Bar",
                "constructor",
                "toString",
            ]);
        });

        it("@IMPORT is resolved #12", async function () {
            for (const name of ["import", "IMPORT", String.raw`\69mport`]) {
                const { code } = await transform(`@${name} "b.css";`, {
                    resolveImport: true,
                    load: async () => ".b{color:red}",
                });

                expect(code).equals(".b{color:red}");
            }
        });

        it("a known function has its canonical spelling #13", async function () {
            for (const [css, code] of [
                [String.raw`background:-webkit-image\2dset("a.png" 1x)`, 'background:-webkit-image-set("a.png" 1x)'],
                [`background:-WEBKIT-Image-Set("a.png" 1x)`, 'background:-webkit-image-set("a.png" 1x)'],
                [String.raw`background:u\72l(https://x.y/a.png?q=1)`, "background:url(https://x.y/a.png?q=1)"],
                [String.raw`background:\75 rl("a.png")`, "background:url(a.png)"],
                [String.raw`color:r\67 b(255 0 0)`, "color:red"],
                [String.raw`width:c\61lc(1px + 2px)`, "width:3px"],
                [String.raw`width:v\61r(--x)`, "width:var(--x)"],
                [String.raw`background:s\72 c("a.png")`, 'background:src("a.png")'],
                [String.raw`width:--f\6fo(1px)`, "width:--foo(1px)"],
                [String.raw`width:foo\28 x(1)`, String.raw`width:foo\(x(1)`],
            ]) {
                await check(`a{${css}}`, `a{${code}}`);
            }
        });

        it("a prefixed image function is an image #14", function () {
            for (const name of ["-webkit-image-set", String.raw`-webkit-image\2dset`, "-moz-radial-gradient", "paint"]) {
                const { arena, ast } = parseSync(`a{background:${name}(x)}`, { validation: false });
                const declaration = arena.firstChild[arena.firstChild[ast]];

                expect(arena.getType(arena.firstToken[declaration])).equals(EnumToken.ImageFunctionTokenType);
            }
        });

        it("the escaped values are decoded #15", async function () {
            for (const [css, code] of [
                [String.raw`color:r\65 d`, "color:red"],
                [String.raw`color:CURRENT\43olor`, "color:currentcolor"],
                [String.raw`color:#\66 00`, "color:red"],
                [String.raw`color:#0\30 f`, "color:blue"],
                [String.raw`color:#\31 23`, "color:#123"],
                [String.raw`color:light-d\61rk(r\65 d,#\31 23)`, "color:light-dark(red,#123)"],
                [String.raw`color:color(sr\67 b 1 0 0)`, "color:red"],
                [String.raw`color:red!\69mportant`, "color:red!important"],
                [String.raw`color:red!IMPORT\41NT`, "color:red!important"],
                [String.raw`width:1p\78`, "width:1px"],
                [String.raw`width:calc(1P\58 + 2px)`, "width:3px"],
                [String.raw`width:1\66oo`, "width:1foo"],
                [String.raw`transition:c\6flor 1s e\61se`, "transition:color 1s"],
                [String.raw`background:url(\61.png)`, "background:url(a.png)"],
                [String.raw`background:url(a\29 b.png)`, String.raw`background:url(a\)b.png)`],
                [String.raw`background:url("a\22 b.png")`, String.raw`background:url("a\"b.png")`],
            ]) {
                await check(`a{${css}}`, `a{${code}}`);
            }
        });

        it("a value without an escape to decode is kept as it is written #19", async function () {
            for (const css of [
                String.raw`background:url(a\)b\ c\(d.png)`,
                String.raw`content:"a\"b\\\\c"`,
                String.raw`x:a\:b`,
                "x:Foo",
            ]) {
                await check(`a{${css}}`, `a{${css}}`);
            }
        });

        it("the escaped selectors and at-rule preludes are decoded #16", async function () {
            for (const [css, code] of [
                [String.raw`.foo{color:red}.f\6fo{top:0}`, ".foo{color:red;top:0}"],
                [String.raw`#f\6fo d\69v:h\6fver{top:0}`, "#foo div:hover{top:0}"],
                [String.raw`[d\61ta-x="f\6fo"]{top:0}`, "[data-x=foo]{top:0}"],
                [String.raw`.\31 23,#\31 23,.a\3a b{top:0}`, String.raw`.\31 23,#\31 23,.a\:b{top:0}`],
                [String.raw`a:nth-child(2\6e+1){top:0}`, "a:nth-child(odd){top:0}"],
                [String.raw`@media pr\69nt{a{top:0}}`, "@media print{a{top:0}}"],
                [String.raw`@media (w\69 dth>1px){a{top:0}}`, "@media (width>1px){a{top:0}}"],
                [String.raw`@layer f\6fo{a{top:0}}`, "@layer foo{a{top:0}}"],
                [String.raw`@supports (d\69splay:gr\69 d){a{top:0}}`, "@supports (display:grid){a{top:0}}"],
                [
                    String.raw`a{animation:f\6fo 1s}@keyframes foo{fr\6fm{top:0}}`,
                    "a{animation:foo 1s}@keyframes foo{0%{top:0}}",
                ],
            ]) {
                await check(css, code);
            }
        });

        it("the quote, the backslash and the characters that are not printable stay escaped in a string #17", async function () {
            for (const [value, expected] of [
                [String.raw`"\22"`, String.raw`"\""`],
                [String.raw`'\22\27'`, String.raw`'"\''`],
                [String.raw`"\5c"`, String.raw`"\\"`],
                [String.raw`"\\e\)"`, String.raw`"\\e)"`],
                [String.raw`"\61 b\A c\A\A  d"`, String.raw`"ab\a c\a\a  d"`],
                [String.raw`"\0\d\c\9\7f\2028"`, String.raw`"\0\d\c\9\7f\2028"`],
                [String.raw`"\201C\1F600\e9"`, '"\u201c\u{1f600}\u00e9"'],
                ['"\\61\nb\\\r\nc"', '"abc"'],
            ]) {
                await check(`a{content:${value}}`, `a{content:${expected}}`);
                await check(`a{content:${expected}}`, `a{content:${expected}}`);
            }
        });

        it("an escape that is not printable is kept, the next declarations are parsed #18", async function () {
            await check(String.raw`a{margin:1px\9;color:red\9;width:1px\0/;top:0}`, String.raw`a{margin:1px\9;color:red\9;width:1px\0/;top:0}`);
            await check(String.raw`a{width:1\65 3;top:50\25}`, String.raw`a{width:1\65 3;top:50\25}`);
        });

        it("the created nodes are normalized #9", function () {
            const { arena } = parseSync("a{b:c}");

            expect(
                arena.getName(arena.createDeclaration(EnumToken.DeclarationNodeType, String.raw`c\6flor`, [], null, null)),
            ).equals("color");
            expect(
                arena.getName(arena.createAtRule(EnumToken.AtRuleNodeType, "MEDIA", "print", true, [], null, null)),
            ).equals("media");
        });
    });
}
