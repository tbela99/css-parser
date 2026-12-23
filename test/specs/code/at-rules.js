import { Features } from "../../../dist/ast/types.js";
export function run(
    describe,
    expect,
    it,
    transform,
    parse,
    render,
    dirname,
    readFile,
    resolve,
    ColorType,
    EnumToken,
    ModuleCaseTransformEnum,
    ModuleScopeEnumOptions,
    transformSync,
) {
    describe("media queries level 5", function () {
        it("empty query #1", function () {
            return transform(
                `
@media {
    
    p .a { color: red; }
    p .b { color: red; }
    }
}

`,
                { features: Features.DEFAULT | Features.EXPAND_NESTING_RULES },
            ).then((result) => expect(result.code).equals(`p .a,p .b{color:red}`));
        });

        it("error handling #2", function () {
            return transform(
                `
 @media &test, all, (example, all,), speech {
        
    p .a { color: red; }
    p .b { color: red; }
    }
    }

`,
                { features: Features.DEFAULT | Features.EXPAND_NESTING_RULES },
            ).then((result) => expect(result.code).equals(`p .a,p .b{color:red}`));
        });

        it("error handling #3", function () {
            return transform(`
   @media (hover) and (width > 1024px) or (--modern), (color) {
       .a {
           color: green; }
       
   }
`).then((result) => expect(result.code).equals(`@media (color){.a{color:green}}`));
        });

        it("error handling #4", function () {
            return transform(`
  @media (hover) and ((width > 1024px) and (--modern) and (color)), (color) {
       .a {
           color: green; }
       
   }
`).then((result) =>
                expect(result.code).equals(
                    `@media (hover) and ((width>1024px) and (--modern) and (color)),(color){.a{color:green}}`,
                ),
            );
        });

        it("error handling #5", function () {
            return transform(`
  @media (hover) and ((width > 1024px) and (--modern) or (color)), (color) {
       .a {
           color: green; }
       
   }
`).then((result) => expect(result.code).equals(`@media (color){.a{color:green}}`));
        });

        it("error handling #6", function () {
            return transform(
                `
@when media(width >= 400px) and media(pointer: fine) and supports(display: flex) {

.a {
      color: green; }
}
@else  {
  
.a {
      color: red; }
}
@else supports(caret-color: pink) and supports(background: double-rainbow()){

.a {
      color: green; }
}
`,
                { beautify: true },
            ).then((result) =>
                expect(result.code)
                    .equals(`@when media(width>=400px) and media(pointer:fine) and supports(display:flex) {
 .a {
  color: green
 }
}
@else {
 .a {
  color: red
 }
}`),
            );
        });

        it("support font-tech, font-format #7", function () {
            return transform(
                `

@when font-tech(color-COLRv1) and font-tech(variations) {
  @font-face { font-family: icons; src: url(icons-gradient-var.woff2); }
}
@else font-tech(color-SVG) {
  @font-face { font-family: icons; src: url(icons-gradient.woff2); }
}
@else font-tech(color-COLRv0) {
  @font-face { font-family: icons; src: url(icons-flat.woff2); }
}
@else {
  @font-face { font-family: icons; src: url(icons-fallback.woff2); }
}

`,
                { beautify: true },
            ).then((result) =>
                expect(result.code).equals(`@when font-tech(color-COLRv1) and font-tech(variations) {
 @font-face {
  font-family: icons;
  src: url(icons-gradient-var.woff2)
 }
}
@else font-tech(color-SVG) {
 @font-face {
  font-family: icons;
  src: url(icons-gradient.woff2)
 }
}
@else font-tech(color-COLRv0) {
 @font-face {
  font-family: icons;
  src: url(icons-flat.woff2)
 }
}
@else {
 @font-face {
  font-family: icons;
  src: url(icons-fallback.woff2)
 }
}`),
            );
        });

        it("font-face #8", function () {
            return transform(
                `

@font-face { font-family: icons; src: url(icons-fallback.woff2);}
@supports font-tech(color-COLRv1) {
  @font-face { font-family: icons; src: url(icons-gradient-var.woff2); }
}

`,
                { beautify: true },
            ).then((result) =>
                expect(result.code).equals(`@font-face {
 font-family: icons;
 src: url(icons-fallback.woff2)
}
@supports font-tech(color-COLRv1) {
 @font-face {
  font-family: icons;
  src: url(icons-gradient-var.woff2)
 }
}`),
            );
        });

        it("container #9", function () {
            return transform(
                `

/* condition list */
@container card scroll-state(stuck: top) and
    style(--themeBackground),
    not style(background-color: red),
     style(color: green) and style(background-color: transparent),
     style(--themeColor: blue) or style(--themeColor: purple){
  h2 {
    font-size: 1.5em;
  }
}

`,
                { beautify: true },
            ).then((result) =>
                expect(result.code)
                    .equals(`@container card scroll-state(stuck:top) and style(--themeBackground),not style(background-color:red),style(color:green) and style(background-color:transparent),style(--themeColor:blue) or style(--themeColor:purple) {
 h2 {
  font-size: 1.5em
 }
}`),
            );
        });

        it("minify the conditions #9.2", function () {
            const rule = "{.a{color:red}}";

            for (const [prelude, expected] of [
                // the negation of a comparison
                ["@media (not (width<=1024px))", "@media (width>1024px)"],
                ["@media not (width<1024px)", "@media (width>=1024px)"],
                ["@media not (min-width:1024px)", "@media (width<1024px)"],
                ["@media not (max-width:1024px)", "@media (width>1024px)"],
                ["@media not (resolution<2dppx)", "@media (resolution>=2x)"],
                ["@media not (aspect-ratio<16/9)", "@media (aspect-ratio>=16/9)"],
                ["@media not all and (width<=1024px)", "@media (width>1024px)"],
                ["@container not (inline-size<5px)", "@container (inline-size>=5px)"],
                ["@container foo (not (width<=1024px))", "@container foo (width>1024px)"],
                ["@when not media(not (width<=1px))", "@when not media(width>1px)"],
                // the negation is kept
                ["@media not (width=400px)", "@media not (width=400px)"],
                ["@media not (400px<=width<=700px)", "@media not (400px<=width<=700px)"],
                ["@media not (color)", "@media not (color)"],
                ["@media not (grid:0)", "@media not (grid:0)"],
                ["@media not (prefers-color-scheme:dark)", "@media not (prefers-color-scheme:dark)"],
                ["@media not ((color) or (hover))", "@media not ((color) or (hover))"],
                ["@media not all and (color)", "@media not all and (color)"],
                ["@media not screen and (width<=1024px)", "@media not screen and (width<=1024px)"],
                ["@media (not/**/(width<5px))", "@media (not (width<5px))"],
                // the negation of a keyword
                ["@media not (orientation:portrait)", "@media (orientation:landscape)"],
                ["@container not (orientation:landscape)", "@container (orientation:portrait)"],
                ["@media not (hover:none)", "@media (hover)"],
                ["@media not (any-pointer:none)", "@media (any-pointer)"],
                ["@media not (prefers-reduced-motion:no-preference)", "@media (prefers-reduced-motion)"],
                // the double negation
                ["@media not (not (color))", "@media (color)"],
                ["@supports not (not (a:b))", "@supports (a:b)"],
                ["@supports (not (not (a:b))) and (c:d)", "@supports (a:b) and (c:d)"],
                // the parentheses
                ["@media (((color)) and ((hover)))", "@media (color) and (hover)"],
                ["@media ((color) or (hover)) and (grid)", "@media ((color) or (hover)) and (grid)"],
                ["@supports (not (a:b))", "@supports not (a:b)"],
                ["@supports ((a:b) and (c:d))", "@supports (a:b) and (c:d)"],
                ["@container foo ((width>1px) or (height>1px))", "@container foo (width>1px) or (height>1px)"],
                ["@when media((width>1px)) and supports((a:b))", "@when media(width>1px) and supports(a:b)"],
                // all
                ["@media all and (color) and (hover)", "@media (color) and (hover)"],
                ["@media all and ((color) or (hover))", "@media (color) or (hover)"],
                ["@media only all and (color)", "@media only all and (color)"],
                ["@media not all,(color)", "@media (color)"],
                ["@media not all", "@media not all"],
                ["@media not all and (not ((color) and (hover)))", "@media (color) and (hover)"],
                // the duplicate operands
                ["@media (color) and (hover) and (color)", "@media (color) and (hover)"],
                ["@supports (a:b) or (a:b)", "@supports (a:b)"],
                // the features that are true when they are greater than 0
                ["@media (color>0)", "@media (color)"],
                ["@media (min-color:1)", "@media (color)"],
                ["@media (color>=2)", "@media (color>=2)"],
                // a lower bound and an upper bound
                ["@media (width>=400px) and (width<=700px)", "@media (400px<=width<=700px)"],
                ["@media (width<700px) and (width>=400px)", "@media (400px<=width<700px)"],
                ["@media (width>400px) and (not (width>=700px))", "@media (400px<width<700px)"],
                [
                    "@media screen and (width>400px) and (width<700px) and (color)",
                    "@media screen and (400px<width<700px) and (color)",
                ],
                ["@container (width<700px) and (width>400px)", "@container (400px<width<700px)"],
                // two bounds of the same side, or of two features
                ["@media (width>400px) and (width>=500px)", "@media (width>400px) and (width>=500px)"],
                ["@container (width>400px) and (width>=500px)", "@container (width>400px) and (width>=500px)"],
                ["@container (width<400px) and (width<=500px)", "@container (width<400px) and (width<=500px)"],
                ["@media (width>400px) and (height<700px)", "@media (width>400px) and (height<700px)"],
                ["@media (width>400px) or (width<300px)", "@media (width>400px) or (width<300px)"],
            ]) {
                expect(transformSync(prelude + rule).code, prelude).equals(expected + rule);
                expect(transformSync(prelude + rule, { fastMode: true }).code, prelude).equals(expected + rule);
            }

            for (const prelude of [
                "@media not (width<=1024px)",
                "@media (width>=400px) and (width<=700px)",
                "@media all and (color)",
                "@supports ((a:b))",
                "@container (width>=400px) and (width<=700px)",
            ]) {
                expect(
                    transformSync(prelude + rule, {
                        minify: false,
                        beautify: false,
                        removeComments: false,
                    }).code.replace(/\s+/g, ""),
                    prelude,
                ).contains(prelude.replace(/\s+/g, ""));
            }
        });

        it("the whitespace around and, or #9.1", function () {
            const rule = "{.a{color:red}}";

            for (const [prelude, expected] of [
                // the whitespace before the operator is optional, it is added
                ["@media (color)and (hover)", "@media (color) and (hover)"],
                [
                    "@supports ((display:grid)and (color:red))or (top:0)",
                    "@supports ((display:grid) and (color:red)) or (top:0)",
                ],
                ["@container (width>1px)and (height>1px)", "@container (width>1px) and (height>1px)"],
                // the whitespace after the operator is mandatory: `and(` is a function
                ["@media (color) and(hover)"],
                ["@media (color)or(hover)"],
                ["@media screen and(color)"],
                ["@media print,(color) and(hover)", "@media print"],
                ["@supports (display:grid) and(color:red)"],
                ["@supports (display:grid) or(color:red)"],
                ["@container (width>1px) and(height>1px)"],
                ["@when media(color) and(supports(display:grid))"],
                // a function in a value is not an operator
                ["@supports (--a:(x) and(y))", "@supports (--a:(x) and(y))"],
                // `or` is valid at the top level, `and` and `or` are not mixed
                ["@supports (top:0) or (left:0) or (right:0)", "@supports (top:0) or (left:0) or (right:0)"],
                ["@supports (top:0) or (left:0) and (right:0)"],
                ["@supports (top:0) and (left:0) or (right:0)"],
                [
                    "@container (width>1px) or (height>1px) or (width>5px)",
                    "@container (width>1px) or (height>1px) or (width>5px)",
                ],
                ["@container (width>1px) or (height>1px) and (width>5px)"],
                // not
                ["@container foo not (width>1px)", "@container foo (width<=1px)"],
                ["@container foo not style(--a:1)", "@container foo not style(--a:1)"],
                ["@container (width>1px) and (not (height>1px))", "@container (width>1px) and (height<=1px)"],
                ["@container (width>1px) and (not style(--a:1))", "@container (width>1px) and (not style(--a:1))"],
                ["@container style(not (--a:1))", "@container style(not (--a:1))"],
                ["@container (width>1px) and not (height>1px)"],
                // the commas of a list
                ["@container foo (width>1px), bar (height>1px)", "@container foo (width>1px),bar (height>1px)"],
            ]) {
                const result = expected == null ? "" : expected + rule;

                expect(transformSync(prelude + rule).code, prelude).equals(result);
                expect(transformSync(prelude + rule, { fastMode: true }).code, prelude).equals(result);
            }

            for (const [css, expected] of [
                ["@custom-media --m (color)and (hover);", "@custom-media --m (color) and (hover);"],
                [
                    "@custom-media --m ((color)and (hover))or (color);",
                    "@custom-media --m ((color) and (hover)) or (color);",
                ],
                [
                    ".a{color:if((media(color)and supports(display:grid))or media(hover):red;else:blue)}",
                    ".a{color:if((media(color) and supports(display:grid)) or media(hover):red;else:blue)}",
                ],
                [
                    ".a{color:if(media(color) and/**/(media(hover)):red;else:blue)}",
                    ".a{color:if(media(color) and (media(hover)):red;else:blue)}",
                ],
            ]) {
                expect(
                    transformSync(css, { features: Features.DEFAULT & ~Features.INLINE_CUSTOM_MEDIA }).code,
                    css,
                ).equals(expected);
            }
        });

        it("a number followed by a delimiter #9.2", function () {
            for (const [css, expected = css] of [
                ["@media (400px>width){.a{color:red}}", "@media (width<400px){.a{color:red}}"],
                ["@media (400px<width){.a{color:red}}", "@media (width>400px){.a{color:red}}"],
                ["@media (400px>=width){.a{color:red}}", "@media (width<=400px){.a{color:red}}"],
                ["@container (400px>width){.a{color:red}}", "@container (width<400px){.a{color:red}}"],
                [".a{grid-template-columns:[a]100px[b]1fr[c]}"],
                [".a{--x:[red 5]}"],
                [".a{--x:[[1,2],[3,4]]}"],
                [".a{--x:5:6}"],
                [".a{--x:5=6}"],
                [".a{--x:5|6}"],
                [".a{--x:5>6}"],
                [".a{--x:5~6}"],
            ]) {
                expect(transformSync(css).code, css).equals(expected);
                expect(transformSync(css, { fastMode: true }).code, css).equals(expected);
            }
        });

        it("a color is not the value of a media feature #9.3", function () {
            for (const color of ["rgb(255 0 0)", "rgba(0,0,0,1)", "hsl(1 2% 3%)", "oklch(1 2 3)"]) {
                expect(transformSync(`@media (min-width:${color}){.a{color:red}}`).code, color).equals("");
            }
        });

        it("container #10", function () {
            return transform(
                `

/* condition list */
@container {
  h2 {
    font-size: 1.5em;
  }
}

`,
                { beautify: true },
            ).then((result) => expect(result.code).equals(``));
        });

        it("container #11", function () {
            return transform(
                `

/* condition list */
@container card {
  h2 {
    font-size: 1.5em;
  }
}

`,
                { beautify: true },
            ).then((result) =>
                expect(result.code).equals(`@container card {
 h2 {
  font-size: 1.5em
 }
}`),
            );
        });

        it("container #12", function () {
            return transform(
                `

/* condition list */
@container card  card{
  h2 {
    font-size: 1.5em;
  }
}
@container card  style() {
  h2 {
    font-size: 1.5em;
  }
}
@container card  (()) {
  h2 {
    font-size: 1.5em;
  }
}

@container card  ((--themeBackground) and (--themeColor),) {
  h2 {
    font-size: 1.5em;
  }
}

@container card  ((--themeBackground) not (--themeColor)) {
  h2 {
    font-size: 1.5em;
  }
}

`,
                { beautify: true },
            ).then((result) => expect(result.code).equals(``));
        });

        it("container #13", function () {
            return transform(
                `

/* condition list */
@container card ;

`,
                { beautify: true },
            ).then((result) => expect(result.code).equals(``));
        });

        it("custom-media #14", function () {
            return transform(
                `
 /* --modern targets modern devices that support color or hover */
@custom-media --modern (color), (hover);

@media (--modern) and (width > 1024px) {
  .a { color: green; }
}

`,
                { features: Features.DEFAULT & ~Features.INLINE_CUSTOM_MEDIA },
            ).then((result) =>
                expect(result.code).equals(
                    `@custom-media --modern (color),(hover);@media (--modern) and (width>1024px){.a{color:green}}`,
                ),
            );
        });

        it("when-else #15", function () {
            return transform(
                `
@when media(width >= 400px) and media(pointer: fine) and supports(display: flex) {

.a {
      color: green; }
}
@else supports(caret-color: pink) and supports(background: double-rainbow()) {
  
.a {
      color: green; }
}
@else {

.a {
      color: green; }
}
`,
                { beautify: true },
            ).then((result) =>
                expect(result.code)
                    .equals(`@when media(width>=400px) and media(pointer:fine) and supports(display:flex) {
 .a {
  color: green
 }
}
@else supports(caret-color:pink) and supports(background:double-rainbow()) {
 .a {
  color: green
 }
}
@else {
 .a {
  color: green
 }
}`),
            );
        });

        it("counter-syle #16", function () {
            return transform(
                `

/* condition list */@counter-style thumbs {
  system: cyclic;
  symbols: "\\1F44D";
  suffix: " ";
}

`,
                { beautify: true },
            ).then((result) =>
                expect(result.code).equals(`@counter-style thumbs {
 system: cyclic;
 symbols: "👍";
 suffix: " "
}`),
            );
        });

        it("counter-style #17", function () {
            return transform(
                `

/* condition list */
@counter-style  {
  system: cyclic;
  symbols: "\\1F44D";
  suffix: " ";
}

@counter-style thumbs;
@counter-style thumbs thumbs;
@counter-style /* thumbs thumbs */;
@counter-style var();

`,
                { beautify: true },
            ).then((result) => expect(result.code).equals(``));
        });

        it("at-rule #18", function () {
            return transform(
                `@charset  "UTF-8"
`,
                { beautify: true, features: Features.DEFAULT & ~Features.REMOVE_CHARSET },
            ).then((result) => expect(result.code).equals(``));
        });

        it("at-rule #19", function () {
            return transform(
                `@charset "UTF-8"
`,
                { beautify: true, features: Features.DEFAULT & ~Features.REMOVE_CHARSET },
            ).then((result) => expect(result.code).equals(`@charset "UTF-8";`));
        });

        it("at-rule #20", function () {
            return transform(
                `@charset 'UTF-8'
`,
                { beautify: true, features: Features.DEFAULT & ~Features.REMOVE_CHARSET },
            ).then((result) => expect(result.code).equals(``));
        });

        it("at-rule #21", function () {
            return transform(
                `@charset /* erw */ 'UTF-8';
`,
                { beautify: true, features: Features.DEFAULT & ~Features.REMOVE_CHARSET },
            ).then((result) => expect(result.code).equals(``));
        });

        it("at-rule #22", function () {
            return transform(
                `@charset /* erw */ "UTF-8";
`,
                { beautify: true, features: Features.DEFAULT & ~Features.REMOVE_CHARSET },
            ).then((result) => expect(result.code).equals(``));
        });

        it("at-rule #23", function () {
            return transform(
                `@charset /* erw */"UTF-8";
`,
                { beautify: true, features: Features.DEFAULT & ~Features.REMOVE_CHARSET },
            ).then((result) => expect(result.code).equals(``));
        });

        it("viewport segments #1", function () {
            return transform(
                `.wrapper {
height: 100%;
display: flex;
}


@media (horizontal-viewport-segments: 2) {
.wrapper {
flex-direction: row;
  }


.list-view {
width: env(viewport-segment-width 0 0);
  }


.fold {
width: calc(
      env(viewport-segment-left 1 0) - env(viewport-segment-right 0 0)
    );
background-color: black;
height: 100%;
  }


.detail-view {
width: env(viewport-segment-width 1 0);
  }
}
`,
                { beautify: true, validation: true, lenient: false },
            ).then((result) => {
                expect(result.errors).deep.equals([]);
                expect(result.code).equals(`.wrapper {
 height: 100%;
 display: flex
}
@media (horizontal-viewport-segments:2) {
 .wrapper {
  flex-direction: row
 }
 .list-view {
  width: env(viewport-segment-width 0 0)
 }
 .fold {
  width: calc(env(viewport-segment-left 1 0) - env(viewport-segment-right 0 0));
  background-color: #000;
  height: 100%
 }
 .detail-view {
  width: env(viewport-segment-width 1 0)
 }
}`);
            });
        });

        it("media feature range #2", async function () {
            // the range of horizontal-viewport-segments is {"min": 1}: the value the feature is equal to must be in the
            // range, the value it is compared to is not restricted
            for (const [query, expected, errors] of [
                ["(horizontal-viewport-segments: 1)", "@media (horizontal-viewport-segments:1){a{color:red}}", []],
                ["(horizontal-viewport-segments = 2)", "@media (horizontal-viewport-segments=2){a{color:red}}", []],
                ["(horizontal-viewport-segments: 0)", "", ["expected <mf-value>: 'horizontal-viewport-segments' >= 1"]],
                [
                    "(horizontal-viewport-segments: -1)",
                    "",
                    ["expected <mf-value>: 'horizontal-viewport-segments' >= 1"],
                ],
                [
                    "(horizontal-viewport-segments = 0)",
                    "",
                    ["expected <mf-value>: 'horizontal-viewport-segments' >= 1"],
                ],
                [
                    "(horizontal-viewport-segments: calc(1 - 1))",
                    "",
                    ["expected <mf-value>: 'horizontal-viewport-segments' >= 1"],
                ],
                [
                    "(horizontal-viewport-segments: 1.5)",
                    "",
                    ["invalid value <mf-value>: 'horizontal-viewport-segments'. expected value of type integer"],
                ],
                ["(horizontal-viewport-segments > 0)", "@media (horizontal-viewport-segments>0){a{color:red}}", []],
                ["(0 < horizontal-viewport-segments)", "@media (horizontal-viewport-segments>0){a{color:red}}", []],
                [
                    "(0 < horizontal-viewport-segments < 3)",
                    "@media (0<horizontal-viewport-segments<3){a{color:red}}",
                    [],
                ],
                ["(horizontal-viewport-segments)", "@media (horizontal-viewport-segments){a{color:red}}", []],
            ]) {
                const result = await transform(`@media ${query} { a { color: red } }`, {
                    validation: true,
                    lenient: false,
                });

                expect(result.code, query).equals(expected);
                expect(
                    result.errors.map((error) => error.message),
                    query,
                ).deep.equals(errors);
            }
        });
    });

    describe("@import", function () {
        it("import #24", function () {
            return transform(`
@import "custom.css
";
@import url("chrome://communicator/skin/
");

`).then((result) => expect(result.code).equals(``));
        });
        it("import #25", function () {
            return transform(`

@import url("landscape.css") screen and (orientation: landscape);

`).then((result) => expect(result.code).equals(`@import "landscape.css" screen and (orientation:landscape);`));
        });

        it("import #26", function () {
            return transform(`

@import url("gridy.css") supports((not (display: grid)) and (display: flex))
  screen and (max-width: 400px)

`).then((result) =>
                expect(result.code).equals(
                    `@import "gridy.css" supports((not (display:grid)) and (display:flex))screen and (width<=400px);`,
                ),
            );
        });

        it("import #27", function () {
            return transform(`


@import url("whatever.css")
supports((selector(h2 > p)) and (font-tech(color-COLRv1)));


`).then((result) =>
                expect(result.code).equals(
                    `@import "whatever.css" supports((selector(h2>p)) and (font-tech(color-COLRv1)));`,
                ),
            );
        });

        it("import #28", function () {
            return transform(`


@import url("whatever.css")
supports((selector(h2 > p)) and (font-tech(color-COLRv1))) {

}

`).then((result) => expect(result.code).equals(``));
        });

        it("import #29", function () {
            return transform(
                `

@import "theme.css" layer("bar");
@import "theme.css" layer();
@import "style.css" layer;

`,
                { beautify: true },
            ).then((result) => expect(result.code).equals(`@import "style.css" layer;`));
        });
    });

    describe("@media", function () {
        it("case insensitive match #1", function () {
            return transform(
                `
    @Media Screen and (Hover) {
   .a{displAy:-WEBKIT-BOX}
    }

`,
                { beautify: true },
            ).then((result) =>
                expect(result.code).equals(`@media screen and (hover) {
 .a {
  display: -webkit-box
 }
}`),
            );
        });
    });

    describe("@document", function () {
        it("document #30", function () {
            return transform(
                `
@document url("https://www.example.com/")
{
  h1 {
    color: green;
  }
}

`,
                { beautify: true },
            ).then((result) =>
                expect(result.code).equals(`@document url(https://www.example.com/) {
 h1 {
  color: green
 }
}`),
            );
        });
        it("document #31", function () {
            return transform(
                `

@document url("http://www.w3.org/"),
          url-prefix("http://www.w3.org/Style/"),
          domain("mozilla.org"),
          media-document("video"),
          regexp("https:.*") {
  /* CSS rules here apply to:
     - The page "http://www.w3.org/"
     - Any page whose URL begins with "http://www.w3.org/Style/"
     - Any page whose URL's host is "mozilla.org"
       or ends with ".mozilla.org"
     - Any standalone video
     - Any page whose URL starts with "https:" */

  /* Make the above-mentioned pages really ugly */
  body {
    color: purple;
    background: yellow;
  }
}

`,
                { beautify: true },
            ).then((result) =>
                expect(result.code)
                    .equals(`@document url(http://www.w3.org/),url-prefix("http://www.w3.org/Style/"),domain("mozilla.org"),media-document("video"),regexp("https:.*") {
 body {
  color: purple;
  background: #ff0
 }
}`),
            );
        });
    });

    describe("@keyframes", function () {
        it("keyframes #32", function () {
            return transform(
                `

    @-webkit-keyframes flash {
            from,
            50%,
                100% {
                opacity: 1;
            }

            25%,
            75% {
                opacity: 0;
            }
        }
`,
                { beautify: true },
            ).then((result) =>
                expect(result.code).equals(`@-webkit-keyframes flash {
 0%,50%,to {
  opacity: 1
 }
 25%,75% {
  opacity: 0
 }
}`),
            );
        });

        it("keyframes #33", function () {
            return transform(
                `

@keyframes slide-right {

  from {
    margin-left: 0px;
  }

  50% {
    margin-left: 110px;
    opacity: 1;
  }

  50% {
    opacity: 0.9;
  }

  to {
    margin-left: 200px;
  }

}

@keyframes slide-right {

  50% {
    margin-left: 110px;
    opacity: 1;
  }

  50% {
    opacity: 0.9;
    margin-left: 100px;
  }

  100% {
    margin-left: 250px;
  }

}
`,
                { beautify: true },
            ).then((result) =>
                expect(result.code).equals(`@keyframes slide-right {
 50% {
  margin-left: 100px;
  opacity: .9
 }
 to {
  margin-left: 250px
 }
}`),
            );
        });

        it("keyframes #34", function () {
            return transform(
                `

@keyframes slide-right {

  from {
    margin-left: 0px;
  }

  50% {
    margin-left: 110px;
    opacity: 1;
  }

  50% {
    opacity: 0.9;
  }

  to {
    margin-left: 200px;
  }

}

@keyframes slide-right {

  50% {
    margin-left: 110px;
    opacity: 1;
  }

  50% {
    opacity: 0.9;
    margin-left: 100px;
  }

  100% {
    margin-left: 250px;
  }

}


            @keyframes slide-in {
  from, 13%, 0% {
    transform: translateX(0%);
  }

  to, 100% {
    transform: translateX(100%);
  }
}


@keyframes important1 {
  from {
    margin-top: 50px;
  }
  50% {
    margin-right: 150px !important; /* ignored */
  }
  to {
    margin-top: 100px;
  }
}

@keyframes important2 {
  from {
    margin-top: 50px;
  }
  0% {
    margin-bottom: 100px;
  }
  to {
    margin-top: 150px !important; /* ignored */
    margin-bottom: 50px;
  }
}
`,
                { beautify: true },
            ).then((result) =>
                expect(result.code).equals(`@keyframes slide-right {
 50% {
  margin-left: 100px;
  opacity: .9
 }
 to {
  margin-left: 250px
 }
}
@keyframes slide-in {
 0%,13% {
  transform: translateX(0)
 }
 to {
  transform: translateX(100%)
 }
}
@keyframes important1 {
 0% {
  margin-top: 50px
 }
 to {
  margin-top: 100px
 }
}
@keyframes important2 {
 0% {
  margin-top: 50px;
  margin-bottom: 100px
 }
 to {
  margin-bottom: 50px
 }
}`),
            );
        });
    });

    describe("other", function () {
        it("font-palette-values #33", function () {
            return transform(
                `
@font-palette-values --identifier {
  font-family: Bixa;
}
.my-class {
  font-palette: --identifier;
}
`,
                { beautify: true },
            ).then((result) =>
                expect(result.code).equals(`@font-palette-values --identifier {
 font-family: Bixa
}
.my-class {
 font-palette: --identifier
}`),
            );
        });

        it("font-palette-values #34", function () {
            return transform(
                `
@font-palette-values identifier {
  font-family: Bixa;
}
.my-class {
  font-palette: --identifier;
}
`,
                { beautify: true },
            ).then((result) =>
                expect(result.code).equals(`.my-class {
 font-palette: --identifier
}`),
            );
        });

        it("font-palette-values #35", function () {
            return transform(
                `
@font-palette-values identifier unexpected {
  font-family: Bixa;
}
.my-class {
  font-palette: --identifier;
}
`,
                { beautify: true },
            ).then((result) =>
                expect(result.code).equals(`.my-class {
 font-palette: --identifier
}`),
            );
        });

        it("font-palette-values #36", function () {
            return transform(
                `
@font-palette-values identifier;
.my-class {
  font-palette: --identifier;
}
`,
                { beautify: true },
            ).then((result) =>
                expect(result.code).equals(`.my-class {
 font-palette: --identifier
}`),
            );
        });

        it("font-palette-values #37", function () {
            return transform(
                `
@font-palette-values {

  font-family: Bixa;
}
.my-class {
  font-palette: --identifier;
}
`,
                { beautify: true },
            ).then((result) =>
                expect(result.code).equals(`.my-class {
 font-palette: --identifier
}`),
            );
        });

        it("font-palette-values #38", function () {
            return transform(
                `
@font-feature-values Font Name {
  font-display: swap;
  @styleset {
    nice-style: 12;
  }
  @swash {
    fancy: 2;
  }
}

`,
                { beautify: true, validation: true },
            ).then((result) =>
                expect(result.code).equals(`@font-feature-values Font Name {
 font-display: swap;
 @styleset {
  nice-style: 12
 }
 @swash {
  fancy: 2
 }
}`),
            );
        });

        it("font-palette-values #39", function () {
            return transform(
                `
/* Targets all the pages */
@page {
  size: 8.5in 9in;
  margin-top: 4in;
}

/* Targets all even-numbered pages */
@page :left {
  margin-top: 4in;
}

/* Targets all odd-numbered pages */
@page :right {
  size: 11in;
  margin-top: 4in;
}

/* Targets all selectors with \`page: wide;\` set */
@page wide {
  size: a4 landscape;
}

@page {
  /* margin box at top right showing page number */
  @top-right {
    content: "Page " counter(pageNumber);
  }
}


`,
                { beautify: true },
            ).then((result) =>
                expect(result.code).equals(`@page {
 size: 8.5in 9in;
 margin-top: 4in
}
@page :left {
 margin-top: 4in
}
@page :right {
 size: 11in;
 margin-top: 4in
}
@page wide {
 size: a4 landscape
}
@page {
 @top-right {
  content: "Page " counter(pageNumber)
 }
}`),
            );
        });

        it("font-palette-values #40", function () {
            return transform(
                `
  /* margin box at top right showing page number */
  @top-right {
    content: "Page " counter(pageNumber);
  }
}


`,
                { beautify: true },
            ).then((result) => expect(result.code).equals(``));
        });

        it("font-palette-values #41", function () {
            return transform(
                `
  /* margin box at top right showing page number */
  @top-right no;
}


`,
                { beautify: true },
            ).then((result) => expect(result.code).equals(``));
        });

        it("font-palette-values #40", function () {
            return transform(
                `
  /* margin box at top right showing page number */
  @top-right {
    content: "Page " counter(pageNumber);
  }
}


`,
                { beautify: true },
            ).then((result) => expect(result.code).equals(``));
        });

        it("keyframes #42", function () {
            return transform(
                `

    @keyframes {

            from {
                margin-left: 0px;
            }

            50% {
                margin-left: 110px;
            opacity: 1;
        }

            50% {
                opacity: 0.9;
            }

            to {
                margin-left: 200px;
            }

        }

`,
                { beautify: true },
            ).then((result) => expect(result.code).equals(``));
        });

        it("keyframes #43", function () {
            return transform(
                `

    @keyframes /* 1 */ {

            from {
                margin-left: 0px;
            }

            50% {
                margin-left: 110px;
            opacity: 1;
        }

            50% {
                opacity: 0.9;
            }

            to {
                margin-left: 200px;
            }

        }

`,
                { beautify: true },
            ).then((result) => expect(result.code).equals(``));
        });

        it("keyframes #44", function () {
            return transform(
                `

    @keyframes /* 1 */ test test1 {

            from {
                margin-left: 0px;
            }

            50% {
                margin-left: 110px;
            opacity: 1;
        }

            50% {
                opacity: 0.9;
            }

            to {
                margin-left: 200px;
            }

        }

`,
                { beautify: true },
            ).then((result) => expect(result.code).equals(``));
        });

        it("keyframes #45", function () {
            return transform(
                `

@font-feature-values Bongo {
    @swash { ornate: 1; }
    annotation { boxed: 4; } /* should be @annotation! */
    @swash { double-loops: 1; flowing: -1; } /* negative value */
    @ornaments ; /* incomplete definition */
    @styleset { double-W: 14; sharp-terminals: 16 1 } /* missing ; */
    redrum  /* random editing mistake */
}

`,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@font-feature-values Bongo {
 @swash {
  ornate: 1;
  double-loops: 1;
  flowing: -1
 }
 @styleset {
  double-w: 14;
  sharp-terminals: 16 1
 }
}`),
            );
        });

        it("media range query #46", function () {
            return transform(
                `

  @media ((color) and (hover)) or (monochrome) {
 /* … */
}
/* or */
@media (color) and (hover), (monochrome) {
 /* … */
}
@media tv,(30em<=width<=50em),screen {
}
`,
                {
                    beautify: true,
                    features: Features.DEFAULT & ~Features.REMOVE_EMPTY_RULES,
                    removeComments: false,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@media ((color) and (hover)) or (monochrome) {
 /* … */
}
/* or */
@media (color) and (hover),(monochrome) {
 /* … */
}
@media tv,(30em<=width<=50em),screen {
}`),
            );
        });

        it("import #47", function () {
            return transform(
                `

@import 'charset.css' /* line comment */ layer(layer.one.two.three) supports((selector(h2 > p)) and (font-tech(color-COLRv1))) screen and (min-width: 30em) and (max-width: 50em), tv and (all),all and (((min-width: 30em) and (max-width: 50em)) or (all));
`,
                {
                    beautify: true,
                    features: Features.DEFAULT & ~Features.REMOVE_EMPTY_RULES,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(
                    `@import 'charset.css' layer(layer.one.two.three) supports((selector(h2>p)) and (font-tech(color-COLRv1)))screen and (30em<=width<=50em);`,
                ),
            );
        });

        it("import #48", function () {
            return transform(
                `


@media all, tv,all and (min-width: 30em) and (max-width: 50em) or all, all, tv, screen or all {
 
}`,
                {
                    beautify: true,
                    features: Features.DEFAULT & ~Features.REMOVE_EMPTY_RULES,
                    validation: true,
                },
            ).then((result) => expect(result.code).equals(``));
        });

        it("media ratio and calc() #49", function () {
            return transform(
                `

  @media (calc(4 / 3) <= device-aspect-ratio <= 32 / 18) {}
  @media ( device-aspect-ratio <= 32 / 18) {}
@media (width >= calc(1024px - 50px)) {
  h1 {
    color: Highlight;
  }
}
  `,
                {
                    beautify: true,
                    features: Features.DEFAULT & ~Features.REMOVE_EMPTY_RULES,
                },
            ).then((result) =>
                expect(result.code).equals(`@media (4/3<=device-aspect-ratio<=16/9) {
}
@media (device-aspect-ratio<=16/9) {
}
@media (width>=974px) {
 h1 {
  color: Highlight
 }
}`),
            );
        });

        it("color-profile and color() #50", function () {
            return transform(
                `

@color-profile --swop5c {
  src: url("https://example.org/SWOP2006_Coated5v2.icc");
}
.header {
  background-color: color(--swop5c 0% 70% 20% 0%);
}
  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@color-profile --swop5c {
 src: url(https://example.org/SWOP2006_Coated5v2.icc)
}
.header {
 background-color: color(--swop5c 0 70% 20% 0)
}`),
            );
        });

        it("supports and env() #51", function () {
            return transform(
                `

  @supports env(color-profile 1 2) {
    
.header {
  background-color: color(--swop5c 0% 70% 20% 0%);
}
  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@supports env(color-profile 1 2) {
 .header {
  background-color: color(--swop5c 0 70% 20% 0)
 }
}`),
            );
        });

        it("@view-transition #52", function () {
            return transform(
                `

/* Create a custom animation */
@keyframes move-out {
  from {
    transform: translateY(0%);
  }

  to {
    transform: translateY(-100%);
  }
}

@keyframes move-in {
  from {
    transform: translateY(100%);
  }

  to {
    transform: translateY(0%);
  }
}

/* Apply the custom animation to the old and new page states */
::view-transition-old(root) {
  animation: 0.4s ease-in both move-out;
}

::view-transition-new(root) {
  animation: 0.4s ease-in both move-in;
}
  @view-transition {
  navigation: auto;
  types: slide;
}

  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@keyframes move-out {
 0% {
  transform: translateY(0)
 }
 to {
  transform: translateY(-100%)
 }
}
@keyframes move-in {
 0% {
  transform: translateY(100%)
 }
 to {
  transform: translateY(0)
 }
}
::view-transition-old(root) {
 animation: .4s ease-in both move-out
}
::view-transition-new(root) {
 animation: .4s ease-in both move-in
}
@view-transition {
 navigation: auto;
 types: slide
}`),
            );
        });

        it("@font-palette-values #53", function () {
            return transform(
                `
@font-palette-values --Alternate {
  font-family: "Bungee Spice";
  override-colors:
    0 #00ffbb,
    1 #007744;
}
.alternate {
  font-palette: --Alternate;
}
  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@font-palette-values --Alternate {
 font-family: Bungee Spice;
 override-colors: 0 #0fb,1 #074
}
.alternate {
 font-palette: --Alternate
}`),
            );
        });

        it("@property  #54", function () {
            return transform(
                `

@property --canBeAnything {
  syntax: "*";
  inherits: true;
}

@property --rotation {
  syntax: "<angle>";
  inherits: false;
  initial-value: 45deg;
}

@property --defaultSize {
  syntax: "<length> | <percentage>";
  inherits: true;
  initial-value: 200px;
}

  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@property --canBeAnything {
 syntax: "*";
 inherits: true
}
@property --rotation {
 syntax: "<angle>";
 inherits: false;
 initial-value: 45deg
}
@property --defaultSize {
 syntax: "<length> | <percentage>";
 inherits: true;
 initial-value: 200px
}`),
            );
        });

        it("@position-try  #55", function () {
            return transform(
                `
@position-try --custom-left {
  position-area: left;
  width: 100px;
  margin-right: 10px;
}

@position-try --custom-bottom {
  top: anchor(bottom);
  justify-self: anchor-center;
  margin-top: 10px;
  position-area: none;
}

@position-try --custom-right {
  left: calc(anchor(right) + 10px);
  align-self: anchor-center;
  width: 100px;
  position-area: none;
}

@position-try --custom-bottom-right {
  position-area: bottom right;
  margin: 10px 0 0 10px;
}
  .infobox {
  position: fixed;
  position-anchor: --my-anchor;
  position-area: top;
  width: 200px;
  margin-bottom: 10px;
  position-try-fallbacks:
    --custom-left, --custom-bottom, --custom-right, --custom-bottom-right;
}
  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@position-try --custom-left {
 position-area: left;
 width: 100px;
 margin-right: 10px
}
@position-try --custom-bottom {
 top: anchor(bottom);
 justify-self: anchor-center;
 margin-top: 10px;
 position-area: none
}
@position-try --custom-right {
 left: calc(anchor(right) + 10px);
 align-self: anchor-center;
 width: 100px;
 position-area: none
}
@position-try --custom-bottom-right {
 position-area: bottom right;
 margin: 10px 0 0 10px
}
.infobox {
 position: fixed;
 position-anchor: --my-anchor;
 position-area: top;
 width: 200px;
 margin-bottom: 10px;
 position-try-fallbacks: --custom-left,--custom-bottom,--custom-right,--custom-bottom-right
}`),
            );
        });

        it("@starting-style  #56", function () {
            return transform(
                `
@starting-style {
  [popover]:popover-open {
    opacity: 0;
    transform: scaleX(0);
  }
}

[popover]:popover-open {
  opacity: 1;
  transform: scaleX(1);

  @starting-style {
    opacity: 0;
    transform: scaleX(0);
  }
}
  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@starting-style {
 [popover]:popover-open {
  opacity: 0;
  transform: scaleX(0)
 }
}
[popover]:popover-open {
 opacity: 1;
 transform: none;
 @starting-style {
  opacity: 0;
  transform: scaleX(0)
 }
}`),
            );
        });

        it("@starting-style  #57", function () {
            return transform(
                `

@media (width >= calc(1024px + 50px)) {
  h1 {
    color: Highlight;
  }
}
  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@media (width>=1074px) {
 h1 {
  color: Highlight
 }
}`),
            );
        });

        it("do not minify supports() arguments #58", function () {
            return transform(
                `

body {
  background-color: if(
    supports(color: oklch(0.7 0.185 232)): oklch(0.7 0.185 232);
    else: #00adf3;
  );
  
  &::after {
    content: if(
    supports(color: oklch(0.7 0.185 232)): "Your browser supports OKLCH";
    else: "Your browser does not support OKLCH";
    );
  }
}

  `,
                {
                    features: Features.DEFAULT | Features.EXPAND_IF_SYNTAX,
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`body {
 background-color: #00adf3;
 @supports (color:oklch(.7 .185 232)) {
  background-color: #00aefc
 }
 &:after {
  content: "Your browser does not support OKLCH";
  @supports (color:oklch(.7 .185 232)) {
   content: "Your browser supports OKLCH"
  }
 }
}`),
            );
        });

        it("do not minify supports() arguments #59", function () {
            return transform(
                `

body {
  background-color: if(
    supports(color: oklch(0.7 0.185 232)): oklch(0.7 0.185 232);
    else: #00adf3;
  );
  
  &::after {
    content: if(
    supports(color: oklch(0.7 0.185 232)): "Your browser supports OKLCH";
    else: "Your browser does not support OKLCH";
    );
  }
}

  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`body {
 background-color: if(supports(color:oklch(.7 .185 232)): #00aefc; else: #00adf3);
 &:after {
  content: if(supports(color:oklch(.7 .185 232)): "Your browser supports OKLCH"; else: "Your browser does not support OKLCH")
 }
}`),
            );
        });

        it("boolean media queries #60", function () {
            return transform(
                `

@media (grid: 1) {
  a:hover {
    color: blue;
  }
}

  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@media (grid:1) {
 a:hover {
  color: blue
 }
}`),
            );
        });

        it("integer media queries #61", function () {
            return transform(
                `

@media (color: 1) {
  a:hover {
    color: blue;
  }
}

  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@media (color:1) {
 a:hover {
  color: blue
 }
}`),
            );
        });

        it("keyword media queries #61", function () {
            return transform(
                `

@media (scripting: none) {
  a:hover {
    color: blue;
  }
}

  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@media (scripting:none) {
 a:hover {
  color: blue
 }
}`),
            );
        });

        it("string media queries #61", function () {
            return transform(
                `

@media (-moz-os-version) {
  a:hover {
    color: blue;
  }
}

  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@media (-moz-os-version) {
 a:hover {
  color: blue
 }
}`),
            );
        });

        it("at-rule function #62", function () {
            return transform(
                `


@function --transparent(--color, --alpha) {
  result: oklch(from var(--color) l c h / var(--alpha));
}

section {
  --base-color: #faa6ff;
  background-color: --transparent(var(--base-color), 0.8);
}

@function --transparent(--color <color>, --alpha type(<number> | <transform-function>))
  returns <color> {
  result: oklch(from var(--color) l c h / var(--alpha));
}
  @function --max-plus-x(--list <length>#, --x <length>) {
  result: calc(max(var(--list)) + var(--x));
}
  div {
  width: --max-plus-x({1px, 7px, 2px}, 3px); /* 10px */
}
  @function --anim-1s(--animation, --count) {
  --duration: 1s;
  --easing: linear;
  result: var(--animation) var(--duration) var(--count) var(--easing);
}
  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@function --transparent(--color,--alpha) {
 result: oklch(from var(--color) l c h/var(--alpha))
}
section {
 --base-color: #faa6ff;
 background-color: --transparent(var(--base-color),.8)
}
@function --transparent(--color <color>,--alpha type(<number>|<transform-function>))returns <color> {
 result: oklch(from var(--color) l c h/var(--alpha))
}
@function --max-plus-x(--list <length>#,--x <length>) {
 result: calc(max(var(--list)) + var(--x))
}
div {
 width: --max-plus-x({1px,7px,2px},3px)
}
@function --anim-1s(--animation,--count) {
 --duration: 1s;
 --easing: linear;
 result: var(--animation) var(--duration) var(--count) var(--easing)
}`),
            );
        });

        it("at-rule function with no arguments #63", function () {
            return transform(
                `

@function --mypi() {
  result: 3;
  result: 3.14;
}

@function --outer(--outer-arg) {
  --outer-local: 2;
  result: --inner();
}
@function --inner() returns <number> {
  result: calc(var(--outer-arg) + var(--outer-local));
}
div {
  z-index: --outer(1); /* 3 */
}

@function --double-z() returns <number> {
  result: calc(var(--z) * 2);
}
div {
  --z: 3;
  z-index: --double-z(); /* 6 */
}
  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@function --mypi() {
 result: 3.14
}
@function --outer(--outer-arg) {
 --outer-local: 2;
 result: --inner()
}
@function --inner()returns <number> {
 result: calc(var(--outer-arg) + var(--outer-local))
}
div {
 z-index: --outer(1)
}
@function --double-z()returns <number> {
 result: calc(var(--z)*2)
}
div {
 --z: 3;
 z-index: --double-z()
}`),
            );
        });

        it("at-rule function with no arguments #64", function () {
            return transform(
                `

@function --suitable-font-size() {
  result: 16px;
  @media (min-width : 1000px) {
    result: 20px;
  }
}
  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@function --suitable-font-size() {
 @media (width>=1000px) {
  result: 20px
 }
 result: 16px
}`),
            );
        });

        it("at-rule function with no arguments #65", function () {
            return transform(
                `

@function --suitable-font-size() {
  @media (min-width : 1000px) {
    result: 20px;
  }
  result: 16px;
  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@function --suitable-font-size() {
 @media (width>=1000px) {
  result: 20px
 }
 result: 16px
}`),
            );
        });

        it("at-rule function with no arguments #66", function () {
            return transform(
                `

@mixin --gradient-text(
  --from <color>: mediumvioletred,
  --to <color>: teal,
  --angle: to bottom right,
) {
  @private {
    --gradient: linear-gradient(var(--angle), var(--from), var(--to));
  }
  color: var(--from, var(--to));

  @supports (background-clip: text) or (-webkit-background-clip: text) {
    background: var(--gradient, var(--from));
    color: transparent;
    -webkit-background-clip: text;
    background-clip: text;
  }
}

h1 {
  @apply --gradient-text(pink, powderblue);
}

.foo {
  @apply --one;
  /* Invokes the --one mixin, with no arguments or contents. */

  @apply --two(blue);
  /* Invokes --two with one argument, and no contents. */

  @apply --three {color: red;}
  /* Invokes --three with no arguments, but with contents. */

  @apply --four(blue) {color: red;}
  /* Invokes --four with both an argument and contents. */
}

h1 {
  @apply --gradient-text(pink, powderblue);
}

.foo {
    color: blue;
  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code)
                    .equals(`@mixin --gradient-text(--from <color>:mediumvioletred,--to <color>:teal,--angle:to bottom right,) {
 @private {
  --gradient: linear-gradient(var(--angle),var(--from),var(--to))
 }
 color: var(--from,var(--to));
 @supports (background-clip:text) or (-webkit-background-clip:text) {
  background: var(--gradient,var(--from));
  color: #0000;
  -webkit-background-clip: text;
  background-clip: text
 }
}
h1 {
 @apply --gradient-text(pink,powderblue)
}
.foo {
 @apply --one;
 @apply --two(blue);
 @apply --three {
  color: red
 }
 @apply --four(blue) {
  color: red
 }
}
h1 {
 @apply --gradient-text(pink,powderblue)
}
.foo {
 color: blue
}`),
            );
        });

        it("at-rule function with no arguments #67", function () {
            return transform(
                `

  @mixin --box {
  aspect-ratio: 1;
  inline-size: 100px;
  block-size: 100px;
}


.box {
  @apply --box;
}

  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@mixin --box {
 aspect-ratio: 1;
 inline-size: 100px;
 block-size: 100px
}
.box {
 @apply --box
}`),
            );
        });

        it("at-rule function with no arguments #68", function () {
            return transform(
                `

@mixin --one-column() {
  @media (width <= 800px) or (height <= 600px) or (orientation: portrait) {
    @contents;
  }
}
  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@mixin --one-column() {
 @media (width<=800px) or (height<=600px) or (orientation:portrait) {
  @contents
 }
}`),
            );
        });

        it("at-rule mixin, layer, contents #69", function () {
            return transform(
                `

.goal .bg-indigo {
  @mixin --shadowed-values(--color2: green, --color3: green) {
  @private { --color3: blue; }
  background: linear-gradient(var(--color1), var(--color2), var(--color3));
}
p {
  --color1: red;
  --color2: red;
  --color3: red;
  @apply --shadowed-values();
}
}


  @mixin --shadowed-values(--color2: green, --color3: green) {
  @private { --color3: blue; }
  background: linear-gradient(var(--color1), var(--color2), var(--color3));
@layer state {
  .alert {
    background-color: brown;
  }
  p {
    border: medium solid limegreen;
  }
}

  @contents;
}

@contents {
  --color1: red;
  --color2: red;
  --color3: red;
}

  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`.goal .bg-indigo {
 p {
  --color1: red;
  --color2: red;
  --color3: red;
  @apply --shadowed-values
 }
}
@mixin --shadowed-values(--color2:green,--color3:green) {
 @private {
  --color3: blue
 }
 background: linear-gradient(var(--color1),var(--color2),var(--color3));
 @contents
}`),
            );
        });

        it("keyframe rule 0% dropped #70", function () {
            return transform(
                `

 @keyframes k{0%{opacity:0}to{opacity:1}}a{animation-name:k}  
  `,
                {
                    beautify: true,
                    validation: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@keyframes k {
 0% {
  opacity: 0
 }
 to {
  opacity: 1
 }
}
a {
 animation-name: k
}`),
            );
        });
        it("at-rule function result without validation #71", function () {
            // the result descriptors are deduplicated when the declarations are not validated by the parser
            return transform(
                `
@function --mypi() {
  result: 3;
  result: 3.14;
}
  `,
                {
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@function --mypi() {
 result: 3.14
}`),
            );
        });

        it("at-rule function result without validation #72", function () {
            // there is no early return: the result is moved after the conditional rules
            return transform(
                `
@function --suitable-font-size() {
  result: 16px;
  @media (min-width : 1000px) {
    result: 20px;
  }
}
  `,
                {
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@function --suitable-font-size() {
 @media (width>=1000px) {
  result: 20px
 }
 result: 16px
}`),
            );
        });

        it("at-rule function result without validation #73", function () {
            return transform(
                `
@function --suitable-font-size() {
  @media (min-width : 1000px) {
    result: 20px;
  }
  result: 16px;
  result: 18px;
}
  `,
                {
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@function --suitable-font-size() {
 @media (width>=1000px) {
  result: 20px
 }
 result: 18px
}`),
            );
        });
        it("at-rule function local variables of the conditional rules #74", function () {
            // the conditional rules are never removed
            return transform(
                `
@function --suitable-font-size() {
  --size: 16px;
  @media (width > 1000px) {
    --size: 20px;
  }
  result: var(--size);
}
@function --m() {
  @media (min-width: 1px) {
    --a: 1px;
    result: 2px;
    @supports (display: grid) { result: 3px }
  }
  result: var(--a);
}
  `,
                {
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`@function --suitable-font-size() {
 --size: 16px;
 @media (width>1000px) {
  --size: 20px
 }
 result: var(--size)
}
@function --m() {
 @media (width>=1px) {
  --a: 1px;
  result: 2px;
  @supports (display:grid) {
   result: 3px
  }
 }
 result: var(--a)
}`),
            );
        });
    });

    describe("@import position", function () {
        const message =
            "@import is only valid at the beginning of the stylesheet, after @charset and @layer statements";

        it("an @import that follows comments, @charset, @layer statements and @import is valid #1", async function () {
            for (const css of [
                '@import "a.css";.a{color:red}',
                '/* a */@import "a.css";.a{color:red}',
                '@import "a.css";@import "b.css";.a{color:red}',
                '@layer a, b;@import "a.css";.a{color:red}',
            ]) {
                const result = await transform(css, { removeComments: false });

                expect(
                    result.errors.map((error) => error.message),
                    css,
                ).not.include(message);
                expect(result.code, css).include("@import");
            }

            const charset = await transform('@charset "utf-8";@import "a.css";.a{color:red}');

            expect(charset.errors.map((error) => error.message)).not.include(message);
            expect(charset.code).equals('@import "a.css";.a{color:red}');
        });

        it("an @import that follows a rule is dropped #2", async function () {
            for (const [css, expected] of [
                ['.a{color:red}@import "a.css";', ".a{color:red}"],
                ['@media screen{.a{color:red}}@import "a.css";', "@media screen{.a{color:red}}"],
                // a @layer block is not a @layer statement
                ['@layer a{.a{color:red}}@import "a.css";', "@layer a{.a{color:red}}"],
                [
                    '@font-face{font-family:x;src:url(x.woff)}@import "a.css";',
                    "@font-face{font-family:x;src:url(x.woff)}",
                ],
                // an @import is only valid in the stylesheet
                ['@media screen{@import "a.css";.a{color:red}}', "@media screen{.a{color:red}}"],
            ]) {
                const result = await transform(css);

                expect(result.code, css).equals(expected);
                expect(
                    result.errors.map((error) => [error.action, error.message]),
                    css,
                ).deep.include(["drop", message]);
            }
        });

        it("an @import that follows a rule is not resolved #3", async function () {
            const root = new URL(dirname(import.meta.url) + "/../../../");
            const file = new URL(dirname(import.meta.url) + "/../../files/css/inputs/sub/c.css").pathname.replace(
                root.pathname,
                "",
            );
            const result = await transform(`.a{color:red}@import "${file}";`, { resolveImport: true });

            expect(result.code).equals(".a{color:red}");
            expect(result.errors.map((error) => error.message)).deep.equals([message]);
        });

        it("the @import of an imported file must be at the beginning of the file #4", async function () {
            const files = {
                "a.css": '@import "b.css";.a{color:red}',
                "b.css": '@import "c.css";.b{color:red}@import "d.css";',
                "c.css": ".c{color:blue}",
                "d.css": ".d{color:blue}",
            };
            const result = await transform('@import "a.css";', {
                resolveImport: true,
                load: (url) => files[(typeof url === "string" ? url : url.absolute).split("/").pop()],
            });

            expect(result.code).equals(".c{color:blue}.b,.a{color:red}");
            expect(result.errors.map((error) => error.message)).deep.equals([message]);
        });
    });

    describe("circular @import", function () {
        // in memory files: the loader receives the resolved path
        const loader = (files) => (url) => {
            const path = typeof url === "string" ? url : url.absolute;
            const name = Object.keys(files).find((file) => path.endsWith("/" + file) || path === file);

            if (name == null) {
                throw new Error(`File not found: '${path}'`);
            }

            return files[name];
        };

        it("a file that imports itself is rejected #1", async function () {
            await expect(
                transform('@import "s.css";', {
                    resolveImport: true,
                    load: loader({ "s.css": '@import "s.css";.s{color:red}' }),
                }),
            ).to.be.rejectedWith(/circular @import: .*s\.css -> .*s\.css$/);
        });

        it("a circular chain of imports is rejected #2", async function () {
            await expect(
                transform('@import "a.css";', {
                    resolveImport: true,
                    load: loader({
                        "a.css": '@import "b.css";.a{color:red}',
                        "b.css": '@import "a.css";.b{color:blue}',
                    }),
                }),
            ).to.be.rejectedWith(/circular @import: .*a\.css -> .*b\.css -> .*a\.css$/);

            await expect(
                transform('@import "a.css";', {
                    resolveImport: true,
                    load: loader({
                        "a.css": '@import "b.css";',
                        "b.css": '@import "c.css";',
                        "c.css": '@import "a.css";',
                    }),
                }),
            ).to.be.rejectedWith(/circular @import: .*a\.css -> .*b\.css -> .*c\.css -> .*a\.css$/);
        });

        it("the error has a name, a code and the chain of files #7", async function () {
            const error = await transform('@import "a.css";', {
                resolveImport: true,
                load: loader({ "a.css": '@import "b.css";', "b.css": '@import "a.css";' }),
            }).then(
                () => null,
                (error) => error,
            );

            expect(error).instanceOf(Error);
            expect(error.name).equals("CircularImportError");
            expect(error.code).equals("ERR_CIRCULAR_IMPORT");
            expect(error.files.map((file) => file.split("/").pop())).deep.equals(["a.css", "b.css", "a.css"]);
        });

        it("a file imported twice without a cycle is not a circular import #3", async function () {
            const result = await transform('@import "b.css";@import "c.css";', {
                resolveImport: true,
                load: loader({
                    "b.css": '@import "d.css";.b{color:red}',
                    "c.css": '@import "d.css";.c{color:red}',
                    "d.css": ".d{color:blue}",
                }),
            });

            expect(result.code).equals(".d{color:blue}.b{color:red}.d{color:blue}.c{color:red}");
            expect(result.errors).deep.equals([]);
        });

        it("the imports of an imported file are resolved against its directory #4", async function () {
            const result = await transform('@import "sub/b.css";', {
                resolveImport: true,
                load: loader({
                    "sub/b.css": '@import "c.css";.b{color:red}',
                    "sub/c.css": '@import "../d.css";.c{color:red}',
                    "d.css": ".d{color:blue}",
                }),
            });

            expect(result.code).equals(".d{color:blue}.c,.b{color:red}");
            expect(result.errors).deep.equals([]);
        });

        it("files with the same name in different directories are not a circular import #5", async function () {
            const result = await transform('@import "a.css";', {
                resolveImport: true,
                load: loader({ "sub/a.css": ".sub{color:blue}", "a.css": '@import "sub/a.css";.a{color:red}' }),
            });

            expect(result.code).equals(".sub{color:blue}.a{color:red}");
            expect(result.errors).deep.equals([]);
        });

        it("paths are normalized before detecting cycles #6", async function () {
            await expect(
                transform('@import "a.css";', {
                    resolveImport: true,
                    load: loader({ "a.css": '@import "./sub/../b.css";', "b.css": '@import "./a.css";' }),
                }),
            ).to.be.rejectedWith(/circular @import: .*a\.css -> .*b\.css -> .*a\.css$/);
        });
    });
}
