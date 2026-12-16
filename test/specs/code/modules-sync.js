import { ModuleScopeEnumOptions, ModuleCaseTransformEnum } from '../../../dist/ast/types.js';

// [css, expected output, { options, errors, mapping, throws }]: the errors are empty unless they are specified
const tests = [
    [".button-a{color:red}.fooBar{color:blue}", ".button-a_o15eu{color:red}.fooBar_ncgp5{color:blue}", { options: { module: ModuleCaseTransformEnum.CamelCase }, mapping: {"buttonA": "button-a_o15eu", "fooBar": "fooBar_ncgp5"} }],
    [".button-a{color:red}.fooBar{color:blue}", ".button-a_o15eu{color:red}.fooBar_ncgp5{color:blue}", { options: { module: { naming: ModuleCaseTransformEnum.CamelCase } }, mapping: {"buttonA": "button-a_o15eu", "fooBar": "fooBar_ncgp5"} }],
    [".button-a{color:red}.fooBar{color:blue}", ".buttonA_o15eu{color:red}.fooBar_ncgp5{color:blue}", { options: { module: ModuleCaseTransformEnum.CamelCaseOnly }, mapping: {"buttonA": "buttonA_o15eu", "fooBar": "fooBar_ncgp5"} }],
    [".button-a{color:red}.fooBar{color:blue}", ".buttonA_o15eu{color:red}.fooBar_ncgp5{color:blue}", { options: { module: { naming: ModuleCaseTransformEnum.CamelCaseOnly } }, mapping: {"buttonA": "buttonA_o15eu", "fooBar": "fooBar_ncgp5"} }],
    [".button-a{color:red}.fooBar{color:blue}", ".button-a_o15eu{color:red}.fooBar_ncgp5{color:blue}", { options: { module: ModuleCaseTransformEnum.DashCase }, mapping: {"button-a": "button-a_o15eu", "foo-bar": "fooBar_ncgp5"} }],
    [".button-a{color:red}.fooBar{color:blue}", ".button-a_o15eu{color:red}.fooBar_ncgp5{color:blue}", { options: { module: { naming: ModuleCaseTransformEnum.DashCase } }, mapping: {"button-a": "button-a_o15eu", "foo-bar": "fooBar_ncgp5"} }],
    [".button-a{color:red}.fooBar{color:blue}", ".button-a_o15eu{color:red}.foo-bar_ncgp5{color:blue}", { options: { module: ModuleCaseTransformEnum.DashCaseOnly }, mapping: {"button-a": "button-a_o15eu", "foo-bar": "foo-bar_ncgp5"} }],
    [".button-a{color:red}.fooBar{color:blue}", ".button-a_o15eu{color:red}.foo-bar_ncgp5{color:blue}", { options: { module: { naming: ModuleCaseTransformEnum.DashCaseOnly } }, mapping: {"button-a": "button-a_o15eu", "foo-bar": "foo-bar_ncgp5"} }],
    [".button-a{color:red}.fooBar{color:blue}", ".button-a_o15eu{color:red}.fooBar_ncgp5{color:blue}", { options: { module: ModuleCaseTransformEnum.IgnoreCase }, mapping: {"button-a": "button-a_o15eu", "fooBar": "fooBar_ncgp5"} }],
    [".button-a{color:red}.fooBar{color:blue}", ".button-a_o15eu{color:red}.fooBar_ncgp5{color:blue}", { options: { module: { naming: ModuleCaseTransformEnum.IgnoreCase } }, mapping: {"button-a": "button-a_o15eu", "fooBar": "fooBar_ncgp5"} }],
    [".a{color:red}", ".a_r8cl1{color:red}", { options: { module: ModuleScopeEnumOptions.Pure }, mapping: {"a": "a_r8cl1"} }],
    ["div{color:red}", null, { options: { module: ModuleScopeEnumOptions.Pure }, throws: "pure module: No id or class found in selector 'div'" }],
    [".button-a{color:red}.fooBar{color:blue}", ":export{button-a:button-a_o15eu;fooBar:fooBar_ncgp5;}.button-a_o15eu{color:red}.fooBar_ncgp5{color:blue}", { options: { module: ModuleScopeEnumOptions.ICSS }, mapping: {"button-a": "button-a_o15eu", "fooBar": "fooBar_ncgp5"} }],
    [".button-a{color:red}.fooBar{color:blue}", ".button-a_o15eu{color:red}.fooBar_ncgp5{color:blue}", { options: { module: { scoped: true } }, mapping: {"button-a": "button-a_o15eu", "fooBar": "fooBar_ncgp5"} }],
    [".button-a{color:red}.fooBar{color:blue}", ".button-a{color:red}.fooBar{color:blue}", { options: { module: { scoped: false } }, mapping: {"button-a": "button-a", "fooBar": "fooBar"} }],
    [".button-a{color:red}.fooBar{color:blue}", ".button-a{color:red}.fooBar{color:blue}", { options: { module: { scoped: ModuleScopeEnumOptions.Global } }, mapping: {"button-a": "button-a", "fooBar": "fooBar"} }],
    [":local(.a) .b{color:red}", ".a_r8cl1 .b_qx1aq{color:red}", { options: { module: true }, mapping: {"a": "a_r8cl1", "b": "b_qx1aq"} }],
    [":local .a .b{color:red}", ".a_r8cl1 .b_qx1aq{color:red}", { options: { module: true }, mapping: {"a": "a_r8cl1", "b": "b_qx1aq"} }],
    [":global .a .b{color:red}", ".a .b{color:red}", { options: { module: true }, mapping: {} }],
    [".c :global .a:hover>.b{color:red}", ".c_pmqzf .a:hover>.b{color:red}", { options: { module: true }, mapping: {"c": "c_pmqzf"} }],
    [":global .a :local .b{color:red}", ".a .b_qx1aq{color:red}", { options: { module: true }, mapping: {"b": "b_qx1aq"} }],
    [":global .a,.b{color:red}", ".a,.b_qx1aq{color:red}", { options: { module: true }, mapping: {"b": "b_qx1aq"} }],
    [":global .a:not(.c) :local(.b){color:red}", ".a:not(.c) .b_qx1aq{color:red}", { options: { module: true }, mapping: {"b": "b_qx1aq"} }],
    [":global{.a{color:red}}", ".a{color:red}", { options: { module: true }, mapping: {} }],
    [":global .a{.c{color:red}}", ".a .c{color:red}", { options: { module: true }, mapping: {} }],
    [":global(.a:not(.c)) .b{color:red}", ".a:not(.c) .b_qx1aq{color:red}", { options: { module: true }, mapping: {"b": "b_qx1aq"} }],
    [":global(.a .c) .b{color:red}", ".a .c .b_qx1aq{color:red}", { options: { module: true }, mapping: {"b": "b_qx1aq"} }],
    [".t{color:red}.a{composes:t;color:blue}", ".t_yfjs8{color:red}.a_r8cl1{color:blue}", { options: { module: true }, mapping: {"t": "t_yfjs8", "a": "a_r8cl1 t_yfjs8"} }],
    [".a{composes:btn big from global;color:blue}", ".a_r8cl1{color:blue}", { options: { module: true }, mapping: {"a": "a_r8cl1 btn big"} }],
    [".a{composes:btn from foo;color:blue}", ".a_r8cl1{color:blue}", { options: { module: true }, errors: ["composes 'foo' is not supported"], mapping: {"a": "a_r8cl1"} }],
    [".a{composes:;color:blue}", ".a_r8cl1{color:blue}", { options: { module: true }, errors: ["declaration value missing"], mapping: {"a": "a_r8cl1"} }],
    [".t{width:1px}.a{@media print{composes:t;color:blue}}", ".t_yfjs8{width:1px}@media print{.a_r8cl1{color:blue}}", { options: { module: true }, mapping: {"t": "t_yfjs8", "a": "a_r8cl1 t_yfjs8"} }],
    ["@value c: red;.a{color:red}", ".a_r8cl1{color:red}", { options: { module: true }, mapping: {"a": "a_r8cl1"} }],
    ["@value blue from nothing;.a{color:red}", ".a_r8cl1{color:red}", { options: { module: true }, errors: ["could not resolve @value import from 'nothing'"], mapping: {"a": "a_r8cl1"} }],
    [".a{grid-column-start:foo-start;grid-column-end:foo-end}", ".a_r8cl1{grid-column:foo_sdhq6-start/foo_sdhq6-end}", { options: { module: true }, mapping: {"a": "a_r8cl1", "foo": "foo_sdhq6", "foo-start": "foo_sdhq6-start", "foo-end": "foo_sdhq6-end"} }],
    [".a{grid-column:span 2;grid-row:auto/span foo}", ".a_r8cl1{grid-area:auto/span 2/span foo_sdhq6}", { options: { module: true }, mapping: {"a": "a_r8cl1", "foo": "foo_sdhq6"} }],
    ['.a{grid-template-areas:"h m" "h f"}.b{grid-area:h}.c{grid-area:m}', '.a_r8cl1{grid-template-areas:"h_k37gw m_fkoxd""h_k37gw f_mpt2i"}.b_qx1aq{grid-area:h_k37gw}.c_pmqzf{grid-area:m_fkoxd}', { options: { module: true }, mapping: {"a": "a_r8cl1", "h": "h_k37gw", "m": "m_fkoxd", "f": "f_mpt2i", "b": "b_qx1aq", "c": "c_pmqzf"} }],
    ['.a{grid-template:"h m" 1fr / 1fr 2fr}', '.a_r8cl1{grid-template:"h_k37gw m_fkoxd"1fr/1fr 2fr}', { options: { module: true }, mapping: {"a": "a_r8cl1", "h": "h_k37gw", "m": "m_fkoxd"} }],
    ['.a{grid-template-areas:"h m";grid-area:h}', '.a{grid-template-areas:"h m";grid-area:h}', { options: { module: { scoped: ModuleScopeEnumOptions.Global } }, mapping: {"a": "a", "h": "h", "m": "m"} }],
    ["@keyframes x{to{color:red}}.a{animation:x 1s}", "@keyframes x_u7bk0{to{color:red}}.a_r8cl1{animation:x_u7bk0 1s}", { options: { module: true }, mapping: {"x": "x_u7bk0", "a": "a_r8cl1"} }],
    ["@container n (width>1px){.a{color:red}}", "@container n (width>1px){.a_r8cl1{color:red}}", { options: { module: true }, mapping: {"a": "a_r8cl1"} }],
    [".a{&.a{color:red}.b &{color:blue}}", ".a_r8cl1.a_r8cl1{color:red}.b_qx1aq .a_r8cl1{color:blue}", { options: { module: true }, mapping: {"a": "a_r8cl1", "b": "b_qx1aq"} }],
    ['@property --x{syntax:"*";inherits:false}.a{--x:1;color:var(--x)}', '@property --x_u7bk0{syntax:"*";inherits:false}.a_r8cl1{--x_u7bk0:1;color:var(--x_u7bk0)}', { options: { module: true }, mapping: {"--x": "--x_u7bk0", "a": "a_r8cl1"} }],
];

export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ColorType, EnumToken, ModuleCaseTransformEnum, ModuleScopeEnumOptions, transformSync) {

    describe("css modules: transform() and transformSync()", function () {

        for (const [css, expected, { options = {}, errors = [], mapping = {}, throws = null } = {}] of tests) {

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
                    expect({ ...result.mapping }).deep.equals(mapping);
                }
            });
        }
    });
}
