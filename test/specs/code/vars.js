import { Features } from "../../../dist/ast/types.js";
export function run(describe, expect, it, transform, parse, render, dirname, readFile) {
    describe("Inline css variable", function () {
        it("inline variable #1", function () {
            return transform(
                `
:root {
    --animate-duration: 1s;
    --animate-delay: 1s;
    --animate-repeat: 1
}

.animate__animated.animate__repeat-1 {
    -webkit-animation-iteration-count: 1;
    animation-iteration-count: 1;
    -webkit-animation-iteration-count: var(--animate-repeat);
    animation-iteration-count: var(--animate-repeat)
}

.animate__animated.animate__repeat-2 {
    -webkit-animation-iteration-count: 2;
    animation-iteration-count: 2;
    -webkit-animation-iteration-count: calc(var(--animate-repeat)*2);
    animation-iteration-count: calc(var(--animate-repeat)*2)
}

.animate__animated.animate__delay-1s {
    -webkit-animation-delay: 1s;
    animation-delay: 1s;
    -webkit-animation-delay: var(--animate-delay);
    animation-delay: var(--animate-delay)
}

.animate__animated.animate__delay-2s {
    -webkit-animation-delay: 2s;
    animation-delay: 2s;
    -webkit-animation-delay: calc(var(--animate-delay)*2);
    animation-delay: calc(var(--animate-delay)*2)
}

.animate__animated.animate__delay-3s {
    -webkit-animation-delay: 3s;
    animation-delay: 3s;
    -webkit-animation-delay: calc(var(--animate-delay)*3);
    animation-delay: calc(var(--animate-delay)*3)
}

.animate__animated.animate__delay-4s {
    -webkit-animation-delay: 4s;
    animation-delay: 4s;
    -webkit-animation-delay: calc(var(--animate-delay)*4);
    animation-delay: calc(var(--animate-delay)*4)
}

`,
                { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES | Features.EXPAND_NESTING_RULES },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`:root {
 /* --animate-duration: 1s */
 /* --animate-delay: 1s */
 /* --animate-repeat: 1 */
}
.animate__animated.animate__repeat-1 {
 -webkit-animation-iteration-count: 1;
 animation-iteration-count: 1
}
.animate__animated.animate__repeat-2 {
 -webkit-animation-iteration-count: 2;
 animation-iteration-count: 2
}
.animate__animated.animate__delay-1s {
 -webkit-animation-delay: 1s;
 animation-delay: 1s
}
.animate__animated.animate__delay-2s {
 -webkit-animation-delay: 2s;
 animation-delay: 2s
}
.animate__animated.animate__delay-3s {
 -webkit-animation-delay: 3s;
 animation-delay: 3s
}
.animate__animated.animate__delay-4s {
 -webkit-animation-delay: 4s;
 animation-delay: 4s
}`),
            );
        });
    });

    it("inline variable #2", function () {
        return parse(
            `
html { --color: green; }
.foo {
  --darker-accent: lch(from var(--color) calc(l / 2) c h);
}

`,
            { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES },
        ).then((result) =>
            expect(render(result.arena, result.ast, { minify: false }).code).equals(`html {
 /* --color: green */
}
.foo {
 --darker-accent: #004500
}`),
        );
    });

    it("declaration-value #3", function () {
        return transform(
            `
    
@font-face {

    font-family: var(--fontStack-monospace, ui-monospace, SFMono-Regular, SF Mono, Menlo, Consolas, Liberation Mono, monospace);


`,
            {
                beautify: true,
                validation: true,
            },
        ).then((result) =>
            expect(result.code).equals(`@font-face {
 font-family: var(--fontStack-monospace,ui-monospace,SFMono-Regular,SF Mono,Menlo,Consolas,Liberation Mono,monospace)
}`),
        );
    });

    describe("inline variables in colors", function () {
        const css = `:root {
--bs-body-color-rgb: 0, 0, 0;
}
.p {
color:  rgba(var(--bs-body-color-rgb) .03);
border-color:  rgba(var(--bs-body-color-rgb), .03);
}`;

        it("the colors that contain a variable are valid #1", function () {
            return transform(css, { validation: true, lenient: false }).then((result) => {
                expect(result.errors).deep.equals([]);
                expect(result.code).equals(
                    `:root{--bs-body-color-rgb:0,0,0}.p{color:rgb(var(--bs-body-color-rgb) .03);border-color:rgba(var(--bs-body-color-rgb),.03)}`,
                );
            });
        });

        it("the syntax of the arguments is checked after the variables are inlined #2", function () {
            // rgba(var(--bs-body-color-rgb) .03) is written with space separated arguments: rgba(0, 0, 0 .03) is invalid.
            // the substitution is not completed: the declaration is kept as it is written, the variable is kept
            return transform(css, { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES }).then((result) => {
                expect(result.code).equals(
                    `:root{--bs-body-color-rgb:0,0,0}.p{color:rgb(var(--bs-body-color-rgb) .03);border-color:#00000008}`,
                );
                expect(result.errors.map((error) => [error.action, error.message])).deep.equals([
                    [
                        "ignore",
                        "comma separated arguments are not allowed in rgba() written with space separated arguments",
                    ],
                ]);
            });
        });

        it("the number of arguments is checked after the variables are inlined #3", async function () {
            for (const [root, color, expected, errors] of [
                // the syntax of a color whose arguments are a single variable is the syntax of the variable
                ["--a: 0, 0, 0", "rgb(var(--a))", ".p{color:#000;width:1px}", []],
                ["--a: 0 0 0 / .5", "rgb(var(--a))", ".p{color:#00000080;width:1px}", []],
                ["--a: 255", "rgb(var(--a) 0 0)", ".p{color:red;width:1px}", []],
                // the substitution produces an invalid color: the declaration and the variable are kept as they are written
                [
                    "--a: 255 0",
                    "rgb(var(--a) 0 0)",
                    ":root{--a:255 0}.p{color:rgb(var(--a) 0 0);width:1px}",
                    ["invalid number of arguments in rgb()"],
                ],
                [
                    "--a: 0 0 0",
                    "rgba(var(--a), .5)",
                    ":root{--a:0 0 0}.p{color:rgba(var(--a),.5);width:1px}",
                    ["invalid number of arguments in rgba()"],
                ],
                [
                    "--a: 0, 0, 0",
                    "rgb(var(--a) / .5)",
                    ":root{--a:0,0,0}.p{color:rgb(var(--a)/.5);width:1px}",
                    ["comma separated arguments are not allowed in rgb() written with space separated arguments"],
                ],
                // the value of a custom property is any value: the invalid color is not converted
                [
                    "--a: 0, 0, 0; --b: rgba(var(--a) .03)",
                    "var(--b)",
                    ":root{--b:rgba(0,0,0 .03)}.p{color:var(--b);width:1px}",
                    ["invalid color"],
                ],
            ]) {
                const result = await transform(`:root{${root}}.p{color:${color};width:1px}`, { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES });

                expect(result.code, color).equals(expected);
                expect(
                    result.errors.map((error) => error.message),
                    color,
                ).deep.equals(errors);
                // the declaration is not dropped
                expect(
                    result.errors.every((error) => error.action === "ignore"),
                    color,
                ).equals(true);
            }
        });

        it("a variable whose substitution fails is replaced in the other declarations #4", async function () {
            const result = await transform(
                `:root{--a: 0, 0, 0}.p{color:rgb(var(--a) / .5);border-color:rgb(var(--a))}.q{background-color:rgba(var(--a), 1)}`,
                { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES },
            );

            expect(result.code).equals(
                `:root{--a:0,0,0}.p{color:rgb(var(--a)/.5);border-color:#000}.q{background-color:#000}`,
            );
        });
    });
}
