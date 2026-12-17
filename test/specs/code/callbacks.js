import { EnumToken, WalkerEvent, WalkerOptionEnum } from "../../../dist/ast/types.js";
import { AstArena } from "../../../dist/ast/arena.js";

export function run(describe, expect, it, transform, parse, render) {
    const css = `
@media screen { .a { color: red; width: calc(100% - 10px) } }
.b { background: url(a.png) no-repeat; color: blue }
`;

    describe("walkers and visitors callbacks", function () {
        it("the error of a filter ends the walk #1", async function () {
            const { arena, ast } = await parse(css);
            const error = new TypeError("filter");
            const fail = () => {
                throw error;
            };
            const walks = [
                () => [...arena.walk(ast, fail)],
                () => [...arena.walk(ast, { filter: fail, attributes: true })],
            ];

            for (const declaration of arena.walk(ast)) {
                if (arena.getType(declaration) === EnumToken.DeclarationNodeType) {
                    walks.push(
                        () => [...arena.walkValues(declaration, fail)],
                        () => [...arena.walkValues(declaration, { fn: fail, event: WalkerEvent.Leave })],
                        () => [...arena.walkValues(declaration, { fn: () => null, type: fail })],
                    );
                }
            }

            expect(walks.length).equals(14);

            for (const walk of walks) {
                let thrown = null;

                try {
                    walk();
                } catch (e) {
                    thrown = e;
                }

                expect(thrown).equals(error);
            }

            // the walkers are still usable
            expect([...arena.walk(ast)].length).equals(8);
        });

        it("a filter starts other walks #2", async function () {
            const { arena, ast } = await parse(css);
            const counts = [];
            const nodes = [];

            for (const node of arena.walk(ast, (arena, node) => {
                // a walk that is not completed, a walk that is completed
                const pending = arena.walk(node);

                pending.next();
                counts.push([...arena.walk(node, () => undefined)].length);
            })) {
                nodes.push(node);
            }

            expect(nodes).deep.equals([...arena.walk(ast)]);
            expect(counts[0]).equals(nodes.length);
            expect(counts.length).equals(nodes.length);
        });

        it("values returned by the filters #3", async function () {
            const { arena, ast } = await parse(css);
            const all = [...arena.walk(ast)];

            for (const value of [undefined, null, true, false, "a", [], {}, -1.5]) {
                // not an option (-1.5 is an option with every flag: the node is ignored)
                expect([...arena.walk(ast, () => value)]).deep.equals(value === -1.5 ? [] : all);
            }

            expect([...arena.walk(ast, () => WalkerOptionEnum.Stop)]).deep.equals([]);
            expect([...arena.walk(ast, () => WalkerOptionEnum.IgnoreChildren)]).deep.equals([ast]);
            expect(
                [...arena.walk(ast, (arena, node) => (arena.getType(node) === EnumToken.RuleNodeType ? WalkerOptionEnum.Ignore : null))].map((node) =>
                    arena.getType(node),
                ),
            ).deep.equals([EnumToken.StyleSheetNodeType, EnumToken.AtRuleNodeType]);

            // tokens to walk
            const declaration = all.find((node) => arena.getType(node) === EnumToken.DeclarationNodeType);
            const extra = arena.createToken(EnumToken.IdenTokenType, "extra");
            const events = [];
            const tokens = [
                ...arena.walkValues(declaration, (arena, token, event) => {
                    events.push(event);
                    return token === extra ? null : [extra];
                }),
            ];

            expect(tokens.filter((token) => token === extra).length).equals(1);
            expect(events).deep.equals([WalkerEvent.Enter, WalkerEvent.Enter]);
        });

        it("the nodes are modified during a walk #4", async function () {
            const { arena, ast } = await parse(`.a { color: red } .b { color: red }`);
            const names = [];

            for (const node of arena.walk(ast)) {
                if (arena.getType(node) === EnumToken.RuleNodeType) {
                    arena.appendChild(
                        node,
                        arena.createDeclaration(EnumToken.DeclarationNodeType, "width", [arena.createToken(EnumToken.IdenTokenType, "auto")], null, null),
                    );
                } else if (arena.getType(node) === EnumToken.DeclarationNodeType) {
                    names.push(arena.getName(node));
                }
            }

            expect(names.filter((name) => name === "width").length).equals(names.filter((name) => name === "color").length);
            expect(names.length > 0).equals(true);
        });

        it("values returned by the visitors #5", async function () {
            const source = `.a { color: red }`;
            const token = (arena, value) => arena.createToken(EnumToken.IdenTokenType, value);
            const declaration = (arena, value) => arena.createDeclaration(EnumToken.DeclarationNodeType, "color", [token(arena, value)], null, null);
            const visitors = [
                [() => undefined, "red"],
                [() => null, "red"],
                [(arena, node) => node, "red"],
                [(arena) => declaration(arena, "tan"), "tan"],
                [(arena) => [declaration(arena, "tan")], "tan"],
                [(arena) => arena.toPlainObject(declaration(arena, "tan")), "tan"],
                [async () => null, "red"],
                [async (arena) => declaration(arena, "tan"), "tan"],
                [
                    () => {
                        const arena = new AstArena();
                        return arena.toObject(declaration(arena, "tan"));
                    },
                    "tan",
                ],
            ];

            for (const [visitor, color] of visitors) {
                const { arena, ast } = await parse(source, {
                    visitor: {
                        Declaration: (arena, node) => (arena.getValueParent(node) === 0 || arena.str(arena.getFirstToken(node)) === "tan" ? null : visitor(arena, node)),
                    },
                });

                expect(render(arena, ast, { minify: true }).code).equals(`.a{color:${color}}`);
            }
        });

        it("the visitors of a name read the current name #6", async function () {
            const visited = [];
            const { arena, ast } = await parse(`.a { color: red; background-color: blue; width: 1px }`, {
                visitor: [
                    { Declaration: { backgroundColor: (arena, node) => void visited.push(arena.getName(node)) } },
                    { Declaration: { color: (arena, node) => void visited.push(arena.toObject(node).nam), width: () => null } },
                    { Declaration: (arena, node) => void visited.push(node) },
                ],
            });

            expect(visited.filter((value) => typeof value === "string")).deep.equals(["color", "background-color"]);
            expect(visited.length).equals(5);
            expect(arena.getType(ast)).equals(EnumToken.StyleSheetNodeType);
        });

        it("plain objects #7", async function () {
            const { arena, ast } = await parse(css, { location: true });
            const plain = arena.toPlainObject(ast);
            const rule = plain.chi[0].chi[0];

            expect(plain.typ).equals(EnumToken.StyleSheetNodeType);
            expect(Object.keys(plain)[0]).equals("typ");
            expect(plain.chi[0].nam).equals("media");
            expect(rule.sel).equals(".a");
            expect(rule.chi[0].nam).equals("color");
            expect(JSON.parse(JSON.stringify(arena.toObject(ast)))).deep.equals(JSON.parse(JSON.stringify(plain)));

            expect(Object.getPrototypeOf(plain)).equals(Object.prototype);
            expect(Object.getPrototypeOf(rule.chi[0].val[0])).equals(Object.prototype);
            expect(Object.keys({}).length).equals(0);

            // the plain objects are copies
            rule.sel = ".z";
            expect(arena.toPlainObject(ast).chi[0].chi[0].sel).equals(".a");
            expect(render(arena, arena.fromObject(plain), { minify: true }).code).contains(".z{");
        });

        it("the walks of an exported arena #8", async function () {
            const { arena, ast } = await parse(css);
            const expected = [...arena.walk(ast)];
            const plain = arena.toPlainObject(ast);

            AstArena.toTransferableArenaObject(arena);

            expect([...arena.walk(ast)]).deep.equals(expected);
            expect([...arena.walk(ast, () => null)]).deep.equals(expected);
            expect(arena.toPlainObject(ast)).deep.equals(plain);

            const rule = expected.find((node) => arena.getType(node) === EnumToken.RuleNodeType);

            expect(arena.getSelector(rule)).equals(".a");
            expect(arena.toObject(rule).sel).equals(".a");

            // a change of the javascript columns is read by rust
            arena.setType(rule, EnumToken.KeyframesRuleNodeType);
            expect(arena.toObject(rule).sel).equals(".a");
            expect(arena.toPlainObject(rule).typ).equals(EnumToken.KeyframesRuleNodeType);
        });
    });
}
