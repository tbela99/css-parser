import { EnumToken, WalkerEvent } from "../../../dist/ast/types.js";

const css = ".a{color:red;width:1px}@media print{.b{color:blue}}";
const invalidResult = "doParse: visitor must return node ids, objects or arrays of node ids and objects";

export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ...args) {
    const transformSync = args[4];

    // each run has its own visitor: the handlers may keep a state
    async function check(createVisitor, code, messages = []) {
        for (const result of [
            await transform(css, { visitor: createVisitor() }),
            transformSync(css, { visitor: createVisitor() }),
        ]) {
            expect(result.code).equals(code);
            expect(result.errors.map((error) => error.message)).deep.equals(messages);
        }
    }

    const rename = (name) => (arena, node) => arena.setNameString(node, name);

    describe("visitor handlers", function () {
        it("unknown visitor #1", function () {
            return check(() => ({ Foo() {} }), css, ["doParse: visitor.Foo is not a valid key name"]);
        });

        it("All #2", function () {
            return check(
                () => {
                    let count = 0;

                    return {
                        All(arena, node) {
                            if (arena.typeOf(node) === EnumToken.DeclarationNodeType) {
                                arena.setNameString(node, `--${++count}`);
                            }
                        },
                    };
                },
                ".a{--1:red;--2:1px}@media print{.b{--3:blue}}",
            );
        });

        it("All on enter and on leave #3", function () {
            return check(
                () => ({
                    All: {
                        type: WalkerEvent.Enter | WalkerEvent.Leave,
                        handler(arena, node) {
                            if (arena.typeOf(node) === EnumToken.DeclarationNodeType) {
                                arena.setNameString(node, `x-${arena.getName(node)}`);
                            }
                        },
                    },
                }),
                ".a{x-x-color:red;x-x-width:1px}@media print{.b{x-x-color:blue}}",
            );
        });

        for (const value of ["foo", true]) {
            it(`invalid result: ${value} #4`, function () {
                return check(() => ({ Declaration: () => value }), css, [invalidResult, invalidResult, invalidResult]);
            });
        }

        it("null keeps the node, an empty array removes it #5", async function () {
            await check(() => ({ Declaration: () => null }), css);
            await check(() => ({ Declaration: () => [] }), "");
        });

        it("invalid handler #6", function () {
            return check(() => ({ Declaration: 3 }), css, ["doParse: visitor.Declaration is not a valid key name"]);
        });

        it("list of handlers #7", function () {
            return check(
                () => [
                    { Declaration: { color: rename("fill") } },
                    { Declaration: { type: WalkerEvent.Enter, handler: { width: rename("height") } } },
                ],
                ".a{fill:red;height:1px}@media print{.b{fill:blue}}",
            );
        });

        it("Rule on leave #8", function () {
            return check(
                () => ({
                    Rule: { type: WalkerEvent.Leave, handler: (arena, node) => arena.setSelector(node, ".z") },
                }),
                ".z{color:red;width:1px}@media print{.z{color:blue}}",
            );
        });

        it("null and invalid handlers #9", async function () {
            for (const key of ["Declaration", "IdenTokenType", "All"]) {
                for (const value of [null, "foo"]) {
                    await check(() => ({ [key]: value }), css, [`doParse: visitor.${key} is not a valid key name`]);
                }
            }
        });

        it("the handlers of a node type are visitors #10", function () {
            return check(() => ({ StyleSheetNodeType: { Declaration: { color: rename("fill") } } }), ".a{fill:red;width:1px}@media print{.b{fill:blue}}");
        });

        it("invalid list of results #11", function () {
            return check(() => ({ Declaration: () => ["foo"] }), css, [invalidResult, invalidResult, invalidResult]);
        });
    });
}
