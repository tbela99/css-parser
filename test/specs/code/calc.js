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
    describe("calc expression", function () {
        it("calc() #1", function () {
            return transform(`
.foo {
  width: calc(100px * 2);
  height: calc(((75.37% - 63.5px) - 900px) + (2 * 100px));
}
`).then((result) => expect(result.code).equals(`.foo{width:200px;height:calc(75.37% - 763.5px)}`));
        });

        it("calc() #2", function () {
            return transform(`.foo {
        height: calc(200% / 6 + 2%/3);
  width: calc(3.5rem + calc(var(--bs-border-width) * 2));
}
`).then((result) => expect(result.code).equals(`.foo{height:34%;width:calc(3.5rem + var(--bs-border-width)*2)}`));
        });

        it("calc() #3", function () {
            return transform(`.foo {
   bottom:calc(-1*(var(--bs-popover-arrow-height)) - var(--bs-popover-border-width))
}
`).then((result) =>
                expect(result.code).equals(
                    `.foo{bottom:calc(-1*var(--bs-popover-arrow-height) - var(--bs-popover-border-width))}`,
                ),
            );
        });

        it("calc() #4", function () {
            return transform(
                `
:root {

--preferred-width: 20px;
}
.foo-bar {
    width: calc(var(--preferred-width) + 5px);
}
`,
                { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES },
            ).then((result) => expect(result.code).equals(`.foo-bar{width:25px}`));
        });

        it("calc() #5", function () {
            return transform(
                `
:root {

--preferred-width: 20px;
}
.foo-bar {
    width: calc((var(--preferred-width) + 1px) / 3 + 5px);
    height: calc(100% / 4);
}
`,
                { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES },
            ).then((result) => expect(result.code).equals(`.foo-bar{width:12px;height:25%}`));
        });

        it("calc() #6", function () {
            return transform(`
:root {

--preferred-width: 20px;
}
.foo-bar {
    width: calc((var(--preferred-width) + 1px) / 3 + 5px);
    height: calc(100% / 4);
}
`).then((result) =>
                expect(result.code).equals(
                    `:root{--preferred-width:20px}.foo-bar{width:calc((var(--preferred-width) + 1px)/3 + 5px);height:25%}`,
                ),
            );
        });

        it("calc() #7", function () {
            return transform(`

.foo {
        height: calc(100px * 2/ 15 + 2px/3);
}
`).then((result) => expect(result.code).equals(`.foo{height:14px}`));
        });

        it("calc() #8", function () {
            return transform(`

.foo {
        height: calc(100px * 2/ 15 - 5% - 1px/3);
}
`).then((result) => expect(result.code).equals(`.foo{height:calc(13px - 5%)}`));
        });

        it("calc() #9", function () {
            return transform(`

.foo {
        height: calc(100px * 2/ 15);
}
`).then((result) => expect(result.code).equals(`.foo{height:calc(40px/3)}`));
        });

        it("calc() #10", function () {
            return transform(`

.foo {
width: calc(2px * 50%);
height: calc(80% * 50%);
}
`).then((result) => expect(result.code).equals(`.foo{width:1px;height:40%}`));
        });

        it("calc() #11", function () {
            return transform(`

a {

width: calc(100px * sin(pi / 4))

`).then((result) => expect(result.code).equals(`a{width:70.710678px}`));
        });

        it("mod() #12", function () {
            return transform(`

.foo{
        margin: mod(29vmin, 6vmin);
}
`).then((result) => expect(result.code).equals(`.foo{margin:5vmin}`));
        });

        it("round() #13", function () {
            return transform(`

.foo{
        margin: round(up, calc(100px * sin(pi / 4)), 5.5px);
}
`).then((result) => expect(result.code).equals(`.foo{margin:71.5px}`));
        });

        it("round() #14", function () {
            return transform(`

.foo{
        margin: round(down, calc(100px * sin(pi / 4)), 5.5px);
}
`).then((result) => expect(result.code).equals(`.foo{margin:66px}`));
        });

        it("round() #15", function () {
            return transform(`

.foo{
        margin: round(nearest, calc(100px * sin(pi / 4)), 5.5px);
}
`).then((result) => expect(result.code).equals(`.foo{margin:71.5px}`));
        });

        it("round() #16", function () {
            return transform(`

.foo{
        margin: round(to-zero, calc(100px * sin(pi / 4)), 5.5px);
}
`).then((result) => expect(result.code).equals(`.foo{margin:66px}`));
        });

        it("min()/max() #17", function () {
            return transform(`

.foo{

height: min(calc(100px * sin(pi / 4)), 5.5px);
width: max(calc(100px * sin(pi / 2)), 5.5px);
}
`).then((result) => expect(result.code).equals(`.foo{height:5.5px;width:100px}`));
        });

        it("rem() #18", function () {
            return transform(`

.foo{

scale: rem(10 * 2, 1.7);
}
`).then((result) => expect(result.code).equals(`.foo{scale:1.3}`));
        });

        it("pow() #19", function () {
            return transform(`

.foo{

 width: calc(10px * pow(5, 3));
}
`).then((result) => expect(result.code).equals(`.foo{width:1250px}`));
        });

        it("pow() #20", function () {
            return transform(
                `

:root {
  --size-0: 100px;
  --size-1: hypot(var(--size-0));
  --size-2: hypot(var(--size-0), var(--size-0));
  --size-3: hypot(
    calc(var(--size-0) * 1.5),
    calc(var(--size-0) * 2)
  );
}
.one {
  width: var(--size-1);
  height: var(--size-1);
}
.two {
  width: var(--size-2);
  height: var(--size-2);
}
.three {
  width: var(--size-3);
  height: var(--size-3);
}

`,
                { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES, removeComments: false, beautify: true },
            ).then((result) =>
                expect(result.code).equals(`:root {
 /* --size-0: 100px */
 /* --size-1: hypot(var(--size-0)) */
 /* --size-2: hypot(var(--size-0),var(--size-0)) */
 /* --size-3: hypot(calc(var(--size-0)*1.5),calc(var(--size-0)*2)) */
}
.one {
 width: 100px;
 height: 100px
}
.two {
 width: 141.421356px;
 height: 141.421356px
}
.three {
 width: 250px;
 height: 250px
}`),
            );
        });

        it("pow() #21", function () {
            return parse(`

a {

-moz-transform: rotate(atan2(1rem, -0.5rem));
line-height: calc(pi);
transform: rotate(atan2(e, 30));
}
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 -moz-transform: rotate(.324turn);
 line-height: 3.141593;
 transform: rotate(.09rad)
}`),
            );
        });

        it("log() #22", function () {
            return parse(`

a {

width: calc(100px * log(8, 2));
 line-height:  tan(45deg)
}
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 width: 300px;
 line-height: 1
}`),
            );
        });

        it("log() #23", function () {
            return parse(`

a {

width: calc(100px * log(625, 5));
}
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 width: 400px
}`),
            );
        });

        it("log() #24", function () {
            return parse(`

a {

width: calc(100px * log(625, 5));
}
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 width: 400px
}`),
            );
        });

        it("exp() #25", function () {
            return parse(`

a {

width: calc(100px * exp(-1));}
}
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 width: 36.787944px
}`),
            );
        });

        it("abs() #26", function () {
            return parse(`

a {

width: calc(2px *abs(-1);}
}
`).then((result) =>
                // the declaration is dropped, the empty rule is removed
                expect(render(result.arena, result.ast, { minify: false }).code).equals(""),
            );
        });

        it("sign() #27", function () {
            return parse(`

a {

width: calc(-2px *sign(-1);}
}
`).then((result) =>
                // the declaration is dropped, the empty rule is removed
                expect(render(result.arena, result.ast, { minify: false }).code).equals(""),
            );
        });

        it("calc() #28", function () {
            return transform(
                `

:root {
--preferred-width: 20px;
}
.foo-bar {
    width: calc(calc(var(--preferred-width) + 2px) / 3 + 5/2px);
`,
                { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES, beautify: true },
            ).then((result) =>
                expect(result.code).equals(`.foo-bar {
 width: calc(22px/3 + 5/2px)
}`),
            );
        });

        it("calc() #29", function () {
            return transform(
                `

:root {
--preferred-width: 20px;
}
.foo-bar {
    width: calc(calc(var(--preferred-width) + 2px) / 3 + 5px/2 - 5px/6);
`,
                { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES, beautify: true },
            ).then((result) =>
                expect(result.code).equals(`.foo-bar {
 width: 9px
}`),
            );
        });

        it("calc() #30", function () {
            return transform(
                `

:root {
--preferred-width: 20px;
}
.foo-bar {
    width: calc(calc(var(--preferred-width) + 2px) / (10/3px));
`,
                { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES, beautify: true },
            ).then((result) =>
                expect(result.code).equals(`.foo-bar {
 width: calc(22px/(10/3px))
}`),
            );
        });

        it("max() #31", function () {
            return transform(
                `

:root {
--preferred-width: 20px;
}
.foo-bar {
    width: max(calc(calc(var(--preferred-width) + 2px) / (10/3px)), 200px);
`,
                { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES, beautify: true },
            ).then((result) =>
                expect(result.code).equals(`.foo-bar {
 width: max(22px/(10/3px),200px)
}`),
            );
        });

        it("max() #32", function () {
            return transform(
                `

:root {
--preferred-width: 20px;
}
.foo-bar {
    width: max(calc(calc(var(--preferred-width) + 2px) / (10/3px)), 200px);
`,
                { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES, beautify: true },
            ).then((result) =>
                expect(result.code).equals(`.foo-bar {
 width: max(22px/(10/3px),200px)
}`),
            );
        });

        it("max() #33", function () {
            return transform(
                `

:root {
--preferred-width: 670px;
}
.foo-bar {
    width: max(calc(calc(var(--preferred-width) + 2px) / (10/3px)), 200px);
`,
                { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES, beautify: true },
            ).then((result) =>
                expect(result.code).equals(`.foo-bar {
 width: max(672px/(10/3px),200px)
}`),
            );
        });

        it("pow() #34", function () {
            return transform(
                `

:root {
  --size-0: 100px;
  --size-1: hypot(var(--size-0));
  --size-2: hypot(var(--size-0), var(--size-0));
  --size-3: hypot(
    calc(var(--size-0) * 1.5),
    calc(var(--size-0) * 2)
  );
}
.one {
  width: var(--size-1);
  height: var(--size-1);
}
.two {
  width: var(--size-2);
  height: var(--size-2);
}
.three {
  width: var(--size-3);
  height: var(--size-3);
}

`,
                { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES, removeComments: false, beautify: true },
            ).then((result) =>
                expect(result.code).equals(`:root {
 /* --size-0: 100px */
 /* --size-1: hypot(var(--size-0)) */
 /* --size-2: hypot(var(--size-0),var(--size-0)) */
 /* --size-3: hypot(calc(var(--size-0)*1.5),calc(var(--size-0)*2)) */
}
.one {
 width: 100px;
 height: 100px
}
.two {
 width: 141.421356px;
 height: 141.421356px
}
.three {
 width: 250px;
 height: 250px
}`),
            );
        });

        it("abs() #35", function () {
            return parse(`

a {

width: calc(2px *abs(-1));}
}
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 width: 2px
}`),
            );
        });

        it("translate() #36", function () {
            return parse(`

a {

     transform: translate(0, -50px);
}
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 transform: translateY(-50px)
}`),
            );
        });

        it("hypth() #37", function () {
            return parse(`

:root {
  --size-0: 100px;
  --size-1: hypot(var(--size-0));

`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`:root {
 --size-0: 100px;
 --size-1: hypot(var(--size-0))
}`),
            );
        });

        it("hypth() #38", function () {
            return parse(`

a {
transform: rotate(360deg);
    

`).then((result) =>
                expect(render(result.arena, result.ast, { beautify: true }).code).equals(`a {
 transform: rotate(1turn)
}`),
            );
        });

        it("hypth() #39", function () {
            return parse(
                `

.test { opacity: sign(-50%); }
.test { opacity: abs(-50%); }
.test { opacity: mod(50%, 7); }
.test { opacity: rem(50%, 7); }
.test { opacity: round(nearest, 50%, 7); }
.test { opacity: hypot(50%, 1); }
.test { opacity: min(abs(-50%), 60%); }
.test { color: hsl(0 abs(-50%) 50%); }
a {
  width: abs(-50%);
}
`,
                {
                    beautify: true,
                    features: Features.DEFAULT | Features.EXPAND_NESTING_RULES,
                    removeDuplicateDeclarations: ["opacity"],
                },
            ).then((result) =>
                expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.test {
 opacity: -1;
 opacity: mod(50%,7);
 opacity: rem(50%,7);
 opacity: round(nearest,50%,7);
 opacity: hypot(50%,1);
 opacity: 50%;
 color: #bf4040
}
a {
 width: 50%
}`),
            );
        });

        it("hypth() #40", function () {
            return parse(
                `

  a:hover {

transform: rotate(calc(2.5*pi * 1rad))  }


  .now {
    transform: translate(100px, 100px) rotate(1215deg) skewX(10deg);
}
`,
                {
                    beautify: true,
                },
            ).then((result) =>
                expect(render(result.arena, result.ast, { beautify: true }).code).equals(`a:hover {
 transform: rotate(450deg)
}
.now {
 transform: translate(100px,100px) rotate(1215deg) skew(10deg)
}`),
            );
        });

        it("hypth() #41", function () {
            return expect(
                transformSync({
                    input: `

    @media (aspect-ratio: 1.77) {
  html {
    background-color: cyan;
  }
}

body {
  left: sin(45deg);
  left: cos(45deg);
  left: tan(45deg);
  left: asin(0.5);
  left: acos(0.5);
  left: atan(10);
  left: atan2(-1, 1);
}

p {
  font-size: calc(pow(10, 12) * 1rem);
  font-size: calc(sqrt(100) * 1rem);
  font-size: calc(hypot(3, 4) * 1rem);
  font-size: calc(log(10) * 1rem);
  font-size: calc(exp(10) * 1rem);
}


p {
  color: alpha(from red / calc(alpha * 0.5));
}
p {
  font-size: calc(pow(e, pi) * 1rem);
}

@container (min-width: 700px) {
  .container {

display: grid;
  }
}
    
@container (max-width: 1400px) {
  .container {

display: grid;
  }
}
    
@container (min-width: 700px) and  (max-width: 1400px) {
  .container {

display: grid;
    /* styles applied when a container is at least 700px */
  }
}
`,
                    beautify: true,
                }).code,
            ).equals(`@media (aspect-ratio:1.77) {
 html {
  background-color: cyan
 }
}
body {
 left: .707107;
 left: .707107;
 left: 1;
 left: 30deg;
 left: 60deg;
 left: .234turn;
 left: -45deg
}
p {
 color: #ff000080;
 font-size: 23.140693rem
}
@container (width>=700px) {
 .container {
  display: grid
 }
}
@container (width<=1400px) {
 .container {
  display: grid
 }
}
@container (700px<=width<=1400px) {
 .container {
  display: grid
 }
}`);
        });

        it("do not strip unit from dashed ident #42", function () {
            return expect(
                transformSync({
                    input: `

.a{--x: 0px;width:calc(var(--x) + 1px)}
`,
                    beautify: true,
                }).code,
            ).equals(`.a {
 --x: 0px;
 width: calc(var(--x) + 1px)
}`);
        });

        it("deduplicate important declarations #43", function () {
            return expect(
                transformSync({
                    input: `

.a{margin-top:2px !important;margin-top:5px !important}
`,
                    beautify: true,
                }).code,
            ).equals(`.a {
 margin-top: 5px!important
}`);
        });

        // `NaNpx`, `NaN` and `Infinitypx` are identifiers: NaN and the infinities are calculations, `NaN*1px`, in calc()
        // outside of a math function
        it("NaN and infinity with a unit #44", function () {
            const cases = [
                [".a{rotate:atan2(asin(2), 1)}", ".a{rotate:atan2(asin(2),1)}"],
                [".a{rotate:asin(2)}", ".a{rotate:asin(2)}"],
                [".a{rotate:calc(acos(2) + 1deg)}", ".a{rotate:calc(NaN*1rad)}"],
                [".a{width:calc(0px / 0)}", ".a{width:calc(0px/0)}"],
                [".a{width:sqrt(-1)}", ".a{width:sqrt(-1)}"],
                [".a{width:calc(1px / 0)}", ".a{width:calc(1px/0)}"],
                [".a{width:calc(-1px / 0)}", ".a{width:calc(-1px/0)}"],
                [".a{width:calc(1px / -0)}", ".a{width:calc(1px/-0)}"],
                [".a{width:calc(1px * exp(1000))}", ".a{width:calc(1/0*1px)}"],
                // the computed value is longer than the expression: the expression is kept
                [".a{width:calc(asin(2) * 1px)}", ".a{width:calc(asin(2)*1px)}"],
                [".a{width:calc(infinity * 1px)}", ".a{width:calc(1/0*1px)}"],
                [".a{width:calc(1px / 0 + 0px)}", ".a{width:calc(1/0*1px)}"],
                [".a{width:max(1px, NaN * 1px)}", ".a{width:max(1px,NaN*1px)}"],
                [".a{width:min(1px, 1px / 0)}", ".a{width:1px}"],
                [".a{transform:rotate(calc(1deg / 0))}", ".a{transform:rotate(calc(1deg/0))}"],
                [".a{grid-template-columns:minmax(calc(1px / 0), 1fr)}", ".a{grid-template-columns:minmax(calc(1px/0),1fr)}"],
            ];

            for (const [input, output] of cases) {
                expect(transformSync(input).code, input).equals(output);
            }
        });

        it("NaN as the right operand #45", function () {
            expect(transformSync(".a{width:calc(1px * NaN)}").code).equals(".a{width:calc(1px*NaN)}");
            expect(transformSync(".a{width:calc(1px + 1px * NaN)}").code).equals(".a{width:calc(1px + 1px*NaN)}");
        });

        // the type of a math function is checked: `rotate: atan2(10%, 20%)` is invalid, the percentages of rotate are
        // not resolved
        it("type of the math functions #47", function () {
            const valid = [
                ".a{rotate:atan2(10px, 20px)}",
                ".a{rotate:atan2(1, 2)}",
                ".a{rotate:atan2(1deg, 2deg)}",
                ".a{rotate:calc(1deg)}",
                ".a{rotate:x calc(1deg)}",
                ".a{rotate:calc(min(1deg, 2deg) / -2 + 1deg)}",
                ".a{rotate:calc(1px * 1deg / 1px)}",
                ".a{width:calc(10% + 1px)}",
                ".a{width:clamp(1px, 50%, none)}",
                ".a{width:round(up, 10.5px, 1px)}",
                ".a{width:calc(var(--x) * 1deg)}",
                ".a{border-width:min(1px, 2px)}",
                ".a{opacity:calc(50%)}",
                ".a{opacity:sin(1)}",
                ".a{opacity:sin(1deg)}",
                ".a{opacity:cos(pi)}",
                ".a{width:calc(sin(1deg + 1rad) * 1px)}",
                ".a{transform:rotate(atan2(1px, 2px))}",
                ".a{font-style:oblique calc(10deg)}",
            ];
            const invalid = [
                ".a{rotate:atan2(10%, 20%)}",
                ".a{rotate:atan2(10%, 20px)}",
                ".a{width:atan2(10%, 20%)}",
                ".a{width:calc(1deg)}",
                ".a{width:calc(1px * 2px)}",
                ".a{border-width:calc(10% + 1px)}",
                ".a{transform:rotate(atan2(10%, 20%))}",
                // the trigonometric functions do not accept percentages
                ".a{width:calc(atan2(10%, 20%) / 1deg * 1px)}",
                ".a{width:calc(sin(10%) * 1px)}",
                ".a{width:calc(sin(10% + 1deg) * 1px)}",
                ".a{width:calc(cos(10% * 2) * 1px)}",
                ".a{width:calc(tan(1deg + 10%) * 1px)}",
                ".a{width:calc(sin(10% / 10%) * 1px)}",
                ".a{width:calc(asin(10%) * 1px)}",
                ".a{opacity:sin(10%)}",
            ];

            for (const css of valid) {
                expect(transformSync(css, { validation: true }).errors.length, css).equals(0);
            }

            for (const css of invalid) {
                expect(transformSync(css, { validation: true }).errors.length, css).greaterThan(0);
            }
        });

        // a function is computed when the type of its arguments is valid: the percentages are not converted to an angle
        it("math functions of percentages #48", function () {
            const cases = [
                ["atan2(10%, 20%)", "atan2(10%,20%)"],
                ["atan2(10px, 20px)", ".074turn"],
                ["atan(10%)", "atan(10%)"],
                ["calc(sin(10%) * 1px)", "calc(sin(10%)*1px)"],
                ["calc(sin(10% + 1deg) * 1px)", "calc(sin(10% + 1deg)*1px)"],
                ["calc(cos(10% * 2) * 1px)", "calc(cos(10%*2)*1px)"],
                ["calc(sin(10% / 10%) * 1px)", "calc(sin(10%/10%)*1px)"],
                ["calc(sin(90deg) * 1px)", "1px"],
                ["calc(cos(pi) * 1px)", "-1px"],
                ["sin(10%)", "sin(10%)"],
                ["sqrt(10%)", "sqrt(10%)"],
                ["exp(10%)", "exp(10%)"],
                ["log(10%)", "log(10%)"],
                ["pow(10%, 2)", "pow(10%,2)"],
                ["pow(e, pi)", "23.140693"],
                ["log(e)", "1"],
                ["log(8, 2)", "3"],
                ["sqrt(16)", "4"],
            ];

            for (const [input, output] of cases) {
                expect(transformSync(`.a{width:${input}}`).code, input).equals(`.a{width:${output}}`);
            }
        });

        // a quotient of dimensions is a number when the units are compatible, it is unchanged otherwise
        it("quotient of dimensions #49", function () {
            const cases = [
                ["calc(10px / 2px)", "5"],
                ["calc(1s / 500ms)", "2"],
                ["calc(90deg / 1turn)", ".25"],
                ["calc(1in / 1px)", "96"],
                ["calc(1em / 2em)", ".5"],
                ["calc(10% / 20%)", ".5"],
                ["calc(1kHz / 500Hz)", "2"],
                ["calc(1x / 96dpi)", "1"],
                ["calc(45deg / 1deg * 1px)", "45px"],
                ["calc(atan2(1px, 1px) / 1deg * 1px)", "45px"],
                ["calc(10px / 2)", "5px"],
                ["calc(1px / 1em)", "calc(1px/1em)"],
                ["calc(1px / 1deg)", "calc(1px/1deg)"],
                ["calc(10% / 2px)", "calc(10%/2px)"],
                ["calc(10 / 3px)", "calc(10/3px)"],
                // a product of dimensions is unchanged
                ["calc(1px * 2px)", "calc(1px*2px)"],
                ["calc(2deg * 3deg)", "calc(2deg*3deg)"],
                ["calc(1px * 2px / 1px)", "calc(1px*2px/1px)"],
                ["calc(2 * 3px)", "6px"],
                ["calc(3px * 2)", "6px"],
                ["calc(2px * 50%)", "1px"],
                ["calc(100px * sin(pi / 4))", "70.710678px"],
            ];

            for (const [input, output] of cases) {
                expect(transformSync(`.a{width:${input}}`).code, input).equals(`.a{width:${output}}`);
            }
        });

        // the right operand of a division, a product or a fraction, and the right operand of a subtraction, a sum, are
        // in parentheses
        it("parentheses of the right operand #50", function () {
            const cases = [
                ["calc(10px / (2 * var(--a)))", "calc(10px/(2*var(--a)))"],
                ["calc(var(--a) / (10 / 3))", "calc(var(--a)/(10/3))"],
                ["calc(var(--a) / (3px / var(--b)))", "calc(var(--a)/(3px/var(--b)))"],
                ["calc(22px / (10/3px))", "calc(22px/(10/3px))"],
            ];

            for (const [input, output] of cases) {
                expect(transformSync(`.a{width:${input}}`).code, input).equals(`.a{width:${output}}`);
            }
        });

        // the sign of a subtracted sum is distributed to its terms: `a - (b + c)` is `a - b - c`
        it("subtraction of a sum #51", function () {
            const cases = [
                ["calc(1px - (var(--a) + 1px))", "calc(-1*var(--a))"],
                ["calc(0px - var(--a))", "calc(-1*var(--a))"],
                ["calc(var(--a) - (var(--b) + var(--c)))", "calc(var(--a) - var(--b) - var(--c))"],
                ["calc(var(--a) - var(--b) - var(--c))", "calc(var(--a) - var(--b) - var(--c))"],
                ["calc(1px - var(--b) - var(--c))", "calc(1px - var(--b) - var(--c))"],
                ["calc(var(--a) - (var(--b) - var(--c)))", "calc(var(--a) + var(--c) - var(--b))"],
                ["calc(10px - (2px - 1px))", "9px"],
                ["calc(10px - (2px + 1px))", "7px"],
                ["calc((2px + max(1em, 2vw)) - (2px + min(1px, 1vw)))", "calc(max(1em,2vw) - min(1px,1vw))"],
                ["calc((1em - 2px) - (3px - 4em))", "calc(5em - 5px)"],
                ["calc(var(--a) + var(--b) * -1)", "calc(var(--a) - var(--b))"],
                ["calc(var(--a) - var(--b) * -1)", "calc(var(--a) + var(--b))"],
                ["calc(10px - (var(--a) - 1px))", "calc(11px - var(--a))"],
                ["calc(var(--a) - (2 * var(--b) + 1px))", "calc(var(--a) - 2*var(--b) - 1px)"],
                ["calc(1px - (var(--a) * 2 - 3px))", "calc(4px - var(--a)*2)"],
                ["calc(-1px - var(--a))", "calc(-1px - var(--a))"],
                ["calc(1px - 3px)", "-2px"],
            ];

            for (const [input, output] of cases) {
                expect(transformSync(`.a{width:${input}}`).code, input).equals(`.a{width:${output}}`);
            }
        });

        // the argument of sin(), cos() and tan() is computed, then converted to radians: `sin(pi*1rad / 4)` is
        // `sin(pi / 4)`
        it("trigonometric functions of an angle #52", function () {
            const cases = [
                ["sin(pi*1rad / 4)", ".707107"],
                ["sin(pi / 4)", ".707107"],
                ["sin(1rad * pi / 4)", ".707107"],
                ["sin(180deg / 4)", ".707107"],
                ["cos(pi*1rad / 3)", ".5"],
                ["tan(pi*1rad / 4)", "1"],
                ["calc(100px * sin(pi*1rad / 4))", "70.710678px"],
            ];

            for (const [input, output] of cases) {
                expect(transformSync(`.a{opacity:${input}}`).code, input).equals(`.a{opacity:${output}}`);
            }
        });

        // the whitespace around `*` and `/` is dropped: in a calculation, and around a `/` separator. the value of a
        // custom property and the fallback of var() are kept as they are written
        it("whitespace around * and / #53", function () {
            const cases = [
                ["width:calc(1px * 2px)", "width:calc(1px*2px)"],
                ["width:calc(var(--a) / 2)", "width:calc(var(--a)/2)"],
                ["aspect-ratio:16 / 9", "aspect-ratio:16/9"],
                ["grid-area:1 / 2 / 3", "grid-area:1/2/3"],
                ["grid-row:span 2 / 3", "grid-row:span 2/3"],
                ["font:12px / 1.5 serif", "font:12px/1.5 serif"],
                ["border-radius:10px / 20px", "border-radius:10px/20px"],
                ["grid-area:a / b !important", "grid-area:a/b!important"],
                ["--x:a / b", "--x:a / b"],
                ["width:var(--y, a / b)", "width:var(--y,a / b)"],
            ];

            for (const [input, output] of cases) {
                expect(transformSync(`.a{${input}}`).code, input).equals(`.a{${output}}`);
                expect(transformSync(`.a{${input}}`, { minify: false }).code, input).equals(`.a {\n ${output.replace(":", ": ")}\n}`);
            }
        });

        // a ratio whose denominator is 1 is a number
        it("aspect-ratio with a denominator of 1 #54", function () {
            const cases = [
                ["aspect-ratio:3/1", "aspect-ratio:3"],
                ["aspect-ratio:3 / 1", "aspect-ratio:3"],
                ["aspect-ratio:1.5/1", "aspect-ratio:1.5"],
                ["aspect-ratio:auto 3/1", "aspect-ratio:auto 3"],
                ["aspect-ratio:3/1 auto", "aspect-ratio:3 auto"],
                ["aspect-ratio:3/1 !important", "aspect-ratio:3!important"],
                ["aspect-ratio:16 / 9", "aspect-ratio:16/9"],
                ["aspect-ratio:1/2", "aspect-ratio:1/2"],
                ["grid-area:3/1", "grid-area:3/1"],
                ["font:12px/1 serif", "font:12px/1 serif"],
            ];

            for (const [input, output] of cases) {
                expect(transformSync(`.a{${input}}`).code, input).equals(`.a{${output}}`);
            }
        });

        // the media features whose value is a ratio: a denominator of 1 is dropped
        it("media ratio with a denominator of 1 #55", function () {
            const cases = [
                ["@media (aspect-ratio: 3/1)", "@media (aspect-ratio:3)"],
                ["@media (aspect-ratio: 3 / 1)", "@media (aspect-ratio:3)"],
                ["@media (min-aspect-ratio: 3/1)", "@media (aspect-ratio>=3)"],
                ["@media (max-aspect-ratio: 3/1)", "@media (aspect-ratio<=3)"],
                ["@media (device-aspect-ratio: 3/1)", "@media (device-aspect-ratio:3)"],
                ["@media (1/1 < aspect-ratio < 3/1)", "@media (1<aspect-ratio<3)"],
                ["@media not (aspect-ratio: 2/1)", "@media not (aspect-ratio:2)"],
                ["@container (aspect-ratio > 3/1)", "@container (aspect-ratio>3)"],
                ["@media (aspect-ratio: 16/9)", "@media (aspect-ratio:16/9)"],
                ["@media (aspect-ratio: 1/2)", "@media (aspect-ratio:1/2)"],
            ];

            for (const [input, output] of cases) {
                expect(transformSync(`${input}{.a{color:red}}`).code, input).equals(`${output}{.a{color:red}}`);
            }
        });

        // a media range with the value before the name: the operands are swapped, the operator is reversed
        it("media range with the value first #56", function () {
            const cases = [
                ["@media (400px <= width)", "@media (width>=400px)"],
                ["@media (400px >= width)", "@media (width<=400px)"],
                ["@media (400px > width)", "@media (width<400px)"],
                ["@media (400px = width)", "@media (width=400px)"],
                ["@media (1/1 <= aspect-ratio)", "@media (aspect-ratio>=1)"],
                ["@media (3/1 <= aspect-ratio)", "@media (aspect-ratio>=3)"],
                ["@media screen and (400px <= width) and (width <= 700px)", "@media screen and (400px<=width<=700px)"],
                ["@media (400px <= width <= 700px)", "@media (400px<=width<=700px)"],
                ["@media (400px < width)", "@media (width>400px)"],
                ["@media (width < 400px)", "@media (width<400px)"],
                ["@media (400px < width < 700px)", "@media (400px<width<700px)"],
                ["@media (1/1 < aspect-ratio)", "@media (aspect-ratio>1)"],
                ["@container (400px < width)", "@container (width>400px)"],
                ["@container (width < 400px)", "@container (width<400px)"],
                ["@container card (width < 400px)", "@container card (width<400px)"],
                ["@container (400px < width < 700px)", "@container (400px<width<700px)"],
                ["@container (1/1 < aspect-ratio < 3/1)", "@container (1<aspect-ratio<3)"],
                ["@container (1/1 < aspect-ratio)", "@container (aspect-ratio>1)"],
            ];

            for (const [input, output] of cases) {
                const result = transformSync(`${input}{.a{color:red}}`);

                expect(result.code, input).equals(`${output}{.a{color:red}}`);
                expect(result.errors.length, input).equals(0);
            }
        });

        // a math function in a media query or a container query: calc() is computed, the type of the other functions
        // is checked
        it("math functions in media and container queries #57", function () {
            const valid = [
                ["@media (width >= calc(100px * 4))", "@media (width>=400px)"],
                ["@media (calc(100px * 4) <= width)", "@media (width>=400px)"],
                ["@media (min-width: calc(100px * 4))", "@media (width>=400px)"],
                ["@media (width >= calc((100px + 1px) * 2))", "@media (width>=202px)"],
                ["@media (aspect-ratio >= calc(1/2))", "@media (aspect-ratio>=.5)"],
                ["@media (width >= min(1px, 2px))", "@media (width>=min(1px,2px))"],
                ["@container (width >= calc(100px * 4))", "@container (width>=400px)"],
                ["@container (calc(100px * 4) <= width)", "@container (width>=400px)"],
                ["@container (width >= calc((100px + 1px) * 2))", "@container (width>=202px)"],
                ["@container (width >= min(1px , 2px))", "@container (width>=min(1px,2px))"],
            ];

            for (const [input, output] of valid) {
                const result = transformSync(`${input}{.a{color:red}}`);

                expect(result.code, input).equals(`${output}{.a{color:red}}`);
                expect(result.errors.length, input).equals(0);
            }

            // the type of the function is not the type of the feature
            expect(transformSync("@media (width >= calc(1deg)){.a{color:red}}").code).equals("");
        });

        // compatible terms in a sum are converted to each candidate unit, and the shortest result is kept
        it("sum of compatible units #58", function () {
            const cases = [
                ["@media (min-resolution: calc(1dppx + 1x)){.a{color:red}}", "@media (resolution>=2x){.a{color:red}}"],
                ["@media (min-resolution: calc(96dpi + 1x)){.a{color:red}}", "@media (resolution>=2x){.a{color:red}}"],
                ["@media (max-resolution: calc(2x - 1dppx)){.a{color:red}}", "@media (resolution<=1x){.a{color:red}}"],
                [".a{image-resolution:calc(1dppx + 1x)}", ".a{image-resolution:2x}"],
                [".a{width:calc(1in + 1px)}", ".a{width:97px}"],
                [".a{width:calc(1cm + 1mm)}", ".a{width:11mm}"],
                [".a{width:calc(1in + 1px - .75pt)}", ".a{width:1in}"],
                [".a{width:calc(1px + 1in + 1em)}", ".a{width:calc(97px + 1em)}"],
                [".a{width:calc(1px + 1em)}", ".a{width:calc(1px + 1em)}"],
                [".a{rotate:calc(1turn - 90deg)}", ".a{rotate:270deg}"],
                [".a{rotate:calc(1turn + 90deg - 90deg)}", ".a{rotate:1turn}"],
                [".a{transition-duration:calc(1s + 500ms)}", ".a{transition-duration:1.5s}"],
            ];

            for (const [input, output] of cases) {
                expect(transformSync(input).code, input).equals(output);
            }
        });

        // a zero number or percentage is dropped from a sum. a zero dimension is dropped when the sum contains a
        // compatible dimension or unknown term; incompatible concrete dimensions do not block it.
        it("zero terms of a sum #59", function () {
            const cases = [
                ["calc(0% + 1px)", "1px"],
                ["calc(1px + 0%)", "1px"],
                ["calc(0% + 1rem)", "1rem"],
                ["calc(1rem + 0%)", "1rem"],
                ["calc(1% + 0rem)", "1%"],
                ["calc(0rem + 1%)", "1%"],
                ["calc(0px + 1em)", "1em"],
                ["calc(1em + 0px)", "1em"],
                ["calc(1em - 0px)", "1em"],
                ["calc(0px - 1em)", "-1em"],
                ["calc(-0px + 1em)", "1em"],
                ["calc(1vw - 0%)", "1vw"],
                ["calc(0px + 1em + 1px)", "calc(1em + 1px)"],
                ["calc(1em + 0px + 1vw)", "calc(1em + 1vw)"],
                ["calc(0in + 2px + 4vh)", "calc(2px + 4vh)"],
                ["calc(0in + 2px + 3deg)", "calc(2px + 3deg)"],
                ["calc(0in + 3deg + 2px)", "calc(2px + 3deg)"],
                ["calc(0in + 3deg + pi/6 * 1rad + 2px)", "calc(2px + 33deg)"],
                ["calc((0px + 1em) * 2)", "2em"],
                ["calc(2 * (0px + 1em))", "2em"],
                ["min(0px + 1em, 2px)", "min(1em,2px)"],
                ["calc(0px + 0em)", "0"],
                ["calc((1 + 2px) + (-1 + 3px))", "5px"],
                ["calc(0px - var(--a))", "calc(-1*var(--a))"],
                // zero dimensions whose types are not compatible with the sum are kept
                ["calc(0px + 1s)", "calc(0px + 1s)"],
                ["calc(0 + 1px)", "1px"],
                ["calc(1px - 0)", "1px"],
                ["calc(0s + 3% + 10px)", "calc(0s + 3% + 10px)"],
                ["calc(3% + 0s - 0rem)", "calc(3% + 0s - 0rem)"],
                ["calc(1px - 0%)", "1px"],
            ];

            for (const [input, output] of cases) {
                expect(transformSync(`.a{width:${input}}`).code, input).equals(`.a{width:${output}}`);
            }

            expect(transformSync(".a{transition-delay:calc(0px + 1s)}").code).equals(
                ".a{transition-delay:calc(0px + 1s)}",
            );
            expect(transformSync(".a{transition-delay:calc(0s + 1ms)}").code).equals(".a{transition-delay:1ms}");
            expect(transformSync(".a{rotate:calc(0deg + 1turn)}").code).equals(".a{rotate:1turn}");
        });

        // the arguments of several values are not calculations: they are kept as they are written
        it("arguments of several values #60", function () {
            const cases = [
                ["grid-template-columns:repeat(2, 1fr 2fr)", "grid-template-columns:repeat(2,1fr 2fr)"],
                ["grid-template-columns:repeat(2, [a] 1fr [b])", "grid-template-columns:repeat(2,[a] 1fr [b])"],
                ["grid-template-columns:repeat(auto-fill, minmax(100px, 1fr) 2fr)", "grid-template-columns:repeat(auto-fill,minmax(100px,1fr) 2fr)"],
                ["top:anchor(--a right)", "top:anchor(--a right)"],
                ["top:anchor(--a right, 10px)", "top:anchor(--a right,10px)"],
                ["grid-template-columns:repeat(2, calc(1px + 2px))", "grid-template-columns:repeat(2,3px)"],
                // the math functions of an argument of several values are computed
                ["grid-template-columns:repeat(2, calc(1px + 2px) 1fr)", "grid-template-columns:repeat(2,3px 1fr)"],
                ["grid-template:repeat(2, calc(1px + 2px) 1fr) / auto", "grid-template:repeat(2,3px 1fr)/auto"],
                ["grid-template-columns:repeat(2, calc(1px + var(--a)) 1fr)", "grid-template-columns:repeat(2,calc(1px + var(--a)) 1fr)"],
                ["width:min(1px + 2px, 10px)", "width:3px"],
            ];

            for (const [input, output] of cases) {
                expect(transformSync(`.a{${input}}`).code, input).equals(`.a{${output}}`);
            }
        });

        it("divided sums and min/max arguments #61", function () {
            const cases = [
                [
                    "calc(32px + ((min(100vw, 1724px) - 464px) / 12) + ((100vw - min(100vw - 112px, 1612px)) / 2))",
                    "calc(-20px/3 + 50vw + min(25vw,431px)/3 - min(50vw - 56px,806px))",
                ],
                ["calc(min(100vw, 1724px) / 12)", "calc(min(25vw,431px)/3)"],
                ["calc(min(50vw, 862px) / 6)", "calc(min(25vw,431px)/3)"],
                ["calc(max(100vw, 1724px) / 12)", "calc(max(25vw,431px)/3)"],
                ["calc(min(var(--a), 20px) / 2)", "calc(min(var(--a),20px)/2)"],
            ];

            for (const [input, output] of cases) {
                expect(transformSync(`.a{width:${input}}`).code, input).equals(`.a{width:${output}}`);
            }
        });

        it("choose the shorter quotient or fraction after calc evaluation", function () {
            const cases = [
                ["flex-grow:calc(100/3)", "flex-grow:calc(100/3)"],
                ["flex-grow:min(100/3,50)", "flex-grow:calc(100/3)"],
                ["flex-grow:min(40.857657/6,10)", "flex-grow:calc(40.857657/6)"],
                ["width:calc(10px/3)", "width:calc(10px/3)"],
                ["flex-grow:calc(100/4)", "flex-grow:25"],
                ["flex-grow:calc(2.5/0.5)", "flex-grow:5"],
                ["flex-grow:calc(1.2/0.5)", "flex-grow:2.4"],
                ["flex-grow:calc(3/6)", "flex-grow:.5"],
                ["line-height:calc(1/8)", "line-height:.125"],
                ["width:calc(1px/8)", "width:.125px"],
                ["flex-grow:min(1/8,2)", "flex-grow:.125"],
            ];

            for (const [input, output] of cases) {
                expect(transformSync(`.a{${input}}`).code, input).equals(`.a{${output}}`);
            }
        });

        it("NaN and infinite alpha #46", function () {
            expect(transformSync(".a{color:alpha(from red/calc(0/0))}").code).equals(".a{color:#f000}");
            expect(transformSync(".a{color:alpha(from red/calc(pi/0))}").code).equals(".a{color:red}");
            expect(transformSync(".a{color:alpha(from red/calc(-1/0))}").code).equals(".a{color:#f000}");
        });

        it("calc() media query #47", function () {
            expect(transformSync({input:`
                
    @media (resolution: calc(2 * 1x)) {

@media (min-resolution: calc(1dppx + 1x)) {

@media (resolution: 2x) {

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
    height: calc(100% / 4);
    transform: scaleX(1.5)  scaleY(2);
}}
                `,
            beautify: true}).code).equals(`@media (resolution:2x) {
 @media (resolution>=2x) {
  @media (resolution:2x) {
   :root {
    --color: green
   }
   ._19_u :focus {
    color: hsl(from var(--color) calc(h*2) s l)
   }
   :root {
    --preferred-width: 20px
   }
   .foo-bar {
    width: calc((var(--preferred-width) + 1px)/3 + 5px);
    height: 25%;
    transform: scale(1.5,2)
   }
  }
 }
}`);
        });
    });
}
