import { ColorType } from '../../../dist/ast/types.js';

// [css, expected output, { options, errors, throws }]: the errors are empty unless they are specified
const tests = [
    [".a{color:color-mix(in srgb,red,blue)}", ".a{color:purple}"],
    [".a{color:color-mix(in srgb,red 30%,blue)}", ".a{color:#4d00b3}"],
    [".a{color:color-mix(in srgb,red,blue 30%)}", ".a{color:#b3004d}"],
    [".a{color:color-mix(in srgb,red 30%,blue 30%)}", ".a{color:#80008099}"],
    [".a{color:color-mix(in srgb,red 0%,blue 0%)}", ".a{color:#0000}"],
    [".a{color:color-mix(in srgb,red -10%,blue)}", ".a{color:color-mix(in srgb,red -10%,blue)}"],
    [".a{color:color-mix(in hsl,red,blue)}", ".a{color:#f0f}"],
    [".a{color:color-mix(in hsl shorter hue,red,blue)}", ".a{color:#f0f}"],
    [".a{color:color-mix(in hsl longer hue,red,blue)}", ".a{color:lime}"],
    [".a{color:color-mix(in hsl longer hue,red,lime)}", ".a{color:blue}"],
    [".a{color:color-mix(in hsl increasing hue,red,blue)}", ".a{color:lime}"],
    [".a{color:color-mix(in hsl increasing hue,blue,red)}", ".a{color:#f0f}"],
    [".a{color:color-mix(in hsl decreasing hue,red,blue)}", ".a{color:#f0f}"],
    [".a{color:color-mix(in hsl decreasing hue,blue,red)}", ".a{color:lime}"],
    [".a{color:color-mix(in hsl foo hue,red,blue)}", ".a{color:color-mix(in hsl foo hue,red,blue)}", { errors: ["invalid color"] }],
    [".a{color:color-mix(in hsl longer,red,blue)}", ".a{color:color-mix(in hsl longer,red,blue)}", { errors: ["invalid color"] }],
    [".a{color:color-mix(in hsl longer foo,red,blue)}", ".a{color:color-mix(in hsl longer foo,red,blue)}", { errors: ["invalid color"] }],
    [".a{color:color-mix(in hsl 1 hue,red,blue)}", ".a{color:color-mix(in hsl 1 hue,red,blue)}", { errors: ["invalid color"] }],
    [".a{color:color-mix(foo srgb,red,blue)}", ".a{color:color-mix(foo srgb,red,blue)}", { errors: ["invalid argument in color-mix()"] }],
    [".a{color:color-mix(in 1,red,blue)}", ".a{color:color-mix(in 1,red,blue)}"],
    [".a{color:color-mix(in foo,red,blue)}", ".a{color:color-mix(in foo,red,blue)}", { errors: ["invalid color"] }],
    [".a{color:color-mix(in --p,red,blue)}", ".a{color:color-mix(in --p,red,blue)}"],
    [".a{color:color-mix(red,blue)}", ".a{color:#8c53a2}"],
    [".a{color:color-mix(in srgb,1px,blue)}", ".a{color:color-mix(in srgb,1px,blue)}", { errors: ["invalid argument in color-mix()"] }],
    [".a{color:color-mix(in srgb,currentcolor,blue)}", ".a{color:color-mix(in srgb,currentcolor,blue)}"],
    [".a{color:color-mix(in srgb,red)}", ".a{color:red}"],
    [".a{color:color-mix(in srgb)}", ".a{color:color-mix(in srgb)}"],
    [".a{color:color-mix()}", ".a{color:color-mix()}", { errors: ["invalid argument in color-mix()"] }],
    [".a{color:color-mix(in srgb,red,blue,lime)}", ".a{color:#555}"],
    [".a{color:color-mix(in lab,red,blue)}", ".a{color:#c10088}"],
    [".a{color:color-mix(in oklab,red,blue)}", ".a{color:#8c53a2}"],
    [".a{color:color-mix(in lch,red,blue)}", ".a{color:#f50086}"],
    [".a{color:color-mix(in lch longer hue,red,blue)}", ".a{color:#008240}"],
    [".a{color:color-mix(in oklch,red,blue)}", ".a{color:#ba00c2}"],
    [".a{color:color-mix(in hwb,red,blue)}", ".a{color:#f0f}"],
    [".a{color:color-mix(in srgb-linear,red,blue)}", ".a{color:#bc00bc}"],
    [".a{color:color-mix(in display-p3,red,blue)}", ".a{color:#800a91}"],
    [".a{color:color-mix(in a98-rgb,red,blue)}", ".a{color:#810081}"],
    [".a{color:color-mix(in prophoto-rgb,red,blue)}", ".a{color:#ba039d}"],
    [".a{color:color-mix(in rec2020,red,blue)}", ".a{color:#a21393}"],
    [".a{color:color-mix(in xyz,red,blue)}", ".a{color:#bc00bc}"],
    [".a{color:color-mix(in xyz-d50,red,blue)}", ".a{color:#bc00bc}"],
    [".a{color:color-mix(in srgb,transparent,red)}", ".a{color:#ff000080}"],
    [".a{color:color-mix(in srgb,rgb(255 0 0/.5),blue)}", ".a{color:#5500aabf}"],
    [".a{color:color-mix(in srgb,rgb(none 0 0),blue)}", ".a{color:navy}"],
    [".a{color:color-mix(in hsl,hsl(none 50% 50%),red)}", ".a{color:#df2020}"],
    [".a{color:color-mix(in lch,white,red)}", ".a{color:#ff9f80}"],
    [".a{color:color-mix(in srgb,var(--a),red)}", ".a{color:color-mix(in srgb,var(--a),red)}"],
    [".a{color:color-mix(in srgb,color-mix(in srgb,red,blue),lime)}", ".a{color:color-mix(in srgb,purple,lime)}"],
    [".a{color:color-mix(in srgb,red calc(10% + 20%),blue)}", ".a{color:#4d00b3}"],
    [".a{color:rgb(1,2,3)}", ".a{color:#010203}"],
    [".a{color:rgb(1 2 3/50%)}", ".a{color:#01020380}"],
    [".a{color:rgb(1 2)}", ".a{color:rgb(1 2)}", { errors: ["invalid number of arguments in rgb()"] }],
    [".a{color:rgb(1 2 3 4)}", ".a{color:rgb(1 2 3 4)}", { errors: ["invalid number of arguments in rgb()"] }],
    [".a{color:rgb(1,2,3,4,5)}", ".a{color:rgb(1,2,3,4,5)}", { errors: ["invalid number of arguments in rgb()"] }],
    [".a{color:rgb(1,2 3)}", ".a{color:rgb(1,2 3)}", { errors: ["invalid number of arguments in rgb()"] }],
    [".a{color:rgb(10%,20%,30%)}", ".a{color:#1a334d}"],
    [".a{color:rgb(10%,20,30%)}", ".a{color:#1a144d}"],
    [".a{color:rgb(-1 300 0)}", ".a{color:lime}"],
    [".a{color:rgba(1,2,3,.5)}", ".a{color:#01020380}"],
    [".a{color:rgb(none none none)}", ".a{color:#000}"],
    [".a{color:rgb(1deg 2 3)}", ".a{color:rgb(1deg 2 3)}", { errors: ["invalid argument in rgb()"] }],
    [".a{color:rgb(foo 2 3)}", ".a{color:rgb(foo 2 3)}", { errors: ["invalid argument in rgb()"] }],
    [".a{color:rgb()}", ".a{color:rgb()}", { errors: ["invalid number of arguments in rgb()"] }],
    [".a{color:rgb(1 2 3/)}", ".a{color:rgb(1 2 3/)}", { errors: ["invalid number of arguments in rgb()"] }],
    [".a{color:rgb(1 2 3/foo)}", ".a{color:rgb(1 2 3/foo)}", { errors: ["invalid argument in rgb()"] }],
    [".a{color:rgb(calc(1 + 2) 2 3)}", ".a{color:#030203}"],
    [".a{color:rgb(calc(1px + 2px) 2 3)}", ".a{color:rgb(3px 2 3)}", { errors: ["invalid argument in rgb()"] }],
    [".a{color:rgb(calc(1 + 2%) 2 3)}", ".a{color:rgb(calc(1 + 2%) 2 3)}", { errors: ["incompatible types in math function in rgb()"] }],
    [".a{color:rgb(var(--a) 2 3)}", ".a{color:rgb(var(--a) 2 3)}"],
    [".a{color:rgb(var(--a))}", ".a{color:rgb(var(--a))}"],
    [".a{color:hsl(120 100% 50%)}", ".a{color:lime}"],
    [".a{color:hsl(120deg,100%,50%)}", ".a{color:lime}"],
    [".a{color:hsl(.5turn 100% 50%)}", ".a{color:cyan}"],
    [".a{color:hsl(400grad 100% 50%)}", ".a{color:red}"],
    [".a{color:hsl(-120 100% 50%)}", ".a{color:blue}"],
    [".a{color:hsl(480 100% 50%)}", ".a{color:lime}"],
    [".a{color:hsl(3rad 100% 50%)}", ".a{color:#0fd}"],
    [".a{color:hsl(120,100,50)}", ".a{color:lime}"],
    [".a{color:hsl(foo 1% 1%)}", ".a{color:hsl(foo 1% 1%)}", { errors: ["invalid argument in hsl()"] }],
    [".a{color:hwb(120 0% 0%)}", ".a{color:lime}"],
    [".a{color:hwb(120,0%,0%)}", ".a{color:hwb(120,0,0)}", { errors: ["comma separated arguments are not allowed in hwb()"] }],
    [".a{color:lab(50% 20 30)}", ".a{color:#a16945}"],
    [".a{color:lab(50 20% 30%)}", ".a{color:#a96537}"],
    [".a{color:lch(50% 20 30)}", ".a{color:#976c67}"],
    [".a{color:lch(50 20 -30)}", ".a{color:#8e6d88}"],
    [".a{color:oklab(50% .1 .1)}", ".a{color:#a14203}"],
    [".a{color:oklch(50% .1 30)}", ".a{color:#944b40}"],
    [".a{color:oklch(50% .1 30deg/.5)}", ".a{color:#944b4080}"],
    [".a{color:color(srgb 1 0 0)}", ".a{color:red}"],
    [".a{color:color(srgb 1 0 0/.5)}", ".a{color:#ff000080}"],
    [".a{color:color(srgb 100% 0% 0%)}", ".a{color:red}"],
    [".a{color:color(foo 1 0 0)}", ".a{color:color(foo 1 0 0)}", { errors: ["invalid color space in color()"] }],
    [".a{color:color(--p 1 0 0)}", ".a{color:color(--p 1 0 0)}"],
    [".a{color:color(srgb 1 0)}", ".a{color:color(srgb 1 0)}", { errors: ["invalid number of arguments in color()"] }],
    [".a{color:color(srgb 1 0 0 0)}", ".a{color:color(srgb 1 0 0 0)}", { errors: ["invalid number of arguments in color()"] }],
    [".a{color:color(srgb)}", ".a{color:color(srgb)}", { errors: ["invalid number of arguments in color()"] }],
    [".a{color:color()}", ".a{color:color()}", { errors: ["invalid color space in color()"] }],
    [".a{color:color(display-p3 1 0 0)}", ".a{color:red}"],
    [".a{color:color(xyz-d65 .1 .2 .3)}", ".a{color:#009391}"],
    [".a{color:color(rec2020 1 0 0)}", ".a{color:red}"],
    [".a{color:color(1 0 0)}", ".a{color:color(1 0 0)}", { errors: ["invalid color space in color()"] }],
    [".a{color:light-dark(red,blue)}", ".a{color:light-dark(red,blue)}"],
    [".a{color:light-dark(red)}", ".a{color:light-dark(red)}"],
    [".a{color:contrast-color(red)}", ".a{color:contrast-color(red)}"],
    [".a{color:alpha(red / 50%)}", ".a{color:alpha(red/50%)}"],
    [".a{color:rgb(from red r g b)}", ".a{color:red}"],
    [".a{color:rgb(from red g r b)}", ".a{color:lime}"],
    [".a{color:rgb(from red calc(r - 10) g b)}", ".a{color:#f50000}"],
    [".a{color:rgb(from red r g b / alpha)}", ".a{color:red}"],
    [".a{color:rgb(from red r g b / calc(alpha/2))}", ".a{color:#ff000080}"],
    [".a{color:rgb(from red r g foo)}", ".a{color:rgb(from red r g foo)}", { errors: ["invalid argument in rgb()"] }],
    [".a{color:rgb(from red r g)}", ".a{color:rgb(from red r g)}", { errors: ["invalid number of arguments in rgb()"] }],
    [".a{color:rgb(from foo r g b)}", ".a{color:rgb(from foo r g b)}", { errors: ["invalid origin color in rgb()"] }],
    [".a{color:rgb(from var(--a) r g b)}", ".a{color:rgb(from var(--a) r g b)}"],
    [".a{color:hsl(from red h s l)}", ".a{color:red}"],
    [".a{color:hsl(from red calc(h + 180) s l)}", ".a{color:cyan}"],
    [".a{color:hwb(from red h w b)}", ".a{color:red}"],
    [".a{color:lab(from red l a b)}", ".a{color:red}"],
    [".a{color:lch(from red l c h)}", ".a{color:red}"],
    [".a{color:oklab(from red l a b)}", ".a{color:red}"],
    [".a{color:oklch(from red l c h)}", ".a{color:red}"],
    [".a{color:oklch(from red calc(l*.5) c h)}", ".a{color:#890000}"],
    [".a{color:color(from red srgb r g b)}", ".a{color:red}"],
    [".a{color:color(from red display-p3 r g b)}", ".a{color:red}"],
    [".a{color:color(from red xyz x y z)}", ".a{color:red}"],
    [".a{color:color(from red srgb r g)}", ".a{color:color(from red srgb r g)}", { errors: ["invalid number of arguments in color()"] }],
    [".a{color:color(from red)}", ".a{color:color(from red)}", { errors: ["invalid color space in color()"] }],
    [".a{color:rgb(from red)}", ".a{color:rgb(from red)}", { errors: ["invalid number of arguments in rgb()"] }],
    [".a{color:rgb(from currentcolor r g b)}", ".a{color:rgb(from currentcolor r g b)}"],
    [".a{color:rgb(from hsl(120 100% 50%) r g b)}", ".a{color:lime}"],
    [".a{color:rgb(from rgb(1 2 3/.5) r g b)}", ".a{color:#01020380}"],
    [".a{color:ictcp(50% 0 0)}", ".a{color:ictcp(50% 0 0)}"],
    [".a{color:jzazbz(50% 0 0)}", ".a{color:jzazbz(50% 0 0)}"],
    [".a{color:jzczhz(50% 0 0)}", ".a{color:jzczhz(50% 0 0)}"],
    [".a{color:color(rec2100-pq 1 0 0)}", ".a{color:color(rec2100-pq 1 0 0)}"],
    [".a{color:color(rec2100-hlg 1 0 0)}", ".a{color:color(rec2100-hlg 1 0 0)}"],
    [".a{color:color(rec2100-linear 1 0 0)}", ".a{color:color(rec2100-linear 1 0 0)}"],
    [".a{color:transparent}", ".a{color:#0000}"],
    [".a{color:rebeccapurple}", ".a{color:#639}"],
    [".a{color:ButtonText}", ".a{color:ButtonText}"],
    [".a{color:#f00}", ".a{color:red}"],
    [".a{color:#ff0000ff}", ".a{color:red}"],
    [".a{color:#ff000080}", ".a{color:#ff000080}"],
    [".a{color:#FF0}", ".a{color:#FF0}"],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:color(srgb .039216 .784314 .117647/50%);background:color(srgb .75 .333333 .25);fill:color(srgb .5792 .294419 .251104)}", { options: { convertColor: ColorType.SRGB } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:#0ac81e80;background:#bf5540;fill:#944b40}", { options: { convertColor: ColorType.HEX } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:rgb(10 200 30/.5);background:rgb(191 85 64);fill:rgb(148 75 64)}", { options: { convertColor: ColorType.RGB } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:hsl(126.315789 90.47619% 41.176471%/50%);background:hsl(10 50% 50%);fill:hsl(7.921231 39.515179% 41.515174%)}", { options: { convertColor: ColorType.HSL } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:hwb(126.315789 3.921569% 21.568627%/50%);background:hwb(10 25% 25%);fill:hwb(7.921231 25.110379% 42.080031%)}", { options: { convertColor: ColorType.HWB } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:lab(70.561098 -64.999835 63.337712/50%);background:lab(50.033225 42.528328 34.043521);fill:lab(41.096379 30.382877 21.164663)}", { options: { convertColor: ColorType.LAB } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:lch(70.561098 90.75596 135.742007/50%);background:lch(50.033225 54.475867 38.676939);fill:lch(41.096379 37.027857 34.861007)}", { options: { convertColor: ColorType.LCH } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:oklab(.722824 -.190905 .142999/50%);background:oklab(.580007 .118816 .076993);fill:oklab(.5 .086603 .05)}", { options: { convertColor: ColorType.OKLAB } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:oklch(.722824 .238523 143.164617/50%);background:oklch(.580007 .141581 32.943351);fill:oklch(.5 .1 30)}", { options: { convertColor: ColorType.OKLCH } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:color(display-p3 .357555 .772653 .256915/50%);background:color(display-p3 .698519 .357771 .275807);fill:color(display-p3 .541989 .309345 .264482)}", { options: { convertColor: ColorType.DISPLAY_P3 } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:color(xyz-d50 .225637 .415522 .065386/50%);background:color(xyz-d50 .270121 .184465 .052425);fill:color(xyz-d50 .163053 .119248 .047597)}", { options: { convertColor: ColorType.XYZ_D50 } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:color(xyz .210129 .41465 .081244/50%);background:color(xyz .257149 .179748 .069288);fill:color(xyz .156049 .116816 .062883)}", { options: { convertColor: ColorType.XYZ_D65 } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:color(rec2020 .424623 .727843 .216421/50%);background:color(rec2020 .594805 .324441 .215538);fill:color(rec2020 .445817 .264747 .203572)}", { options: { convertColor: ColorType.REC2020 } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:color(a98-rgb .442811 .779119 .221187/50%);background:color(a98-rgb .658916 .335989 .261895);fill:color(a98-rgb .513514 .29942 .260958)}", { options: { convertColor: ColorType.A98_RGB } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:color(prophoto-rgb .402241 .68429 .244522/50%);background:color(prophoto-rgb .525155 .324905 .21628);fill:color(prophoto-rgb .393419 .265707 .204976)}", { options: { convertColor: ColorType.PROPHOTO_RGB } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:color(srgb-linear .003035 .57758 .012983/50%);background:color(srgb-linear .522522 .090842 .050876);fill:color(srgb-linear .294806 .070506 .051319)}", { options: { convertColor: ColorType.SRGB_LINEAR } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:device-cmyk(95% 0 85% 21.568627%/50%);background:device-cmyk(0 55.555556% 66.666667% 25%);fill:device-cmyk(0 49.167932% 56.646422% 42.080031%)}", { options: { convertColor: ColorType.CMYK } }],
    [".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", ".a{color:rgb(10 200 30/.5);background:hsl(10 50% 50%);fill:oklch(.5 .1 30)}", { options: { convertColor: ColorType.DPSYS } }],
    [".a{color:color-mix(in hsl,white,blue)}", ".a{color:#9f9fdf}"],
    [".a{color:color-mix(in hsl,blue,white)}", ".a{color:#9f9fdf}"],
    [".a{color:color-mix(in hwb,white,blue)}", ".a{color:#8080ff}"],
    [".a{color:color-mix(in hwb,blue,black)}", ".a{color:navy}"],
    [".a{color:color-mix(in hsl,red,black)}", ".a{color:#602020}"],
    [".a{color:hsl(-480 100% 50%)}", ".a{color:blue}"],
    [".a{color:hwb(-120 0% 0%)}", ".a{color:blue}"],
    [".a{color:hwb(480 10% 10%)}", ".a{color:#1ae61a}"],
    [".a{color:hwb(120 50 0)}", ".a{color:#80ff80}"],
    [".a{color:hwb(from red h 20 b)}", ".a{color:#f33}"],
    [".a{color:hwb(from red h 20% b)}", ".a{color:#f33}"],
    [".a{color:hsl(from red h 50 l)}", ".a{color:#bf4040}"],
    [".a{color:hsl(from red h calc(s - 20) l)}", ".a{color:#e61a1a}"],
    [".a{color:hsl(from #f88 h s calc(l/2))}", ".a{color:#c40000}"],
    [".a{color:hwb(from #f88 h calc(w/3) b)}", ".a{color:#ff2d2d}"],
    [".a{color:hsl(from rgb(1 2 3/.5) h s l)}", ".a{color:#01020380}"],
    [".a{color:oklch(from rgb(1 2 3/none) l c h)}", ".a{color:#01020300}"],
    [".a{color:rgb(from rgb(1 2 3/.5) r g b/1)}", ".a{color:#010203}"],
    [".a{color:oklch(from var(--a) l c h)}", ".a{color:oklch(from var(--a) l c h)}"],
];

export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ColorType, EnumToken, ModuleCaseTransformEnum, ModuleScopeEnumOptions, transformSync) {

    describe("color functions", function () {

        for (const [css, expected, { options = {}, errors = [], throws = null } = {}] of tests) {

            const name = css.replace(/\s+/g, ' ') + (Object.keys(options).length > 0 ? ' ' + JSON.stringify(options) : '');

            it(name, async function () {

                if (throws != null) {
                    let messages = [];

                    try {
                        await transform(css, { resolveImport: false, ...options });
                    } catch (error) {
                        messages.push(error.message);
                    }

                    try {
                        transformSync(css, { resolveImport: false, ...options });
                    } catch (error) {
                        messages.push(error.message);
                    }

                    expect(messages.length).equals(2);
                    expect(messages.every((message) => message.startsWith(throws))).equals(true);
                    return;
                }

                for (const result of [
                    await transform(css, { resolveImport: false, ...options }),
                    transformSync(css, { resolveImport: false, ...options }),
                ]) {
                    expect(result.code).equals(expected);
                    expect(result.errors.map((error) => error.message)).deep.equals(errors);
                }
            });
        }
    });
}
