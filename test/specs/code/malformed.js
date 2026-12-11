import { EnumToken, Features } from "../../../dist/ast/types.js";


export function run(describe, expect, it, transform, parse, render, dirname, readFile) {

    describe('malformed tokens', function () {

//         it('unclosed string #1', async function () {
//             const css = `
// @import 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.14.0/css/all.css`;
//
//             return Promise.all([readFile((import.meta.dirname ?? dirname(new URL(import.meta.url).pathname)) + '/../../files/result/font-awesome-all.css', {encoding: 'utf-8'}),
//             transform(css, {minify: false, resolveImport: true})]).then(([content, result]) => expect(result.code).equals(content.trimEnd()));
//         });

        it('bad string #2', async function () {
            const css = `
@import 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.14.0/css/all.css
;`;

            return transform(css, {minify: false, resolveImport: true}).then(result => expect(result.code).equals(''));
        });

        it('bad string #3', async function () {
            const css = `
@import 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.14.0/css/all.css
`;

            return transform(css, {minify: false, resolveImport: true}).then(result => expect(result.code).equals(''));
        });

        it('bad string #4', async function () {
            const css = `
        @charset "utf-8";
@import 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.14.0/css/all.css
`;

            return transform(css, {minify: false, resolveImport: true}).then(result => expect(result.code).equals(''));
        });

        it('bad comment #5', async function () {
            const css = `
        
.search-and-account a svg {
 filter: drop-shadow(#0000004d 0 2px 5px)
/* secret
`;

            return transform(css, {minify: transform, resolveImport: true}).then(result => expect(render(result.arena, result.ast, {
                minify: false,
                removeComments: true,
                preserveLicense: true
            }).code).equals(`.search-and-account a svg {
 filter: drop-shadow(#0000004d 0 2px 5px)
}`));
        });

        it('bad comment #6', async function () {
            const css = `
        
#div a svg {
 filter: drop-shadow(#0000004d 0 2px 5px)
<!-- secret
`;

            return transform(css, {minify: transform, resolveImport: true}).then(result => expect(render(result.arena, result.ast, {
                minify: false,
                removeComments: true,
                preserveLicense: true
            }).code).equals(`#div a svg {
 filter: drop-shadow(#0000004d 0 2px 5px)
}`));
        });

        it('bad url() #7', async function () {
            const css = `
       
.search-and-account a svg {
 filter: url( 
 "230,241,245 '
 );
 
 a {color: pink;}
/* secret
`;

            return transform(css, {minify: transform, resolveImport: true}).then(result => expect(render(result.arena, result.ast, {
                minify: false,
                removeComments: true,
                preserveLicense: true
            }).code).equals(`.search-and-account a svg {
 filter: url();
 a {
  color: pink
 }
}`));
        });

        it('bad url() #8', async function () {
            const css = `
       
.search-and-account a svg {
 filter: url( 
 "230,241,245 '
 );
 
 a {color: pink;}
/* secret
`;

            return transform(css, {minify: transform, resolveImport: true}).then(result => expect(render(result.arena, result.ast, {
                minify: false,
                removeComments: true,
                preserveLicense: true
            }).code).equals(`.search-and-account a svg {
 filter: url();
 a {
  color: pink
 }
}`));
        });

        it('bad comment #9', async function () {
            const css = `
       
<!-- secret -->
.search-and-account a svg {
<!-- secret -->
 filter: url( 
 "230,241,245 '
 );
 
 a {color: pink;}
/* secret
`;

            return transform(css, {minify: transform, resolveImport: true}).then(result => expect(render(result.arena, result.ast, {
                minify: false,
                removeComments: false,
                preserveLicense: true
            }).code).equals(`<!-- secret -->
.search-and-account a svg {
 filter: url();
 a {
  color: pink
 }
}`));
        });

        it('bad declaration #10', async function () {
            const css = `
       
a {
color: 
;
`;

            return transform(css, {minify: true}).then(result => expect(render(result.arena, result.ast, {
                minify: false,
                features: Features.DEFAULT
            }).code).equals(``));
        });

        it('bad declaration #11', async function () {
            const css = `
      
a {
color: hwb(3.1416rad 0% 0% / 100%);
transform: rotate(3.1416rad);
color: 
;
`;

            return transform(css, { features: Features.DEFAULT, minify: transform, resolveImport: true }).then(result => expect(render(result.arena, result.ast, {
                minify: false,
                removeComments: false,
                preserveLicense: true
            }).code).equals(`a {
 color: cyan;
 transform: rotate(180deg)
}`));
        });

        it('bad selector #12', async function () {
            const css = `
      
 {
color: hwb(3.1416rad 0% 0% / 100%);
transform: rotate(3.1416rad);
color: 
;
`;

            return transform(css, { features: Features.DEFAULT, minify: transform, resolveImport: true }).then(result => expect(render(result.arena, result.ast, {
                minify: false,
                removeComments: false,
                preserveLicense: true
            }).code).equals(``));
        });

        it('bad selector #12', async function () {
            const css = `
      
a, {
color: hwb(3.1416rad 0% 0% / 100%);
transform: rotate(3.1416rad);
color: 
;
`;

            return transform(css, { features: Features.DEFAULT, minify: transform, resolveImport: true }).then(result => expect(render(result.arena, result.ast, {
                minify: false,
                removeComments: false,
                preserveLicense: true
            }).code).equals(``));
        });
        

        it('bad selector #13', async function () {
            const css = `
      
  a:hover {
    color: light-dark(#000, #fff, none);
  }

`;

            return transform(css, {
                beautify: true
            }).then(result => expect(result.code).equals(`a:hover {
 color: light-dark(#000,#fff,none)
}`));
        });
        
        it('bad selector #14', async function () {
            const css = `
      
  a:hover {
    color: color-mix(in oklabor, #000, #fff, none);
  }

`;

            // `none` is not a color: the color is invalid, the declaration is dropped when lenient is false
            return transform(css, {
                beautify: true,
                lenient: false
            }).then(result => expect(result.code).equals(``));
        });
        
        it('bad selector #15', async function () {
            const css = `
      
  a:hover {
    color: color(--swopc  )
  }

`;

            // a custom color space has at least one channel: the color is invalid, the declaration is dropped when
            // lenient is false
            return transform(css, {
                beautify: true,
                lenient: false
            }).then(result => expect(result.code).equals(``));
        });
        
        it('generic at-rule #16', async function () {
            const css = `
      
    @unknown a and b and (v or c or k) and media(min-width: 800px), k {
        color: color-mix(firebrick, goldenrod);
    }
`;

            return transform(css, {
                beautify: true
            }).then(result => expect(result.code).equals(`@unknown a and b and (v or c or k) and media(min-width: 800px),k {
 color: #c96a24
}`));
        });
        
        it('generic at-rule #17', async function () {
            const css = `
      
    @unknown a and b and (v or c or k) and media(min-width: 800px), k, {
        color: color-mix(firebrick, goldenrod);
    }
`;

            return transform(css, {
                beautify: true
            }).then(result => expect(result.code).equals(``));
        });

        it('generic at-rule #18', async function () {
            const css = `
      
    @unknown a and b and (v or c or k) and media(min-width: 800px), k( {
        color: color-mix(firebrick, goldenrod);
    }
`;

            return transform(css, {
                beautify: true
            }).then(result => expect(result.code).equals(``));
        });
        

        it('generic at-rule #19', async function () {
            const css = `
      
    @unknown a and b and (v or c or k) and media(min-width: 800px), ,( {
        color: color-mix(firebrick, goldenrod);
    }
`;

            return transform(css, {
                beautify: true
            }).then(result => expect(result.code).equals(``));
        });
        
        it('generic at-rule #20', async function () {
            const css = `
      
    @unknown a and b or k {
        color: color-mix(firebrick, goldenrod);
    }
`;

            return transform(css, {
                beautify: true
            }).then(result => expect(result.code).equals(``));
        });
        
        it('generic at-rule #21', async function () {
            const css = `
      
    @unknown a or b and k {
        color: color-mix(firebrick, goldenrod);
    }
`;

            return transform(css, {
                beautify: true
            }).then(result => expect(result.code).equals(``));
        });
        
        it('generic at-rule #21', async function () {
            const css = `
      
    @unknown a ) {
        color: color-mix(firebrick, goldenrod);
    }
`;

            return transform(css, {
                beautify: true
            }).then(result => expect(result.code).equals(``));
        });
        
        it('generic at-rule #21', async function () {
            const css = `
      
    @unknown a and ) {
        color: color-mix(firebrick, goldenrod);
    }
`;

            return transform(css, {
                beautify: true
            }).then(result => expect(result.code).equals(``));
        });
        
        
        it('generic at-rule #22', async function () {
            const css = `blockquote::after {
  display: block;
  content: " (source: " attr(cite) ") "`;

            return transform(css, {
                beautify: true
            }).then(result => expect(result.code).equals(`blockquote:after {
 display: block;
 content: " (source: " attr(cite) ") "
}`));
        });
        
    });

    // every token ends before `!`: `X!important` is tokenized like `X !important` (`#00f!important` was `#0!important`)
    describe('tokens followed by !important', function () {
        const values = ["0", "12", "1.5", ".5", "-1px", "+.5e-3em", "1e3", "100%", "1fr", "2dppx", "1n", "1px/2", "auto", "inherit",
            "-webkit-box", "--foo", "\\31 a", "\"str\"", "'str'", "url(a.png)", "url('a.png')", "rgb(0 0 255)", "var(--x)",
            "calc(1px + 2px)", "#00f", "#0af", "#f00", "#abcd", "#aabbcc", "#aabbccdd", "#123", "#1e3", "#00649f", "#0000ff80",
            "#00fz", "#12345", "#0g", "#abcz", "U+0-7F", "u+26", "U+4??", "1px solid #00f", "a#00f"];

        const tokens = (result) => {
            const arena = result.arena;
            const declaration = arena.firstChild[arena.firstChild[result.ast]];

            return arena.tokens(declaration)
                .filter(token => arena.getType(token) !== EnumToken.WhitespaceTokenType)
                .map(token => [arena.getType(token), arena.str(token)]);
        };

        for (const value of values) {
            it(`${value}!important`, function () {
                return Promise.all([
                    parse(`a{x-test:${value}!important}`, {minify: false, validation: false}),
                    parse(`a{x-test:${value} !important}`, {minify: false, validation: false}),
                ]).then(([result, expected]) => expect(tokens(result)).deep.equals(tokens(expected)));
            });
        }
    });
}
