import { EnumAstNodeStatus, EnumToken, Features } from "../../../dist/ast/types.js";
import { parseString } from "../../../dist/parser/parse.js";
import { AstArena } from "../../../dist/ast/arena.js";

export function run(describe, expect, it, transform, parse, render, dirname, readFile) {
    const root = new URL(dirname(import.meta.url) + "/../../../");

    describe("selector validation", function () {
        it("selector validation #1", function () {
            return parse(
                `
#404 {
    --animate-duration: 1s;
}

.s, #404 {
    --animate-duration: 1s;
}

.s [type="text" {
    --animate-duration: 1s;
}

.s [type="text"]] {
    --animate-duration: 1s;
}

.s [type="text"] {
    --animate-duration: 1s;
}

.s [type="text" i] {
    --animate-duration: 1s;
}

.s [type="text" s] {
    --animate-duration: 1s;
}

.s [type="text" b] {
    --animate-duration: 1s;
}

.s [type="text" b], {
    --animate-duration: 1s;
}

.s [type="text" b]+ {
    --animate-duration: 1s;
}

.s [type="text" b]+ b {
    --animate-duration: 1s;
}

.s [type="text" i]+ b {
    --animate-duration: 1s;
}


.s [type="text"())] {
    --animate-duration: 1s;
}
.s() {
    --animate-duration: 1s;
}
.s:focus {
    --animate-duration: 1s;
}

`,
                { validation: true, features: Features.DEFAULT | Features.EXPAND_NESTING_RULES },
            ).then((result) =>
                expect(render(result.arena, result.ast, { beautify: true }).code)
                    .equals(`.s :is([type=text],[type=text i],[type=text s]),.s [type=text i]+b,.s:focus {
 --animate-duration: 1s
}`),
            );
        });

        it("keyframe selector validation #2", function () {
            return transform(`

    @-webkit-keyframes flash {
            from,
            50%,
                to {
                opacity: 1;
            }

            25%,
            75% {
                opacity: 0;
            }
        }

`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false, validation: true }).code)
                    .equals(`@-webkit-keyframes flash {
 0%,50%,to {
  opacity: 1
 }
 25%,75% {
  opacity: 0
 }
}`),
            );
        });

        it("selector validation #3", function () {
            return parse(
                `
html, body, div, span, applet, object, iframe,
            h1, h2, h3, h4, h5, h6, p, blockquote, pre,
            a, abbr, acronym, address, big, cite, code,
            del, dfn, em, img, ins, kbd, q, s, samp,
            small, strike, strong, sub, sup, tt, var,
        b, u, i, center,
            dl, dt, dd, ol, ul, li,
            fieldset, form, label, legend,
            table, caption, tbody, tfoot, thead, tr, th, td,
            article, aside, canvas, details, embed,
            figure, figcaption, footer, header, hgroup,
            menu, nav, output, ruby, section, summary,
            time, mark, audio, video {
            margin: 0;
            padding: 0;
            border: 0;
            font-size: 100%;
            font: inherit;
            vertical-align: baseline;
        }
`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code)
                    .equals(`html,body,div,span,applet,object,iframe,h1,h2,h3,h4,h5,h6,p,blockquote,pre,a,abbr,acronym,address,big,cite,code,del,dfn,em,img,ins,kbd,q,s,samp,small,strike,strong,sub,sup,tt,var,b,u,i,center,dl,dt,dd,ol,ul,li,fieldset,form,label,legend,table,caption,tbody,tfoot,thead,tr,th,td,article,aside,canvas,details,embed,figure,figcaption,footer,header,hgroup,menu,nav,output,ruby,section,summary,time,mark,audio,video {
 margin: 0;
 padding: 0;
 border: 0;
 font: inherit;
 vertical-align: baseline
}`),
            );
        });

        it("nested selector validation #4", function () {
            return parse(
                `

[foo="bar help" b] {
    color: red;
}

.foo-bar {
 width: 12px;
 height: 25%;
 >a {
  color: #fff
 }
 >a, + a, ~ a b {
  color: #fff
 }
& b {
  color: #fff
 }
}

 >a {
  color: #fff
 }
 >a, + a, ~ a b {
  color: #fff
 }
& b {
  color: #fff
 }
`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`.foo-bar {
 width: 12px;
 height: 25%;
 >a,+a,~a b,& b {
  color: #fff
 }
}
& b {
 color: #fff
}`),
            );
        });

        it("nested selector validation #5", function () {
            return transform(
                `

.pure-table-bordered tbody > tr:last-child > td {
    border-bottom-width: 0;
    border-top-width: 0;
    border-left-width: 0;
    border-right-width: 0;
    border-color: #34edc7;
    border-style: medium;
}
`,
                { minify: false, validation: true, lenient: false },
            ).then((result) =>
                // `border-style: medium` is not valid: it is dropped (lenient: false)
                expect(result.code).equals(`.pure-table-bordered tbody>tr:last-child>td {
 border-bottom-width: 0;
 border-top-width: 0;
 border-left-width: 0;
 border-right-width: 0;
 border-color: #34edc7
}`),
            );
        });

        it("selector without validation #6", function () {
            return transform(
                `

#404 {
    --animate-duration: 1s;
}

.s, #404 {
    --animate-duration: 1s;
}

.s [type="text" {
    --animate-duration: 1s;
}

.s [type="text"]] {
    --animate-duration: 1s;
}

.s [type="text"] {
    --animate-duration: 1s;
}

.s [type="text" i] {
    --animate-duration: 1s;
}

.s [type="text" s] {
    --animate-duration: 1s;
}

.s [type="text" b] {
    --animate-duration: 1s;
}

.s [type="text" b], {
    --animate-duration: 1s;
}

.s [type="text" b]+ {
    --animate-duration: 1s;
}

.s [type="text" b]+ b {
    --animate-duration: 1s;
}

.s [type="text" i]+ b {
    --animate-duration: 1s;
}


.s [type="text"())] {
    --animate-duration: 1s;
}
.s() {
    --animate-duration: 1s;
}
.s:focus {
    --animate-duration: 1s;
}
`,
                { features: Features.DEFAULT | Features.EXPAND_NESTING_RULES },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false, validation: true }).code)
                    .equals(`.s :is([type=text],[type=text i],[type=text s]),.s [type=text i]+b,.s:focus {
 --animate-duration: 1s
}`),
            );
        });
    });

    describe("at-rule validation", function () {
        it("media validation #1", function () {
            return parse(
                `@import "styles.css"  screen
`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`@import "styles.css" screen;`),
            );
        });

        it("media validation #2", function () {
            return parse(
                `@import "styles.css"  "screen"
`,
                { validation: true },
            ).then((result) => expect(render(result.arena, result.ast, { minify: false }).code).equals(``));
        });

        it("media validation #3", function () {
            return parse(
                `@import "styles.css" bar,baz"
`,
                { validation: true },
            ).then((result) => expect(render(result.arena, result.ast, { minify: false }).code).equals(``));
        });

        it("support validation #4", function () {
            return parse(
                `
@supports (display: grid) {
  div {
    display: grid;
  }
}
`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`@supports (display:grid) {
 div {
  display: grid
 }
}`),
            );
        });

        it("support validation #5", function () {
            return parse(
                `
@supports not (display: grid) {
  div {
    float: right;
  }
}

`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`@supports not (display:grid) {
 div {
  float: right
 }
}`),
            );
        });

        it("support validation #6", function () {
            return parse(
                `
@supports (display: grid) and (not (display: inline-grid)) {
  div {
    float: right;
  }
}

`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code)
                    .equals(`@supports (display:grid) and (not (display:inline-grid)) {
 div {
  float: right
 }
}`),
            );
        });

        it("support validation #7", function () {
            return parse(
                `
@supports not (not (transform-origin: 2px)) {
  div {
    float: right;
  }
}

`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code)
                    .equals(`@supports (transform-origin:2px) {
 div {
  float: right
 }
}`),
            );
        });

        it("support validation #8", function () {
            return parse(
                `
@supports font-format(opentype) {
  div {
    float: right;
  }
}

`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code)
                    .equals(`@supports font-format(opentype) {
 div {
  float: right
 }
}`),
            );
        });

        it("support validation #9", function () {
            return parse(
                `
@supports font-tech(color-COLRv1) {
  div {
    float: right;
  }
}

`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code)
                    .equals(`@supports font-tech(color-COLRv1) {
 div {
  float: right
 }
}`),
            );
        });

        it("support validation #10", function () {
            return parse(
                `
@supports (display: table-cell) and
  ((display: list-item) and (display: contents)) {
  div {
    float: right;
  }
}

`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code)
                    .equals(`@supports (display:table-cell) and ((display:list-item) and (display:contents)) {
 div {
  float: right
 }
}`),
            );
        });
    });

    describe("declaration validation", function () {
        it("@page #11", function () {
            return parse(
                `
@page {
  size: 8.5in 9in;
  margin-top: 4in;
    animation: view;
}
`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`@page {
 size: 8.5in 9in;
 margin-top: 4in;
 animation: view
}`),
            );
        });

        it("@page #12", function () {
            //   foo: bar;
            return parse(
                `
@page {
  size: 8.5in 9in;
  margin-top: 4in;
    animation: view;
}
`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`@page {
 size: 8.5in 9in;
 margin-top: 4in;
 animation: view
}`),
            );
        });

        it("@page #13", function () {
            return parse(
                `

/* Targets all even-numbered pages */
@page :left {
  margin-top: 4in;
}
`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code)
                    .equals(`/* Targets all even-numbered pages */
@page :left {
 margin-top: 4in
}`),
            );
        });

        it("@page #14", function () {
            return parse(
                `

@page :right {
  size: 11in;
  margin-top: 4in;
}

`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`@page :right {
 size: 11in;
 margin-top: 4in
}`),
            );
        });

        it("@page #15", function () {
            return parse(
                `

@page wide {
  size: a4 landscape;
}


`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`@page wide {
 size: A4 landscape
}`),
            );
        });

        it("@page #16", function () {
            return parse(
                `

@page {
  /* margin box at top right showing page number */
  @top-right {
    content: "Page " counter(pageNumber);
  }
}

`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`@page {
 /* margin box at top right showing page number */
 @top-right {
  content: "Page " counter(pageNumber)
 }
}`),
            );
        });

        it("media validation #17", function () {
            return parse(
                `@import "styles.css" tv,all;
`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`@import "styles.css";`),
            );
        });

        it("document validation #18", function () {
            return parse(
                `@namespace svg url('http://www.w3.org/2000/svg')
`,
                { validation: true },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(
                    `@namespace svg 'http://www.w3.org/2000/svg';`,
                ),
            );
        });

        it("supports validation #19", function () {
            return transform(
                `@supports (color:color-mix(in oklab,black,black)) {

.hsl { color: hsl(195, 100%, 50%); }
}
`,
                { validation: true },
            ).then((result) =>
                expect(result.code).equals(`@supports (color:color-mix(in oklab,black,black)){.hsl{color:#00bfff}}`),
            );
        });

        it("supports validation #20", function () {
            return transform(
                `a {

  text-shadow: 1px 2px 3px var(--bs-body-color);
   box-shadow: inset 0 0 0 9999px var(--bs-table-bg-state, var(--bs-table-bg-type, var(--bs-table-accent-bg)));

`,
                { validation: true, beautify: true },
            ).then((result) =>
                expect(result.code).equals(`a {
 text-shadow: 1px 2px 3px var(--bs-body-color);
 box-shadow: inset 0 0 0 9999px var(--bs-table-bg-state,var(--bs-table-bg-type,var(--bs-table-accent-bg)))
}`),
            );
        });

        it("a declaration that is not a descriptor is not allowed in an at-rule whose declarations are its descriptors", async function () {
            // `color` exists, it is not allowed in @font-face: it is dropped, with or without the validation. `foo` is
            // unknown. the properties are allowed in @page (a <declaration-rule-list>)
            for (const options of [{}, { validation: true }, { validation: true, lenient: false }]) {
                const result = await transform("@font-face{font-family:a;color:red;src:url(a.woff)}", { beautify: false, ...options });

                expect(result.code).equals("@font-face{font-family:a;src:url(a.woff)}");
                expect(result.errors.map((error) => error.message)).deep.equals(["<declaration> not allowed in @font-face"]);
                expect((await transform("@page{margin:1cm;size:A4}", { beautify: false, ...options })).code).equals("@page{margin:1cm;size:A4}");
                expect((await transform("@position-try --a{position-area:top;top:0}", { beautify: false, ...options })).code).equals(
                    "@position-try --a{position-area:top;top:0}",
                );
            }

            // a descriptor of another at-rule exists: it is not a declaration of the declarations group
            const descriptor = await transform("@counter-style x{system:cyclic;font-display:swap;symbols:\"*\"}", { beautify: false });

            expect(descriptor.code).equals('@counter-style x{system:cyclic;symbols:"*"}');
            expect(descriptor.errors.map((error) => error.message)).deep.equals(["<declaration> not allowed in @counter-style"]);

            const unknown = await transform("@font-face{font-family:a;foo:bar}", { beautify: false, validation: true, lenient: false });

            expect(unknown.errors.map((error) => error.message)).deep.equals(["unknown declaration"]);
        });

        it("none is a keyword only when the syntax lists it", async function () {
            // an identifier: `font-family`, `grid-row-start`. a keyword: `transition-property`, `counter-reset`
            for (const [css, errors] of [
                ["a{font-family:none}", 0],
                ["a{grid-row-start:none}", 0],
                ["a{transition-property:none}", 0],
                ["a{transition-property:none,a}", 1],
                ["a{counter-reset:none 1}", 1],
            ]) {
                const result = await transform(css, { validation: true, beautify: false });

                expect(result.errors.length, css).equals(errors);
            }
        });

        it("file validation #21", function () {
            const url = new URL(dirname(import.meta.url) + "/../../files/css/full.css");
            return transform(
                `@import '${url.pathname.replace(root.pathname, "")}';
`,
                { validation: true, resolveImport: true },
                // `grid-row-start: none` is valid: `none` is an identifier, <grid-line> does not list it
            ).then((result) => expect(result.errors.length).equals(1));
        });

        it("file validation #22", function () {
            const url = new URL(dirname(import.meta.url) + "/../../files/css/bootstrap.css");
            return transform(
                `@import '${url.pathname.replace(root.pathname, "")}';
`,
                {
                    validation: true,
                    resolveImport: true,
                },
            ).then((result) => expect(result.errors.length).equals(0));
        });

        it("file validation #23", function () {
            const url = new URL(dirname(import.meta.url) + "/../../files/css/bootstrap-4.css");
            // webref does not define -ms-user-select: its mdn-data definition (none | element | text) is extended with
            // `auto` by the local patch, `-ms-user-select: auto` is valid
            return transform(
                `@import '${url.pathname.replace(root.pathname, "")}';
`,
                {
                    validation: true,
                    resolveImport: true,
                },
            ).then((result) => expect(result.errors.length).equals(0));
        });

        it("file validation #24", function () {
            const url = new URL(dirname(import.meta.url) + "/../../files/css/bootstrap-5.css");
            return transform(
                `@import '${url.pathname.replace(root.pathname, "")}';
`,
                {
                    validation: true,
                    resolveImport: true,
                },
            ).then((result) => expect(result.errors.length).equals(0));
        });

        it("file validation #25", function () {
            const url = new URL(dirname(import.meta.url) + "/../../files/css/tailwind.css");
            // webref does not define -ms-user-select: its mdn-data definition (none | element | text) is extended with
            // `auto` by the local patch, `-ms-user-select: all` is invalid
            return transform(
                `@import '${url.pathname.replace(root.pathname, "")}';
`,
                {
                    validation: true,
                    resolveImport: true,
                },
            ).then((result) => expect(result.errors.length).equals(15));
        });

        it("file validation #26", function () {
            const url = new URL(dirname(import.meta.url) + "/../../files/css/tailwind-2.0.4.css");

            return transform(
                `@import '${url.pathname.replace(root.pathname, "")}';
`,
                {
                    validation: true,
                    resolveImport: true,
                },
            ).then((result) => expect(result.errors.length).equals(12));
        });

        it("file validation #27", function () {
            const url = new URL(dirname(import.meta.url) + "/../../files/css/github-markdown.css");

            return transform(
                `@import '${url.pathname.replace(root.pathname, "")}';
`,
                {
                    validation: true,
                    resolveImport: true,
                },
            ).then((result) => expect(result.errors.length).equals(1));
        });

        it("selector validation #28", function () {
            return transform(
                `
  .markdown-body .highlight pre:has(
  >.zeroclipboard-container,
  ~.zeroclipboard-container,

    +.zeroclipboard-container
   ) {
  min-height: 52px;
}
`,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code)
                    .equals(`.markdown-body .highlight pre:has(>.zeroclipboard-container,~.zeroclipboard-container,+.zeroclipboard-container) {
 min-height: 52px
}`),
            );
        });

        it("selector validation #29", function () {
            return transform(
                `
@document url(https://www.example.com/) {
 h1 {
  color: green
 }
}
`,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@document url(https://www.example.com/) {
 h1 {
  color: green
 }
}`),
            );
        });

        it("selector validation #30", function () {
            return transform(
                `

.pure-table-bordered tbody > tr:last-child > td {
    border-bottom-width: 0;
    border-top-width: 0;
    border-left-width: 0;
    border-right-width: 0;
    border-color: #34edc7;
    border-style: medium;
}
`,
                {
                    beautify: true,
                    validation: true,
                    lenient: false,
                },
            ).then((result) =>
                // `border-style: medium` is not valid: it is dropped (lenient: false)
                expect(result.code).equals(`.pure-table-bordered tbody>tr:last-child>td {
 border-width: 0;
 border-color: #34edc7
}`),
            );
        });

        it("selector validation #31", function () {
            return transform(
                `

.pure-table-bordered tbody > tr:last-child > td {
    border-bottom-width: 0;
    border-top-width: 0;
    border-left-width: 0;
    border-right-width: 0;
    border-color: #34edc7;
    border-style: groove;
}
`,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`.pure-table-bordered tbody>tr:last-child>td {
 border: #34edc7 groove 0
}`),
            );
        });

        it("validation status override #32", function () {
            const options = {
                beautify: true,
                validation: true,
                visitor: {
                    AtRule: (arena, id) => {
                        // the object view reads and writes the arena
                        const node = arena.toObject(id);

                        if (node.state == EnumAstNodeStatus.Invalid) {
                            node.state = EnumAstNodeStatus.ValidationFailed;
                        }
                    },
                },
            };

            return transform(
                `

@supports 1 {

    .foo {

            height: calc(100px * 2/ 15);
            height: 'new';
            height: auto;
    }
}
`,
                options,
            ).then((result) =>
                // the at-rule is preserved by the visitor, the declaration that is not valid is dropped
                expect(result.code).equals(`@supports 1 {
 .foo {
  height: auto
 }
}`),
            );
        });

        it("ampersand in any order #33", function () {
            // `<'box-shadow-color'>? && [ <length>{2} ... ] && <'box-shadow-position'>?`
            return transform(`.a{box-shadow:inset 0 0 0 1px red}.b{box-shadow:red 0 0}.c{box-shadow:0 0 red inset}`, {
                validation: true,
            }).then((result) => expect(result.errors.length).equals(0));
        });

        it("unconsumed tokens #34", function () {
            return transform(`.a{color:red blue}.b{width:10px 20px}`, {
                validation: true,
            }).then((result) => expect(result.errors.length).equals(2));
        });

        it("unicode range #35", function () {
            return transform(
                `@font-face{font-family:x;unicode-range:U+0025-00FF,U+4??,u+1e00!important}u+a,p{color:red}`,
                {
                    validation: true,
                },
            ).then((result) => {
                expect(result.errors.length).equals(0);
                expect(result.code).equals(
                    `@font-face{font-family:x;unicode-range:U+0025-00FF,U+4??,u+1e00!important}u+a,p{color:red}`,
                );
            });
        });

        it("numbers and units #36", function () {
            return transform(`.a{line-height:1.5e2!important;voice-volume:6DB;width:2q;margin:8px 0 0!important}`, {
                validation: true,
            }).then((result) => {
                expect(result.errors.length).equals(0);
                expect(result.code).equals(
                    `.a{line-height:150!important;voice-volume:6dB;width:2Q;margin:8px 0 0!important}`,
                );
            });
        });

        it("media feature length 0 #37", function () {
            return transform(`@when media(width>0){.a{color:red}}`, {
                validation: true,
            }).then((result) => expect(result.errors.length).equals(0));
        });

        it("vendor prefixed alias is not renamed #38", function () {
            return transform(
                `.a{-webkit-transform:none;transform:none;-webkit-filter:none;filter:none;-webkit-box-sizing:border-box}`,
                {
                    validation: true,
                },
            ).then((result) => {
                expect(result.errors.length).equals(0);
                expect(result.code).equals(
                    `.a{-webkit-transform:none;transform:none;-webkit-filter:none;filter:none;-webkit-box-sizing:border-box}`,
                );
            });
        });

        it("vendor prefixed alias is not renamed with minify false #44", function () {
            // animate.css: 738 vendor prefixed aliases (-webkit-transform, -webkit-animation-name, ...)
            return transform(`.a{-webkit-transform:none;transform:none;-webkit-animation-name:a;animation-name:a}`, {
                minify: false,
                beautify: false,
                features: Features.DEFAULT,
                removeComments: true,
                convertColor: true,
            }).then((result) =>
                expect(result.code).equals(
                    `.a{-webkit-transform:none;transform:none;-webkit-animation-name:a;animation-name:a}`,
                ),
            );
        });

        it("vendor prefixed aliases of animate.css are not renamed #45", function () {
            const url = new URL(dirname(import.meta.url) + "/../../files/css/animate.css");
            // the 738 vendor prefixed aliases are kept: renaming them would remove 738 * 8 bytes (68171 bytes)
            return transform(
                `@import '${url.pathname.replace(root.pathname, "")}';
`,
                {
                    resolveImport: true,
                    minify: false,
                    beautify: false,
                    features: Features.DEFAULT,
                    removeComments: true,
                    convertColor: true,
                },
            ).then((result) => {
                expect(new TextEncoder().encode(result.code).length).equals(74075);
                expect(result.code.match(/-webkit-transform:/g).length).equals(500);
            });
        });

        it("vendor prefixed alias uses the syntax of the standard property #39", function () {
            // -webkit-mask-box-image-width is an alias of mask-border-width
            return Promise.all([
                transform(`.a{-webkit-mask-box-image-width:10px;-webkit-mask-box-image-repeat:round stretch}`, {
                    validation: true,
                }),
                transform(`.a{-webkit-mask-box-image-width:red}`, { validation: true }),
                transform(`.a{-webkit-align-content:foo}`, { validation: true }),
            ]).then(([valid, invalidWidth, invalidAlign]) => {
                expect(valid.errors.length).equals(0);
                expect(valid.code).equals(
                    `.a{-webkit-mask-box-image-width:10px;-webkit-mask-box-image-repeat:round stretch}`,
                );
                expect(invalidWidth.errors.length).equals(1);
                expect(invalidAlign.errors.length).equals(1);
            });
        });

        it("vendor prefixed alias with a legacy syntax #40", function () {
            // the legacy values extend the syntax of the standard property
            return Promise.all([
                transform(
                    `.a{-webkit-mask-clip:border;-webkit-mask-composite:xor;-webkit-background-clip:text;-webkit-appearance:textfield}`,
                    { validation: true },
                ),
                transform(`.a{-webkit-mask-clip:no-clip;-webkit-mask-composite:exclude;-webkit-appearance:auto}`, {
                    validation: true,
                }),
                transform(`.a{mask-clip:border}`, { validation: true }),
                transform(`.a{-webkit-appearance:foo}`, { validation: true }),
            ]).then(([legacy, standard, standardProperty, invalid]) => {
                expect(legacy.errors.length).equals(0);
                expect(legacy.code).equals(
                    `.a{-webkit-mask-clip:border;-webkit-mask-composite:xor;-webkit-background-clip:text;-webkit-appearance:textfield}`,
                );
                expect(standard.errors.length).equals(0);
                // the legacy values are not accepted by the standard property
                expect(standardProperty.errors.length).equals(1);
                expect(invalid.errors.length).equals(1);
            });
        });

        it("non standard property not defined by webref keeps its mdn-data definition #42", function () {
            return transform(
                `.a{-webkit-box-orient:vertical;-webkit-tap-highlight-color:#0000;-webkit-overflow-scrolling:touch;-ms-scroll-chaining:none}.b::-webkit-slider-thumb{font-smooth:auto}`,
                {
                    validation: "all",
                    lenient: false,
                },
            ).then((result) => {
                expect(result.errors.length).equals(0);
                expect(result.code).equals(
                    `.a{-webkit-box-orient:vertical;-webkit-tap-highlight-color:#0000;-webkit-overflow-scrolling:touch;-ms-scroll-chaining:none}.b::-webkit-slider-thumb{font-smooth:auto}`,
                );
            });
        });

        it("removePrefix renames the 2009 flexbox properties #43", function () {
            return transform(
                `.a{-webkit-box-orient:horizontal;-webkit-box-direction:normal;-webkit-font-smoothing:antialiased}`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                },
            ).then((result) => expect(result.code).equals(`.a{flex-direction:row;font-smooth:antialiased}`));
        });

        it("legacy name alias that is not vendor prefixed is renamed #41", function () {
            return transform(`.a{word-wrap:break-word}.b{grid-gap:10px}`, {
                validation: true,
            }).then((result) => {
                expect(result.errors.length).equals(0);
                expect(result.code).equals(`.a{overflow-wrap:break-word}.b{gap:10px}`);
            });
        });
    });

    describe("attr()", function () {
        it("attr() token type #1", function () {
            const arena = new AstArena();
            const [token] = parseString(arena, "ATTR(data-x type(<length>), 1px)").tokens;

            expect(arena.dataTypes[token]).equals(EnumToken.AttrFunctionTokenType);
            expect(arena.resolveString(arena.stringValue[token])).equals("attr");
        });

        it("attr() is substituted by any value #2", async function () {
            // the arguments of attr() are validated, then attr() is matched like var()
            for (const [css, errors] of [
                [".a{width:attr(data-w type(<length>))}", []],
                [".a{width:attr(data-w type(<length>),10px)}", []],
                [".a{margin:attr(data-m type(<length>)) 1px}", []],
                [".a{color:attr(data-c type(<color>))}", []],
                [".a{content:attr(data-x)}", []],
                [".a{content:attr()}", ["could not match syntax"]],
                [".a{width:attr(1px)}", ["could not match syntax"]],
            ]) {
                const result = await transform(css, { validation: true, lenient: false });

                expect(
                    result.errors.map((error) => error.message),
                    css,
                ).deep.equals(errors);
                // the declarations that are not valid are dropped
                expect(result.code, css).equals(errors.length === 0 ? css : "");
            }
        });
    });

    describe("basic shapes", function () {
        it("the radii of circle() and ellipse() are the radii of CSS Shapes #1", async function () {
            for (const [css, errors] of [
                [".a{clip-path:circle(50%)}", []],
                [".a{clip-path:circle(10px at 0 0)}", []],
                [".a{clip-path:circle(closest-side at left)}", []],
                [".a{clip-path:circle()}", []],
                [".a{clip-path:ellipse(closest-side farthest-side)}", []],
                [".a{clip-path:ellipse(10px 50%)}", []],
                [".a{clip-path:ellipse(50% closest-side at left)}", []],
                [".a{shape-outside:circle(50%) margin-box}", []],
                [".a{offset-path:circle(50%) border-box}", []],
                [".a{clip-path:circle(-10px)}", ["could not match syntax"]],
                [".a{clip-path:circle(10px 20px)}", ["could not match syntax"]],
                [".a{clip-path:ellipse(1px 2px 3px)}", ["could not match syntax"]],
            ]) {
                const result = await transform(css, {
                    validation: true,
                    lenient: false,
                    minify: false,
                    beautify: false,
                });

                expect(
                    result.errors.map((error) => error.message),
                    css,
                ).deep.equals(errors);
            }
        });
    });

    describe("declarations that are not valid", function () {
        const css = ".a{margin: 1px; margin: foo(1); margin-top: 2px}";

        it("a declaration that is not valid is dropped when the declarations are validated #1", async function () {
            // lenient: false, the declaration is dropped. lenient: true (the default), it is preserved
            // (`EnumAstNodeStatus.ValidationFailed`) like when the declarations are not validated. the error is reported
            // in both modes
            for (const [options, expected] of [
                [{ validation: true, lenient: false }, ".a{margin:2px 1px 1px}"],
                [{ validation: true }, ".a{margin:1px;margin:foo(1);margin-top:2px}"],
            ]) {
                const result = await transform(css, { beautify: false, ...options });

                expect(result.code, JSON.stringify(options)).equals(expected);
                expect(result.errors.map((error) => [error.action, error.message])).deep.equals([
                    ["drop", "could not match syntax"],
                ]);
            }

            expect(
                (await transform(css, { validation: true, lenient: false, minify: false, beautify: false })).code,
            ).equals(".a{margin:1px;margin-top:2px}");
            expect((await transform(css, { validation: true, minify: false, beautify: false })).code).equals(
                ".a{margin:1px;margin:foo(1);margin-top:2px}",
            );
        });

        it("a declaration that is not valid is kept when the declarations are not validated #2", async function () {
            // the declarations of the group that follow it are not moved before it
            for (const options of [{}, { validation: false }]) {
                expect((await transform(css, { beautify: false, ...options })).code, JSON.stringify(options)).equals(
                    ".a{margin:1px;margin:foo(1);margin-top:2px}",
                );
            }
        });

        it("a visitor preserves a declaration that is not valid #3", async function () {
            const result = await transform(css, {
                beautify: false,
                validation: true,
                visitor: {
                    Declaration: (arena, id) => {
                        const node = arena.toObject(id);

                        if (node.state == EnumAstNodeStatus.Invalid) {
                            node.state = EnumAstNodeStatus.ValidationFailed;
                        }
                    },
                },
            });

            expect(result.code).equals(".a{margin:1px;margin:foo(1);margin-top:2px}");
        });

        it("the errors point to the token that is not valid, with its location #5", async function () {
            // the css, the text at the location of each error: the error node starts there
            for (const [css, expected] of [
                // the arguments of a color are checked when it is parsed: one error
                [".a{color:hsl(from red h s l / max(alpha, 50%))}", ["50%"]],
                [".a{color:lch(from red l c min(h,10deg))}", ["10deg"]],
                [".a{color:lch(from red calc(l + 10% * 2) c h)}", ["10%"]],
                [".a{color:rgb(10px 0 0)}", ["10px"]],
                [".a{color:rgb(1 2 3 4)}", ["4"]],
                [".a{color:rgb(1 2 3 / 4 5)}", ["5"]],
                [".a{color:lab(1, 2, 3)}", [","]],
                [".a{color:color-mix(in srgb, red, 10px)}", ["10px"]],
                // the color and the color that contains it
                [".a{color:color-mix(in srgb, red, rgb(1 2 3 4))}", ["4", "4"]],
                // a missing argument: the color
                [".a{color:rgb(1 2)}", ["rgb(1 2)"]],
                [".a{width:red}", ["red"]],
                [".a{width:calc(1px + 2deg)}", ["2deg"]],
                [".a{width:min(1px, 2deg)}", ["2deg"]],
                [".a{width:calc(1px * 2px)}", ["2px"]],
                [".a{width:calc((1px + 2deg) * 2)}", ["2deg"]],
                [".a{transition:1s foo bar}", ["bar"]],
                ["@keyframes a b{}", ["b"]],
                // the same declaration validated again: the cached errors point to the tokens of the second declaration
                [".s{width:calc(1px + 2deg)}.m{width:calc(1px + 2deg)}", ["2deg)}.m", "2deg)}"]],
            ]) {
                const result = await transform(css, { validation: true, lenient: false, beautify: false });

                expect(
                    result.errors.map((error) => {
                        expect(error.location, `${css}: ${error.message}`).not.equals(undefined);
                        expect(typeof error.node, `${css}: ${error.message}`).equals("number");
                        // the node starts at the location
                        expect(result.arena.getSpanStart(error.node) + 1, `${css}: ${error.message}`).equals(
                            error.location[2],
                        );

                        return css.slice(error.location[2] - 1);
                    }),
                    css,
                ).satisfies(
                    (texts) =>
                        texts.length === expected.length && texts.every((text, i) => text.startsWith(expected[i])),
                );
            }
        });

        it("<any-value> is a sequence of tokens #4", async function () {
            for (const [css, errors] of [
                // the legacy Microsoft filters: `<-ms-filter-function-legacy>`
                [".a{filter:alpha(opacity=75)}", []],
                [".a{filter:alpha(opacity=50)blur(2px)}", []],
                [".a{filter:foo(1px 2px,#000)}", []],
                [".a{content:attr(data-x type(<length>),1px 2px)}", []],
                // a color function is not a color of another property
                [".a{color:alpha(opacity=50)}", ["could not match syntax", "invalid color"]],
                [".a{color:hsl(from red h calc(s + 10%) l)}", ["incompatible types in math function in hsl()"]],
                [".a{color:lch(from red l c min(h,10deg))}", ["incompatible types in math function in lch()"]],
                [".a{color:lch(from red l c calc(h + 10deg))}", ["incompatible types in math function in lch()"]],
                [".a{color:lch(from red calc(l + 10%) c h)}", ["incompatible types in math function in lch()"]],
            ]) {
                const result = await transform(css, { validation: true, lenient: false, beautify: false });

                expect(
                    result.errors.map((error) => error.message),
                    css,
                ).deep.equals(errors);
                expect(result.code, css).equals(errors.length === 0 ? css : "");
            }
        });

        it("-ms-user-select accepts auto #5", async function () {
            for (const [css, errors] of [
                [".a{-ms-user-select:auto}", []],
                [".a{-ms-user-select:element}", []],
                [".a{-ms-user-select:all}", ["could not match syntax"]],
            ]) {
                const result = await transform(css, { validation: true, beautify: false });

                expect(
                    result.errors.map((error) => error.message),
                    css,
                ).deep.equals(errors);
            }
        });
    });

    describe("validation and lenient options", function () {
        // [css, options, expected code, expected errors]
        const cases = [
            // validation: the nodes that fail the syntax validation are kept (ValidationFailed, lenient: true) or dropped
            // (Invalid, lenient: false)
            [".a{border-style:medium;color:red}", {}, ".a{border-style:medium;color:red}", []],
            [
                ".a{border-style:medium;color:red}",
                { validation: false, lenient: false },
                ".a{border-style:medium;color:red}",
                [],
            ],
            [
                ".a{border-style:medium;color:red}",
                { validation: true },
                ".a{border-style:medium;color:red}",
                ["drop:could not match syntax"],
            ],
            [
                ".a{border-style:medium;color:red}",
                { validation: true, lenient: false },
                ".a{color:red}",
                ["drop:could not match syntax"],
            ],
            [
                "@page{margin:foo(1);size:A4}",
                { validation: true },
                "@page{margin:foo(1);size:A4}",
                ["drop:could not match syntax"],
            ],
            [
                "@page{margin:foo(1);size:A4}",
                { validation: true, lenient: false },
                "@page{size:A4}",
                ["drop:could not match syntax"],
            ],
            // the declarations of a shorthand are always validated: a declaration that is not valid is not merged
            [".a{margin-top:foo(1);margin:0}", {}, ".a{margin-top:foo(1);margin:0}", []],
            // lenient: the unknown declarations and at-rules are kept, or rejected
            [".a{foo:#333;color:red}", {}, ".a{foo:#333;color:red}", []],
            [".a{foo:#333;color:red}", { validation: true }, ".a{foo:#333;color:red}", []],
            [".a{foo:#333;color:red}", { lenient: false }, ".a{color:red}", ["drop:unknown declaration"]],
            [
                ".a{foo:#333;color:red}",
                { validation: true, lenient: false },
                ".a{color:red}",
                ["drop:unknown declaration"],
            ],
            [
                "@font-face{font-family:a;foo:bar;src:url(a.woff)}",
                { lenient: false },
                "@font-face{font-family:a;src:url(a.woff)}",
                ["drop:unknown declaration"],
            ],
            [
                "@unknown {}",
                { features: Features.DEFAULT & ~Features.REMOVE_EMPTY_RULES },
                "@unknown{}",
                ["ignore:unknown at-rule"],
            ],
            ["@unknown foo;.a{color:red}", {}, "@unknown foo;.a{color:red}", ["ignore:unknown at-rule"]],
            ["@unknown { .a{color:red} }", {}, "@unknown{.a{color:red}}", ["ignore:unknown at-rule"]],
            ["@unknown { .a{color:red} }.b{color:red}", { lenient: false }, ".b{color:red}", ["drop:unknown at-rule"]],
            // a function that is not a color function is not a <color>: `color: foo(1)` fails the validation
            [".s{color:#321;color:foo(1)}", { minify: false }, ".s{color:#321;color:foo(1)}", []],
            [
                ".s{color:#321;color:foo(1)}",
                { validation: true, minify: false },
                ".s{color:#321;color:foo(1)}",
                ["drop:could not match syntax"],
            ],
            [
                ".s{color:#321;color:foo(1)}",
                { validation: true, minify: false, lenient: false },
                ".s{color:#321}",
                ["drop:could not match syntax"],
            ],
            [".s{color:foo(1)}", { validation: true }, ".s{color:foo(1)}", ["drop:could not match syntax"]],
            [".s{color:foo(1)}", { validation: true, lenient: false }, "", ["drop:could not match syntax"]],
            [
                ".s{background-color:foo(1);color:red}",
                { validation: true },
                ".s{background-color:foo(1);color:red}",
                ["drop:could not match syntax"],
            ],
            [
                ".s{background-color:foo(1);color:red}",
                { validation: true, lenient: false },
                ".s{color:red}",
                ["drop:could not match syntax"],
            ],
            // the color functions and the substituted functions are colors
            [".s{color:rgb(1 2 3)}", { validation: true }, ".s{color:#010203}", []],
            [".s{color:RGB(1 2 3)}", { validation: true }, ".s{color:#010203}", []],
            [".s{color:color-mix(in srgb,red,blue)}", { validation: true }, ".s{color:purple}", []],
            [".s{color:light-dark(red,blue)}", { validation: true }, ".s{color:light-dark(red,blue)}", []],
            [".s{color:ictcp(.5 .1 .2)}", { validation: true }, ".s{color:ictcp(.5 .1 .2)}", []],
            [".s{color:var(--a)}", { validation: true }, ".s{color:var(--a)}", []],
            [".s{color:--foo(1)}", { validation: true }, ".s{color:--foo(1)}", []],
            // a declaration that fails the validation never replaces a valid declaration
            [".s{color:#321;color:foo(1)}", {}, ".s{color:#321;color:foo(1)}", []],
            [
                ".s{color:#321;color:foo(1)}",
                { validation: true },
                ".s{color:#321;color:foo(1)}",
                ["drop:could not match syntax"],
            ],
            [
                ".s{color:#321;color:foo(1)}",
                { validation: true, lenient: false },
                ".s{color:#321}",
                ["drop:could not match syntax"],
            ],
            [
                ".s{color:#321;color:foo(1)}",
                { features: Features.DEFAULT & ~Features.COMPUTE_SHORTHAND },
                ".s{color:#321;color:foo(1)}",
                [],
            ],
            [
                ".s{color:#321!important;color:foo(1)!important}",
                {},
                ".s{color:#321!important;color:foo(1)!important}",
                [],
            ],
            [".s{color:#321}.s{color:foo(1)}", {}, ".s{color:#321;color:foo(1)}", []],
            [
                ".s{color:#321}.s{color:foo(1)}",
                { validation: true },
                ".s{color:#321;color:foo(1)}",
                ["drop:could not match syntax"],
            ],
            [
                ".s{color:#321}.s{color:foo(1)}",
                { validation: true, lenient: false },
                ".s{color:#321}",
                ["drop:could not match syntax"],
            ],
            // a malformed declaration is dropped, whatever the options
            [".a{color:rgb(1 2 3;width:1px}", {}, "", ["drop:unbalanced token"]],
            [
                ".a{color:rgb(1 2 3;width:1px}",
                { validation: true },
                "",
                ["drop:could not match syntax", "drop:unbalanced token"],
            ],
            [
                ".a{color:foo(1 2 3}.b{color:red}",
                { validation: true, lenient: false },
                ".b{color:red}",
                ["drop:could not match syntax", "drop:unbalanced token"],
            ],
            // pseudo classes and pseudo elements: the rules whose selector contains an unknown pseudo are kept in lenient
            // mode, they are rejected otherwise, whatever the value of `validation`
            [".s,b:foo{color:red}", {}, ".s,b:foo{color:red}", []],
            [".s,b:foo{color:red}", { validation: true }, ".s,b:foo{color:red}", []],
            [".s,b:foo{color:red}", { lenient: false }, "", ["drop:unknown pseudo-class"]],
            [".s,b:foo{color:red}", { validation: true, lenient: false }, "", ["drop:unknown pseudo-class"]],
            ["b::foo{color:red}", {}, "b::foo{color:red}", []],
            ["b::foo{color:red}", { lenient: false }, "", ["drop:unknown pseudo-element"]],
            ["b:foo(1){color:red}", {}, "b:foo(1){color:red}", []],
            ["b:foo(1){color:red}", { validation: true }, "b:foo(1){color:red}", []],
            ["b:foo(a(b) (c)){color:red}", {}, "b:foo(a(b) (c)){color:red}", []],
            ["b::foo(x){color:red}", { lenient: false }, "", ["drop:unknown pseudo-element"]],
            [":not(a:foo){color:red}", {}, ":not(a:foo){color:red}", []],
            [":not(a:foo){color:red}", { lenient: false }, "", ["drop:unknown pseudo-class"]],
            [":is(a:foo,b){color:red}", { lenient: false }, "", ["drop:unknown pseudo-class"]],
            [".a{&:foo{color:red}}.b{color:red}", { lenient: false }, ".b{color:red}", ["drop:unknown pseudo-class"]],
            // the known pseudos, the vendor prefixed pseudos of a known pseudo and the aliases are kept
            [
                "a:HOVER,a::before,a:before,a:nth-child(2n+1){color:red}",
                { lenient: false },
                "a{&:hover,&:before,&:nth-child(odd){color:red}}",
                [],
            ],
            ["p::-moz-selection{color:red}", { lenient: false }, "p::-moz-selection{color:red}", []],
            [
                "input:-ms-input-placeholder{color:red}",
                { lenient: false },
                "input:-ms-input-placeholder{color:red}",
                [],
            ],
            [
                "p::-webkit-input-placeholder{color:red}",
                { lenient: false },
                "p::-webkit-input-placeholder{color:red}",
                [],
            ],
            ["::part(x),:host(.a),:host{color:red}", { lenient: false }, "::part(x),:host(.a),:host{color:red}", []],
            ["p::-webkit-scrollbar{width:0}", {}, "p::-webkit-scrollbar{width:0}", []],
            ["p::-webkit-scrollbar{width:0}", { lenient: false }, "", ["drop:unknown pseudo-element"]],
            // a known pseudo written in a form that is not defined is invalid: always dropped
            ["a:hover(){color:red}", {}, "", ["drop:unexpected arguments: :hover is not a pseudo function"]],
            ["a:not{color:red}", {}, "", ["drop:missing arguments: :not() is a pseudo function"]],
            ["a:foo:hover(){color:red}", {}, "", ["drop:unexpected arguments: :hover is not a pseudo function"]],
            // a malformed selector is dropped, whatever the options
            [".a:{color:red}.b{color:red}", {}, ".b{color:red}", ["drop:Unsupported selector token ColonTokenType"]],
            ["a (){color:red}.b{color:red}", {}, ".b{color:red}", ["drop:Unexpected token StartParensTokenType"]],
            // a rule whose selector contains an unknown pseudo is not merged with another rule: a browser that does not
            // support the pseudo drops the whole selector list
            [".a{color:red}b:foo{color:red}", {}, ".a{color:red}b:foo{color:red}", []],
            ["b:foo{color:red}.a{color:red;width:1px}", {}, "b:foo{color:red}.a{color:red;width:1px}", []],
            [".a{&b:foo{color:red}&c{color:red}}", {}, ".a{&b:foo{color:red}&c{color:red}}", []],
            [".a{color:red}b::selection{color:red}", {}, ".a,b::selection{color:red}", []],
            // a valid declaration replaces the declarations of the same property that precede it, valid or not: they are
            // removed from the last to the first, the declarations that precede the last valid declaration are not
            // validated. the declarations that follow it are kept
            [".a{width:2px;width:foo(1);width:1vh;width:bar}", {}, ".a{width:1vh;width:bar}", []],
            [
                ".a{width:2px;width:foo(1);width:1vh;width:bar}",
                { validation: true },
                ".a{width:1vh;width:bar}",
                ["drop:could not match syntax", "drop:could not match syntax"],
            ],
            [
                ".a{width:2px;width:foo(1);width:1vh;width:bar}",
                { validation: true, lenient: false },
                ".a{width:1vh}",
                ["drop:could not match syntax", "drop:could not match syntax"],
            ],
            [
                ".a{width:2px;width:foo(1);width:1vh;width:bar}",
                { features: Features.DEFAULT & ~Features.REMOVE_DUPLICATE_DECLARATIONS },
                ".a{width:2px;width:foo(1);width:1vh;width:bar}",
                [],
            ],
            [
                ".a{width:2px;width:foo(1);width:1vh;width:bar}",
                { removeDuplicateDeclarations: "width" },
                ".a{width:2px;width:foo(1);width:1vh;width:bar}",
                [],
            ],
            [
                ".a{width:2px;width:foo(1);width:1vh;width:bar}",
                { features: Features.DEFAULT & ~Features.COMPUTE_SHORTHAND },
                ".a{width:2px;width:foo(1);width:1vh;width:bar}",
                [],
            ],
            [".a{WIDTH:foo(1);width:1px}", {}, ".a{width:1px}", []],
            // an !important declaration is replaced by a valid !important declaration only
            [".a{width:foo(1)!important;width:1px}", {}, ".a{width:foo(1)!important;width:1px}", []],
            [".a{width:foo(1)!important;width:1px!important}", {}, ".a{width:1px!important}", []],
            [".a{width:1px;width:foo(1)!important;width:2px}", {}, ".a{width:foo(1)!important;width:2px}", []],
            [".a{top:-100%;left:0;top:0!important}", {}, ".a{left:0;top:0!important}", []],
            // the custom properties and the unknown declarations are not removed
            [".a{--x:1;--x:foo(1)}", {}, ".a{--x:1;--x:foo(1)}", []],
            [".a{foo:1;foo:2}", {}, ".a{foo:1;foo:2}", []],
            // the custom properties are never dropped, whatever the values of validation and lenient: their value is any
            // value, a block included
            [".a{--w:{a:b};color:red}", { validation: true, lenient: false }, ".a{--w:{a:b};color:red}", []],
            [
                ".a{--w: {a:b; c: d};--v:x{y}z;--e:{}}",
                { validation: true, lenient: false },
                ".a{--w:{a:b;c:d};--v:x{y}z;--e:{}}",
                [],
            ],
            [".a{& .b{--w:{a:{b}}}}", { validation: true, lenient: false }, ".a{& .b{--w:{a:{b}}}}", []],
            [".a{--w:hover{color:red}}", { lenient: false }, ".a{--w:hover{color:red}}", []],
            [".a{--x:foo:bar;color:red}", { validation: true, lenient: false }, ".a{--x:foo:bar;color:red}", []],
            // a malformed calc() expression is always dropped, a custom property included
            [
                ".a{--x:calc(1px +);color:red}",
                { validation: true, lenient: false },
                ".a{color:red}",
                ["drop:malformed calc() expression"],
            ],
            [".a{--x:calc(1px + (2px *));color:red}", {}, ".a{color:red}", ["drop:malformed calc() expression"]],
            [".a{--x:calc( + );color:red}", { lenient: true }, ".a{color:red}", ["drop:malformed calc() expression"]],
            [".a{--x:calc(1px var(--op) 2px)}", {}, ".a{--x:calc(1px var(--op) 2px)}", []],
            [
                ".a{--x:rgb(300 0 0 / 2 3);--y:;--z:!important}",
                { validation: true, lenient: false },
                ".a{--x:rgb(300 0 0 / 2 3);--y:;--z:!important}",
                [],
            ],
            // a malformed calc() expression: the declaration is dropped whatever the values of validation and lenient,
            // it does not throw
            [".a{width:calc(1px +);color:red}", {}, ".a{color:red}", ["drop:malformed calc() expression"]],
            [".a{width:1px;width:calc(1px * )}", {}, ".a{width:1px}", ["drop:malformed calc() expression"]],
            [
                ".a{width:calc(1px *);color:red}",
                { validation: true, lenient: true },
                ".a{color:red}",
                ["drop:malformed calc() expression"],
            ],
            [
                ".a{width:calc( / 1px);color:red}",
                { lenient: true },
                ".a{color:red}",
                ["drop:malformed calc() expression"],
            ],
            [
                ".a{width:calc( + );color:red}",
                { lenient: false },
                ".a{color:red}",
                ["drop:malformed calc() expression"],
            ],
            [".a{width:calc( - 1px);color:red}", {}, ".a{color:red}", ["drop:malformed calc() expression"]],
            [".a{width:calc(1px + + 2px);color:red}", {}, ".a{color:red}", ["drop:malformed calc() expression"]],
            [".a{width:calc(1px 2px)}", {}, "", ["drop:malformed calc() expression"]],
            [".a{width:calc(1px + (2px *))}", {}, "", ["drop:malformed calc() expression"]],
            [".a{foo:calc(1px +);color:red}", {}, ".a{color:red}", ["drop:malformed calc() expression"]],
            // a unary plus is malformed, like a unary minus. a signed number is an operand: `calc( +1px)`
            [".a{width:calc( + 1px)}", {}, "", ["drop:malformed calc() expression"]],
            [".a{width:calc( + 1px)}", { validation: true, lenient: false }, "", ["drop:malformed calc() expression"]],
            [".a{width:calc( + 1px + 2px)}", { validation: true }, "", ["drop:malformed calc() expression"]],
            [".a{width:calc(2px * ( + 3))}", { validation: true }, "", ["drop:malformed calc() expression"]],
            [".a{--x:calc( + 1px)}", {}, "", ["drop:malformed calc() expression"]],
            [
                "@media (width > calc( + 10px)){.a{color:red}}",
                {},
                "",
                ["drop:malformed calc() expression", "drop:could not match syntax"],
            ],
            ["@container (width > calc(1px +)){.a{color:red}}", {}, "", ["drop:malformed calc() expression"]],
            ["@container (width > calc(1px 2px)){.a{color:red}}", {}, "", ["drop:malformed calc() expression"]],
            [
                "@container (width > calc((1px + 2px) * 2)){.a{color:red}}",
                {},
                "@container (width>6px){.a{color:red}}",
                [],
            ],
            [".a{width:calc(1px var(--op) 2px)}", {}, ".a{width:calc(1px var(--op) 2px)}", []],
            [".a{width:calc( +1px)}", {}, ".a{width:1px}", []],
            [".a{width:calc(2px * (+3))}", { validation: true }, ".a{width:6px}", []],
            // a substituted function may complete the expression
            [".a{width:calc(1px var(--op) 2px)}", {}, ".a{width:calc(1px var(--op) 2px)}", []],
            [".a{width:calc((1px + 2px) * 3)}", {}, ".a{width:9px}", []],
            // the comments are not operands
            [".a{width:calc(1px /* c */ + 2px)}", {}, ".a{width:3px}", []],
            [".a{width:calc(/* a */ 1px + /* b */ 2px /* c */)}", {}, ".a{width:3px}", []],
            [".a{width:calc(1px /* c */ 2px)}", {}, "", ["drop:malformed calc() expression"]],
            // the vendor prefixed pseudos defined by the syntaxes (scripts/local-patch.json)
            [
                "input::-webkit-search-decoration,a:-moz-focusring,input::-webkit-outer-spin-button,summary::-webkit-details-marker{color:red}",
                { lenient: false },
                "input::-webkit-search-decoration,a:-moz-focusring,input::-webkit-outer-spin-button,summary::-webkit-details-marker{color:red}",
                [],
            ],
            // a dimension whose unit is not known is handled like an unknown pseudo: the declaration is preserved in lenient
            // mode, whatever the value of validation, it is rejected otherwise
            [".a{width:10foo;color:red}", {}, ".a{width:10foo;color:red}", []],
            [".a{width:10foo;color:red}", { validation: true }, ".a{width:10foo;color:red}", []],
            [".a{width:10foo;color:red}", { lenient: false }, ".a{color:red}", ["drop:unknown unit"]],
            [".a{width:10foo;color:red}", { validation: true, lenient: false }, ".a{color:red}", ["drop:unknown unit"]],
            [
                ".a{width:calc(10foo + 1px);margin:1px 2foo;transition:1s 2foo}",
                { validation: true },
                ".a{width:calc(10foo + 1px);margin:1px 2foo;transition:1s 2foo}",
                [],
            ],
            [
                ".a{width:calc(10foo + 1px);margin:1px 2foo;color:red}",
                { lenient: false },
                ".a{color:red}",
                ["drop:unknown unit", "drop:unknown unit"],
            ],
            // the known units, the case is ignored, the user defined units and the custom properties
            [
                ".a{width:10PX;height:1cqw;font-size:1Q;--x:10foo;top:10--a}",
                { validation: true, lenient: false },
                ".a{width:10px;height:1cqw;font-size:1Q;--x:10foo;top:10--a}",
                [],
            ],
            // an unknown property is an unknown declaration
            [".a{foo:10bar}", { lenient: false }, "", ["drop:unknown declaration"]],
            // a valid declaration replaces a declaration with an unknown unit that precedes it, not the opposite
            [".a{width:10foo;width:1px}", {}, ".a{width:1px}", []],
            [".a{width:1px;width:10foo}", {}, ".a{width:1px;width:10foo}", []],
            [".a{margin:1px 2foo;margin-top:3px}", {}, ".a{margin:1px 2foo;margin-top:3px}", []],
            // the prelude of an at-rule is kept
            ["@media (min-width:10foo){.a{color:red}}", {}, "@media (width>=10foo){.a{color:red}}", []],
            [
                "@media (min-width:10foo){.a{color:red}}.b{color:red}",
                { lenient: false },
                ".b{color:red}",
                ["drop:unknown unit"],
            ],
            [
                "@media screen and (10foo<width<20px){.a{color:red}}",
                { validation: true },
                "@media screen and (10foo<width<20px){.a{color:red}}",
                [],
            ],
            ["@container (width>10foo){.a{color:red}}", { lenient: false }, "", ["drop:unknown unit"]],
            ["@import url(a.css) (min-width:10foo);", {}, '@import "a.css" (width>=10foo);', []],
            // a supports condition tests the support of a declaration: it is kept
            [
                "@supports (width:10foo){.a{color:red}}",
                { validation: true, lenient: false },
                "@supports (width:10foo){.a{color:red}}",
                [],
            ],
            // @import url(): the url is written as a string, `@import a.css` is not valid
            ["@import url(a.css);@import url(a.css) screen;", {}, '@import "a.css";@import "a.css" screen;', []],
            // the sign of the offset of an+b in a supports selector is kept
            [
                "@supports selector(:nth-child(-n+3)){.a{color:red}}",
                {},
                "@supports selector(:nth-child(-n+3)){.a{color:red}}",
                [],
            ],
            [
                "@supports selector(:nth-child(2n+1)){.a{color:red}}",
                {},
                "@supports selector(:nth-child(odd)){.a{color:red}}",
                [],
            ],
            // the vendor prefixed values of cursor are aliases of grab
            [
                ".a{cursor:-webkit-grab}.b{cursor:-moz-grab}",
                { features: Features.DEFAULT | Features.REMOVE_PREFIXES },
                ".a,.b{cursor:grab}",
                [],
            ],
            [
                ".a{cursor:-webkit-grab}.b{cursor:-moz-grab}",
                { lenient: false, validation: true },
                ".a{cursor:-webkit-grab}.b{cursor:-moz-grab}",
                [],
            ],
            // the declarations of the CSS modules and of the custom functions are not unknown declarations
            [
                ".a{composes:b from './b.css';color:red}",
                { validation: true, lenient: false },
                ".a{composes:b from './b.css';color:red}",
                [],
            ],
            [
                "@function --f(--x){result:calc(var(--x) * 2)}.a{width:--f(2px)}",
                { validation: true, lenient: false },
                "@function --f(--x){result:calc(var(--x)*2)}.a{width:--f(2px)}",
                [],
            ],
        ];

        for (const [css, options, expected, errors] of cases) {
            it(`${css} ${JSON.stringify(options)}`, async function () {
                const result = await transform(css, { beautify: false, ...options });

                expect(result.code).equals(expected);
                expect(result.errors.map((error) => `${error.action}:${error.message}`)).deep.equals(errors);
            });
        }

        /**
         * the state of the children of the first rule, and the state of the rules
         * @param css
         * @param options
         */
        const states = async (css, options) => {
            const { arena, ast } = await parse(css, options);
            const result = [];

            for (let rule = arena.getFirstChild(ast); rule !== 0; rule = arena.getNextSibling(rule)) {
                result.push(`${arena.getSelector(rule)}:${EnumAstNodeStatus[arena.getState(rule)]}`);

                for (let node = arena.getFirstChild(rule); node !== 0; node = arena.getNextSibling(node)) {
                    result.push(`${arena.getName(node)}:${EnumAstNodeStatus[arena.getState(node)]}`);
                }
            }

            return result;
        };

        it("the state of a declaration validated by the minifier is ValidationFailed or Validated", async function () {
            // the validation state replaces `Unvalidated`: the state is not `Unvalidated | ValidationFailed`
            expect(await states(".s{color:#321;color:foo(1)}", {})).deep.equals([
                ".s:Validated",
                "color:Validated",
                "color:ValidationFailed",
            ]);
        });

        it("the state of a declaration that is not validated is Unvalidated", async function () {
            expect(await states(".s{color:#321;color:foo(1)}", { minify: false })).deep.equals([
                ".s:Validated",
                "color:Unvalidated",
                "color:Unvalidated",
            ]);
        });

        it("the state of a rule that contains an unknown pseudo is Unknown", async function () {
            expect(await states(".s,b:foo{color:red}", { minify: false })).deep.equals([
                ".s,b:foo:Unknown",
                "color:Unvalidated",
            ]);

            const { arena, ast } = await parse(".s,b:foo{color:red}", { minify: false });
            const errors = arena.getErrors(arena.getFirstChild(ast));

            expect(errors.map((error) => `${error.action}:${error.message}`)).deep.equals([
                "ignore:unknown pseudo-class",
            ]);
        });
    });

    describe("substitution functions", function () {
        const errors = async (css) =>
            (await transform(css, { validation: true, minify: false })).errors.map((error) => error.message);

        it("a substitution function stands for one value of the syntax", async function () {
            for (const css of [
                ".a{width:var(--x)}",
                ".a{width:var(--a, var(--b, 1px))}",
                ".a{width:var(--a,)}",
                ".a{border:1px solid var(--c)}",
                ".a{border:var(--w) solid var(--c)}",
                ".a{color:rgb(var(--r) 0 0)}",
                ".a{width:calc(var(--x) + 1px)}",
                ".a{padding-bottom:env(safe-area-inset-bottom)}",
                ".a{content:attr(x)}",
                ".a{width:--f(1px)}",
            ]) {
                expect(await errors(css), css).deep.equals([]);
            }
        });

        it("the arguments of a substitution function are validated", async function () {
            expect(await errors(".a{width:var(x)}")).deep.equals(["could not match syntax"]);
            expect(await errors(".a{width:var()}")).deep.equals(["could not match syntax"]);
            expect(await errors(".a{padding-bottom:env(1px)}")).deep.equals(["could not match syntax"]);
        });

        it("the tokens around a substitution function are validated", async function () {
            expect(await errors(".a{width:var(--x) red blue 10px}")).deep.equals(["unexpected token 'red' in 'width'"]);
            expect(await errors(".a{margin:1px var(--x) 2px 3px 4px}")).deep.equals([
                "unexpected token '4px' in 'margin'",
            ]);
            expect(await errors(".a{border:var(--a) var(--b) var(--c) var(--d)}")).deep.equals([
                "unexpected token 'var()' in 'border'",
            ]);
        });
    });
}
