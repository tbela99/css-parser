import { ColorType, Features } from "../../../dist/ast/types.js";
import { AstArena } from "../../../dist/ast/arena.js";
import { parseDeclarations } from "../../../dist/parser/parse.js";
import { PropertySet } from "../../../dist/parser/declaration/set.js";
import { properties } from "../../../dist/data/properties.json.js";
import { renderValue } from "../../../dist/printer/render.js";

export function run(describe, expect, it, transform, parse, render, dirname, readFile) {
    const options = {
        minify: true,
        features: Features.DEFAULT,
    };
    const marginPadding = `

.test {
margin: 10px 0 10px 5px;
top: 4px;
padding: 2px 0 0 0;
padding-left: 25px;
padding-right: 25px;
padding-top: 25px;
}

.test {
margin-right: 0px;
padding-right: 0;
padding-top: 0
}

.test {

margin-bottom: 0px;
text-align: justify;
}

.test {

padding-left: 0px;
margin-top: 0px;
`;
    const borderRadius1 = `

.test {
border-radius: 4px 3px 6px / 2px 4px;
border-top-left-radius: 4px 5px;
`;
    const borderRadius2 = `

.test {border-top-left-radius: 4px 2px;
border-top-right-radius: 3px 4px;
border-bottom-right-radius: 6px 2px;
border-bottom-left-radius: 3px 4px;
`;
    const borderRadius3 = `

.test input[type="text"] {

    border-bottom-width: 2px;
    border-left-width: thin;;
    border-right-width: thin;
    border-top-width:2px;;;

`;
    const borderColor = `

.test input[type="text"] {
border-top-color: gold;
border-right-color: red;
border-bottom-color: gold;
border-left-color: red;
`;
    const outline1 = `

a:focus {
  outline: medium none; }

a:focus {
  outline-color: currentColor; }

`;
    const outline2 = `

a:focus {
  outline: thin #dedede; }

a:focus {
  outline-style: dotted; }

`;
    const inset1 = `

a:focus {    
top: auto;
    bottom: auto;
    left: auto;
    right: auto; }

`;
    const font1 = `
html, body {
    font-family: Verdana, sans-serif;
    font-size: 15px;
    line-height: 1.5;
    font-weight: bold;
}
`;
    const font2 = `
samp {
font: small-caps bold 24px/1 sans-serif;
  font-family: monospace, serif;
  font-size: 1em; 
  line-height: 1.19em;
  }
`;
    const background1 = `
p {

  background: url(images/bg.gif) no-repeat left top;
  background-color: red;
}

`;
    const background2 = `
a:focus {

background: left 5% / 15% 60% repeat-x url("../../media/examples/star.png"); 
background-size: cover;
}

`;
    const background3 = `

a{
background: center / contain no-repeat url("../../media/examples/firefox-logo.svg"),            
#eee 35% url("../../media/examples/lizard.png");
background-size: cover, contain;

}
`;
    describe("shorthand", function () {
        it("margin padding #1", function () {
            return transform(marginPadding, options).then((result) =>
                expect(result.code).equals(".test{margin:0 0 0 5px;top:4px;padding:0;text-align:justify}"),
            );
        });
        it("border-radius #2", function () {
            return transform(borderRadius1, options).then((result) =>
                expect(result.code).equals(".test{border-radius:4px 3px 6px/5px 4px 2px}"),
            );
        });
        it("border-radius #3", function () {
            return transform(borderRadius2, options).then((result) =>
                expect(result.code).equals(".test{border-radius:4px 3px 6px/2px 4px}"),
            );
        });
        it("border-width #4", function () {
            return transform(borderRadius3, options).then((result) =>
                expect(result.code).equals(".test input[type=text]{border-width:2px thin}"),
            );
        });
        it("border-color #5", function () {
            return transform(borderColor, options).then((result) =>
                expect(result.code).equals(".test input[type=text]{border-color:gold red}"),
            );
        });
        it("outline #6", function () {
            return transform(outline1, options).then((result) => expect(result.code).equals("a:focus{outline:0}"));
        });
        it("outline #7", function () {
            return transform(outline2, options).then((result) =>
                expect(result.code).equals("a:focus{outline:#dedede dotted thin}"),
            );
        });
        it("inset #8", function () {
            return transform(inset1, options).then((result) => expect(result.code).equals("a:focus{inset:auto}"));
        });
        it("font #9", function () {
            return transform(font1, options).then((result) =>
                expect(result.code).equals("html,body{font-family:Verdana,sans-serif;font-size:15px;line-height:1.5;font-weight:700}"),
            );
        });
        it("font #10", function () {
            return transform(font2, options).then((result) =>
                expect(result.code).equals("samp{font:small-caps 700 1em/1.19em monospace,serif}"),
            );
        });
        it("background #11", function () {
            return transform(background1, options).then((result) =>
                expect(result.code).equals("p{background:url(images/bg.gif)red no-repeat}"),
            );
        });
        it("background #12", function () {
            return transform(background2, options).then((result) =>
                expect(result.code).equals("a:focus{background:url(../../media/examples/star.png)repeat-x 0 5%/cover}"),
            );
        });
        it("background #13", function () {
            return transform(background3, options).then((result) =>
                expect(result.code).equals(
                    "a{background:url(../../media/examples/firefox-logo.svg)no-repeat 50%/cover,url(../../media/examples/lizard.png)#eee 35%/contain}",
                ),
            );
        });

        it("border #14", function () {
            return transform(
                `a{
        border: #333 solid;
        border-width: 2px;
        }`,
                options,
            ).then((result) => expect(result.code).equals("a{border:#333 solid 2px}"));
        });

        it("border #15", function () {
            return transform(
                `
.test input[type="text"] {

border: #333 solid 1px;
    border-bottom-width: 2px;
    border-left-width: thin;;
    border-right-width: thin;
    border-top-width:2px;;;

        }`,
                options,
            ).then((result) => expect(result.code).equals(".test input[type=text]{border:#333 solid 1px;border-width:2px thin}"));
        });

        it("border #16", function () {
            return transform(
                `
.test input[type="text"] {

border: #333 solid 1px;
    border-bottom-width: 2px;
    border-left-width: medium;;
    border-right-width: medium;
    border-top-width:2px;;;

        }`,
                options,
            ).then((result) => expect(result.code).equals(".test input[type=text]{border:#333 solid 1px;border-width:2px medium}"));
        });

        it("border #17", function () {
            return transform(
                `
.test input[type="text"] {

border: #333 solid 1px;
    border-bottom-width: 2px;
    border-left-width: medium;;
    border-right-width: medium;
    border-top-width:2px;;;
    border-bottom-width: medium;
    border-top-width:medium;;;

        }`,
                options,
            ).then((result) => expect(result.code).equals(".test input[type=text]{border:#333 solid}"));
        });

        it("clamp & calc #18", function () {
            return transform(
                `
@media all {
    html {
        font-family: Blanco, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol";
        font-size: clamp(12px, 0.8rem + 0.25vw, 20px);
        font-weight: 400;
        line-height: 1.7;
    }
}
`,
                options,
            ).then((result) =>
                expect(result.code).equals(
                    'html{font-family:Blanco,system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif,Apple Color Emoji,Segoe UI Emoji,Segoe UI Symbol;font-size:clamp(12px,.8rem + .25vw,20px);font-weight:400;line-height:1.7}',
                ),
            );
        });

        it("shorthand parsing #19", function () {
            return transform(
                `
@media all {
    html {
        font-family: Blanco, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol";
        font-size: clamp(12px, 0.8rem + 0.25vw, 20px);
        font-weight: 400;
        line-height: 1.7;
    }
}

button.jetpack-instant-search__overlay-close {
    align-items: center;
    appearance: none;
    background-image: none;
    background-position: initial;
    background-size: initial;
    background-repeat: initial;
    background-attachment: initial;
    background-origin: initial;
    background-clip: initial;
    border-top: none;
    border-right: none;
    border-left: none;
    border-image: initial;
    border-bottom: 1px solid rgb(230, 241, 245);
    border-radius: 0px;
    box-shadow: none;
    cursor: pointer;
    display: flex;
    height: 61px;
    justify-content: center;
    line-height: 1;
    margin: 0px;
    outline: none;
    padding: 0px;
    text-decoration: none;
    text-shadow: none;
    text-transform: none;
    width: 60px;
    background-color: transparent !important;
}

`,
                options,
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`html {
 font-family: Blanco,system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif,Apple Color Emoji,Segoe UI Emoji,Segoe UI Symbol;
 font-size: clamp(12px,.8rem + .25vw,20px);
 font-weight: 400;
 line-height: 1.7
}
button.jetpack-instant-search__overlay-close {
 align-items: center;
 appearance: none;
 background-image: none;
 background-position: initial;
 background-size: initial;
 background-repeat: initial;
 background-attachment: initial;
 background-origin: initial;
 background-clip: initial;
 border-top: 0;
 border-right: 0;
 border-left: 0;
 border-image: initial;
 border-bottom: 1px solid #e6f1f5;
 border-radius: 0;
 box-shadow: none;
 cursor: pointer;
 display: flex;
 height: 61px;
 justify-content: center;
 line-height: 1;
 margin: 0;
 outline: 0;
 padding: 0;
 text-decoration: none;
 text-shadow: none;
 text-transform: none;
 width: 60px;
 background-color: #0000!important
}`),
            );
        });

        it("shorthand parsing #20", function () {
            return transform(
                `

a {
overflow-x: hidden;
overflow-y: hidden;

}
`,
                options,
            ).then((result) =>
                expect(render(result.arena, result.ast, { minify: false }).code).equals(`a {
 overflow: hidden
}`),
            );
        });

        it("shorthand parsing #21", function () {
            return transform(`

    .foo {
        
    list-style: lower-roman url("img/shape.png") outside;
    }
`).then((result) => expect(result.code).equals(`.foo{list-style:lower-roman url(img/shape.png)}`));
        });

        it("shorthand parsing #22", function () {
            return transform(`

._19_u :focus { outline: none !important; }
`).then((result) => expect(result.code).equals(`._19_u :focus{outline:0!important}`));
        });

        it("shorthand parsing #23", function () {
            return transform(`

._19_u :focus {
        container-name: none;
        container-type: size;
    }
`).then((result) => expect(result.code).equals(`._19_u :focus{container:none/size}`));
        });

        it("shorthand parsing #24", function () {
            return transform(`

._19_u :focus {
    container-name: none;
    container-type: normal;
 }
`).then((result) => expect(result.code).equals(`._19_u :focus{container:none}`));
        });
    });

    it("shorthand parsing #25", function () {
        return transform(`

.foo {
font-weight: bold;
background-position: center center;
background-image: url("logo.png");
}

`).then((result) =>
            expect(result.code).equals(`.foo{font-weight:700;background-position:50%;background-image:url(logo.png)}`),
        );
    });

    it("shorthand parsing #26", function () {
        return transform(`

._19_u :focus { outline: none !important; }
}

`).then((result) => expect(result.code).equals(`._19_u :focus{outline:0!important}`));
    });

    it("shorthand parsing #27", function () {
        return transform(`

.pure-table-bordered tbody > tr:last-child > td {
    border-bottom-width: 0;
    border-top-width: 0;
    border-left-width: 0;
    border-right-width: 0;
    border-color: #34edc7;
    border-style: none;
}
`).then((result) => expect(result.code).equals(`.pure-table-bordered tbody>tr:last-child>td{border:#34edc7 0}`));
    });

    it("shorthand parsing #28", function () {
        return transform(
            `

    .scale {
  border-radius: 0 0 calc(0.25rem - 1px) calc(0.25rem - 10px);
}
  
`,
            { beautify: true, validation: true },
        ).then((result) =>
            expect(result.code).equals(`.scale {
 border-radius: 0 0 calc(.25rem - 1px) calc(.25rem - 10px)
}`),
        );
    });

    it("shorthand parsing #29", function () {
        return transform(
            `

a {
scroll-timeline-name: --bard;
scroll-timeline-axis: block;
scroll-padding-top: 0px;
scroll-padding-right: 500px;
scroll-padding-bottom: 0px;
scroll-padding-left: 500px;
scroll-margin-top: 0px;
scroll-margin-right: 500px;
scroll-margin-bottom: 0px;
scroll-margin-left: 500px;

color: color-mix(in lab, device-cmyk(0.091777 0.043303 0.312816 0.000000) 100%, yellow);
color: device-cmyk(0 81% 81% 30%);

`,
            {
                beautify: true,
                features: Features.DEFAULT | Features.EXPAND_NESTING_RULES,
                convertColor: ColorType.LAB,
                removeDuplicateDeclarations: ["color"],
            },
        ).then((result) =>
            expect(result.code).equals(`a {
 scroll-timeline: --bard;
 scroll-padding: 0 500px;
 scroll-margin: 0 500px;
 color: color-mix(in lab,lab(94.02018 -12.307625 31.793079) 100%,lab(97.607008 -15.749828 93.393591));
 color: lab(39.925089 56.756846 39.364791)
}`),
        );
    });
    it("grid-template #30", function () {
        return transform(
            `
  
#item3 {
grid-template-areas:
    "head head"
    "nav  main"
    ".  foot";
  grid-template-columns: 60px 60px;
  grid-template-rows: 40px  ;
}
`,
            {
                beautify: true,
            },
        ).then((result) =>
            expect(result.code).equals(`#item3 {
 grid-template: "head head"40px"nav main"". foot"/60px 60px
}`),
        );
    });
    it("grid-row/grid-column #31", function () {
        return transform(
            `
    
#item3 {
  background-color: blue;
  grid-row-start: span 7 ;
  grid-row-end: 2;
  grid-column-start: span 2 ;
  grid-column-end: 7;
}
`,
            {
                beautify: true,
            },
        ).then((result) =>
            expect(result.code).equals(`#item3 {
 background-color: blue;
 grid-area: span 7/span 2/2/7
}`),
        );
    });
    it("grid-row/grid-column #32", function () {
        return transform(
            `
    
#item3 {
  background-color: blue;
  grid-row: span 7 ;
  grid-row-end: 2;
  grid-column-start: span 2 ;
  grid-column-end: 7;
}
`,
            {
                beautify: true,
            },
        ).then((result) =>
            expect(result.code).equals(`#item3 {
 background-color: blue;
 grid-area: span 7/span 2/2/7
}`),
        );
    });
    it("grid-row/grid-column #33", function () {
        return transform(
            `
    
#item3 {
  background-color: blue;
  grid-row: span 7 ;
  grid-row-end: 2;
  grid-column-start: span 2 ;
}
`,
            {
                beautify: true,
            },
        ).then((result) =>
            expect(result.code).equals(`#item3 {
 background-color: blue;
 grid-row: span 7/2;
 grid-column-start: span 2
}`),
        );
    });
    it("grid-row/grid-column #34", function () {
        return transform(
            `
    
  .sidebar {
 grid-row: 2;
 grid-row-end: 2;
 grid-column: 2;
 grid-area: sidebar
}
`,
            {
                beautify: true,
            },
        ).then((result) =>
            expect(result.code).equals(`.sidebar {
 grid-area: sidebar
}`),
        );
    });
    it("-ms-grid-row-span and -ms-grid-column-span are a number of tracks", async function () {
        const features = Features.DEFAULT | Features.REMOVE_PREFIXES;

        for (const [css, expected] of [
            [".a{-ms-grid-column:2;-ms-grid-column-span:3}", ".a{grid-column:2/span 3}"],
            [".a{-ms-grid-row:2;-ms-grid-row-span:2}", ".a{grid-row:2/span 2}"],
            [".a{-ms-grid-column-span:var(--n)}", ".a{grid-column-end:span var(--n)}"],
            [".a{-ms-grid-row-span:inherit}", ".a{grid-row-end:inherit}"],
        ]) {
            expect((await transform(css, { features })).code).equals(expected);
        }
    });
    it("grid-row/grid-column #35", function () {
        return transform(
            `
    
  .footer{
     -ms-grid-row:4;
     -ms-grid-column:1;
     -ms-grid-column-span:2;
  }

`,
            {
                features: Features.DEFAULT | Features.REMOVE_PREFIXES,
                beautify: true,
            },
        ).then((result) =>
            expect(result.code).equals(`.footer {
 grid-area: 4/1/auto/span 2
}`),
        );
    });
    it("padding-inline/padding-block/margin-inline/margin-block #36", function () {
        return transform(
            `
.a {
padding-inline-start: 1px;
padding-inline-end: 1px;
padding-block-start: 0px;
padding-block-end: 10%;
margin-inline-start: auto;
margin-inline-end: auto;
margin-block-start: 0;
margin-block-end: 0px;
}
`,
            {
                beautify: true,
            },
        ).then((result) =>
            expect(result.code).equals(`.a {
 padding-inline: 1px;
 padding-block: 0 10%;
 margin-inline: auto;
 margin-block: 0
}`),
        );
    });
    it("padding-inline/padding-block/margin-inline/margin-block #37", function () {
        return transform(
            `
.a {
margin-inline: 10px 5px;
margin-inline-start: 2px;
margin-block-end: 5px;
margin-block: 3px;
padding-block: 1em;
padding-block-end: 2em;
padding-inline: 4px 6px;
padding-inline-end: 4px;
}
`,
            {
                beautify: true,
            },
        ).then((result) =>
            expect(result.code).equals(`.a {
 margin-inline: 2px 5px;
 margin-block: 3px;
 padding-block: 1em 2em;
 padding-inline: 4px
}`),
        );
    });
    it("padding-inline/padding-block/margin-inline/margin-block #38", function () {
        return transform(
            `
.a {
margin-inline-start: 1px !important;
margin-inline-end: 1px !important;
margin-block: var(--gap);
margin-block-start: 1px;
padding-inline-start: 1px;
padding-block-end: 1px;
}
`,
            {
                beautify: true,
            },
        ).then((result) =>
            expect(result.code).equals(`.a {
 margin-inline: 1px!important;
 margin-block: var(--gap);
 margin-block-start: 1px;
 padding-inline-start: 1px;
 padding-block-end: 1px
}`),
        );
    });
    it("border-block-start/border-block-end #39", function () {
        return transform(
            `
.a {
border-block-start-width: 1px;
border-block-start-style: solid;
border-block-start-color: red;
border-block-end-color: blue;
border-block-end-style: dashed;
border-block-end-width: thick;
}
`,
            {
                beautify: true,
            },
        ).then((result) =>
            expect(result.code).equals(`.a {
 border-block-width: 1px thick;
 border-block-style: solid dashed;
 border-block-color: red blue
}`),
        );
    });
    it("border-block-start/border-block-end #40", function () {
        return transform(
            `
.a {
border-block-start: 1px solid red;
border-block-start-color: blue;
border-block-end: thick double #00f;
border-block-end-style: dotted;
}
.b {
border-block-end: medium none currentcolor;
}
.c {
border-block-start-width: 1px;
border-block-start-style: solid;
}
`,
            {
                beautify: true,
            },
        ).then((result) =>
            expect(result.code).equals(`.a {
 border-block-start: blue solid 1px;
 border-block-end: blue dotted thick
}
.b {
 border-block-end: 0
}
.c {
 border-block-start-width: 1px;
 border-block-start-style: solid
}`),
        );
    });
    it("border-block-start/border-block-end overridden by border #41", function () {
        return transform(
            `
.a {
border-block-end-color: red;
border: 1px solid;
border-block-end-width: 2px;
border-block-end-style: dashed;
}
.b {
border-block-start-width: 2px;
border-block-start-style: dashed;
border-block-start-color: red;
border-block: 1px solid;
}
`,
            {
                beautify: true,
            },
        ).then((result) =>
            expect(result.code).equals(`.a {
 border-block-end-color: red;
 border: 1px solid;
 border-block-end-width: 2px;
 border-block-end-style: dashed
}
.b {
 border-block: 1px solid
}`),
        );
    });
    it("border-block-start/border-block-end overridden by the physical sides #42", function () {
        return Promise.all([
            // border-bottom is border-block-end in the horizontal writing mode
            transform(
                `
.a {
border-block-end-color: red;
border-bottom-color: blue;
border-block-end-width: 2px;
border-block-end-style: solid;
}
`,
                {
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`.a {
 border-block-end-color: red;
 border-bottom-color: blue;
 border-block-end-width: 2px;
 border-block-end-style: solid
}`),
            ),
            // border-inline never sets border-block-end
            transform(
                `
.b {
border-block-end-color: red;
border-inline: 1px solid;
border-block-end-width: 2px;
border-block-end-style: solid;
}
`,
                {
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`.b {
 border-block-end: red solid 2px;
 border-inline: 1px solid
}`),
            ),
        ]);
    });
    it("border-block-start/border-block-end !important #43", function () {
        return transform(
            `
.a {
border-block-end-color: blue !important;
border-block-end: 1px solid red;
}
.b {
border-block-start: 1px solid red !important;
border-block-start-color: blue !important;
}
.c {
border-block-start-width: 1px !important;
border-block-start-style: solid !important;
border-block-start-color: red !important;
}
`,
            {
                beautify: true,
            },
        ).then((result) =>
            expect(result.code).equals(`.a {
 border-block-end-color: blue!important;
 border-block-end: 1px solid red
}
.b {
 border-block-start: blue solid 1px!important
}
.c {
 border-block-start: red solid 1px!important
}`),
        );
    });
    it("border-block-start/border-block-end css-wide keywords #44", function () {
        return transform(
            `
.a {
border-block-end: inherit;
border-block-end-color: red;
}
.b {
border-block-start-color: red;
border-block-start: unset;
border-block-start-width: 2px;
}
.c {
border-block-end-color: initial;
border-block-end-style: solid;
border-block-end-width: 1px;
}
`,
            {
                beautify: true,
            },
        ).then((result) =>
            expect(result.code).equals(`.a {
 border-block-end: inherit;
 border-block-end-color: red
}
.b {
 border-block-start-color: red;
 border-block-start: unset;
 border-block-start-width: 2px
}
.c {
 border-block-end-color: initial;
 border-block-end-style: solid;
 border-block-end-width: 1px
}`),
        );
    });
    it("border-block-start/border-block-end var() #45", function () {
        return transform(
            `
.a {
border-block-end-color: red;
border-block-end: var(--border);
border-block-end-width: 2px;
}
.b {
border-block-start-color: var(--color);
border-block-start-style: solid;
border-block-start-width: 1px;
}
`,
            {
                beautify: true,
            },
        ).then((result) =>
            expect(result.code).equals(`.a {
 border-block-end-color: red;
 border-block-end: var(--border);
 border-block-end-width: 2px
}
.b {
 border-block-start-color: var(--color);
 border-block-start-style: solid;
 border-block-start-width: 1px
}`),
        );
    });
    describe("shorthand regressions", function () {
        // [description, input, expected, options]
        const cases = [
            ["a color function rendered as a name keeps the whitespace", "a{box-shadow:rgb(255 0 0) 1px 1px}", "a{box-shadow:red 1px 1px}"],
            ["a color function in a border keeps the whitespace", "a{border:rgb(255 0 0) solid 1px}", "a{border:red solid 1px}"],
            ["the whitespace after a function is dropped", "a{background:url(a.png) no-repeat}", "a{background:url(a.png)no-repeat}"],
            ["an !important longhand is not merged into a shorthand", "a{border-color:blue !important;border:1px solid red}", "a{border-color:blue!important;border:1px solid red}"],
            ["!important declarations are merged together", "a{border:1px solid red !important;border-color:blue !important}", "a{border:blue solid 1px!important}"],
            ["a shorthand does not override an !important longhand", "a{margin-top:1px !important;margin:0}", "a{margin-top:1px!important;margin:0}"],
            ["!important longhands are merged", "a{margin-inline-start:1px !important;margin-inline-end:1px !important}", "a{margin-inline:1px!important}"],
            ["a CSS-wide keyword is not merged", "a{border:inherit;border-color:red}", "a{border:inherit;border-color:red}"],
            ["a CSS-wide keyword shorthand overrides the longhands", "a{margin-top:1px;margin:inherit}", "a{margin:inherit}"],
            ["a shorthand overrides a CSS-wide keyword longhand", "a{padding-bottom:unset;position:relative;padding:16px}", "a{position:relative;padding:16px}"],
            ["a longhand is not moved before a shorthand that overrides it", "a{margin-inline-start:1px;margin:0;margin-inline-end:2px}", "a{margin-inline-start:1px;margin:0;margin-inline-end:2px}"],
            ["a declaration is not moved before `all`", "a{color:red;all:unset;color:blue}", "a{all:unset;color:blue}"],
            ["the longhands of a side are merged into the side, not into `border`", "a{border-top-width:1px;border-top-style:solid;border-top-color:red}", "a{border-top:red solid 1px}"],
            ["`border` has a single width", "a{border:#333 solid 1px;border-width:2px thin}", "a{border:#333 solid 1px;border-width:2px thin}"],
            ["`border` has a single color", "a{border-color:red blue;border-style:solid;border-width:1px}", "a{border-color:red blue;border-style:solid;border-width:1px}"],
            ["`border` is computed", "a{border-width:1px;border-style:solid;border-color:red}", "a{border:red solid 1px}"],
            ["border-block is computed", "a{border-block-width:1px;border-block-style:solid;border-block-color:red}", "a{border-block:red solid 1px}"],
            ["border-block is merged with its longhands", "a{border-block:1px solid red;border-block-color:blue}", "a{border-block:blue solid 1px}"],
            ["border-block has a single width", "a{border-block:1px solid red;border-block-end-width:2px}", "a{border-block:1px solid red;border-block-end-width:2px}"],
            ["border-block has a single color", "a{border-block:1px solid red;border-block-end-color:blue}", "a{border-block:1px solid red;border-block-end-color:blue}"],
            ["border-block longhands are not moved before border", "a{border-block-start-color:red;border:0;border-block-start-width:1px}", "a{border-block-start-color:red;border:0;border-block-start-width:1px}"],
            ["`none` is not minified into `0` when the style is set after", "a{border-block:none;border-style:inherit}", "a{border-block:none;border-style:inherit}"],
            ["a keyword of a shorthand is expanded", "a{margin-inline:auto;margin-inline-start:1px}", "a{margin-inline:1px auto}"],
            ["overflow sets both axes", "a{overflow:auto;overflow-x:hidden}", "a{overflow:hidden auto}"],
            ["flex is not computed without flex-basis", "a{flex-grow:1;flex-shrink:0}", "a{flex-grow:1;flex-shrink:0}"],
            ["an !important flex-grow is not flex", "a{flex-grow:0 !important}", "a{flex-grow:0!important}"],
            ["flex is merged with its longhands", "a{flex:auto;flex-grow:2}", "a{flex:2 auto}"],
            ["the omitted values of flex are known: `flex: 1` is `flex: 1 1 0%`", "a{flex:1;flex-grow:2}", "a{flex:2}"],
            ["a longhand is not moved before an alias with another value", "a{flex-wrap:nowrap;-webkit-flex-direction:row;flex-direction:column}", "a{flex-wrap:nowrap;-webkit-flex-direction:row;flex-direction:column}"],
            ["the sides of border-block are merged", "a{border-block-start:1px solid red;border-block-end:1px solid red}", "a{border-block:red solid 1px}"],
            ["a side of border-block is merged with the longhands", "a{border-block-start-width:1px;border-block-start-style:solid;border-block-start-color:red;border-block-end:1px solid red}", "a{border-block:red solid 1px}"],
            ["a side of border-block is merged with border-block", "a{border-block:1px solid red;border-block-end:1px solid red}", "a{border-block:red solid 1px}"],
            ["the sides of border-block are kept when they are shorter", "a{border-block:1px solid red;border-block-end:2px solid red}", "a{border-block:1px solid red;border-block-end:2px solid red}"],
            ["the sides of border-block are kept when they differ", "a{border-block-start:1px solid red;border-block-end:thick dotted red}", "a{border-block-start:1px solid red;border-block-end:thick dotted red}"],
            ["a side of border-block with var() is not merged", "a{border-block-start:var(--b);border-block-end:1px solid}", "a{border-block-start:var(--b);border-block-end:1px solid}"],
            ["a longhand that follows grid-area is merged", "a{grid-area:1/2/3/4;grid-row-start:5}", "a{grid-area:5/2/3/4}"],
            ["grid-row that follows grid-area is merged", "a{grid-area:1/2/3/4;grid-row:5}", "a{grid-area:5/2/auto/4}"],
            ["grid-row and grid-column are merged into grid-area", "a{grid-row:1/3;grid-column:2/4}", "a{grid-area:1/2/3/4}"],
            ["a zero percentage basis of flex is the omitted basis", "a{flex:1 0%}", "a{flex:1}"],
            ["a zero percentage basis of flex is the omitted basis in a three values flex", "a{flex:1 1 0%}", "a{flex:1}"],
            // keepZeroUnit: a zero percentage is not a zero length
            ["a zero percentage of flex-basis keeps its unit", "a{flex-basis:0%}", "a{flex-basis:0%}"],
            ["a zero length basis is not the omitted basis", "a{flex:none;flex-basis:0px}", "a{flex:0 0 0}"],
            // mapping: the well known values with a shorter equivalent value
            ["flex: initial is its equivalent value", "a{flex:initial}", "a{flex:0 auto}"],
            ["flex: initial is merged with its longhands", "a{flex:initial;flex-grow:2}", "a{flex:2 auto}"],
            ["the other css-wide keywords of flex are kept", "a{flex:inherit}", "a{flex:inherit}"],
            // default: a value that sets the initial values of every longhand is the first default value
            ["a default value of a shorthand is the first default value", "a{background:none}", "a{background:0 0}"],
            ["a shorthand of initial values is the first default value", "a{columns:auto auto}", "a{columns:auto}"],
            ["a value that sets a longhand that is not initial is kept", "a{background:padding-box}", "a{background:padding-box}"],
            ["list-style: none is not the initial value", "a{list-style:none}", "a{list-style:none}"],
            ["the initial values of list-style", "a{list-style-type:disc;list-style-position:outside;list-style-image:none}", "a{list-style:disc}"],
            ["flex: none is folded", "a{flex-grow:0;flex-shrink:0;flex-basis:auto}", "a{flex:none}"],
            // interleave: the size of a row follows its string
            [
                "the row sizes of grid-template follow their strings",
                "a{grid-template-areas:'a b' 'c d';grid-template-rows:10px 20px;grid-template-columns:1fr 1fr}",
                "a{grid-template:'a b'10px'c d'20px/1fr 1fr}",
            ],
            [
                "the line names of the rows are kept where they are",
                "a{grid-template-areas:'a' 'b';grid-template-rows:[x] 10px;grid-template-columns:1fr}",
                "a{grid-template:[x]'a'10px'b'/1fr}",
            ],
            [
                "the areas of grid-template are omitted when they are none",
                "a{grid-template-areas:none;grid-template-rows:10px 20px;grid-template-columns:1fr}",
                "a{grid-template:10px 20px/1fr}",
            ],
            [
                "repeat() is not a size of a row of the areas",
                "a{grid-template-areas:'a' 'b';grid-template-rows:repeat(2,1fr);grid-template-columns:1fr}",
                "a{grid-template-areas:'a''b';grid-template-rows:repeat(2,1fr);grid-template-columns:1fr}",
            ],
            // grid-template is merged into grid, like grid-row in grid-area
            ["grid-template is merged into grid", "a{grid-template:none;grid-auto-rows:auto;grid-auto-columns:auto;grid-auto-flow:row}", "a{grid:none}"],
            ["the longhands of grid-template are merged into grid", "a{grid-template-rows:none;grid-template-columns:none;grid-template-areas:none;grid-auto-rows:auto;grid-auto-columns:auto;grid-auto-flow:row}", "a{grid:none}"],
            ["the track sizes of grid-template are merged into grid", "a{grid-template:auto 1fr/auto 1fr;grid-auto-rows:auto;grid-auto-columns:auto;grid-auto-flow:row}", "a{grid:auto 1fr/auto 1fr}"],
            ["the areas of grid-template are merged into grid", "a{grid-template:'a b' 10px 'c d' 20px/1fr 2fr;grid-auto-rows:auto;grid-auto-columns:auto;grid-auto-flow:row}", "a{grid:'a b'10px'c d'20px/1fr 2fr}"],
            ["repeat() is merged into grid", "a{grid-template:repeat(2,1fr)/auto;grid-auto-rows:auto;grid-auto-columns:auto;grid-auto-flow:row}", "a{grid:repeat(2,1fr)/auto}"],
            ["the initial value of grid-auto-flow is omitted", "a{grid:1fr/2fr;grid-auto-flow:row}", "a{grid:1fr/2fr}"],
            ["a longhand of grid-template is merged into grid", "a{grid:none;grid-template-rows:1fr}", "a{grid:1fr/none}"],
            ["grid overrides grid-template", "a{grid-template:1fr/auto;grid:none}", "a{grid:none}"],
            // the implicit grid is not the initial value: grid-template is kept
            ["grid-auto-rows that is not initial is not merged into grid", "a{grid-template:none;grid-auto-rows:10px;grid-auto-columns:auto;grid-auto-flow:row}", "a{grid-template:none;grid-auto-rows:10px;grid-auto-columns:auto;grid-auto-flow:row}"],
            ["grid-auto-flow that is not initial is not merged into grid", "a{grid-template:1fr/2fr;grid-auto-rows:auto;grid-auto-columns:auto;grid-auto-flow:column}", "a{grid-template:1fr/2fr;grid-auto-rows:auto;grid-auto-columns:auto;grid-auto-flow:column}"],
            ["auto-flow is kept", "a{grid:auto-flow/1fr}", "a{grid:auto-flow/1fr}"],
            ["the sides of border-block are merged with its sets", "a{border-block-start:1px solid blue;border-block-end:1px solid;border-block-width:2px}", "a{border-block-start:blue solid 2px;border-block-end:solid 2px}"],
            ["a side of border-block is merged with its longhands", "a{border-block-start:1px solid red;border-block-start-color:blue}", "a{border-block-start:blue solid 1px}"],
            ["a longhand of a side with var() is not merged into the side", "a{border-block-start:solid;border-block-start-style:var(--x)}", "a{border-block-start:solid;border-block-start-style:var(--x)}"],
            ["the colors of the sides are compared", "a{border-block-start:thick double #00f;border-block-end:thick double blue}", "a{border-block:blue double thick}"],
            ["the colors with another alpha are not equal", "a{border-block-start:thick double #00f;border-block-end:thick double #0000ff80}", "a{border-block-start:thick double blue;border-block-end:thick double #0000ff80}"],
            ["the values of a set are deduplicated", "a{margin:1px 2px 1px 2px}", "a{margin:1px 2px}"],
            ["the colors of a set are deduplicated", "a{border-color:red #f00}", "a{border-color:red}"],
            ["a sum of zero is not empty", "a{width:calc(0% + 0px)}", "a{width:0}"],
            ["a sum of zero keeps the unit in a calculation", "a{width:max(1px,calc(0% + 0px) * 2)}", "a{width:1px}"],
            ["a longhand is not moved before an alias", "a{flex-wrap:nowrap;-webkit-flex-direction:column;flex-direction:column}", "a{flex-wrap:nowrap;-webkit-flex-direction:column;flex-direction:column}"],
            ["a CSS-wide keyword is not merged into font", "a{font-family:inherit;font-size:100%;line-height:1.15}", "a{font-family:inherit;font-size:100%;line-height:1.15}"],
            ["-webkit-margin-end is margin-inline-end", "a{-webkit-margin-end:1px}", "a{margin-inline-end:1px}", { features: Features.DEFAULT | Features.REMOVE_PREFIXES }],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });
    describe("border-inline, border-inline-start, border-inline-end", function () {
        // [description, input, expected, options]
        const cases = [
            ["border-inline is computed", "a{border-inline-width:1px;border-inline-style:solid;border-inline-color:red}", "a{border-inline:red solid 1px}"],
            ["border-inline is merged with its longhands", "a{border-inline:1px solid red;border-inline-color:blue}", "a{border-inline:blue solid 1px}"],
            ["border-inline has a single width", "a{border-inline:1px solid red;border-inline-end-width:2px}", "a{border-inline:1px solid red;border-inline-end-width:2px}"],
            ["border-inline has a single color", "a{border-inline:1px solid red;border-inline-end-color:blue}", "a{border-inline:1px solid red;border-inline-end-color:blue}"],
            ["the longhands of a side are merged into the side, not into border-inline", "a{border-inline-start-width:1px;border-inline-start-style:solid;border-inline-start-color:red}", "a{border-inline-start:red solid 1px}"],
            ["the sides of border-inline are merged", "a{border-inline-start:1px solid red;border-inline-end:1px solid red}", "a{border-inline:red solid 1px}"],
            ["a side of border-inline is merged with the longhands", "a{border-inline-start-width:1px;border-inline-start-style:solid;border-inline-start-color:red;border-inline-end:1px solid red}", "a{border-inline:red solid 1px}"],
            ["a side of border-inline is merged with border-inline", "a{border-inline:1px solid red;border-inline-end:1px solid red}", "a{border-inline:red solid 1px}"],
            ["a side of border-inline is merged with its longhands", "a{border-inline-start:1px solid red;border-inline-start-color:blue}", "a{border-inline-start:blue solid 1px}"],
            ["the sides of border-inline are kept when they are shorter", "a{border-inline:1px solid red;border-inline-end:2px solid red}", "a{border-inline:1px solid red;border-inline-end:2px solid red}"],
            ["the sides of border-inline are kept when they differ", "a{border-inline-start:1px solid red;border-inline-end:thick dotted red}", "a{border-inline-start:1px solid red;border-inline-end:thick dotted red}"],
            ["the sides of border-inline are merged with its sets", "a{border-inline-start:1px solid blue;border-inline-end:1px solid;border-inline-width:2px}", "a{border-inline-start:blue solid 2px;border-inline-end:solid 2px}"],
            ["the colors of the sides of border-inline are compared", "a{border-inline-start:thick double #00f;border-inline-end:thick double blue}", "a{border-inline:blue double thick}"],
            ["the longhands of border-inline-color are merged", "a{border-inline-start-color:var(--c);border-inline-end-color:var(--c)}", "a{border-inline-color:var(--c)}"],
            ["a side of border-inline with var() is not merged", "a{border-inline-start:var(--b);border-inline-end:1px solid}", "a{border-inline-start:var(--b);border-inline-end:1px solid}"],
            ["a longhand of a side with var() is not merged into the side", "a{border-inline-start:solid;border-inline-start-style:var(--x)}", "a{border-inline-start:solid;border-inline-start-style:var(--x)}"],
            ["a CSS-wide keyword side of border-inline is not merged", "a{border-inline-end:inherit;border-inline-end-color:red}", "a{border-inline-end:inherit;border-inline-end-color:red}"],
            ["!important border-inline declarations are merged together", "a{border-inline:1px solid red !important;border-inline-color:blue !important}", "a{border-inline:blue solid 1px!important}"],
            ["an !important side of border-inline is not overridden", "a{border-inline-end-color:blue !important;border-inline-end:1px solid red}", "a{border-inline-end-color:blue!important;border-inline-end:1px solid red}"],
            ["border-inline longhands are not moved before border", "a{border-inline-start-color:red;border:0;border-inline-start-width:1px}", "a{border-inline-start-color:red;border:0;border-inline-start-width:1px}"],
            ["border-inline longhands are not moved before a physical side", "a{border-inline-end-color:red;border-right-color:blue;border-inline-end-width:2px;border-inline-end-style:solid}", "a{border-inline-end-color:red;border-right-color:blue;border-inline-end-width:2px;border-inline-end-style:solid}"],
            ["border-block never sets border-inline", "a{border-inline-end-color:red;border-block:1px solid;border-inline-end-width:2px;border-inline-end-style:solid}", "a{border-inline-end:red solid 2px;border-block:1px solid}"],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });
    describe("overscroll-behavior", function () {
        // [description, input, expected, options]
        const cases = [
            ["overscroll-behavior is computed", "a{overscroll-behavior-x:contain;overscroll-behavior-y:none}", "a{overscroll-behavior:contain none}"],
            ["overscroll-behavior is computed with a single value", "a{overscroll-behavior-x:contain;overscroll-behavior-y:contain}", "a{overscroll-behavior:contain}"],
            ["overscroll-behavior sets both axes", "a{overscroll-behavior:auto;overscroll-behavior-y:none}", "a{overscroll-behavior:auto none}"],
            ["overscroll-behavior is merged with its longhands", "a{overscroll-behavior:none contain;overscroll-behavior-x:contain}", "a{overscroll-behavior:contain}"],
            ["a single longhand is not computed", "a{overscroll-behavior-x:contain}", "a{overscroll-behavior-x:contain}"],
            ["a longhand is not moved before a logical longhand", "a{overscroll-behavior-x:contain;overscroll-behavior-inline:none;overscroll-behavior-y:contain}", "a{overscroll-behavior-x:contain;overscroll-behavior-inline:none;overscroll-behavior-y:contain}"],
            ["a CSS-wide keyword overscroll-behavior is not merged", "a{overscroll-behavior:inherit;overscroll-behavior-x:none}", "a{overscroll-behavior:inherit;overscroll-behavior-x:none}"],
            ["overscroll-behavior does not override an !important longhand", "a{overscroll-behavior-x:none !important;overscroll-behavior:contain}", "a{overscroll-behavior-x:none!important;overscroll-behavior:contain}"],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });
    describe("all", function () {
        // [description, input, expected, options]
        const cases = [
            ["the declarations that precede `all` are discarded", "a{color:red;margin:0;all:unset;width:1px}", "a{all:unset;width:1px}"],
            ["the shorthands that precede `all` are discarded", "a{border-block:1px solid red;all:unset;border-block-color:blue}", "a{all:unset;border-block-color:blue}"],
            ["the declarations that follow `all` are merged", "a{margin-top:1px;all:unset;margin-bottom:1px;margin-left:0;margin-right:0;margin-top:1px}", "a{all:unset;margin:1px 0}"],
            ["`all` does not reset the custom properties, direction and unicode-bidi", "a{--x:1;direction:rtl;unicode-bidi:embed;color:red;all:initial}", "a{--x:1;direction:rtl;unicode-bidi:embed;all:initial}"],
            ["`all` does not override the !important declarations", "a{color:red !important;margin:0 !important;all:unset;color:blue}", "a{color:red!important;margin:0!important;all:unset}"],
            ["an !important `all` overrides the !important declarations that precede it", "a{color:red !important;all:unset !important}", "a{all:unset!important}"],
            ["an !important `all` overrides the declarations that follow it and are not !important", "a{all:unset !important;color:red;--y:2;direction:rtl;width:1px !important}", "a{all:unset!important;--y:2;direction:rtl;width:1px!important}"],
            ["an !important `all` overrides the declarations that follow it in any order", "a{color:red;all:unset !important;color:blue;margin:0}", "a{all:unset!important}"],
            ["an !important `all` overrides the invalid declarations that follow it", "a{all:unset !important;color:foo;border-inline-width-start:2px}", "a{all:unset!important}"],
            ["the !important longhands that follow an !important `all` are merged into border-inline-width and border-inline-color", "a{border-inline-start:1px solid red;all:unset !important;border-inline-start-width:2px !important;border-inline-end-width:2px !important;border-inline-start-color:blue !important;border-inline-end-color:blue !important}", "a{all:unset!important;border-inline-width:2px!important;border-inline-color:blue!important}"],
            ["the !important longhands that follow an !important `all` are merged into border-block-width and border-block-style", "a{border-block-start:1px solid red;all:unset !important;border-block-start-width:2px !important;border-block-end-width:2px !important;border-block-start-style:solid !important;border-block-end-style:solid !important}", "a{all:unset!important;border-block-width:2px!important;border-block-style:solid!important}"],
            ["the !important longhands that follow an !important `all` are merged", "a{all:unset !important;border-block-start-color:blue !important;border-block-end-color:blue !important}", "a{all:unset!important;border-block-color:blue!important}"],
            ["`all` overrides `all`", "a{color:red;all:initial;all:unset}", "a{all:unset}"],
            ["`all` with var() discards the declarations that precede it", "a{color:red;all:var(--x)}", "a{all:var(--x)}"],
            ["the name of `all` is case-insensitive", "a{color:red;ALL:inherit}", "a{all:inherit}"],
            ["an invalid `all` does not discard the declarations", "a{color:red;all:foo}", "a{color:red;all:foo}"],
            ["the comments that precede `all` are kept", "a{/* c */color:red;all:revert}", "a{/* c */all:revert}", { removeComments: false }],
            ["`all` in a nested at-rule", "a{color:red;@media print{color:blue;all:unset;width:0}}", "a{color:red;@media print{all:unset;width:0}}"],
            ["`all` with a nested rule", "a{color:red;.b{color:blue}all:unset}", "a{all:unset;.b{color:blue}}"],
            // `all` is not a descriptor of @font-face: it is not allowed
            ["the descriptors of @font-face are kept", "@font-face{font-family:x;src:url(a.woff);all:unset}", "@font-face{font-family:x;src:url(a.woff)}"],
            ["the descriptors of @page are kept", "@page{margin:1cm;all:unset}", "@page{margin:1cm;all:unset}"],
            ["the keyframes are not changed", "@keyframes k{from{color:red;all:unset}}", "@keyframes k{0%{color:red;all:unset}}"],
            ["the declarations are kept without Features.REMOVE_DUPLICATE_DECLARATIONS", "a{color:red;all:unset;width:1px}", "a{color:red;all:unset;width:1px}", { features: Features.DEFAULT & ~Features.REMOVE_DUPLICATE_DECLARATIONS }],
            ["`all` overrides the declarations preserved by removeDuplicateDeclarations", "a{color:red;color:blue;margin:0;all:unset;width:1px}", "a{all:unset;width:1px}", { removeDuplicateDeclarations: ["color"] }],
            ["`all` overrides the declaration preserved by removeDuplicateDeclarations", "a{color:red;width:1px;all:unset !important}", "a{all:unset!important}", { removeDuplicateDeclarations: "color" }],
            ["an !important `all` overrides the declarations preserved by removeDuplicateDeclarations that follow it", "a{all:unset !important;color:red;color:blue;width:1px}", "a{all:unset!important}", { removeDuplicateDeclarations: ["color"] }],
            ["`all` in removeDuplicateDeclarations overrides the declarations", "a{color:red;all:unset;all:initial}", "a{all:initial}", { removeDuplicateDeclarations: ["all"] }],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }

        it("an !important `all` discards the declarations that precede it and the declarations that follow it", function () {
            return transform(
                `
.s {
    border-inline-start: 1px solid blue;
    border-inline-end: 1px solid;
    border-inline-start-style: solid;
    border-inline-end-style: dotted;
    --not-yet-defined: var(--x) solid;
    color: blue!important;
    all: unset!important;
    border-inline-start-width: 2px;
    border-inline-end-width: 2px;
    border-inline-start-color: #00f;
    border-inline-end-color: #00f;
}
`,
                {
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`.s {
 --not-yet-defined: var(--x) solid;
 all: unset!important
}`),
            );
        });

        it("the !important declarations that follow an !important `all` are computed", function () {
            return transform(
                `
.s {
    border-inline-start: 1px solid blue;
    border-inline-end: 1px solid;
    --not-yet-defined: var(--x) solid;
    color: blue!important;
    all: unset!important;
    border-inline-start-width: 2px!important;
    border-inline-end-width: 2px!important;
    border-inline-start-color: #00f!important;
    border-inline-end-color: #00f!important;
    color: red;
}
`,
                {
                    beautify: true,
                },
            ).then((result) =>
                expect(result.code).equals(`.s {
 --not-yet-defined: var(--x) solid;
 all: unset!important;
 border-inline-width: 2px!important;
 border-inline-color: blue!important
}`),
            );
        });
    });
    describe("declarations overridden by a previous !important declaration", function () {
        // [description, input, expected, options]
        const cases = [
            ["a longhand is overridden by an !important shorthand", "a{margin:0 !important;margin-top:1px}", "a{margin:0!important}"],
            ["a set is overridden by an !important shorthand", "a{border-block:1px solid red !important;border-block-color:blue}", "a{border-block:1px solid red!important}"],
            ["a side is overridden by an !important side", "a{border-block-start:1px solid red !important;border-block-start:none}", "a{border-block-start:1px solid red!important}"],
            ["a side is overridden by an !important shorthand", "a{border-inline:1px solid red !important;border-inline-start:none;border-inline-end-width:2px}", "a{border-inline:1px solid red!important}"],
            ["a longhand is overridden by !important longhands", "a{overscroll-behavior-x:none !important;overscroll-behavior-y:none !important;overscroll-behavior:auto}", "a{overscroll-behavior:none!important}"],
            ["a longhand is overridden by an !important overscroll-behavior", "a{overscroll-behavior:none !important;overscroll-behavior-x:auto}", "a{overscroll-behavior:none!important}"],
            ["a longhand is overridden by an !important background", "a{background:red !important;background-color:blue}", "a{background:red!important}"],
            ["a shorthand is not overridden by an !important longhand", "a{margin-top:0 !important;margin:1px}", "a{margin-top:0!important;margin:1px}"],
            ["a logical longhand is not overridden by an !important physical shorthand", "a{margin:0 !important;margin-block-start:1px}", "a{margin:0!important;margin-block-start:1px}"],
            ["a longhand that is only reset by a shorthand is not overridden", "a{background:red !important;background-blend-mode:multiply}", "a{background:red!important;background-blend-mode:multiply}"],
            ["a vendor prefixed alias is not overridden", "a{margin-inline-start:1px !important;-webkit-margin-start:2px}", "a{margin-inline-start:1px!important;-webkit-margin-start:2px}"],
            ["an !important declaration is not overridden", "a{margin:0 !important;margin-top:1px !important}", "a{margin:1px 0 0!important}"],
            ["a declaration that precedes an !important declaration is not removed", "a{border-block-start-style:solid !important;border-block:none}", "a{border-block-start-style:solid!important;border-block:none}"],
            ["`none` is minified into `0`", "a{border-block:none}", "a{border-block:0}"],
            ["the overridden declarations are kept without Features.REMOVE_DUPLICATE_DECLARATIONS", "a{margin:0 !important;margin-top:1px}", "a{margin:0!important;margin-top:1px}", { features: Features.DEFAULT & ~Features.REMOVE_DUPLICATE_DECLARATIONS }],
            ["the declarations preserved by removeDuplicateDeclarations are kept", "a{margin:0 !important;margin-top:1px}", "a{margin:0!important;margin-top:1px}", { removeDuplicateDeclarations: ["margin-top"] }],
            ["the !important declarations of the keyframes are ignored", "@keyframes k{from{margin:0 !important;margin-top:1px}}", "@keyframes k{0%{margin-top:1px}}"],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });
    describe("`none` is minified into `0`", function () {
        // [description, input, expected, options]
        const cases = [
            ["border", "a{border:none}", "a{border:0}"],
            ["a physical side", "a{border-top:none;border-left:none}", "a{border-top:0;border-left:0}"],
            ["a logical side", "a{border-block-start:none}", "a{border-block-start:0}"],
            ["a side of border-inline", "a{border-inline-end:none}", "a{border-inline-end:0}"],
            ["outline", "a{outline:none}", "a{outline:0}"],
            ["column-rule", "a{column-rule:none}", "a{column-rule:0}"],
            ["a vendor prefixed alias", "a{-webkit-border-before:none}", "a{-webkit-border-before:0}"],
            ["an !important declaration", "a{border-top:none !important}", "a{border-top:0!important}"],
            ["the name and the value are case-insensitive", "a{BORDER-TOP:NONE}", "a{border-top:0}"],
            ["a declaration that sets the color follows it", "a{border-top:none;border-top-color:red}", "a{border-top:red}"],
            ["a declaration that sets the style of another side follows it", "a{border-top:none;border-bottom-style:solid}", "a{border-top:0;border-bottom-style:solid}"],
            ["a declaration that sets the style precedes it is overridden", "a{border-top-style:solid;border-top:none}", "a{border-top:0}"],
            ["an !important declaration that sets the style follows an !important declaration", "a{border-top:none !important;border-top-style:solid}", "a{border-top:0!important}"],
            ["a side is merged with its style", "a{border-top:none;border-top-style:solid}", "a{border-top:solid}"],
            ["`none` is kept when a logical declaration that sets the style follows it", "a{border-top:none;border-block-start-style:solid}", "a{border-top:none;border-block-start-style:solid}"],
            ["`none` is kept when an !important declaration sets the style", "a{border-top-style:solid !important;border-top:none}", "a{border-top-style:solid!important;border-top:none}"],
            ["`none` is kept when an !important declaration sets the style of border", "a{border-style:solid !important;border:none}", "a{border-style:solid!important;border:none}"],
            ["a side is merged with an !important style that follows it", "a{border-top:none !important;border-top-style:solid !important}", "a{border-top:solid!important}"],
            ["outline is merged with its style", "a{outline:none;outline-style:solid}", "a{outline:solid}"],
            ["column-rule is merged with its style", "a{column-rule:none;column-rule-style:solid}", "a{column-rule:solid}"],
            ["`flex: none` is not `flex: 0`", "a{flex:none}", "a{flex:none}"],
            ["`grid-template: 0` is invalid", "a{grid-template:none}", "a{grid-template:none}"],
            ["`list-style: 0` is invalid", "a{list-style:none}", "a{list-style:none}"],
            ["the style `none` with other values is omitted", "a{border-top:1px none red}", "a{border-top:red 1px}"],
            ["the descriptors of @page are not changed", "@page{border-top:none}", "@page{border-top:none}"],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });

    describe("border-image", function () {
        // [description, input, expected, options]
        const cases = [
            [
                // `border` resets `border-image`: the shorthand is closed, it is not constructed from the longhands
                "the border longhands that follow border-image are not merged into border",
                "a{border-image:url(a.png);border-width:1px;border-style:solid;border-color:red}",
                "a{border-image:url(a.png);border-width:1px;border-style:solid;border-color:red}",
            ],
            [
                "the border longhands that precede border-image are merged into border",
                "a{border-width:1px;border-style:solid;border-color:red;border-image:url(a.png)}",
                "a{border:red solid 1px;border-image:url(a.png)}",
            ],
            [
                "a border shorthand that is written is kept",
                "a{border-image:url(a.png);border:1px solid red}",
                "a{border-image:url(a.png);border:1px solid red}",
            ],
            [
                "the longhands are merged, the initial values are omitted",
                "a{border-image-source:url(a.png);border-image-slice:30;border-image-width:1;border-image-outset:0;border-image-repeat:stretch}",
                "a{border-image:url(a.png)30}",
            ],
            [
                "every value",
                "a{border-image-source:url(a.png);border-image-slice:30 fill;border-image-width:2px;border-image-outset:1px;border-image-repeat:round}",
                "a{border-image:url(a.png)30 fill/2px/1px round}",
            ],
            [
                "the width is written before the outset",
                "a{border-image-source:url(a.png);border-image-slice:30;border-image-width:1;border-image-outset:1px;border-image-repeat:stretch}",
                "a{border-image:url(a.png)30/1/1px}",
            ],
            [
                "the slice precedes the width",
                "a{border-image-source:url(a.png);border-image-slice:100%;border-image-width:2px;border-image-outset:0;border-image-repeat:stretch}",
                "a{border-image:url(a.png)100%/2px}",
            ],
            [
                "every value is the initial value",
                "a{border-image-source:none;border-image-slice:100%;border-image-width:1;border-image-outset:0;border-image-repeat:stretch stretch}",
                "a{border-image:none}",
            ],
            ["the initial values of the shorthand are omitted", "a{border-image:url(a.png) 30 / 1 / 0 stretch}", "a{border-image:url(a.png)30}"],
            [
                "the values of the sides that repeat the other sides are omitted",
                "a{border-image:url(a.png) 30 40 30 40 fill / 1 2 1 / 0px round round}",
                "a{border-image:url(a.png)30 40 fill/1 2 round}",
            ],
            [
                "a longhand that follows the shorthand is merged",
                "a{border-image:url(a.png) 30 / 1 / 0 stretch;border-image-repeat:round}",
                "a{border-image:url(a.png)30 round}",
            ],
            [
                "a math function",
                "a{border-image:linear-gradient(red, blue) 27 / calc(1px + 1em) // 2}",
                "a{border-image:linear-gradient(red,blue)27/calc(1px + 1em)//2}",
            ],
            [
                "the longhands are not merged when a longhand is not set",
                "a{border-image-slice:30;border-image-source:url(a.png)}",
                "a{border-image-slice:30;border-image-source:url(a.png)}",
            ],
            [
                "a value that contains var() is not merged",
                "a{border-image:url(a.png) 30;border-image-source:var(--x)}",
                "a{border-image:url(a.png)30;border-image-source:var(--x)}",
            ],
            [
                "a CSS-wide keyword is not merged",
                "a{border-image:url(a.png) 30;border-image-repeat:inherit}",
                "a{border-image:url(a.png)30;border-image-repeat:inherit}",
            ],
            [
                "border resets border-image",
                "a{border-image:url(a.png) 30;border:0;border-image-repeat:round}",
                "a{border-image:url(a.png)30;border:0;border-image-repeat:round}",
            ],
            [
                "an !important shorthand overrides a longhand that is not !important",
                "a{border-image:url(a.png) 30 !important;border-image-repeat:round}",
                "a{border-image:url(a.png)30!important}",
            ],
            [
                "the !important declarations are merged",
                "a{border-image:url(a.png) 30 !important;border-image-repeat:round !important}",
                "a{border-image:url(a.png)30 round!important}",
            ],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });

    describe("percentages that are numbers", function () {
        // [description, input, expected, options]: the properties whose computed value is a number (remapUnits)
        const cases = [
            ["opacity", "a{opacity:50%}", "a{opacity:.5}"],
            ["a number that is not shorter is kept as a percentage", "a{opacity:1%}", "a{opacity:1%}"],
            ["a property defined by another property", "a{stop-opacity:75%}", "a{stop-opacity:.75}"],
            ["scale", "a{scale:50% 150%}", "a{scale:.5 1.5}"],
            ["zoom", "a{zoom:150%}", "a{zoom:1.5}"],
            ["!important", "a{opacity:50% !important}", "a{opacity:.5!important}"],
            // the computed value of a percentage is a length: it is not the number
            ["line-height", "a{line-height:150%}", "a{line-height:150%}"],
            ["var()", "a{opacity:var(--x, 50%)}", "a{opacity:var(--x,50%)}"],
            // only when the declarations are minified
            [
                "not minified",
                "a{opacity:50%;zoom:150%}",
                "a{opacity:50%;zoom:150%}",
                { minify: false },
            ],
            // the values are minified when they are parsed: the shorthands are not computed
            ["computeShorthand: false", "a{opacity:50%}", "a{opacity:.5}", { features: Features.DEFAULT & ~Features.COMPUTE_SHORTHAND }],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });

    describe("view-timeline and scroll-timeline", function () {
        // [description, input, expected, options]
        const cases = [
            [
                "the longhands are merged",
                "a{view-timeline-name:--a;view-timeline-axis:x;view-timeline-inset:10px 20px}",
                "a{view-timeline:--a x 10px 20px}",
            ],
            [
                "the initial values are omitted",
                "a{view-timeline-name:--a;view-timeline-axis:block;view-timeline-inset:auto}",
                "a{view-timeline:--a}",
            ],
            ["the initial values of the shorthand are omitted", "a{view-timeline:--a block auto auto}", "a{view-timeline:--a}"],
            ["the name is required", "a{view-timeline-name:none;view-timeline-axis:x;view-timeline-inset:auto}", "a{view-timeline:none x}"],
            ["the name of the shorthand is required", "a{view-timeline:none x}", "a{view-timeline:none x}"],
            ["an inset is kept with the initial value", "a{view-timeline:--a 5% auto}", "a{view-timeline:--a 5% auto}"],
            ["a longhand that follows the shorthand is merged", "a{view-timeline:--a x;view-timeline-inset:5px}", "a{view-timeline:--a x 5px}"],
            [
                "the longhands are not merged when a longhand is not set",
                "a{view-timeline-name:--a;view-timeline-axis:inline}",
                "a{view-timeline-name:--a;view-timeline-axis:inline}",
            ],
            [
                "the items of a list",
                "a{view-timeline-name:--a,--b;view-timeline-axis:x,y;view-timeline-inset:auto,1px}",
                "a{view-timeline:--a x,--b y 1px}",
            ],
            [
                "the initial values of the items of a list are omitted",
                "a{view-timeline:--b auto x, --a auto 0}",
                "a{view-timeline:--b x,--a auto 0}",
            ],
            [
                "the inset is set by the shorthand",
                "a{view-timeline-name:--a !important;view-timeline-axis:y !important;view-timeline:--b 0 0}",
                "a{view-timeline-name:--a!important;view-timeline-axis:y!important;view-timeline:--b 0 0}",
            ],
            ["the name of scroll-timeline is required", "a{scroll-timeline:none x}", "a{scroll-timeline:none x}"],
            [
                "the name of scroll-timeline is required when the longhands are merged",
                "a{scroll-timeline-name:none;scroll-timeline-axis:x}",
                "a{scroll-timeline:none x}",
            ],
            ["the items of scroll-timeline", "a{scroll-timeline:--a inline, --b x}", "a{scroll-timeline:--a inline,--b x}"],
            [
                "the whitespace after a dashed ident is kept",
                "a{scroll-timeline:--a inline}",
                "a {\n scroll-timeline: --a inline\n}",
                { features: Features.DEFAULT & ~Features.COMPUTE_SHORTHAND, minify: false, beautify: true },
            ],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });

    describe("-webkit-text-stroke", function () {
        // [description, input, expected, options]
        const cases = [
            ["the longhands are merged", "a{-webkit-text-stroke-width:1px;-webkit-text-stroke-color:red}", "a{-webkit-text-stroke:1px red}"],
            ["the order of the longhands", "a{-webkit-text-stroke-color:red;-webkit-text-stroke-width:1px}", "a{-webkit-text-stroke:1px red}"],
            ["the initial color is omitted", "a{-webkit-text-stroke:1px currentcolor}", "a{-webkit-text-stroke:1px}"],
            ["the initial width is omitted", "a{-webkit-text-stroke:red 0}", "a{-webkit-text-stroke:red}"],
            ["every value is the initial value", "a{-webkit-text-stroke-width:0;-webkit-text-stroke-color:currentcolor}", "a{-webkit-text-stroke:0}"],
            ["a longhand that follows the shorthand is merged", "a{-webkit-text-stroke:1px red;-webkit-text-stroke-width:2px}", "a{-webkit-text-stroke:2px red}"],
            ["a longhand is not merged alone", "a{-webkit-text-stroke-width:1px}", "a{-webkit-text-stroke-width:1px}"],
            [
                "a value that contains var() is not merged",
                "a{-webkit-text-stroke-width:2px;-webkit-text-stroke-color:var(--c)}",
                "a{-webkit-text-stroke-width:2px;-webkit-text-stroke-color:var(--c)}",
            ],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });

    describe("-webkit-border-before", function () {
        // [description, input, expected, options]
        const cases = [
            [
                "the longhands are merged",
                "a{-webkit-border-before-width:1px;-webkit-border-before-style:solid;-webkit-border-before-color:red}",
                "a{-webkit-border-before:1px red solid}",
            ],
            [
                "a longhand that follows the shorthand is merged",
                "a{-webkit-border-before:1px solid red;-webkit-border-before-color:blue}",
                "a{-webkit-border-before:1px blue solid}",
            ],
            [
                "the initial values are omitted",
                "a{-webkit-border-before:1px solid red;-webkit-border-before-width:medium}",
                "a{-webkit-border-before:red solid}",
            ],
            [
                "every value is the initial value",
                "a{-webkit-border-before-width:medium;-webkit-border-before-style:none;-webkit-border-before-color:currentcolor}",
                "a{-webkit-border-before:0}",
            ],
            [
                "the longhands are not merged when the color is omitted",
                "a{-webkit-border-before-width:1px;-webkit-border-before-style:solid}",
                "a{-webkit-border-before-width:1px;-webkit-border-before-style:solid}",
            ],
            [
                "the standard property sets the same properties: the longhands that follow it are not merged",
                "a{-webkit-border-before-color:red;border-block-start:1px solid;-webkit-border-before-width:2px;-webkit-border-before-style:dashed}",
                "a{-webkit-border-before-color:red;border-block-start:1px solid;-webkit-border-before-width:2px;-webkit-border-before-style:dashed}",
            ],
            [
                "the longhands are merged into the standard side, not into the prefixed property",
                "a{-webkit-border-before:1px solid red;border-block-start-width:1px;border-block-start-style:solid;border-block-start-color:red}",
                "a{-webkit-border-before:1px solid red;border-block-start:red solid 1px}",
            ],
            [
                "a shorthand that contains var() is not merged",
                "a{-webkit-border-before:var(--a);-webkit-border-before-color:blue}",
                "a{-webkit-border-before:var(--a);-webkit-border-before-color:blue}",
            ],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });

    describe("mask", function () {
        // [description, input, expected, options]
        const cases = [
            [
                "the longhands are merged, the initial values are omitted",
                "a{mask-image:url(a.png);mask-position:0 0;mask-size:auto;mask-repeat:repeat;mask-origin:border-box;mask-clip:border-box;mask-composite:add;mask-mode:match-source}",
                "a{mask:url(a.png)}",
            ],
            [
                "every value",
                "a{mask-image:url(a.png);mask-position:center;mask-size:10px;mask-repeat:no-repeat;mask-origin:content-box;mask-clip:padding-box;mask-composite:subtract;mask-mode:luminance}",
                "a{mask:url(a.png)luminance subtract content-box padding-box no-repeat 50%/10px}",
            ],
            [
                "a box is the origin and the clip",
                "a{mask-image:url(a.png);mask-position:0 0;mask-size:auto;mask-repeat:no-repeat;mask-origin:content-box;mask-clip:content-box;mask-composite:add;mask-mode:alpha}",
                "a{mask:url(a.png)alpha content-box no-repeat}",
            ],
            [
                "the initial values of the shorthand are omitted",
                "a{mask:url(a.png) left top / auto auto repeat border-box border-box add match-source}",
                "a{mask:url(a.png)}",
            ],
            ["no-clip is the clip", "a{mask:url(a.png) no-clip}", "a{mask:url(a.png)no-clip}"],
            [
                "the origin that precedes the clip is kept",
                "a{mask:url(a.png) border-box no-clip}",
                "a{mask:url(a.png)border-box no-clip}",
            ],
            ["a box of the layer", "a{mask:url(a.png) margin-box}", "a{mask:url(a.png)margin-box}"],
            [
                "a longhand that follows the shorthand is merged",
                "a{mask:url(a.png) no-repeat;mask-mode:luminance}",
                "a{mask:url(a.png)luminance no-repeat}",
            ],
            [
                "a longhand is merged into every layer",
                "a{mask:url(a.png), linear-gradient(red, blue) 0 0 / 10px;mask-composite:exclude}",
                "a{mask:url(a.png)exclude,linear-gradient(red,blue)exclude 0 0/10px}",
            ],
            ["a value that sets the initial values is the first default value", "a{mask:none}", "a{mask:0 0}"],
            [
                "the longhands are not merged when a declaration that precedes them sets mask-border, which mask resets",
                "a{mask-border-source:url(b.png);mask-image:url(a.png);mask-position:0 0;mask-size:auto;mask-repeat:repeat;mask-origin:border-box;mask-clip:border-box;mask-composite:add;mask-mode:match-source}",
                "a{mask-border-source:url(b.png);mask-image:url(a.png);mask-position:0 0;mask-size:auto;mask-repeat:repeat;mask-origin:border-box;mask-clip:border-box;mask-composite:add;mask-mode:match-source}",
            ],
            [
                "the longhands that follow mask-border are not merged",
                "a{mask:url(a.png);mask-border:url(b.png) 30;mask-mode:alpha}",
                "a{mask:url(a.png);mask-border:url(b.png)30;mask-mode:alpha}",
            ],
            [
                "a longhand that contains var() is not merged",
                "a{mask:url(a.png) luminance;mask-image:var(--a)}",
                "a{mask:url(a.png)luminance;mask-image:var(--a)}",
            ],
            [
                "light-dark() of images is an image",
                "a{mask:light-dark(url(a.png),url(b.png)) no-repeat;mask-mode:alpha}",
                "a{mask:light-dark(url(a.png),url(b.png))alpha no-repeat}",
            ],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });

    describe("mask-border", function () {
        // [description, input, expected, options]
        const cases = [
            [
                "the longhands are merged, the initial values are omitted",
                "a{mask-border-source:url(a.png);mask-border-slice:30;mask-border-width:auto;mask-border-outset:0;mask-border-repeat:stretch;mask-border-mode:alpha}",
                "a{mask-border:url(a.png)30}",
            ],
            [
                "every value",
                "a{mask-border-source:url(a.png);mask-border-slice:30 fill;mask-border-width:2px;mask-border-outset:1px;mask-border-repeat:round;mask-border-mode:luminance}",
                "a{mask-border:url(a.png)30 fill/2px/1px round luminance}",
            ],
            [
                "the initial values of the shorthand are omitted",
                "a{mask-border:url(a.png) 0 / auto / 0 stretch alpha}",
                "a{mask-border:url(a.png)}",
            ],
            [
                "the values of the sides that repeat the other sides are omitted",
                "a{mask-border:url(a.png) 30 30 30 30 / 1px stretch stretch luminance}",
                "a{mask-border:url(a.png)30/1px luminance}",
            ],
            [
                "a longhand that follows the shorthand is merged",
                "a{mask-border:url(a.png) 30;mask-border-width:2px}",
                "a{mask-border:url(a.png)30/2px}",
            ],
            [
                "the mode that follows the shorthand is merged",
                "a{mask-border:url(a.png) 30;mask-border-mode:luminance}",
                "a{mask-border:url(a.png)30 luminance}",
            ],
            [
                "the longhands are not merged when the mode is omitted",
                "a{mask-border-source:url(a.png);mask-border-slice:30;mask-border-width:auto;mask-border-outset:0;mask-border-repeat:stretch}",
                "a{mask-border-source:url(a.png);mask-border-slice:30;mask-border-width:auto;mask-border-outset:0;mask-border-repeat:stretch}",
            ],
            [
                "the longhands that follow the legacy alias are not merged",
                "a{mask-border:url(a.png) 30;-webkit-mask-box-image-width:2px;mask-border-width:3px}",
                "a{mask-border:url(a.png)30;-webkit-mask-box-image-width:2px;mask-border-width:3px}",
            ],
            [
                "the longhands that follow mask are not merged",
                "a{mask-border:url(a.png) 30;mask:none;mask-border-width:3px}",
                "a{mask-border:url(a.png)30;mask:0 0;mask-border-width:3px}",
            ],
            [
                "a shorthand that contains var() is not merged",
                "a{mask-border:var(--a);mask-border-slice:30}",
                "a{mask-border:var(--a);mask-border-slice:30}",
            ],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });

    describe("-webkit-mask-box-image", function () {
        // [description, input, expected, options]
        const cases = [
            [
                "the image, the slice and the repeat are merged",
                "a{-webkit-mask-box-image-source:url(a.png);-webkit-mask-box-image-slice:30 fill;-webkit-mask-box-image-repeat:round}",
                "a{-webkit-mask-box-image:url(a.png)30 fill round}",
            ],
            [
                "the initial values are omitted",
                "a{-webkit-mask-box-image-source:url(a.png);-webkit-mask-box-image-slice:0 fill;-webkit-mask-box-image-repeat:stretch stretch}",
                "a{-webkit-mask-box-image:url(a.png)0 fill}",
            ],
            [
                "the initial values of the shorthand are omitted",
                "a{-webkit-mask-box-image:url(a.png) 0 stretch}",
                "a{-webkit-mask-box-image:url(a.png)}",
            ],
            [
                "the values of the sides that repeat the other sides are omitted",
                "a{-webkit-mask-box-image:linear-gradient(red,blue) 10% 20% 10% 20% round round}",
                "a{-webkit-mask-box-image:linear-gradient(red,blue)10% 20% round}",
            ],
            [
                "a keyword of the shorthand is kept",
                "a{-webkit-mask-box-image:none}",
                "a{-webkit-mask-box-image:none}",
            ],
            [
                "a longhand that follows the shorthand is merged",
                "a{-webkit-mask-box-image:url(a.png) 30;-webkit-mask-box-image-repeat:round}",
                "a{-webkit-mask-box-image:url(a.png)30 round}",
            ],
            [
                "a slice that contains fill is merged",
                "a{-webkit-mask-box-image:url(a.png) 30;-webkit-mask-box-image-slice:20 fill}",
                "a{-webkit-mask-box-image:url(a.png)20 fill}",
            ],
            [
                // the browsers add fill to the slice of the shorthand: `-webkit-mask-box-image: url(a.png) 20` is
                // `-webkit-mask-box-image-slice: 20 fill`
                "a slice of a longhand declaration without fill is not merged",
                "a{-webkit-mask-box-image-source:url(a.png);-webkit-mask-box-image-slice:30;-webkit-mask-box-image-repeat:round}",
                "a{-webkit-mask-box-image-source:url(a.png);-webkit-mask-box-image-slice:30;-webkit-mask-box-image-repeat:round}",
            ],
            [
                "a slice without fill that follows the shorthand is not merged",
                "a{-webkit-mask-box-image:url(a.png) 30;-webkit-mask-box-image-slice:20}",
                "a{-webkit-mask-box-image:url(a.png)30;-webkit-mask-box-image-slice:20}",
            ],
            [
                "the longhands are not merged when the repeat is omitted",
                "a{-webkit-mask-box-image-source:url(a.png);-webkit-mask-box-image-slice:30 fill}",
                "a{-webkit-mask-box-image-source:url(a.png);-webkit-mask-box-image-slice:30 fill}",
            ],
            [
                "a longhand is minified",
                "a{-webkit-mask-box-image-source:url(a.png);-webkit-mask-box-image-repeat:round round}",
                "a{-webkit-mask-box-image-source:url(a.png);-webkit-mask-box-image-repeat:round}",
            ],
            [
                // the width and the outset are not values of the shorthand
                "a value that contains a width is kept as it is written",
                "a{-webkit-mask-box-image:url(a.png) 30 / 10px round}",
                "a{-webkit-mask-box-image:url(a.png)30/10px round}",
            ],
            [
                "the legacy syntax whose offsets are lengths is kept as it is written",
                "a{-webkit-mask-box-image:url(a.png) 10px 10px 10px 10px repeat repeat}",
                "a{-webkit-mask-box-image:url(a.png)10px 10px 10px 10px repeat repeat}",
            ],
            [
                // the shorthand resets the width
                "the longhands that follow a width are not merged",
                "a{-webkit-mask-box-image-width:10px;-webkit-mask-box-image-source:url(a.png);-webkit-mask-box-image-slice:30 fill;-webkit-mask-box-image-repeat:round}",
                "a{-webkit-mask-box-image-width:10px;-webkit-mask-box-image-source:url(a.png);-webkit-mask-box-image-slice:30 fill;-webkit-mask-box-image-repeat:round}",
            ],
            [
                "the longhands that precede a width are merged",
                "a{-webkit-mask-box-image-source:url(a.png);-webkit-mask-box-image-slice:30 fill;-webkit-mask-box-image-repeat:round;-webkit-mask-box-image-width:10px}",
                "a{-webkit-mask-box-image:url(a.png)30 fill round;-webkit-mask-box-image-width:10px}",
            ],
            [
                "the longhands that follow the standard property are not merged",
                "a{-webkit-mask-box-image:url(a.png) 30;mask-border-source:url(b.png);-webkit-mask-box-image-repeat:round}",
                "a{-webkit-mask-box-image:url(a.png)30;mask-border-source:url(b.png);-webkit-mask-box-image-repeat:round}",
            ],
            [
                "a shorthand that contains var() is not merged",
                "a{-webkit-mask-box-image:var(--a);-webkit-mask-box-image-repeat:round}",
                "a{-webkit-mask-box-image:var(--a);-webkit-mask-box-image-repeat:round}",
            ],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, async function () {
                const result = await transform(input, { beautify: false, ...options });

                expect(result.code).equals(expected);
                expect(
                    (await transform(result.code, { validation: true, lenient: false, minify: false })).errors,
                ).deep.equals([]);
            });
        }
    });

    describe("animation-range", function () {
        // [description, input, expected, options]
        const cases = [
            [
                "the longhands are merged",
                "a{animation-range-start:entry 10%;animation-range-end:exit 90%}",
                "a{animation-range:entry 10% exit 90%}",
            ],
            [
                "the offset of a start name is 0% when it is omitted",
                "a{animation-range-start:entry 0%;animation-range-end:exit 90%}",
                "a{animation-range:entry exit 90%}",
            ],
            [
                "the offset of an end name is 100% when it is omitted",
                "a{animation-range-start:entry 10%;animation-range-end:exit 100%}",
                "a{animation-range:entry 10% exit}",
            ],
            [
                "the end is the name of the start and 100% when it is omitted",
                "a{animation-range-start:entry 10%;animation-range-end:entry 100%}",
                "a{animation-range:entry 10%}",
            ],
            [
                "a range name",
                "a{animation-range:cover 0% cover 100%}",
                "a{animation-range:cover}",
            ],
            [
                "the end is normal when the start has no name",
                "a{animation-range-start:10%;animation-range-end:normal}",
                "a{animation-range:10%}",
            ],
            [
                "the end normal is kept when the start has a name",
                "a{animation-range-start:entry;animation-range-end:normal}",
                "a{animation-range:entry normal}",
            ],
            [
                "the start normal is kept before an end name",
                "a{animation-range-start:normal;animation-range-end:exit}",
                "a{animation-range:normal exit}",
            ],
            [
                "the start normal is kept before an end offset",
                "a{animation-range:normal 50%}",
                "a{animation-range:normal 50%}",
            ],
            [
                "two offsets",
                "a{animation-range-start:10%;animation-range-end:90%}",
                "a{animation-range:10% 90%}",
            ],
            [
                "the initial values",
                "a{animation-range-start:normal;animation-range-end:normal}",
                "a{animation-range:normal}",
            ],
            [
                "a list of ranges",
                "a{animation-range:cover 0% cover 100%, entry 10% exit 100%}",
                "a{animation-range:cover,entry 10% exit}",
            ],
            [
                "a list is repeated to the number of ranges of the start",
                "a{animation-range-start:entry, exit;animation-range-end:exit}",
                "a{animation-range:entry exit,exit}",
            ],
            [
                "the lists with another number of items are not merged",
                "a{animation-range-start:entry;animation-range-end:exit, cover}",
                "a{animation-range-start:entry;animation-range-end:exit,cover}",
            ],
            [
                "a longhand that follows the shorthand is merged",
                "a{animation-range:entry;animation-range-end:exit 50%}",
                "a{animation-range:entry exit 50%}",
            ],
            [
                "a math function",
                "a{animation-range-start:calc(10% + 5px);animation-range-end:exit calc(100% - 5px)}",
                "a{animation-range:calc(10% + 5px)exit calc(100% - 5px)}",
            ],
            [
                "a longhand is minified",
                "a{animation-range-start:entry 0%}",
                "a{animation-range-start:entry}",
            ],
            [
                "the longhands that follow animation are not merged",
                "a{animation-range:entry;animation:a 1s;animation-range-end:exit}",
                "a{animation-range:entry;animation:a 1s;animation-range-end:exit}",
            ],
            [
                "a shorthand that contains var() is not merged",
                "a{animation-range:var(--a);animation-range-end:exit}",
                "a{animation-range:var(--a);animation-range-end:exit}",
            ],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, async function () {
                const result = await transform(input, { beautify: false, ...options });

                expect(result.code).equals(expected);
                expect(
                    (await transform(result.code, { validation: true, lenient: false, minify: false })).errors,
                ).deep.equals([]);
            });
        }
    });

    describe("font-variant", function () {
        // [description, input, expected, options, valid]
        const cases = [
            [
                "the longhands are merged",
                "a{font-variant-ligatures:common-ligatures no-contextual;font-variant-caps:all-small-caps;font-variant-alternates:normal;font-variant-numeric:tabular-nums slashed-zero;font-variant-east-asian:normal;font-variant-position:super;font-variant-emoji:normal}",
                "a{font-variant:common-ligatures no-contextual all-small-caps tabular-nums slashed-zero super}",
            ],
            [
                "the initial values",
                "a{font-variant-ligatures:normal;font-variant-caps:normal;font-variant-alternates:normal;font-variant-numeric:normal;font-variant-east-asian:normal;font-variant-position:normal;font-variant-emoji:normal}",
                "a{font-variant:normal}",
            ],
            [
                "the ligatures none is the whole value",
                "a{font-variant-ligatures:none;font-variant-caps:normal;font-variant-alternates:normal;font-variant-numeric:normal;font-variant-east-asian:normal;font-variant-position:normal;font-variant-emoji:normal}",
                "a{font-variant:none}",
            ],
            [
                "the ligatures none is not merged with another value",
                "a{font-variant-ligatures:none;font-variant-caps:small-caps;font-variant-alternates:normal;font-variant-numeric:normal;font-variant-east-asian:normal;font-variant-position:normal;font-variant-emoji:normal}",
                "a{font-variant-ligatures:none;font-variant-caps:small-caps;font-variant-alternates:normal;font-variant-numeric:normal;font-variant-east-asian:normal;font-variant-position:normal;font-variant-emoji:normal}",
            ],
            [
                "a keyword of the shorthand is kept",
                "a{font-variant:none}",
                "a{font-variant:none}",
            ],
            [
                "a longhand that follows the shorthand is merged",
                "a{font-variant:small-caps;font-variant-numeric:ordinal}",
                "a{font-variant:small-caps ordinal}",
            ],
            [
                "the ligatures none that follows the shorthand is not merged",
                "a{font-variant:small-caps;font-variant-ligatures:none}",
                "a{font-variant:small-caps;font-variant-ligatures:none}",
            ],
            [
                "a value of font-variant that is a value of font is merged into font",
                "a{font:12px serif;font-variant:small-caps}",
                "a{font:small-caps 12px serif}",
            ],
            [
                "the caps that follow font are merged into font",
                "a{font:12px serif;font-variant-caps:small-caps}",
                "a{font:small-caps 12px serif}",
            ],
            [
                "a value of font-variant that is not a value of font is not merged into font",
                "a{font:12px serif;font-variant:all-small-caps}",
                "a{font:12px serif;font-variant:all-small-caps}",
            ],
            [
                "a longhand of font-variant that font resets is not merged into font",
                "a{font:12px serif;font-variant-numeric:ordinal}",
                "a{font:12px serif;font-variant-numeric:ordinal}",
            ],
            [
                "the caps, the size and the family are not merged into font: the other longhands are not set",
                "a{font-variant-caps:small-caps;font-size:12px;font-family:serif}",
                "a{font-variant-caps:small-caps;font-size:12px;font-family:serif}",
            ],
            [
                "an invalid value is kept as it is written",
                "a{font-variant:none small-caps}",
                "a{font-variant:none small-caps}",
                // the input is not valid
                undefined,
                false,
            ],
            [
                "normal is the whole value",
                "a{font-variant:normal small-caps}",
                "a{font-variant:normal small-caps}",
                // the input is not valid
                undefined,
                false,
            ],
            [
                "a shorthand that contains var() is not merged",
                "a{font-variant:var(--a);font-variant-caps:small-caps}",
                "a{font-variant:var(--a);font-variant-caps:small-caps}",
            ],
        ];

        for (const [description, input, expected, options, valid = true] of cases) {
            it(description, async function () {
                const result = await transform(input, { beautify: false, ...options });

                expect(result.code).equals(expected);

                if (!valid) {
                    return;
                }

                expect(
                    (await transform(result.code, { validation: true, lenient: false, minify: false })).errors,
                ).deep.equals([]);
            });
        }
    });

    describe("font-synthesis", function () {
        // [description, input, expected, options]
        const cases = [
            [
                "the longhands set to auto are keywords",
                "a{font-synthesis-weight:auto;font-synthesis-style:none;font-synthesis-small-caps:auto;font-synthesis-position:none}",
                "a{font-synthesis:weight small-caps}",
            ],
            [
                "the longhands set to none",
                "a{font-synthesis-weight:none;font-synthesis-style:none;font-synthesis-small-caps:none;font-synthesis-position:none}",
                "a{font-synthesis:none}",
            ],
            [
                "oblique-only is not a value of the shorthand",
                "a{font-synthesis-weight:auto;font-synthesis-style:oblique-only;font-synthesis-small-caps:auto;font-synthesis-position:none}",
                "a{font-synthesis-weight:auto;font-synthesis-style:oblique-only;font-synthesis-small-caps:auto;font-synthesis-position:none}",
            ],
            [
                "a position auto of a longhand declaration is not merged",
                "a{font-synthesis-weight:auto;font-synthesis-style:auto;font-synthesis-small-caps:auto;font-synthesis-position:auto}",
                "a{font-synthesis-weight:auto;font-synthesis-style:auto;font-synthesis-small-caps:auto;font-synthesis-position:auto}",
            ],
            [
                "the position of the shorthand is kept",
                "a{font-synthesis:weight position;font-synthesis-style:auto}",
                "a{font-synthesis:weight style position}",
            ],
            [
                "a longhand that follows none is merged",
                "a{font-synthesis:none;font-synthesis-weight:auto}",
                "a{font-synthesis:weight}",
            ],
            [
                "a longhand that follows the shorthand is merged",
                "a{font-synthesis:weight style;font-synthesis-style:none}",
                "a{font-synthesis:weight}",
            ],
            [
                "the shorthand overrides the longhands",
                "a{font-synthesis-position:auto;font-synthesis:weight}",
                "a{font-synthesis:weight}",
            ],
            [
                "the longhands are not merged when the position is omitted",
                "a{font-synthesis-weight:auto;font-synthesis-style:none;font-synthesis-small-caps:auto}",
                "a{font-synthesis-weight:auto;font-synthesis-style:none;font-synthesis-small-caps:auto}",
            ],
            [
                "a keyword of the shorthand is kept",
                "a{font-synthesis:none}",
                "a{font-synthesis:none}",
            ],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, async function () {
                const result = await transform(input, { beautify: false, ...options });

                expect(result.code).equals(expected);
                expect(
                    (await transform(result.code, { validation: true, lenient: false, minify: false })).errors,
                ).deep.equals([]);
            });
        }
    });

    describe("offset", function () {
        // [description, input, expected, options]
        const cases = [
            [
                "the longhands are merged, the initial values are omitted",
                "a{offset-position:normal;offset-path:path('M0 0');offset-distance:50%;offset-rotate:auto;offset-anchor:auto}",
                "a{offset:path('M0 0')50%}",
            ],
            [
                "every value",
                "a{offset-position:left top;offset-path:url(#p);offset-distance:10px;offset-rotate:reverse 45deg;offset-anchor:center}",
                "a{offset:left top url(#p)10px reverse 45deg/center}",
            ],
            [
                "the initial values",
                "a{offset-position:normal;offset-path:none;offset-distance:0;offset-rotate:auto;offset-anchor:auto}",
                "a{offset:normal}",
            ],
            [
                "a position",
                "a{offset-position:auto;offset-path:none;offset-distance:0;offset-rotate:auto;offset-anchor:auto}",
                "a{offset:auto}",
            ],
            [
                "the path is written before a distance",
                "a{offset-position:normal;offset-path:none;offset-distance:50%;offset-rotate:auto;offset-anchor:auto}",
                "a{offset:none 50%}",
            ],
            [
                "a length before the path is a position",
                "a{offset:10px 20px}",
                "a{offset:10px 20px}",
            ],
            [
                "a length after the path is a distance",
                "a{offset:path('M0 0') 10px}",
                "a{offset:path('M0 0')10px}",
            ],
            [
                "the initial values of the shorthand are omitted",
                "a{offset:path('M0 0') 0 auto}",
                "a{offset:path('M0 0')}",
            ],
            [
                "a zero rotation is omitted",
                "a{offset:ray(45deg) border-box 10% auto 0deg}",
                "a{offset:ray(45deg)border-box 10%}",
            ],
            [
                "a longhand that follows the shorthand is merged",
                "a{offset:path('M0 0');offset-distance:20%}",
                "a{offset:path('M0 0')20%}",
            ],
            [
                "a rotation that follows a position is written after a path",
                "a{offset:10px;offset-rotate:reverse}",
                "a{offset:10px none reverse}",
            ],
            [
                "the anchor follows a position",
                "a{offset:left 10px top 20px / right}",
                "a{offset:left 10px top 20px/right}",
            ],
            [
                "a keyword of the shorthand is kept",
                "a{offset:none}",
                "a{offset:none}",
            ],
            [
                "a shorthand that contains var() is not merged",
                "a{offset:var(--a);offset-distance:10px}",
                "a{offset:var(--a);offset-distance:10px}",
            ],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, async function () {
                const result = await transform(input, { beautify: false, ...options });

                expect(result.code).equals(expected);
                expect(
                    (await transform(result.code, { validation: true, lenient: false, minify: false })).errors,
                ).deep.equals([]);
            });
        }
    });

    describe("font: the values that precede the size", function () {
        // [description, input, expected, options]
        const cases = [
            [
                "a keyword that follows the size is a family name",
                "a{font:12px/1 Foo bold}",
                "a{font:12px/1 Foo bold}",
            ],
            [
                "normal that follows the size is a family name",
                "a{font:12px Foo normal}",
                "a{font:12px Foo normal}",
            ],
            [
                "the values that precede the size are minified",
                "a{font:italic small-caps bold 12px serif}",
                "a{font:italic small-caps 700 12px serif}",
            ],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, async function () {
                const result = await transform(input, { beautify: false, ...options });

                expect(result.code).equals(expected);
                expect(
                    (await transform(result.code, { validation: true, lenient: false, minify: false })).errors,
                ).deep.equals([]);
            });
        }
    });

    describe("declarations that are not merged", function () {
        // [description, input, expected]
        const cases = [
            [
                "a declaration of a shorthand that follows a declaration that is not valid is not moved before it",
                "a{transition:opacity 1s;transition:foo(1) 2s;transition-duration:3s}",
                "a{transition:opacity 1s;transition:foo(1)2s;transition-duration:3s}",
            ],
            [
                "a declaration that is not valid is removed by a valid declaration of the same property that follows it",
                "a{transition:opacity 1s;transition:foo(1) 2s;transition:color 3s}",
                "a{transition:color 3s}",
            ],
            [
                "a longhand that follows a declaration that is not valid is not moved before it",
                "a{transition:opacity 1s;transition-delay:1s;transition:foo(1);transition-duration:2s}",
                "a{transition:opacity 1s 1s;transition:foo(1);transition-duration:2s}",
            ],
            [
                "the longhands of a set that follow a declaration that is not valid are not moved before it",
                "a{margin-top:1px;margin-left:foo(1);margin-right:1px;margin-bottom:1px}",
                "a{margin-top:1px;margin-left:foo(1);margin-right:1px;margin-bottom:1px}",
            ],
            [
                "a longhand that is not valid is removed by a valid longhand that follows it, the longhands are merged",
                "a{margin-top:1px;margin-left:foo(1);margin-right:1px;margin-bottom:1px;margin-left:1px}",
                "a{margin:1px}",
            ],
            [
                "a declaration whose duplicates are preserved",
                "a{mask-border:url(a.png) 30;mask-border:url(b.png) 20;mask-border-width:2px}",
                "a{mask-border:url(a.png)30;mask-border:url(b.png)20;mask-border-width:2px}",
                { removeDuplicateDeclarations: ["mask-border"] },
            ],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, async function () {
                const result = await transform(input, { beautify: false, ...options });

                expect(result.code).equals(expected);
            });
        }
    });

    describe("contain-intrinsic-size", function () {
        // [description, input, expected, options]
        const cases = [
            [
                "the longhands are merged",
                "a{contain-intrinsic-width:100px;contain-intrinsic-height:200px}",
                "a{contain-intrinsic-size:100px 200px}",
            ],
            [
                "a value sets the width and the height",
                "a{contain-intrinsic-width:100px;contain-intrinsic-height:100px}",
                "a{contain-intrinsic-size:100px}",
            ],
            [
                "auto is a part of the value that follows it",
                "a{contain-intrinsic-width:auto 100px;contain-intrinsic-height:none}",
                "a{contain-intrinsic-size:auto 100px none}",
            ],
            [
                "auto is a part of the second value",
                "a{contain-intrinsic-width:none;contain-intrinsic-height:auto 100px}",
                "a{contain-intrinsic-size:none auto 100px}",
            ],
            [
                "the values with auto are the same",
                "a{contain-intrinsic-width:auto 100px;contain-intrinsic-height:auto 100px}",
                "a{contain-intrinsic-size:auto 100px}",
            ],
            ["the height that repeats the width is omitted", "a{contain-intrinsic-size:auto 100px auto 100px}", "a{contain-intrinsic-size:auto 100px}"],
            ["zero", "a{contain-intrinsic-size:0 0px}", "a{contain-intrinsic-size:0}"],
            [
                "a longhand that follows the shorthand is merged",
                "a{contain-intrinsic-size:100px 200px;contain-intrinsic-height:300px}",
                "a{contain-intrinsic-size:100px 300px}",
            ],
            [
                "a longhand that follows the shorthand is merged with auto",
                "a{contain-intrinsic-size:auto 100px;contain-intrinsic-height:none}",
                "a{contain-intrinsic-size:auto 100px none}",
            ],
            [
                "a longhand is not merged alone",
                "a{contain-intrinsic-width:100px}",
                "a{contain-intrinsic-width:100px}",
            ],
            [
                "a logical property is not merged with the physical properties",
                "a{contain-intrinsic-width:100px;contain-intrinsic-block-size:10px;contain-intrinsic-height:100px}",
                "a{contain-intrinsic-width:100px;contain-intrinsic-block-size:10px;contain-intrinsic-height:100px}",
            ],
            [
                "the !important longhands are merged",
                "a{contain-intrinsic-width:100px !important;contain-intrinsic-height:100px !important}",
                "a{contain-intrinsic-size:100px!important}",
            ],
            [
                "a value that contains var() is not merged",
                "a{contain-intrinsic-width:var(--a);contain-intrinsic-height:10px}",
                "a{contain-intrinsic-width:var(--a);contain-intrinsic-height:10px}",
            ],
            [
                "the values that contain var() are merged when they are identical",
                "a{contain-intrinsic-width:auto var(--a);contain-intrinsic-height:auto var(--a)}",
                "a{contain-intrinsic-size:auto var(--a)}",
            ],
            [
                "the shorthand is kept when a longhand that follows it contains var()",
                "a{contain-intrinsic-size:10px;contain-intrinsic-height:var(--a)}",
                "a{contain-intrinsic-size:10px;contain-intrinsic-height:var(--a)}",
            ],
            [
                "a value that contains var() in a function is not merged",
                "a{contain-intrinsic-width:calc(var(--a) + 1px);contain-intrinsic-height:10px}",
                "a{contain-intrinsic-width:calc(var(--a) + 1px);contain-intrinsic-height:10px}",
            ],
            [
                "a shorthand that is not expanded is kept",
                "a{contain-intrinsic-size:calc(10px + 1em);contain-intrinsic-height:10px}",
                "a{contain-intrinsic-size:calc(10px + 1em);contain-intrinsic-height:10px}",
            ],
            [
                "an invalid shorthand is kept",
                "a{contain-intrinsic-size:auto;contain-intrinsic-height:10px}",
                "a{contain-intrinsic-size:auto;contain-intrinsic-height:10px}",
            ],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });

    describe("the longhands of a set that contain var()", function () {
        // [description, input, expected, options]
        const cases = [
            [
                "identical values are merged",
                "a{margin-top:var(--a);margin-right:var(--a);margin-bottom:var(--a);margin-left:var(--a)}",
                "a{margin:var(--a)}",
            ],
            ["identical values of gap are merged", "a{row-gap:var(--a);column-gap:var(--a)}", "a{gap:var(--a)}"],
            [
                "identical values with a function are merged",
                "a{padding-top:calc(var(--a) + 1px);padding-right:calc(var(--a) + 1px);padding-bottom:calc(var(--a) + 1px);padding-left:calc(var(--a) + 1px)}",
                "a{padding:calc(var(--a) + 1px)}",
            ],
            [
                "identical !important values are merged",
                "a{margin-top:var(--a) !important;margin-right:var(--a) !important;margin-bottom:var(--a) !important;margin-left:var(--a) !important}",
                "a{margin:var(--a)!important}",
            ],
            [
                "the values are not merged when they are not identical",
                "a{margin-top:var(--a);margin-right:1px;margin-bottom:1px;margin-left:1px}",
                "a{margin-top:var(--a);margin-right:1px;margin-bottom:1px;margin-left:1px}",
            ],
            [
                "the values that repeat the opposite sides are not merged",
                "a{margin-top:var(--a);margin-right:var(--b);margin-bottom:var(--a);margin-left:var(--b)}",
                "a{margin-top:var(--a);margin-right:var(--b);margin-bottom:var(--a);margin-left:var(--b)}",
            ],
            ["gap is not merged", "a{row-gap:var(--a);column-gap:1px}", "a{row-gap:var(--a);column-gap:1px}"],
            [
                "the shorthand is kept when a longhand that follows it contains var()",
                "a{margin:1px;margin-top:var(--a)}",
                "a{margin:1px;margin-top:var(--a)}",
            ],
            [
                "a longhand overrides the longhand that contains var(): it is removed, the longhands are merged",
                "a{margin:1px;margin-top:var(--a);margin-top:2px}",
                "a{margin:2px 1px 1px}",
            ],
            // a corner has one or two values: `var(--a)` may be two values
            [
                "the corners of border-radius are not merged",
                "a{border-top-left-radius:var(--a);border-top-right-radius:var(--a);border-bottom-right-radius:var(--a);border-bottom-left-radius:var(--a)}",
                "a{border-top-left-radius:var(--a);border-top-right-radius:var(--a);border-bottom-right-radius:var(--a);border-bottom-left-radius:var(--a)}",
            ],
            [
                "the corners of border-radius with two values are not merged",
                "a{border-top-left-radius:var(--a) 1px;border-top-right-radius:var(--a) 1px;border-bottom-right-radius:var(--a) 1px;border-bottom-left-radius:var(--a) 1px}",
                "a{border-top-left-radius:var(--a) 1px;border-top-right-radius:var(--a) 1px;border-bottom-right-radius:var(--a) 1px;border-bottom-left-radius:var(--a) 1px}",
            ],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });

    describe("list-style", function () {
        // [description, input, expected, options]
        const cases = [
            [
                "the image none is merged",
                "a{list-style-type:none;list-style-position:outside;list-style-image:none}",
                "a{list-style:none}",
            ],
            [
                "the initial values are omitted",
                "a{list-style-type:disc;list-style-position:inside;list-style-image:none}",
                "a{list-style:inside}",
            ],
            ["the initial image is omitted", "a{list-style:square inside none}", "a{list-style:square inside}"],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });

    describe("lists and positional values", function () {
        // [description, input, expected, options]
        const cases = [
            [
                "the items of the lists are minified separately",
                `.s{background:url(a.png) 0 0 / 10px;transition:all 0s ease 0s, opacity 1s;animation:none, a 1s;background-repeat:repeat no-repeat;view-timeline-name:--x, none;view-timeline-inset:auto, auto;view-timeline-axis:x, y}`,
                ".s{background:url(a.png)repeat-x 0 0/10px;transition:0s,opacity 1s;animation:1,a 1s;view-timeline:--x x,none y}",
            ],
            ["the default values of every item are removed", "a{animation:a 1s 0s, b 1s 0s}", "a{animation:a 1s,b 1s}"],
            ["the items of transition", "a{transition:color 1s ease 0s, width 2s ease 0s}", "a{transition:color 1s,width 2s}"],
            ["the duration is kept before a delay", "a{transition:step-end 0s 2s opacity}", "a{transition:step-end 0s 2s opacity}"],
            ["an easing keyword is not a property", "a{transition:ease-in;transition-property:color}", "a{transition:color ease-in}"],
            ["transition: none is kept", "a{transition:none}", "a{transition:none}"],
            ["a name that is a keyword is kept", "a{animation:ease ease}", "a{animation:ease ease}"],
            ["the timeline is not merged into animation", "a{animation:a 1s;animation-timeline:--t}", "a{animation:a 1s;animation-timeline:--t}"],
            ["a list with another number of items is not merged", "a{transition-property:color,width;transition-duration:1s,2s,3s;transition-timing-function:ease;transition-delay:0s;transition-behavior:normal}", "a{transition-property:color,width;transition-duration:1s,2s,3s;transition-timing-function:ease;transition-delay:0s;transition-behavior:normal}"],
            ["the boxes of background", "a{background:url(a.png) padding-box content-box}", "a{background:url(a.png)padding-box content-box}"],
            ["a box is kept when background is merged", "a{background:url(a.png) padding-box;background-repeat:repeat-x}", "a{background:url(a.png)padding-box repeat-x}"],
            ["a single box", "a{background:url(a.png) content-box}", "a{background:url(a.png)content-box}"],
            ["the size of background", "a{background:url(a) 0 0 / auto 10px red}", "a{background:url(a)0 0/auto 10px red}"],
            [
                "the position is kept before the size",
                "a{background-image:url(a);background-size:cover;background-position:0 0;background-repeat:repeat;background-color:red;background-attachment:scroll;background-origin:padding-box;background-clip:border-box}",
                "a{background:url(a)red 0 0/cover}",
            ],
            [
                "a keyword of a position is converted on its axis",
                "a{background-position:top;background-image:url(a);background-size:auto;background-repeat:repeat;background-color:red;background-attachment:scroll;background-origin:padding-box;background-clip:border-box}",
                "a{background:url(a)red 50% 0}",
            ],
            ["the layers are kept", "a{background:none, url(b)}", "a{background:0 0,url(b)}"],
            ["the trailing lines of grid-area", "a{grid-area:1 / 2 / auto / auto}", "a{grid-area:1/2}"],
            ["the trailing lines of grid-area are kept when they are not auto", "a{grid-area:a / b / auto / auto}", "a{grid-area:a/b/auto/auto}"],
            ["a line that precedes another line is kept", "a{grid-area:1 / auto / 3}", "a{grid-area:1/auto/3}"],
            ["the trailing line of grid-row", "a{grid-row:2 / auto}", "a{grid-row:2}"],
            ["an end span 1 is auto", "a{grid-row:span 1 / span 1}", "a{grid-row:span 1}"],
            ["an end span 1 is auto after a line", "a{grid-column:2 / span 1}", "a{grid-column:2}"],
            [
                "the end span 1 of grid-area is auto",
                "a{grid-column:span 6 / span 6;grid-row:span 1 / span 1}",
                "a{grid-area:span 1/span 6/auto/span 6}",
            ],
            // another declaration may set the start line: `grid-column-start: 2`
            ["an end span is kept", "a{grid-column:span 6 / span 6}", "a{grid-column:span 6/span 6}"],
            ["a start span 1 is kept", "a{grid-area:span 1 / span 1}", "a{grid-area:span 1/span 1}"],
            ["a span of 1 of a named line is kept", "a{grid-row:2 / span 1 a}", "a{grid-row:2/span 1 a}"],
            ["the default values of font are removed", "a{font:normal normal 400 12px/normal serif}", "a{font:12px serif}"],
            [
                "font-stretch is not merged into font when the other longhands are not set",
                "a{font-stretch:condensed;font-size:12px;font-family:serif}",
                "a{font-width:condensed;font-size:12px;font-family:serif}",
            ],
            [
                "a property reset by font is kept",
                "a{font-kerning:none;font-size:12px;font-family:serif}",
                "a{font-kerning:none;font-size:12px;font-family:serif}",
            ],
            ["font-variant is not a font family", "a{font:12px/20px serif;font-variant:small-caps}", "a{font:small-caps 12px/20px serif}"],
            ["the type of container is removed", "a{container:a / normal}", "a{container:a}"],
            ["the name of container is kept", "a{container:none / normal}", "a{container:none}"],
            ["a scroll-timeline list", "a{scroll-timeline:--a block, --b inline}", "a{scroll-timeline:--a,--b inline}"],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });

    describe("closed set", function () {
        const css = "margin-top: 1px; margin-right: 2px; margin-bottom: 1px; margin-left: 2px";
        const merge = (closed) => {
            const { arena, nodes } = parseDeclarations(new AstArena(64), css);
            const set = new PropertySet(arena, properties.margin);

            if (closed) {
                set.close();
            }

            for (const node of nodes) {
                set.add(node);
            }

            return {
                closed: set.isClosed(),
                code: [...set]
                    .map((node) => `${arena.resolveString(arena.name[node])}:${arena.tokens(node).map((token) => renderValue(arena, token)).join("")}`)
                    .join(";"),
            };
        };

        it("the longhands are merged into the shorthand #1", function () {
            expect(merge(false)).deep.equals({ closed: false, code: "margin:1px 2px" });
        });

        it("a closed set keeps the longhands #2", function () {
            expect(merge(true)).deep.equals({ closed: true, code: "margin-top:1px;margin-right:2px;margin-bottom:1px;margin-left:2px" });
        });
    });
}
