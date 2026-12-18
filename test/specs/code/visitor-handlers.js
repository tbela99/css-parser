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

        it("All, function visitor() and Value #12", async function () {
            const input = "/* n */ @media screen{.a{color:red /* c */;margin:calc(1px + 2px)}}";
            const nodes = ["StyleSheetNodeType", "CommentNodeType", "AtRuleNodeType", "RuleNodeType", "DeclarationNodeType", "DeclarationNodeType"];
            const values = ["IdenTokenType", "ColorTokenType", "WhitespaceTokenType", "CommentTokenType", "FunctionTokenType", "BinaryExpressionTokenType", "LengthTokenType", "LengthTokenType"];
            // the comment of a value is a token, the comment of the stylesheet a node: they have the same type
            const name = (arena, id) => (EnumToken[arena.typeOf(id)] === "CommentNodeType" ? "CommentTokenType" : EnumToken[arena.typeOf(id)]);
            const visited = async (visitor) => {
                const types = [];
                const handler = (arena, id) => void types.push(name(arena, id));
                const options = { minify: false, removeComments: false, visitor: visitor(handler) };
                const result = [];

                for (const run of [() => transformSync(input, options), () => transform(input, options)]) {
                    types.length = 0;
                    expect((await run()).errors.map((error) => error.message)).deep.equals([]);
                    result.push([...types]);
                }

                expect(result[0]).deep.equals(result[1]);
                return result[0];
            };
            const kinds = (types) => types.map((type) => (type.endsWith("NodeType") ? "node" : "value"));
            const all = await visited((handler) => ({ All: handler }));

            // every node and every token of the values
            expect(all.length).equals(nodes.length + values.length);
            expect(kinds(all).filter((kind) => kind === "node").length).equals(nodes.length - 1);
            expect(await visited((handler) => ({ visitor: handler }))).deep.equals(all);
            expect(
                await visited((handler) =>
                    function visitor(arena, id) {
                        handler(arena, id);
                    },
                ),
            ).deep.equals(all);
            // the tokens of the values only: not the comment of the stylesheet
            expect((await visited((handler) => ({ Value: handler }))).length).equals(values.length);

            const result = transformSync(input, { visitor: { Value: 1 } });

            expect(result.errors.map((error) => error.message)).deep.equals(["doParse: visitor.Value is not a valid key name"]);
        });

        it("the syntax of All, visitor and Value #13", async function () {
            const input = "@media print{.a{color:red}}";
            // a function with a name: `({ Value: function () {} }).Value` is named `Value`
            const named = (name, handler) =>
                ({
                    [name]: function (arena, id) {
                        handler(arena, id);
                    },
                })[name];

            // the nodes and tokens visited: 6 by All and visitor, 2 tokens by Value
            for (const [key, count] of [
                ["All", 6],
                ["visitor", 6],
                ["Value", 2],
            ]) {
                for (const [form, visitor, calls] of [
                    ["a function", (handler) => ({ [key]: handler }), 1],
                    ["on enter", (handler) => ({ [key]: { type: WalkerEvent.Enter, handler } }), 1],
                    ["on leave", (handler) => ({ [key]: { type: WalkerEvent.Leave, handler } }), 1],
                    ["on enter and on leave", (handler) => ({ [key]: { type: WalkerEvent.Enter | WalkerEvent.Leave, handler } }), 2],
                    ["a named function", (handler) => named(key, handler), 1],
                    ["a named function in an array", (handler) => [named(key, handler)], 1],
                    ["an object in an array", (handler) => [{ [key]: handler }], 1],
                    ["an array of handlers", (handler) => ({ [key]: [handler, { type: WalkerEvent.Leave, handler }] }), 2],
                ]) {
                    for (const run of [transformSync, transform]) {
                        let visited = 0;
                        const result = await run(input, { visitor: visitor(() => void visited++) });

                        expect(result.errors.map((error) => error.message), `${key}: ${form}`).deep.equals([]);
                        expect(visited, `${key}: ${form}`).equals(count * calls);
                    }
                }
            }

            // an array of handlers for the other keys: the handlers, the events and the handlers by name
            for (const [key, value, count] of [
                ["Declaration", (handler) => [handler, { type: WalkerEvent.Enter, handler }, { color: handler, width: handler }], 3],
                ["AtRule", (handler) => [handler, { media: handler }], 2],
                ["Rule", (handler) => [handler, handler], 2],
                ["ColorTokenType", (handler) => [handler, { type: WalkerEvent.Leave, handler }], 2],
            ]) {
                for (const run of [transformSync, transform]) {
                    let visited = 0;
                    const result = await run(input, { visitor: { [key]: value(() => void visited++) } });

                    expect(result.errors.map((error) => error.message), key).deep.equals([]);
                    expect(visited, key).equals(count);
                }
            }

            // the handlers of a token: enter, visit, leave
            const order = [];
            transformSync(".a{color:red}", {
                visitor: {
                    Value: [
                        { type: WalkerEvent.Leave, handler: () => void order.push("leave") },
                        () => void order.push("visit"),
                        { type: WalkerEvent.Enter, handler: () => void order.push("enter") },
                    ],
                },
            });
            expect(order).deep.equals(["enter", "visit", "leave"]);
        });
    });
}
