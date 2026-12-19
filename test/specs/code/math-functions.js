
// [css, expected output, { options, errors, throws }]: the errors are empty unless they are specified
const tests = [
    [".a{width:calc(1px + 2px)}", ".a{width:3px}"],
    [".a{width:calc(infinity*1px)}", ".a{width:calc(1/0*1px)}"],
    [".a{width:calc(-infinity*1px)}", ".a{width:calc(-1/0*1px)}"],
    [".a{width:calc(1px/0)}", ".a{width:calc(1px/0)}"],
    [".a{width:calc(1px*infinity + 1px)}", ".a{width:calc(1px*1/0 + 1px)}"],
    [".a{width:calc(NaN*1px)}", ".a{width:calc(NaN*1px)}"],
    [".a{width:calc(infinity - infinity)}", ".a{width:calc(NaN)}"],
    [".a{width:calc(infinity + infinity)}", ".a{width:calc(1/0)}"],
    [".a{width:calc(infinity*0)}", ".a{width:calc(NaN)}"],
    [".a{width:calc(1/infinity)}", ".a{width:0}"],
    [".a{width:calc(infinity/infinity)}", ".a{width:calc(NaN)}"],
    [".a{width:calc(infinity*-1)}", ".a{width:calc(-1/0)}"],
    [".a{width:calc(-infinity*-2)}", ".a{width:calc(1/0)}"],
    [".a{width:calc(infinity + 1px)}", ".a{width:calc(1/0 + 1px)}"],
    [".a{width:calc(1 - infinity)}", ".a{width:calc(-1/0)}"],
    [".a{width:calc(0*infinity)}", ".a{width:calc(NaN)}"],
    [".a{width:calc(pi*1px)}", ".a{width:3.141593px}"],
    [".a{width:calc(e*1px)}", ".a{width:2.718282px}"],
    [".a{width:calc((1px))}", ".a{width:1px}"],
    [".a{width:calc( (1px + 2px)*2 )}", ".a{width:6px}"],
    [".a{width:calc(1px + (2px - (3px)))}", ".a{width:0}"],
    [".a{width:calc(1px*2px)}", ".a{width:calc(1px*2px)}"],
    [".a{width:calc(1/3*1px)}", ".a{width:calc(1px/3)}"],
    [".a{width:calc(1px + 1em + 2px + 2em)}", ".a{width:calc(3px + 3em)}"],
    [".a{width:calc(100% - 10px)}", ".a{width:calc(100% - 10px)}"],
    [".a{width:calc(50% + 50%)}", ".a{width:100%}"],
    [".a{width:min(1px,2px)}", ".a{width:1px}"],
    [".a{width:min(1px,1em)}", ".a{width:min(1px,1em)}"],
    [".a{width:min(1px)}", ".a{width:1px}"],
    [".a{width:min()}", ".a{width:min()}"],
    [".a{width:max(1px,2px,3px)}", ".a{width:3px}"],
    [".a{width:max(1%,2%)}", ".a{width:2%}"],
    [".a{width:clamp(1px,2px,3px)}", ".a{width:clamp(1px,2px,3px)}"],
    [".a{width:clamp(1px,2em,3px)}", ".a{width:clamp(1px,2em,3px)}"],
    [".a{width:clamp(none,2px,3px)}", ".a{width:clamp(none,2px,3px)}"],
    [".a{width:clamp(1px,5px,none)}", ".a{width:clamp(1px,5px,none)}"],
    [".a{width:clamp(1px,2px)}", ".a{width:clamp(1px,2px)}"],
    [".a{width:round(5px,2px)}", ".a{width:6px}"],
    [".a{width:round(up,5px,2px)}", ".a{width:6px}"],
    [".a{width:round(down,5px,2px)}", ".a{width:4px}"],
    [".a{width:round(nearest,5px,2px)}", ".a{width:6px}"],
    [".a{width:round(to-zero,5px,2px)}", ".a{width:4px}"],
    [".a{width:round(5px,0px)}", ".a{width:calc(NaN*1px)}"],
    [".a{width:round(5.5)}", ".a{width:6}"],
    [".a{width:mod(5px,3px)}", ".a{width:2px}"],
    [".a{width:mod(-5px,3px)}", ".a{width:1px}"],
    [".a{width:rem(5px,3px)}", ".a{width:2px}"],
    [".a{width:rem(-5px,3px)}", ".a{width:-2px}"],
    [".a{width:rem(5px,0px)}", ".a{width:rem(5px,0px)}"],
    [".a{width:sin(90deg)}", ".a{width:1}"],
    [".a{width:sin(1turn)}", ".a{width:0}"],
    [".a{width:sin(100grad)}", ".a{width:1}"],
    [".a{width:sin(1.5707963268rad)}", ".a{width:1}"],
    [".a{width:sin(pi/2)}", ".a{width:1}"],
    [".a{width:cos(0)}", ".a{width:1}"],
    [".a{width:tan(45deg)}", ".a{width:1}"],
    [".a{width:asin(1)}", ".a{width:90deg}"],
    [".a{width:acos(1)}", ".a{width:0deg}"],
    [".a{width:atan(1)}", ".a{width:45deg}"],
    [".a{width:atan2(1,1)}", ".a{width:45deg}"],
    [".a{width:atan2(1px,1px)}", ".a{width:45deg}"],
    [".a{width:atan2(1px,1em)}", ".a{width:atan2(1px,1em)}"],
    [".a{width:sqrt(4)}", ".a{width:2}"],
    [".a{width:sqrt(-1)}", ".a{width:sqrt(-1)}"],
    [".a{width:pow(2,3)}", ".a{width:8}"],
    [".a{width:pow(2)}", ".a{width:pow(2)}"],
    [".a{width:pow(2px,2)}", ".a{width:pow(2px,2)}"],
    [".a{width:exp(1)}", ".a{width:exp(1)}"],
    [".a{width:exp(0)}", ".a{width:1}"],
    [".a{width:log(1)}", ".a{width:0}"],
    [".a{width:log(8,2)}", ".a{width:3}"],
    [".a{width:log(0)}", ".a{width:log(0)}"],
    [".a{width:hypot(3px,4px)}", ".a{width:5px}"],
    [".a{width:hypot(3px)}", ".a{width:3px}"],
    [".a{width:hypot(3px,4em)}", ".a{width:hypot(3px,4em)}"],
    [".a{width:abs(-1px)}", ".a{width:1px}"],
    [".a{width:abs(-1em)}", ".a{width:1em}"],
    [".a{width:sign(-1px)}", ".a{width:-1}"],
    [".a{width:sign(0)}", ".a{width:0}"],
    [".a{width:sign(1em)}", ".a{width:1}"],
    [".a{width:calc(1px + abs(-2px))}", ".a{width:3px}"],
    [".a{width:calc(sin(30deg)*10px)}", ".a{width:5px}"],
    [".a{width:calc(1px + var(--a))}", ".a{width:calc(1px + var(--a))}"],
    [".a{width:calc(2*(1px + var(--a)))}", ".a{width:calc(2*(1px + var(--a)))}"],
    [".a{width:calc((1px + 2em)/2)}", ".a{width:calc(.5px + 1em)}"],
    [".a{width:calc((var(--a))/2*4)}", ".a{width:calc(var(--a)/2*4)}"],
    [".a{width:calc(2*var(--a)*3)}", ".a{width:calc(2*var(--a)*3)}"],
    [".a{width:calc(1px - (1em + 2px))}", ".a{width:calc(-1px - 1em)}"],
    [".a{width:calc(1px - (1em - 2px))}", ".a{width:calc(3px - 1em)}"],
    [".a{width:calc(0px + 1em)}", ".a{width:1em}"],
    [".a{width:calc(1px + -1px)}", ".a{width:0}"],
    [".a{width:calc(1px+2px)}", "", { errors: ["malformed calc() expression"] }],
    [".a{width:calc(1px +2px)}", "", { errors: ["malformed calc() expression"] }],
    [".a{width:calc(1px + )}", "", { errors: ["malformed calc() expression"] }],
    [".a{width:calc( + 1px)}", "", { errors: ["malformed calc() expression"] }],
    [".a{width:calc(1px 2px)}", "", { errors: ["malformed calc() expression"] }],
    [".a{width:calc()}", "", { errors: ["malformed calc() expression"] }],
    [".a{width:calc(1px * )}", "", { errors: ["malformed calc() expression"] }],
    [".a{width:calc(1s + 100ms)}", ".a{width:1.1s}"],
    [".a{width:calc(1turn + 90deg)}", ".a{width:450deg}"],
    [".a{width:calc(1hz + 1khz)}", ".a{width:1001Hz}"],
    [".a{width:calc(96dpi + 1dppx)}", ".a{width:2x}"],
    [".a{width:calc(1px/3)}", ".a{width:calc(1px/3)}"],
    [".a{width:calc(2px/4)}", ".a{width:.5px}"],
    [".a{width:calc(10px*1/3)}", ".a{width:calc(10px/3)}"],
    [".a{width:calc(1px/*c*/ + 2px)}", ".a{width:3px}"],
    [".a{width:calc(1px + 2px/**/)}", ".a{width:3px}"],
    [".a{width:calc(foo + 1px)}", ".a{width:calc(foo + 1px)}"],
    [".a{width:progress(1px,0px,2px)}", ".a{width:progress(1px,0,2px)}"],
    [".a{width:progress(5,0,10)}", ".a{width:progress(5,0,10)}"],
    [".a{width:calc-size(auto,size)}", ".a{width:calc-size(auto,size)}"],
    [".a{width:calc-size(auto,size + 10px)}", ".a{width:calc-size(auto,size + 10px)}"],
    [".a{width:calc(1px*(2 + 3))}", ".a{width:5px}"],
    [".a{width:calc(1px/(2 + 3))}", ".a{width:.2px}"],
    [".a{width:calc((1 + 2)*(1px + 1em))}", ".a{width:calc(3*(1px + 1em))}"],
    [".a{width:calc(1px*1e400)}", ".a{width:calc(1/0*1px)}"],
    [".a{width:calc(1px + env(a))}", ".a{width:calc(1px + env(a))}"],
    [".a{width:calc(100vh - (1rem + 2rem))}", ".a{width:calc(100vh - 3rem)}"],
    [".a{width:calc(attr(data-x px) + 1px)}", ".a{width:calc(attr(data-x px) + 1px)}"],
    [".a{width:calc(1px + min(2px,3px))}", ".a{width:3px}"],
    [".a{width:calc(1px + min(2px,3em))}", ".a{width:calc(1px + min(2px,3em))}"],
    [".a{width:calc(-1*(1px + 1em))}", ".a{width:calc(-1px - 1em)}"],
    [".a{width:calc(1px*-1)}", ".a{width:-1px}"],
    [".a{width:calc(1 + 2)}", ".a{width:3}"],
    [".a{width:random(1px,2px)}", ".a{width:random(1px,2px)}"],
    [".a{width:calc(10px - 2*3px)}", ".a{width:4px}"],
    [".a{width:calc(5px + 10%*2)}", ".a{width:calc(5px + 20%)}"],
    [".a{rotate:calc(1turn + 90deg)}", ".a{rotate:450deg}"],
    [".a{rotate:calc(0.25turn + 100grad + 1rad)}", ".a{rotate:4.142rad}"],
    [".a{transition-duration:calc(1s + 100ms)}", ".a{transition-duration:1.1s}"],
    [".a{opacity:calc(1/3)}", ".a{opacity:calc(1/3)}"],
    [".a{line-height:calc(1 + .5)}", ".a{line-height:1.5}"],
    [".a{flex-grow:calc(1 + 2)}", ".a{flex-grow:3}"],
    [".a{z-index:calc(1 + 2)}", ".a{z-index:3}"],
    [".a{image-resolution:calc(96dpi + 1dppx)}", ".a{image-resolution:2x}"],
    [".a{opacity:calc(infinity)}", ".a{opacity:calc(infinity)}"],
    [".a{opacity:calc(NaN)}", ".a{opacity:calc(NaN)}"],
    [".a{flex-grow:calc(1/infinity)}", ".a{flex-grow:0}"],
    [".a{width:calc(INFINITY*1px)}", ".a{width:calc(1/0*1px)}"],
    [".a{top:calc(0)}", ".a{top:0}"],
    [".a{animation-duration:calc(2*500ms)}", ".a{animation-duration:1s}"],
    [".a{width:calc(1 + infinity)}", ".a{width:calc(1/0)}"],
    [".a{width:calc(-1*infinity)}", ".a{width:calc(-1/0)}"],
    [".a{width:calc(1 - -infinity)}", ".a{width:calc(1/0)}"],
    [".a{width:calc(infinity + -1)}", ".a{width:calc(1/0)}"],
    [".a{width:calc(infinity - 1)}", ".a{width:calc(1/0)}"],
    [".a{width:calc(infinity*-infinity)}", ".a{width:calc(-1/0)}"],
    [".a{width:calc(-infinity*-infinity)}", ".a{width:calc(1/0)}"],
    [".a{width:calc(-infinity - infinity)}", ".a{width:calc(-1/0)}"],
    [".a{width:calc(-infinity + -infinity)}", ".a{width:calc(-1/0)}"],
    [".a{width:calc(pi*infinity)}", ".a{width:calc(1/0)}"],
    [".a{width:round(down,-5px,2px)}", ".a{width:-6px}"],
    [".a{width:round(-5px,2px)}", ".a{width:-4px}"],
    [".a{width:round(up,-5px,2px)}", ".a{width:-4px}"],
    [".a{width:round(to-zero,-5px,2px)}", ".a{width:-4px}"],
    [".a{width:round(5px,-2px)}", ".a{width:6px}"],
    [".a{width:round(2.5)}", ".a{width:3}"],
    [".a{width:round(up,2.1)}", ".a{width:3}"],
    [".a{width:round(5px)}", ".a{width:round(5px)}"],
    [".a{width:round(5px,2em)}", ".a{width:round(5px,2em)}"],
    [".a{width:mod(5px,3em)}", ".a{width:mod(5px,3em)}"],
    [".a{width:rem(5px,3em)}", ".a{width:rem(5px,3em)}"],
    [".a{width:atan2(90deg,1rad)}", ".a{width:.16turn}"],
    [".a{width:abs(-5%)}", ".a{width:5%}"],
    [".a{width:abs(2px - 5px)}", ".a{width:3px}"],
    [".a{width:hypot(3%,4%)}", ".a{width:5%}"],
    [".a{width:hypot(3,4)}", ".a{width:5}"],
    [".a{width:calc(2*abs(-1em))}", ".a{width:2em}"],
];

export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ColorType, EnumToken, ModuleCaseTransformEnum, ModuleScopeEnumOptions, transformSync) {

    describe("math functions", function () {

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
