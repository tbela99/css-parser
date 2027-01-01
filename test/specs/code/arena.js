import { EnumToken, EnumAstNodeStatus, ColorType, Features, ParseMode } from "../../../dist/ast/types.js";
import { Arena, AstArena, TokenField, arenaColumns } from "../../../dist/ast/arena.js";
import { ARENA, ARENAID, AstArenaNode } from "../../../dist/ast/arena-node.js";
import { parseDeclarations, parseString } from "../../../dist/parser/parse.js";
import { renderValue as renderToken } from "../../../dist/printer/render.js";

export function run(describe, expect, it, transform, parse, render, dirname, readFile) {
    describe("ast arena", function () {
        const css = `
/* comment */
@import 'foo.css';
@media screen {
    .foo, .bar {
        color: red;
        width: calc(1px + 2px);
    }
}
h1 { font-size: 2em }
`;

        it("allocates every parsed node in the arena #1", async function () {
            const result = await parse(css, { minify: false });
            const arena = result.arena;

            expect(arena).to.be.instanceOf(AstArena);
            expect(arena).to.be.instanceOf(Arena);
            expect(result.ast).equals(arena.root);
            expect(arena.dataTypes[result.ast]).equals(EnumToken.StyleSheetNodeType);
            expect(arena.current).to.be.at.least(result.stats.nodesCount);

            let count = 0;

            for (const node of arena.walk(result.ast)) {
                count++;
                expect(node).to.be.above(0);
                expect(node).to.be.at.most(arena.current);

                if (node != result.ast) {
                    // parent links are stored in the arena
                    expect(arena.children(arena.getParent(node))).to.include(node);
                }
            }

            expect(count).to.be.at.least(7);
        });

        it("node data is stored column-wise #2", async function () {
            const result = await parse(css, { minify: false });
            const arena = result.arena;
            const [comment, imp, media, h1] = arena.children(result.ast);
            const rule = arena.firstChild[media];
            const declaration = arena.firstChild[rule];

            expect(arena.dataTypes[comment]).equals(EnumToken.CommentNodeType);
            expect(arena.resolveString(arena.stringValue[comment])).equals("/* comment */");

            expect(arena.dataTypes[imp]).equals(EnumToken.AtRuleNodeType);
            expect(arena.resolveString(arena.name[imp])).equals("import");
            expect(arena.resolveString(arena.stringValue[imp])).equals("'foo.css'");
            // at-rules without a block have no children list
            expect(arena.flags[imp] & EnumAstNodeStatus.HasChildren).equals(0);
            expect(arena.flags[media] & EnumAstNodeStatus.HasChildren).not.equals(0);

            expect(arena.dataTypes[rule]).equals(EnumToken.RuleNodeType);
            expect(arena.resolveString(arena.name[rule])).equals(".foo,.bar");
            expect(arena.getSelector(rule)).equals(".foo,.bar");
            // the selector tokens are stored in the rule token list
            expect(arena.tokenCount(rule)).equals(3);
            expect(arena.tokens(rule).map((token) => arena.dataTypes[token])).deep.equals([
                EnumToken.ClassSelectorTokenType,
                EnumToken.CommaTokenType,
                EnumToken.ClassSelectorTokenType,
            ]);

            expect(arena.dataTypes[declaration]).equals(EnumToken.DeclarationNodeType);
            expect(arena.getName(declaration)).equals("color");
            // tokens are arena ids too
            expect(arena.dataTypes[arena.firstToken[declaration]]).equals(EnumToken.ColorTokenType);
            expect(arena.str(arena.firstToken[declaration])).equals("red");
            expect(arena.parents[arena.firstToken[declaration]]).equals(declaration);
            expect(arena.tokens(declaration)).deep.equals([arena.firstToken[declaration]]);
            expect(arena.flags[declaration] & EnumAstNodeStatus.HasValues).not.equals(0);

            // calc(1px + 2px): the function arguments are stored in the token list of the function token
            const width = arena.lastChild[rule];
            const calc = arena.firstToken[width];

            expect(arena.dataTypes[calc]).equals(EnumToken.MathFunctionTokenType);
            expect(arena.str(calc)).equals("calc");
            // the expression is parsed: 1px + 2px is a binary expression token
            const expression = arena.firstToken[calc];

            expect(arena.tokenCount(calc)).equals(1);
            expect(arena.dataTypes[expression]).equals(EnumToken.BinaryExpressionTokenType);
            // the operator is stored in the numeric value column
            expect(arena.numericValue[expression]).equals(EnumToken.Add);
            // structured fields (l, r, op, ...) are stored as list children
            const left = arena.field(expression, TokenField.L);
            const right = arena.field(expression, TokenField.R);

            expect(arena.dataTypes[left]).equals(EnumToken.LengthTokenType);
            expect(arena.numericValue[left]).equals(1);
            expect(arena.resolveString(arena.unit[left])).equals("px");
            expect(arena.numericValue[right]).equals(2);
            expect(arena.getUnit(right)).equals("px");
            expect(arena.getSpanStart(calc)).to.be.below(arena.getSpanStart(left));
            expect(arena.toPlainObject(expression)).deep.equals({
                typ: EnumToken.BinaryExpressionTokenType,
                op: EnumToken.Add,
                l: { typ: EnumToken.LengthTokenType, val: 1, unit: "px", loc: arena.getLocation(left) },
                r: { typ: EnumToken.LengthTokenType, val: 2, unit: "px", loc: arena.getLocation(right) },
                loc: arena.getLocation(expression),
            });

            // sibling links
            expect(arena.nextSibling[declaration]).equals(arena.lastChild[rule]);
            expect(arena.previousSibling[arena.lastChild[rule]]).equals(declaration);
            expect(arena.nextSibling[arena.lastChild[rule]]).equals(0);
            expect(arena.getChildAt(result.ast, 3)).equals(h1);
            expect(arena.childCount(rule)).equals(2);
            expect(arena.indexOf(h1)).equals(3);

            // state and location
            expect(arena.getState(declaration)).equals(EnumAstNodeStatus.Unvalidated);
            expect(arena.getLocation(declaration).srcId).equals(arena.getLocation(result.ast).srcId);
            expect(arena.getSpanStart(declaration)).to.be.below(arena.getSpanEnd(declaration));
            expect(arena.getLocation(declaration).sta).equals(arena.getSpanStart(declaration));

            // strings are interned
            expect(arena.name[declaration]).equals(arena.internString("color"));
            expect(arena.equalsIgnoreCase(declaration, "nam", "COLOR")).equals(true);
            expect(arena.startsWith(rule, "nam", ".foo")).equals(true);
        });

        it("columns are writable #3", async function () {
            const result = await parse(css, { minify: false });
            const arena = result.arena;
            const rule = arena.firstChild[arena.getChildAt(result.ast, 2)];

            arena.setSelector(rule, ".baz");
            arena.name[arena.firstChild[rule]] = arena.internString("background");
            arena.setLocation(rule, 0, 1, 2);
            arena.setState(rule, EnumAstNodeStatus.Invalid);

            expect(arena.getSelector(rule)).equals(".baz");
            expect(arena.getName(arena.firstChild[rule])).equals("background");
            expect(arena.getLocation(rule)).deep.equals({ sta: 1, end: 2, srcId: 0 });
            expect(arena.getState(rule)).equals(EnumAstNodeStatus.Invalid);
            expect(render(arena, result.ast).code).equals(
                "@import 'foo.css';@media screen{.baz{background:red;width:calc(1px + 2px)}}h1{font-size:2em}",
            );
        });

        it("arena.clone() allocates the clone in the arena #4", async function () {
            const result = await parse(css, { minify: false });
            const arena = result.arena;
            const rule = arena.firstChild[arena.getChildAt(result.ast, 2)];

            const shallow = arena.clone(rule);
            const deep = arena.clone(rule, true);

            expect(shallow).not.equals(rule);
            expect(arena.getSelector(shallow)).equals(arena.getSelector(rule));
            expect(arena.firstChild[shallow]).equals(0);
            expect(arena.parents[shallow]).equals(0);
            expect(arena.getLocation(shallow)).deep.equals(arena.getLocation(rule));
            expect(arena.childCount(deep)).equals(arena.childCount(rule));
            expect(arena.firstChild[deep]).not.equals(arena.firstChild[rule]);
            expect(arena.getName(arena.firstChild[deep])).equals(arena.getName(arena.firstChild[rule]));
            expect(arena.parents[arena.firstChild[deep]]).equals(deep);
            // the tree is untouched
            expect(arena.parents[arena.firstChild[rule]]).equals(rule);
            expect(arena.childCount(arena.getChildAt(result.ast, 2))).equals(1);
        });

        it("visitors replace nodes with node ids #5", async function () {
            const result = await parse(css, {
                minify: false,
                visitor: {
                    Declaration: {
                        color: (arena, node) => [
                            node,
                            arena.createDeclaration(
                                EnumToken.DeclarationNodeType,
                                "height",
                                [arena.createToken(EnumToken.LengthTokenType, 3, "px")],
                                null,
                                null,
                            ),
                        ],
                    },
                    AtRule: {
                        media: (arena, node) => {
                            const clone = arena.clone(node, true);

                            arena.setValueString(clone, "print");
                            return clone;
                        },
                    },
                },
            });

            const arena = result.arena;
            const media = arena.getChildAt(result.ast, 2);
            const rule = arena.firstChild[media];

            expect(arena.getValue(media)).equals("print");
            expect(arena.parents[rule]).equals(media);
            expect(arena.children(rule).map((node) => arena.getName(node))).deep.equals(["color", "height", "width"]);

            for (const node of arena.children(rule)) {
                expect(arena.parents[node]).equals(rule);
            }

            expect(render(arena, result.ast).code).equals(
                "@import 'foo.css';@media print{.foo,.bar{color:red;height:3px;width:calc(1px + 2px)}}h1{font-size:2em}",
            );
        });

        it("nodes of another arena are imported by copy #6", async function () {
            const result = await parse(css, { minify: false });
            const other = await parse("html { --base-color: pink }", { minify: false });
            const rule = other.arena.firstChild[other.ast];
            const arena = result.arena;

            const copy = arena.import(other.arena, rule);

            expect(copy).not.equals(rule);
            expect(arena.getSelector(copy)).equals(other.arena.getSelector(rule));
            expect(arena.getName(arena.firstChild[copy])).equals("--base-color");
            expect(arena.toPlainObject(arena.firstChild[copy]).val).deep.equals(
                other.arena.toPlainObject(other.arena.firstChild[rule]).val,
            );
            expect(arena.parents[arena.firstToken[arena.firstChild[copy]]]).equals(arena.firstChild[copy]);
            expect(arena.parents[arena.firstChild[copy]]).equals(copy);
            expect(arena.parents[copy]).equals(0);

            arena.prependChildren(result.ast, copy);
            expect(arena.parents[copy]).equals(result.ast);
            expect(render(arena, result.ast).code).equals(
                "html{--base-color:pink}@import 'foo.css';@media screen{.foo,.bar{color:red;width:calc(1px + 2px)}}h1{font-size:2em}",
            );
        });

        it("imported stylesheets are allocated in the importing arena #7", async function () {
            const root = new URL(dirname(import.meta.url) + "/../../../");
            const result = await parse(
                `@import '${new URL(dirname(import.meta.url) + "/../../files/css/nested.css").pathname.replace(root.pathname, "")}';\nh1 { color: red }`,
                {
                    minify: false,
                    resolveImport: true,
                },
            );

            const arena = result.arena;

            for (const node of arena.walk(result.ast)) {
                if (node != result.ast) {
                    expect(arena.children(arena.getParent(node))).to.include(node);
                }
            }

            // imported nodes keep the location of the imported file
            expect(arena.dataTypes[arena.firstChild[result.ast]]).equals(EnumToken.RuleNodeType);
            expect(arena.getSource(arena.firstChild[result.ast])).not.equals(
                arena.getSource(arena.lastChild[result.ast]),
            );
            expect(arena.getSource(arena.lastChild[result.ast])).equals(arena.getSource(result.ast));
        });

        it("toPlainObject() / fromObject() round trip #8", async function () {
            const result = await parse(css, { minify: false });
            const arena = result.arena;
            const rule = arena.firstChild[arena.getChildAt(result.ast, 2)];
            const plain = arena.toPlainObject(rule);

            expect(plain.typ).equals(EnumToken.RuleNodeType);
            expect(plain.sel).equals(".foo,.bar");
            expect(plain.chi.length).equals(2);
            expect(plain.chi[0].val).deep.equals([
                { typ: EnumToken.ColorTokenType, val: "red", kin: ColorType.LIT, loc: plain.chi[0].val[0].loc },
            ]);
            expect(plain.chi[0].val[0].loc).deep.equals(arena.getLocation(arena.firstToken[arena.firstChild[rule]]));
            expect(plain.loc).deep.equals(arena.getLocation(rule));

            const copy = arena.fromObject(plain);

            expect(copy).not.equals(rule);
            expect(arena.getSelector(copy)).equals(".foo,.bar");
            expect(arena.childCount(copy)).equals(2);
            expect(arena.getLocation(copy)).deep.equals(arena.getLocation(rule));
            expect(render(arena, copy).code).equals(render(arena, rule).code);
        });

        it("tree operations #9", async function () {
            const result = await parse(".a{color:red}.b{color:blue}.c{color:green}", { minify: false });
            const arena = result.arena;
            const [a, b, c] = arena.children(result.ast);

            arena.detach(b);
            expect(arena.children(result.ast)).deep.equals([a, c]);
            expect(arena.parents[b]).equals(0);
            expect(arena.nextSibling[a]).equals(c);
            expect(arena.previousSibling[c]).equals(a);

            arena.insertBefore(a, b);
            expect(arena.children(result.ast)).deep.equals([b, a, c]);
            expect(arena.firstChild[result.ast]).equals(b);

            arena.setLastChild(result.ast, b);
            expect(arena.children(result.ast)).deep.equals([a, b]);
            expect(arena.parents[c]).equals(0);

            arena.setChildAt(result.ast, 0, c);
            expect(arena.children(result.ast)).deep.equals([c, b]);

            arena.replaceChild(c, a, c);
            expect(arena.children(result.ast)).deep.equals([a, c, b]);
            expect(arena.lastChild[result.ast]).equals(b);

            expect(render(arena, result.ast).code).equals(".a{color:red}.c{color:green}.b{color:blue}");
        });

        it("grows #10", async function () {
            let css = "";

            for (let i = 0; i < 5000; i++) {
                css += `.c${i}{color:red;width:${i}px}`;
            }

            const result = await parse(css, { minify: false });

            expect(result.arena.current).to.be.above(4096);
            expect(result.arena.dataTypes.length).to.be.at.least(result.arena.current);
            expect(result.arena.numericValue.length).equals(result.arena.dataTypes.length);
            expect(result.arena.childCount(result.ast)).equals(5000);
        });

        it("minified output is unchanged #11", async function () {
            const result = await transform(css);
            expect(result.code).equals(
                "@import 'foo.css';@media screen{.foo,.bar{color:red;width:3px}}h1{font-size:2em}",
            );
        });

        it("parseDeclarations() allocates the nodes in the given arena #12", async function () {
            const result = await parse(css, { minify: false });
            const arena = result.arena;
            const rule = arena.firstChild[arena.getChildAt(result.ast, 2)];
            const { arena: target, nodes } = parseDeclarations(arena, "height: 3px; /* comment */ margin: 0");

            expect(target).equals(arena);
            expect(nodes.length).equals(3);
            expect(nodes.map((node) => arena.dataTypes[node])).deep.equals([
                EnumToken.DeclarationNodeType,
                EnumToken.CommentNodeType,
                EnumToken.DeclarationNodeType,
            ]);

            // the nodes are detached
            expect(nodes.every((node) => arena.parents[node] == 0)).equals(true);

            arena.appendChildren(rule, ...nodes);
            expect(render(arena, rule).code).equals(".foo,.bar{color:red;width:calc(1px + 2px);height:3px;margin:0}");

            // a new arena is created when none is provided
            const other = parseDeclarations("color: red");

            expect(other.arena).not.equals(arena);
            expect(other.nodes.length).equals(1);
            expect(other.arena.getName(other.nodes[0])).equals("color");
        });

        it("parseDeclarations() accepts the deprecated order: the declaration first #12b", async function () {
            const arena = (await parse(".a{color:red}", { minify: false })).arena;
            const warn = console.warn;
            const warnings = [];
            let result;

            console.warn = (message) => warnings.push(message);

            try {
                result = parseDeclarations("height: 3px", arena);
                // the warning is logged once
                parseDeclarations("height: 3px", arena);
            } finally {
                console.warn = warn;
            }

            expect(warnings.length).equals(1);
            expect(warnings[0]).contains("parseDeclarations(declaration, arena) is deprecated");
            expect(result.arena).equals(arena);
            expect(arena.getName(result.nodes[0])).equals("height");
            expect(parseDeclarations("color: red").arena).not.equals(arena);
        });

        it("parseDeclarations() keeps the declarations and the comments only #12c", function () {
            const list = (css) => {
                const { arena, nodes } = parseDeclarations(css);

                return nodes.map((node) =>
                    arena.dataTypes[node] === EnumToken.CommentNodeType ? arena.resolveString(arena.stringValue[node]) : render(arena, node).code,
                );
            };

            expect(list("height: 3px; /* comment */ margin: 0")).deep.equals(["height:3px", "/* comment */", "margin:0"]);
            // no space after the function name, a custom property that contains a block
            expect(list("color:rgb(255 0 0);--a: {b: c}; d: e")).deep.equals(["color:red", "--a:{b:c}", "d:e"]);
            // a malformed calc() expression is dropped
            expect(list("width:calc(1px+);d: e")).deep.equals(["d:e"]);
            // the nested rules, the at-rules and the statements that are not declarations are skipped
            expect(list(".a{b:c} e: f; @media x {g:h} @import 'a.css'; i: j; foo; bar baz; k: l")).deep.equals(["e:f", "i:j", "k:l"]);
            // the end of the input closes the blocks that are open, a `;` in a parenthesis that is open is malformed
            expect(list("--x: {a: b")).deep.equals(["--x:{a:b}"]);
            expect(list("a: calc(1px + (2px")).deep.equals(["a:calc(1px + 2px)"]);
            expect(list("a:(b;")).deep.equals([]);
        });

        it("an arena holds more than 256 sources: the source index of a location is 32 bits #12e", async function () {
            const css = Array.from({ length: 300 }, (_, i) => `.r${i}{a:b}`).join("");

            for (const mode of [ParseMode.WHITE_SPACE, ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES, ParseMode.DEFAULT]) {
                let n = 0;
                const { arena, ast } = await parse(css, {
                    mode,
                    // a new string for each rule: a source for each call
                    visitor: { Rule: (arena, id) => void arena.appendChildren(id, ...parseDeclarations(arena, `width: ${n++}px`).nodes) },
                });
                const code = render(arena, ast, { mode }).code;

                expect(arena.getSources().length, mode).to.be.above(256);
                expect(code, mode).contains(".r299{a:b;width:299px}");
                expect(code, mode).contains(".r0{a:b;width:0}".replace("0}", mode === ParseMode.DEFAULT ? "0}" : "0px}"));
            }
        });

        it("a css longer than the 32 bits offsets is rejected, the offsets do not wrap #12g", async function () {
            // the module of the typescript library, not exported by the bindings
            const input = await import("../../../dist/parser/input.js").catch(() => null);

            if (input === null) {
                this.skip();
            }

            expect(() => input.checkInputLength(input.MAX_INPUT_LENGTH)).not.throws();
            expect(() => input.checkInputLength(input.MAX_INPUT_LENGTH + 1)).throws(RangeError, "the css is too large");
        });

        it("parseDeclarations() parses a string once per arena: the nodes are copies of the parsed nodes #12f", function () {
            const arena = new AstArena();
            const first = parseDeclarations(arena, "width: 3px").nodes;
            const sources = arena.getSources().length;
            const second = parseDeclarations(arena, "width: 3px").nodes;

            expect(second[0]).not.equals(first[0]);
            expect(arena.getSources().length).equals(sources);
            expect(render(arena, second[0]).code).equals("width:3px");

            // a copy is changed, the next copies are not
            arena.setNameString(second[0], "height");
            expect(render(arena, parseDeclarations(arena, "width: 3px").nodes[0]).code).equals("width:3px");
        });

        it("parseDeclarations() parses with the mode of the arena #12d", async function () {
            const css = "color : #ff0000 ; margin : 0px  0px ; b: ; --c: ; width: calc( 1px + 2px";
            const append = async (mode) => {
                const { arena, ast } = await parse(".a{x:y}", { mode });
                const { nodes } = parseDeclarations(arena, css);

                arena.appendChildren(arena.getFirstChild(ast), ...nodes);
                return [nodes.map((node) => !!(arena.getState(node) & EnumAstNodeStatus.Raw)), render(arena, ast, { mode }).code];
            };

            // the values are not parsed in a skip mode, a declaration without a value is dropped
            expect(await append(ParseMode.WHITE_SPACE)).deep.equals([
                [true, true, true, true],
                ".a{x:y;color:#ff0000;margin:0px 0px;--c:;width:calc(1px + 2px}",
            ]);
            // the custom properties are not parsed unless PARSE_CUSTOM_PROPERTIES is set
            expect(await append(ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES)).deep.equals([
                [false, false, true, false],
                ".a{x:y;color:#ff0000;margin:0px 0px;--c:;width:calc(1px + 2px)}",
            ]);
            expect(await append(ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_CUSTOM_PROPERTIES)).deep.equals([
                [false, false, false, false],
                ".a{x:y;color:#ff0000;margin:0px 0px;--c:;width:calc(1px + 2px)}",
            ]);
            expect(await append(ParseMode.DEFAULT)).deep.equals([
                [false, false, false, false],
                ".a{x:y;color:red;margin:0 0;--c:;width:calc(1px + 2px)}",
            ]);
        });

        it("replaceChild() and release() #13", async function () {
            const result = await parse(".a{color:red}.b{color:blue}", { minify: false });
            const arena = result.arena;
            const [a, b] = arena.children(result.ast);
            const clone = arena.clone(b, true);

            arena.replaceChild(a, clone);
            expect(arena.children(result.ast)).deep.equals([clone, b]);
            expect(arena.parents[a]).equals(0);

            // detached nodes keep their data: the memory is not reclaimed and ids are never reused
            const declaration = arena.firstChild[b];

            const token = arena.firstToken[declaration];

            arena.detach(b);
            expect(arena.children(result.ast)).deep.equals([clone]);
            expect(arena.parents[b]).equals(0);
            expect(arena.firstToken[declaration]).equals(token);
            expect(arena.parents[declaration]).equals(b);
            expect(arena.allocate()).to.be.above(b);
            expect(render(arena, result.ast).code).equals(".b{color:blue}");
        });

        it("parseString() returns the arena it allocates the tokens in", function () {
            const arena = new AstArena();
            const result = parseString(arena, "red 1px");

            expect(result.arena).equals(arena);
            expect(result.tokens.map((token) => renderToken(arena, token)).join("")).equals("red 1px");

            // without an arena, the tokens are allocated in a new arena
            const { arena: created, tokens } = parseString("#c322c980 1px");

            expect(created).instanceOf(AstArena);
            expect(created).not.equals(arena);
            expect(created.colorType[tokens[0]]).equals(ColorType.HEX);
            expect(tokens.map((token) => renderToken(created, token)).join("")).equals("#c322c980 1px");
        });

        it("parseString() parses the colors unless parseColor is false", function () {
            for (const result of [
                parseString("red"),
                parseString("red", null),
                parseString("red", { parseColor: true }),
                parseString(new AstArena(), "red"),
            ]) {
                expect(result.arena.dataTypes[result.tokens[0]]).equals(EnumToken.ColorTokenType);
            }

            for (const result of [parseString("red", { parseColor: false }), parseString(new AstArena(), "red", { parseColor: false })]) {
                expect(result.arena.dataTypes[result.tokens[0]]).equals(EnumToken.IdenTokenType);
            }
        });

        it("parseString() reports the closing tokens that are not balanced", function () {
            for (const [css, message] of [["a)", "Unbalanced token ')'"], ["a]", "Unbalanced token ']'"]]) {
                const errors = [];
                const { tokens } = parseString(css, null, errors);

                expect(errors.map((error) => error.message)).deep.equals([message]);
                // the error is the closing token
                expect(errors[0].node).equals(tokens[1]);
            }
        });

        it("parseString() parses the value of composes", function () {
            for (const [css, types, expected = css] of [
                ["b from global", ["ComposesSelectorNodeType"]],
                ['a --b from "x.css"', ["ComposesSelectorNodeType"]],
                ["1px a b from c, d", ["LengthTokenType", "WhitespaceTokenType", "ComposesSelectorNodeType", "CommaTokenType", "IdenTokenType"], "1px a b from c,d"],
                ["a from b 3", ["ComposesSelectorNodeType", "WhitespaceTokenType", "NumberTokenType"]],
                ["a from 3", ["IdenTokenType", "WhitespaceTokenType", "IdenTokenType", "WhitespaceTokenType", "NumberTokenType"]],
            ]) {
                const { arena, tokens } = parseString(css);

                expect(tokens.map((token) => arena.dataTypes[token])).deep.equals(types.map((type) => EnumToken[type]));
                expect(tokens.map((token) => renderToken(arena, token)).join("")).equals(expected);
            }
        });

        it("parseString() adds the parse errors to the errors argument", function () {
            const errors = [];
            const arena = new AstArena();

            // the end of the input closes the function
            parseString(arena, "a(", { parseColor: true }, errors);
            expect(errors).deep.equals([]);

            // strict: the input is not patched
            parseString(arena, "a(", { parseColor: true, strict: true }, errors);
            expect(errors.map((error) => error.message)).deep.equals(["Unbalanced token. Expecting ')'"]);

            parseString("a(", { strict: true }, errors);
            expect(errors.length).equals(2);
        });

        it("tokens are allocated in the arena #15", async function () {
            const arena = new AstArena();
            const before = arena.current;
            const tokens = parseString(arena, "linear-gradient(to bottom, white, black) 1px/3").tokens;

            // every token is an id allocated in the arena
            expect(tokens.every((token) => typeof token == "number" && token > before)).equals(true);
            expect(tokens.map((token) => arena.dataTypes[token])).deep.equals([
                EnumToken.ImageFunctionTokenType,
                EnumToken.WhitespaceTokenType,
                EnumToken.LengthTokenType,
                EnumToken.LiteralTokenType,
                EnumToken.NumberTokenType,
            ]);

            // the function arguments are the function token list
            const gradient = tokens[0];

            expect(arena.str(gradient)).equals("linear-gradient");
            expect(arena.tokens(gradient).map((token) => arena.str(token))).deep.equals([
                "to",
                "",
                "bottom",
                "",
                "white",
                "",
                "black",
            ]);
            expect(arena.parents[arena.firstToken[gradient]]).equals(gradient);
            expect(arena.colorType[arena.lastToken[gradient]]).equals(ColorType.LIT);

            // numeric tokens
            expect(arena.numericValue[tokens[2]]).equals(1);
            expect(arena.getUnit(tokens[2])).equals("px");
            expect(arena.isNumeric(tokens[2])).equals(true);
            expect(arena.isNumeric(tokens[3])).equals(false);

            expect(renderToken(arena, gradient, { minify: true })).equals("linear-gradient(#fff,#000)");
            expect(renderToken(arena, gradient, { minify: false })).equals("linear-gradient(to bottom,#fff,#000)");
            expect(arena.toPlainObject(tokens[2])).deep.equals({ typ: EnumToken.LengthTokenType, val: 1, unit: "px" });
        });

        it("tokens are created in the arena #16", async function () {
            const arena = new AstArena();
            const px = arena.createToken(EnumToken.LengthTokenType, 3, "px");
            const expression = arena.createBinaryExpression(
                EnumToken.Add,
                arena.createToken(EnumToken.LengthTokenType, 1, "px"),
                arena.createToken(EnumToken.LengthTokenType, 2, "px"),
            );
            const calc = arena.createFunction(EnumToken.MathFunctionTokenType, "calc", [expression]);
            const color = arena.createColor("#ff0000", ColorType.HEX);

            expect(arena.numericValue[expression]).equals(EnumToken.Add);
            expect(arena.numericValue[arena.field(expression, TokenField.L)]).equals(1);
            expect(arena.fieldTokens(expression, TokenField.R).length).equals(1);
            expect(arena.parents[expression]).equals(calc);
            expect(renderToken(arena, calc)).equals("calc(1px + 2px)");
            expect(renderToken(arena, color)).equals("red");
            expect(renderToken(arena, px)).equals("3px");

            // a token belongs to one token list: take() clones attached tokens
            expect(arena.take(px)).equals(px);
            expect(arena.take(expression)).not.equals(expression);
            expect(arena.parents[expression]).equals(calc);

            // fromObject() / toPlainObject()
            const fraction = arena.fromObject({ typ: EnumToken.NumberTokenType, val: { typ: EnumToken.FractionTokenType, l: { typ: EnumToken.NumberTokenType, val: 1 }, r: { typ: EnumToken.NumberTokenType, val: 3 } } });

            expect(arena.hasFraction(fraction)).equals(true);
            expect(arena.numericValue[fraction]).to.be.closeTo(1 / 3, 1e-9);
            expect(renderToken(arena, fraction)).equals("1/3");
            expect(arena.toPlainObject(fraction)).deep.equals({
                typ: EnumToken.NumberTokenType,
                val: { typ: EnumToken.FractionTokenType, l: { typ: EnumToken.NumberTokenType, val: 1 }, r: { typ: EnumToken.NumberTokenType, val: 3 } },
            });
            expect(arena.toPlainObject(calc)).deep.equals({
                typ: EnumToken.MathFunctionTokenType,
                val: "calc",
                chi: [
                    {
                        typ: EnumToken.BinaryExpressionTokenType,
                        op: EnumToken.Add,
                        l: { typ: EnumToken.LengthTokenType, val: 1, unit: "px" },
                        r: { typ: EnumToken.LengthTokenType, val: 2, unit: "px" },
                    },
                ],
            });
            expect(renderToken(arena, arena.fromObject(arena.toPlainObject(calc)))).equals("calc(1px + 2px)");
            // importing the object view of a node of the arena is a noop
            expect(arena.fromObject(arena.toObject(calc))).equals(calc);

            // token lists
            const declaration = arena.createDeclaration(EnumToken.DeclarationNodeType, "width", [calc], null, null);

            arena.appendTokens(declaration, arena.createToken(EnumToken.WhitespaceTokenType), px);
            expect(arena.tokens(declaration)).deep.equals([calc, arena.nextSibling[calc], px]);
            expect(arena.tokenCount(declaration)).equals(3);
            const replacement = arena.createToken(EnumToken.IdenTokenType, "auto");

            arena.replaceToken(calc, replacement);
            expect(arena.parents[calc]).equals(0);
            expect(render(arena, declaration).code).equals("width:auto 3px");
        });

        it("rendering does not modify the arena tree #17", async function () {
            const result = await parse(
                ".a{color:rgb(255 0 0 / 50%);background:linear-gradient(to right, red 0%, blue 100%);width:calc(1px + 2px);.b{color:red}}",
                { features: Features.DEFAULT & ~Features.EXPAND_NESTING_RULES, minify: false },
            );
            const arena = result.arena;
            const children = arena.children(result.ast);
            const rule = children[0];
            const nested = arena.lastChild[rule];
            const expected = ".a{color:#ff000080;background:linear-gradient(90deg,red,blue);width:calc(1px + 2px);.b{color:red}}";

            expect(render(arena, result.ast).code).equals(expected);

            // the tokens allocated while rendering are not released: the memory is not trimmed
            const current = arena.current;

            expect(render(arena, result.ast).code).equals(expected);
            expect(arena.current).to.be.at.least(current);

            // copies (expandNestingRules, withParents) are rendered from a temporary stylesheet that is not attached to the tree
            expect(render(arena, result.ast, { features: Features.DEFAULT | Features.EXPAND_NESTING_RULES }).code).equals(
                ".a{color:#ff000080;background:linear-gradient(90deg,red,blue);width:calc(1px + 2px)}.a .b{color:red}",
            );
            expect(render(arena, nested, { withParents: true }).code).equals(".a{.b{color:red}}");
            expect(arena.children(result.ast)).deep.equals(children);
            expect(arena.lastChild[rule]).equals(nested);
            expect(arena.parents[nested]).equals(rule);

            // the next rendering of the same arena is not affected
            expect(render(arena, result.ast).code).equals(expected);
            expect(render(arena, result.ast, { minify: false, beautify: true }).code).equals(`.a {
 color: #ff000080;
 background: linear-gradient(90deg,red,blue);
 width: calc(1px + 2px);
 .b {
  color: red
 }
}`);
        });

        it("the arena is compacted on demand #18", async function () {
            const result = await parse(".a{color:red;color:red}.b{color:blue}", { minify: true });
            const arena = result.arena;

            // parsing does not compact the arena: the released nodes are still allocated
            let count = 0;

            for (const node of arena.walk(result.ast, { attributes: true })) {
                count++;
                expect(node).to.be.at.most(arena.current);
            }

            expect(arena.current).to.be.above(count);

            // the dropped duplicate declaration, the structural tokens (';', '{', ...) are released
            arena.compact();
            expect(arena.current).equals(count);
            // the ids are renumbered in document order: rule, selector tokens, declaration, value tokens
            expect(arena.children(result.ast)).deep.equals([2, 6]);
            expect(arena.firstToken[2]).equals(3);
            expect(arena.firstChild[2]).equals(4);
            expect(arena.firstToken[4]).equals(5);
            expect(render(arena, result.ast).code).equals(".a{color:red}.b{color:blue}");

            // compact() drops the detached nodes
            const other = await parse(".a{color:red}.b{color:blue}", { minify: false });

            other.arena.detach(other.arena.lastChild[other.ast]);
            other.arena.createRule(EnumToken.RuleNodeType, ".c", null, null, null);

            const before = other.arena.current;
            const mapping = other.arena.compact();

            expect(other.arena.current).to.be.below(before);
            expect(mapping.length).equals(before + 1);
            expect(mapping[other.ast]).equals(other.ast);
            expect(render(other.arena, other.ast).code).equals(".a{color:red}");
        });

        it("marked nodes are released or trimmed on demand #20", async function () {
            const result = await parse(".a{color:red}.b{color:blue}.c{color:green}", { minify: false });
            const arena = result.arena;
            const [a, b, c] = arena.children(result.ast);
            const declaration = arena.firstChild[b];

            // mark() only flags the nodes
            arena.mark(a, c);
            expect(arena.isMarked(a)).equals(true);
            expect(arena.isMarked(b)).equals(false);
            expect(arena.children(result.ast)).deep.equals([a, b, c]);

            // release() detaches the marked nodes and drops their data. the ids are not reused
            arena.release();
            expect(arena.children(result.ast)).deep.equals([b]);
            expect(arena.isMarked(a)).equals(false);
            expect(arena.name[a]).equals(0);
            expect(render(arena, result.ast).code).equals(".b{color:blue}");

            // release(id, deep) releases a single node
            arena.release(declaration, true);
            expect(arena.firstChild[b]).equals(0);

            // trim() releases the marked nodes and reclaims the memory: the ids are renumbered
            const other = await parse(".a{color:red}.b{color:blue}.c{color:green}", { minify: false });
            const before = other.arena.current;
            const [, second] = other.arena.children(other.ast);

            other.arena.mark(second);

            const mapping = other.arena.trim();

            expect(mapping[second]).equals(0);
            expect(other.arena.current).to.be.below(before);
            expect(render(other.arena, other.ast).code).equals(".a{color:red}.c{color:green}");
        });

        it("the arena of a non ascii utf-8 css is transferable #19", async function () {
            const source = `.a{content:"é 😀";color:red}.b{width:1px}${" ".repeat(100)}`;
            const result = await parse(new TextEncoder().encode(source), { minify: false });
            const expected = render(result.arena, result.ast).code;
            const location = result.arena.getLocation(result.arena.getChildAt(result.ast, 1));
            const [properties, transferables] = AstArena.toTransferableArenaObject(result.arena);
            const message = structuredClone({ ast: result.ast, properties, transferables }, { transfer: transferables });
            const copy = AstArena.fromTransferableArenaObjects(message.properties, message.transferables);

            expect(render(copy, message.ast).code).equals(expected);
            expect(copy.getLocation(copy.getChildAt(message.ast, 1))).deep.equals(location);
        });

        it("the arena is transferable #19", async function () {
            const result = await parse(css, { minify: false });
            const arena = result.arena;
            const expected = render(arena, result.ast).code;
            const location = arena.getLocation(arena.firstChild[arena.getChildAt(result.ast, 2)]);
            const strings = Array.from({ length: arena.getStringCount() }, (_, id) => arena.resolveString(id));
            const [properties, transferables] = AstArena.toTransferableArenaObject(arena);

            expect(properties.kind).equals("AstArena");
            expect(properties.current).equals(arena.current);
            // the columns are views of one buffer, followed by the buffers of the code units of the sources
            expect(properties.sourceBuffers).equals(1);
            expect(transferables.length).equals(1 + properties.sourceBuffers);
            expect(transferables[0]).equals(arena.dataTypes.buffer);
            expect(transferables[1]).equals(properties.strings.texts[0].buffer);
            expect(arenaColumns.every((column) => arena[column].buffer === transferables[0])).equals(true);
            expect(transferables.every((buffer) => buffer instanceof ArrayBuffer)).equals(true);

            // the properties are cloned, the buffers are moved (zero copy)
            const message = structuredClone({ ast: result.ast, properties, transferables }, { transfer: transferables });

            expect(arena.transferred).equals(true);
            expect(arena.dataTypes.length).equals(0);
            expect(message.transferables[0].byteLength).to.be.above(0);
            // the code units of the sources are moved too: they are views of the transferred buffers
            expect(properties.strings.texts[0].byteLength).equals(0);
            expect(message.properties.strings.texts[0].buffer).equals(message.transferables[1]);

            const copy = AstArena.fromTransferableArenaObjects(message.properties, message.transferables);

            expect(copy).to.be.instanceOf(AstArena);
            expect(copy.transferred).equals(false);
            expect(copy.current).equals(properties.current);
            // the columns are views on the transferred buffers
            expect(copy.dataTypes.buffer).equals(message.transferables[0]);
            expect(copy.getStringCount()).equals(arena.getStringCount());

            for (let id = 0; id < copy.getStringCount(); id++) {
                expect(copy.resolveString(id)).equals(strings[id]);
            }
            expect(copy.internString("color")).equals(copy.name[copy.firstChild[copy.firstChild[copy.getChildAt(message.ast, 2)]]]);
            expect(render(copy, message.ast).code).equals(expected);

            // the arena is fully functional
            const rule = copy.firstChild[copy.getChildAt(message.ast, 2)];

            copy.setSelector(rule, ".baz");
            copy.appendChildren(
                rule,
                copy.createDeclaration(EnumToken.DeclarationNodeType, "margin", [copy.createToken(EnumToken.NumberTokenType, 0)], null, null),
            );
            expect(render(copy, message.ast).code).equals(
                "@import 'foo.css';@media screen{.baz{color:red;width:calc(1px + 2px);margin:0}}h1{font-size:2em}",
            );
            // the packed locations are preserved
            expect(copy.getLocation(rule)).deep.equals(location);

            // without a transfer list the buffers are copied
            const cloned = structuredClone({ properties: AstArena.toTransferableArenaObject(copy)[0], transferables: AstArena.toTransferableArenaObject(copy)[1] });

            expect(copy.transferred).equals(false);
            expect(render(AstArena.fromTransferableArenaObjects(cloned.properties, cloned.transferables), message.ast).code).equals(
                render(copy, message.ast).code,
            );

            // the base arena class can be transferred too
            const base = new Arena(16);

            base.dataTypes[base.allocate()] = EnumToken.CommentTokenType;

            const [baseProperties, baseTransferables] = Arena.toTransferableArenaObject(base);
            const baseCopy = Arena.fromTransferableArenaObjects(baseProperties, baseTransferables);

            expect(baseProperties.kind).equals("Arena");
            expect(baseCopy).to.be.instanceOf(Arena);
            expect(baseCopy).not.to.be.instanceOf(AstArena);
            expect(baseCopy.dataTypes[2]).equals(EnumToken.CommentTokenType);
            expect(baseCopy.current).equals(2);
        });

        it("the source files are transferred with the arena: the source map is rendered #25", async function () {
            const input = ".a {\n color: red\n}\n.b {\n width: 10px\n}";
            const result = await parse(input, { src: "in.css" });
            const options = { sourcemap: true, beautify: true };
            const expected = render(result.arena, result.ast, options).map.toJSON();
            const [properties, transferables] = AstArena.toTransferableArenaObject(result.arena);

            // a file name, line starts and an input source map: plain data
            expect(properties.sourceFiles.map(({ file }) => file)).deep.equals(["in.css"]);
            expect(properties.sourceFiles[0].lines.every((line) => Number.isInteger(line))).equals(true);
            expect(properties.sourceFiles[0].map).equals(null);

            const message = structuredClone({ ast: result.ast, properties, transferables }, { transfer: transferables });
            const copy = AstArena.fromTransferableArenaObjects(message.properties, message.transferables);
            const rendered = render(copy, message.ast, options).map.toJSON();

            // the source content is the text of the source
            expect(rendered).deep.equals(expected);
            expect(rendered.sourcesContent).deep.equals([input]);

            // transferred back: the same source map
            const [back, backTransferables] = AstArena.toTransferableArenaObject(copy);

            expect(render(AstArena.fromTransferableArenaObjects(back, backTransferables), message.ast, options).map.toJSON()).deep.equals(expected);
        });

        it("an arena is imported from one buffer per column #24", async function () {
            const result = await parse(css, { minify: false });
            const arena = result.arena;
            const expected = render(arena, result.ast).code;
            const [properties] = AstArena.toTransferableArenaObject(arena);
            // one buffer per column, in the order of arenaColumns
            const columns = arenaColumns.map((column) => arena[column].slice().buffer);
            const copy = AstArena.fromTransferableArenaObjects(properties, columns);

            expect(copy.getCapacity()).equals(arena.getCapacity());
            expect(arenaColumns.every((column) => copy[column].buffer === copy.dataTypes.buffer)).equals(true);
            expect(render(copy, result.ast).code).equals(expected);
            expect(() => AstArena.fromTransferableArenaObjects(properties, columns.slice(1))).throws("expected 1 or 16 column buffers, got 15");
        });

        it("the arena is trimmed by compact() #14", async function () {
            const result = await parse(css, { minify: false });
            const arena = result.arena;
            const before = arena.current;

            // parsing does not compact the arena
            expect(arena.dataTypes.length).to.be.above(arena.current);
            arena.compact();
            expect(arena.current).to.be.below(before);

            // the columns are shrunk to the allocated nodes (plus a small headroom for rendering)
            expect(arena.dataTypes.length).to.be.above(arena.current);
            expect(arena.dataTypes.length).to.be.at.most(arena.current + 1 + Math.max(64, arena.current >> 5));
            expect(arena.numericValue.length).equals(arena.dataTypes.length);

            // no empty error list is stored
            expect(arena.errors.size).equals(0);

            // the arena grows again
            const rule = arena.createRule(EnumToken.RuleNodeType, ".baz", null, null, null);

            expect(arena.dataTypes.length).to.be.above(rule);
        });

        it("the columns are read with the accessor methods #21", async function () {
            const result = await parse(css, { minify: false });
            const arena = result.arena;

            expect(arena.getCapacity()).equals(arena.dataTypes.length);
            expect(arena.getLastId()).equals(arena.current);
            expect(arena.getStringCount()).to.be.above(0);

            for (let id = 1; id <= arena.getLastId(); id++) {
                expect(arena.getType(id)).equals(arena.dataTypes[id]);
                expect(arena.getParent(id)).equals(arena.parents[id]);
                expect(arena.getFirstChild(id)).equals(arena.firstChild[id]);
                expect(arena.getLastChild(id)).equals(arena.lastChild[id]);
                expect(arena.getNextSibling(id)).equals(arena.nextSibling[id]);
                expect(arena.getPreviousSibling(id)).equals(arena.previousSibling[id]);
                expect(arena.getFirstToken(id)).equals(arena.firstToken[id]);
                expect(arena.getLastToken(id)).equals(arena.lastToken[id]);
            }

            // the children and the tokens are linked lists
            const children = [];

            for (let child = arena.getFirstChild(result.ast); child != 0; child = arena.getNextSibling(child)) {
                expect(arena.getParent(child)).equals(result.ast);
                children.push(child);
            }

            expect(children).deep.equals(arena.children(result.ast));
            expect(arena.getLastChild(result.ast)).equals(children[children.length - 1]);
            expect(arena.getPreviousSibling(children[1])).equals(children[0]);

            const rule = children.find((id) => arena.getType(id) == EnumToken.RuleNodeType);
            const declaration = arena.getFirstChild(rule);
            const tokens = [];

            for (let token = arena.getFirstToken(declaration); token != 0; token = arena.getNextSibling(token)) {
                tokens.push(token);
            }

            expect(arena.getName(rule)).equals("h1");
            expect(arena.getName(declaration)).equals("font-size");
            expect(tokens).deep.equals(arena.tokens(declaration));
            expect(arena.getLastToken(declaration)).equals(tokens[tokens.length - 1]);
            expect(arena.getNumericValue(tokens[0])).equals(2);

            const capacity = arena.getCapacity();

            arena.compact();
            expect(arena.getCapacity()).to.be.at.most(capacity);
            expect(arena.getLastId()).equals(arena.current);
        });

        it("an error thrown into a walker ends the walk #22", async function () {
            const result = await parse(".a { color: red; width: calc(1px + 2px) }", { minify: false });
            const arena = result.arena;
            const nodes = arena.walk(result.ast);

            expect(nodes.next().done).equals(false);
            expect(() => nodes.throw(new Error("stop"))).to.throw("stop");
            expect(nodes.next().done).equals(true);

            const values = arena.walkValues(arena.firstChild[arena.firstChild[result.ast]]);

            expect(values.next().done).equals(false);
            expect(() => values.throw(new Error("stop"))).to.throw("stop");
            expect(values.next().done).equals(true);
        });

        it("the arena of a utf-8 css is transferable #23", async function () {
            const result = await parse(new TextEncoder().encode('.été { content: "😀"; color: #ff0000 }'), { minify: false });
            const expected = render(result.arena, result.ast).code;
            const location = result.arena.getLocation(result.arena.firstChild[result.ast]);
            const [properties, transferables] = AstArena.toTransferableArenaObject(result.arena);
            const message = structuredClone({ ast: result.ast, properties, transferables }, { transfer: transferables });
            const copy = AstArena.fromTransferableArenaObjects(message.properties, message.transferables);

            expect(expected).equals('.été{content:"😀";color:red}');
            expect(render(copy, message.ast).code).equals(expected);
            // the locations are utf-16 offsets
            expect(copy.getLocation(copy.firstChild[message.ast])).deep.equals(location);
        });

        it("the errors of a node are copies #25", function () {
            const arena = new AstArena();
            const rule = arena.createRule(EnumToken.RuleNodeType, ".a", null, null, null);
            const syntax = { typ: 1, val: "length" };
            const cause = new Error("cause");
            const errors = [{ action: "drop", message: "invalid", syntax, node: null, error: cause }, undefined, { action: "ignore", message: "m", syntax: "<length>" }];

            arena.setErrors(rule, errors);
            errors[0].message = "changed";

            const stored = arena.getErrors(rule);

            // the undefined entries are not stored
            expect(stored).deep.equals([
                { action: "drop", message: "invalid", syntax, node: null, error: cause },
                { action: "ignore", message: "m", syntax: "<length>" },
            ]);
            // the objects are kept as they are
            expect(stored[0].syntax).equals(syntax);
            expect(stored[0].error).equals(cause);
            // new objects on each call
            stored[1].message = "changed";
            expect(arena.getErrors(rule)[1].message).equals("m");
            expect(arena.getErrors(rule)).not.equals(arena.getErrors(rule));
            expect([...arena.errors.keys()]).deep.equals([rule]);

            // a copy of the node has a copy of its errors
            const clone = arena.cloneNode(rule);

            expect(arena.getErrors(clone)).deep.equals(arena.getErrors(rule));
            arena.setErrors(rule, null);
            expect(arena.getErrors(rule)).equals(null);
            expect(arena.getErrors(clone).length).equals(2);
            expect(arena.errors.size).equals(1);
        });

        it("the errors of many nodes are kept #26", function () {
            const arena = new AstArena();
            const ids = [];

            for (let i = 0; i < 500; i++) {
                const id = arena.createRule(EnumToken.RuleNodeType, ".a", null, null, null);

                ids.push(id);
                arena.setErrors(id, [{ action: "drop", message: `error ${i}`, node: id }]);
            }

            // half of them are removed
            for (let i = 0; i < ids.length; i += 2) {
                arena.setErrors(ids[i], []);
            }

            expect(arena.errors.size).equals(250);

            for (let i = 0; i < ids.length; i++) {
                expect(arena.getErrors(ids[i])).deep.equals(i % 2 === 0 ? null : [{ action: "drop", message: `error ${i}`, node: ids[i] }]);
            }
        });

        it("the location of an error is an offset of its source #27", async function () {
            const result = await parse(`.a {
    color: red;
}
@media screen and (min-width: 10foo) {
    .b { width: 1px }
}`, { minify: false, lenient: true, src: "in.css" });
            const arena = result.arena;
            const errors = [...arena.errors.values()].flat();

            expect(errors.length).to.be.above(0);

            for (const error of errors) {
                expect(error.location?.[0]).equals("in.css");
            }

            // the same locations as the reported errors
            for (const reported of result.errors.filter((error) => error.location != null)) {
                const stored = arena.getErrors(reported.node);

                if (stored != null) {
                    expect(stored.some((error) => error.location.join() === reported.location.join())).equals(true);
                }
            }

            // a location that is not in a source of the arena is kept as it is
            const node = arena.firstChild[result.ast];

            arena.setErrors(node, [{ action: "drop", message: "x", location: ["other.css", 3, 4] }]);
            expect(arena.getErrors(node)).deep.equals([{ action: "drop", message: "x", location: ["other.css", 3, 4] }]);
            arena.setErrors(node, [{ action: "drop", message: "x", location: ["in.css", 2, 5] }]);
            expect(arena.getErrors(node)).deep.equals([{ action: "drop", message: "x", location: ["in.css", 2, 5] }]);
        });

        it("compact() removes the errors of the dropped nodes #28", async function () {
            const result = await parse(".a { color: red } .b { color: blue }", { minify: false });
            const arena = result.arena;
            const [a, b] = [arena.firstChild[result.ast], arena.lastChild[result.ast]];
            const declaration = arena.firstChild[b];

            arena.setErrors(a, [{ action: "drop", message: "a", node: a }]);
            arena.setErrors(declaration, [{ action: "drop", message: "declaration", node: a }, { action: "drop", message: "self", node: declaration }]);
            arena.detach(a);

            const mapping = arena.compact();

            // the errors of the dropped rule are removed, the nodes of the errors are renumbered
            expect(arena.errors.size).equals(1);
            expect(arena.getErrors(mapping[declaration])).deep.equals([
                { action: "drop", message: "declaration", node: null },
                { action: "drop", message: "self", node: mapping[declaration] },
            ]);
        });

        it("a declaration changed by a visitor loses its errors #29", async function () {
            const declaration = (result) => [...result.arena.walk(result.ast)].find((id) => result.arena.dataTypes[id] === EnumToken.DeclarationNodeType);
            const options = { validation: true, minify: false, lenient: true };
            const unchanged = await parse(".a { width: red }", options);
            const changed = await parse(".a { width: red }", {
                ...options,
                visitor: {
                    Declaration: {
                        width: (arena, node) => arena.setTokens(node, arena.createToken(EnumToken.IdenTokenType, "auto")),
                    },
                },
            });

            expect(unchanged.arena.getErrors(declaration(unchanged)).map((error) => error.message)).deep.equals(["could not match syntax"]);
            expect(changed.arena.getErrors(declaration(changed))).equals(null);
        });
    });
}
