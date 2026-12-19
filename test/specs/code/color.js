import { isOkLabClose, okLabDistance } from "../../../dist/syntax/color/utils/distance.js";
import { parseString } from "../../../dist/parser/parse.js";
import { AstArena } from "../../../dist/ast/arena.js";
import { convertColor } from "../../../dist/syntax/color/color.js";
import { EnumAstNodeStatus, Features } from "../../../dist/ast/types.js";
import { isColor, isValidColor } from "../../../dist/syntax/syntax.js";

// arena used by the color distance tests
const arena = new AstArena();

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
    describe("Parse color", function () {
        it("hsl #1", function () {
            return parse(`.hsl { color: hsl(195, 100%, 50%); }`).then((result) =>
                expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.hsl {
 color: #00bfff
}`),
            );
        });

        it("hsl #2", function () {
            return parse(`.hsl { color: hsla(195, 100%, 50%, 50%);
             background-color: color(xyz-d50 0.3 80 0.3);}`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`.hsl {
 color: #00bfff80;
 background-color: lime
}`),
            );
        });
        it("hwb #3", function () {
            // comma separated arguments are only allowed in rgb() and hsl(): the declaration is invalid. it is dropped
            // when lenient is false
            return parse(`.hwb { color: hwb(195, 0%, 0%); 
            background-color: color-mix(in xyz-d50, #FF7F50 50%, #00FFFF 50%) ;
            }`, { lenient: false }).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`.hwb {
 background-color: #bcccc2
}`),
            );
        });

        it("hwb #4", function () {
            // comma separated arguments are only allowed in rgb() and hsl(): the declaration is invalid. it is dropped
            // when lenient is false
            return parse(`.hwb { color: hwb(195, 0%, 0%, 50%); }`, { lenient: false }).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`.hwb {
}`),
            );
        });

        it("hsl #5", function () {
            return parse(`a {
color: hsl(300deg 100% 50% / 1);
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: #f0f
}`),
            );
        });

        it("device-cmyk #6", function () {
            return parse(`a {
color: device-cmyk(0 81% 81% 30%);
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: #b32222
}`),
            );
        });

        it("hwb #7", function () {
            return parse(`
a {
color: hwb(3.1416rad 0% 0% / 100%)
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: cyan
}`),
            );
        });

        it("rgb none #8", function () {
            return parse(`
a {
color: rgb(255 255 0 / none);
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: #ff00
}`),
            );
        });

        it("rgb none #9", function () {
            return parse(`
a {
color: rgb(255 255 none / none);
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: #ff00
}`),
            );
        });

        it("hsl none #10", function () {
            return parse(`
a {
color: hsl(300deg 100% 50% / none);
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: #f0f0
}`),
            );
        });

        it("hsl none #11", function () {
            return parse(`
a {
color: hsl(none 100% 50% / none);
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: #f000
}`),
            );
        });

        it("relative color hex -> rgb #12", function () {
            return parse(`
a {
color: rgb(from white r g 0 / none);
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: #ff00
}`),
            );
        });

        it("relative color rgb ->rgb #12", function () {
            return parse(`
a {
color: rgb(from rgb(255 255 none) r g 0 / none);
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: #ff00
}`),
            );
        });

        it("relative color hex -> rgb #13", function () {
            return parse(`
a {
color: rgb(from #ff0 r g r);
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: #fff
}`),
            );
        });

        it("relative color hex -> rgb #14", function () {
            return parse(`
a {
color: rgb(from #ff0 r b g);
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: #f0f
}`),
            );
        });

        it("relative color rgb -> hsl #15", function () {
            return parse(`
a {
color: hsl(from rgb(0 128 0) h s l) ; 
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: green
}`),
            );
        });

        it("relative color rgb -> hsl #16", function () {
            return parse(`
a {
color: hsl(from rgb(0 128 0 / 1) h s l) ; 
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: green
}`),
            );
        });

        it("relative color hsl -> hsl #17", function () {
            return parse(`
a {
color: hsl(from hsl(120deg 100% 25%) h s l) ; 
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: green
}`),
            );
        });

        it("relative color hsl ->rgb #19", function () {
            return parse(`
a {
color: rgb(from hsl(120, 100%, 25%) r g b) ; 
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: green
}`),
            );
        });

        it("relative color hwb ->rgb #20", function () {
            return parse(`
a {
color: rgb(from hwb(120 0% 50%) r g b) 
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: green
}`),
            );
        });

        it("relative color rgb ->hwb #21", function () {
            return parse(`
a {
color: hwb(from rgb(0 128 0) h w b) ;
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: green
}`),
            );
        });

        it("relative color hwb -> hsl #21", function () {
            return parse(`
a {
color: hwb(from hsl(120, 100%, 25%) h w b) 
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: green
}`),
            );
        });

        it("relative color hsl -> hwb #22", function () {
            return parse(`
a {
color: hsl(from hwb(120 0% 50%) h s l) 
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: green
}`),
            );
        });

        it("relative color hwb -> hwb #22", function () {
            return parse(`
a {
color: hwb(from hwb(120 0% 50%) h w b) 
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: green
}`),
            );
        });

        it("relative color calc() #23", function () {
            return parse(`
a {
color: hsl(from green calc(h * 2) s l)
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: navy
}`),
            );
        });

        it("relative color calc() #24", function () {
            return parse(`
a {
color: hsl(from green calc(h * 2) s l / calc(alpha / 2))
`).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: #00008080
}`),
            );
        });

        it("the channel keywords are numbers: math functions that mix them with other types are invalid colors", function () {
            for (const [css, name] of [
                [".a{color:lch(from red l c min(h,10deg))}", "lch"],
                [".a{color:lch(from red l c calc(h + 10deg))}", "lch"],
                [".a{color:lch(from red calc(l + 10%) c h)}", "lch"],
                [".a{color:rgb(from red calc(r + 10%) g b)}", "rgb"],
                [".a{color:hsl(from red h s l/max(alpha,50%))}", "hsl"],
                [".a{color:hsl(from red min(h,10deg) s l)}", "hsl"],
                [".a{color:hsl(from red h calc(s + 10%) l)}", "hsl"],
                [".a{color:hwb(from red calc(h + 1turn) w b)}", "hwb"],
                [".a{color:hwb(from red h max(w,10%) b)}", "hwb"],
                [".a{color:lab(from red calc(l + 10%) a b)}", "lab"],
                [".a{color:oklab(from red l clamp(0%,a,1) b)}", "oklab"],
                [".a{color:oklch(from red l c max(h,90deg))}", "oklch"],
                [".a{color:color(from red srgb calc(r + 10%) g b)}", "color"],
                [".a{color:color(from red display-p3 r min(g,50%) b)}", "color"],
                [".a{color:color(from red xyz calc(x + 10%) y z)}", "color"],
                [".a{color:color(from red xyz-d50 x y max(z,1deg))}", "color"],
            ]) {
                const result = transformSync(css);

                expect(result.code, css).equals(css);
                expect(
                    result.errors.map((error) => error.message),
                    css,
                ).deep.equals([`incompatible types in math function in ${name}()`]);
            }

            for (const css of [
                ".a{color:lch(from red l c min(h,10))}",
                ".a{color:lch(from red l c calc(h * 1deg))}",
                ".a{color:lch(from red l c min(10deg,20deg))}",
                ".a{color:rgb(from red calc(r / 2) g b)}",
                ".a{color:hsl(from red calc(h + 10) s l)}",
                ".a{color:color(from red xyz calc(x + .1) y z)}",
                ".a{color:oklab(from red l calc(a * 2) b)}",
            ]) {
                expect(transformSync(css).errors, css).deep.equals([]);
            }
        });

        it("the colors contained in an invalid color are not converted", function () {
            expect(
                transformSync(
                    ".a{color:red}.b{color:lch(from red l c min(h, 10deg))}.c{background:color-mix(in srgb, red, 10px)}",
                    { convertColor: ColorType.LCH },
                ).code,
            ).equals(
                ".a{color:lch(54.290541 106.837182 40.857657)}.b{color:lch(from red l c min(h,10deg))}.c{background:color-mix(in srgb,red,10px)}",
            );
        });

        it("the channel keyword h is the hue of the origin in degrees, without its unit", function () {
            for (const [css, expected] of [
                [".a{color:oklch(from oklch(52.6% .115 44.6deg) l c calc(h + 90))}", ".a{color:oklch(.526 .115 134.6)}"],
                [".a{color:oklch(from oklch(52.6% .115 44.6deg) l c h)}", ".a{color:oklch(.526 .115 44.6)}"],
                [".a{color:oklch(from oklch(52.6% .115 .5turn) l c h)}", ".a{color:oklch(.526 .115 180)}"],
                [".a{color:oklch(from oklch(52.6% .115 200grad) l c calc(h / 2))}", ".a{color:oklch(.526 .115 90)}"],
            ]) {
                const result = transformSync(css, { convertColor: ColorType.OKLCH });

                expect(result.code, css).equals(expected);
                expect(result.errors, css).deep.equals([]);
            }

            // the hue is a number: an angle is not added to it
            expect(
                transformSync(".a{color:oklch(from oklch(52.6% .115 44.6deg) l c calc(h + 90deg))}").errors.map(
                    (error) => error.message,
                ),
            ).deep.equals(["incompatible types in math function in oklch()"]);
        });

        it("relative color hue math with nested functions", function () {
            expect(transformSync(".a{color:lch(from red l c min(h,10))}").code).equals(".a{color:#ff006a}");
            expect(transformSync(".a{color:lch(from red l c min(h,10deg))}").code).equals(".a{color:lch(from red l c min(h,10deg))}");
            expect(transformSync(".b{color:lch(from red l c calc(min(h,max(10deg,.1turn))))}").code).equals(".b{color:lch(from red l c min(h,max(10deg,36deg)))}");
            expect(transformSync(".c{color:lch(from red l c min(h,.1rad))}").code).equals(".c{color:lch(from red l c min(h,.1rad))}");
            expect(transformSync(".d{color:lch(from red l c min(h,10grad))}").code).equals(".d{color:lch(from red l c min(h,9deg))}");
            expect(
                transformSync(".e{color:lch(from red l c min(h / 6, 10deg))}", { convertColor: ColorType.LCH }).code,
            ).equals(".e{color:lch(from red l c min(h/6,10deg))}");
        });

        it("relative color calc() and var() #25", function () {
            return parse(
                `
:root {
--color: green;
}
._19_u :focus {
    color:  hsl(from var(--color) calc(h * 2) s l);

}

`,
                {
features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`:root {
 /* --color: green */
}
._19_u :focus {
 color: navy
}`),
            );
        });

        it("relative color calc() and var() #26", function () {
            return parse(
                `
:root {
  --color: 255 0 0;
}

.selector {
  background-color: rgb(var(--color) / 0.5);
}

`,
                {
features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                },
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`:root {
 /* --color: 255 0 0 */
}
.selector {
 background-color: #ff000080
}`),
            );
        });
    });
    //

    it("relative color hex -> rgb #27", function () {
        return parse(`
a {
color: rgb(from rebeccapurple r calc(g * 2) b);
`).then((result) =>
            expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: #669
}`),
        );
    });
    //

    it("color(srgb 0.41587 0.503670 0.36664 / .5) #28", function () {
        return parse(`
.selector {
color: color(sRGB 0.41587 0.503670 0.36664 / calc(1 - 1/2));
`).then((result) =>
            expect(render(result.arena, result.ast, { minify: false }).code).equals(`.selector {
 color: #6a805d80
}`),
        );
    });

    it("color(srgb .5 .5 .5) #29", function () {
        return parse(`
.selector {
color: color(srgb .5 .5 .5);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: grey
}`),
        );
    });

    it("color-mix(in srgb , white , black ) #30", function () {
        return parse(`
.selector {
color: color-mix(in srgb , white , black );
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: grey
}`),
        );
    });

    it("color( srgb-linear  0.21404 0.21404 0.21404 ) #31", function () {
        return parse(`
.selector {
color: color( srgb-linear  0.21404 0.21404 0.21404 )
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #7f7f7f
}`),
        );
    });

    it("color(display-p3 0.5 .5 .5) #32", function () {
        return parse(`
.selector {
color: color(display-p3 0.5 .5 .5);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: grey
}`),
        );
    });

    it("color(prophoto-rgb 0.42467 0.42467 0.42467) #33", function () {
        return parse(`
.selector {
color: color(prophoto-rgb 0.42467 0.42467 0.42467);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #7f7f7f
}`),
        );
    });

    it("color(a98-rgb 0.4961 0.4961 0.4961) #34", function () {
        return parse(`
.selector {
color: color(a98-rgb 0.4961 0.4961 0.4961);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #7f7f7f
}`),
        );
    });

    it("color(rec2020 0.45004 0.45004 0.45004) #35", function () {
        return parse(`
.selector {
color: color(rec2020 0.45004 0.45004 0.45004);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #7f7f7f
}`),
        );
    });

    it("color(xyz-d50 0.43607, 0.22249, 0.01392) #36", function () {
        return parse(`
.selector {
color: color(xyz-d50 0.43607 0.22249 0.01392);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: red
}`),
        );
    });

    it("color(xyz-d50 0.58098 0.49223 0.05045) #37", function () {
        return parse(`
.selector {
color: color(xyz-d50 0.58098 0.49223 0.05045);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: orange
}`),
        );
    });

    it("color(xyz 0.20344 0.21404 0.2331) #38", function () {
        return parse(`
.selector {
color: color(xyz 0.20344 0.21404 0.2331);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #807f7f
}`),
        );
    });

    it("color(xyz 0.41239 0.21264 0.01933) #39", function () {
        return parse(`
.selector {
color: color(xyz 0.41239 0.21264 0.01933);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: red
}`),
        );
    });

    it("color(xyz 0.54694 0.48173 0.06418) #40", function () {
        return parse(`
.selector {
color: color(xyz 0.54694 0.48173 0.06418);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: orange
}`),
        );
    });

    it("oklab(0.59988 -0 0) #41", function () {
        return parse(`
.selector {
color: oklab(0.59988 -0 0);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: grey
}`),
        );
    });

    it("oklab(0.59988 -0 0) #42", function () {
        return parse(`
.selector {
color: oklab(0.9960 -0.0057 0.0188);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: ivory
}`),
        );
    });

    it("oklch(0.59988 0.00001 145.16718) #43", function () {
        return parse(`
.selector {
color: oklch(0.59988 0.00001 145.16718);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: grey
}`),
        );
    });

    it("oklch(0.62796 0.25768 29.234) #44", function () {
        return parse(`
.selector {
color: oklch(0.62796 0.25768 29.234);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: red
}`),
        );
    });

    it("oklch(0.79269 0.17103 70.67) #45", function () {
        return parse(`
.selector {
color: oklch(0.79269 0.17103 70.67);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: orange
}`),
        );
    });

    it("oklch(0.51975 0.17686 142.5) #46", function () {
        return parse(`
.selector {
color: oklch(0.51975 0.17686 142.5);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: green
}`),
        );
    });

    it("lab(54.291, 80.805, 69.891) #47", function () {
        // comma separated arguments are only allowed in rgb() and hsl(): the declaration is invalid. it is preserved
        // in lenient mode (the default), dropped otherwise
        return parse(`
.selector {
color: lab(54.291, 80.805, 69.891);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: lab(54.291,80.805,69.891)
}`),
        ).then(() => parse(`
.selector {
color: lab(54.291, 80.805, 69.891);
`, { lenient: false }).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(``),
        ));
    });

    it("lab(97.83 -12.04 62.08) #48", function () {
        return parse(`
.selector {
color: lab(97.83 -12.04 62.08);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #fffe7a
}`),
        ); // should be #fffe7a
    });

    it("rgb(from oklch(100% 0.4 30) r g b) #49", function () {
        return parse(`
.selector {
color: rgb(from oklch(100% 0.4 30) r g b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff3306
}`),
        ); // should be #fffe7a
    });

    it("rgb(from oklab(100% 0.4 0.4) r g b) #50", function () {
        return parse(`
.selector {
color: rgb(from oklab(100% 0.4 0.4) r g b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: red
}`),
        ); // should be #fffe7a
    });

    it("rgb(from lab(100 125 125) r g b) #51", function () {
        return parse(`
.selector {
color: rgb(from lab(100 125 125) r g b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff4d00
}`),
        ); // should be #fffe7a
    });

    it("rgb(from lch(50% 130 20) r g b) #52", function () {
        return parse(`
.selector {
color: rgb(from lch(50% 130 20) r g b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003b
}`),
        ); // should be #fffe7a
    });

    it("hsl(from oklch(100% 0.4 30) h s l) #53", function () {
        return parse(`
.selector {
color: hsl(from oklch(100% 0.4 30) h s l)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff3306
}`),
        ); // should be #fffe7a
    });

    it("hsl(from oklab(100% 0.4 0.4) h s l) #54", function () {
        return parse(`
.selector {
color: hsl(from oklab(100% 0.4 0.4) h s l)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: red
}`),
        ); // should be #fffe7a
    });

    it("hsl(from lab(100 125 125) h s l) #55", function () {
        return parse(`
.selector {
color: hsl(from lab(100 125 125) h s l)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff4d00
}`),
        );
    });

    it("hsl(from lch(50% 130 20) h s l) #56", function () {
        return parse(`
.selector {
color: hsl(from lch(50% 130 20) h s l)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003b
}`),
        );
    });

    it("hwb(from oklch(100% 0.4 30) h w b) #57", function () {
        return parse(`
.selector {
color: hwb(from oklch(100% 0.4 30) h w b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff3306
}`),
        ); // should be #fffe7a
    });

    it("hwb(from oklab(100% 0.4 0.4) h w b) #58", function () {
        return parse(`
.selector {
color: hwb(from oklab(100% 0.4 0.4) h w b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: red
}`),
        ); // should be #fffe7a
    });

    it("hwb(from lab(100 125 125) h w b) #59", function () {
        return parse(`
.selector {
color: hwb(from lab(100 125 125) h w b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff4d00
}`),
        );
    });

    it("hwb(from lch(50% 130 20) h w b) #60", function () {
        return parse(`
.selector {
color: hwb(from lch(50% 130 20) h w b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003b
}`),
        );
    });

    it("lab(from #ff003b l a b) #61", function () {
        return parse(`
.selector {
color: lab(from #ff003b l a b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003b
}`),
        );
    });

    it("lab(from rgb(255 0 59) l a b) #62", function () {
        return parse(`
.selector {
color: lab(from rgb(255 0 59) l a b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003b
}`),
        );
    });

    it("lab(from hsl(346.1 100% 50%) l a b) #63", function () {
        return parse(`
.selector {
color: lab(from hsl(346.1 100% 50%) l a b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003b
}`),
        );
    });

    it("lab(from lch(50% 130 20) l a b) #64", function () {
        return parse(`
.selector {
color: lab(from lch(50% 130 20) l a b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003b
}`),
        );
    });

    it("lab(from hwb(346 0 0) l a b) #65", function () {
        return parse(`
.selector {
color: lab(from hwb(346 0 0) l a b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003c
}`),
        );
    });

    it("lab(from oklab(100% 0.4 0.4) l a b) #66", function () {
        return parse(`
.selector {
color: lab(from oklab(100% 0.4 0.4)   l a b);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: red
}`),
        );
    });

    it("lab(from hwb(346 0 0) l a b) #67", function () {
        return parse(`
.selector {
color: lab(from hwb(346 0 0) l a b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003c
}`),
        );
    });

    it("lab(from oklch(100% 0.4 30) l a b) #68", function () {
        return parse(`
.selector {
color: lab(from oklch(100% 0.4 30) l a b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff3306
}`),
        );
    });

    it("lch(from #ff3306 l c h) #69", function () {
        return parse(`
.selector {
color: lch(from #ff3306 l c h)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff3306
}`),
        );
    });

    it("lch(from rgb(255 0 59) l c h) #70", function () {
        return parse(`
.selector {
color: lch(from rgb(255 0 59) l c h)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003b
}`),
        );
    });

    it("lch(from hsl(346.1 100% 50%) l c h) #71", function () {
        return parse(`
.selector {
color: lch(from hsl(346.1 100% 50%) l c h)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003b
}`),
        );
    });

    it("lch(from hwb(346 0 0) l c h) #72", function () {
        return parse(`
.selector {
color: lch(from hwb(346 0 0) l c h)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003c
}`),
        );
    });

    it("lch(from lab(100 125 125) l c h) #72", function () {
        return parse(`
.selector {
color: lch(from lab(100 125 125) l c h)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff4d00
}`),
        );
    });

    it("lch(from oklab(100% 0.4 0.4) l c h) #73", function () {
        return parse(`
.selector {
color: lch(from oklab(100% 0.4 0.4) l c h)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: red
}`),
        );
    });

    it("lch(from oklch(100% 0.4 30) l c h) #74", function () {
        return parse(`
.selector {
color: lch(from oklch(100% 0.4 30) l c h)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff3306
}`),
        );
    });

    it("oklab(from #ff3306 l a b) #75", function () {
        return parse(`
.selector {
color: oklab(from #ff3306 l a b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff3306
}`),
        );
    });

    it("oklab(from rgb(255 0 59) l a b) #76", function () {
        return parse(`
.selector {
color: oklab(from rgb(255 0 59) l a b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003b
}`),
        );
    });

    it("oklab(from hsl(346.1 100% 50%) l a b) #77", function () {
        return parse(`
.selector {
color: oklab(from hsl(346.1 100% 50%) l a b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003b
}`),
        );
    });

    it("oklab(from hwb(346 0 0) l a b) #78", function () {
        return parse(`
.selector {
color: oklab(from hwb(346 0 0) l a b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003c
}`),
        );
    });

    it("oklab(from lab(100 125 125) l a b) #79", function () {
        return parse(`
.selector {
color: oklab(from lab(100 125 125) l a b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff4d00
}`),
        );
    });

    it("oklab(from lch(50% 130 20) l a b) #80", function () {
        return parse(`
.selector {
color: oklab(from lch(50% 130 20) l a b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003b
}`),
        );
    });

    it("oklab(from oklch(100% 0.4 30) l a b) #81", function () {
        return parse(`
.selector {
color: oklab(from oklch(100% 0.4 30) l a b)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff3306
}`),
        );
    });

    it("oklch(from #ff3306 l c h) #82", function () {
        return parse(`
.selector {
color: oklch(from #ff3306 l c h)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff3306
}`),
        );
    });

    it("oklch(from rgb(255 0 59) l c h) #83", function () {
        return parse(`
.selector {
color: oklch(from rgb(255 0 59) l c h)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003b
}`),
        );
    });

    it("oklch(from hsl(346.1 100% 50%) l c h) #84", function () {
        return parse(`
.selector {
color: oklch(from hsl(346.1 100% 50%) l c h)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003b
}`),
        );
    });

    it("oklch(from hwb(346 0 0) l c h) #85", function () {
        return parse(`
.selector {
color: oklch(from hwb(346 0 0) l c h)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003c
}`),
        );
    });

    it("oklch(from lab(100 125 125) l c h) #79", function () {
        return parse(`
.selector {
color: oklch(from lab(100 125 125) l c h)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff4d00
}`),
        );
    });

    it("oklch(from lch(50% 130 20) l c h) #80", function () {
        return parse(`
.selector {
color: oklch(from lch(50% 130 20) l c h)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #ff003b
}`),
        );
    });

    it("oklch(from oklab(100% 0.4 0.4) l c h) #81", function () {
        return parse(`
.selector {
color: oklch(from oklab(100% 0.4 0.4) l c h)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: red
}`),
        );
    });

    it("color-mix(in srgb, rgb(100% 0% 0% / 0.7) 25%, rgb(0% 100% 0% / 0.2)) #82", function () {
        return parse(`
.selector {
color: color-mix(in srgb, rgb(100% 0% 0% / 0.7) 25%, rgb(0% 100% 0% / 0.2))  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #89760053
}`),
        );
    });

    it("color-mix(in srgb, white, blue) #83", function () {
        return parse(`
.selector {
color: color-mix(in srgb, white, blue)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #8080ff
}`),
        );
    });

    it("color-mix(in srgb, rgb(100% 0% 0% / 0.7) 20%, rgb(0% 100% 0% / 0.2) 60%) #84", function () {
        return parse(`
.selector {
color: color-mix(in srgb, rgb(100% 0% 0% / 0.7) 20%, rgb(0% 100% 0% / 0.2) 60%)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #89760042
}`),
        );
    });

    it("color-mix(in lch, purple 50%, plum 50%) #85", function () {
        return parse(`
.selector {
color: color-mix(in lch, purple 50%, plum 50%)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #af5cae
}`),
        );
    });

    it("color-mix(in lch, peru 40%, palegoldenrod) #86", function () {
        return parse(`
.selector {
color: color-mix(in lch, peru 40%, palegoldenrod) ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #dfc279
}`),
        );
    });

    it("color-mix(in lch, purple 30%, plum 30%) #86", function () {
        return parse(`
.selector {
color: color-mix(in lch, purple 30%, plum 30%)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #af5cae99
}`),
        );
    });

    it("color-mix(in hsl, color(display-p3 0 1 0) 80%, yellow) #87", function () {
        return parse(`
.selector {
color: color-mix(in hsl, color(display-p3 0 1 0) 80%, yellow)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: lime
}`),
        );
    });

    it("color-mix(in lch, teal 65%, olive) #88", function () {
        return parse(`
.selector {
color: color-mix(in lch, teal 65%, olive)  ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #14865f
}`),
        );
    });

    it("lch(from peru calc(l * 0.8) calc(c * 0.7) calc(h + 180)) #89", function () {
        return parse(`
.selector {
color: lch(from peru calc(l * 0.8) calc(c * 0.7) calc(h + 180))   ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #0880b0
}`),
        );
    });

    it("color-mix(in lch, white, blue) #90", function () {
        return parse(`
.selector {
color: color-mix(in lch, white, blue)   ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #af89ff
}`),
        );
    });

    it("color-mix(in oklch, white, blue) #91", function () {
        return parse(`
.selector {
color: color-mix(in oklch, white, blue)   ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #74a3ff
}`),
        );
    });

    it("color-mix(in oklch, oklch(78.3% 0.108 326.5), oklch(39.2% 0.4 none)) #92", function () {
        return parse(`
.selector {
color: color-mix(in oklch, oklch(78.3% 0.108 326.5), oklch(39.2% 0.4 none))   ;
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #c322c9
}`),
        );
    });

    it("color-mix(in oklch, oklch(0.783 0.108 326.5 / 0.5), oklch(0.392 0.4 0 / none)) #93", function () {
        return parse(`
.selector {
color: color-mix(in oklch, oklch(0.783 0.108 326.5 / 0.5), oklch(0.392 0.4 0 / none));
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #d700a280
}`),
        );
    });

    it("color-mix hue interpolation shorter #94", function () {
        return parse(`
.selector {
color: color-mix(in oklch , oklch(0.6 0.24 30) , oklch(0.8 0.15 90) );
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #f27900
}`),
        );
    });

    it("color-mix hue interpolation shorter #95", function () {
        return parse(`
.selector {
color: color-mix(in oklch shorter hue, oklch(0.6 0.24 30) , oklch(0.8 0.15 90) );
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #f27900
}`),
        );
    });

    it("color-mix hue interpolation longer #96", function () {
        return parse(`
.selector {
color: color-mix(in oklch longer hue, oklch(0.6 0.24 30) , oklch(0.8 0.15 90) );
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #00a9ff
}`),
        );
    });

    it("color-mix hue interpolation increasing #97", function () {
        return parse(`
.selector {
color: color-mix(in oklch increasing hue, oklch(0.5 0.1 30) , oklch(0.7 0.1 190) );
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #848538
}`),
        );
    });

    it("color-mix hue interpolation decreasing #98", function () {
        return parse(`
.selector {
color: color-mix(in oklch decreasing hue, oklch(0.5 0.1 30) , oklch(0.7 0.1 190) );
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #7f75b8
}`),
        );
    });

    it("color(sRGB 0.41587 0.503670 0.36664) #99", function () {
        return parse(`
.selector {
color: color(sRGB 0.41587 0.503670 0.36664);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #6a805d
}`),
        );
    });

    it("color(display-p3 0.43313 0.50108 0.37950) #100", function () {
        return parse(`
.selector {
color: color(display-p3 0.43313 0.50108 0.37950)
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #6a805d
}`),
        );
    });

    it("color-mix hue interpolation decreasing #101", function () {
        return parse(`
.selector {
color: color(a98-rgb 0.44091 0.49971 0.37408);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #6a805d
}`),
        );
    });

    it("color(prophoto-rgb 0.36589 0.41717 0.31333) #102", function () {
        return parse(`
.selector {
color: color(prophoto-rgb 0.36589 0.41717 0.31333);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #6a805d
}`),
        );
    });

    it("color(rec2020 0.42210 0.47580 0.35605) #103", function () {
        return parse(`
.selector {
color: color(rec2020 0.42210 0.47580 0.35605);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #728765
}`),
        );
    });

    it("color-mix(in rec2020, white, black) #104", function () {
        return parse(`
.selector {
color: color-mix(in rec2020, white, black);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #8b8b8b
}`),
        );
    });

    it("color-mix(in xyz, white, black) #105", function () {
        return parse(`
.selector {
color: color-mix(in xyz, white, black);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #bcbcbc
}`),
        );
    });

    it("color-mix(in lch, white, black) #106", function () {
        return parse(`
.selector {
color: color-mix(in lch, white, black);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #777
}`),
        );
    });

    it("color-mix(in srgb, white, black) #107", function () {
        return parse(`
.selector {
color: color-mix(in srgb, white, black);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: grey
}`),
        );
    });

    it("color-mix(in srgb-linear, white, black) #107", function () {
        return parse(`
.selector {
color: color-mix(in srgb-linear, white, black);
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #bcbcbc
}`),
        );
    });

    it("color-mix(in xyz, rgb(82.02% 30.21% 35.02%) 75.23%, rgb(5.64% 55.94% 85.31%)) #108", function () {
        return parse(`
.selector {
color: color-mix(in xyz, rgb(82.02% 30.21% 35.02%) 75.23%, rgb(5.64% 55.94% 85.31%));
`).then((result) =>
            expect(render(result.arena, result.ast, { beautify: true }).code).equals(`.selector {
 color: #b86389
}`),
        );
    });

    it("color-mix(in xyz, rgb(82.02% 30.21% 35.02%) 75.23%, rgb(5.64% 55.94% 85.31%)) #109", function () {
        return parse(
            `
html { --color: green; }
.foo {
  --darker-accent: lch(from var(--color) calc(l / 2) c h);
}
`,
            { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES },
        ).then((result) =>
            expect(
                render(result.arena, result.ast, {
                    beautify: true,
                    features: Features.DEFAULT & ~Features.REMOVE_EMPTY_RULES,
                    removeComments: false,
                }).code,
            ).equals(`html {
 /* --color: green */
}
.foo {
 --darker-accent: #004500
}`),
        );
    });

    it("oklch(from var(--base) l c  calc(h + 90)) #110", function () {
        return parse(
            `
html { --base:  oklch(52.6% 0.115 44.6deg) }
.summary {
  background:  oklch(from var(--base) l c  calc(h + 90));
}
`,
            { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES },
        ).then((result) =>
            expect(render(result.arena, result.ast, { minify: false }).code).equals(`html {
 /* --base: oklch(52.6% .115 44.6deg) */
}
.summary {
 background: #4d792f
}`),
        );
    });

    it("lch(from var(--color) calc(l / 2) c h) #111", function () {
        return transform(
            `
html { 
--color: green;
  --darker-accent: lch(from var(--color) calc(l / 2) c h); 
  }
.foo {
background: var(--darker-accent);
}
`,
            { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES, removeComments: false, beautify: true },
        ).then((result) =>
            expect(result.code).equals(`html {
 /* --color: green */
 /* --darker-accent: lch(from var(--color) calc(l/2) c h) */
}
.foo {
 background: #004500
}`),
        );
    });

    it("color(from color(srgb 0 0 0 / 60%) srgb alpha 0.6 0.6 / 0.9) #112", function () {
        return parse(
            `
.foo {
background: color(from color(srgb 0 0 0 / 60%) srgb alpha 0.6 0.6 / 0.9);
}
`,
            { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES },
        ).then((result) =>
            expect(render(result.arena, result.ast, { minify: false }).code).equals(`.foo {
 background: #999999e6
}`),
        );
    });

    it("rgb(from rgb(0 0 0 / 60%) alpha 153 153 / 0.9) #123", function () {
        return parse(
            `
.foo {
background: rgb(from rgb(0 0 0 / 60%) alpha 153 153 / 0.9);
}
`,
            { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES },
        ).then((result) =>
            expect(render(result.arena, result.ast, { minify: false }).code).equals(`.foo {
 background: #019999e6
}`),
        );
    });

    it("rgb(from rgb(0 0 0 / 60%) alpha 153 153 / 0.9) #123", function () {
        return parse(
            `
html { --bluegreen:  oklab(54.3% -22.5% -5%); }
.overlay {
  background:  oklab(from var(--bluegreen) calc(1.0 - l) calc(a * 0.8) b);
}
`,
            { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES },
        ).then((result) =>
            expect(render(result.arena, result.ast, { minify: false }).code).equals(`html {
 /* --bluegreen: oklab(54.3% -22.5% -5%) */
}
.overlay {
 background: #0c6464
}`),
        );
    });

    it("color(from color(xyz-d50 0.9642 1.0000 0.8249) srgb r 0 b) #124", function () {
        return parse(
            `
.overlay {
  background: color(from color(xyz-d50 0.9642 1.0000 0.8249) srgb r 0 b)
}
`,
            { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES },
        ).then((result) =>
            expect(render(result.arena, result.ast, { minify: false }).code).equals(`.overlay {
 background: #f0f
}`),
        );
    });

    it("color(from color(xyz-d50 0.9642 1.0000 0.8249) xyz-d65 x 0 z) #125", function () {
        return parse(
            `
.overlay {
  background: color(from color(xyz-d50 0.9642 1.0000 0.8249) xyz-d65 x 0 z)
}
`,
            { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES },
        ).then((result) =>
            expect(render(result.arena, result.ast, { minify: false }).code).equals(`.overlay {
 background: #f0f
}`),
        );
    });

    it("light-dark() #126", function () {
        return transform(
            `
:root {
--light: #fff;
--dark: #000;
}
/* Named color values */
.a {
color: light-dark(black, white);
}

/* RGB color values */
.b {
color: light-dark(rgb(0 0 0), rgb(255 255 255));
}

/* Custom properties */
.c {
    color: light-dark(var(--dark), var(--light));
    
    .dq {
        color: light-dark(var(--dark), var(--light));
    }
    
    /* line height */
    line-height:1
    }
`,
            { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES, beautify: true, removeComments: false },
        ).then((result) =>
            expect(result.code).equals(`:root {
 /* --light: #fff */
 /* --dark: #000 */
}
/* Named color values */
.a {
 color: light-dark(#000,#fff)
}
/* RGB color values */
.b {
 color: light-dark(#000,#fff)
}
/* Custom properties */
.c {
 color: light-dark(#000,#fff);
 /* line height */
 line-height: 1;
 .dq {
  color: light-dark(#000,#fff)
 }
}`),
        );
    });

    it("system color #127", function () {
        return parse(`
 .button {
    /* Use a border instead, since box-shadow
    is forced to 'none' in forced-colors mode */
    border: 2px ButtonBorder solid;
    border-color:  ButtonBorder ;
  }
`).then((result) =>
            expect(render(result.arena, result.ast, { minify: false }).code).equals(`.button {
 /* Use a border instead, since box-shadow
    is forced to 'none' in forced-colors mode */
 border: ButtonBorder solid 2px
}`),
        );
    });

    it("percentage in calc() #128", function () {
        return transform(
            `
 
a {color:lch(from slateblue calc(l + 10%) c h) ;
`,
            { minify: false, validation: true, lenient: false },
        ).then(async (result) => {
            // adding a percentage to a number is not valid: the declaration is dropped when the declarations are
            // validated and lenient is false, it is kept as it is written otherwise
            expect(result.code).equals(``);
            expect((await transform(`a {color:lch(from slateblue calc(l + 10%) c h)}`, { minify: false })).code).equals(`a {
 color: lch(from slateblue calc(l + 10%) c h)
}`);
        });
    });

    it("percentage in calc() #129", function () {
        return parse(`
 
a {
color: lch(from slateblue calc(l * sin(pi / 4)) c h);
;
`).then((result) =>
            expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 color: #453ba9
}`),
        );
    });

    it("current color #130", function () {
        return transform(
            `
 
  .now {
  color: color-mix(in oklch, currentcolor 35% , #0000 );
  background-color:  color-mix(
            in oklab,
            oklch(var(--btn-color, var(--b2)) / var(--tw-bg-opacity, 1)) 90%,
            black
          );
    transform: rotateY(180deg);
}
`,
            { beautify: true },
        ).then((result) =>
            expect(result.code).equals(`.now {
 color: color-mix(in oklch,currentcolor 35%,#0000);
 background-color: color-mix(in oklab,oklch(var(--btn-color,var(--b2))/var(--tw-bg-opacity,1)) 90%,#000);
 transform: rotateY(180deg)
}`),
        );
    });

    it("current color #131", function () {
        return transform(
            `
 
  .now {
  color: color(from green srgb r g calc((r + g + b)/4)  / 0.5);
}
`,
            { beautify: true },
        ).then((result) =>
            expect(result.code).equals(`.now {
 color: #00802080
}`),
        );
    });

    it("current color #132", function () {
        return transform(
            `
 
  .from {
    --top:  translate3d(0,0,0);
    transform: translate(0, 0);
    background-color:color(from green srgb r g calc((r + g + b)/4)  / 0.5); /* #7fb77f */
}
  .to {
    --top:   translate3d(0,0,0);
    transform: scaleX(.5)scaleY(1)scaleZ(1.7)rotate3d(1,1,1,67deg);
    color: color-mix(in lab, oklch(from currentColor l c calc(h/2) ) 80%, #f00 50%);
    border-color: color-mix(in lab, oklab(from currentColor l a calc(b/2) ) 80%, #f00 50%);
    background-color:color(from currentcolor srgb r calc((g + b)/2) b / 0.5);
    outline-color:color(from currentColor a98-rgb r calc((g + b)/2) b / 0.8);
    accent-color: color-mix(in lab, oklab(from currentColor l a calc(b/2) ) 80%, #f00 50%);
    accent-color: color-mix(in lab, lab(from currentColor l a calc(b/2) ) 80%, #f00 50%);
}
    
`,
            { beautify: true },
        ).then((result) =>
            expect(result.code).equals(`.from,.to {
 --top: translate3d(0,0,0)
}
.to {
 transform: scale3d(.5,1,1.7)rotate3d(1,1,1,67deg);
 color: color-mix(in lab,oklch(from currentcolor l c calc(h/2)) 80%,red 50%);
 border-color: color-mix(in lab,oklab(from currentcolor l a calc(b/2)) 80%,red 50%);
 background-color: color(from currentcolor srgb r calc((g + b)/2) b/.5);
 outline-color: color(from currentcolor a98-rgb r calc((g + b)/2) b/.8);
 accent-color: color-mix(in lab,lab(from currentcolor l a calc(b/2)) 80%,red 50%)
}
.from {
 transform: none;
 background-color: #00802080
}`),
        );
    });

    it("color mix #133", function () {
        return transform(
            `
 a {
 color: color-mix(in lch longer hue,#b3d5e6,coral)
}

`,
            { beautify: true },
        ).then((result) =>
            expect(result.code).equals(`a {
 color: #88ca87
}`),
        );
    });

    it("color mix #134", function () {
        return transform(
            `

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
            {
                features: Features.DEFAULT,
                beautify: true,
            },
        ).then((result) =>
            expect(result.code).equals(`:root {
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
}`),
        );
    });

    it("color mix #135", function () {
        return transform(
            `

  a {
    box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);


`,
            {
                beautify: true,
                validation: true,
            },
        ).then((result) =>
            expect(result.code).equals(`a {
 box-shadow: 0 20px 25px -5px #0000001a,0 10px 10px -5px #0000000a
}`),
        );
    });

    it("color OkLcH #136", function () {
        return transform(
            `

  a {
  color: OkLcH(from peru  l    c  h);


`,
            {
                beautify: true,
                validation: true,
            },
        ).then((result) =>
            expect(result.code).equals(`a {
 color: peru
}`),
        );
    });

    it("color hwb #137", function () {
        return transform(
            `
.foo {
    color: hwb(from peru  h   w  calc(l * 0.5));

}
`,
            {
                beautify: true,
                validation: true,
                lenient: false,
            },
        ).then(async (result) => {
            // `l` is not a channel of hwb(): the declaration is dropped when the declarations are validated and lenient
            // is false, it is kept as it is written otherwise
            expect(result.code).equals(``);
            expect((await transform(`.foo{color:hwb(from peru h w calc(l * 0.5))}`, { beautify: true })).code).equals(`.foo {
 color: hwb(from peru h w calc(l*.5))
}`);
        });
    });

    it("color hwb #138", function () {
        return transform(
            `
   .foo {
    color: rgba(255, 255, 255, 0.15);

}
`,
            {
                beautify: true,
                validation: true,
                convertColor: ColorType.RGB,
            },
        ).then((result) =>
            expect(result.code).equals(`.foo {
 color: rgb(255 255 255/.15)
}`),
        );
    });

    it("color distance #139", function () {
        return expect(
            okLabDistance(
                arena,
                parseString(arena, "color(srgb .651595 .412381 .000822)").tokens[0],
                parseString(arena, "color-mix(red, green)").tokens[0],
            ),
        ).equals(0);
    });

    it("isOkLabClose() compares the alpha: css color 4, the standardized oklab epsilon", function () {
        const [red, , opaque, , translucent, , close] = parseString(arena, "red #f00f #ff000080 rgb(255 0 0 / 0.501965)").tokens;

        // an omitted alpha is 1
        expect(isOkLabClose(arena, red, opaque)).equals(true);
        expect(isOkLabClose(arena, red, translucent)).equals(false);
        expect(isOkLabClose(arena, red, translucent, 0.5)).equals(true);
        // the alphas differ by less than 1e-5
        expect(isOkLabClose(arena, parseString(arena, "rgb(255 0 0 / 0.501960784314)").tokens[0], close)).equals(true);
        expect(isOkLabClose(arena, parseString(arena, "rgb(255 0 0 / 0.5)").tokens[0], close)).equals(false);
    });

    it("color distance #140", function () {
        return expect(okLabDistance(arena, parseString(arena, "currentColor").tokens[0], parseString(arena, "color-mix(red, green)").tokens[0])).equals(
            null,
        );
    });

    it("color distance #141", function () {
        return expect(
            okLabDistance(arena, parseString(arena, "color(srgb .651595 .412381 .000822)").tokens[0], parseString(arena, "currentcolor").tokens[0]),
        ).equals(null);
    });

    it("color distance #142", function () {
        return expect(
            okLabDistance(
                arena,
                parseString(arena, "color(srgb .651595 .412381 .000822)").tokens[0],
                parseString(arena, "color-mix(red, var(--color))").tokens[0],
            ),
        ).equals(null);
    });

    it("color distance #143", function () {
        return expect(
            transformSync(
                `
      
 .c {
color: rgb(from rgb(20% 40%  60% / 80%) r g b / calc(alpha / 2));
`,
                {
                    beautify: true,
                },
            ).code,
        ).equals(`.c {
 color: #3696
}`);
    });

    it("color p3 #144", function () {
        return expect(
            transformSync(
                `
      
:root {
--mycolor:  color(display-p3 1 0.5 calc(.5 * .87));;
}
    .s {
    
    color:
 alpha(from var(--mycolor)  / calc(alpha * 0.5));

`,
                {
                    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                    beautify: true,
                },
            ).code,
        ).equals(`.s {
 color: #ff7612
}`);
    });

    // the arguments of light-dark() resolve to the same value: light-dark() is the first argument when it is a color,
    // an image or a generic value (var(), env(), if())
    it("light-dark() with the same arguments #127", function () {
        const cases = [
            ["color:light-dark(red, #f00)", "color:red"],
            ["color:light-dark(rgb(255 0 0), hsl(0 100% 50%))", "color:red"],
            ["border:1px solid light-dark(#000, black)", "border:1px solid #000"],
            ["color:light-dark(light-dark(red, red), red)", "color:red"],
            ["color:light-dark(red, blue)", "color:light-dark(red,blue)"],
            ["color:light-dark(red, #ff0001)", "color:light-dark(red,#ff0001)"],
        ];

        for (const [input, output] of cases) {
            expect(transformSync(`.a{${input}}`).code, input).equals(`.a{${output}}`);
        }

        // the colors are kept as they are written
        expect(transformSync(".a{color:light-dark(red, red)}", { convertColor: false }).code).equals(
            ".a{color:light-dark(red,red)}",
        );
    });

    it("light-dark() with the same generic arguments #145", function () {
        const cases = [
            ["color:light-dark(var(--a), var(--a))", "color:var(--a)"],
            ["color:light-dark(var(--a, red), var(--a, #f00))", "color:var(--a,red)"],
            ["color:light-dark(env(--a), env(--a))", "color:env(--a)"],
            [
                "color:light-dark(if(media(print): red; else: blue), if(media(print): red; else: blue))",
                "color:if(media(print):red;else:blue)",
            ],
            ["color:light-dark(light-dark(var(--a), var(--a)), var(--a))", "color:var(--a)"],
            ["border:1px solid light-dark(var(--a), var(--a))", "border:1px solid var(--a)"],
            ["background-image:light-dark(var(--a), var(--a))", "background-image:var(--a)"],
            // the arguments do not resolve to the same value
            ["color:light-dark(var(--a), var(--b))", "color:light-dark(var(--a),var(--b))"],
            ["color:light-dark(var(--a), red)", "color:light-dark(var(--a),red)"],
            ["color:light-dark(red, var(--a))", "color:light-dark(red,var(--a))"],
        ];

        for (const [input, output] of cases) {
            const result = transformSync(`.a{${input}}`);

            expect(result.code, input).equals(`.a{${output}}`);
            expect(result.errors.length, input).equals(0);
        }

        // the generic values are not colors: they are replaced when the colors are not converted
        expect(transformSync(".a{color:light-dark(var(--a), var(--a))}", { convertColor: false }).code).equals(
            ".a{color:var(--a)}",
        );

        // the values are kept as they are written
        expect(transformSync(".a{color:light-dark(var(--a), var(--a))}", { minifyValues: false }).code).equals(
            ".a{color:light-dark(var(--a),var(--a))}",
        );
    });

    it("light-dark() with the same images #146", function () {
        const cases = [
            ["background-image:light-dark(url(a.png),url(a.png))", "background-image:url(a.png)"],
            ["background-image:light-dark(url(a.png), url('a.png'))", "background-image:url(a.png)"],
            [
                "background-image:light-dark(linear-gradient(to right, red, blue), linear-gradient(90deg, #f00, blue))",
                "background-image:linear-gradient(90deg,red,blue)",
            ],
            [
                "background-image:light-dark(light-dark(url(a.png), url(a.png)), url(a.png))",
                "background-image:url(a.png)",
            ],
            [
                "background-image:light-dark(url(a.png), url(a.png)), light-dark(url(b.png), url(b.png))",
                "background-image:url(a.png),url(b.png)",
            ],
            ["mask-image:light-dark(image-set('a.png' 1x), image-set('a.png' 1x))", "mask-image:image-set('a.png' 1x)"],
            ["list-style-image:light-dark(url(a.png), url(a.png))", "list-style-image:url(a.png)"],
            // the images do not resolve to the same value
            ["background-image:light-dark(url(a.png),url(b.png))", "background-image:light-dark(url(a.png),url(b.png))"],
            [
                "background-image:light-dark(none,linear-gradient(red,blue))",
                "background-image:light-dark(none,linear-gradient(red,blue))",
            ],
            // the images do not resolve to the same value: none is image(transparent)
            ["background-image:light-dark(none,url(a.png))", "background-image:light-dark(none,url(a.png))"],
        ];

        for (const [input, output] of cases) {
            const result = transformSync(`.a{${input}}`);

            expect(result.code, input).equals(`.a{${output}}`);
            expect(result.errors.length, input).equals(0);
        }

        // the images are not colors: they are replaced when the colors are not converted
        expect(
            transformSync(".a{background-image:light-dark(url(a.png), url(a.png))}", { convertColor: false }).code,
        ).equals(".a{background-image:url(a.png)}");

        // the values are kept as they are written
        expect(
            transformSync(".a{background-image:light-dark(url(a.png), url(a.png))}", { minifyValues: false }).code,
        ).equals(".a{background-image:light-dark(url(a.png),url(a.png))}");
    });

    // none is image(transparent): light-dark(none, none) is image(transparent), minified as image(#0000)
    it("light-dark() of none #147", function () {
        const cases = [
            ["background-image:light-dark(none,none)", "background-image:image(#0000)"],
            ["background-image:light-dark(NONE, none)", "background-image:image(#0000)"],
            ["background-image:light-dark(none, image(transparent))", "background-image:image(#0000)"],
            ["background-image:light-dark(image(transparent), none)", "background-image:image(#0000)"],
            ["background-image:light-dark(light-dark(none, none), none)", "background-image:image(#0000)"],
            ["list-style-image:light-dark(none, none)", "list-style-image:image(#0000)"],
            ["background-image:light-dark(none, none), url(a.png)", "background-image:image(#0000),url(a.png)"],
            // the images do not resolve to the same value
            ["background-image:light-dark(none, url(a.png))", "background-image:light-dark(none,url(a.png))"],
            ["background-image:light-dark(var(--a), none)", "background-image:light-dark(var(--a),none)"],
        ];

        for (const [input, output] of cases) {
            const result = transformSync(`.a{${input}}`);

            expect(result.code, input).equals(`.a{${output}}`);
            expect(result.errors.length, input).equals(0);
        }

        // the color is not converted
        expect(transformSync(".a{background-image:light-dark(none, none)}", { convertColor: false }).code).equals(
            ".a{background-image:image(transparent)}",
        );

        // the values are kept as they are written
        expect(transformSync(".a{background-image:light-dark(none, none)}", { minifyValues: false }).code).equals(
            ".a{background-image:light-dark(none,none)}",
        );
    });

    // the conditions of @supports and supports() are kept as they are written: light-dark() is not minified or replaced
    // with its arguments. `@supports (color: light-dark(red, red))` is not `@supports (color: red)`
    it("light-dark() in @supports and supports() #148", function () {
        const cases = [
            [
                "@supports (color: light-dark(red, #f00)) { .a{color:light-dark(red, #f00)}}",
                "@supports (color:light-dark(red,#f00)){.a{color:red}}",
            ],
            [
                "@supports (color: light-dark(white, white)) or (color: red) { .a{color:red}}",
                "@supports (color:light-dark(white,white)) or (color:red){.a{color:red}}",
            ],
            [
                "@supports not (color: light-dark(rgb(255 0 0), red)) { .a{color:red}}",
                "@supports not (color:light-dark(rgb(255 0 0),red)){.a{color:red}}",
            ],
            [
                "@supports (color: light-dark(var(--a), var(--a))) { .a{color:light-dark(var(--a), var(--a))}}",
                "@supports (color:light-dark(var(--a),var(--a))){.a{color:var(--a)}}",
            ],
            [
                "@supports (background-image: light-dark(url('a.png'), url(a.png))) { .a{color:red}}",
                "@supports (background-image:light-dark(url('a.png'),url(a.png))){.a{color:red}}",
            ],
            [
                "@supports (background-image: light-dark(none, none)) { .a{background-image:light-dark(none, none)}}",
                "@supports (background-image:light-dark(none,none)){.a{background-image:image(#0000)}}",
            ],
            [
                ".a{ @supports (color: light-dark(white, white)) { color: light-dark(white, white) }}",
                ".a{@supports (color:light-dark(white,white)){color:#fff}}",
            ],
            [
                "@import url(a.css) supports(color: light-dark(white, white));",
                "@import \"a.css\" supports(color: light-dark(white,white));",
            ],
            [
                "@import url(a.css) supports(background-image: light-dark(none, none));",
                "@import \"a.css\" supports(background-image: light-dark(none,none));",
            ],
            [
                ".a{color: if(supports(color: light-dark(var(--a), var(--a))): light-dark(var(--a), var(--a)); else: blue)}",
                ".a{color:if(supports(color:light-dark(var(--a),var(--a))):var(--a);else:blue)}",
            ],
            [
                ".a{background-image: if(supports(background-image: light-dark(none, none)): light-dark(none, none); else: none)}",
                ".a{background-image:if(supports(background-image:light-dark(none,none)):image(#0000);else:none)}",
            ],
            [
                "@when supports(color: light-dark(white, white)) { .a{color:red}} @else supports(color: light-dark(red, red)) { .a{color:blue}}",
                "@when supports(color:light-dark(white,white)){.a{color:red}}@else supports(color:light-dark(red,red)){.a{color:blue}}",
            ],
        ];

        for (const [input, output] of cases) {
            // the values that are minified explicitly are not minified in the conditions
            for (const options of [{}, { minifyValues: true }]) {
                expect(transformSync(input, options).code, input).equals(output);
            }
        }
    });

    // light-dark() is validated with its definition in the syntax configuration (webref): `light-dark() =
    // <light-dark-color> | <light-dark-image>`. var(), env() and if() are accepted for any value:
    // `light-dark(url(a.png), var(--a))` is an image
    it("light-dark() of images validation #149", function () {
        for (const css of [
            ".a{background-image:light-dark(url(a.png),var(--a))}",
            ".a{background-image:light-dark(var(--a))}",
            ".a{background-image:light-dark(var(--a),url(a.png))}",
            ".a{background-image:light-dark(var(--a),none)}",
            ".a{background-image:light-dark(url(a.png),url(b.png))}",
            ".a{background-image:url(a.png),light-dark(url(a.png),url(b.png))}",
            ".a{background-image:light-dark(none,linear-gradient(red,blue))}",
            ".a{background:light-dark(url(a.png),url(b.png))no-repeat}",
            ".a{list-style-image:light-dark(none,url(a.png))}",
            ".a{mask-image:light-dark(url(a.png),var(--a))}",
            ".a{border-image-source:light-dark(url(a.png),url(b.png))}",
            ".a{color:light-dark(red,var(--a))}",
            ".a{color:light-dark(var(--a),var(--b))}",
        ]) {
            for (const options of [{}, { validation: true, lenient: false }]) {
                const result = transformSync(css, options);

                expect(result.code, css).equals(css);
                expect(result.errors.length, css).equals(0);
            }
        }

        // the arguments are not colors or images: the values are validated with the definition of light-dark()
        for (const css of [
            ".a{color:light-dark(red,none)}",
            ".a{background-image:light-dark(red,url(a.png))}",
            ".a{background-image:light-dark(url(a.png))}",
        ]) {
            expect(
                transformSync(css, { validation: true }).errors.map((error) => error.message),
                css,
            ).deep.equals(["could not match syntax"]);
        }

        // an image is not a color
        for (const css of [".a{color:light-dark(url(a.png),url(b.png))}", ".a{width:light-dark(url(a.png),url(b.png))}"]) {
            expect(transformSync(css, { validation: true, lenient: false }).errors.length, css).equals(1);
        }
    });

    it("light-dark() of images is an image #150", function () {
        // the type of the first light-dark() of the value
        const typeOf = (css, options = {}) => {
            const result = parseSync(css, { ...options, minify: false });
            const arena = result.arena;

            for (const token of arena.walkValues(arena.firstChild[arena.firstChild[result.ast]])) {
                if (arena.resolveString(arena.stringValue[token]) === "light-dark") {
                    return [arena.dataTypes[token], arena.colorType[token]];
                }
            }

            return null;
        };

        // the arguments are images, `none`, or a generic value and an image
        for (const css of [
            ".a{background-image:light-dark(url(a.png),linear-gradient(red,blue))}",
            ".a{background-image:light-dark(none,image-set('a.png' 1x))}",
            ".a{background-image:light-dark(var(--a),url(a.png))}",
            ".a{background-image:light-dark(light-dark(url(a.png),none),url(b.png))}",
            ".a{background:light-dark(url(a.png),none) no-repeat}",
            ".a{--a:light-dark(url(a.png),none)}",
            // the arguments are generic values: the type is the type of the context. the declaration accepts an image,
            // it does not accept a color
            ".a{background-image:light-dark(var(--a),var(--b))}",
            ".a{mask-image:light-dark(var(--a),env(--b))}",
            ".a{list-style-image:light-dark(var(--a),var(--b))}",
            ".a{border-image-source:light-dark(var(--a),var(--b))}",
            ".a{background-image:light-dark(light-dark(var(--a),var(--b)),url(a.png))}",
        ]) {
            for (const options of [{}, { validation: true }]) {
                expect(typeOf(css, options), css).deep.equals([EnumToken.ImageFunctionTokenType, ColorType.NONE]);
            }
        }

        // the arguments are colors, or not images. the arguments are generic values and the context is a color, both
        // a color and an image (`background`), or any value (a custom property)
        for (const css of [
            ".a{color:light-dark(red,blue)}",
            ".a{color:light-dark(red,var(--a))}",
            ".a{color:light-dark(var(--a),var(--b))}",
            ".a{background:light-dark(var(--a),var(--b))}",
            ".a{--a:light-dark(var(--a),var(--b))}",
            ".a{background-image:light-dark(red,url(a.png))}",
        ]) {
            expect(typeOf(css), css).deep.equals([EnumToken.ColorTokenType, ColorType.LIGHT_DARK]);
        }
    });

    it("none is a constant that matches <image> #151", function () {
        // the types of the arguments of the first light-dark() of the value
        const argumentTypes = (css) => {
            const result = parseSync(css, { minify: false });
            const arena = result.arena;

            for (const token of arena.walkValues(arena.firstChild[arena.firstChild[result.ast]])) {
                if (arena.resolveString(arena.stringValue[token]) === "light-dark") {
                    return arena
                        .tokens(token)
                        .filter((t) => arena.dataTypes[t] !== EnumToken.CommaTokenType)
                        .map((t) => [arena.dataTypes[t], arena.resolveString(arena.stringValue[t])]);
                }
            }

            return null;
        };

        // light-dark() of images: none is an image, it is not a function
        for (const [css, expected] of [
            [".a{background-image:light-dark(none,url(a.png))}", [[EnumToken.ImageTokenType, "none"], [EnumToken.UrlFunctionTokenType, "url"]]],
            [".a{background-image:light-dark(NONE,none)}", [[EnumToken.ImageTokenType, "none"], [EnumToken.ImageTokenType, "none"]]],
            [".a{color:light-dark(none,var(--a))}", [[EnumToken.ImageTokenType, "none"], [EnumToken.WildCardFunctionTokenType, "var"]]],
        ]) {
            expect(argumentTypes(css), css).deep.equals(expected);
        }

        // light-dark() is not an image: none is a keyword
        expect(argumentTypes(".a{color:light-dark(red,none)}"), "light-dark(red,none)").deep.equals([
            [EnumToken.ColorTokenType, "red"],
            [EnumToken.IdenTokenType, "none"],
        ]);

        // none is rendered as written, lowercase. light-dark(none, none) is image(transparent)
        for (const [input, output, options] of [
            [".a{background-image:light-dark(NONE,url(a.png))}", ".a{background-image:light-dark(none,url(a.png))}", {}],
            [".a{background-image:light-dark(none,none)}", ".a{background-image:image(#0000)}", {}],
            [".a{background-image:light-dark(none,none)}", ".a{background-image:light-dark(none,none)}", { minifyValues: false }],
            [".a{background-image:light-dark(none,url(a.png))}", ".a{background-image:light-dark(none,url(a.png))}", { validation: true, lenient: false }],
        ]) {
            const result = transformSync(input, options);

            expect(result.code, input).equals(output);
            expect(result.errors.length, input).equals(0);
        }
    });

    it("none, the alternative of <image>, is a constant that matches <image> #152", function () {
        // the types of the tokens `none` of the value
        const noneTypes = (css, options = {}) => {
            const result = parseSync(css, { ...options, minify: false });
            const arena = result.arena;
            const types = [];

            for (const token of arena.walkValues(arena.firstChild[arena.firstChild[result.ast]])) {
                if (/^none$/i.test(arena.resolveString(arena.stringValue[token]) ?? "")) {
                    types.push(arena.dataTypes[token]);
                }
            }

            return types;
        };

        // `<image> | none`
        for (const css of [
            ".a{background-image:none}",
            ".a{background-image:url(a.png),NONE}",
            ".a{mask-image:none}",
            ".a{list-style-image:none}",
            ".a{border-image-source:none}",
            ".a{background:none}",
            ".a{mask:none}",
        ]) {
            for (const options of [{}, { validation: true }]) {
                expect(noneTypes(css, options), css).deep.equals([EnumToken.ImageTokenType]);
            }
        }

        // a keyword: `none` is not the alternative of `<image>`, or it is the value of another longhand
        // (`list-style-type: none`)
        for (const css of [".a{display:none}", ".a{content:none}", ".a{list-style:none}", ".a{--a:none}", ".a{color:light-dark(none,red)}"]) {
            expect(noneTypes(css), css).deep.equals([EnumToken.IdenTokenType]);
        }

        // the values are validated, minified, and merged as before
        for (const [input, output, options] of [
            [".a{background-image:NONE}", ".a{background-image:none}", {}],
            [".a{background:none}", ".a{background:0 0}", {}],
            [".a{background:none red}", ".a{background:red}", {}],
            [".a{mask:none}", ".a{mask:0 0}", {}],
            [".a{background:none}", ".a{background:0 0}", { validation: true, lenient: false }],
            [".a{list-style-image:none}", ".a{list-style-image:none}", { validation: true, lenient: false }],
        ]) {
            const result = transformSync(input, options);

            expect(result.code, input).equals(output);
            expect(result.errors.length, input).equals(0);
        }

        // light-dark() of images: `none` and `none`, or `none` and an image. `light-dark(none, red)` is invalid
        expect(transformSync(".a{background-image:light-dark(none,none)}").code).equals(".a{background-image:image(#0000)}");
        expect(transformSync(".a{background-image:light-dark(none,url(a.png))}").code).equals(
            ".a{background-image:light-dark(none,url(a.png))}",
        );

        for (const css of [".a{background-image:light-dark(none,red)}", ".a{color:light-dark(none,red)}"]) {
            const result = transformSync(css, { validation: true, lenient: false });

            expect(result.code, css).equals("");
            expect(result.errors.map((error) => error.message), css).deep.equals(["could not match syntax"]);
        }
    });

    it("light-dark() of generic arguments is matched like var() #153", function () {
        // its type is known when the arguments are substituted, a color or an image: the declaration is kept as it is
        // written, like var()
        for (const [input, output] of [
            [".a{background:light-dark(var(--a),var(--b)) none}", ".a{background:light-dark(var(--a),var(--b)) none}"],
            [".a{background:light-dark(var(--a),var(--b)) red}", ".a{background:light-dark(var(--a),var(--b)) red}"],
            [".a{background:light-dark(var(--a),env(--b)) url(a.png)}", ".a{background:light-dark(var(--a),env(--b)) url(a.png)}"],
            [".a{background:light-dark(light-dark(var(--a),var(--b)),var(--c)) none}", ".a{background:light-dark(light-dark(var(--a),var(--b)),var(--c)) none}"],
            // the arguments are the same: light-dark() is its first argument
            [".a{background:light-dark(var(--a),var(--a)) none}", ".a{background:var(--a) none}"],
            // the longhands are not merged
            [
                ".a{background:url(x.png);background-color:light-dark(var(--a),var(--b))}",
                ".a{background:url(x.png);background-color:light-dark(var(--a),var(--b))}",
            ],
            [
                ".a{background:url(x.png);background-image:light-dark(var(--a),var(--b))}",
                ".a{background:url(x.png);background-image:light-dark(var(--a),var(--b))}",
            ],
        ]) {
            for (const options of [{}, { validation: true, lenient: false }]) {
                const result = transformSync(input, options);

                expect(result.code, input).equals(output);
                expect(result.errors.length, input).equals(0);
            }
        }

        // like var()
        for (const css of [".a{background:var(--a) none}", ".a{background:var(--a) red}"]) {
            expect(transformSync(css).code, css).equals(css);
        }

        // an argument is a color or an image: the type is known, the declaration is minified
        expect(transformSync(".a{background:light-dark(var(--a),red) none}").code).equals(".a{background:light-dark(var(--a),red)}");
    });

    describe("invalid color functions", function () {
        it("an invalid color makes its declaration invalid #1", function () {
            for (const [color, message] of [
                // the number of arguments
                ["rgb(300 0 0 / 2 3)", "invalid number of arguments in rgb()"],
                ["rgb(255 0 0 0.5)", "invalid number of arguments in rgb()"],
                ["rgb(1 2 3 /)", "invalid number of arguments in rgb()"],
                ["rgb()", "invalid number of arguments in rgb()"],
                ["rgba(300, 0, 0, 2, 3)", "invalid number of arguments in rgba()"],
                ["rgb(255,0,0,)", "invalid number of arguments in rgb()"],
                ["rgb(255 0, 0)", "invalid number of arguments in rgb()"],
                ["hsl(0 100% 50% / 2 3)", "invalid number of arguments in hsl()"],
                ["lab(29.2345% 39.3825 20.0664 / 1 2)", "invalid number of arguments in lab()"],
                ["lch(50% 40 120 / .5 1)", "invalid number of arguments in lch()"],
                ["device-cmyk(0 0 0)", "invalid number of arguments in device-cmyk()"],
                ["color(srgb 1 0 0 / 1 2)", "invalid number of arguments in color()"],
                ["color(srgb 1 0)", "invalid number of arguments in color()"],
                // the type of the arguments
                ["rgb(10px 0 0)", "invalid argument in rgb()"],
                ["hsl(120% 50% 50%)", "invalid argument in hsl()"],
                ["oklch(70% .1 120%)", "invalid argument in oklch()"],
                ["color(foo 1 0 0)", "invalid color space in color()"],
                // comma separated arguments are only allowed in rgb() and hsl()
                ["hwb(195, 0%, 0%)", "comma separated arguments are not allowed in hwb()"],
                ["lab(54.291, 80.805, 69.891)", "comma separated arguments are not allowed in lab()"],
                ["lch(50%, 40, 120)", "comma separated arguments are not allowed in lch()"],
                ["oklab(.5, .1, .1)", "comma separated arguments are not allowed in oklab()"],
                ["oklch(.7, .1, 120)", "comma separated arguments are not allowed in oklch()"],
                ["device-cmyk(0, 0, 0, 1)", "comma separated arguments are not allowed in device-cmyk()"],
                ["color(srgb, 1, 0, 0)", "comma separated arguments are not allowed in color()"],
                ["lab(var(--a), 1)", "comma separated arguments are not allowed in lab()"],
                // a substitution function (var(), env(), if(), attr(), --fn()): at most the channels and the alpha
                ["rgb(var(--a) 0 0 / 2 3)", "invalid number of arguments in rgb()"],
                ["rgb(var(--a) 0 0 0 0)", "invalid number of arguments in rgb()"],
                ["rgb(var(--a) 0 0 0 / 1)", "invalid number of arguments in rgb()"],
                ["rgb(env(--a) / 1 2)", "invalid number of arguments in rgb()"],
                ["rgb(/ var(--a))", "invalid number of arguments in rgb()"],
                ["rgba(var(--a), 1, 2, 3, 4)", "invalid number of arguments in rgba()"],
                ["rgb(attr(x type(<number>)) 0 0 0 0)", "invalid number of arguments in rgb()"],
                ["rgb(--fn() / 1 2)", "invalid number of arguments in rgb()"],
                // the relative colors: the origin is a color, the number and the type of the channels
                ["rgb(from red r g b 1 2)", "invalid number of arguments in rgb()"],
                ["rgb(from red r g)", "invalid number of arguments in rgb()"],
                ["rgb(from red r g b / alpha 1)", "invalid number of arguments in rgb()"],
                ["rgb(from red r g b var(--a) 1)", "invalid number of arguments in rgb()"],
                ["color(from red srgb r g b 1)", "invalid number of arguments in color()"],
                ["rgb(from red r g x)", "invalid argument in rgb()"],
                ["hsl(from red 10% s l)", "invalid argument in hsl()"],
                ["color(from red xyz r g b)", "invalid argument in color()"],
                ["rgb(from foo r g b)", "invalid origin color in rgb()"],
                ["rgb(from)", "invalid origin color in rgb()"],
                ["rgb(from red r, g, b)", "comma separated arguments are not allowed in a relative color"],
                ["device-cmyk(from red c m y k)", "relative color syntax is not allowed in device-cmyk()"],
                // color-mix(): nothing follows the percentage of a color
                ["color-mix(in srgb, red 10% 20%, blue)", "invalid argument in color-mix()"],
                ["color-mix(in srgb, red 10% blue)", "invalid argument in color-mix()"],
                ["color-mix(in srgb, red var(--a) 10%, blue)", "invalid argument in color-mix()"],
                // a color that contains an invalid color
                ["color-mix(in srgb, red 10%, rgb(300 0 0 / 2 3))", "invalid number of arguments in rgb()"],
            ]) {
                // the declaration is preserved in lenient mode (the default), dropped otherwise. the syntax is invalid:
                // the error is reported with the action "drop" in both modes
                for (const options of [{}, { validation: true, lenient: false }]) {
                    const result = transformSync(`.a{color:${color};width:1px}`, options);

                    if (options.lenient === false) {
                        expect(result.code, color).equals(`.a{width:1px}`);
                    } else {
                        expect(result.code, color).match(/^\.a\{color:.+;width:1px\}$/);
                    }

                    expect(
                        result.errors.map((error) => error.message),
                        color,
                    ).include(message);
                    expect(
                        result.errors.find((error) => error.message === message).action,
                        color,
                    ).equals("drop");
                }
            }
        });

        it("valid colors #2", function () {
            for (const [color, expected] of [
                // the channels and the alpha out of range are clamped
                ["rgb(300 0 0)", "red"],
                ["rgb(255 0 0 / 2)", "red"],
                ["rgb(-20 0 0 / -1)", "#0000"],
                ["rgb(255, 0, 0)", "red"],
                ["rgba(255, 0, 0, 50%)", "#ff000080"],
                ["hsla(120, 50%, 50%, .5)", "#40bf4080"],
                ["hwb(195 0% 0%)", "#00bfff"],
                ["device-cmyk(0 0 0 1 / .5)", "#00000080"],
                ["color(srgb 1 0 0 / .5)", "#ff000080"],
                ["color-mix(in srgb, red 10%, blue)", "#1a00e6"],
                ["rgb(from red r g b / alpha)", "red"],
                ["rgb(from red b g r)", "blue"],
                ["color(from red xyz x y z)", "red"],
                // the colors that contain a wildcard function are valid, they are not converted
                ["rgb(var(--a) 0 / .5)", "rgb(var(--a) 0/.5)"],
                ["rgb(env(--a) 0 0)", "rgb(env(--a) 0 0)"],
                // the comma separated arguments are kept when var() may be replaced with several values
                ["rgba(var(--rgb), .5)", "rgba(var(--rgb),.5)"],
                ["rgb(var(--a), 0, 0)", "rgb(var(--a),0,0)"],
                ["rgba(0, 0, 0, var(--a))", "rgb(0 0 0/var(--a))"],
                ["color(srgb var(--a))", "color(srgb var(--a))"],
                // a substitution function may be replaced with several values: at most the channels and the alpha
                ["rgb(var(--a) 0 0 0)", "rgb(var(--a) 0 0 0)"],
                ["rgba(13, 110, 253, var(--a))", "rgb(13 110 253/var(--a))"],
                ["rgb(attr(data-r type(<number>)) 0 0)", "rgb(attr(data-r type(<number>)) 0 0)"],
                ["rgb(--fn() 0 0)", "rgb(--fn() 0 0)"],
                ["rgba(--fn(), .5)", "rgba(--fn(),.5)"],
                ["rgb(from red r g b var(--a))", "rgb(from red r g b var(--a))"],
                ["color-mix(in srgb, red, var(--a) 20%)", "color-mix(in srgb,red,var(--a) 20%)"],
                // the relative colors whose origin cannot be converted are valid, they are not converted
                ["rgb(from currentcolor r g b)", "rgb(from currentcolor r g b)"],
                ["rgb(from var(--a) r g b)", "rgb(from var(--a) r g b)"],
                // the percentage precedes the color
                ["color-mix(in srgb, 10% red, blue)", "color-mix(in srgb,10% red,blue)"],
                ["color(--custom 1 2 3 4)", "color(--custom 1 2 3 4)"],
                // the channel keywords of a custom color space are the components of its color profile
                ["color(from red --custom a b c d)", "color(from red --custom a b c d)"],
            ]) {
                for (const options of [{}, { validation: true, lenient: false }]) {
                    const result = transformSync(`.a{color:${color}}`, options);

                    expect(result.code, color).equals(`.a{color:${expected}}`);
                    expect(result.errors.length, color).equals(0);
                }
            }
        });

        it("an invalid color in a custom property is kept as it is written #3", function () {
            const result = transformSync(`.a{--a: rgb(300 0 0 / 2 3); --b: lab(54.291, 80.805, 69.891); --c: rgb(10px 0 0)}`);

            expect(result.code).equals(`.a{--a:rgb(300 0 0 / 2 3);--b:lab(54.291,80.805,69.891);--c:rgb(10px 0 0)}`);
            expect(result.errors.length).equals(0);
        });

        it("the validation failed flag #4", function () {
            const arena = new AstArena();

            for (const [color, invalid] of [
                ["rgb(300 0 0 / 2 3)", true],
                ["rgba(300, 0, 0, 2, 3)", true],
                ["lab(54.291, 80.805, 69.891)", true],
                ["rgb(var(--a) 0 0 / 2 3)", true],
                ["rgb(10px 0 0)", true],
                ["rgb(300 0 0)", false],
                ["rgb(255 0 0 / 50%)", false],
                ["rgb(var(--a) 0 / .5)", false],
                ["rgb(from red r g b / alpha)", false],
            ]) {
                const [token] = parseString(arena, color).tokens;

                expect(arena.dataTypes[token], color).equals(EnumToken.ColorTokenType);
                expect((arena.flags[token] & EnumAstNodeStatus.ValidationFailed) !== 0, color).equals(invalid);

                if (invalid) {
                    // the color is not parsed nor converted
                    expect(arena.colorType[token], color).equals(ColorType.NONE);
                    expect(isValidColor(arena, token), color).equals(false);
                    expect(convertColor(arena, token, ColorType.HEX), color).equals(null);
                }
            }
        });

        it("isColor() is true if the color is valid and can be converted #5", function () {
            const arena = new AstArena();

            for (const [color, convertible] of [
                ["rgb(from red r g b)", true],
                ["rgb(from red calc(r * 2) g b)", true],
                ["hsl(from red calc(h + 180) s l)", true],
                ["color(from red xyz x y z)", true],
                ["color-mix(in srgb, red 10%, blue)", true],
                ["alpha(from red / .5)", true],
                // the origin is a relative color in another color space
                ["oklch(from rgb(from red r g b) l c h)", true],
                // valid colors that cannot be converted
                ["rgb(var(--a) 0 0)", false],
                ["rgb(env(--a) 0 0)", false],
                ["rgb(calc(var(--a) * 2) 0 0)", false],
                ["rgb(from red calc(r + var(--x)) g b)", false],
                ["rgb(from currentcolor r g b)", false],
                ["rgb(from canvas r g b)", false],
                ["rgb(from var(--x) r g b)", false],
                ["color-mix(in srgb, 10% red, blue)", false],
                ["color-mix(in srgb, red, var(--c))", false],
                ["light-dark(red, var(--a))", false],
                ["rgb(attr(data-r type(<number>)) 0 0)", false],
                ["rgb(--fn() 0 0)", false],
                ["color(from red --custom a b c d)", false],
            ]) {
                const [token] = parseString(arena, color).tokens;

                expect(isColor(arena, token), color).equals(convertible);
                expect(isValidColor(arena, token), color).equals(true);
                expect(convertColor(arena, token, ColorType.HEX) != null, color).equals(convertible);
            }
        });
    });

    // the color functions, the color spaces and the named colors are updated by the syntax update script
    // (src/data/constants.json, see scripts/constants.ts)
    describe("color constants", function () {
        const cases = [
            // the named colors have the values of CSS Color
            [".a{color:mediumpurple}", {}, ".a{color:#9370db}", []],
            [".a{color:palevioletred}", {}, ".a{color:#db7093}", []],
            [".a{color:#9370db}", {}, ".a{color:#9370db}", []],
            [".a{color:rgb(102 51 153)}", {}, ".a{color:#639}", []],
            [".a{color:transparent}", {}, ".a{color:#0000}", []],
            // the rec2100 color spaces of color() are valid, the colors are not converted
            [".a{color:color(rec2100-pq 1 0 0)}", { validation: true }, ".a{color:color(rec2100-pq 1 0 0)}", []],
            [".a{color:color(rec2100-hlg .5 .5 .5/.5)}", { validation: true }, ".a{color:color(rec2100-hlg .5 .5 .5/.5)}", []],
            [".a{color:color(rec2100-linear 1 0 0)}", { validation: true }, ".a{color:color(rec2100-linear 1 0 0)}", []],
            [".a{color:color(from red rec2100-pq r g b)}", { validation: true }, ".a{color:color(from red rec2100-pq r g b)}", []],
            [
                ".a{color:rgb(from color(rec2100-hlg 1 0 0) r g b)}",
                { validation: true },
                ".a{color:rgb(from color(rec2100-hlg 1 0 0) r g b)}",
                [],
            ],
            [
                ".a{color:color-mix(in srgb,color(rec2100-pq 1 0 0),blue)}",
                { validation: true },
                ".a{color:color-mix(in srgb,color(rec2100-pq 1 0 0),blue)}",
                [],
            ],
            // the rec2100 color spaces are not interpolation color spaces
            [".a{color:color-mix(in rec2100-pq,red,blue)}", { validation: true }, ".a{color:color-mix(in rec2100-pq,red,blue)}", ["could not match syntax", "invalid color"]],
            [".a{color:color-mix(in rec2100-pq,red,blue)}", { validation: true, lenient: false }, "", ["could not match syntax", "invalid color"]],
            // the other color spaces are converted
            [".a{color:color(display-p3-linear 1 0 0)}", {}, ".a{color:red}", []],
            [".a{color:color(from red display-p3-linear r g b)}", {}, ".a{color:red}", []],
            [".a{color:color-mix(in display-p3-linear,red,blue)}", {}, ".a{color:#bc00bc}", []],
            [".a{color:color(xyz-d65 .2 .1 .05)}", {}, ".a{color:#b6003b}", []],
            // the lab and oklab color spaces of color() are converted like lab() and oklab()
            [".a{color:color(lab 50 20 30)}", {}, ".a{color:#a16945}", []],
            [".a{color:color(lab 50% 16% 24% / .5)}", {}, ".a{color:#a1694580}", []],
            [".a{color:color(oklab .5 .1 .1)}", {}, ".a{color:#a14203}", []],
            // the hue is not interpolated in a rectangular color space: the b of lab is not a hue
            [".a{color:color-mix(in lab,red,blue)}", {}, ".a{color:#c10088}", []],
            [".a{color:color-mix(in lch,red,blue)}", {}, ".a{color:#f50086}", []],
            // the color functions of <color> are colors, they are not converted
            [".a{color:ictcp(.5 .1 .2)}", { validation: true }, ".a{color:ictcp(.5 .1 .2)}", []],
            [".a{color:jzazbz(.5 .1 .2)}", { validation: true }, ".a{color:jzazbz(.5 .1 .2)}", []],
            [".a{color:jzczhz(.5 .1 20)}", { validation: true }, ".a{color:jzczhz(.5 .1 20)}", []],
            [".a{color:color-hdr(red,blue 2)}", { validation: true }, ".a{color:color-hdr(red,blue 2)}", []],
            [".a{color:color-mix(in srgb,ictcp(.5 .1 .2),blue)}", { validation: true }, ".a{color:color-mix(in srgb,ictcp(.5 .1 .2),blue)}", []],
            // color-layers() is a color function of the local patch
            [".a{color:color-layers(red,blue)}", { validation: true }, ".a{color:color-layers(red,blue)}", []],
        ];

        for (const [css, options, expected, errors] of cases) {
            it(`${css} ${JSON.stringify(options)}`, async function () {
                const result = await transform(css, { beautify: false, ...options });

                expect(result.code).equals(expected);
                expect(result.errors.map((error) => error.message)).deep.equals(errors);
            });
        }
    });
}
