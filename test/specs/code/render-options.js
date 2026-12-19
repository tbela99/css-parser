import { MergeRulesEnum, Features } from '../../../dist/ast/types.js';

// [css, expected output, { options, errors, throws }]: the errors are empty unless they are specified
const tests = [
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", ".a{color:red;width:1px}@media print{.b{color:blue}}@unknown x;@font-face{font-family:a}", { errors: ["unknown at-rule"] }],
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", "/*! lic *//* c */.a{/* in */color:red;/*! keep */width:1px}<!-- -->@media print{/* m */.b{color:blue}}@unknown x;@font-face{font-family:a}", { options: { removeComments: false }, errors: ["unknown at-rule"] }],
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", "/*! lic */\n/* c */\n.a {\n /* in */\n color: red;\n /*! keep */\n width: 1px\n}\n<!-- -->\n@media print {\n /* m */\n .b {\n  color: blue\n }\n}\n@unknown x;\n@font-face {\n font-family: a\n}", { options: { removeComments: false, beautify: true }, errors: ["unknown at-rule"] }],
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", "/*! lic */\n/* c */\n.a {\n /* in */\n color: red;\n /*! keep */\n width: 1px\n}\n<!-- -->\n@media print {\n /* m */\n .b {\n  color: blue\n }\n}\n@unknown x;\n@font-face {\n font-family: a\n}", { options: { minify: false, beautify: true }, errors: ["unknown at-rule"] }],
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", "/*! lic */\n/* c */\n.a {\n /* in */\n color: red;\n /*! keep */\n width: 1px\n}\n<!-- -->\n@media print {\n /* m */\n .b {\n  color: blue\n }\n}\n@unknown x;\n@font-face {\n font-family: a\n}", { options: { minify: false }, errors: ["unknown at-rule"] }],
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", "/*! lic */.a{color:red;/*! keep */width:1px}@media print{.b{color:blue}}@unknown x;@font-face{font-family:a}", { options: { preserveLicense: true }, errors: ["unknown at-rule"] }],
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", "/*! lic */\n.a {\n color: red;\n /*! keep */\n width: 1px\n}\n@media print {\n .b {\n  color: blue\n }\n}\n@unknown x;\n@font-face {\n font-family: a\n}", { options: { preserveLicense: true, beautify: true }, errors: ["unknown at-rule"] }],
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", ".a\t{\n\tcolor:\tred;\n\twidth:\t1px\n}\n@media\tprint\t{\n\t.b\t{\n\t\tcolor:\tblue\n\t}\n}\n@unknown\tx;\n@font-face\t{\n\tfont-family:\ta\n}", { options: { beautify: true, indent: "\t" }, errors: ["unknown at-rule"] }],
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", ".a {\r\n color: red;\r\n width: 1px\r\n}\r\n@media print {\r\n .b {\r\n  color: blue\r\n }\r\n}\r\n@unknown x;\r\n@font-face {\r\n font-family: a\r\n}", { options: { beautify: true, newLine: "\r\n" }, errors: ["unknown at-rule"] }],
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", ".a{color:red;width:1px}@media print{.b{color:blue}}@unknown x;@font-face{font-family:a}", { options: { validation: false }, errors: ["unknown at-rule"] }],
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", ".a{color:red;width:1px}@media print{.b{color:blue}}@unknown x;@font-face{font-family:a}", { options: { validation: true }, errors: ["unknown at-rule"] }],
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", ".a{color:red;width:1px}@media print{.b{color:blue}}@unknown x;@font-face{font-family:a}", { options: { lenient: true }, errors: ["unknown at-rule"] }],
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", ".a{color:red;width:1px}@media print{.b{color:blue}}@font-face{font-family:a}", { options: { lenient: false }, errors: ["unknown at-rule"] }],
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", ".a{color:red;width:1px}@media print{.b{color:blue}}@unknown x;@font-face{font-family:a}", { options: { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES }, errors: ["unknown at-rule"] }],
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", ".a{color:red;width:1px}@media print{.b{color:blue}}@unknown x;@font-face{font-family:a}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES }, errors: ["unknown at-rule"] }],
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", ".a{color:red;width:1px}@media print{.b{color:blue}}@unknown x;@font-face{font-family:a}", { options: { parseColor: false }, errors: ["unknown at-rule"] }],
    ["/*! lic */\n/* c */\n@charset \"utf-8\";\n.a{/* in */color:red;/*! keep */width:1px}\n<!-- -->\n@media print{/* m */.b{color:blue}}\n@unknown x;\n.c{}\n@media screen{}\n@font-face{font-family:a}", ".a{color:red;width:1px}@media print{.b{color:blue}}@unknown x;@font-face{font-family:a}", { options: { pass: 2 }, errors: ["unknown at-rule"] }],
    [".a{color:red}.a{width:1px}.b{color:red}.c{color:red}", ".a {\n color: red;\n width: 1px\n}\n.b,.c {\n color: red\n}", { options: { minify: false, mergeRules: MergeRulesEnum.Identical } }],
    [".a{color:red;width:1px}.b{color:red;height:1px}", ".a {\n color: red;\n width: 1px\n}\n.b {\n color: red;\n height: 1px\n}", { options: { minify: false, mergeRules: MergeRulesEnum.Identical } }],
    [".a{&:hover{color:red}}.b{&:hover{color:red}}", ".a {\n &:hover {\n  color: red\n }\n}\n.b {\n &:hover {\n  color: red\n }\n}", { options: { minify: false, mergeRules: MergeRulesEnum.Identical } }],
    [".a{color:red}/* c */.a{color:red}", "/* c */\n.a {\n color: red;\n color: red\n}", { options: { minify: false, mergeRules: MergeRulesEnum.Identical } }],
    [".a:hover{color:red}.a:focus{color:red}", ".a:hover,.a:focus {\n color: red\n}", { options: { minify: false, mergeRules: MergeRulesEnum.Identical } }],
    ["::-webkit-x{color:red}::-moz-x{color:red}", "::-webkit-x {\n color: red\n}\n::-moz-x {\n color: red\n}", { options: { minify: false, mergeRules: MergeRulesEnum.Identical } }],
    ["a:-webkit-any(b){color:red}a:-moz-any(b){color:red}", "a:-webkit-any(b) {\n color: red\n}\na:-moz-any(b) {\n color: red\n}", { options: { minify: false, mergeRules: MergeRulesEnum.Identical } }],
    ["@media print{.a{color:red}}@media print{.b{color:red}}", "@media print {\n .a,.b {\n  color: red\n }\n}", { options: { minify: false, mergeRules: MergeRulesEnum.Identical } }],
    [".a{@layer x;color:red}.b{color:red}", ".a {\n @layer x;\n color: red\n}\n.b {\n color: red\n}", { options: { minify: false, mergeRules: MergeRulesEnum.Identical } }],
    [".a\\,b{color:red}.a[b=\",\"]{color:red}", ".a\\,b,.a[b=\",\"] {\n color: red\n}", { options: { minify: false, mergeRules: MergeRulesEnum.Identical } }],
    ["a > b , c + d{color:red}a ~ b{color:red}a||b{color:red}", "a>b,c+d,a~b,a||b {\n color: red\n}", { options: { minify: false, mergeRules: MergeRulesEnum.Identical } }],
    [".a{color:red}.a{width:1px}.b{color:red}.c{color:red}", ".b,.a {\n color: red\n}\n.a {\n width: 1px\n}\n.c {\n color: red\n}", { options: { minify: false, mergeRules: MergeRulesEnum.All } }],
    [".a{color:red;width:1px}.b{color:red;height:1px}", ".a,.b {\n color: red\n}\n.b {\n height: 1px\n}\n.a {\n width: 1px\n}", { options: { minify: false, mergeRules: MergeRulesEnum.All } }],
    [".a{&:hover{color:red}}.b{&:hover{color:red}}", ".a {\n &:hover {\n  color: red\n }\n}\n.b {\n &:hover {\n  color: red\n }\n}", { options: { minify: false, mergeRules: MergeRulesEnum.All } }],
    [".a{color:red}/* c */.a{color:red}", "/* c */\n.a {\n color: red;\n color: red\n}", { options: { minify: false, mergeRules: MergeRulesEnum.All } }],
    [".a:hover{color:red}.a:focus{color:red}", ".a:hover,.a:focus {\n color: red\n}", { options: { minify: false, mergeRules: MergeRulesEnum.All } }],
    ["::-webkit-x{color:red}::-moz-x{color:red}", "::-webkit-x {\n color: red\n}\n::-moz-x {\n color: red\n}", { options: { minify: false, mergeRules: MergeRulesEnum.All } }],
    ["a:-webkit-any(b){color:red}a:-moz-any(b){color:red}", "a:-webkit-any(b) {\n color: red\n}\na:-moz-any(b) {\n color: red\n}", { options: { minify: false, mergeRules: MergeRulesEnum.All } }],
    ["@media print{.a{color:red}}@media print{.b{color:red}}", "@media print {\n .a,.b {\n  color: red\n }\n}", { options: { minify: false, mergeRules: MergeRulesEnum.All } }],
    [".a{@layer x;color:red}.b{color:red}", ".a {\n @layer x;\n color: red\n}\n.b {\n color: red\n}", { options: { minify: false, mergeRules: MergeRulesEnum.All } }],
    [".a\\,b{color:red}.a[b=\",\"]{color:red}", ".a\\,b,.a[b=\",\"] {\n color: red\n}", { options: { minify: false, mergeRules: MergeRulesEnum.All } }],
    ["a > b , c + d{color:red}a ~ b{color:red}a||b{color:red}", "a>b,c+d,a~b,a||b {\n color: red\n}", { options: { minify: false, mergeRules: MergeRulesEnum.All } }],
    [".a{color:red}.a{width:1px}.b{color:red}.c{color:red}", ".a{color:red;width:1px}.b,.c{color:red}", { options: { mergeRules: MergeRulesEnum.Identical } }],
    [".a{color:red;width:1px}.b{color:red;height:1px}", ".a{color:red;width:1px}.b{color:red;height:1px}", { options: { mergeRules: MergeRulesEnum.Identical } }],
    [".a{&:hover{color:red}}.b{&:hover{color:red}}", ".a{&:hover{color:red}}.b{&:hover{color:red}}", { options: { mergeRules: MergeRulesEnum.Identical } }],
    [".a{color:red}/* c */.a{color:red}", ".a{color:red}", { options: { mergeRules: MergeRulesEnum.Identical } }],
    [".a:hover{color:red}.a:focus{color:red}", ".a{&:hover,&:focus{color:red}}", { options: { mergeRules: MergeRulesEnum.Identical } }],
    ["::-webkit-x{color:red}::-moz-x{color:red}", "::-webkit-x{color:red}::-moz-x{color:red}", { options: { mergeRules: MergeRulesEnum.Identical } }],
    ["a:-webkit-any(b){color:red}a:-moz-any(b){color:red}", "a{&:-webkit-any(b){color:red}&:-moz-any(b){color:red}}", { options: { mergeRules: MergeRulesEnum.Identical } }],
    ["@media print{.a{color:red}}@media print{.b{color:red}}", "@media print{.a,.b{color:red}}", { options: { mergeRules: MergeRulesEnum.Identical } }],
    [".a{@layer x;color:red}.b{color:red}", ".a{@layer x;color:red}.b{color:red}", { options: { mergeRules: MergeRulesEnum.Identical } }],
    [".a\\,b{color:red}.a[b=\",\"]{color:red}", ".a\\,b,.a[b=\",\"]{color:red}", { options: { mergeRules: MergeRulesEnum.Identical } }],
    ["a > b , c + d{color:red}a ~ b{color:red}a||b{color:red}", "a>b,c+d,a~b,a||b{color:red}", { options: { mergeRules: MergeRulesEnum.Identical } }],
    [".a{color:red}.a{width:1px}.b{color:red}.c{color:red}", ".a{color:red;width:1px}.b{color:red}.c{color:red}", { options: { mergeRules: false } }],
    [".a{color:red;width:1px}.b{color:red;height:1px}", ".a{color:red;width:1px}.b{color:red;height:1px}", { options: { mergeRules: false } }],
    [".a{&:hover{color:red}}.b{&:hover{color:red}}", ".a{&:hover{color:red}}.b{&:hover{color:red}}", { options: { mergeRules: false } }],
    [".a{color:red}/* c */.a{color:red}", ".a{color:red}", { options: { mergeRules: false } }],
    [".a:hover{color:red}.a:focus{color:red}", ".a{&:hover{color:red}&:focus{color:red}}", { options: { mergeRules: false } }],
    ["::-webkit-x{color:red}::-moz-x{color:red}", "::-webkit-x{color:red}::-moz-x{color:red}", { options: { mergeRules: false } }],
    ["a:-webkit-any(b){color:red}a:-moz-any(b){color:red}", "a{&:-webkit-any(b){color:red}&:-moz-any(b){color:red}}", { options: { mergeRules: false } }],
    ["@media print{.a{color:red}}@media print{.b{color:red}}", "@media print{.a{color:red}.b{color:red}}", { options: { mergeRules: false } }],
    [".a{@layer x;color:red}.b{color:red}", ".a{@layer x;color:red}.b{color:red}", { options: { mergeRules: false } }],
    [".a\\,b{color:red}.a[b=\",\"]{color:red}", ".a\\,b{color:red}.a[b=\",\"]{color:red}", { options: { mergeRules: false } }],
    ["a > b , c + d{color:red}a ~ b{color:red}a||b{color:red}", "a>b,c+d{color:red}a{~b{color:red}||b{color:red}}", { options: { mergeRules: false } }],
    [".a{color:red}.a{width:1px}.b{color:red}.c{color:red}", ".b,.a{color:red}.a{width:1px}.c{color:red}", { options: { mergeRules: true } }],
    [".a{color:red;width:1px}.b{color:red;height:1px}", ".a,.b{color:red}.b{height:1px}.a{width:1px}", { options: { mergeRules: true } }],
    [".a{&:hover{color:red}}.b{&:hover{color:red}}", ".a{&:hover{color:red}}.b{&:hover{color:red}}", { options: { mergeRules: true } }],
    [".a{color:red}/* c */.a{color:red}", ".a{color:red}", { options: { mergeRules: true } }],
    [".a:hover{color:red}.a:focus{color:red}", ".a{&:hover,&:focus{color:red}}", { options: { mergeRules: true } }],
    ["::-webkit-x{color:red}::-moz-x{color:red}", "::-webkit-x{color:red}::-moz-x{color:red}", { options: { mergeRules: true } }],
    ["a:-webkit-any(b){color:red}a:-moz-any(b){color:red}", "a{&:-webkit-any(b){color:red}&:-moz-any(b){color:red}}", { options: { mergeRules: true } }],
    ["@media print{.a{color:red}}@media print{.b{color:red}}", "@media print{.a,.b{color:red}}", { options: { mergeRules: true } }],
    [".a{@layer x;color:red}.b{color:red}", ".a{@layer x;color:red}.b{color:red}", { options: { mergeRules: true } }],
    [".a\\,b{color:red}.a[b=\",\"]{color:red}", ".a\\,b,.a[b=\",\"]{color:red}", { options: { mergeRules: true } }],
    ["a > b , c + d{color:red}a ~ b{color:red}a||b{color:red}", "a>b,c+d,a~b,a||b{color:red}", { options: { mergeRules: true } }],
    [".a{color:red}.a{color:red}", ".a{color:red}"],
    [".a{color:red}.b{color:red}.a{color:red}", ".a,.b{color:red}"],
    [".a{color:red;color:red}", ".a{color:red}"],
    [".a{color:red!important;color:blue}", ".a{color:red!important}"],
    [".a{width:1px;width:2px}", ".a{width:2px}"],
    [".a{--a:1;--a:1}", ".a{--a:1}"],
    [".foo .bar{color:red}.foo .baz{color:red}", ".foo{.bar,.baz{color:red}}"],
    [".foo .bar{color:red}.foo .baz{width:1px}", ".foo{.bar{color:red}.baz{width:1px}}"],
    [".foo{.bar{color:red}}.foo{.baz{color:blue}}", ".foo{.bar{color:red}.baz{color:blue}}"],
    [".a,.b{color:red}.b,.a{color:red}", ".a,.b{color:red}"],
    [".a:hover,.a{color:red}", ".a{&:hover,&{color:red}}"],
    [".a,.a{color:red}", ".a{color:red}"],
    ["a.b>c,a.b>d{color:red}a.b>e{width:1px}", "a.b{>c,>d{color:red}>e{width:1px}}"],
    ["@media print{.a{color:red}}@media print{.a{color:red}}", "@media print{.a{color:red}}"],
    ["@supports (a:b){.a{color:red}}@supports (a:b){.a{width:1px}}", "@supports (a:b){.a{color:red;width:1px}}"],
    ["@layer a{.a{color:red}}@layer a{.b{color:red}}", "@layer a{.a,.b{color:red}}"],
    ["@keyframes x{to{color:red}}@keyframes x{to{color:red}}", "@keyframes x{to{color:red}}"],
    ["@font-face{font-family:a}@font-face{font-family:a}", "@font-face{font-family:a}@font-face{font-family:a}"],
    [".a{@media print{color:red}@media print{width:1px}}", ".a{@media print{color:red;width:1px}}"],
    [".a{}.b{.c{}}", ""],
    [".a{color:red}.b{color:red;width:1px}.c{width:1px}", ".a,.b{color:red}.b,.c{width:1px}"],
    ["table.a tr td,table.a tr th{color:red}", "table.a tr{& td,& th{color:red}}"],
    [".a .b .c{color:red}.a .b .d{width:1px}.a .e{top:0}", ".a{.b{.c{color:red}.d{width:1px}}.e{top:0}}"],
];

export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ColorType, EnumToken, ModuleCaseTransformEnum, ModuleScopeEnumOptions, transformSync) {

    describe("render options", function () {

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
