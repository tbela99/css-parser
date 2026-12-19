
// [css, expected output, { options, errors, throws }]: the errors are empty unless they are specified
const tests = [
    ["a:is(u+a){color:red}", "a:is(u+a){color:red}"],
    ["a b,,c{color:red}", "", { errors: ["Unmatched token Comma"] }],
    [",a{color:red}", "", { errors: ["Unexpected token Comma"] }],
    ["a,{color:red}", "", { errors: ["Unmatched token Comma"] }],
    ["a>>b{color:red}", "a>>b{color:red}"],
    [">a{color:red}", "", { errors: ["Unexpected token GtTokenType"] }],
    ["a||b{color:red}", "a||b{color:red}"],
    ["a|b{color:red}", "a|b{color:red}"],
    ["*|*{color:red}", "*|*{color:red}"],
    ["|a{color:red}", "|a{color:red}"],
    ["*.a{color:red}", ".a{color:red}"],
    ["*#a{color:red}", "#a{color:red}"],
    ["*[a]{color:red}", "[a]{color:red}"],
    ["*:hover{color:red}", ":hover{color:red}"],
    ["*::before{color:red}", ":before{color:red}"],
    ["a::before{color:red}", "a:before{color:red}"],
    ["a:before{color:red}", "a:before{color:red}"],
    ["a:foo{color:red}", "a:foo{color:red}"],
    ["a::foo{color:red}", "a::foo{color:red}"],
    ["a:nth-child(2n+1){color:red}", "a:nth-child(odd){color:red}"],
    ["a:nth-child(foo){color:red}", "", { errors: ["could not match syntax"] }],
    ["a:nth-child(2n+1 of .a){color:red}", "a:nth-child(odd of .a){color:red}"],
    ["a:not(.b){color:red}", "a:not(.b){color:red}"],
    ["a:not(){color:red}", "", { errors: ["could not match syntax"] }],
    ["a:is(.b,.c){color:red}", "a{&.b,&.c{color:red}}"],
    ["a:where(.b){color:red}", "a:where(.b){color:red}"],
    ["a:has(>b){color:red}", "a:has(>b){color:red}"],
    ["a:lang(en){color:red}", "a:lang(en){color:red}"],
    ["[a=b]{color:red}", "[a=b]{color:red}"],
    ['[a="b" i]{color:red}', "[a=b i]{color:red}"],
    ["[a~=b]{color:red}", "[a~=b]{color:red}"],
    ["[a|=b]{color:red}", "[a|=b]{color:red}"],
    ['[a^="b c"]{color:red}', '[a^="b c"]{color:red}'],
    ["[a$=b]{color:red}", "[a$=b]{color:red}"],
    ["[a*=b]{color:red}", "[a*=b]{color:red}"],
    ['[a="1"]{color:red}', '[a="1"]{color:red}'],
    ["[|a]{color:red}", "[|a]{color:red}"],
    ["[*|a]{color:red}", "[*|a]{color:red}"],
    ["[a=b{color:red}", "", { errors: ["Unmatched token AttrStartTokenType"] }],
    ["a::slotted(b){color:red}", "a::slotted(b){color:red}"],
    ["a::part(b){color:red}", "a::part(b){color:red}"],
    ["a:host(.b){color:red}", "a:host(.b){color:red}"],
    ["a::-webkit-foo{color:red}", "a::-webkit-foo{color:red}"],
    ["a:-moz-bar{color:red}", "a:-moz-bar{color:red}"],
    ["a:dir(ltr){color:red}", "a:dir(ltr){color:red}"],
    ["1a{color:red}", "", { errors: ["Unsupported selector token Dimension"] }],
    ["#1{color:red}", "", { errors: ["invalid hash id"] }],
    ["a{&:hover{color:red}}", "a{&:hover{color:red}}"],
    ["a{& b{color:red}}", "a{& b{color:red}}"],
    ["a{b &{color:red}}", "a{b &{color:red}}"],
    ["a{>b{color:red}}", "a{>b{color:red}}"],
    ["a{+b,~c{color:red}}", "a{+b,~c{color:red}}"],
    ["a{&{color:red}}", "a{&{color:red}}"],
    [".a{.b{color:red}.c{color:red}}", ".a{.b,.c{color:red}}"],
    [".a .b,.a .c{color:red}", ".a{.b,.c{color:red}}"],
    [".a>.b,.a>.c{color:red}", ".a{>.b,>.c{color:red}}"],
    ["a.b,a.c{color:red}", "a{&.b,&.c{color:red}}"],
    ["a:hover,a:focus{color:red}", "a{&:hover,&:focus{color:red}}"],
    [".a\\:b{color:red}", ".a\\:b{color:red}"],
    ["a:nth-child(even){color:red}", "a:nth-child(2n){color:red}"],
    ["a:nth-of-type(odd){color:red}", "a:nth-of-type(odd){color:red}"],
    ["a:nth-child(-n+3){color:red}", "a:nth-child(-n+3){color:red}"],
    ["a:nth-child(+3n-2){color:red}", "a:nth-child(3n-2){color:red}"],
    ["a:is(b){color:red}", "a:is(b){color:red}"],
    ["a,b:foo,c{color:red}", "a,b:foo,c{color:red}"],
    ["::-moz-x,a{color:red}", "::-moz-x,a{color:red}"],
];

export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ColorType, EnumToken, ModuleCaseTransformEnum, ModuleScopeEnumOptions, transformSync) {

    describe("selectors", function () {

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
