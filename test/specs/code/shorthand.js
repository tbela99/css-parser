import { ColorType } from "../../../dist/ast/types.js";

export function run(describe, expect, it, transform, parse, render, dirname, readFile) {
    const options = {
        minify: true,
        removeEmpty: true,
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
                expect(result.code).equals("html,body{font:700 15px/1.5 Verdana,sans-serif}"),
            );
        });
        it("font #10", function () {
            return transform(font2, options).then((result) =>
                expect(result.code).equals("samp{font:700 1em/1.19em small-caps monospace,serif}"),
            );
        });
        it("background #11", function () {
            return transform(background1, options).then((result) =>
                expect(result.code).equals("p{background:no-repeat red url(images/bg.gif)}"),
            );
        });
        it("background #12", function () {
            return transform(background2, options).then((result) =>
                expect(result.code).equals("a:focus{background:repeat-x url(../../media/examples/star.png)0 5%/cover}"),
            );
        });
        it("background #13", function () {
            return transform(background3, options).then((result) =>
                expect(result.code).equals(
                    "a{background:no-repeat url(../../media/examples/firefox-logo.svg)50%/cover,#eee url(../../media/examples/lizard.png)35%/contain}",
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
                    'html{font:clamp(12px,.8rem + .25vw,20px)/1.7 Blanco,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif,"Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol"}',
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
 font: clamp(12px,.8rem + .25vw,20px)/1.7 Blanco,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif,"Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol"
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
 border-radius: 0 0 calc(.25rem - 1px)calc(.25rem - 10px)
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
                nestingRules: false,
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
                beautify: true,
                removePrefix: true,
            },
        ).then((result) =>
            expect(result.code).equals(`.footer {
 grid-area: 4/1/auto/2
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
 border-block-end: none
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
 border-block-end-color: red;
 border-block-end-width: 2px;
 border-block-end-style: solid;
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
 border-block-start-width: 1px!important;
 border-block-start-style: solid!important;
 border-block-start-color: red!important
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
            ["the longhands of a side are not merged into `border`", "a{border-top-width:1px;border-top-style:solid;border-top-color:red}", "a{border-top-width:1px;border-top-style:solid;border-top-color:red}"],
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
            ["flex is kept when its omitted values are not known", "a{flex:1;flex-grow:2}", "a{flex:1;flex-grow:2}"],
            ["a longhand is not moved before an alias with another value", "a{flex-wrap:nowrap;-webkit-flex-direction:row;flex-direction:column}", "a{flex-wrap:nowrap;-webkit-flex-direction:row;flex-direction:column}"],
            ["the sides of border-block are merged", "a{border-block-start:1px solid red;border-block-end:1px solid red}", "a{border-block:red solid 1px}"],
            ["a side of border-block is merged with the longhands", "a{border-block-start-width:1px;border-block-start-style:solid;border-block-start-color:red;border-block-end:1px solid red}", "a{border-block:red solid 1px}"],
            ["a side of border-block is merged with border-block", "a{border-block:1px solid red;border-block-end:1px solid red}", "a{border-block:red solid 1px}"],
            ["the sides of border-block are kept when they are shorter", "a{border-block:1px solid red;border-block-end:2px solid red}", "a{border-block:1px solid red;border-block-end:2px solid red}"],
            ["the sides of border-block are kept when they differ", "a{border-block-start:1px solid red;border-block-end:thick dotted red}", "a{border-block-start:1px solid red;border-block-end:thick dotted red}"],
            ["a side of border-block with var() is not merged", "a{border-block-start:var(--b);border-block-end:1px solid}", "a{border-block-start:var(--b);border-block-end:1px solid}"],
            ["a shorthand merged into grid-area is kept", "a{grid-area:1/2/3/4;grid-row-start:5}", "a{grid-area:1/2/3/4;grid-row-start:5}"],
            ["grid-row is kept after grid-area", "a{grid-area:1/2/3/4;grid-row:5}", "a{grid-area:1/2/3/4;grid-row:5}"],
            ["grid-row and grid-column are merged into grid-area", "a{grid-row:1/3;grid-column:2/4}", "a{grid-area:1/2/3/4}"],
            ["a zero basis of flex keeps its unit", "a{flex:1 0%}", "a{flex:1 0%}"],
            ["a zero basis of flex keeps its unit in a three values flex", "a{flex:1 1 0%}", "a{flex:1 1 0%}"],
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
            ["-webkit-margin-end is margin-inline-end", "a{-webkit-margin-end:1px}", "a{margin-inline-end:1px}", { removePrefix: true }],
        ];

        for (const [description, input, expected, options] of cases) {
            it(description, function () {
                return transform(input, { beautify: false, ...options }).then((result) =>
                    expect(result.code).equals(expected),
                );
            });
        }
    });
}
