import { EnumToken } from "../../../dist/ast/types.js";
import { AstArena } from "../../../dist/ast/arena.js";
import { renderValue as renderToken } from "../../../dist/printer/render.js";

const css = ".a{color:red}.b{color:blue}.c{color:green}";

export function run(describe, expect, it, transform, parse, render) {
    async function tree(source = css) {
        const { arena, ast } = await parse(source, { minify: false });

        return { arena, ast, nodes: arena.children(ast), code: () => render(arena, ast).code };
    }

    describe("arena tree", function () {
        it("a node inserted relative to itself is ignored #1", async function () {
            const { arena, ast, nodes, code } = await tree();
            const [a, b, c] = nodes;
            const declaration = arena.children(a)[0];
            const [red] = arena.tokens(declaration);

            arena.setNextSibling(a, a);
            arena.setPreviousSibling(b, b);
            arena.insertBefore(b, b, 0);
            arena.insertAfter(b, b, 0);
            arena.setFirstChild(ast, a);
            arena.setLastChild(ast, c);
            arena.setChildAt(ast, 1, b);
            arena.appendChild(a, a);
            arena.appendChild(a, 0);
            arena.appendChildren(a, a, 0);
            arena.appendToken(red, red);
            arena.appendToken(red, 0);
            arena.appendTokens(red, red, 0);
            arena.prependTokens(declaration, declaration, 0);
            arena.setFirstToken(declaration, red);
            arena.moveChildren(a, a);

            expect(arena.children(ast)).deep.equals(nodes);
            expect(code()).equals(css);
        });

        it("set the children of an empty node #2", async function () {
            const { arena, nodes } = await tree();
            const [a, b, c] = nodes.map((node) => arena.children(node)[0]);
            const rule = arena.createRule(EnumToken.RuleNodeType, ".d");

            arena.setFirstChild(rule, a);
            expect(render(arena, rule).code).equals(".d{color:red}");
            arena.setChildAt(rule, 4, b);
            expect(arena.children(rule)).deep.equals([a, b]);
            arena.setChildAt(rule, 0, c);
            expect(arena.children(rule)).deep.equals([c, b]);
            arena.setLastChild(rule, a);
            expect(arena.children(rule)).deep.equals([c, a]);

            const other = arena.createRule(EnumToken.RuleNodeType, ".e");

            arena.prependChildren(other, a, c);
            expect(arena.children(other)).deep.equals([a, c]);
            expect(arena.children(rule)).deep.equals([]);
            arena.prependChildren(other, b);
            expect(arena.children(other)).deep.equals([b, a, c]);

            const declaration = arena.createDeclaration(EnumToken.DeclarationNodeType, "color", [], null, null);
            const [red] = arena.tokens(a);

            arena.setFirstToken(declaration, red);
            expect(render(arena, declaration).code).equals("color:red");
            arena.setTokens(declaration);
            arena.prependTokens(declaration, red);
            expect(render(arena, declaration).code).equals("color:red");

            const moved = arena.createDeclaration(EnumToken.DeclarationNodeType, "fill", [], null, null);

            arena.appendToken(moved, red);
            expect(arena.tokens(declaration)).deep.equals([]);
            expect(render(arena, moved).code).equals("fill:red");
        });

        it("siblings, index and filters #3", async function () {
            const { arena, ast, nodes, code } = await tree();
            const [a, b, c] = nodes;
            const declaration = arena.children(a)[0];
            const [red] = arena.tokens(declaration);

            expect(arena.indexOf(c)).equals(2);
            expect(arena.indexOf(ast)).equals(-1);
            expect(arena.children(ast, (arena, id) => id !== b)).deep.equals([a, c]);

            const blue = arena.createToken(EnumToken.IdenTokenType, "blue");

            arena.setNextSibling(red, blue);
            expect(arena.lastToken[declaration]).equals(blue);
            expect(arena.tokens(declaration, (arena, id) => id !== red)).deep.equals([blue]);

            arena.moveChildren(b, a);
            expect(code()).equals(".a{color:red blue;color:blue}.c{color:green}");
            arena.moveChildren(c, a, declaration);
            expect(render(arena, a).code).equals(".a{color:green;color:red blue;color:blue}");
        });

        it("replace nodes and tokens #4", async function () {
            const { arena, ast, nodes, code } = await tree();
            const [a, b, c] = nodes;
            const d = arena.createRule(EnumToken.RuleNodeType, ".d");

            arena.appendChild(d, arena.clone(arena.children(a)[0], true));
            const e = arena.createRule(EnumToken.RuleNodeType, ".e");

            arena.appendChild(e, arena.clone(arena.children(a)[0], true));

            arena.replaceChild(b, d, b, e);
            expect(arena.children(ast)).deep.equals([a, d, b, e, c]);
            arena.replaceChild(b, c);
            expect(arena.children(ast)).deep.equals([a, d, c, e]);
            expect(code()).equals(".a{color:red}.d{color:red}.c{color:green}.e{color:red}");

            // detached nodes have no siblings
            arena.replaceChild(b, a);
            arena.replaceToken(b, a);
            expect(arena.children(ast)).deep.equals([a, d, c, e]);

            const declaration = arena.children(a)[0];
            const [red] = arena.tokens(declaration);
            const ident = (value) => arena.createToken(EnumToken.IdenTokenType, value);

            arena.replaceToken(red, ident("x"), red, ident("y"));
            expect(arena.tokens(declaration).map((id) => arena.str(id))).deep.equals(["x", "red", "y"]);
            arena.replaceToken(red, ident("z"));
            expect(arena.tokens(declaration).map((id) => arena.str(id))).deep.equals(["x", "z", "y"]);
        });

        it("find nodes and values #5", async function () {
            const { arena, ast, nodes } = await tree();
            const none = () => false;
            const isRule = (arena, id) => arena.typeOf(id) === EnumToken.RuleNodeType;

            expect(arena.find(ast, isRule)).equals(nodes[0]);
            expect(arena.findLast(ast, isRule)).equals(nodes[2]);
            expect(arena.findAll(ast, isRule)).deep.equals(nodes);
            expect(arena.find(ast, none)).equals(null);
            expect(arena.findLast(ast, none)).equals(null);
            expect(arena.findAll(ast, none)).deep.equals([]);

            const declaration = arena.children(nodes[0])[0];
            const [red] = arena.tokens(declaration);
            const isRed = (arena, id) => arena.str(id) === "red";

            expect(arena.findValue(declaration, isRed)).equals(red);
            expect(arena.findValue(red, isRed)).equals(red);
            expect(arena.findValue(declaration, none)).equals(null);
            expect(arena.findValue(null, isRed)).equals(null);
            expect(arena.findValue(0, isRed)).equals(null);
        });

        it("walk() in both directions #6", async function () {
            const { arena, ast } = await tree("@media print{.a{color:red;width:1px}}.b{top:0}");
            const names = (reverse) =>
                [...arena.walk(ast, null, reverse)].map((node) => arena.getName(node)).filter(Boolean);

            expect(names(false)).deep.equals(["media", ".a", "color", "width", ".b", "top"]);
            expect(names(true).sort()).deep.equals(["media", ".a", "color", "width", ".b", "top"].sort());
        });

        it("release() and trim() #7", async function () {
            const { arena, ast, nodes, code } = await tree();
            const [a, b, c] = nodes;
            const error = { action: "ignore", message: "on b", node: b };
            const kept = { action: "ignore", message: "on c", node: c };

            arena.setErrors(c, [kept]);
            arena.release(0);
            arena.release(ast);
            expect(code()).equals(css);

            arena.release(b, true);
            expect(code()).equals(".a{color:red}.c{color:green}");

            const mapping = arena.trim([error, kept]);

            expect(mapping[b]).equals(0);
            expect(error.node).equals(null);
            expect(kept.node).equals(mapping[c]);
            expect(arena.getErrors(mapping[c])).deep.equals([kept]);
            expect(mapping[a] === 0).equals(false);
            expect(render(arena, mapping[ast]).code).equals(".a{color:red}.c{color:green}");
        });

        it("import() from another arena #8", async function () {
            const { arena, ast, nodes } = await tree("@media print{.a{color:red;width:calc(1px + 2%)}}");
            const error = { action: "ignore", message: "imported" };

            arena.setErrors(nodes[0], [error]);

            const target = new AstArena();
            const copy = target.import(arena, ast);

            expect(target.import(target, copy)).equals(copy);
            expect(render(target, copy).code).equals("@media print{.a{color:red;width:calc(1px + 2%)}}");
            expect(target.getErrors(target.children(copy)[0])).deep.equals([error]);

            // the children are not copied
            const shallow = target.import(arena, nodes[0], false);

            expect(target.children(shallow)).deep.equals([]);
            expect(target.getName(shallow)).equals("media");

            // the errors are copied with the node
            const clone = arena.clone(nodes[0], true);

            expect(arena.getErrors(clone)).deep.equals([error]);
        });

        it("plain objects round trip #9", async function () {
            for (const source of [
                css,
                "@media screen and (min-width:10px){.a{color:rgb(1 2 3/50%)}}",
                "@keyframes x{0%{width:1px}to{width:calc(1px + 2%)}}",
                '@import "foo.css";/*! c */.a[b=c i]{color:red}',
                "@media (1px<=width<=20px){.a>.b{margin:-1px 1.5em}}",
                "@supports (display:grid) and (not (color:lab(0 0 0))){.a{inset:0}}",
                ".a{--x:{a:b};background:url(a.png) no-repeat}",
            ]) {
                const { arena, ast } = await parse(source, { minify: false, removeComments: false });
                const plain = arena.toPlainObject(ast);
                const json = JSON.parse(JSON.stringify(arena.toObject(ast)));

                expect(json).deep.equals(JSON.parse(JSON.stringify(plain)));

                const target = new AstArena();
                const options = { minify: false, removeComments: false };

                expect(render(target, target.fromObject(json), options).code).equals(
                    render(arena, ast, options).code,
                );
            }
        });

        it("errors and state in plain objects #10", async function () {
            const { arena, nodes } = await tree();
            const error = { action: "ignore", message: "x" };

            arena.setErrors(nodes[0], [error]);

            const plain = arena.toPlainObject(nodes[0]);

            expect(plain.errors).deep.equals([error]);

            const target = new AstArena();
            const copy = target.fromObject(plain);

            expect(target.getErrors(copy)).deep.equals([error]);
            expect(target.getSelector(copy)).equals(".a");
        });

        it("unary expressions and attributes in plain objects #11", function () {
            const arena = new AstArena();
            const unary = arena.fromObject({
                typ: EnumToken.UnaryExpressionTokenType,
                sign: EnumToken.Sub,
                val: { typ: EnumToken.NumberTokenType, val: 3 },
            });
            const view = arena.toObject(unary);

            expect(view.sign).equals(EnumToken.Sub);
            expect(view.val.val).equals(3);
            expect(arena.toPlainObject(unary)).deep.equals({
                typ: EnumToken.UnaryExpressionTokenType,
                sign: EnumToken.Sub,
                val: { typ: EnumToken.NumberTokenType, val: 3 },
            });

            view.val = arena.toObject(arena.createToken(EnumToken.NumberTokenType, 5));
            expect(view.val.val).equals(5);
            view.val = null;
            expect(view.val).equals(null);

            const named = arena.fromObject({ typ: EnumToken.IdenTokenType, nam: "n", val: "v" });

            expect(arena.getName(named)).equals("n");
            expect(arena.toPlainObject(named)).deep.equals({ typ: EnumToken.IdenTokenType, nam: "n", val: "v" });
        });

        it("set the value and the children of a view #12", async function () {
            const { arena, nodes } = await tree("@media print{.a{width:1px}}");
            const media = arena.toObject(nodes[0]);
            const rule = media.chi[0];
            const declaration = rule.chi[0];
            const length = declaration.val[0];

            length.val = "12";
            expect(render(arena, nodes[0]).code).equals("@media print{.a{width:12px}}");
            length.val = arena.toObject(
                arena.createFraction(
                    arena.createToken(EnumToken.NumberTokenType, 1),
                    arena.createToken(EnumToken.NumberTokenType, 2),
                ),
            );
            expect(length.val.typ).equals(EnumToken.FractionTokenType);
            expect(length.val.l.val).equals(1);
            length.val = null;
            expect(length.val).equals(0.5);

            const ident = arena.toObject(arena.createToken(EnumToken.FunctionTokenType, "foo"));

            expect(ident.val).equals("foo");
            ident.val = null;
            expect(ident.val).equals(undefined);
            ident.chi = [arena.createToken(EnumToken.IdenTokenType, "x")];
            expect(ident.chi.map((token) => token.val)).deep.equals(["x"]);

            rule.chi = null;
            expect(rule.chi).deep.equals([]);
            media.chi = null;
            expect(media.chi).equals(undefined);
            media.chi = [rule];
            expect(media.chi.length).equals(1);
        });

        it("operators and fields of a view #13", function () {
            const arena = new AstArena();
            const number = (value) => arena.createToken(EnumToken.NumberTokenType, value);
            const expression = arena.toObject(arena.createBinaryExpression(EnumToken.Add, number(1), number(2)));

            expression.op = EnumToken.Mul;
            expect(expression.op).equals(EnumToken.Mul);
            expect(expression.val).equals(undefined);

            const match = arena.toObject(arena.createToken(EnumToken.MatchExpressionTokenType));

            expect(match.l).equals(undefined);
            match.l = arena.createToken(EnumToken.IdenTokenType, "a");
            match.op = arena.createToken(EnumToken.DelimTokenType, "=");
            match.r = arena.createToken(EnumToken.IdenTokenType, "b");
            expect(match.l.val).equals("a");
            expect(match.r.val).equals("b");
            expect(match.op.typ).equals(EnumToken.DelimTokenType);
        });

        it("reset and copy tokens #14", function () {
            const arena = new AstArena();
            const token = arena.createToken(EnumToken.IdenTokenType, "a");

            arena.resetToken(token, EnumToken.LengthTokenType, 4, "px");
            expect(renderToken(arena, token)).equals("4px");

            const target = arena.createToken(EnumToken.IdenTokenType, "b");

            arena.copyToken(target, token);
            expect(renderToken(arena, target)).equals("4px");
            expect(arena.take(target)).equals(target);
            arena.createDeclaration(EnumToken.DeclarationNodeType, "top", [target], null, null);
            expect(arena.take(target) === target).equals(false);
        });
    });
}
