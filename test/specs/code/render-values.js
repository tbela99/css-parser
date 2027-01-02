import { Features } from "../../../dist/ast/types.js";


export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ColorType, EnumToken, ModuleCaseTransformEnum, ModuleScopeEnumOptions, transformSync) {
    describe("media query modifiers", function () {
        it("not and only #1", function () {
            expect(transformSync("@media not print{.a{color:red}}").code).equals("@media not print{.a{color:red}}");
            expect(transformSync("@media not screen and (color){.a{color:red}}").code).equals("@media not screen and (color){.a{color:red}}");
            expect(transformSync("@media only screen and (min-resolution: 2dppx){.a{color:red}}").code).equals(
                "@media only screen and (resolution>=2x){.a{color:red}}",
            );
            expect(transformSync("@media not (color){.a{color:red}}").code).equals("@media not (color){.a{color:red}}");
            expect(transformSync("@media screen, not print{.a{color:red}}").code).equals("@media screen,not print{.a{color:red}}");
        });

        it("invalid modifiers #2", function () {
            for (const css of ["@media only (color){.a{color:red}}", "@media only{.a{color:red}}", "@media foo{.a{color:red}}"]) {
                const result = transformSync(css);

                expect(result.code, css).equals("");
                expect(result.errors.map((error) => error.message), css).deep.equals(["expecting '<media-type>'"]);
            }
        });
    });

    describe("gradient positions", function () {
        const gradient = (position) => transformSync(`.a{background:radial-gradient(circle at ${position}, red, blue)}`).code;

        it("a position keeps its meaning #1", function () {
            expect(gradient("left top")).equals(".a{background:radial-gradient(circle at 0 0,red,blue)}");
            expect(gradient("0% 0%")).equals(".a{background:radial-gradient(circle at 0 0,red,blue)}");
            expect(gradient("left bottom")).equals(".a{background:radial-gradient(circle at 0 100%,red,blue)}");
            expect(gradient("right bottom")).equals(".a{background:radial-gradient(circle at 100% 100%,red,blue)}");
            expect(gradient("top right")).equals(".a{background:radial-gradient(circle at 100% 0,red,blue)}");
            expect(gradient("20% 20%")).equals(".a{background:radial-gradient(circle at 20% 20%,red,blue)}");
        });

        it("positions with a shorter form #2", function () {
            expect(gradient("center")).equals(".a{background:radial-gradient(circle,red,blue)}");
            expect(gradient("50% 0%")).equals(".a{background:radial-gradient(circle at top,red,blue)}");
            expect(gradient("left center")).equals(".a{background:radial-gradient(circle at left,red,blue)}");
            expect(gradient("right center")).equals(".a{background:radial-gradient(circle at right,red,blue)}");
            expect(gradient("center bottom")).equals(".a{background:radial-gradient(circle at bottom,red,blue)}");
        });

        it("linear gradient directions #3", function () {
            expect(transformSync(".a{background:linear-gradient(to top, red, blue)}").code).equals(".a{background:linear-gradient(0,red,blue)}");
            expect(transformSync(".a{background:linear-gradient(to bottom, red, blue)}").code).equals(".a{background:linear-gradient(red,blue)}");
        });
    });

    describe("rendered values", function () {
        it("comments #1", function () {
            const css = "/*! license */ /* drop */ .a{color:red}";

            expect(transformSync(css).code).equals(".a{color:red}");
            expect(transformSync(css, { removeComments: true, preserveLicense: true }).code).equals("/*! license */.a{color:red}");
            expect(transformSync(css, { removeComments: false }).code).equals("/*! license *//* drop */.a{color:red}");
            expect(transformSync(css, { minify: false, beautify: true, removeComments: true, preserveLicense: true }).code).equals(
                "/*! license */\n.a {\n color: red\n}",
            );
        });

        it("infinity #2", function () {
            expect(transformSync(".a{width:calc(-infinity * 1px)}").code).equals(".a{width:calc(-1/0*1px)}");
            expect(transformSync(".a{width:calc(-infinity * 1px)}", { minify: false, beautify: true }).code).equals(".a {\n width: calc(-infinity*1px)\n}");
        });

        it("frequency and resolution #3", function () {
            expect(transformSync(".a{voice-pitch:200Hz}").code).equals(".a{voice-pitch:200Hz}");
            expect(transformSync("@media (resolution: 96dpi){.a{color:red}}").code).equals("@media (resolution:1x){.a{color:red}}");
        });

        it("the tokens that are not separated by a whitespace are not merged", function () {
            for (const [css, expected, fast = expected] of [
                // a function rendered as a name or a hex color
                [".a{border:1px rgb(255 0 0)solid}", ".a{border:1px red solid}"],
                [".a{box-shadow:0 0 1px rgb(1 2 3)inset}", ".a{box-shadow:0 0 1px #010203 inset}"],
                [".a{background:hsl(0 100% 50%)url(a.png)}", ".a{background:red url(a.png)}"],
                // a function rendered as a number
                [".a{flex:calc(1 + 1)calc(1 + 2)auto}", ".a{flex:2 3 auto}", ".a{flex:calc(1 + 1)calc(1 + 2)auto}"],
                [
                    ".a{grid-template-columns:calc(1px + 1px)auto}",
                    ".a{grid-template-columns:2px auto}",
                    ".a{grid-template-columns:calc(1px + 1px)auto}",
                ],
                [
                    ".a{transition:cubic-bezier(.42,0,1,1)opacity 1s}",
                    ".a{transition:ease-in opacity 1s}",
                    ".a{transition:cubic-bezier(.42,0,1,1)opacity 1s}",
                ],
                // a comment that is removed
                [".a{border:1px/**/solid/**/red}", ".a{border:1px solid red}"],
                [".a{--x:a/**/b}", ".a{--x:a b}"],
                // the arguments of a gradient, and the values that are nested in a function or a block
                [".a{background:linear-gradient(rgb(255 0 0)10%,rgb(1 2 3)20px)}", ".a{background:linear-gradient(red 10%,#010203 20px)}"],
                [
                    ".a{background:conic-gradient(rgb(255 0 0)calc(10% + var(--a)),blue)}",
                    ".a{background:conic-gradient(red calc(10% + var(--a)),blue)}",
                ],
                [".a{--x:light-dark(rgb(255 0 0)solid,blue)}", ".a{--x:light-dark(red solid,blue)}"],
                [".a{--x:{rgb(255 0 0)solid}}", ".a{--x:{red solid}}"],
                [
                    ".a{border:if(style(--a:1):rgb(255 0 0)solid;else:rgb(1 2 3)solid)}",
                    ".a{border:if(style(--a:1):red solid;else:#010203 solid)}",
                ],
                [
                    "@container style(--a:calc(1px + 1px)solid){.a{color:red}}",
                    "@container style(--a:2px solid){.a{color:red}}",
                ],
                // no whitespace is added to the functions that are kept
                [".a{background:url(a.png)no-repeat}", ".a{background:url(a.png)no-repeat}"],
            ]) {
                expect(transformSync(css).code, css).equals(expected);
                expect(transformSync(css, { fastMode: true }).code, css).equals(fast);
            }
        });

        it("the sign of an an+b expression is kept when the ast is not minified", function () {
            for (const [value, expected] of [
                ["n+3", "n+3"],
                ["n + 3", "n+3"],
                ["-n+3", "-n+3"],
                ["3n+2", "3n+2"],
                ["3n-1", "3n-1"],
                ["2n-1", "odd"],
                ["2n+1", "odd"],
            ]) {
                for (const options of [{}, { fastMode: true }, { minify: false, beautify: false }]) {
                    expect(transformSync(`.a:nth-child(${value}){color:red}`, options).code, value).equals(
                        `.a:nth-child(${expected}){color:red}`,
                    );
                }
            }
        });

        it("every form of an an+b expression is accepted", function () {
            for (const [value, expected] of [
                ["n - 3", "n-3"],
                ["n- 3", "n-3"],
                ["n -3", "n-3"],
                ["-n - 3", "-n-3"],
                ["+n+3", "n+3"],
                ["+n - 3", "n-3"],
                ["+3n-2", "3n-2"],
                ["N+3", "n+3"],
                ["-N- 3", "-n-3"],
                ["2N", "2n"],
                ["3N - 1", "3n-1"],
                ["2n - 1", "odd"],
                ["2n- 1", "odd"],
                ["EVEN", "2n"],
                ["Odd", "odd"],
                ["n - 3 of .b", "n-3 of .b"],
                // `-2n+1` is the first child, not the odd children
                ["-2n+1", "-2n+1"],
                ["-2n - 1", "-2n-1"],
                // `-n` and `-2n` do not match any child, `n` matches every child
                ["-n", "-n"],
                ["-n+0", "-n"],
                ["-2n", "-2n"],
                ["-2n - 0", "-2n"],
            ]) {
                for (const options of [{}, { fastMode: true }, { minify: false, beautify: false }]) {
                    expect(transformSync(`.a:nth-child(${value}){color:red}`, options).code, value).equals(
                        `.a:nth-child(${expected}){color:red}`,
                    );
                }

                expect(transformSync(`@supports selector(:nth-child(${value})){.a{color:red}}`).code, value).equals(
                    `@supports selector(:nth-child(${expected})){.a{color:red}}`,
                );
            }

            // the name of the function is case insensitive: it is rendered in its canonical spelling
            expect(transformSync(".a:NTH-CHILD(n + 3){color:red}").code).equals(".a:nth-child(n+3){color:red}");
            expect(transformSync("@supports selector(:NTH-CHILD(n + 3)){.a{color:red}}").code).equals(
                "@supports selector(:nth-child(n+3)){.a{color:red}}",
            );
        });

        it("an invalid an+b expression is dropped", function () {
            for (const value of ["", "n+", "n -", "- n", "+ n", "+ 2n", "n + -3", "2n- -1", "2 n", "1.5n", "2n+1.5", "m+3", "n+3 4"]) {
                expect(transformSync(`.a:nth-child(${value}){color:red}`).code, value).equals("");
            }
        });

        it("the value that replaces a function is not merged with the tokens around it", function () {
            const inline = { features: Features.ALL };

            expect(transformSync(":root{--s:solid}.a{border:1px var(--s)red}", inline).code).equals(".a{border:1px solid red}");
            expect(transformSync("@function --f(){result:solid}.a{border:1px --f()red}", inline).code).equals(
                ".a{border:1px solid red}",
            );
        });

        it("a resolution is rendered with its shortest unit", function () {
            for (const [css, expected] of [
                ["@media (min-resolution: 192dpi) { .ruler { width: 25px}}", "@media (resolution>=2x){.ruler{width:25px}}"],
                ["@media (min-resolution: 2dppx){.a{color:red}}", "@media (resolution>=2x){.a{color:red}}"],
                ["@media (min-resolution: 144dpi){.a{color:red}}", "@media (resolution>=1.5x){.a{color:red}}"],
                // the conversion is longer: the unit is kept
                ["@media (min-resolution: 100dpi){.a{color:red}}", "@media (resolution>=100dpi){.a{color:red}}"],
                ["@media (min-resolution: 2.54dpcm){.a{color:red}}", "@media (resolution>=2.54dpcm){.a{color:red}}"],
                [".a{background-image:image-set(url(a.png) 192dpi,url(b.png) 96dpi)}", ".a{background-image:image-set(url(a.png)2x,url(b.png)1x)}"],
                // the result of a calculation
                ["@media (min-resolution: calc(1dppx + 96dpi)){.a{color:red}}", "@media (resolution>=2x){.a{color:red}}"],
                ["@media (min-resolution: calc(1dppx + 1.5dpi)){.a{color:red}}", "@media (resolution>=97.5dpi){.a{color:red}}"],
                ["@media (min-resolution: calc(1x + 48dpi)){.a{color:red}}", "@media (resolution>=1.5x){.a{color:red}}"],
            ]) {
                expect(transformSync(css).code, css).equals(expected);
            }
        });

        it("the whitespace after a function is kept in the beautified output", function () {
            const css = ".a{background:url(a.png) no-repeat;margin:min(1px, 2vw) auto;grid-template-columns:repeat(2, 1fr) 10px}";

            expect(transformSync(css, { beautify: true }).code).equals(
                ".a {\n background: url(a.png) no-repeat;\n margin: min(1px,2vw) auto;\n grid-template-columns: repeat(2,1fr) 10px\n}",
            );
            // the minified output drops it
            expect(transformSync(css).code).equals(
                ".a{background:url(a.png)no-repeat;margin:min(1px,2vw)auto;grid-template-columns:repeat(2,1fr)10px}",
            );
        });
    });
}
