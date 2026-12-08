import { ColorType, EnumToken, Features } from "../../../dist/ast/types.js";
import { isOkLabClose as okLabClose } from "../../../dist/syntax/color/utils/distance.js";
import { AstArena } from "../../../dist/ast/arena.js";

/**
 * compare a color token id with another token id or a plain color object
 */
function isOkLabClose(arena, color1, color2, threshold) {
    return okLabClose(arena, color1, typeof color2 == "number" ? color2 : arena.fromObject(color2), threshold);
}

export function run(describe, expect, it, transform, parse, render) {
    describe("alpha() color", function () {
        it("hex #1", function () {
            return transform(
                `
:root {
--marker:  teal;
--palemarker:  alpha(from var(--marker) / 0.7);

}

body {

/* rgba(0, 128, 128, 0.7) */
color: var(--palemarker);
}`,
                {
                    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`body {
 color: #008080b3
}`),
            );
        });

        it("hex #2", function () {
            return transform(
                `
:root {
--marker:  #008080b3;
--palemarker:  alpha(from var(--marker) );

}

body {

/* teal */
color: var(--palemarker);
}
`,
                {
                    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`body {
 color: #008080b3
}`),
            );
        });

        it("hex #3", function () {
            return transform(
                `
:root {
--marker:  #008080b3;
--palemarker:  alpha(from var(--marker) / none);

}

body {

/* teal */
color: var(--palemarker);
}
`,
                {
                    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`body {
 color: #00808000
}`),
            );
        });

        it("oklch() #4", function () {
            return transform(
                `
:root {
--mycolor:  oklch(60% 0.25 315 / 0.3);
}

body {

/* teal */
color: alpha(from var(--mycolor) / 80%);
}
`,
                {
                    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`body {
 color: #b538e3cc
}`),
            );
        });

        it("color-mix() #4", function () {
            return transform(
                `
:root {
--mycolor:  oklch(60% 0.25 315 / 0.3);
}

body {

background-color: color-mix(in oklab,white,black);
/* teal */
color: alpha(from color-mix(in oklab,white,black) / 80%);
}
`,
                {
                    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`body {
 background-color: #636363;
 color: #636363cc
}`),
            );
        });

        it("color-mix() #5", function () {
            return transform(
                `
:root {
--mycolor:  oklch(60% 0.25 315 / 0.3);
}

body {

background-color: OkLcH(from color-mix(in oklab,white 80%,black 80%) l c h / 20%);
/* teal */
color: alpha(from OkLcH(from color-mix(in oklab,white 80%,black 80%)  l    c  h)/20%); 
}
`,
                {
                    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`body {
 background-color: #63636333;
 color: #63636333
}`),
            );
        });

        it("color-mix() #6", function () {
            return transform(
                `
:root {
--mycolor:  oklch(60% 0.25 315 / 0.3);
}

body {

background-color: OkLcH(from OkLcH(from peru  l    c  h) l c calc(h / 2) / 20%);
/* teal */
color: alpha(from OkLcH(from OkLcH(from peru  l    c  h) l c calc(h / 2) / 20%)/20%); 
}
`,
                {
                    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`body {
 background-color: #d9796833;
 color: #d9796833
}`),
            );
        });

        it("color-mix() #7", function () {
            return transform(
                `
:root {
--mycolor:  oklch(60% 0.25 315 / 0.8);
}
    .s {
    
    color:
 alpha(from var(--mycolor)  / calc(alpha * 0.5));

`,
                {
                    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`.s {
 color: #b538e366
}`),
            );
        });

        it("color-mix() #8", function () {
            return transform(
                `
   
:root {
--mycolor:  oklch(60% 0.25 315 / 0.8);
}
    .s {
    
    color:
 alpha(from var(--mycolor)  / calc(alpha * 0.5));
    }
        .bar.bar {
 color: alpha(from red/calc(pi / 0))
}
        .bar {
 color: alpha(from red/calc(0 / 0))
}

    .s {
/* teal */
color: alpha(from OkLcH(from OkLcH(from peru  l    c  h) l c calc(h / 2) / 20% )/calc(20% / 0)); 
 `,
                {
                    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`.s {
 color: #b538e366
}
.bar {
 &.bar {
  color: red
 }
 & {
  color: #f000
 }
}
.s {
 color: alpha(from #d9796833/calc(1/0*1%))
}`),
            );
        });

        it("color-mix() #9", function () {
            return transform(
                `

:root {
--mycolor:  pink;
}
    .s {
    
    color:
 alpha(from var(--mycolor)  / calc(alpha * 0.5));
background: color(srgb 1 0.752941 0.796078 / 0.5);


`,
                {
                    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`.s {
 color: #ffc0cb80;
 background: #ffc0cb80
}`),
            );
        });

        it("color-mix() #10", function () {
            return transform(
                `

:root {
--mycolor:  pink;
}
    .s {
    
    color:
 alpha(from var(--mycolor)  / none);
background: color(srgb 1 0.752941 0.796078 / none);


`,
                {
                    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`.s {
 color: #ffc0cb00;
 background: #ffc0cb00
}`),
            );
        });

        it("color-mix() #11", function () {
            return transform(
                `

:root {
--mycolor:  device-cmyk(none 0.81 0.81 0.3);
}
    .s {
    
    color:
 alpha(from var(--mycolor)  / none);


`,
                {
                    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`.s {
 color: alpha(from #b32222/none)
}`),
            );
        });

        it("color-mix() #11", function () {
            return transform(
                `

:root {
--mycolor:  device-cmyk(none 0.81 0.81 0.3);
}
    .s {
    
    color:
 alpha(from var(--mycolor)  / calc(alpha * 0.5));


`,
                {
                    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`.s {
 color: alpha(from #b32222/calc(alpha*.5))
}`),
            );
        });

        it("color-mix() #12", function () {
            return transform(
                `

:root {
--mycolor:  device-cmyk(none 0.81 0.81 0.3);
}
    .s {
    
    color:
 alpha(from var(--mycolor)  / none);


`,
                {
                    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`.s {
 color: alpha(from #b32222/none)
}`),
            );
        });
    });
}
