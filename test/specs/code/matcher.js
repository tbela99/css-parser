import { EnumAstNodeStatus, EnumToken, Features, ParseMode } from "../../../dist/ast/types.js";
import { ValidationSyntaxGroupEnum } from "../../../dist/validation/parser/typedef.js";
import { hasSyntax } from "../../../dist/validation/config.js";
import { builtinTypes } from "../../../dist/validation/compiled/builtins.js";
import { isType, matchSyntax } from "../../../dist/matcher/match.js";
import { matchDeclaration } from "../../../dist/matcher/declaration.js";
import { matchAtRule, matchSelector } from "../../../dist/matcher/rule.js";
import { validateSyntax } from "../../../dist/matcher/validate.js";
import { parseDeclarations } from "../../../dist/parser/parse.js";
import { addUserSyntax, clearUserSyntax, removeUserSyntax, setUserSyntax } from "../../../dist/matcher/user.js";
import { defineMediaFeature, removeMediaFeature } from "../../../dist/matcher/media.js";
import { MediaFeatureType } from "../../../dist/validation/parser/typedef.js";
import { buildTrace, resetChangedDeclarations, resolveTrace, snapshotDeclarations, traceNameId } from "../../../dist/validation/trace.js";
import { AstArena } from "../../../dist/ast/arena.js";

