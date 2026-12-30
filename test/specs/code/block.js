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
    parseSync,
) {
    const root = new URL(dirname(import.meta.url) + "/../../../");

    describe("doParse block", function () {
        it("similar rules #1", function () {
            const file = `
.clear {
  width: 0;
  height: 0;
}

.clearfix:before {

  height: 0;
  width: 0;
}`;
            return transform(file, {
                minify: true,
            }).then((result) => expect(result.code).equals(`.clear,.clearfix:before{width:0;height:0}`));
        });

        it("similar rules #2", function () {
            const file = `
.clear {
  width: 0;
  height: 0;
}

.clearfix:before {

  height: 0;
  width: 0;
}`;
            return transform(file, {
                minify: true,
            }).then((result) => expect(result.code).equals(`.clear,.clearfix:before{width:0;height:0}`));
        });

        it("duplicated selector components #3", function () {
            const file = `

:is(.test input[type="text"]), .test input[type="text"], :is(.test input[type="text"], a) {
border-top-color: gold;
border-right-color: red;
border-bottom-color: gold;
border-left-color: red;
`;
            return transform(file, {
                minify: true,
            }).then((result) => expect(result.code).equals(`.test input[type=text],:is(.test input[type=text],a){border-color:gold red}`));
        });

        it("merge selectors #4", function () {
            const file = `

.blockquote {
    margin-bottom: 1rem;
    font-size: 1.25rem
}

.blockquote > :last-child {
    margin-bottom: 0
}

.blockquote-footer {
    margin-top: -1rem;
    margin-bottom: 1rem;
    font-size: .875em;
    color: #6c757d
}

.blockquote-footer::before {
    content: "— "
}

.img-fluid {
    max-width: 100%;
    height: auto
}

.img-thumbnail {
    padding: .25rem;
    background-color: var(--bs-body-bg);
    border: var(--bs-border-width) solid var(--bs-border-color);
    border-radius: var(--bs-border-radius);
    max-width: 100%;
    height: auto
}

`;
            return transform(file, {
                minify: true,
                features: Features.DEFAULT | Features.EXPAND_NESTING_RULES,
            }).then((result) =>
                expect(result.code).equals(
                    `.blockquote{margin-bottom:1rem;font-size:1.25rem}.blockquote>:last-child{margin-bottom:0}.blockquote-footer{margin-top:-1rem;margin-bottom:1rem;font-size:.875em;color:#6c757d}.blockquote-footer:before{content:"— "}.img-fluid,.img-thumbnail{max-width:100%;height:auto}.img-thumbnail{padding:.25rem;background-color:var(--bs-body-bg);border:var(--bs-border-width) solid var(--bs-border-color);border-radius:var(--bs-border-radius)}`,
                ),
            );
        });

        it("merge selectors #5", function () {
            const file = `

.nav-pills .nav-link.active, .nav-pills .show>.nav-link {
    color: var(--bs-nav-pills-link-active-color);
    background-color: var(--bs-nav-pills-link-active-bg)
}

`;
            return transform(file, {
                minify: true,
                features: Features.DEFAULT | Features.EXPAND_NESTING_RULES,
            }).then((result) =>
                expect(result.code).equals(
                    `.nav-pills .nav-link.active,.nav-pills .show>.nav-link{color:var(--bs-nav-pills-link-active-color);background-color:var(--bs-nav-pills-link-active-bg)}`,
                ),
            );
        });

        it("merge selectors #6", function () {
            const file = `

.foo-bar~div .special\\{ {
content: '\\21 now\\21';
}
.card {
    --bs-card-inner-border-radius: calc(var(--bs-border-radius) - (var(--bs-border-width)));
}

\\`;
            return transform(file, {
                minify: true,
            }).then((result) =>
                expect(result.code).equals(
                    `.foo-bar~div .special\\{{content:'!now!'}.card{--bs-card-inner-border-radius:calc(var(--bs-border-radius) - var(--bs-border-width))}`,
                ),
            );
        });

        it("merge selectors #7", function () {
            const file = `

@media (max-width: 575.98px) and (prefers-reduced-motion: reduce) {
    .offcanvas-sm {
        transition: none
    }
}

`;
            return transform(file, {
                minify: true,
            }).then((result) =>
                expect(result.code).equals(
                    `@media (width<=575.98px) and (prefers-reduced-motion:reduce){.offcanvas-sm{transition:none}}`,
                ),
            );
        });

        it("merge selectors #8", function () {
            const file = `

:root .fa-flip-both, :root .fa-flip-horizontal, :root .fa-flip-vertical, :root .fa-rotate-180, :root .fa-rotate-270, :root .fa-rotate-90 {
    -webkit-filter: none;
    filter: none
}

`;
            return transform(file, {
                minify: true,
                features: Features.DEFAULT | Features.EXPAND_NESTING_RULES,
            }).then((result) =>
                expect(result.code).equals(
                    `:root :is(.fa-flip-both,.fa-flip-horizontal,.fa-flip-vertical,.fa-rotate-180,.fa-rotate-270,.fa-rotate-90){-webkit-filter:none;filter:none}`,
                ),
            );
        });

        it("merge selectors #9", function () {
            const file = `
.bs-popover-auto[data-popper-placement^=top]>.popover-arrow,.bs-popover-top>.popover-arrow{bottom:calc(-1 * (var(--bs-popover-arrow-height)) - var(--bs-popover-border-width))}

`;
            return transform(file, {
                minify: true,
            }).then((result) =>
                expect(result.code).equals(
                    `.bs-popover-auto[data-popper-placement^=top]>.popover-arrow,.bs-popover-top>.popover-arrow{bottom:calc(-1*var(--bs-popover-arrow-height) - var(--bs-popover-border-width))}`,
                ),
            );
        });

        it("merge selectors #10", function () {
            const file = `

abbr[title], abbr[data-original-title], abbr>[data-original-title] {
    text-decoration: underline dotted;
    -webkit-text-decoration: underline dotted;
    cursor: help;
    border-bottom: 0;
    -webkit-text-decoration-skip-ink: none;
    text-decoration-skip-ink: none
}

`;
            return transform(file, {
                minify: true,
                features: Features.DEFAULT | Features.EXPAND_NESTING_RULES,
            }).then((result) =>
                expect(result.code).equals(
                    `abbr[title],abbr[data-original-title],abbr>[data-original-title]{text-decoration:underline dotted;-webkit-text-decoration:underline dotted;cursor:help;border-bottom:0;-webkit-text-decoration-skip-ink:none;text-decoration-skip-ink:none}`,
                ),
            );
        });

        it("merge at-rule & escape sequence #11", function () {
            const file = `

@media (max-width: 767px) {.main-heading { font-size: 32px; font-weight: 300; }}
@media (max-width: 767px) {.section { max-width: 100vw; padding-left: 16px; padding-right: 16px; }}
@media (max-width: 767px) {.hero-cta-form, .sign-in-form__third-party-container, .google-sign-in-cta-widget { margin-top: 0px; width: 100%; }}
@media (max-width: 767px) {.babybear\\:z-0 { z-index: 0; }}
@media (max-width: 767px) {.babybear\\:mr-0 { margin-right: 0px; }}
@media (max-width: 767px) {.babybear\\:hidden { display: none; }}
@media (max-width: 767px) {.babybear\\:min-h-\\[0\\] { min-height: 0px; }}

`;
            return transform(file, {
                minify: true,
            }).then((result) =>
                expect(result.code).equals(
                    `@media (width<=767px){.main-heading{font-size:32px;font-weight:300}.section{max-width:100vw;padding-left:16px;padding-right:16px}.hero-cta-form,.sign-in-form__third-party-container,.google-sign-in-cta-widget{margin-top:0;width:100%}.babybear\\:z-0{z-index:0}.babybear\\:mr-0{margin-right:0}.babybear\\:hidden{display:none}.babybear\\:min-h-\\[0\\]{min-height:0}}`,
                ),
            );
        });

        it("merge at-rule & escape sequence #12", function () {
            const file = `

@media (max-width: 767px) {.main-heading { font-size: 32px; font-weight: 300; }}
@media (max-width: 767px) {.section { max-width: 100vw; padding-left: 16px; padding-right: 16px; }}
@media (max-width: 767px) {.hero-cta-form, .sign-in-form__third-party-container, .google-sign-in-cta-widget { margin-top: 0px; width: 100%; }}
@media (max-width: 767px) {.babybear\\:z-0 { z-index: 0; }}
@media (max-width: 767px) {.babybear\\:mr-0 { margin-right: 0px; }}
@media (max-width: 767px) {.babybear\\:hidden { display: none; }}
@media (max-width: 767px) {.babybear\\:min-h-\\[0\\] { min-height: 0px; }}

`;
            return transform(file, {
                minify: true,
            }).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`@media (width<=767px) {
 .main-heading {
  font-size: 32px;
  font-weight: 300
 }
 .section {
  max-width: 100vw;
  padding-left: 16px;
  padding-right: 16px
 }
 .hero-cta-form,.sign-in-form__third-party-container,.google-sign-in-cta-widget {
  margin-top: 0;
  width: 100%
 }
 .babybear\\:z-0 {
  z-index: 0
 }
 .babybear\\:mr-0 {
  margin-right: 0
 }
 .babybear\\:hidden {
  display: none
 }
 .babybear\\:min-h-\\[0\\] {
  min-height: 0
 }
}`),
            );
        });

        it("comments #13", function () {
            const file = `
/* this is a comment */
.nav-pills .nav-link.active, .nav-pills .show>.nav-link {
    color: var(--bs-nav-pills-link-active-color);
    background-color: var(--bs-nav-pills-link-active-bg)
}

`;
            return parse(file, {
                minify: true,
            }).then((result) =>
                expect(
                    render(result.arena, result.ast, {
                        minify: false,
                        removeComments: true,
                        preserveLicense: true,
                    }).code,
                ).equals(`.nav-pills {
 .nav-link.active,.show>.nav-link {
  color: var(--bs-nav-pills-link-active-color);
  background-color: var(--bs-nav-pills-link-active-bg)
 }
}`),
            );
        });

        it("comments #14", function () {
            const file = `
/* this is a comment */
.nav-pills .nav-link.active, .nav-pills .show>.nav-link {
    color: var(--bs-nav-pills-link-active-color);
    background-color: var(--bs-nav-pills-link-active-bg)
}

`;
            return parse(file, {
                minify: true,
            }).then((result) =>
                expect(
                    render(result.arena, result.ast, {
                        minify: false,
                        removeComments: true,
                        preserveLicense: true,
                    }).code,
                ).equals(`.nav-pills {
 .nav-link.active,.show>.nav-link {
  color: var(--bs-nav-pills-link-active-color);
  background-color: var(--bs-nav-pills-link-active-bg)
 }
}`),
            );
        });

        it("comments #15", function () {
            const file = `

/* this is a comment */
.nav-pills .nav-link.active, .nav-pills .show>.nav-link {
/* this is a comment */
    color: var(--bs-nav-pills-link-active-color);
    background-color: var(--bs-nav-pills-link-active-bg)
}

`;
            return parse(file, {
                minify: true,
            }).then((result) =>
                expect(
                    render(result.arena, result.ast, {
                        minify: false,
                        removeComments: false,
                        preserveLicense: true,
                    }).code,
                ).equals(`/* this is a comment */
.nav-pills {
 .nav-link.active,.show>.nav-link {
  /* this is a comment */
  color: var(--bs-nav-pills-link-active-color);
  background-color: var(--bs-nav-pills-link-active-bg)
 }
}`),
            );
        });

        it("license comments #16", function () {
            const file = `
/*! this is a comment */
.nav-pills .nav-link.active, .nav-pills .show>.nav-link {
/*! this is a comment */
    color: var(--bs-nav-pills-link-active-color);
    background-color: var(--bs-nav-pills-link-active-bg)
}

`;
            return parse(file, {
                minify: true,
            }).then((result) =>
                expect(
                    render(result.arena, result.ast, {
                        minify: false,
                        removeComments: false,
                        preserveLicense: true,
                    }).code,
                ).equals(`/*! this is a comment */
.nav-pills {
 .nav-link.active,.show>.nav-link {
  /*! this is a comment */
  color: var(--bs-nav-pills-link-active-color);
  background-color: var(--bs-nav-pills-link-active-bg)
 }
}`),
            );
        });

        it("license comments #17", function () {
            const file = `
/*! this is a comment */
.nav-pills .nav-link.active, .nav-pills .show>.nav-link {
/*! this is a comment */
    color: var(--bs-nav-pills-link-active-color);
    background-color: var(--bs-nav-pills-link-active-bg)
}

`;
            return parse(file, {
                minify: true,
            }).then((result) =>
                expect(
                    render(result.arena, result.ast, {
                        minify: false,
                        removeComments: true,
                        preserveLicense: true,
                    }).code,
                ).equals(`/*! this is a comment */
.nav-pills {
 .nav-link.active,.show>.nav-link {
  /*! this is a comment */
  color: var(--bs-nav-pills-link-active-color);
  background-color: var(--bs-nav-pills-link-active-bg)
 }
}`),
            );
        });

        it("license comments #18", function () {
            const file = `
/*! this is a comment */
.nav-pills .nav-link.active, .nav-pills .show>.nav-link {
/*! this is a comment */
    color: var(--bs-nav-pills-link-active-color);
    background-color: var(--bs-nav-pills-link-active-bg) /*! this is a comment */
}

`;
            return parse(file, {
                minify: true,
            }).then((result) =>
                expect(
                    render(result.arena, result.ast, {
                        minify: false,
                        removeComments: true,
                        preserveLicense: true,
                    }).code,
                ).equals(`/*! this is a comment */
.nav-pills {
 .nav-link.active,.show>.nav-link {
  /*! this is a comment */
  color: var(--bs-nav-pills-link-active-color);
  background-color: var(--bs-nav-pills-link-active-bg) /*! this is a comment */
 }
}`),
            );
        });

        it("media query #19", function () {
            const file = `
       @media (resolution >= 2dppx) and (resolution <= 5dppx) {

/*! this is a comment */
.nav-pills .nav-link.active, .nav-pills .show>.nav-link {
/*! this is a comment */
    color: var(--bs-nav-pills-link-active-color);
    background-color: var(--bs-nav-pills-link-active-bg) /*! this is a comment */
}
}
`;
            return parse(file, {
                minify: true,
            }).then((result) =>
                expect(
                    render(result.arena, result.ast, {
                        minify: false,
                        removeComments: true,
                        preserveLicense: true,
                    }).code,
                ).equals(`@media (2x<=resolution<=5x) {
 /*! this is a comment */
 .nav-pills {
  .nav-link.active,.show>.nav-link {
   /*! this is a comment */
   color: var(--bs-nav-pills-link-active-color);
   background-color: var(--bs-nav-pills-link-active-bg) /*! this is a comment */
  }
 }
}`),
            );
        });

        it("media query #20", function () {
            const file = `
       
@media all {.site-header .logo { 
transition: all 0s ease 0s; flex: 0 1 auto; position: relative; align-self: stretch; display: flex; align-items: center; }}

`;
            return parse(file, {
                minify: true,
            }).then((result) =>
                expect(
                    render(result.arena, result.ast, {
                        minify: false,
                        removeComments: true,
                        preserveLicense: true,
                    }).code,
                ).equals(`.site-header .logo {
 transition: 0s;
 flex: 0 auto;
 position: relative;
 align-self: stretch;
 display: flex;
 align-items: center
}`),
            );
        });

        it("media query #20", function () {
            const file = `
      
a {
overflow-x: hidden;
overflow-y: hidden;

}
<!-- secret -->
.search-and-account a svg {
/* secret
`;
            return parse(file, {
                minify: true,
            }).then((result) =>
                expect(
                    render(result.arena, result.ast, {
                        minify: false,
                        features: Features.DEFAULT,
                        removeComments: true,
                        preserveLicense: true,
                    }).code,
                ).equals(`a {
 overflow: hidden
}`),
            );
        });

        it("selector attributes #21", function () {
            const file = `

:root || E[foo$="bar" i] {

--preferred-width: 20px;
}
.foo-bar ~ div \\\\ {
content: '\\21 now\\21';
}
\\`;
            return parse(file, {
                minify: true,
            }).then((result) =>
                expect(
                    render(result.arena, result.ast, {
                        minify: false,
                        removeComments: true,
                        preserveLicense: true,
                    }).code,
                ).equals(`:root||E[foo$=bar i] {
 --preferred-width: 20px
}
.foo-bar~div \\\\ {
 content: '!now!'
}`),
            );
        });

        it("namespace selector attribute #22", function () {
            const file = `

@namespace foo "http://www.example.com";
[foo|att="val"] { color: blue }
 [*|att] { color: yellow }
[|att] { color: green }
[att] { color: green }
\\`;
            return parse(file, {
                minify: true,
            }).then((result) =>
                expect(
                    render(result.arena, result.ast, {
                        minify: false,
                        removeComments: true,
                        preserveLicense: true,
                    }).code,
                ).equals(`@namespace foo "http://www.example.com";
[foo|att=val] {
 color: blue
}
[*|att] {
 color: #ff0
}
[|att],[att] {
 color: green
}`),
            );
        });
    });

    it("namespace selector attribute #23", function () {
        const file = `

.selector {
  background: repeat scroll 0% 0% / auto padding-box border-box none #0000;
  transition: none;
}

`;
        return transform(file).then((result) => expect(result.code).equals(`.selector{background:0 0;transition:none}`));
    });

    it("namespace selector attribute #24", function () {
        const file = `

.selector {
  background: repeat scroll 0% 0% / auto padding-box border-box none red;
  transition: none;
}

`;
        return transform(file).then((result) => expect(result.code).equals(`.selector{background:red;transition:none}`));
    });

    it("namespace selector attribute #25", function () {
        const file = `

.selector {
  background: repeat scroll 0% 0% / auto padding-box none red;
  transition: none;
}

`;
        return transform(file).then((result) =>
            expect(result.code).equals(`.selector{background:padding-box red;transition:none}`),
        );
    });

    it("namespace selector attribute #26", function () {
        const file = `

.selector {
  background: repeat scroll 0% 0% / auto border-box padding-box none red;
  transition: none;
}

`;
        return transform(file).then((result) =>
            expect(result.code).equals(`.selector{background:border-box padding-box red;transition:none}`),
        );
    });

    it("namespace selector attribute #27", function () {
        const file = `

.selector {
  background: repeat scroll 0% 0% / auto border-box none red;
  transition: none;
}

`;
        return transform(file).then((result) =>
            expect(result.code).equals(`.selector{background:border-box red;transition:none}`),
        );
    });

    it("render with parents #28", function () {
        const file = `

@media screen and (min-width: 40em) {
    .featurette-heading {
        font-size: 50px;
    }
    .a {
        color: red;
        width: 3px;
    }
}
`;
        return parse(file).then((result) => {
            const arena = result.arena;
            const node = arena.getChildAt(arena.getChildAt(arena.getChildAt(result.ast, 0), 1), 1);

            expect(render(arena, node, { withParents: true }).code).equals(
                `@media screen and (width>=40em){.a{width:3px}}`,
            );
        });
    });

    it("render without parents #29", function () {
        const file = `

@media screen and (min-width: 40em) {
    .featurette-heading {
        font-size: 50px;
    }
    .a {
        color: red;
        width: 3px;
    }
}
`;
        return parse(file).then((result) => {
            const arena = result.arena;
            const node = arena.getChildAt(arena.getChildAt(arena.getChildAt(result.ast, 0), 1), 1);

            expect(render(arena, node, { withParents: false }).code).equals(`width:3px`);
        });
    });

    it("do not merge pseudo class selectors #30", function () {
        const file = `

.invisible-scrollbar::-webkit-scrollbar {
  display: none;
}
.invisible-scrollbar::-moz-range-thumb {
  display: none;
}
.invisible-scrollbar:has(::-moz-range-thumb) {
  display: none;
}

`;
        return transform(file, {
            beautify: true,
            minify: true,
            features: Features.DEFAULT | Features.EXPAND_NESTING_RULES,
        }).then((result) =>
            expect(result.code).equals(`.invisible-scrollbar::-webkit-scrollbar {
 display: none
}
.invisible-scrollbar::-moz-range-thumb,.invisible-scrollbar:has(::-moz-range-thumb) {
 display: none
}`),
        );
    });

    it("do not merge pseudo class selectors #31", function () {
        const file = `

.invisible-scrollbar::-moz-range-thumb {
  display: none;
}
.invisible-scrollbar:has(::-moz-range-thumb) {
  display: none;
}

.invisible-scrollbar:is(::-moz-range-thumb) {
  display: none;
}

`;
        return transform(file, { features: Features.DEFAULT | Features.EXPAND_NESTING_RULES }).then((result) =>
            expect(result.code).equals(
                `.invisible-scrollbar::-moz-range-thumb,.invisible-scrollbar:has(::-moz-range-thumb){display:none}`,
            ),
        );
    });

    it("do not merge pseudo class selectors #32", function () {
        const file = `

.invisible-scrollbar::-webkit-scrollbar {
  display: none;
}
.invisible-scrollbar::-moz-range-thumb {
  display: none;
}
.invisible-scrollbar:has(::-moz-range-thumb) {
  display: none;
}

.invisible-scrollbar:is(::-moz-range-thumb) {
  display: none;
}

`;
        return parse(file, {}).then((result) =>
            expect(render(result.arena, result.ast).code).equals(
                `.invisible-scrollbar{&::-webkit-scrollbar{display:none}&::-moz-range-thumb,&:has(::-moz-range-thumb){display:none}}`,
            ),
        );
    });

    it("compound selector #33", function () {
        const file = `

:root {
--color: green;
}
._19_u :focus {
    color:  hsl(from var(--color) calc(h * 2) s l);
}
:root {
--preferred-width: 20px;
}
.foo-bar, div#flavor {
    width: calc(calc(var(--preferred-width) + 1px) / 3 + 5px);
    height: calc(100% / 4);}
`;
        return parse(file, { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES }).then((result) =>
            expect(render(result.arena, result.ast, { minify: false }).code).equals(`:root {
 /* --color: green */
}
._19_u :focus {
 color: navy
}
:root {
 /* --preferred-width: 20px */
}
.foo-bar,div#flavor {
 width: 12px;
 height: 25%
}`),
        );
    });

    it("compound selector #34", function () {
        const file = `

::selection {
  color: red;
}
`;
        return parse(file, { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES }).then((result) =>
            expect(render(result.arena, result.ast, { minify: false }).code).equals(`::selection {
 color: red
}`),
        );
    });

    it("attribute #35", function () {
        const file = `

            [data-theme="light blue"] .markdown-body, [data-theme="light grey"] .markdown-body{
                margin-left: 200px;
            }
            
            [data-theme="light blue"] .markdown-body p, [data-theme="light grey"] .markdown-body p {
                margin-left: 200px;
            }
`;
        return transform(file, { beautify: true }).then((result) =>
            expect(result.code)
                .equals(`[data-theme="light blue"] .markdown-body,[data-theme="light grey"] .markdown-body,[data-theme="light blue"] .markdown-body p,[data-theme="light grey"] .markdown-body p {
 margin-left: 200px
}`),
        );
    });

    it("duplicate declarations #36", function () {
        const file = `

.table {

    width: 100%;
    width: calc(100% + 40px);
    margin-left: 20px;
    margin-left: min(100% , 20px)
}
`;
        return transform(file, {
            beautify: true,
            removeDuplicateDeclarations: ["width"],
        }).then((result) =>
            expect(result.code).equals(`.table {
 width: 100%;
 width: calc(100% + 40px);
 margin-left: min(100%,20px)
}`),
        );
    });

    it("duplicate declarations #37", function () {
        const file = `

@media tv {

  .rule {
    
    width: 100%;
    width: calc(100% + 40px);
    margin-left: min(100% , 20px)
  }
}
    
@media tv {

  .rule {
    
    margin-left: min(100% , 20px)
  }
}

    #converted-text { color: color(from green display-p3 r calc(g + .2) b ); 
      background: -o-linear-gradient(top, white, black);
      background: -webkit-gradient(linear, left top, left bottom, from(white), to(black));
      background: linear-gradient(to bottom, white, black);}
`;
        return transform(file, {
            beautify: true,
            removeDuplicateDeclarations: ["background", "width"],
        }).then((result) =>
            expect(result.code).equals(`@media tv {
 .rule {
  width: 100%;
  width: calc(100% + 40px);
  margin-left: min(100%,20px)
 }
}
#converted-text {
 color: #00b400;
 background: -o-linear-gradient(top,#fff,#000);
 background: -webkit-gradient(linear,left top,left bottom,from(#fff),to(#000));
 background: linear-gradient(#fff,#000)
}`),
        );
    });

    it("duplicate declarations #38", function () {
        const file = `

.table tr:nth-child(even){background-color: #f2f2f2;}
`;
        return transform(file, {
            beautify: true,
        }).then((result) =>
            expect(result.code).equals(`.table tr:nth-child(2n) {
 background-color: #f2f2f2
}`),
        );
    });

    it("duplicate declarations #39", function () {
        const file = `

.table tr:nth-child(2n     +   1){background-color: #f2f2f2;}
`;
        return transform(file, {
            beautify: true,
        }).then((result) =>
            expect(result.code).equals(`.table tr:nth-child(odd) {
 background-color: #f2f2f2
}`),
        );
    });

    it("an+b #40", function () {
        const file = `
.table tr:nth-child(-02n -0 of li.list-group-item){background-color: #f2f2f2;}
`;
        return transform(file, {
            beautify: true,
        }).then((result) =>
            expect(result.code).equals(`.table tr:nth-child(-2n of li.list-group-item) {
 background-color: #f2f2f2
}`),
        );
    });

    it("an+b #41", function () {
        const file = `
.table tr:nth-child(-02n +0 of li.list-group-item){background-color: #f2f2f2;}
`;
        return transform(file, {
            beautify: true,
        }).then((result) =>
            expect(result.code).equals(`.table tr:nth-child(-2n of li.list-group-item) {
 background-color: #f2f2f2
}`),
        );
    });

    it("an+b #42", function () {
        const file = `
.table tr:nth-child(-02n+0 of li.list-group-item){background-color: #f2f2f2;}
`;
        return transform(file, {
            beautify: true,
        }).then((result) =>
            expect(result.code).equals(`.table tr:nth-child(-2n of li.list-group-item) {
 background-color: #f2f2f2
}`),
        );
    });

    it("an+b #43", function () {
        const file = `
.table tr:nth-child(-2n+0 of li.list-group-item){background-color: #f2f2f2;}
`;
        return transform(file, {
            beautify: true,
        }).then((result) =>
            expect(result.code).equals(`.table tr:nth-child(-2n of li.list-group-item) {
 background-color: #f2f2f2
}`),
        );
    });

    it("an+b #44", function () {
        const file = `
.table tr:nth-child(-n+0 of li.list-group-item){background-color: #f2f2f2;}
`;
        return transform(file, {
            beautify: true,
        }).then((result) =>
            expect(result.code).equals(`.table tr:nth-child(-n of li.list-group-item) {
 background-color: #f2f2f2
}`),
        );
    });

    it("bg-position #45", function () {
        const file = `


.markdown-body kbd {
  background:  #fff url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8' viewBox='0 0 8 8'%3e%3cpath fill='%2328a745' d='M2.3 6.73L.6 4.53c-.4-1.04.46-1.4 1.1-.8l1.1 1.4 3.4-3.8c.6-.63 1.6-.27 1.2.7l-4 4.6c-.43.5-.8.4-1.1.1z'/%3e%3c/svg%3e") center right 1.75rem/calc(0.75em + 0.375rem) calc(0.75em + 0.375rem) no-repeat;
}
`;
        return transform(file, {
            beautify: true,
        }).then((result) =>
            expect(result.code).equals(`.markdown-body kbd {
 background: #fff url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8' viewBox='0 0 8 8'%3e%3cpath fill='%2328a745' d='M2.3 6.73L.6 4.53c-.4-1.04.46-1.4 1.1-.8l1.1 1.4 3.4-3.8c.6-.63 1.6-.27 1.2.7l-4 4.6c-.43.5-.8.4-1.1.1z'/%3e%3c/svg%3e") center right 1.75rem/calc(.75em + .375rem) calc(.75em + .375rem) no-repeat
}`),
        );
    });

    it("if() #46", function () {
        const file = `

div-1 {
  background-image: if(
    else: none;
  );
}
div-2 {
  background-image: if(
  style(--scheme: ice): linear-gradient(#caf0f8, white, #caf0f8) ;
  else: none ;
);

div-3 {
  background-image: if(
    style(--scheme: ice): linear-gradient(#caf0f8, white, #caf0f8);
    style(--scheme: fire): linear-gradient(#ffc971, white, #ffc971);
    else: none;
  );
}
div-4 {
  background-image: if(
    
  );
}
`;
        return transform(file, {
            beautify: true,
        }).then((result) =>
            expect(result.code).equals(`div-1 {
 background-image: if(else: none)
}
div-2 {
 background-image: if(style(--scheme:ice): linear-gradient(#caf0f8,#fff,#caf0f8); else: none);
 div-3 {
  background-image: if(style(--scheme:ice): linear-gradient(#caf0f8,#fff,#caf0f8);style(--scheme:fire): linear-gradient(#ffc971,#fff,#ffc971); else: none)
 }
 div-4 {
  background-image: if()
 }
}`),
        );
    });

    // a number of stroke-width is a length in px
    it("stroke-width in px #47", function () {
        const cases = [
            ["stroke-width:2px", "stroke-width:2"],
            ["stroke-width:1.5px", "stroke-width:1.5"],
            ["stroke-width:.5PX", "stroke-width:.5"],
            ["stroke-width:1px, 2px", "stroke-width:1,2"],
            ["stroke-width:2px !important", "stroke-width:2!important"],
            ["stroke-width:2em", "stroke-width:2em"],
            ["stroke-width:10%", "stroke-width:10%"],
            ["stroke-width:var(--a, 2px)", "stroke-width:var(--a,2px)"],
        ];

        for (const [input, output] of cases) {
            expect(transformSync(`.a{${input}}`).code, input).equals(`.a{${output}}`);
        }
    });

    it("transform-origin #47", function () {
        const file = `

  .xl\:origin-bottom-left {
    transform-origin: bottom left;
  }
`;
        return transform(file, {
            beautify: true,
        }).then((result) =>
            expect(result.code).equals(`.xl:origin-bottom-left {
 transform-origin: 0 100%
}`),
        );
    });

    it("transform-origin #48", function () {
        const file = `
*,:before,:after {
 box-sizing: border-box
}
`;
        return transform(file, {
            beautify: true,
        }).then((result) =>
            expect(result.code).equals(`*,:before,:after {
 box-sizing: border-box
}`),
        );
    });

    it("wrapped function arguments #49", function () {
        const file = `

a {

width: calc(-2px *sign(-1);}
}
.transform {

font-family: random-item(--x, {Times, serif}, {Arial, sans-serif}, {Courier, monospace});
}
`;
        return transform(file, {
            beautify: true,
        }).then((result) =>
            expect(result.code).equals(`.transform {
 font-family: random-item(--x,{Times,serif},{Arial,sans-serif},{Courier,monospace})
}`),
        );
    });

    it("stream file #50", async () => {
        // const dir = resolve((import.meta.dirname ?? dirname(new URL(import.meta.url).pathname)) + "/../..").absolute;
        // const file = `@import '${dir}/files/css/line-awesome.css`;

        const url = new URL(import.meta.url);
        url.pathname = dirname(url.pathname) + "/../../files/css/bootstrap-4.css";

        const options = {
            file: url.pathname.replace(root.pathname, ""),
            beautify: true,
        };

        return Promise.all([transform(options), transform({ ...options, asStream: true })]).then(
            async ([result1, result2]) => {
                return expect(result1.code).equals(result2.code);
            },
        );
    });

    it("stream file #51", async () => {
        const url = new URL(import.meta.url);
        url.pathname = dirname(url.pathname) + "/../../files/css/tailwind.css";

        const options = {
            file: url.pathname.replace(root.pathname, ""),
            beautify: true,
        };

        return Promise.all([transform(options), transform({ ...options, asStream: true })]).then(
            async ([result1, result2]) => {
                return expect(result1.code).equals(result2.code);
            },
        );
    });

    it("escaped new line #52", async () => {
        const options = {
            input: `
    
a[title="a not s\\
 o very long title"] {
  
color: blue;

width: :70.710704852px;
}`,
            beautify: true,
        };

        const result = transformSync(options);

        return expect(result.code).equals(`a[title="a not so very long title"] {
 color: blue
}`);
    });

    it("escaped new line #53", async () => {
        const options = {
            input: `
    
    @media (width >= 600px) and (width <= 1400px) {
       
    a[title="a not s\\
 o very long title"] {
  
color: blue;
    .s {
    background: url("star.gif" );
}
    `,
            beautify: true,
        };

        const result = transformSync(options);

        return expect(result.code).equals(`@media (600px<=width<=1400px) {
 a[title="a not so very long title"] {
  color: blue;
  .s {
   background: url(star.gif)
  }
 }
}`);
    });

    it("escaped new line #54", async () => {
        const options = {
            input: `
    
    @media (min-width : 600px) and (max-width : 1400px) {
       
    a[title="a not s\\
 o very long title"] {
  
color: blue;
    .s {
    background: url("star.gif" );
}
    `,
            beautify: true,
        };

        const result = transformSync(options);

        return expect(result.code).equals(`@media (600px<=width<=1400px) {
 a[title="a not so very long title"] {
  color: blue;
  .s {
   background: url(star.gif)
  }
 }
}`);
    });

    it("escaped new line #55", async () => {
        const options = {
            input: `
    
    .s {
    background: url("star.gif" crossorigin(anonymous));
}
    `,
            beautify: true,
        };

        const result = transformSync(options);

        return expect(result.code).equals(`.s {
 background: url(star.gif crossorigin(anonymous))
}`);
    });

    it("escaped new line #56", async () => {
        const options = {
            input: `
    
    .s {
    background: url(star.gif /* */ crossorigin(anonymous));
}

    .s2 {
    background: url(star.gif crossorigin(anonymous));
}

@font-face {
    
    src: url(icons-gradient-var.woff2);
}
    `,
            beautify: true,
        };

        const result = transformSync(options);

        return expect(result.code).equals(`.s {
 background: url()
}
.s2 {
 background: url(star.gif crossorigin(anonymous))
}
@font-face {
 src: url(icons-gradient-var.woff2)
}`);
    });

    it("escaped new line #57", async () => {
        const options = {
            input: `
    
    .s {

    height: calc(1px * (NaN + 1));
    width: calc(NaN + 1 + calc(NaN - 1 + calc(NaN / 1 + calc(NaN * 1))));
}

    `,
            beautify: true,
        };

        const result = transformSync(options);

        return expect(result.code).equals(`.s {
 height: calc(1px*NaN);
 width: calc(NaN)
}`);
    });

    it("escaped new line #58", async () => {
        const options = {
            input: `
    
    @media (min-width: 300px) and (max-width: 768px){
    .s {
  
    top: calc(NaN * 1px);
    line-height: calc(NaN * 1);
  color: alpha(from red/calc(0/0));
  background: alpha(from red/calc(pi/0));
    height: calc(1px * (NaN + 1));  
    width: calc(NaN + 1 + calc(NaN - 1 + calc(NaN / 1 + calc(NaN * 1))));
    margin-left: calc(infinity + 1 + calc(infinity - 1 + calc(infinity / 1 + calc(infinity * 1))));
    margin-right: calc(infinity + 1px + calc(infinity - 1 + calc(infinity / 1 + calc(infinity * 1))));

}


    `,
            beautify: true,
        };

        const result = transformSync(options);

        return expect(result.code).equals(`@media (300px<=width<=768px) {
 .s {
  top: calc(NaN*1px);
  line-height: calc(NaN);
  color: #f000;
  background: red;
  height: calc(1px*NaN);
  width: calc(NaN);
  margin-left: calc(1/0);
  margin-right: calc(1/0 + 1px)
 }
}`);
    });

    it("match or starts with #59", async () => {
        const options = {
            input: `
    
 .c [lang|="en"], col || td{
color: rgb(from rgb(20% 40%  60% / 80%) r g b / calc(alpha / 2));


    `,
            beautify: true,
        };

        const result = transformSync(options);

        return expect(result.code).equals(`.c [lang|=en],col||td {
 color: #3696
}`);
    });

    it("match or starts with #60", async () => {
        const options = {
            input: `
    
   {
    
   @media (prefers-color-scheme: dark) {
    .s {

        color: #343
    }
   }

   width: 12px;
    color:
 alpha(from var(--mycolor)  / none);
}
:root {
--mycolor:  device-cmyk(none 0.81 0.81 0.3);
}
    .s {
    
    color:
 alpha(from var(--mycolor)  / none);


    `,
            beautify: true,
            features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
        };

        const result = transformSync(options);

        return expect(result.code).equals(`.s {
 color: alpha(from #b32222/none)
}`);
    });

    it("match or starts with #61", async () => {
        const options = {
            input: `
    
   {
    
   @media (prefers-color-scheme: dark) {
    .s {

        color: #343
    }
   }

   width: 12px;
    color:
 alpha(from var(--mycolor)  / none);
}
:root {
--mycolor:  device-cmyk(none 0.81 0.81 0.3);
}
    .s {
    
    color:
 alpha(from var(--mycolor)  / none);


    `,
            beautify: true,
            features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
        };

        return transform(options).then((result) =>
            expect(result.code).equals(`.s {
 color: alpha(from #b32222/none)
}`),
        );
    });

    it("honor!important flag when merging declarations #62", async () => {
        const options = {
            input: `
    
    button {
            	line-height: 2.5 !important;
            	line-height: 1.5;
            }
    `,
            beautify: true,
        };

        return transform(options).then((result) =>
            expect(result.code).equals(`button {
 line-height: 2.5!important
}`),
        );
    });

    it("color-mix() with powerless components #63", async () => {
        const options = {
            input: `
    
    button {
    
color: color-mix(in hsl, hwb(none none none), hsl(11 33 44));
color: color-mix(in hsl, lch(none none 180), hsl(11 33 44));
color: color-mix(in srgb, white, black);
color: color-mix(in oklch, oklch(0.783 0.108 326.5 / 0.5), oklch(0.392 0.4 0 / none));

    color: color-mix(in srgb, color(display-p3 none none none), color(srgb 0.11 0.33 0.44));
color: color-mix(in oklch, oklch(78.3% 0.108 326.5), oklch(39.2% 0.4 none)) ;



            }
    `,
            beautify: true,
            features: Features.DEFAULT & ~Features.REMOVE_DUPLICATE_DECLARATIONS,
        };

        return transform(options).then((result) =>
            expect(result.code).equals(`button {
 color: #c84528;
 color: #95594b;
 color: grey;
 color: #d700a280;
 color: #1c5470;
 color: #c322c9
}`),
        );
    });

    it("color-mix() with powerless components #64", async () => {
        const options = {
            input: `
    
    button {
    
color: color-mix(in hsl, hwb(none none none), hsl(11 33 44));
color: color-mix(in hsl, lch(none none 180), hsl(11 33 44));
color: color-mix(in srgb, white, black);
color: color-mix(in oklch, oklch(0.783 0.108 326.5 / 0.5), oklch(0.392 0.4 0 / none));

    color: color-mix(in srgb, color(display-p3 none none none), color(srgb 0.11 0.33 0.44));
color: color-mix(in oklch, oklch(78.3% 0.108 326.5), oklch(39.2% 0.4 none)) ;



            }
    `,
            beautify: true,
            features: Features.DEFAULT & ~Features.REMOVE_DUPLICATE_DECLARATIONS,
            convertColor: ColorType.SRGB,
        };

        return transform(options).then((result) =>
            expect(result.code).equals(`button {
 color: color(srgb .78255 .272052 .15745);
 color: color(srgb .5852 .34804 .2948);
 color: color(srgb .5 .5 .5);
 color: color(srgb .843871 -.026576 .636172/50%);
 color: color(srgb .11 .33 .44);
 color: color(srgb .764947 .131643 .788822)
}`),
        );
    });

    it("user defined dimension #65", async () => {
        const options = {
            input: `
    
.module {
  margin-block: 1.5--bs;
  border-block: .5--bs;
  /* gives a vertical margin of 12px,
     and vertical border of 4px */
}
    `,
            beautify: true,
        };

        return transform(options).then((result) =>
            expect(result.code).equals(`.module {
 margin-block: 1.5--bs;
 border-block: .5--bs
}`),
        );
    });

    it("!important declarations are not overridden by later declarations #66", async () => {
        const options = {
            input: `.a{color:red !important;color:blue}
.a{color:Coral!important}
.a{color:blue}`,
            beautify: true,
        };

        return transform(options).then((result) =>
            expect(result.code).equals(`.a {
 color: coral!important
}`),
        );
    });

    it("!important declaration in a single rule #67", async () => {
        return Promise.all([
            transform(`.a{color:red !important;color:blue}`).then((result) =>
                expect(result.code).equals(`.a{color:red!important}`),
            ),
            transform(`.a{color:blue;color:red !important}`).then((result) =>
                expect(result.code).equals(`.a{color:red!important}`),
            ),
            transform(`.a{color:red !important;color:blue !important}`).then((result) =>
                expect(result.code).equals(`.a{color:blue!important}`),
            ),
            transform(`.a{color:red;color:blue}`).then((result) => expect(result.code).equals(`.a{color:blue}`)),
        ]);
    });

    it("the rules keep their order when their shared declarations are merged #68", async () => {
        return Promise.all([
            // an element with both classes is blue
            transform(`.a{color:red;width:3px}.b{color:blue;width:3px}`).then((result) =>
                expect(result.code).equals(`.a,.b{width:3px}.a{color:red}.b{color:blue}`),
            ),
            // the first rule has more declarations than the second
            transform(`.a{color:red;top:0;left:0;width:3px}.b{color:blue;width:3px}`).then((result) =>
                expect(result.code).equals(`.a,.b{width:3px}.a{color:red;top:0;left:0}.b{color:blue}`),
            ),
            // the second rule has more declarations than the first
            transform(`.a{color:red;width:3px}.b{color:blue;top:0;left:0;width:3px}`).then((result) =>
                expect(result.code).equals(`.a,.b{width:3px}.a{color:red}.b{color:blue;top:0;left:0}`),
            ),
        ]);
    });
}
