
export function run(describe, expect, it, transform) {

    describe('Parse angle', function () {

        it('angle #1', function () {
            return transform(`
.transform { transform: rotate(0.75turn, 2.356194rad, 100grad); }`).then(result => expect(result.code).equals(`.transform{transform:rotate(270deg,135deg,90deg)}`));
        });
        it('angle #2', function () {
            return transform(`
.transform { background: conic-gradient(black 0.75turn, green 2.356194rad, blue 100grad); }`).then(result => expect(result.code).equals(`.transform{background:conic-gradient(#000 270deg,green 150grad,blue 90deg)}`));
        });
        it('angle #3', function () {
            return transform(`
.transform { background: conic-gradient(black 0.75turn, black 2.356194rad, blue 100grad); }`).then(result => expect(result.code).equals(`.transform{background:conic-gradient(#000 270deg 135deg,blue 90deg)}`));
        });
    });

    describe("zero angles", function () {
        it("a zero angle keeps its unit where a unitless zero is not an angle #1", async function () {
            for (const [css, expected] of [
                // <angle>: the unit is required
                [".a{rotate:0deg}", ".a{rotate:0deg}"],
                [".a{rotate:0turn}", ".a{rotate:0deg}"],
                [".a{rotate:x 0deg}", ".a{rotate:x 0deg}"],
                [".a{offset-rotate:reverse 45deg;offset-rotate:0deg}", ".a{offset-rotate:0deg}"],
                [".a{font-style:oblique 0deg}", ".a{font-style:oblique 0deg}"],
                [".a{image-orientation:0deg}", ".a{image-orientation:0deg}"],
                [".a{offset-path:ray(0deg closest-side)}", ".a{offset-path:ray(0deg closest-side)}"],
                // [ <angle> | <zero> ]: the transform functions, hue-rotate() and the gradients
                [".a{transform:rotate(0deg) scale(var(--s))}", ".a{transform:rotate(0)scale(var(--s))}"],
                [".a{filter:hue-rotate(0deg) blur(var(--b))}", ".a{filter:hue-rotate(0)blur(var(--b))}"],
                [".a{background:linear-gradient(0deg,red,blue)}", ".a{background:linear-gradient(0,red,blue)}"],
                [".a{background:linear-gradient(to top,red,blue)}", ".a{background:linear-gradient(0,red,blue)}"],
                [".a{background:repeating-conic-gradient(red 0deg 10deg,blue 10deg 20deg)}", ".a{background:repeating-conic-gradient(red 0 10deg,blue 10deg 20deg)}"],
                // <hue> is <number> | <angle>
                [".a{color:hsl(0deg 50% 50% / var(--a))}", ".a{color:hsl(0 50% 50%/var(--a))}"],
            ]) {
                const result = await transform(css, { beautify: false });

                expect(result.code, css).equals(expected);
                expect((await transform(result.code, { validation: true, lenient: false })).errors, css).deep.equals([]);
            }
        });
    });
}
