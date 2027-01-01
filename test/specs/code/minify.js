import { MergeRulesEnum, Features, ParseMode, EnumAstNodeStatus } from "../../../dist/ast/types.js";

export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ColorType, EnumToken, ModuleCaseTransformEnum, ModuleScopeEnumOptions, transformSync, parseSync) {
    const css = `
:root {
--color: green;
}
._19_u :focus {
    color:  hsl(from var(--color) calc(h * 2) s l);
}
:root {
--preferred-width: 20px;
}
.foo-bar {
    width: calc(calc(var(--preferred-width) + 1px) / 3 + 5px);
    height: calc(100% / 4);}


.foo {
 width: 12px;
 height: 25%
}


`;

    describe("minify passes", function () {
        it("single pass #1", function () {
            return transform(css, {
                features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                beautify: true,
                pass: 1,
            }).then((result) =>
                expect(result.code).equals(`._19_u :focus {
 color: navy
}
.foo-bar {
 width: 12px;
 height: 25%
}
.foo {
 width: 12px;
 height: 25%
}`),
            );
        });

        it("multiple passes #2", function () {
            return transform(css, {
                features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                beautify: true,
                pass: 2,
            }).then((result) =>
                expect(result.code).equals(`._19_u :focus {
 color: navy
}
.foo-bar,.foo {
 width: 12px;
 height: 25%
}`),
            );
        });

        it("-webkit-linear-gradient() angle #3", function () {
            return transform(
                `
  .xl\:origin-bottom-left {
    background-image:-webkit-linear-gradient( 30deg, red, blue);
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl:origin-bottom-left {
 background-image: linear-gradient(60deg,red,blue)
}`),
            );
        });

        it("-webkit-linear-gradient() left #4", function () {
            return transform(
                `
  .xl\:origin-bottom-left {
    background-image:-webkit-linear-gradient( left, red, blue);
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl:origin-bottom-left {
 background-image: linear-gradient(90deg,red,blue)
}`),
            );
        });

        it("-webkit-linear-gradient() right #5", function () {
            return transform(
                `
  .xl\:origin-bottom-left {
    background-image:-webkit-linear-gradient( right, red, blue);
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl:origin-bottom-left {
 background-image: linear-gradient(270deg,red,blue)
}`),
            );
        });

        it("-webkit-linear-gradient() top #6", function () {
            return transform(
                `
  .xl\:origin-bottom-left {
    background-image:-webkit-linear-gradient( top, red, blue);
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl:origin-bottom-left {
 background-image: linear-gradient(red,blue)
}`),
            );
        });

        it("-webkit-linear-gradient() top right #7", function () {
            return transform(
                `
  .xl\:origin-bottom-left {
    background-image:-webkit-linear-gradient( top right, red, blue);
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl:origin-bottom-left {
 background-image: linear-gradient(to bottom left,red,blue)
}`),
            );
        });

        it("-webkit-linear-gradient() top left #8", function () {
            return transform(
                `
  .xl\:origin-bottom-left {
    background-image:-webkit-linear-gradient( top left, red, blue);
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl:origin-bottom-left {
 background-image: linear-gradient(to bottom right,red,blue)
}`),
            );
        });

        it("-webkit-linear-gradient() bottom #9", function () {
            return transform(
                `
  .xl\:origin-bottom-left {
    background-image:-webkit-linear-gradient( bottom, red, blue);
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl:origin-bottom-left {
 background-image: linear-gradient(0,red,blue)
}`),
            );
        });

        it("-webkit-linear-gradient() bottom right #10", function () {
            return transform(
                `
  .xl\:origin-bottom-left {
    background-image:-webkit-linear-gradient( bottom right, red, blue);
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl:origin-bottom-left {
 background-image: linear-gradient(to top left,red,blue)
}`),
            );
        });

        it("-webkit-linear-gradient() bottom left #11", function () {
            return transform(
                `
  .xl\:origin-bottom-left {
    background-image:-webkit-linear-gradient( bottom left, red, blue);
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl:origin-bottom-left {
 background-image: linear-gradient(to top right,red,blue)
}`),
            );
        });

        it("-webkit-linear-gradient() bottom left #11", function () {
            return transform(
                `
  .xl\:origin-bottom-left {
    background-image:-webkit-linear-gradient( bottom left, red, blue);
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl:origin-bottom-left {
 background-image: linear-gradient(to top right,red,blue)
}`),
            );
        });

        it("-o-linear-gradient() #12", function () {
            return transform(
                `
  
  .xl\\:origin-bottom-left2 {
 background: -o-linear-gradient(-90deg,#fff,#000);
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left2 {
 background: linear-gradient(#fff,#000)
}`),
            );
        });

        it(" -webkit-radial-gradient() #13", function () {
            return transform(
                `
  
  .xl\\:origin-bottom-left {
    background: -webkit-radial-gradient(center, circle closest-side , red 0%, blue 100%);
}
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: radial-gradient(circle closest-side,red,blue)
}`),
            );
        });

        it(" radial-gradient() #14", function () {
            return transform(
                `
  
  .xl\\:origin-bottom-left {
    background: radial-gradient(circle at center in hsl longer hue, red 0, blue, green 100%);
}
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: radial-gradient(circle in hsl longer hue,red,blue,green)
}`),
            );
        });

        it(" radial-gradient() #15", function () {
            return transform(
                `
  
  .xl\\:origin-bottom-left {
    background: radial-gradient(circle at 50% 0, rgb(255 0 0 / 50%), transparent 70.71%);
}
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: radial-gradient(circle at top,#ff000080,#0000 70.71%)
}`),
            );
        });

        it(" radial-gradient() #16", function () {
            return transform(
                `
  
  .xl\\:origin-bottom-left {
    background: radial-gradient(ellipse at 50% 0, rgb(255 0 0 / 50%), transparent 70.71%);
}
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: radial-gradient(at top,#ff000080,#0000 70.71%)
}`),
            );
        });

        it(" radial-gradient() #17", function () {
            return transform(
                `
  
  .xl\\:origin-bottom-left {
    background: radial-gradient(ellipse at 50% 50%, rgb(255 0 0 / 50%), transparent 70.71%);
}
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: radial-gradient(#ff000080,#0000 70.71%)
}`),
            );
        });

        it(" radial-gradient() #17", function () {
            return transform(
                `
  
  .xl\\:origin-bottom-left {
    background: radial-gradient(closest-side ellipse at 50% 50%, rgb(255 0 0 / 50%), transparent 70.71%);
}
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: radial-gradient(closest-side,#ff000080,#0000 70.71%)
}`),
            );
        });

        it(" linear-gradient() #18", function () {
            return transform(
                `
  
  .xl\\:origin-bottom-left {
    background: linear-gradient(45deg, red 0%, blue 100%);
}
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: linear-gradient(45deg,red,blue)
}`),
            );
        });

        it(" linear-gradient() #18", function () {
            return transform(
                `
  
  .xl\\:origin-bottom-left {
    background: linear-gradient(45deg, red 0%, blue 50% 100%);
}
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: linear-gradient(45deg,red,blue 50% 100%)
}`),
            );
        });

        it(" linear-gradient() #19", function () {
            return transform(
                `
  
  .xl\\:origin-bottom-left {
    background: linear-gradient(45deg, red 0%, blue 50%, blue 100%);
}
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: linear-gradient(45deg,red,blue 50% 100%)
}`),
            );
        });

        it(" linear-gradient() #20", function () {
            return transform(
                `
  
  .xl\\:origin-bottom-left {
    background: linear-gradient(red 0%, orange 25%, yellow 50%, green 75%, blue 100%);
}
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: linear-gradient(red,orange,#ff0,green,blue)
}`),
            );
        });

        it(" conic-gradient() #21", function () {
            return transform(
                `
  
  .xl\\:origin-bottom-left {
    background: conic-gradient(from 0deg at 50% 50%, red 0deg, orange 90deg, yellow 180deg, green 270deg, blue 360deg);
}
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: conic-gradient(red,orange,#ff0,green,blue)
}`),
            );
        });

        it(" -webkit-gradient(linear) #22", function () {
            return transform(
                `
  
  .xl\\:origin-bottom-left {
    background: -webkit-gradient( linear, left top, right bottom, from(#ff0), color-stop(0.5, orange), to(rgb(255, 0, 0) ));
}
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: linear-gradient(to bottom right,#ff0,orange,red)
}`),
            );
        });

        it(" conic-gradient() #23", function () {
            return transform(
                `
  
  .xl\\:origin-bottom-left {
    background: conic-gradient(from 0deg at 50% 50%, red 0deg, red 90deg, yellow 180deg, green 270deg, blue 360deg);
}
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: conic-gradient(red 0 90deg,#ff0,green,blue)
}`),
            );
        });

        it(" conic-gradient() #24", function () {
            return transform(
                `
  
 .xl\\:origin-bottom-left {
background: conic-gradient(in hsl longer hue, red 0deg, red 90deg, yellow 180deg, green 270deg, blue 360deg);
}

`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: conic-gradient(in hsl longer hue,red 0 90deg,#ff0,green,blue)
}`),
            );
        });

        it(" conic-gradient() #25", function () {
            return transform(
                `
  
 .xl\\:origin-bottom-left {
background: conic-gradient(red 40grad, 80grad, blue 360grad);

`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: conic-gradient(red 36deg,72deg,blue 324deg)
}`),
            );
        });

        it(" conic-gradient() #25", function () {
            return transform(
                `
  
 .xl\\:origin-bottom-left {
background: conic-gradient(red 40grad, 80grad, blue 360grad, black 400grad, black 450grad);

`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: conic-gradient(red 36deg,72deg,blue 324deg,#000 1turn 405deg)
}`),
            );
        });

        it(" conic-gradient() #26", function () {
            return transform(
                `
  
 .xl\\:origin-bottom-left {
background:  conic-gradient(white 90deg, black 0.25turn 0.5turn, white calc(2*pi * 1rad) calc(pi * 1.5rad), black 300grad);

`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`.xl\\:origin-bottom-left {
 background: conic-gradient(#fff 90deg,#000 90deg .5turn,#fff 1turn 270deg,#000 270deg)
}`),
            );
        });

        it(" conic-gradient() #27", function () {
            return transform(
                `
  
  a:hover {
    background: conic-gradient(from 0.25turn at left center, black 0.25turn 0.5turn, white calc(2*pi * 1rad) calc(pi * 1.5rad), black 300grad);;
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`a:hover {
 background: conic-gradient(from 90deg at 0,#000 90deg .5turn,#fff 1turn 270deg,#000 270deg)
}`),
            );
        });

        it(" conic-gradient() #28", function () {
            return transform(
                `
  
  a:hover {
    background: conic-gradient(from 0.25turn at top center, black 0.25turn 0.5turn, white calc(2*pi * 1rad) calc(pi * 1.5rad), black 300grad);;
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`a:hover {
 background: conic-gradient(from 90deg at top,#000 90deg .5turn,#fff 1turn 270deg,#000 270deg)
}`),
            );
        });

        it(" conic-gradient() #29", function () {
            return transform(
                `
  
  a:hover {
    background: conic-gradient(from 0.25turn at bottom center, black 0.25turn 0.5turn, white calc(2*pi * 1rad) calc(pi * 1.5rad), black 300grad);;
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`a:hover {
 background: conic-gradient(from 90deg at bottom,#000 90deg .5turn,#fff 1turn 270deg,#000 270deg)
}`),
            );
        });

        it(" conic-gradient() #30", function () {
            return transform(
                `
  
  a:hover {
    background: conic-gradient(from 0.25turn at right center, black 0.25turn 0.5turn, white calc(2*pi * 1rad) calc(pi * 1.5rad), black 300grad);;
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`a:hover {
 background: conic-gradient(from 90deg at 100%,#000 90deg .5turn,#fff 1turn 270deg,#000 270deg)
}`),
            );
        });

        it(" conic-gradient() #31", function () {
            return transform(
                `
  
  a:hover {
    background: conic-gradient(from 0.25turn at bottom left, black 0.25turn 0.5turn, white calc(2*pi * 1rad) calc(pi * 1.5rad), black 300grad);;
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`a:hover {
 background: conic-gradient(from 90deg at 0 100%,#000 90deg .5turn,#fff 1turn 270deg,#000 270deg)
}`),
            );
        });

        it(" conic-gradient() #32", function () {
            return transform(
                `
  
  a:hover {
    background: conic-gradient(from 0.25turn at bottom right, black 0.25turn 0.5turn, white calc(2*pi * 1rad) calc(pi * 1.5rad), black 300grad);;
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`a:hover {
 background: conic-gradient(from 90deg at 100% 100%,#000 90deg .5turn,#fff 1turn 270deg,#000 270deg)
}`),
            );
        });

        it(" conic-gradient() #33", function () {
            return transform(
                `
  
  a:hover {
    background: conic-gradient(from 0.25turn at top left, black 0.25turn 0.5turn, white calc(2*pi * 1rad) calc(pi * 1.5rad), black 300grad);;
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`a:hover {
 background: conic-gradient(from 90deg at 0 0,#000 90deg .5turn,#fff 1turn 270deg,#000 270deg)
}`),
            );
        });

        it(" conic-gradient() #34", function () {
            return transform(
                `
  
  a:hover {
    background: conic-gradient(from 0.25turn at top right, black 0.25turn 0.5turn, white calc(2*pi * 1rad) calc(pi * 1.5rad), black 300grad);;
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`a:hover {
 background: conic-gradient(from 90deg at 100% 0,#000 90deg .5turn,#fff 1turn 270deg,#000 270deg)
}`),
            );
        });

        it(" conic-gradient() #35", function () {
            return transform(
                `
  
  a:hover {
    background: conic-gradient(from 0.25turn at 50%, black 0.25turn 0.5turn, white calc(2*pi * 1rad) calc(pi * 1.5rad), black 300grad);;
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`a:hover {
 background: conic-gradient(from 90deg,#000 90deg .5turn,#fff 1turn 270deg,#000 270deg)
}`),
            );
        });

        it(" conic-gradient() #36", function () {
            return transform(
                `
  
  a:hover {
    background: conic-gradient(from 0.25turn at 0 50%, black 0.25turn 0.5turn, white calc(2*pi * 1rad) calc(pi * 1.5rad), black 300grad);;
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`a:hover {
 background: conic-gradient(from 90deg at 0,#000 90deg .5turn,#fff 1turn 270deg,#000 270deg)
}`),
            );
        });

        it(" conic-gradient() #37", function () {
            return transform(
                `
  
  a:hover {
    background: conic-gradient(from 0.25turn at 50% 0, black 0.25turn 0.5turn, white calc(2*pi * 1rad) calc(pi * 1.5rad), black 300grad);;
  }
`,
                {
                    features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                    beautify: true,
                    pass: 2,
                },
            ).then((result) =>
                expect(result.code).equals(`a:hover {
 background: conic-gradient(from 90deg at top,#000 90deg .5turn,#fff 1turn 270deg,#000 270deg)
}`),
            );
        });
    });

    describe("minify prelude tokens", function () {
        it("at-rule prelude tokens #1", function () {
            // the prelude tokens are not parsed from the at-rule name
            return parse(
                `@font-face { font-family: x; src: url(a.woff) } @media screen { .a { color: red } } @media screen { .b { color: red } }`,
            ).then((result) => {
                const arena = result.arena;
                const preludes = [];

                for (let node = arena.firstChild[result.ast]; node != 0; node = arena.nextSibling[node]) {
                    preludes.push([
                        arena.resolveString(arena.name[node]),
                        arena.tokens(node).map((token) => arena.resolveString(arena.stringValue[token])),
                    ]);
                }

                expect(preludes).deep.equals([
                    ["font-face", []],
                    ["media", ["screen"]],
                ]);
            });
        });
    });

    describe("minify rule merge size", function () {
        it("a merge that repeats the selector of a rule is not kept #1", function () {
            // the declarations of html are shared with the next rule: the merge would repeat the selector of the next
            // rule (html,body,...{margin:0;padding:0;border:0}body,...{font:inherit;vertical-align:baseline})
            const css = `html{margin:0;padding:0;border:0}body,div,span,object,iframe,h1,h2,h3,h4,h5,h6,p{margin:0;padding:0;border:0;font-size:100%;font:inherit;vertical-align:baseline}`;

            expect(transformSync(css).code).equals(
                "html{margin:0;padding:0;border:0}body,div,span,object,iframe,h1,h2,h3,h4,h5,h6,p{margin:0;padding:0;border:0;font:inherit;vertical-align:baseline}",
            );
        });

        it("the minified css is not larger than the fast mode output #2", function () {
            return readFile(
                (import.meta.dirname ?? dirname(new URL(import.meta.url).pathname)) + "/../../files/css/blueprint.css",
                "utf-8",
            ).then((css) => {
                // the fast mode of the readme: minify: false
                const fast = transformSync({
                    input: css,
                    minify: false,
                    beautify: false,
                    features: Features.DEFAULT,
                    removeComments: true,
                    convertColor: true,
                    minifyValues: true,
                });
                const minified = transformSync(css);

                expect(minified.code.length).to.be.at.most(fast.code.length);
            });
        });
    });

    describe("minify shorthand without keywords", function () {
        it("text-emphasis #1", function () {
            // text-emphasis-color has no keyword: the minifier threw `Cannot read properties of undefined`
            expect(transformSync(".a{text-emphasis:none}").code).equals(".a{text-emphasis:none}");
            expect(transformSync(".a{text-emphasis-style:dot;text-emphasis-color:red}").code).equals(
                ".a{text-emphasis:red dot}",
            );
            expect(transformSync(".a{text-emphasis-color:red;text-emphasis-style:none}").code).equals(
                ".a{text-emphasis:red}",
            );
        });
    });
    describe("universal selector", function () {
        it("universal selector followed by a combinator #1", function () {
            // the universal selector was removed before a combinator: `.foo *+.x` became `.foo +.x`
            expect(transformSync(".foo{color:blue}.foo *{color:red}.foo *+.x{color:blue}").code).equals(
                ".foo{color:blue;*{color:red;+.x{color:blue}}}",
            );
        });

        it("universal selector followed by a descendant combinator #2", function () {
            expect(
                transformSync(
                    ".a * .b{color:red}.c *>.d{color:blue}* span{color:green}* .dark{color:#000}*.x{top:0}.y *:hover{top:1px}",
                ).code,
            ).equals(".a * .b{color:red}.c *>.d{color:blue}span{color:green}* .dark{color:#000}.x{top:0}.y :hover{top:1px}");
        });

        it("universal selector with a namespace #3", function () {
            expect(transformSync("*|*{color:red}ns|*.x{color:blue}").code).equals("*|*{color:red}ns|*.x{color:blue}");
        });
    });

    describe("factor selectors", function () {
        it("descendant selectors are not compound selectors #1", function () {
            // `.foo .b,.foo .c` was factored into `.foo:is(.b,.c)`
            expect(
                transformSync(".foo{color:blue}.foo .b{color:blue}.foo .c{color:blue}", { features: Features.DEFAULT | Features.EXPAND_NESTING_RULES }).code,
            ).equals(".foo,.foo .b,.foo .c{color:blue}");
        });

        it("descendant selectors are not compound selectors #2", function () {
            expect(
                transformSync(
                    ".foo .very-long-a,.foo .very-long-b,.foo .very-long-c{color:blue}.bar.very-long-a,.bar.very-long-b{color:red}",
                    { features: Features.DEFAULT | Features.EXPAND_NESTING_RULES },
                ).code,
            ).equals(
                ".foo :is(.very-long-a,.very-long-b,.very-long-c){color:blue}.bar.very-long-a,.bar.very-long-b{color:red}",
            );
        });
    });

    describe("@property rule", function () {
        it("the unit of the initial value is kept #1", function () {
            // `0` is not a valid <angle> or <percentage>: the @property rule was invalid
            expect(
                transformSync(
                    '@property --a{syntax:"<angle>";inherits:false;initial-value:0deg}@property --b{syntax:"<percentage>";inherits:false;initial-value:0%}',
                ).code,
            ).equals(
                '@property --a{syntax:"<angle>";inherits:false;initial-value:0deg}@property --b{syntax:"<percentage>";inherits:false;initial-value:0%}',
            );
        });
    });

    describe("@apply rule", function () {
        it("the declarations are not moved across @apply #1", function () {
            expect(
                transformSync(
                    ".c{margin-top:0;@apply --m(red,blue);width:1px;margin-right:0;margin-bottom:0;margin-left:0}.d{@apply --m;width:1px}",
                ).code,
            ).equals(
                ".c{margin-top:0;@apply --m(red,blue);width:1px;margin-right:0;margin-bottom:0;margin-left:0}.d{@apply --m;width:1px}",
            );
        });

        it("the declarations are not moved across @apply with a contents block #2", function () {
            expect(transformSync(".q{top:0;@apply --y{color:blue}left:0}.r{@apply --z{}}").code).equals(
                ".q{top:0;@apply --y{color:blue}left:0}.r{@apply --z{}}",
            );
        });
    });

    describe("mergeRules and Features.OPTIMIZE_SELECTORS", function () {
        const options = { features: (((Features.DEFAULT) & ~Features.COMPUTE_SHORTHAND) & ~Features.COMPUTE_TRANSFORM) & ~Features.COMPUTE_CALC_EXPRESSION | Features.EXPAND_NESTING_RULES };

        it("mergeRules: MergeRulesEnum.Identical merges the rules that have the same declarations #1", function () {
            expect(
                transformSync(".a{color:red;width:1px}.b{width:1px;color:red}", { ...options, mergeRules: MergeRulesEnum.Identical }).code,
            ).equals(".a,.b{color:red;width:1px}");
        });

        it("mergeRules: MergeRulesEnum.Identical merges the rules that have the same declarations #2", function () {
            expect(
                transformSync(".a{color:red}.b{color:red}.c{color:red}", { ...options, mergeRules: MergeRulesEnum.Identical }).code,
            ).equals(".a,.b,.c{color:red}");
        });

        it("mergeRules: MergeRulesEnum.Identical does not merge the rules that share some declarations", function () {
            expect(
                transformSync(".a{color:red;width:1px}.b{color:red}", { ...options, mergeRules: MergeRulesEnum.Identical }).code,
            ).equals(".a{color:red;width:1px}.b{color:red}");
        });

        it("mergeRules: true merges the rules that share some declarations", function () {
            expect(transformSync(".a{color:red;width:1px}.b{color:red}", options).code).equals(
                ".a,.b{color:red}.a{width:1px}",
            );
        });

        it("mergeRules: true is the default", function () {
            const css = ".a{color:red;width:1px}.b{color:red}";

            expect(transformSync(css, { ...options, mergeRules: true }).code).equals(transformSync(css, options).code);
        });

        it("mergeRules: false does not merge the rules", function () {
            expect(transformSync(".a{color:red}.b{color:red}", { ...options, mergeRules: false }).code).equals(
                ".a{color:red}.b{color:red}",
            );
        });

        it("mergeRules: MergeRulesEnum.Identical does not merge the selectors that have different vendor prefixes", function () {
            expect(
                transformSync("::-webkit-input-placeholder{color:red}::-moz-placeholder{color:red}", {
                    ...options,
                    mergeRules: MergeRulesEnum.Identical,
                }).code,
            ).equals("::-webkit-input-placeholder{color:red}::-moz-placeholder{color:red}");
        });

        it("without Features.OPTIMIZE_SELECTORS, the selectors are not factored", function () {
            const css = ".foo .very-long-a,.foo .very-long-b,.foo .very-long-c{color:blue}";

            expect(transformSync(css, { features: Features.DEFAULT | Features.EXPAND_NESTING_RULES }).code).equals(
                ".foo :is(.very-long-a,.very-long-b,.very-long-c){color:blue}",
            );
            expect(transformSync(css, {
                    features: (Features.DEFAULT | Features.EXPAND_NESTING_RULES) & ~Features.OPTIMIZE_SELECTORS,
                }).code).equals(css);
        });

        it("the deprecated option optimizeSelectors clears Features.OPTIMIZE_SELECTORS", function () {
            const css = ".foo .very-long-a,.foo .very-long-b,.foo .very-long-c{color:blue}";
            const result = transformSync(css, { features: Features.DEFAULT | Features.EXPAND_NESTING_RULES, optimizeSelectors: false });

            expect(result.code).equals(css);
            expect(result.errors.map((error) => error.message)).deep.equals([
                "deprecated option 'optimizeSelectors': remove the flag from 'features' instead: 'features: Features.DEFAULT & ~Features.OPTIMIZE_SELECTORS'",
            ]);
        });

        it("the deprecated option nestingRules: false sets Features.EXPAND_NESTING_RULES", function () {
            const css = ".a{color:red}.a .b{color:blue}.c{.d{color:green}}";
            const result = transformSync(css, { nestingRules: false });

            expect(result.code).equals(transformSync(css, { features: Features.DEFAULT | Features.EXPAND_NESTING_RULES }).code);
            expect(result.code).equals(".a{color:red}.a .b{color:blue}.c .d{color:green}");
            expect(result.errors.map((error) => error.message)).deep.equals([
                "deprecated option 'nestingRules': add the flag to 'features' instead: 'features: Features.DEFAULT | Features.EXPAND_NESTING_RULES'",
            ]);
        });

        it("the deprecated option nestingRules: true clears Features.EXPAND_NESTING_RULES", function () {
            const css = ".a{color:red}.a .b{color:blue}";
            const result = transformSync(css, { nestingRules: true, features: Features.DEFAULT | Features.EXPAND_NESTING_RULES });

            expect(result.code).equals(transformSync(css).code);
            expect(result.errors.map((error) => error.message)).deep.equals([
                "deprecated option 'nestingRules': remove the flag from 'features' instead: 'features: Features.DEFAULT & ~Features.EXPAND_NESTING_RULES'",
            ]);
        });

        for (const [option, value, flag, css] of [
            ["minifyAST", false, "MINIFY_AST", ".a{color:red}.a{width:1px}"],
            ["removeEmpty", false, "REMOVE_EMPTY_RULES", ".a{}.b{color:red}"],
            ["removeCharset", false, "REMOVE_CHARSET", '@charset "utf-8";.a{color:red}'],
            ["removeDuplicateDeclarations", false, "REMOVE_DUPLICATE_DECLARATIONS", ".a{color:red;color:blue}"],
            ["keepMixins", true, "KEEP_MIXINS", "@mixin --m{color:red}.a{@apply --m}"],
        ]) {
            it(`the deprecated option ${option}: ${value} ${value ? "sets" : "clears"} Features.${flag}`, function () {
                const base = option === "keepMixins" ? Features.DEFAULT | Features.MIXINS : Features.DEFAULT;
                const features = value ? base | Features[flag] : base & ~Features[flag];
                const result = transformSync(css, { features: base, [option]: value });

                expect(result.code).equals(transformSync(css, { features }).code);
                expect(result.code).not.equals(transformSync(css, { features: base }).code);
                expect(result.errors.map((error) => error.message)).deep.equals([
                    value
                        ? `deprecated option '${option}': add the flag to 'features' instead: 'features: Features.DEFAULT | Features.${flag}'`
                        : `deprecated option '${option}': remove the flag from 'features' instead: 'features: Features.DEFAULT & ~Features.${flag}'`,
                ]);
            });
        }

        it("a list of removeDuplicateDeclarations is not deprecated: the duplicates of the listed properties are kept", function () {
            const css = ".a{color:red;color:blue;width:1px;width:2px}";
            const result = transformSync(css, { removeDuplicateDeclarations: ["color"] });

            expect(result.code).equals(".a{color:red;color:blue;width:2px}");
            expect(result.errors).deep.equals([]);
            // without the flag, every duplicate declaration is kept
            expect(
                transformSync(css, {
                    removeDuplicateDeclarations: ["color"],
                    features: Features.DEFAULT & ~Features.REMOVE_DUPLICATE_DECLARATIONS,
                }).code,
            ).equals(".a{color:red;color:blue;width:1px;width:2px}");
        });

        it("preserveDeclarations keeps only the listed duplicate declarations", function () {
            const css = ".a{color:red;color:blue;width:1px;width:2px}";

            for (const preserveDeclarations of ["color", ["color"]]) {
                const result = transformSync(css, {
                    preserveDeclarations,
                    features: Features.DEFAULT | Features.REMOVE_DUPLICATE_DECLARATIONS,
                });

                expect(result.code).equals(".a{color:red;color:blue;width:2px}");
                expect(result.errors).deep.equals([]);
            }
        });

        it("preserveDeclarations keeps duplicate modern color declarations", function () {
            const css = ".color { color: lch(from red l c min(h, 10)); color: lch(from red l c calc(h + 10)); }";
            const result = transformSync(css, { preserveDeclarations: ["color"] });

            expect(result.code.match(/color:/g)).to.have.lengthOf(2);
            expect(result.errors).deep.equals([]);
        });

        it("render() removes the empty nodes in all the modes when the features are not set", function () {
            const result = transformSync(".a{}.b{color:red}", { features: Features.DEFAULT & ~Features.REMOVE_EMPTY_RULES });

            expect(render(result.arena, result.ast, { minify: false }).code).equals(".b {\n color: red\n}");
            expect(render(result.arena, result.ast).code).equals(".b{color:red}");
            expect(render(result.arena, result.ast, { minify: false, features: Features.DEFAULT }).code).equals(".b {\n color: red\n}");
            // the features of the options keep them
            expect(render(result.arena, result.ast, { minify: false, features: Features.DEFAULT & ~Features.REMOVE_EMPTY_RULES }).code).equals(
                ".a {\n}\n.b {\n color: red\n}",
            );

            // the white space modes, the fast mode: a block that only holds a removed comment is empty
            for (const mode of [
                ParseMode.FAST,
                ParseMode.WHITE_SPACE,
                ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS,
            ]) {
                expect(transformSync(".a{} .b{c:d} @media x{} @media y{.e{}} .f{/* c */}", { mode }).code, mode).equals(".b{c:d}");
            }
        });

        it("Features.OPTIMIZE_SELECTORS is only cleared without nesting", function () {
            const css = ".foo .very-long-a,.foo .very-long-b,.foo .very-long-c{color:blue}.foo .x{color:red}";

            expect(transformSync(css, { features: Features.DEFAULT & ~Features.OPTIMIZE_SELECTORS }).code).equals(transformSync(css).code);
        });
    });

    describe("fastMode", function () {
        const css =
            ".a{color:red;width:1px}.b{width:1px;color:red}.c{margin:0px 0px 0px 0px;color:blue}.c .d{color:green}.e{color:red;width:1px;height:2px}";

        it("fastMode does not minify the ast and does not merge the rules", function () {
            expect(transformSync(css, { fastMode: true }).code).equals(
                transformSync(css, { minify: false, beautify: false, mergeRules: MergeRulesEnum.None }).code,
            );
            expect(transformSync(css, { fastMode: true }).code).equals(
                ".a{color:red;width:1px}.b{width:1px;color:red}.c{margin:0 0 0 0;color:blue}.c .d{color:green}.e{color:red;width:1px;height:2px}",
            );
        });

        it("an option given explicitly takes precedence over fastMode", function () {
            // the ast is minified, the rules are not merged (mergeRules of fastMode)
            expect(transformSync(css, { fastMode: true, minify: true }).code).equals(
                ".a{color:red;width:1px}.b{width:1px;color:red}.c{margin:0;color:blue;.d{color:green}}.e{color:red;width:1px;height:2px}",
            );
            expect(transformSync(css, { fastMode: true, minify: true, mergeRules: MergeRulesEnum.All }).code).equals(
                ".a,.b{color:red;width:1px}.c{margin:0;color:blue;.d{color:green}}.e{color:red;width:1px;height:2px}",
            );
        });

        it("fastMode: false does not change the default settings", function () {
            expect(transformSync(css, { fastMode: false }).code).equals(transformSync(css).code);
        });

        it("fastMode drops the duplicate declarations of a rule", function () {
            const fast = (css) => transformSync(css, { fastMode: true }).code;

            // the declaration that follows wins
            expect(fast("a{color:red;width:1px;color:blue}")).equals("a{width:1px;color:blue}");
            expect(fast("a{color:red;COLOR:blue}")).equals("a{color:blue}");
            // a declaration that follows an !important declaration is dropped unless it is !important
            expect(fast("a{color:red!important;color:blue}")).equals("a{color:red!important}");
            expect(fast("a{color:red;color:blue!important;color:green}")).equals("a{color:blue!important}");
            // the custom properties are kept
            expect(fast("a{--a:1;--a:2}")).equals("a{--a:1;--a:2}");
            // `all` resets the properties
            expect(fast("a{color:red;all:unset;color:blue}")).equals("a{color:red;all:unset;color:blue}");
            // the declarations that follow a nested rule are not compared with those that precede it
            expect(fast("a{color:red;&:hover{color:green}color:blue}")).equals(
                "a{color:red;&:hover{color:green}color:blue}",
            );
            // the preserved declarations
            expect(transformSync("a{color:red;color:blue}", { fastMode: true, removeDuplicateDeclarations: "color" }).code).equals(
                "a{color:red;color:blue}",
            );
            // the duplicates are kept without Features.REMOVE_DUPLICATE_DECLARATIONS
            expect(
                transformSync("a{color:red;color:blue}", {
                    fastMode: true,
                    features: Features.DEFAULT & ~Features.REMOVE_DUPLICATE_DECLARATIONS,
                }).code,
            ).equals("a{color:red;color:blue}");
        });
    });

    describe("mode", function () {
        const css =
            ".a{color:red;width:1px}.b{width:1px;color:red}.c{margin:0px 0px 0px 0px;color:blue}.c .d{color:green}.e{color:red;width:1px;height:2px}";
        const messages = (result) => result.errors.map((error) => error.message);

        it("ParseMode.FAST is the former fastMode: true", function () {
            expect(transformSync(css, { mode: ParseMode.FAST }).code).equals(
                ".a{color:red;width:1px}.b{width:1px;color:red}.c{margin:0 0 0 0;color:blue}.c .d{color:green}.e{color:red;width:1px;height:2px}",
            );
            expect(transformSync(css, { mode: ParseMode.FAST, minify: true }).code).equals(transformSync(css, { fastMode: true, minify: true }).code);
        });

        it("ParseMode.DEFAULT does not change the default settings", function () {
            expect(transformSync(css, { mode: ParseMode.DEFAULT }).code).equals(transformSync(css).code);
            expect(messages(transformSync(css, { mode: ParseMode.DEFAULT }))).deep.equals([]);
        });

        it("fastMode is deprecated: a warning is reported, the mode takes precedence", function () {
            expect(messages(transformSync(css, { fastMode: true }))).deep.equals(["deprecated option 'fastMode': use 'mode: ParseMode.FAST' instead"]);
            expect(messages(transformSync(css, { fastMode: false }))).deep.equals(["deprecated option 'fastMode': use 'mode: ParseMode.DEFAULT' instead"]);
            expect(transformSync(css, { fastMode: true, mode: ParseMode.DEFAULT }).code).equals(transformSync(css).code);
        });

        it("the modes are exclusive: DEFAULT wins over the other modes, FAST wins over the skip modes", function () {
            expect(transformSync(css, { mode: ParseMode.DEFAULT | ParseMode.FAST | ParseMode.WHITE_SPACE }).code).equals(transformSync(css).code);
            expect(transformSync(css, { mode: ParseMode.FAST | ParseMode.WHITE_SPACE }).code).equals(transformSync(css, { mode: ParseMode.FAST }).code);
            expect(messages(transformSync(css, { mode: ParseMode.FAST | ParseMode.SKIP_VALUES }))).deep.equals([]);

            for (const mode of [0, 128, ParseMode.FAST | 128, 1.5]) {
                const result = transformSync(css, { mode });

                expect(result.code).equals(transformSync(css).code);
                expect(messages(result)).deep.equals([`invalid option 'mode': ${mode}. ParseMode.DEFAULT is used`]);
            }

            expect(ParseMode.WHITE_SPACE).equals(ParseMode.SKIP_VALUES | ParseMode.SKIP_PRELUDES_AND_SELECTORS);
        });

        it("ParseMode.WHITE_SPACE removes the whitespace and the comments, the tokens are not optimized", function () {
            const source = `/*! a */ @media screen  and (min-width: 100px) , print { .a  >  .b + .c, e  f :hover { color : RED !important ; margin : 0px  0px / 2 ; background: url( a/*b*/c.png ) ; --x :  { a : b } ; } }
/* c */ .x::before { content: "a  /* b */  c" ; font: 12px / 1.5 "A  B" , serif }
@supports not (display : grid) { a:nth-child( 2n + 1 ) { width: calc( 1px + 2px * 3 ) } }
@layer a , b;`;
            const result = transformSync(source, { mode: ParseMode.WHITE_SPACE });

            expect(result.code).equals(
                '@media screen and (min-width:100px),print{.a>.b+.c,e f :hover{color:RED!important;margin:0px 0px/2;background:url(a/*b*/c.png);--x:{a:b}}}.x::before{content:"a  /* b */  c";font:12px/1.5 "A  B",serif}@supports not (display:grid){a:nth-child(2n+1){width:calc(1px + 2px*3)}}@layer a,b;',
            );
            expect(messages(result)).deep.equals([]);
            expect(transformSync(source, { mode: ParseMode.WHITE_SPACE, preserveLicense: true }).code.startsWith("/*! a */@media")).equals(true);
            // the comments are kept with removeComments: false
            expect(
                transformSync("/* a */ .a /* s */ > .b { color : red /* v */ ; /* d */ margin: 0  1px } @media /* p */ screen { .c { d: e } }", {
                    mode: ParseMode.WHITE_SPACE,
                    removeComments: false,
                }).code,
            ).equals("/* a */.a /* s */ >.b{color:red /* v */;/* d */margin:0 1px}@media /* p */ screen{.c{d:e}}");
            // @import and @charset are not parsed. @charset is followed by a single space and a double quoted string
            for (const mode of [ParseMode.WHITE_SPACE, ParseMode.SKIP_PRELUDES_AND_SELECTORS]) {
                expect(
                    transformSync(`@charset "utf-8";@charset  "a";@charset 'a';@CHARSET "a";@charset "a" ;@charset "a" b;@import  url( a.css )  screen ;`, { mode }).code,
                ).equals('@charset "utf-8";@import url(a.css) screen;');
            }
            // the source map: the line starts are recorded without the tokenizer, utf-8 is decoded
            const map = (mode) => transformSync({ input: new TextEncoder().encode(".a { color : red }\n.é{x:é}\r\n.c{--v: { é }}"), mode, sourcemap: true, src: "a.css" });

            expect(map(ParseMode.WHITE_SPACE).map.toJSON().mappings).equals(map(ParseMode.DEFAULT).map.toJSON().mappings);
            expect(map(ParseMode.WHITE_SPACE).code).equals(".a{color:red}.é{x:é}.c{--v:{é}}");
            // a declaration without a value is not valid, a custom property is
            for (const mode of [ParseMode.WHITE_SPACE, ParseMode.SKIP_VALUES]) {
                expect(transformSync(".a{b:;c: /* d */ ;--e:;--f: ;g:h}", { mode }).code).equals(".a{--e:;--f:;g:h}");
            }

            // the whitespace that separates no tokens is removed: `+` and `-` keep their whitespace, a space after `)` is a
            // descendant combinator in a selector, it separates the keywords of a prelude. the value of an attribute is not
            // quoted when it is an identifier
            expect(
                transformSync(
                    `:not( .a ) .b , [ a ~= "b" ] , [ a = "1" ] , [ a = "b c" ] , .\\, a { a : translate( 1px ) rotate( 2deg ) ; b : calc( 1px - 2px / 3 ) ; c : a / *b ; --d : [ a , b ] }
@media screen and ( min-width : 100px ) and ( max-width : 200px ) { a { b : c } } @supports selector( a :hover ) { a { b : c } } @media ( 400px <= width < 700px ) , ( height = 1px ) { a { b : c } } @supports selector( a > b ) { a { b : c } }`,
                    { mode: ParseMode.WHITE_SPACE },
                ).code,
            ).equals(
                ':not(.a) .b,[a~=b],[a="1"],[a="b c"],.\\, a{a:translate(1px)rotate(2deg);b:calc(1px - 2px/3);c:a/ *b;--d:[a,b]}@media screen and (min-width:100px) and (max-width:200px){a{b:c}}@supports selector(a :hover){a{b:c}}@media (400px<=width<700px),(height=1px){a{b:c}}@supports selector(a>b){a{b:c}}',
            );

            // render() does not minify either
            expect(transformSync(".a{color:#ff0000;margin:0px 0px 0px 0px}.a{color:#ff0000}", { mode: ParseMode.WHITE_SPACE, minify: true }).code).equals(
                ".a{color:#ff0000;margin:0px 0px 0px 0px}.a{color:#ff0000}",
            );
        });

        it("resolveImport is not supported in ParseMode.WHITE_SPACE", async function () {
            const result = await transform(`@import url(a.css);.a{b:c}`, { mode: ParseMode.WHITE_SPACE, resolveImport: true });

            expect(result.code).equals("@import url(a.css);.a{b:c}");
            expect(messages(result)).deep.equals(["option 'resolveImport' is not supported in ParseMode.WHITE_SPACE: the imports are not resolved"]);
        });

        it("ParseMode.PARSE_VALUES and ParseMode.PARSE_PRELUDES_AND_SELECTORS parse the css in ParseMode.WHITE_SPACE", function () {
            const source = ".a  >  .b { color : #ff0000 ; margin : 0px  0px 0px 0px ; width: calc( 1px + 2px ) }";
            const raw = (mode) => {
                const { arena, ast } = parseSync(source, { mode });
                const rule = arena.getFirstChild(ast);

                return [!!(arena.getState(rule) & EnumAstNodeStatus.Raw), !!(arena.getState(arena.getFirstChild(rule)) & EnumAstNodeStatus.Raw)];
            };

            expect(raw(ParseMode.WHITE_SPACE)).deep.equals([true, true]);
            expect(raw(ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES)).deep.equals([true, false]);
            expect(raw(ParseMode.WHITE_SPACE | ParseMode.PARSE_PRELUDES_AND_SELECTORS)).deep.equals([false, true]);
            expect(raw(ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS)).deep.equals([false, false]);

            // nothing is validated or minified
            for (const mode of [
                ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES,
                ParseMode.WHITE_SPACE | ParseMode.PARSE_PRELUDES_AND_SELECTORS,
                ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS,
            ]) {
                const result = transformSync(source + ".c{unknown:10foo}", { mode });

                expect(result.code).equals(".a>.b{color:#ff0000;margin:0px 0px 0px 0px;width:calc(1px + 2px)}.c{unknown:10foo}");
                expect(messages(result)).deep.equals([]);
            }

            // the names and the media features are kept as they are written
            const written = "@media (min-width:100px){.a{grid-gap:1px;-ms-flex-pack:justify}}@container (max-width:100px){.b{word-wrap:normal}}";

            expect(
                transformSync(written, { mode: ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS }).code,
            ).equals(written);

            // without ParseMode.WHITE_SPACE, the flags have no effect
            for (const options of [{}, { mode: ParseMode.FAST }]) {
                for (const flag of [ParseMode.PARSE_VALUES, ParseMode.PARSE_PRELUDES_AND_SELECTORS]) {
                    expect(transformSync(source, { mode: (options.mode ?? 0) | flag }).code).equals(transformSync(source, options).code);
                }
            }
        });

        it("ParseMode.WHITE_SPACE converts the colors of the parsed values on request", function () {
            const source = ".a{color:#ff0000;b:if(supports(color:#ff0000):#ff0000)}@supports (color:#ff0000){.b{color:#ff0000}}";

            // the raw values are rendered as they are written
            expect(transformSync(source, { mode: ParseMode.WHITE_SPACE, convertColor: true }).code).equals(source);
            expect(transformSync(source, { mode: ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES }).code).equals(source);
            // the colors of supports() and @supports are not converted
            for (const mode of [
                ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES,
                ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS,
            ]) {
                expect(transformSync(source, { mode, convertColor: true }).code).equals(
                    ".a{color:red;b:if(supports(color:#ff0000):red)}@supports (color:#ff0000){.b{color:red}}",
                );
            }
        });

        it("ParseMode.WHITE_SPACE drops the identical declarations only", function () {
            const source = ".a{margin:0;margin-top:1px;margin : 0 }.b{color:red;color:blue}.c{color:red;color:red!important}";

            for (const mode of [
                ParseMode.WHITE_SPACE,
                ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES,
                ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS,
            ]) {
                expect(transformSync(source, { mode }).code).equals(
                    ".a{margin-top:1px;margin:0}.b{color:red;color:blue}.c{color:red;color:red!important}",
                );
            }
        });

        it("the parsed white space modes write the tokens as they are written, the units and the function names are normalized", function () {
            const mode = ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS;

            expect(
                transformSync(".a{margin:0.50PX  1E1px;color:RGBA( 0 , 0 , 0 , 0 );b:#FFFFFF url( a.png )  no-repeat;width:calc( 1px + 2% )}", { mode }).code,
            ).equals(".a{margin:.50px 1E1px;color:rgba(0,0,0,0);b:#FFFFFF url(a.png)no-repeat;width:calc(1px + 2%)}");
        });

        it("the parsed white space modes normalize the units, the function names and the languages", function () {
            const mode = ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS;

            expect(
                transformSync(
                    '@import url( a.css ) screen;@media (MIN-WIDTH:1PX){.a:lang(EN-us) .b:not(:LANG( fr-ca , EN-US )){width:CALC(1PX + 2Q);x:--Foo(a) Translate(1PX)}}@supports (position: sticky){.c{d:e}}',
                    { mode },
                ).code,
            ).equals(
                '@import "a.css" screen;@media (MIN-WIDTH:1px){.a:lang(en-us) .b:not(:LANG(fr-ca,en-US)){width:calc(1px + 2Q);x:--Foo(a)translate(1px)}}@supports (position:sticky){.c{d:e}}',
            );
        });

        it("the white space modes write the declaration names in lowercase, except the custom properties", function () {
            for (const mode of [
                ParseMode.WHITE_SPACE,
                ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES,
                ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS,
            ]) {
                expect(transformSync(".a{COLOR:red;Margin-Top:0;--Foo:1}", { mode }).code, mode).equals(
                    ".a{color:red;margin-top:0;--Foo:1}",
                );
            }
        });

        it("the white space modes drop the leading zero of the numbers", function () {
            for (const mode of [
                ParseMode.WHITE_SPACE,
                ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS,
            ]) {
                expect(
                    transformSync('.a0\\.5{padding:0.5em -0.5em 10.5px;x:"0.5" url(0.5.png)}@media (min-width:0.5em){.c{o:0.5}}', { mode }).code,
                    mode,
                ).equals('.a0\\.5{padding:.5em -.5em 10.5px;x:"0.5" url(0.5.png)}@media (min-width:.5em){.c{o:.5}}');
            }
        });

        it("the white space modes do not validate the selectors and the preludes of the at-rules", function () {
            const css = "@media foo bar baz { .a..b { c: d } } @container 1px { .x:unknown-pseudo { y: z } } @keyframes k { 150% { e: f } }";

            for (const mode of [
                ParseMode.WHITE_SPACE,
                ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS,
            ]) {
                expect(transformSync(css, { mode }).code, mode).equals(
                    "@media foo bar baz{.a..b{c:d}}@container 1px{.x:unknown-pseudo{y:z}}@keyframes k{150%{e:f}}",
                );
            }

            expect(transformSync(css, { mode: ParseMode.DEFAULT }).code).equals("");
        });

        it("the whitespace around `)` is trimmed in all the modes, it is kept in the custom properties", function () {
            for (const mode of [ParseMode.DEFAULT, ParseMode.FAST, ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES]) {
                expect(transformSync(".a{background:url(a.png) no-repeat;--b:foo(a) b}", { mode }).code, mode).equals(
                    ".a{background:url(a.png)no-repeat;--b:foo(a) b}",
                );
            }
        });

        it("ParseMode.PARSE_VALUES keeps the custom properties raw, ParseMode.PARSE_CUSTOM_PROPERTIES parses them", function () {
            const css = ".a{--b:foo(a) b;width:calc( 1px + 2px )}";
            const raw = (mode) => {
                const { arena, ast } = parseSync(css, { mode });
                const rule = arena.getFirstChild(ast);

                return arena.children(rule).map((node) => !!(arena.getState(node) & EnumAstNodeStatus.Raw));
            };

            expect(raw(ParseMode.WHITE_SPACE)).deep.equals([true, true]);
            expect(raw(ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES)).deep.equals([true, false]);
            expect(raw(ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_CUSTOM_PROPERTIES)).deep.equals([false, false]);
            // PARSE_CUSTOM_PROPERTIES needs PARSE_VALUES
            expect(raw(ParseMode.WHITE_SPACE | ParseMode.PARSE_CUSTOM_PROPERTIES)).deep.equals([true, true]);

            for (const mode of [ParseMode.WHITE_SPACE, ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES, ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_CUSTOM_PROPERTIES]) {
                expect(transformSync(css, { mode }).code, mode).equals(".a{--b:foo(a) b;width:calc(1px + 2px)}");
            }
        });

        it("parseColor: false keeps the colors as they are written in all the modes, the function names are normalized", function () {
            const source = ".a{color:RED;background:RGBA(0,0,0,0) url(a.png);border-color:#FFFFFF hsl(0 100% 50%)}";

            for (const mode of [ParseMode.DEFAULT, ParseMode.FAST]) {
                expect(transformSync(source, { mode, parseColor: false }).code, mode).equals(
                    ".a{color:RED;background:rgba(0,0,0,0)url(a.png);border-color:#FFFFFF hsl(0 100% 50%)}",
                );
            }

            // the arguments of the colors are still validated
            expect(transformSync(".a{color:rgb(1 2)}", { parseColor: false }).errors.map((error) => error.message)).deep.equals([
                "invalid number of arguments in rgb()",
            ]);
        });

        it("convertColor: false writes the colors as they are written, the named colors in lowercase", function () {
            const source = ".a{color:RED;box-shadow:1px 1px RGBA(0,0,0,.5);border-color:#FFFFFF hsl(0 100% 50%)}";
            const expected = ".a{color:red;box-shadow:1px 1px rgba(0,0,0,.5);border-color:#FFFFFF hsl(0 100% 50%)}";

            expect(transformSync(source, { convertColor: false }).code).equals(expected);
            expect(transformSync(source, { convertColor: ColorType.NONE }).code).equals(expected);
        });

        it("the nodes that are not parsed are raw nodes, the visitors read the nodes as they are parsed", function () {
            const { arena, ast } = parseSync(".a  .b { color : red }", { mode: ParseMode.WHITE_SPACE });
            const rule = arena.getFirstChild(ast);
            const declaration = arena.getFirstChild(rule);

            expect(arena.getState(rule) & EnumAstNodeStatus.Raw).equals(EnumAstNodeStatus.Raw);
            expect(arena.getState(declaration) & EnumAstNodeStatus.Raw).equals(EnumAstNodeStatus.Raw);
            expect(arena.getSelector(rule)).equals(".a .b");

            const states = [];
            const values = [];

            // the nodes are not parsed again: the value is raw
            expect(
                transformSync(".a { color : red  blue }", {
                    mode: ParseMode.WHITE_SPACE,
                    visitor: { Declaration: (arena, node) => void states.push(arena.getState(node) & EnumAstNodeStatus.Raw) },
                }).code,
            ).equals(".a{color:red blue}");
            expect(states).deep.equals([EnumAstNodeStatus.Raw]);

            // the values are not parsed: a visitor of the tokens visits the raw value, it is not parsed again
            transformSync(".a { color : red  blue }", {
                mode: ParseMode.WHITE_SPACE,
                visitor: { Value: (arena, token) => void values.push(arena.dataTypes[token]) },
            });

            expect(values.length).equals(1);
            values.length = 0;

            // the values are parsed: red, whitespace, blue
            transformSync(".a { color : red  blue }", {
                mode: ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES,
                visitor: { Value: (arena, token) => void values.push(arena.dataTypes[token]) },
            });

            expect(values.length).equals(3);
        });

        it("render() renders an ast with the mode of its parse: the values are not minified, the colors are not converted", function () {
            const { arena, ast } = parseSync(".a { color : #ff0000 ; margin : 0px 0px }", {
                mode: ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS,
            });

            expect(render(arena, ast).code).equals(".a{color:#ff0000;margin:0px 0px}");
            // the parsed tokens are written from their source, see EnumAstNodeStatus.SourceText
            expect(render(arena, ast, { minify: true, convertColor: true }).code).equals(".a{color:#ff0000;margin:0px 0px}");
        });

        it("minify() does not minify an ast parsed in a white space mode", async function () {
            const { minify } = await import("../../../dist/ast/minify.js");
            const css = ".a { color : #ff0000 } .b { color : #ff0000 }";

            for (const mode of [ParseMode.WHITE_SPACE, ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS]) {
                const { arena, ast } = parseSync(css, { mode });

                minify(arena, ast, { minify: true }, true);
                expect(render(arena, ast).code, mode).equals(".a{color:#ff0000}.b{color:#ff0000}");
            }
        });

        it("an explicit `validation: true` validates the css in the white space modes", function () {
            const css = "@media foo bar baz { .a..b { c: d } } .e { f: g }";

            for (const mode of [
                ParseMode.WHITE_SPACE,
                ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS,
            ]) {
                expect(transformSync(css, { mode, validation: true }).code, mode).equals(".e{f:g}");
                expect(transformSync(css, { mode }).code, mode).equals("@media foo bar baz{.a..b{c:d}}.e{f:g}");
            }
        });
    });

    describe("Internet Explorer 10 flexbox properties", function () {
        it("the -ms- flexbox properties are renamed with their keywords", function () {
            const css =
                "a{-ms-flex-align:start;-ms-flex-item-align:end;-ms-flex-pack:justify;-ms-flex-line-pack:distribute}b{-ms-flex-align:center}";

            expect(transformSync(css, { fastMode: true }).code).equals(
                "a{align-items:flex-start;align-self:flex-end;justify-content:space-between;align-content:space-around}b{align-items:center}",
            );
        });

        it("the -ms- flexbox properties whose value contains a vendor prefixed value are not renamed", function () {
            const css = "a{-ms-flex-pack:-ms-foo;-ms-flex-align:-webkit-center}";

            expect(transformSync(css, { fastMode: true }).code).equals(css);
            expect(transformSync(css).code).equals(css);
        });

        it("the -ms- aliases are dropped when the rule contains the standard property", function () {
            const css = "a{-ms-flex-pack:-ms-foo;-ms-flex-align:-ms-x;align-items:center}b{justify-content:end;-ms-flex-pack:-ms-foo}";

            for (const options of [{ fastMode: true }, {}, { validation: true }]) {
                expect(transformSync(css, { ...options, mergeRules: MergeRulesEnum.None }).code).equals(
                    "a{-ms-flex-pack:-ms-foo;align-items:center}b{justify-content:end}",
                );
            }
        });

        it("with the validation, the renamed value matches the syntax of the standard property", function () {
            const css = "a{-ms-flex-pack:foo}";

            // the value is not validated without the validation
            expect(transformSync(css, { fastMode: true }).code).equals("a{justify-content:foo}");
            expect(transformSync(css, { validation: true }).code).equals(css);
            expect(transformSync("a{-ms-flex-pack:justify}", { validation: true }).code).equals(
                "a{justify-content:space-between}",
            );
        });

        it("the renamed property is a duplicate of the standard property", function () {
            const css = "a{-ms-flex-align:center;align-items:center;-ms-flex-pack:justify;justify-content:space-between}";

            expect(transformSync(css, { fastMode: true }).code).equals("a{align-items:center;justify-content:space-between}");
            expect(transformSync(css).code).equals("a{align-items:center;justify-content:space-between}");
        });
    });

    describe("attribute selector", function () {
        it("the value is unquoted when it is an identifier", function () {
            expect(transformSync(`[a="b"],[c="--1"],[d="-e"]{color:red}`).code).equals("[a=b],[c=--1],[d=-e]{color:red}");
            // `-1` and `1` are not identifiers: `[tabindex=-1]` is not a valid selector
            expect(transformSync(`[tabindex="-1"]:focus{outline:0}`).code).equals(`[tabindex="-1"]:focus{outline:0}`);
            expect(transformSync(`[a="1"]{color:red}`, { fastMode: true }).code).equals(`[a="1"]{color:red}`);
        });
    });

    describe("font-family", function () {
        it("the quotes of the family names made of identifiers are removed", function () {
            const css = `a{font-family:"Segoe UI",'Helvetica Neue',"Apple Color Emoji",serif}`;

            expect(transformSync(css).code).equals("a{font-family:Segoe UI,Helvetica Neue,Apple Color Emoji,serif}");
            expect(transformSync(css, { fastMode: true }).code).equals(
                "a{font-family:Segoe UI,Helvetica Neue,Apple Color Emoji,serif}",
            );
            expect(transformSync(`@font-face{font-family:"My Font"}`).code).equals("@font-face{font-family:My Font}");
        });

        it("the quotes are kept when they are required", function () {
            // a generic family, a css-wide keyword, a word that is not an identifier, a comma. the escape is decoded:
            // `"a\\62"` is `ab`
            const css = `a{font-family:"serif","inherit Foo","Font 3","-1a","a,b","a\\62"}`;

            expect(transformSync(css).code).equals(`a{font-family:"serif","inherit Foo","Font 3","-1a","a,b",ab}`);
            // the shorthand is not changed
            expect(transformSync(`a{font:12px "Segoe UI"}`).code).equals(`a{font:12px "Segoe UI"}`);
        });
    });

    describe("merging the rules that have the same declarations", function () {
        it("the consecutive rules that have the same declarations are merged once", function () {
            expect(transformSync(Array.from({ length: 5 }, (_, i) => `.a${i} .b{width:3px}`).join("") + ".c{color:red}").code).equals(
                ".a0 .b,.a1 .b,.a2 .b,.a3 .b,.a4 .b{width:3px}.c{color:red}",
            );
            // the selectors are factored like the rules merged one after the other
            expect(
                transformSync(".s [a]{x:1}.s [b]{x:1}.s [c]{x:1}.s [c]+b{x:1}.s:focus{x:1}", {
                    features: Features.DEFAULT | Features.EXPAND_NESTING_RULES,
                }).code,
            ).equals(".s :is([a],[b],[c]),.s [c]+b,.s:focus{x:1}");
        });

        it("the merge of many rules is not quadratic", function () {
            const css = Array.from({ length: 4000 }, (_, i) => `.item-${i} .child{width:3px}`).join("");
            const start = performance.now();
            const code = transformSync(css).code;

            expect(code.split(",").length).equals(4000);
            expect(performance.now() - start).lessThan(1000);
        });

        it("the empty rules are not merged", function () {
            const result = parseSync(".a{color:red}.b{color:red}.c{width:1px}", {
                visitor: { Declaration: { color: () => [] } },
            });

            expect(render(result.arena, result.ast).code).equals(".c{width:1px}");
        });

        it("a nested rule is not wrapped twice", function () {
            expect(transformSync(".a .b .c,.a .b .d{width:3px}.a .e{color:red}").code).equals(
                ".a{.b{.c,.d{width:3px}}.e{color:red}}",
            );
            expect(
                transformSync(
                    ".email .swiper .controls .nav .next svg,.email .swiper .controls .nav .prev svg{max-height:24px}.email .swiper .title{display:flex}",
                ).code,
            ).equals(".email .swiper{.controls .nav{.next svg,.prev svg{max-height:24px}}.title{display:flex}}");
        });
    });

    describe("the parsed white space modes", function () {
        const css = "@media (min-width:1px){.a:hover{color:red;margin:0 auto}}";
        const state = (arena, id) => arena.flags[id] & (EnumAstNodeStatus.Raw | EnumAstNodeStatus.StateMask);

        it("the parsed nodes are unvalidated, the raw nodes are raw and unvalidated", function () {
            const values = parseSync(css, { mode: ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES });
            let arena = values.arena;
            let media = arena.firstChild[values.ast];
            let rule = arena.firstChild[media];

            expect(state(arena, media)).equals(EnumAstNodeStatus.Raw | EnumAstNodeStatus.Unvalidated);
            expect(state(arena, rule)).equals(EnumAstNodeStatus.Raw | EnumAstNodeStatus.Unvalidated);
            expect(state(arena, arena.firstChild[rule])).equals(EnumAstNodeStatus.Unvalidated);

            const selectors = parseSync(css, { mode: ParseMode.WHITE_SPACE | ParseMode.PARSE_PRELUDES_AND_SELECTORS });

            arena = selectors.arena;
            media = arena.firstChild[selectors.ast];
            rule = arena.firstChild[media];

            expect(state(arena, media)).equals(EnumAstNodeStatus.Unvalidated);
            expect(state(arena, rule)).equals(EnumAstNodeStatus.Unvalidated);
            expect(state(arena, arena.firstChild[rule])).equals(EnumAstNodeStatus.Raw | EnumAstNodeStatus.Unvalidated);
        });

        it("the parsed white space modes scan the css, the parsed parts are normalized", function () {
            const input = `/* a */ .a , .b:HOVER { COLOR : RED ; margin : 0.5PX  auto ; --c : { d : e } }
@media ( min-width : 1px ) { .c { width : calc( 1px + 2px ) } }
.d{b:url( x.png ) no-repeat}.e{--f:;g:h`;

            // the units of the parsed values are normalized
            const raw = ".a,.b:HOVER{color:RED;margin:.5PX auto;--c:{d:e}}@media (min-width:1px){.c{width:calc(1px + 2px)}}.d{b:url(x.png)no-repeat}.e{--f:;g:h}";
            const parsed = raw.replace(".5PX", ".5px");

            expect(transformSync(input, { mode: ParseMode.WHITE_SPACE }).code).equals(raw);
            expect(transformSync(input, { mode: ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES }).code).equals(parsed);
            expect(transformSync(input, { mode: ParseMode.WHITE_SPACE | ParseMode.PARSE_PRELUDES_AND_SELECTORS }).code).equals(raw);
            expect(
                transformSync(input, {
                    mode: ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS,
                }).code,
            ).equals(parsed);
        });
    });

    describe("mergeRules without minify", function () {
        const options = { minify: false, beautify: false };

        it("the rules are not merged without mergeRules", function () {
            expect(transformSync(".a{color:red;width:1px}.b{color:red}.a{margin:0}", options).code).equals(
                ".a{color:red;width:1px}.b{color:red}.a{margin:0}",
            );
        });

        it("MergeRulesEnum.All merges the rules that share declarations", function () {
            expect(
                transformSync(".a{color:red;width:1px}.b{color:red}.a{margin:0}", {
                    ...options,
                    mergeRules: MergeRulesEnum.All,
                }).code,
            ).equals(".a,.b{color:red}.a{width:1px;margin:0}");
        });

        it("the at-rules are merged, the last @keyframes is kept, @font-face is not merged", function () {
            expect(
                transformSync(
                    "@keyframes spin{from{color:red}to{color:blue}}@keyframes spin{from{opacity:0}to{opacity:1}}@font-face{font-family:a;src:url(a.woff)}@font-face{font-family:a;src:url(b.woff)}@media print{.x{color:red}}@media print{.y{color:red}}@keyframes k{50%{color:red}50%{opacity:1}}",
                    { ...options, mergeRules: MergeRulesEnum.Identical },
                ).code,
            ).equals(
                "@keyframes spin{from{opacity:0}to{opacity:1}}@font-face{font-family:a;src:url(a.woff)}@font-face{font-family:a;src:url(b.woff)}@media print{.x,.y{color:red}}@keyframes k{50%{color:red;opacity:1}}",
            );
        });
    });
}
