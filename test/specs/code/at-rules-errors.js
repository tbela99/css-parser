import { Features } from "../../../dist/ast/types.js";

// [css, expected output, { options, errors, throws }]: the errors are empty unless they are specified
const tests = [
    ["color:red;.a{color:red}", ".a{color:red}", { errors: ["<declaration> not allowed in <stylesheet>"] }],
    [".a{color:red}}.b{color:red}", ".a,.b{color:red}", { errors: ["unexpected token '}'"] }],
    [".a{width:calc(1px + 2px}", "", { errors: ["unbalanced token"] }],
    [".a{<!-- color:red}", "", { errors: ["Bad token"] }],
    ["<!-- .a{color:red} -->", ""],
    ["@else{.a{color:red}}", "", { errors: ["at-rule @when is required before @else block"] }],
    [
        ".x{color:red}@else{.a{color:red}}",
        ".x{color:red}",
        { errors: ["at-rule @when is required before @else block"] },
    ],
    [
        "@when media(width>1px){.a{color:red}}@else{.a{color:blue}}",
        "@when media(width>1px){.a{color:red}}@else{.a{color:blue}}",
    ],
    [
        "@when media(width>1px){.a{color:red}}@else supports(display:grid){.a{color:green}}@else{.a{color:blue}}",
        "@when media(width>1px){.a{color:red}}@else supports(display:grid){.a{color:green}}@else{.a{color:blue}}",
    ],
    [
        "@media print{.a{color:red}}@else{.a{color:red}}",
        "@media print{.a{color:red}}",
        { errors: ["at-rule @when is required before @else block"] },
    ],
    ["@scope (.a){.b{color:red}}", "@scope (.a){.b{color:red}}"],
    ["@scope (.a) to (.b){.b{color:red}}", "@scope (.a) to (.b){.b{color:red}}"],
    [
        "@scope (:not(.a) .b) to (:is(.c, .d) > .e, :nth-child(2n) div){.b{color:red}}",
        "@scope (:not(.a) .b) to (:is(.c,.d)>.e,:nth-child(2n) div){.b{color:red}}",
    ],
    ["@scope .a{.b{color:red}}", "", { errors: ["expected '(' at start of @scope block"] }],
    ["@scope (.a) .b{.c{color:red}}", "", { errors: ["expected 'to' at end of @scope block"] }],
    ["@scope (.a) to .b{.c{color:red}}", "", { errors: ["expected 'to' at end of @scope block"] }],
    ["@scope (.a) from (.b){.c{color:red}}", "", { errors: ["expected 'to' at end of @scope block"] }],
    ["@scope (.a{.b{color:red}}", "", { errors: ["at-rule block is required"] }],
    ["@scope (.a) to (.b{.c{color:red}}", "", { errors: ["at-rule block is required"] }],
    ["@scope (1){.b{color:red}}", "", { errors: ["Unsupported selector token Number"] }],
    ["@scope (.a) to (2){.b{color:red}}", "", { errors: ["Unsupported selector token Number"] }],
    ["@scope (:is(.a , .b)) to (:not(.c)){.b{color:red}}", "@scope (:is(.a,.b)) to (:not(.c)){.b{color:red}}"],
    ["@scope (.a:hover) to (:scope > .b){.b{color:red}}", "@scope (.a:hover) to (:scope>.b){.b{color:red}}"],
    ["@scope (.a::before){.b{color:red}}", "@scope (.a:before){.b{color:red}}"],
    ["@scope (#abc) to (#foo){.b{color:red}}", "@scope (#abc) to (#foo){.b{color:red}}"],
    ["@scope (#123){.b{color:red}}", "", { errors: ["invalid hash id"] }],
    [
        "@scope (a:nth-child( 2n + 1 )){.b{color:red}}",
        "@scope (a:nth-child(odd)){.b{color:red}}",
        { options: { lenient: false } },
    ],
    ['@scope ([a="b"]:not([c])){.b{color:red}}', "@scope ([a=b]:not([c])){.b{color:red}}"],
    ["@scope (/* a */ .a:hover /* b */) to (.b /* c */){.b{color:red}}", "@scope (.a:hover) to (.b){.b{color:red}}"],
    ["@scope (:hover()){.b{color:red}}", "", { errors: ["unexpected arguments: :hover is not a pseudo function"] }],
    ["@scope (:nth-child){.b{color:red}}", "", { errors: ["missing arguments: :nth-child() is a pseudo function"] }],
    ["@scope (:foo){.b{color:red}}", "@scope (:foo){.b{color:red}}"],
    ["@scope (:foo){.b{color:red}}", "", { options: { lenient: false }, errors: ["unknown pseudo-class"] }],
    ["@scope (::foo){.b{color:red}}", "", { options: { lenient: false }, errors: ["unknown pseudo-element"] }],
    ["@scope (a:){.b{color:red}}", "", { errors: ["Unsupported selector token ColonTokenType"] }],
    ["@scope{.b{color:red}}", "", { errors: ["expected '(' at start of @scope block"] }],
    ['@page{@top-left{content:"a"}}', '@page{@top-left{content:"a"}}'],
    ['@page{@top-left x{content:"a"}}', "", { errors: ["expected whitespace or comment"] }],
    ['@page{@top-left /* x */ {content:"a"}}', '@page{@top-left{content:"a"}}', { options: { removeComments: true } }],
    ["@page{@top-left;}", "", { errors: ["at-rule block is required"] }],
    ["@stylistic{a:1}", "", { errors: ["unexpected at-rule stylistic"] }],
    ["@font-feature-values a{@stylistic foo{a:1}}", "", { errors: ["unexpected token"] }],
    [
        "@custom-media --a ((width)and(height));",
        "@custom-media --a ((width)and(height));",
        { errors: ["expecting a whitespace after 'and'"] },
    ],
    [
        "a{<!-- -->color:red;<!-- -->}",
        "a{color:red}",
        { errors: ["CDOCOMM not allowed here", "CDOCOMM not allowed here"] },
    ],
    // the end of the input closes the block of the value
    ["a{--b:{", "a{--b:{}}"],
    ["a{--b:{", "", { options: { strict: true }, errors: ["unexpected end of input", "unexpected end of input"] }],
    ["a{color:red", "", { options: { strict: true }, errors: ["unexpected end of input"] }],
    ["a{--b:c [", "", { options: { strict: true }, errors: ["unexpected end of input", "unexpected end of input"] }],
    ["a{b:(c;", "", { errors: ["unbalanced token"] }],
    // a '}' ends the statement in which a parenthesis is open, like a ';'
    ["a{b:(c}", "", { errors: ["unbalanced token"] }],
    ['@import "a" layer(x}', "", { errors: ["unbalanced token"] }],
    ['@import "a" layer(x;}', "", { errors: ["unbalanced token"] }],
    [".a:is(.b} .c{color:red}", ".c{color:red}", { errors: ["unbalanced token"] }],
    // the '}' closes the rule x
    ["x{.a:is(.b;} .c{color:red}}", ".c{color:red}", { errors: ["unbalanced token", "unexpected token '}'"] }],
    ['@import "a" layer(x', '@import "a" layer(x);'],
    ["@media (min-width:10foo) and {.a{color:red}}", "", { options: { lenient: false }, errors: ["unknown unit"] }],
    ["@layer 10foo{.a{color:red}}", "@layer 10foo{.a{color:red}}"],
    ["@layer 10foo{.a{color:red}}", "", { options: { lenient: false }, errors: ["unknown unit"] }],
    [
        "@when (width>1px){.a{color:red}}/* a */ @else{.a{color:blue}}",
        "@when (width>1px){.a{color:red}}@else{.a{color:blue}}",
        { options: { removeComments: true } },
    ],
    ["@value a red;", "", { errors: ["could not match syntax"] }],
    ["@container (min-width:10foo) and{.a{color:red}}", "", { errors: ["unexpected token"] }],
    ['@namespace a "b" /* x */ /* y */;', '@namespace a "b";'],
    [
        "@font-feature-values Font One{@styleset{nice-style:12}}",
        "@font-feature-values Font One{@styleset{nice-style:12}}",
    ],
    ["@font-feature-values{@styleset{nice-style:12}}", "", { errors: ["could not match syntax"] }],
    [
        "@font-feature-values Font One{@styleset x{nice-style:12}}",
        "@font-feature-values Font One{@styleset x{nice-style:12}}",
    ],
    ["@font-face{font-family:a;src:url(a.woff)}", "@font-face{font-family:a;src:url(a.woff)}"],
    ["@font-face x{font-family:a}", "@font-face x{font-family:a}"],
    ["@font-face;", "", { errors: ["at-rule block is required"] }],
    ["@media print;", "", { errors: ["at-rule block is required"] }],
    ["@keyframes;", "", { errors: ["at-rule block is required"] }],
    ["@supports;", "", { errors: ["at-rule block is required"] }],
    ["@layer a,b;", "@layer a,b;"],
    ["@layer;", "", { errors: ["could not match syntax"] }],
    ["@layer a b;", "", { errors: ["unexpected token"] }],
    ["@layer a{.b{color:red}}", "@layer a{.b{color:red}}"],
    ['@charset "utf-8";.a{color:red}', ".a{color:red}"],
    ['.a{color:red}@charset "utf-8";', ".a{color:red}"],
    ["@namespace svg url(http://a);", "@namespace svg url(http://a);"],
    ["@namespace;", "", { errors: ["could not match syntax"] }],
    ["@import url(a.css);", '@import "a.css";'],
    [
        ".a{color:red}@import url(a.css);",
        ".a{color:red}",
        { errors: ["@import is only valid at the beginning of the stylesheet, after @charset and @layer statements"] },
    ],
    ["@import 1;", "", { errors: ["Expected string or url()"] }],
    ["@unknown foo;", "@unknown foo;", { errors: ["unknown at-rule"] }],
    ["@unknown foo{.a{color:red}}", "@unknown foo{.a{color:red}}", { errors: ["unknown at-rule"] }],
    ["@unknown foo{color:red}", "@unknown foo{color:red}", { errors: ["unknown at-rule"] }],
    ["@container (width>1px) and (height>1px) or (width<2px){.a{color:red}}", "", { errors: ["unexpected token"] }],
    ["@container 1{.a{color:red}}", "", { errors: ["could not match syntax"] }],
    ["@container n (1px>=width){.a{color:red}}", "@container n (width<=1px){.a{color:red}}"],
    ["@container n (1px<=width<=2px){.a{color:red}}", "@container n (1px<=width<=2px){.a{color:red}}"],
    ["@container not (width>1px){.a{color:red}}", "@container (width<=1px){.a{color:red}}"],
    ["@container n not (width>1px){.a{color:red}}", "@container n (width<=1px){.a{color:red}}"],
    ["@container style(--a:1){.a{color:red}}", "@container style(--a:1){.a{color:red}}"],
    ["@container (width > calc(1px - 2px / 2)){.a{color:red}}", "@container (width>0){.a{color:red}}"],
    ["@container n{.a{color:red}}", "@container n{.a{color:red}}"],
    ["@media (width>=1px){.a{color:red}}", "@media (width>=1px){.a{color:red}}"],
    ["@media (1px<width<=2px){.a{color:red}}", "@media (1px<width<=2px){.a{color:red}}"],
    ["@media (1px>width>=2px){.a{color:red}}", "@media (1px>width>=2px){.a{color:red}}"],
    ["@media (aspect-ratio:16/9){.a{color:red}}", "@media (aspect-ratio:16/9){.a{color:red}}"],
    ["@media (aspect-ratio>16/9){.a{color:red}}", "@media (aspect-ratio>16/9){.a{color:red}}"],
    ["@media (foo:1){.a{color:red}}", "", { errors: ["invalid <mf-name> 'foo'"] }],
    ["@media (Hover1){.a{color:red}}", "", { errors: ["invalid <mf-name>: 'Hover1'"] }],
    ["@media (width:red){.a{color:red}}", "", { errors: ["invalid value <mf-value>: 'width'. expected value of type length"] }],
    ["@media only screen and (color){.a{color:red}}", "@media only screen and (color){.a{color:red}}"],
    ["@media screen,print{.a{color:red}}", "@media screen,print{.a{color:red}}"],
    ["@media not all{.a{color:red}}", "@media not all{.a{color:red}}"],
    ["@media (grid:0){.a{color:red}}", "@media (grid:0){.a{color:red}}"],
    ["@media (grid:2){.a{color:red}}", "", { errors: ["invalid value <mf-value>: 'grid'. expected value of type boolean"] }],
    ["@media (orientation:portrait){.a{color:red}}", "@media (orientation:portrait){.a{color:red}}"],
    ["@media (orientation:foo){.a{color:red}}", "", { errors: ["invalid value <mf-value>: 'orientation'. expected value of type keyword"] }],
    ["@media (min-resolution:96dpi){.a{color:red}}", "@media (resolution>=1x){.a{color:red}}"],
    ["@media (resolution>1dppx){.a{color:red}}", "@media (resolution>1x){.a{color:red}}"],
    ["@supports (display:grid){.a{color:red}}", "@supports (display:grid){.a{color:red}}"],
    ["@supports not (display:grid){.a{color:red}}", "@supports not (display:grid){.a{color:red}}"],
    ["@supports selector(a>b){.a{color:red}}", "@supports selector(a>b){.a{color:red}}"],
    ["@supports font-tech(color-COLRv1){.a{color:red}}", "@supports font-tech(color-COLRv1){.a{color:red}}"],
    [
        "@supports (display:grid) and (color:red) or (top:0){.a{color:red}}",
        "",
        { errors: ["cannot mix <and> and <or> at the same level at :1:42"] },
    ],
    ['@counter-style x{system:cyclic;symbols:"a"}', '@counter-style x{system:cyclic;symbols:"a"}'],
    ["@counter-style{system:cyclic}", "", { errors: ["could not match syntax"] }],
    [
        '@property --a{syntax:"<length>";inherits:false;initial-value:1px}',
        '@property --a{syntax:"<length>";inherits:false;initial-value:1px}',
    ],
    ['@property a{syntax:"*"}', "", { errors: ["could not match syntax"] }],
    ["@keyframes x{from{color:red}to{color:blue}}", "@keyframes x{0%{color:red}to{color:blue}}"],
    ["@keyframes x{entry 0%{top:0}exit 100%{top:1px}}", "@keyframes x{entry 0%{top:0}exit 100%{top:1px}}"],
    ["@keyframes x{foo{color:red}}", "", { errors: ["could not match syntax"] }],
    ["@keyframes x{0%{color:red}100%{color:blue}}", "@keyframes x{0%{color:red}to{color:blue}}"],
    ['@keyframes "x y"{from{color:red}}', '@keyframes "x y"{0%{color:red}}'],
    ["@keyframes x{from,50%{color:red}}", "@keyframes x{0%,50%{color:red}}"],
    ["@keyframes x{from;to{color:red}}", "@keyframes x{to{color:red}}", { errors: ["invalid statement"] }],
    ["@keyframes x{1px{color:red}}", "", { errors: ["could not match syntax"] }],
    ["@starting-style{.a{color:red}}", "@starting-style{.a{color:red}}"],
    ["@view-transition{navigation:auto}", "@view-transition{navigation:auto}"],
    ["@position-try --a{top:1px}", "@position-try --a{top:1px}"],
    ["@color-profile --a{src:url(a)}", "@color-profile --a{src:url(a)}"],
    [
        "@font-palette-values --a{font-family:a;base-palette:1}",
        "@font-palette-values --a{font-family:a;base-palette:1}",
    ],
    ["@document url(a){.a{color:red}}", "@document url(a){.a{color:red}}"],
    ["@-moz-document url(){.a{color:red}}", "@-moz-document url(){.a{color:red}}"],
    ["@charset utf-8;", "", { errors: ["expecting <string>"] }],
    [
        "@custom-media --a (width>1px);@media (--a){.a{color:red}}",
        "@custom-media --a (width>1px);@media (--a){.a{color:red}}",
    ],
    ["@nest &{color:red}", "@nest &{color:red}", { errors: ["unknown at-rule"] }],
    [".a{@nest .b &{color:red}}", ".a{@nest .b &{color:red}}", { errors: ["unknown at-rule"] }],
    ["@function --f(--x){result:var(--x)}.a{width:--f(1px)}", "@function --f(--x){result:var(--x)}.a{width:--f(1px)}"],
    ["@mixin --m{color:red}.a{@apply --m}", "@mixin --m{color:red}.a{@apply --m}"],
];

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
) {
    describe("at-rules: valid and invalid preludes", function () {
        for (const [css, expected, { options = {}, errors = [], throws = null } = {}] of tests) {
            const name =
                css.replace(/\s+/g, " ") + (Object.keys(options).length > 0 ? " " + JSON.stringify(options) : "");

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
                    await transform(css, {
                        resolveImport: false,
                        ...options,
                        features: Features.DEFAULT & ~Features.INLINE_CUSTOM_MEDIA,
                    }),
                    transformSync(css, {
                        resolveImport: false,
                        ...options,
                        features: Features.DEFAULT & ~Features.INLINE_CUSTOM_MEDIA,
                    }),
                ]) {
                    expect(result.code).equals(expected);
                    expect(result.errors.map((error) => error.message)).deep.equals(errors);
                }
            });
        }
    });
}