export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ColorType, EnumTokenType, ModuleCaseTransformEnum, ModuleScopeEnumOptions, transformSync, parseSync) {
    const syntaxes = (trace) => trace?.map((entry) => "  ".repeat(entry.depth) + entry.syntax) ?? null;
    const declarations = (arena, ast) => {
        const result = [];

        for (const node of arena.walk(ast)) {
            if (arena.typeOf(node) === EnumToken.DeclarationNodeType) {
                result.push(node);
            }
        }

        return result;
    };

    describe("syntax matcher", function () {
        it("matchSyntax() string #1", function () {
            expect(matchSyntax("<color>", "color-mix(in srgb, red, blue)").valid).equals(true);
            expect(matchSyntax("<length>{2}", "1px 2px").valid).equals(true);
            expect(matchSyntax("<length>{2}", "1px").valid).equals(false);
            expect(matchSyntax("<length> <color>?", "1px red").valid).equals(true);
            expect(matchSyntax("<length> <color>?", "1px").valid).equals(true);
            expect(matchSyntax("<'border'>", "1px solid red").valid).equals(true);
            expect(matchSyntax("<'border'>", "1px solid 2px").valid).equals(false);
        });

        it("matchSyntax() result #2", function () {
            const result = matchSyntax("<length>{2}", "1px");

            expect(result.valid).equals(false);
            expect(result.errors.length).greaterThan(0);
            expect(result.trace).equals(null);

            const valid = matchSyntax("<length> <color>", "1px red");

            expect(valid.errors).deep.equals([]);
            expect(valid.tokens.map((token) => valid.arena.typeOf(token)).filter((type) => type !== EnumToken.WhitespaceTokenType)).deep.equals([EnumToken.LengthTokenType, EnumToken.ColorTokenType]);
        });

        it("isType() #3", function () {
            expect(isType("<color>", "red")).equals(true);
            expect(isType("<color>", "1px")).equals(false);
            expect(isType("<length-percentage>", "calc(1px + 2%)")).equals(true);
            expect(isType("<rgb()>", "rgb(1 2 3)")).equals(true);
        });

        it("matchDeclaration() string #4", function () {
            expect(matchDeclaration("width", "1px").valid).equals(true);
            expect(matchDeclaration("width", "red").valid).equals(false);
            expect(matchDeclaration("--x", "anything { }").valid).equals(true);
            expect(matchDeclaration("src", "url(a.woff2)", "@font-face").valid).equals(true);

            const unknown = matchDeclaration("src", "url(a.woff2)");

            expect(unknown.valid).equals(false);
            expect(unknown.errors[0].message).equals("unknown declaration");
            expect(unknown.arena.getName(unknown.declaration)).equals("src");
        });

        it("matchDeclaration() invalid input #5", function () {
            expect(() => matchDeclaration("co:lor", "red")).throws(TypeError);
            expect(() => matchDeclaration("color", "red; width: 1px")).throws(TypeError);
            expect(() => matchDeclaration("color", "red} .y{color:blue")).throws(TypeError);
        });

        it("match ids #6", function () {
            const { arena, ast } = parseSync("@font-face { font-display: swap } .a { width: 1px; color: red }", {
                validation: true,
            });
            const [display, width, color] = declarations(arena, ast);

            expect(matchSyntax("<length>", arena, width).valid).equals(true);
            expect(matchSyntax("<length>", arena, color).valid).equals(false);
            expect(isType("<color>", arena, arena.tokens(color)[0])).equals(true);
            expect(matchDeclaration(arena, width).valid).equals(true);
            expect(matchDeclaration(arena, display).valid).equals(true);

            // the arena is the arena that was given
            expect(matchDeclaration(arena, width).arena).equals(arena);
            expect(matchDeclaration(arena, width).declaration).equals(width);
            expect(() => matchDeclaration(arena, ast)).throws(TypeError);
        });

        it("matchDeclaration() of a changed declaration #7", function () {
            const { arena, ast } = parseSync(".a { width: 1px }", { validation: true });
            const [width] = declarations(arena, ast);

            arena.setStr(arena.tokens(width)[0], "red");
            arena.setType(arena.tokens(width)[0], EnumToken.IdenTokenType);
            expect(matchDeclaration(arena, width).valid).equals(false);
        });

        it("a declaration and a type #9", function () {
            // <'width'> is the value of the declaration width
            expect(matchSyntax("<'width'>", "1px").valid).equals(true);
            expect(matchSyntax("<'width'>", "auto").valid).equals(true);
            // there is no type <width>, whatever the value
            expect(() => matchSyntax("<width>", "1px")).throws(TypeError, "unknown type: <width>");
            expect(() => matchSyntax("<length> | <width>", "1px")).throws(TypeError, "unknown type: <width>");
            expect(() => matchSyntax("<'widht'>", "1px")).throws(TypeError, "unknown declaration: <'widht'>");
            expect(() => isType("<width>", "1px")).throws(TypeError);
        });

        it("the built-in types are the types of the validation #10", async function () {
            const url = new URL("../../../src/validation/match.ts", import.meta.url);

            if (url.protocol !== "file:") {
                this.skip();
            }

            const source = await readFile(url.pathname);
            const body = source.slice(source.indexOf("function matchType("), source.indexOf("default:", source.indexOf("function matchType(")));
            const cases = [...body.matchAll(/^ {8}case "([^"]+)":/gm)].map((match) => match[1]);

            // the types of the cases of matchType() are built-in types
            expect(cases.filter((name) => !builtinTypes.has(name))).deep.equals([]);
            // hasSyntax() knows the types that are defined in the code
            expect([...builtinTypes].filter((name) => !hasSyntax(name))).deep.equals([]);
        });

        it("a comma separated list does not end with a comma #11", function () {
            expect(isType("<ident>#", "a, b")).equals(true);
            expect(isType("<ident>#", "a,")).equals(false);
            expect(isType("<ident>#", "a,,b")).equals(false);
            expect(isType("<length>#{2}", "1px, 2px,")).equals(false);
            expect(isType("<ident># , <number>", "a, b, 1")).equals(true);
            expect(matchDeclaration("transition-property", "a,").valid).equals(false);
            expect(matchDeclaration("font-family", "a, b").valid).equals(true);
        });

        it("<language-code> is a list of <lang-ident> #12", function () {
            expect(isType("<language-code>", "en, fr-CA")).equals(true);
            expect(isType("<lang-ident>", "en")).equals(true);
            expect(isType("<lang-ident>", "en, fr")).equals(false);
            expect(isType("<language-code>", "xx")).equals(false);
        });

        it("trace matcher #8", function () {
            expect(syntaxes(matchDeclaration("border", "1px solid red").trace)).deep.equals([
                "<'border'>",
                "  <line-width>",
                "    <length>",
                "  <line-style>",
                "  <color>",
            ]);
            expect(syntaxes(matchSyntax("<'width'>", "1px").trace)).deep.equals([
                "<'width'>",
                "  <box-size>",
                "    <length-percentage>",
            ]);
            expect(matchDeclaration("width", "red").trace).equals(null);
        });
    });

    describe("validation trace", function () {
        it("arena.getTrace() #1", function () {
            const { arena, ast } = parseSync(".a { border: 1px solid red; color: rgb(1 2 3); width: var(--w) }", {
                validation: true,
                features: Features.TRACE_VALIDATION,
            });
            const [border, color, width] = declarations(arena, ast);

            expect(syntaxes(arena.getTrace(border))).deep.equals([
                "<'border'>",
                "  <line-width>",
                "    <length>",
                "  <line-style>",
                "  <color>",
            ]);
            expect(arena.getTrace(color).map((entry) => entry.syntax)).deep.equals(["<'color'>", "<color>"]);
            expect(arena.getTrace(width).map((entry) => entry.syntax)).deep.equals(["<'width'>", "<var()>"]);

            const red = arena.tokens(border).at(-1);

            expect(arena.getTrace(red).map((entry) => entry.syntax)).deep.equals(["<'border'>", "<color>"]);
        });

        it("arena.getTrace() substitution functions #3", function () {
            const { arena, ast } = parseSync(
                ".a { border: 1px solid var(--c); color: rgb(var(--r) 0 0); padding: env(safe-area-inset-top) }",
                { validation: true, features: Features.TRACE_VALIDATION, minify: false },
            );
            const [border, color, padding] = declarations(arena, ast);

            expect(syntaxes(arena.getTrace(border))).deep.equals([
                "<'border'>",
                "  <line-width>",
                "    <length>",
                "  <line-style>",
                "  <color>",
                "    <var()>",
            ]);
            expect(syntaxes(arena.getTrace(color))).deep.equals(["<'color'>", "  <color>", "    <var()>"]);
            expect(syntaxes(arena.getTrace(padding))).deep.equals(["<'padding'>", "  <env()>"]);
        });

        it("arena.getTrace() shared trace #4", function () {
            const { arena, ast } = parseSync(".a { border: 1px solid red } .b { border: 1px solid red }", {
                validation: true,
                features: Features.TRACE_VALIDATION,
                minify: false,
            });
            const [a, b] = declarations(arena, ast);

            expect(arena.getTrace(a).map((entry) => entry.syntax)).deep.equals(
                arena.getTrace(b).map((entry) => entry.syntax),
            );
            // the entries reference the tokens of each declaration
            expect(arena.getTrace(b)[0].start).equals(arena.tokens(b)[0]);
            expect(arena.getTrace(a)[0].start).equals(arena.tokens(a)[0]);
        });

        it("arena.getTrace() cached without the trace #5", function () {
            const css = ".a { border: 1px solid red; color: var(--c) }";
            const { arena } = parseSync(css, { validation: true, minify: false });
            const traced = () =>
                parseSync(css, { validation: true, minify: false, arena, features: Features.TRACE_VALIDATION });

            // the cached validations are traced when they are read with the flag
            const first = traced();
            const [border, color] = declarations(arena, first.ast);

            expect(arena.getTrace(border).length).equals(5);
            expect(syntaxes(arena.getTrace(color))).deep.equals(["<'color'>", "  <var()>"]);

            // the trace is cached: it is shared with the next parse
            const second = traced();
            const [next] = declarations(arena, second.ast);

            expect(syntaxes(arena.getTrace(next))).deep.equals(syntaxes(arena.getTrace(border)));
        });

        it("arena.getTrace() without the flag #2", function () {
            const { arena, ast } = parseSync(".a { border: 1px solid red }", { validation: true });
            const [border] = declarations(arena, ast);

            expect(arena.getTrace(border)).equals(null);
        });
    });

    describe("user syntax", function () {
        it("addUserSyntax() #1", function () {
            expect(matchDeclaration("border", "1px solid x-brand(3)").valid).equals(false);
            expect(matchDeclaration("x-tint", "red").valid).equals(false);

            addUserSyntax({
                [ValidationSyntaxGroupEnum.Syntaxes]: {
                    "x-brand()": { syntax: "x-brand( <integer [1,9]> )" },
                    color: { syntax: "<x-brand()>" },
                },
                [ValidationSyntaxGroupEnum.Declarations]: {
                    "x-tint": { syntax: "none | <color>" },
                    width: { syntax: "x-grow( <number> )" },
                },
            });

            // the user syntaxes
            expect(matchDeclaration("border", "1px solid x-brand(3)").valid).equals(true);
            expect(matchDeclaration("border", "1px solid x-brand(12)").valid).equals(false);
            expect(matchDeclaration("x-tint", "x-brand(2)").valid).equals(true);
            expect(matchDeclaration("x-tint", "none").valid).equals(true);
            expect(matchDeclaration("x-tint", "1px").valid).equals(false);
            expect(matchDeclaration("width", "x-grow(2)").valid).equals(true);
            expect(isType("<color>", "x-brand(1)")).equals(true);

            // the syntaxes of the library are not replaced
            expect(matchDeclaration("width", "auto").valid).equals(true);
            expect(matchDeclaration("width", "red").valid).equals(false);
            expect(matchDeclaration("border", "1px solid red").valid).equals(true);
            expect(isType("<color>", "1px")).equals(false);
        });

        it("addUserSyntax() alternatives #2", function () {
            addUserSyntax({ [ValidationSyntaxGroupEnum.Declarations]: { "x-tint": { syntax: "auto" } } });

            expect(matchDeclaration("x-tint", "auto").valid).equals(true);
            expect(matchDeclaration("x-tint", "none").valid).equals(true);
        });

        it("addUserSyntax() selectors and at-rules #3", function () {
            addUserSyntax({
                [ValidationSyntaxGroupEnum.Selectors]: {
                    ":x-hover": { syntax: ":x-hover" },
                    ":x-has()": { syntax: ":x-has( <relative-selector-list> )" },
                },
                [ValidationSyntaxGroupEnum.AtRules]: {
                    "@x-theme": { syntax: "@x-theme <custom-ident> { <declaration-list> }" },
                    "@font-face": { descriptors: { "x-weight": "<integer>" } },
                },
            });

            expect(matchDeclaration("x-weight", "3", "@font-face").valid).equals(true);
            expect(matchDeclaration("x-weight", "x", "@font-face").valid).equals(false);
            expect(matchDeclaration("font-display", "swap", "@font-face").valid).equals(true);
        });

        it("addUserSyntax() parse #4", function () {
            return transform(
                "@x-theme dark { x-tint: red } @font-face { font-family: a; x-weight: 3 } .a:x-hover, .b:x-has(.c) { x-tint: x-brand(3); border: 1px solid x-brand(3); width: x-grow(2) }",
                {
                    validation: true,
                    lenient: false,
                    beautify: false,
                },
            ).then((result) => {
                expect(result.code).equals(
                    "@x-theme dark{x-tint:red}@font-face{font-family:a;x-weight:3}.a:x-hover,.b:x-has(.c){x-tint:x-brand(3);border:1px solid x-brand(3);width:x-grow(2)}",
                );
                expect(result.errors).deep.equals([]);
            });
        });

        it("addUserSyntax() augment #5", function () {
            const css =
                "@font-face { font-display: x-lazy; font-family: a } @property --a { syntax: '*'; inherits: x-maybe } .a:nth-child(x-odd) { background: url(a.png) x-middle no-repeat; background-position: x-middle top }";

            return transform(css, { validation: true, lenient: false, beautify: false })
                .then((result) => {
                    expect(result.errors.length).equals(5);

                    addUserSyntax({
                        [ValidationSyntaxGroupEnum.Syntaxes]: {
                            "bg-position": { syntax: "x-middle [ top | bottom ]?" },
                        },
                        [ValidationSyntaxGroupEnum.Selectors]: { ":nth-child()": { syntax: ":nth-child( x-odd )" } },
                        [ValidationSyntaxGroupEnum.AtRules]: {
                            "@font-face": { descriptors: { "font-display": { syntax: "x-lazy" } } },
                            "@property": { descriptors: { inherits: "x-maybe" } },
                        },
                    });

                    // the syntaxes of the library are matched first
                    expect(matchDeclaration("font-display", "swap", "@font-face").valid).equals(true);
                    expect(matchDeclaration("font-display", "x-lazy", "@font-face").valid).equals(true);
                    expect(matchDeclaration("font-display", "x-eager", "@font-face").valid).equals(false);
                    expect(matchDeclaration("background-position", "left top").valid).equals(true);

                    return transform(css, { validation: true, lenient: false, beautify: false });
                })
                .then((result) => {
                    expect(result.code).equals(
                        "@font-face{font-display:x-lazy;font-family:a}@property --a{syntax:'*';inherits:x-maybe}.a:nth-child(x-odd){background:url(a.png)x-middle no-repeat;background-position:x-middle top}",
                    );
                    expect(result.errors).deep.equals([]);
                });
        });

        it("addUserSyntax() invalid #6", function () {
            const { Declarations, Types, Selectors, AtRules } = ValidationSyntaxGroupEnum;

            for (const syntaxes of [
                { units: ["x"] },
                { [Declarations]: { "co:lor": { syntax: "a" } } },
                { [Declarations]: { "--x": { syntax: "a" } } },
                { [Declarations]: { "x-a": { syntax: "" } } },
                { [Declarations]: { "x-a": { syntax: "[[" } } },
                { [Declarations]: { "x-a": { syntax: "a | | b" } } },
                { [Declarations]: { "x-a": { syntax: "]" } } },
                { [Selectors]: { ":hover": { syntax: ":hover" } } },
                { [AtRules]: { "@media": { syntax: "@media x-thing" } } },
                { [AtRules]: { "@media": { syntax: "@media x" } } },
                { [AtRules]: { "@x-new": {} } },
                { [AtRules]: { "@x-new": { syntax: "@x-other { }" } } },
                // nothing is added when a syntax is not valid
                { [Declarations]: { "x-added": { syntax: "a" } }, [Types]: { "x y": { syntax: "a" } } },
            ]) {
                expect(() => addUserSyntax(syntaxes)).throws(TypeError);
            }

            expect(matchDeclaration("x-added", "a").valid).equals(false);
        });

        it("setUserSyntax() and removeUserSyntax() #7", function () {
            const { Declarations, Syntaxes, AtRules } = ValidationSyntaxGroupEnum;

            addUserSyntax({
                [Declarations]: { "x-shade": { syntax: "none | <color>" } },
                [Syntaxes]: { "x-mix()": { syntax: "x-mix( <integer> )" }, color: { syntax: "<x-mix()>" } },
                [AtRules]: {
                    "@x-scheme": { syntax: "@x-scheme <custom-ident> { <declaration-list> }" },
                    "@font-face": { descriptors: { "font-display": "x-soon", "x-width": "<integer>" } },
                },
            });

            expect(matchDeclaration("x-shade", "none").valid).equals(true);
            expect(isType("<color>", "x-mix(1)")).equals(true);

            setUserSyntax({
                [Declarations]: { "x-shade": { syntax: "auto | <color>" } },
                [AtRules]: { "@font-face": { descriptors: { "x-width": "<number>" } } },
            });

            expect(matchDeclaration("x-shade", "none").valid).equals(false);
            expect(matchDeclaration("x-shade", "auto").valid).equals(true);
            expect(matchDeclaration("x-width", "1.5", "@font-face").valid).equals(true);
            // the other user descriptors are kept
            expect(matchDeclaration("font-display", "x-soon", "@font-face").valid).equals(true);
            expect(() => setUserSyntax({ [Declarations]: { "x-shade": { syntax: "[[" } } })).throws(TypeError);
            expect(matchDeclaration("x-shade", "auto").valid).equals(true);

            // the user syntaxes of the previous tests are removed too
            expect(
                removeUserSyntax({ [Syntaxes]: ["color"], [AtRules]: { "@font-face": ["font-display"] } }),
            ).greaterThanOrEqual(2);
            expect(isType("<color>", "x-mix(1)")).equals(false);
            expect(matchDeclaration("x-shade", "red").valid).equals(true);
            expect(matchDeclaration("font-display", "x-soon", "@font-face").valid).equals(false);
            expect(matchDeclaration("font-display", "swap", "@font-face").valid).equals(true);

            expect(removeUserSyntax({ [AtRules]: ["@x-scheme"], [Declarations]: ["x-shade", "x-unknown"] })).equals(2);
            expect(removeUserSyntax({ [Declarations]: ["x-unknown"] })).equals(0);
            expect(matchDeclaration("x-shade", "auto").valid).equals(false);
            expect(() => removeUserSyntax({ units: ["x"] })).throws(TypeError);

            return transform("@x-scheme dark { color: red }", { validation: true, lenient: false }).then((result) => {
                expect(result.errors.map((error) => error.message)).deep.equals(["unknown at-rule"]);
            });
        });
    });

    describe("selector and at-rule matcher", function () {
        it("matchSelector #1", function () {
            const result = matchSelector(`
.nav > li:hover,
.nav > li:focus-within`);

            expect(result.valid).equals(true);
            expect(result.arena.typeOf(result.rule)).equals(EnumToken.RuleNodeType);
            expect(matchSelector(`a[title=";"]`).valid).equals(true);
        });

        it("matchSelector invalid #2", function () {
            const invalid = matchSelector(`a:not()`);
            const unknown = matchSelector(`a:foo`);

            expect(invalid.valid).equals(false);
            expect(invalid.rule).equals(null);
            expect(invalid.errors.length).greaterThan(0);
            expect(unknown.valid).equals(false);
            expect(unknown.errors.map((error) => error.message)).deep.equals(["unknown pseudo-class"]);
            expect(matchSelector(`a {} b`).valid).equals(false);
            expect(matchSelector(`a {} b`, true).errors.map((error) => error.message)).deep.equals([
                "invalid statement",
            ]);
        });

        it("matchAtRule #3", function () {
            expect(matchAtRule(`media`, `
screen and (width > 600px),
print`).valid).equals(true);
            // a statement, a block, an optional block, no prelude
            expect(matchAtRule(`@import`, `url(a.css) layer(base)`).valid).equals(true);
            expect(matchAtRule(`keyframes`, `x`).valid).equals(true);
            expect(matchAtRule(`layer`, `a, b`).valid).equals(true);
            expect(matchAtRule(`layer`, `a`).valid).equals(true);
            expect(matchAtRule(`font-face`).valid).equals(true);
        });

        it("matchAtRule invalid #4", function () {
            const invalid = matchAtRule(`media`, `(widht > 600px)`);

            expect(invalid.valid).equals(false);
            expect(invalid.atRule).equals(null);
            expect(invalid.errors.map((error) => error.message)).deep.equals(["invalid <mf-name> 'widht'"]);
            expect(matchAtRule(`foo`, `bar`).errors.map((error) => error.message)).deep.equals(["unknown at-rule"]);
            expect(matchAtRule(`media`, `print; a {}`).valid).equals(false);
            expect(matchAtRule(`media`, `print; a {}`, true).errors.map((error) => error.message)).deep.equals([
                "at-rule block is required",
            ]);
            expect(() => matchAtRule(`1media`, `print`)).throws(TypeError);
        });
    });

    describe("validateSyntax", function () {
        const changed = (features, value) =>
            parseSync(`
.a {
    color: red !important;
    width: 10px;
}`, {
                validation: true,
                minify: false,
                features,
                visitor: {
                    Declaration: {
                        color: (arena, node) => arena.setTokens(node, arena.createToken(EnumToken.IdenTokenType, value)),
                    },
                },
            });

        it("a changed declaration is unvalidated #1", function () {
            const { arena, ast } = changed(Features.TRACE_VALIDATION, `blue`);
            const [color, width] = declarations(arena, ast);

            expect(arena.flags[color] & EnumAstNodeStatus.Unvalidated).not.equals(0);
            expect(arena.flags[color] & EnumAstNodeStatus.Validated).equals(0);
            expect(arena.flags[color] & EnumAstNodeStatus.ImportantDeclaration).not.equals(0);
            expect(arena.getTrace(color)).equals(null);
            // not changed
            expect(arena.flags[width] & EnumAstNodeStatus.Validated).not.equals(0);
            expect(arena.getTrace(width)).not.equals(null);
        });

        it("comments and whitespace are not changes #4", function () {
            const { arena, ast } = parseSync(`
.a {
    color: red;
    width: calc(1px + 2px);
    height: calc(1px + 2px);
}`, {
                validation: true,
                minify: false,
                features: Features.TRACE_VALIDATION,
                visitor: {
                    Declaration: {
                        color: (arena, node) =>
                            arena.appendTokens(
                                node,
                                arena.createToken(EnumToken.WhitespaceTokenType),
                                arena.createComment(EnumToken.CommentTokenType, "/* a */"),
                                arena.createToken(EnumToken.WhitespaceTokenType),
                            ),
                        width: (arena, node) =>
                            arena.prependTokens(node, arena.createComment(EnumToken.CommentTokenType, "/* b */")),
                        // a token of the arguments of calc()
                        height: (arena, node) => {
                            const length = arena.findValue(node, (arena, id) => arena.getType(id) === EnumToken.LengthTokenType);

                            arena.setNumericValue(length, 3);
                        },
                    },
                },
            });
            const [color, width, height] = declarations(arena, ast);

            for (const id of [color, width]) {
                expect(arena.flags[id] & EnumAstNodeStatus.Validated).not.equals(0);
                expect(arena.getTrace(id)).not.equals(null);
            }

            expect(arena.flags[height] & EnumAstNodeStatus.Unvalidated).not.equals(0);
            expect(arena.getTrace(height)).equals(null);
        });

        it("parsed and created declarations keep their state #5", function () {
            let parsed = 0;
            let created = 0;
            const { arena, ast } = parseSync(`
.a {
    color: red;
    width: 10px;
}`, {
                validation: true,
                minify: false,
                visitor: {
                    Declaration: {
                        // replaced with a parsed declaration: its state is the state of its parse
                        color: (arena) => {
                            const { nodes } = parseDeclarations(arena, `color: blue`);

                            parsed = nodes[0];
                            return nodes;
                        },
                        // replaced with a declaration created with a state
                        width: (arena) =>
                            (created = arena.createDeclaration(
                                EnumToken.DeclarationNodeType,
                                "width",
                                [arena.createToken(EnumToken.LengthTokenType, 3, "px")],
                                EnumAstNodeStatus.Validated,
                                null,
                            )),
                    },
                },
            });
            const [color, width] = declarations(arena, ast);

            expect([color, width]).deep.equals([parsed, created]);
            expect(arena.flags[width] & EnumAstNodeStatus.Validated).not.equals(0);
            expect(arena.flags[width] & EnumAstNodeStatus.Unvalidated).equals(0);
        });

        it("a recycled declaration id is a new declaration #6", function () {
            const { arena, ast } = parseSync(`
.a {
    color: red;
}`, { validation: true, minify: false });
            const [color] = declarations(arena, ast);
            const flags = arena.flags[color];

            // the visitors run: the declaration is removed and recycled, its id is reused by a new declaration
            const snapshot = { fingerprints: new Map([[color, 0]]), previous: null };

            arena.declarationSnapshot = snapshot;
            arena.recycle(color);
            arena.declarationSnapshot = null;

            expect(snapshot.fingerprints.has(color)).equals(false);
            expect(flags & EnumAstNodeStatus.Validated).not.equals(0);
        });

        it("validateSyntax valid #2", function () {
            const { arena, ast } = changed(Features.TRACE_VALIDATION, `blue`);
            const [color] = declarations(arena, ast);
            const result = validateSyntax(arena, arena.firstToken[color], { trace: true });

            expect(result.valid).equals(true);
            expect(syntaxes(result.trace)).deep.equals(["<'color'>", "  <color>"]);
            expect(arena.flags[color] & EnumAstNodeStatus.Validated).not.equals(0);
            expect(arena.flags[color] & EnumAstNodeStatus.Unvalidated).equals(0);
            expect(arena.flags[color] & EnumAstNodeStatus.ImportantDeclaration).not.equals(0);
            expect(syntaxes(arena.getTrace(color))).deep.equals(["<'color'>", "  <color>"]);
        });

        it("validateSyntax without the trace #7", function () {
            const { arena, ast } = changed(Features.TRACE_VALIDATION, `blue`);
            const [color] = declarations(arena, ast);
            const result = validateSyntax(arena, color);

            // the trace is not requested, whatever the flags of the parse
            expect(result.valid).equals(true);
            expect(arena.flags[color] & EnumAstNodeStatus.Validated).not.equals(0);
            expect(result.trace).equals(null);
            expect(arena.getTrace(color)).equals(null);
        });

        it("validateSyntax invalid #3", function () {
            const { arena, ast } = changed(Features.NONE, `auto`);
            const [color] = declarations(arena, ast);
            const result = validateSyntax(arena, color);

            expect(result.valid).equals(false);
            expect(arena.flags[color] & EnumAstNodeStatus.ValidationFailed).not.equals(0);
            expect(arena.getErrors(color)?.length).greaterThan(0);
            expect(arena.getTrace(color)).equals(null);
            expect(() => validateSyntax(arena, 0)).throws(TypeError);
        });

        it("validateSyntax rules and at-rules #8", function () {
            const { arena, ast } = parseSync(`
.a {
    color: red;
    & .b {
        width: 1px;
    }
    @media print {
        top: 0;
    }
}
@keyframes k {
    from {
        top: 0;
    }
}`, { validation: true, minify: false });
            const find = (type, name) =>
                arena.find(ast, (arena, id) => arena.getType(id) === type && arena.getName(id) === name);
            const rule = find(EnumToken.RuleNodeType, ".a");
            const nested = find(EnumToken.RuleNodeType, "& .b");
            const media = find(EnumToken.AtRuleNodeType, "media");
            const from = find(EnumToken.KeyframesRuleNodeType, "from");

            // validated in their context: a nested rule, an at-rule in a rule, a keyframe
            for (const id of [rule, nested, media, from, find(EnumToken.KeyframesAtRuleNodeType, "keyframes")]) {
                const result = validateSyntax(arena, id);

                expect(result.valid).equals(true);
                expect(result.node).equals(id);
                expect(arena.flags[id] & EnumAstNodeStatus.Validated).not.equals(0);
            }

            arena.setSelector(nested, "& :foo");
            arena.setValueString(media, "(widht > 1px)");

            const unknown = validateSyntax(arena, nested);

            expect(unknown.valid).equals(false);
            expect(arena.flags[nested] & EnumAstNodeStatus.Unknown).not.equals(0);
            expect(arena.getErrors(nested)[0].node).equals(nested);
            expect(validateSyntax(arena, media).valid).equals(false);
            expect(arena.flags[media] & EnumAstNodeStatus.ValidationFailed).not.equals(0);
        });

        it("validateSyntax recursive #9", function () {
            const { arena, ast } = changed(Features.NONE, `auto`);
            const [color, width] = declarations(arena, ast);
            const rule = arena.firstChild[ast];

            // the selector only: the declarations are not validated
            expect(validateSyntax(arena, rule).valid).equals(true);
            expect(arena.flags[color] & EnumAstNodeStatus.Unvalidated).not.equals(0);

            const result = validateSyntax(arena, ast, { recursive: true, trace: true });

            expect(result.valid).equals(false);
            expect(result.invalid).deep.equals([color]);
            expect(arena.flags[color] & EnumAstNodeStatus.ValidationFailed).not.equals(0);
            expect(arena.getTrace(width)).not.equals(null);
        });

        describe("raw nodes", function () {
            const raw = (css) => parseSync(css, { mode: ParseMode.WHITE_SPACE });
            const find = (arena, ast, type, name) =>
                arena.find(ast, (arena, id) => arena.getType(id) === type && (name == null || arena.stringEquals(arena.name[id], name)));

            it("a raw declaration is parsed and validated #1", function () {
                const { arena, ast } = raw(".a { width: calc(1px + 2px) !important; color: auto }");
                const width = find(arena, ast, EnumToken.DeclarationNodeType, "width");
                const color = find(arena, ast, EnumToken.DeclarationNodeType, "color");

                expect(arena.flags[width] & EnumAstNodeStatus.Raw).not.equals(0);
                expect(arena.flags[width] & EnumAstNodeStatus.Unvalidated).not.equals(0);
                // the raw text
                expect(arena.tokens(width).map((token) => arena.getType(token))).deep.equals([EnumToken.Literal]);

                expect(validateSyntax(arena, width).valid).equals(true);
                expect(arena.flags[width] & EnumAstNodeStatus.Raw).equals(0);
                expect(arena.flags[width] & EnumAstNodeStatus.Validated).not.equals(0);
                // like the values that a visitor parses in ParseMode.WHITE_SPACE: `!important` is a token, written as it is in the source
                expect(arena.tokens(width).map((token) => arena.getType(token))).deep.equals([
                    EnumToken.MathFunctionTokenType,
                    EnumToken.ImportantTokenType,
                ]);

                expect(validateSyntax(arena, color).valid).equals(false);
                expect(arena.flags[color] & EnumAstNodeStatus.Raw).equals(0);
                expect(arena.flags[color] & EnumAstNodeStatus.ValidationFailed).not.equals(0);
                expect(arena.tokens(color).map((token) => arena.getType(token))).deep.equals([EnumToken.IdenTokenType]);
            });

            it("a raw rule and a raw at-rule are parsed and validated #2", function () {
                const { arena, ast } = raw("@media (min-width: 1px) { .a:hover { top: 0 } } .b:foo { top: 0 }");
                const media = find(arena, ast, EnumToken.AtRuleNodeType, "media");
                const rule = arena.firstChild[media];
                const invalid = arena.nextSibling[media];

                for (const node of [media, rule, invalid]) {
                    expect(arena.flags[node] & EnumAstNodeStatus.Raw).not.equals(0);
                }

                expect(validateSyntax(arena, media).valid).equals(true);
                expect(arena.flags[media] & EnumAstNodeStatus.Raw).equals(0);
                expect(arena.firstToken[media]).not.equals(0);
                expect(validateSyntax(arena, rule).valid).equals(true);
                expect(arena.flags[rule] & EnumAstNodeStatus.Raw).equals(0);
                expect(arena.firstToken[rule]).not.equals(0);
                expect(arena.getSelector(rule)).equals(".a:hover");
                expect(validateSyntax(arena, invalid).valid).equals(false);
                expect(arena.flags[invalid] & EnumAstNodeStatus.Raw).equals(0);
            });

            it("only the nodes passed to validateSyntax are parsed #3", function () {
                const { arena, ast } = raw(".a { width: 1px; color: red }");
                const width = find(arena, ast, EnumToken.DeclarationNodeType, "width");
                const color = find(arena, ast, EnumToken.DeclarationNodeType, "color");

                validateSyntax(arena, width);

                expect(arena.flags[color] & EnumAstNodeStatus.Raw).not.equals(0);
                expect(arena.tokens(color).map((token) => arena.getType(token))).deep.equals([EnumToken.Literal]);
                expect(arena.flags[arena.firstChild[ast]] & EnumAstNodeStatus.Raw).not.equals(0);
            });

            it("a visitor parses the raw nodes on demand #4", function () {
                const types = [];
                const { arena, ast } = parseSync(".a { width: calc(1px + 2px); color: red }", {
                    mode: ParseMode.WHITE_SPACE,
                    visitor: {
                        Declaration: {
                            width: (arena, node) => {
                                validateSyntax(arena, node);

                                for (const token of arena.tokens(node)) {
                                    types.push(arena.getType(token));
                                }
                            },
                        },
                    },
                });

                expect(types).deep.equals([EnumToken.MathFunctionTokenType]);
                expect(arena.flags[find(arena, ast, EnumToken.DeclarationNodeType, "color")] & EnumAstNodeStatus.Raw).not.equals(0);
            });
        });
    });

    describe("user media features", function () {
        const media = (prelude) => matchAtRule(`media`, prelude);

        afterEach(function () {
            removeMediaFeature(`x-fold`);
            removeMediaFeature(`scan`);
        });

        it("boolean values #6", function () {
            defineMediaFeature(`x-fold`, { type: MediaFeatureType.BooleanType });

            // the values 0 and 1 are implied
            expect(media(`(x-fold)`).valid).equals(true);
            expect(media(`(x-fold: 0)`).valid).equals(true);
            expect(media(`(x-fold: 1)`).valid).equals(true);
            expect(media(`(x-fold: 2)`).valid).equals(false);
            removeMediaFeature(`x-fold`);
            // a boolean only: 0 and 1 are dropped, other values are rejected
            defineMediaFeature(`x-fold`, { type: MediaFeatureType.BooleanType, values: [0, 1] });
            defineMediaFeature(`x-fold`, { type: MediaFeatureType.BooleanType, values: [1, 0] });
            expect(media(`(x-fold: 1)`).valid).equals(true);

            for (const values of [[`a`], [0], [0, 2], [0, 1, 1], [`0`, `1`], 1]) {
                expect(() => defineMediaFeature(`x-fold`, { type: MediaFeatureType.BooleanType, values })).throws(
                    TypeError,
                );
            }

            // the other types reject them
            expect(() => defineMediaFeature(`x-fold`, { type: MediaFeatureType.IntergerType, values: [0, 1] })).throws(
                TypeError,
            );
        });

        it("defineMediaFeature() #1", function () {
            expect(media(`(x-fold >= 600px)`).valid).equals(false);

            defineMediaFeature(`x-fold`, { type: MediaFeatureType.LengthType, range: { min: 0 } });

            expect(media(`(x-fold >= 600px)`).valid).equals(true);
            // the prefixed names of a range type
            expect(media(`(min-x-fold: 600px)`).valid).equals(true);
            expect(media(`(max-x-fold: 600px)`).valid).equals(true);
            // the range
            expect(media(`(x-fold: -1px)`).valid).equals(false);
            expect(media(`(x-fold: red)`).valid).equals(false);
        });

        it("defineMediaFeature() augment #2", function () {
            defineMediaFeature(`scan`, { type: `keyword`, values: [`fast`] });

            expect(media(`(scan: fast)`).valid).equals(true);
            // the keywords of the library are kept
            expect(media(`(scan: interlace)`).valid).equals(true);
            expect(media(`(scan: slow)`).valid).equals(false);
        });

        it("removeMediaFeature() #3", function () {
            defineMediaFeature(`x-fold`, { type: `length` });
            defineMediaFeature(`scan`, { type: `keyword`, values: [`fast`] });

            expect(removeMediaFeature(`x-fold`)).equals(1);
            expect(removeMediaFeature(`scan`)).equals(1);
            // a media feature of the library is not removed
            expect(removeMediaFeature(`width`)).equals(0);
            expect(media(`(x-fold >= 600px)`).valid).equals(false);
            expect(media(`(min-x-fold: 600px)`).valid).equals(false);
            expect(media(`(scan: fast)`).valid).equals(false);
            expect(media(`(scan: interlace)`).valid).equals(true);
            expect(media(`(width >= 1px)`).valid).equals(true);
        });

        it("defineMediaFeature() invalid #4", function () {
            expect(() => defineMediaFeature(`--x`, { type: `length` })).throws(TypeError);
            expect(() => defineMediaFeature(`x-fold`, { type: `color` })).throws(TypeError);
            expect(() => defineMediaFeature(`x-fold`, { type: `keyword` })).throws(TypeError);
            expect(() => defineMediaFeature(`x-fold`, { type: `keyword`, values: [`a`], range: { min: 0 } })).throws(TypeError);
            expect(() => defineMediaFeature(`x-fold`, { type: `length`, range: { min: 2, max: 1 } })).throws(TypeError);
            expect(() => defineMediaFeature(`x-fold`, { type: `length`, values: [`a`] })).throws(TypeError);
        });

        it("defineMediaFeature() parse #5", function () {
            defineMediaFeature(`x-fold`, { type: `length`, prefixes: false });

            const result = parseSync(`@media (x-fold >= 600px) { .a { color: red } }`, { validation: true });

            expect(result.errors.length).equals(0);
            expect(media(`(min-x-fold: 600px)`).valid).equals(false);
        });
    });

    describe("syntax matcher coverage", function () {
        it("matchDeclaration() of a custom property and an unknown declaration #1", function () {
            const { arena, ast } = parseSync(`.a { --x: 1; foo: 1; }`, { validation: true, minify: false });
            const [custom, unknown] = declarations(arena, ast);

            expect(matchDeclaration(arena, custom)).to.include({ valid: true, trace: null });

            const result = matchDeclaration(arena, unknown);

            expect(result.valid).equals(false);
            expect(result.errors.map((error) => error.message)).deep.equals(["unknown declaration"]);
            expect(() => matchDeclaration(arena, ast)).throws(TypeError);
            expect(() => matchSyntax("<length>", arena, 0)).throws(TypeError, "invalid id: 0");
        });

        it("matchSelector() and matchAtRule() text #2", function () {
            // an escaped brace, a brace in a string, a semicolon in a comment
            expect(matchSelector(`.a\\{b`).valid).equals(true);
            expect(matchSelector(`[title="{"]`).valid).equals(true);
            expect(matchAtRule(`media`, `print /* ; { */`).valid).equals(true);
            // the end of the input closes the block, not in strict mode
            expect(matchAtRule(`media`, `print /* a */ {`).valid).equals(true);
            expect(matchAtRule(`media`, `print /* a */ {`, true).valid).equals(false);
            // an at-rule whose block is optional
            expect(matchAtRule(`apply`, `--x`).valid).equals(true);
        });

        it("validateSyntax() of a custom property and of a selector that is not one #3", function () {
            const { arena, ast } = parseSync(`.a { --x: 1; }`, { validation: true, minify: false });
            const rule = arena.firstChild[ast];
            const [custom] = declarations(arena, ast);

            expect(validateSyntax(arena, custom).valid).equals(true);
            expect(arena.flags[custom] & EnumAstNodeStatus.Unvalidated).not.equals(0);

            // a selector string that contains a brace: it is rendered as `.a }{...}`
            arena.setSelector(rule, `.a }`);

            const result = validateSyntax(arena, rule);

            expect(result.valid).equals(false);
            expect(result.errors.map((error) => error.message)).deep.equals([`invalid selector: '.a }'`]);
            expect(arena.flags[rule] & EnumAstNodeStatus.ValidationFailed).not.equals(0);
        });

        it("defineMediaFeature() maximum #4", function () {
            defineMediaFeature(`x-folds`, { type: MediaFeatureType.IntergerType, range: { max: 3 } });

            try {
                expect(matchAtRule(`media`, `(x-folds: 3)`).valid).equals(true);
                expect(matchAtRule(`media`, `(x-folds: -10)`).valid).equals(true);
                expect(matchAtRule(`media`, `(x-folds: 4)`).valid).equals(false);
            } finally {
                removeMediaFeature(`x-folds`);
            }
        });

        it("user syntax names and definitions #5", function () {
            const { Declarations, AtRules } = ValidationSyntaxGroupEnum;

            expect(() => removeUserSyntax(null)).throws(TypeError);
            expect(() => removeUserSyntax({ [Declarations]: 5 })).throws(TypeError);
            expect(() => addUserSyntax(null)).throws(TypeError);
            expect(() => addUserSyntax({ [Declarations]: null })).throws(TypeError);
            expect(() => addUserSyntax({ [Declarations]: { "--x": { syntax: "<length>" } } })).throws(TypeError);
            expect(() => addUserSyntax({ [Declarations]: { "x-a": null } })).throws(TypeError);
            expect(() => addUserSyntax({ [AtRules]: { "@font-face": { descriptors: 5 } } })).throws(TypeError);
            expect(() => addUserSyntax({ [AtRules]: { "@font-face": { descriptors: { "1a": "<length>" } } } })).throws(
                TypeError,
            );
        });

        it("trace of function values #6", function () {
            const { arena, ast } = parseSync(`
.a {
    transform: rotate(10deg) translate(1px, 2px);
    background: linear-gradient(red, blue) no-repeat;
}`, { validation: true, minify: false, features: Features.TRACE_VALIDATION });
            const [transform, background] = declarations(arena, ast);
            const length = arena.findValue(transform, (arena, id) => arena.getType(id) === EnumToken.LengthTokenType);
            const color = arena.findValue(background, (arena, id) => arena.getType(id) === EnumToken.ColorTokenType);

            expect(syntaxes(arena.getTrace(length)).map((syntax) => syntax.trim())).to.include("<translate()>");
            expect(syntaxes(arena.getTrace(color)).map((syntax) => syntax.trim())).to.include("<linear-gradient()>");

            // a token that no syntax matched: the whitespace
            const whitespace = arena.findValue(transform, (arena, id) => arena.getType(id) === EnumToken.WhitespaceTokenType);

            expect(arena.getTrace(whitespace)).equals(null);

            // the tokens changed after the validation: the trace does not match them. another function
            const rotate = arena.firstToken[transform];

            arena.setValueString(rotate, `scale`);
            expect(arena.getTrace(transform)).equals(null);

            // not a function
            arena.setType(rotate, EnumToken.IdenTokenType);
            expect(arena.getTrace(transform)).equals(null);
        });

        it("trace of function values in a string #7", function () {
            expect(syntaxes(matchSyntax("<'transform'>", "rotate(10deg) translate(1px, 2px)").trace)[0]).equals(
                "<'transform'>",
            );
            expect(syntaxes(matchSyntax("<'width'>", "calc(1px + 2px)").trace)).deep.equals([
                "<'width'>",
                "  <box-size>",
                "    <length-percentage>",
            ]);
        });

        it("a snapshot of a node that is no longer a declaration #8", function () {
            const { arena, ast } = parseSync(`.a { color: red }`, { validation: true, minify: false });
            const [color] = declarations(arena, ast);
            const flags = arena.flags[color];
            const snapshot = snapshotDeclarations(arena, ast);

            arena.setType(color, EnumToken.CommentNodeType);
            resetChangedDeclarations(arena, snapshot);

            expect(arena.flags[color]).equals(flags);
            expect(arena.declarationSnapshot).equals(null);
        });

        it("a trace of tokens being validated #9", function () {
            const arena = new AstArena();
            const token = (type, value) => arena.createToken(type, value);
            // `foo(1) (2) !important`, as the validation reads it: a function, its arguments and its closing
            // parenthesis, one after the other
            const tokens = [
                token(EnumToken.FunctionTokenDefType, "foo"),
                token(EnumToken.NumberTokenType, 1),
                token(EnumToken.EndParensTokenType),
                token(EnumToken.StartParensTokenType),
                token(EnumToken.NumberTokenType, 2),
                token(EnumToken.EndParensTokenType),
                token(EnumToken.ImportantTokenType),
            ];
            // the value matched one syntax: the arguments are not traced, the function and the group are collapsed
            const trace = buildTrace(arena, tokens, [traceNameId("<x>"), 0, 0, 5]);

            expect([...trace.kinds].every((kind) => kind < 0)).equals(true);

            const entries = resolveTrace(arena, tokens, trace, null);

            expect(entries.map(({ syntax, start, end }) => [syntax, start, end])).deep.equals([["<x>", tokens[0], tokens[5]]]);
            // other tokens
            expect(resolveTrace(arena, tokens.slice(0, 3), trace, null)).equals(null);
        });
    });

    describe("strict matching", function () {
        it("values #1", function () {
            // the end of the input closes the open functions and parentheses
            expect(matchSyntax(`<color>`, `rgb(1 2 3`).valid).equals(true);
            expect(isType(`<length>`, `calc(1px + 2px`)).equals(true);

            const strict = matchSyntax(`<color>`, `rgb(1 2 3`, true);

            expect(strict.valid).equals(false);
            expect(strict.errors.map((error) => error.message)).deep.equals(["Unbalanced token. Expecting ')'"]);
            expect(isType(`<length>`, `calc(1px + 2px`, true)).equals(false);
            expect(isType(`<length>`, `calc(1px + 2px)`, true)).equals(true);
        });

        it("declarations #2", function () {
            // valid when the end of the input follows
            expect(matchDeclaration(`color`, `rgb(1 2 3`).valid).equals(true);

            const strict = matchDeclaration(`color`, `rgb(1 2 3`, `.x`, true);

            expect(strict.valid).equals(false);
            expect(strict.declaration).equals(0);
            expect(strict.errors.length).greaterThan(0);
            expect(matchDeclaration(`width`, `calc(1px + 2px)`, `.x`, true).valid).equals(true);
        });

        it("selectors and at-rules #3", function () {
            // the end of the input closes the block
            expect(matchSelector(`.a {`).valid).equals(true);
            expect(matchSelector(`.a {`, true).valid).equals(false);
            expect(matchSelector(`.a`, true).valid).equals(true);
            expect(matchAtRule(`media`, `print {`).valid).equals(true);
            expect(matchAtRule(`media`, `print {`, true).valid).equals(false);
            expect(matchAtRule(`media`, `print`, true).valid).equals(true);
        });

        it("parser option #4", function () {
            const css = `.a { color: rgb(1 2 3`;
            const lenient = transformSync(css, { validation: true, beautify: false });
            const strict = transformSync(css, { validation: true, beautify: false, strict: true });

            // valid when the end of the input follows
            expect(lenient.errors).deep.equals([]);
            expect(lenient.code).equals(`.a{color:#010203}`);
            expect(strict.errors.length).greaterThan(0);
            expect(strict.code).equals(``);
        });
    });

    describe("implied endings", function () {
        it("selectors #1", function () {
            // an empty block is implied when the text has no ';', '{' or '}'
            expect(matchSelector(`.a`).valid).equals(true);
            expect(matchSelector(`.a {}`).valid).equals(true);
            expect(matchSelector(`.a {`).valid).equals(true);
            expect(matchSelector(`.a;`).valid).equals(false);
            expect(matchSelector(`.a }`).valid).equals(false);
            // the implied block is in the parentheses that are open
            expect(matchSelector(`:is(.a, .b`).valid).equals(false);
            expect(matchSelector(`:is(.a, .b) {`).valid).equals(true);
            expect(matchSelector(`:is(.a, .b) {`, true).valid).equals(false);
        });

        it("at-rules #2", function () {
            // a block: `@media`
            expect(matchAtRule(`media`, `print`).valid).equals(true);
            expect(matchAtRule(`media`, `print {}`).valid).equals(true);
            expect(matchAtRule(`media`, `print;`).errors.map((error) => error.message)).deep.equals([
                "at-rule block is required",
            ]);
            // a statement: `@import`
            expect(matchAtRule(`import`, `url(a.css)`).valid).equals(true);
            expect(matchAtRule(`import`, `url(a.css);`).valid).equals(true);
            expect(matchAtRule(`import`, `url(a.css) {}`).errors.map((error) => error.message)).deep.equals([
                "at-rule block not supported",
            ]);
            // an optional block: a ';' is implied
            expect(matchAtRule(`apply`, `--x`).valid).equals(true);
            expect(matchAtRule(`apply`, `--x {}`).valid).equals(true);
            // a ';' is implied: the at-rule is unknown
            expect(matchAtRule(`foo`, `bar`).errors.map((error) => error.message)).deep.equals(["unknown at-rule"]);
        });

        it("a ';' in an unbalanced token list #3", function () {
            expect(matchAtRule(`import`, `"a" layer(x;`).errors.map((error) => error.message)).deep.equals([
                "unbalanced token",
            ]);
            expect(matchSelector(`.a:is(.b;`).valid).equals(false);

            for (const css of [`@import "a" layer(x;`, `.a:is(.b;`, `a{--x:(a;`]) {
                const result = transformSync(css, { beautify: false });

                expect(result.code).equals(``);
                expect(result.errors.map((error) => error.message)).deep.equals(["unbalanced token"]);
            }

            // a ';' in a block of a custom property value
            expect(transformSync(`a{--x:{a;`, { beautify: false }).code).equals(`a{--x:{a;}}`);
        });

        it("math expressions #4", function () {
            expect(isType(`<length>`, `calc((1px + 2em) * 3)`)).equals(true);
            expect(isType(`<length>`, `calc((1px))`)).equals(true);
            expect(isType(`<length>`, `min(1px, (2px + 1px))`)).equals(true);
            expect(isType(`<length>`, `clamp(1px, calc(2px * (1 + 1)), 3px)`)).equals(true);
            expect(isType(`<number>`, `calc((1 + 2) / 3)`)).equals(true);
            expect(matchSyntax(`<'width'>`, `calc((1px + 2em) * 3)`).valid).equals(true);
            expect(isType(`<length>`, `calc((1px + 2deg) * 3)`)).equals(false);
            expect(isType(`<length>`, `calc(1px +)`)).equals(false);
        });
    });

    describe("clear user syntaxes", function () {
        it("clearUserSyntax() #1", function () {
            // the user syntaxes that the previous tests kept
            clearUserSyntax();
            addUserSyntax({
                [ValidationSyntaxGroupEnum.Syntaxes]: { "x-clear()": { syntax: "x-clear( <integer> )" }, color: { syntax: "<x-clear()>" } },
                [ValidationSyntaxGroupEnum.Declarations]: { "x-clear-tint": { syntax: "none | <color>" } },
                [ValidationSyntaxGroupEnum.Selectors]: { ":x-clear": { syntax: ":x-clear" } },
                [ValidationSyntaxGroupEnum.AtRules]: { "@font-face": { descriptors: { "x-clear-weight": "<integer>" } } },
            });
            defineMediaFeature(`x-clear-count`, { type: MediaFeatureType.IntergerType, range: { min: 0, max: 4 } });

            expect(matchDeclaration("color", "x-clear(3)").valid).equals(true);
            expect(matchDeclaration("x-clear-tint", "none").valid).equals(true);
            expect(matchSelector(".a:x-clear").valid).equals(true);
            expect(matchDeclaration("x-clear-weight", "3", "@font-face").valid).equals(true);
            expect(matchAtRule(`media`, `(min-x-clear-count: 1)`).valid).equals(true);

            // five user syntaxes and one media feature
            expect(clearUserSyntax()).equals(6);

            expect(matchDeclaration("color", "x-clear(3)").valid).equals(false);
            expect(matchDeclaration("color", "red").valid).equals(true);
            expect(matchDeclaration("x-clear-tint", "none").valid).equals(false);
            expect(matchSelector(".a:x-clear").valid).equals(false);
            expect(matchDeclaration("x-clear-weight", "3", "@font-face").valid).equals(false);
            expect(matchAtRule(`media`, `(x-clear-count: 1)`).valid).equals(false);
            expect(matchAtRule(`media`, `(min-x-clear-count: 1)`).valid).equals(false);
            expect(clearUserSyntax()).equals(0);
            expect(removeMediaFeature(`x-clear-count`)).equals(0);
        });

        it("clearUserSyntax() add again #2", function () {
            addUserSyntax({ [ValidationSyntaxGroupEnum.Declarations]: { "x-clear-tint": { syntax: "none | <color>" } } });
            expect(matchDeclaration("x-clear-tint", "red").valid).equals(true);
            clearUserSyntax();
            expect(matchDeclaration("x-clear-tint", "red").valid).equals(false);
            // the syntax can be added again
            addUserSyntax({ [ValidationSyntaxGroupEnum.Declarations]: { "x-clear-tint": { syntax: "auto" } } });
            expect(matchDeclaration("x-clear-tint", "auto").valid).equals(true);
            expect(matchDeclaration("x-clear-tint", "red").valid).equals(false);
            expect(clearUserSyntax()).equals(1);
        });

        it("addUserSyntax() same arguments #3", function () {
            const syntaxes = {
                [ValidationSyntaxGroupEnum.Declarations]: { "x-clear-tint": { syntax: "none | <color>" } },
                [ValidationSyntaxGroupEnum.Syntaxes]: { "x-clear-size": { syntax: "small | large" } },
                [ValidationSyntaxGroupEnum.AtRules]: { "@font-face": { descriptors: { "x-clear-a": "<integer>", "x-clear-b": "<string>" } } },
            };

            clearUserSyntax();
            addUserSyntax(syntaxes);
            addUserSyntax(syntaxes);
            // the same syntaxes, the keys in another order, in one call
            addUserSyntax({
                [ValidationSyntaxGroupEnum.AtRules]: { "@font-face": { descriptors: { "x-clear-b": "<string>", "x-clear-a": "<integer>" } } },
                [ValidationSyntaxGroupEnum.Types]: { "x-clear-size": { syntax: "small | large" } },
            });
            expect(removeUserSyntax({ [ValidationSyntaxGroupEnum.Declarations]: ["x-clear-tint"] })).equals(1);
            expect(clearUserSyntax()).equals(2);

            // another syntax is another alternative
            addUserSyntax({ [ValidationSyntaxGroupEnum.Declarations]: { "x-clear-tint": { syntax: "none" } } });
            addUserSyntax({ [ValidationSyntaxGroupEnum.Declarations]: { "x-clear-tint": { syntax: "auto" } } });
            addUserSyntax({ [ValidationSyntaxGroupEnum.Declarations]: { "x-clear-tint": { syntax: "none" } } });
            expect(matchDeclaration("x-clear-tint", "none").valid).equals(true);
            expect(matchDeclaration("x-clear-tint", "auto").valid).equals(true);
            expect(clearUserSyntax()).equals(2);
        });
    });
}
