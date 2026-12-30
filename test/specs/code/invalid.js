import { EnumAstNodeStatus } from "../../../dist/ast/types.js";

export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ColorType, EnumToken, ModuleCaseTransformEnum, ModuleScopeEnumOptions, transformSync, parseSync) {
    /** an invalid event handler that keeps every node */
    const keepAll = (seen) => (arena, node) => {
        seen?.push(EnumToken[arena.getType(node)]);
        return EnumAstNodeStatus.ValidationFailed;
    };

    describe("invalid event", function () {
        it("the handler is called before the nodes are dropped #1", function () {
            const seen = [];
            const result = transformSync(`.a { width: calc(1px +); color: red } .b:foo { top: 0 }`, {
                lenient: false,
                events: { invalid: keepAll(seen) },
            });

            expect(seen).deep.equals(["DeclarationNodeType", "RuleNodeType"]);
            expect(result.code).equals(`.a{width:calc(1px + );color:red}.b:foo{top:0}`);
            expect(result.stats.dropped).equals(0);
            expect(result.stats.validationFailed).equals(2);
        });

        it("a handler that returns null keeps the state of the node #2", function () {
            const result = transformSync(`.a { width: calc(1px +); color: red }`, { events: { invalid: () => null } });

            expect(result.code).equals(`.a{color:red}`);
            expect(result.stats.dropped).equals(1);
        });

        it("the handler reads the node #3", function () {
            const texts = [];
            const result = transformSync(`.a { width: calc( 1px + ); color: red; height: calc(2px *) }`, {
                events: {
                    invalid(arena, node) {
                        texts.push(arena.text(node));
                        return arena.stringEquals(arena.name[node], "width") ? EnumAstNodeStatus.ValidationFailed : null;
                    },
                },
            });

            expect(texts).deep.equals(["width: calc( 1px + )", "height: calc(2px *)"]);
            expect(result.code).equals(`.a{width:calc(1px + );color:red}`);
        });

        it("the new state does not remove the other flags of the node #4", function () {
            const result = transformSync(`.a { width: calc(1px +) !important; color: red }`, {
                events: { invalid: keepAll() },
            });

            expect(result.code).equals(`.a{width:calc(1px + )!important;color:red}`);
        });

        it("the statements that are not parsed are raw nodes #5", function () {
            const seen = [];
            const result = transformSync(`.a { color red; : blue; top: 0 }`, {
                beautify: true,
                events: { invalid: keepAll(seen) },
            });

            expect(seen).deep.equals(["RawNodeTokenType", "RawNodeTokenType"]);
            expect(result.code).equals(`.a {
 color red;
 : blue;
 top: 0
}`);
            expect(transformSync(`.a { color red; : blue; top: 0 }`).code).equals(`.a{top:0}`);
        });

        it("a block without a prelude and an unbalanced at-rule are raw nodes #6", function () {
            expect(transformSync(`.a { top: 0 } {color:red}`, { events: { invalid: keepAll() } }).code).equals(
                `.a{top:0}{color:red}`,
            );
            expect(transformSync(`.a { top: 0 } {color:red}`).code).equals(`.a{top:0}`);
        });

        it("the bad tokens are kept by the handler #7", function () {
            const seen = [];
            const result = transformSync(`.a { background: url(a"b); color: red }`, {
                events: { invalid: keepAll(seen) },
            });

            expect(seen[0]).equals("BadUrlTokenType");
            expect(result.code).equals(`.a{background:url(a"b);color:red}`);
            expect(transformSync(`.a { background: url(a"b); color: red }`).code).equals(`.a{background:url();color:red}`);
        });

        it("a bad comment is kept by the handler #8", function () {
            const result = transformSync(`.a { filter: blur(2px) /* secret`, { events: { invalid: keepAll() } });

            expect(result.code).equals(`.a{filter:blur(2px)/* secret}`);
            expect(transformSync(`.a { filter: blur(2px) /* secret`).code).equals(`.a{filter:blur(2px)}`);
        });

        it("a declaration of the stylesheet is kept by the handler #9", function () {
            expect(transformSync(`color: red; .a { top: 0 }`, { events: { invalid: keepAll() } }).code).equals(
                `color:red;.a{top:0}`,
            );
        });

        it("an unknown declaration of the stylesheet is not kept by lenient #12", function () {
            for (const lenient of [true, false]) {
                expect(transformSync(`a:hover({top:0}`, { lenient }).code).equals(``);
            }
        });

        it("a stray } is reported and kept by the handler #13", function () {
            const result = transformSync(` }}`);

            expect(result.code).equals(``);
            expect(result.errors.map((error) => error.message)).deep.equals([`unexpected token '}'`, `unexpected token '}'`]);
            expect(transformSync(`.a{top:0} }`, { events: { invalid: keepAll() } }).code).equals(`.a{top:0}}`);
        });

        it("garbage at the end of the input is reported and kept by the handler #14", function () {
            for (const css of [`.a{top:0} "abc"`, `.a{top:0} foo`, `.a{top:0} )`, `.a{top:0;"x"}`]) {
                const result = transformSync(css);

                expect(result.code).equals(`.a{top:0}`);
                expect(result.errors.map((error) => error.message)).deep.equals([`invalid statement`]);
            }

            expect(transformSync(`.a{top:0} foo`, { events: { invalid: keepAll() } }).code).equals(`.a{top:0}foo;`);
        });

        it("a } in parentheses ends the unbalanced statement #15", function () {
            expect(transformSync(`.a:is(.b} .c{top:0}`).errors.map((error) => error.message)).deep.equals([`unbalanced token`]);
        });

        it("@charset removed by the minifier is not an invalid node #10", function () {
            const seen = [];
            const result = transformSync(`@charset "utf-8"; .a { top: 0 }`, { events: { invalid: keepAll(seen) } });

            expect(seen).deep.equals([]);
            expect(result.code).equals(`.a{top:0}`);
        });

        it("a visitor keeps an invalid node #11", function () {
            const result = transformSync(`.a { width: calc(1px +); color: red }`, {
                visitor: {
                    Declaration(arena, node) {
                        if (arena.getState(node) & EnumAstNodeStatus.Malformed) {
                            arena.flags[node] =
                                (arena.flags[node] & ~EnumAstNodeStatus.Malformed) | EnumAstNodeStatus.ValidationFailed;
                        }
                    },
                },
            });

            expect(result.code).equals(`.a{width:calc(1px + );color:red}`);
        });
    });

    describe("original text of the nodes", function () {
        it("arena.text() returns the original text of a node #1", function () {
            const { arena, ast } = parseSync(`.a { color : RED; width: calc( 1px + 2px ) }
@media screen { .b { top: 1px } }`);
            const rule = arena.getFirstChild(ast);
            const color = arena.getFirstChild(rule);
            const width = arena.getNextSibling(color);
            const media = arena.getNextSibling(rule);

            expect(arena.text(rule)).equals(`.a { color : RED; width: calc( 1px + 2px ) }`);
            expect(arena.text(color)).equals(`color : RED`);
            expect(arena.text(width)).equals(`width: calc( 1px + 2px )`);
            expect(arena.text(media)).equals(`@media screen { .b { top: 1px } }`);
            expect(arena.toObject(color).text()).equals(`color : RED`);
        });

        it("arena.text() reads the utf-8 sources #2", function () {
            const { arena, ast } = parseSync(`.é { content: "ü" ; top: 0 }`);
            const rule = arena.getFirstChild(ast);

            expect(arena.text(rule)).equals(`.é { content: "ü" ; top: 0 }`);
            expect(arena.text(arena.getFirstChild(rule))).equals(`content: "ü"`);
        });

        it("a node without a location has no text #3", function () {
            const { arena } = parseSync(`.a { top: 0 }`);

            expect(arena.text(arena.createToken(EnumToken.IdenTokenType, "red"))).equals(null);
        });
    });

    describe("tokens before a semicolon or a colon", function () {
        it("the characters before a semicolon are a token #1", function () {
            expect(transformSync(`.a { color: red !imp; top: 0 }`, { lenient: true }).code).equals(`.a{color:red !imp;top:0}`);
            expect(transformSync(`.a { --x: !foo:bar; top: 0 }`).code).equals(`.a{--x:!foo:bar;top:0}`);
        });
    });
}
