import { Features } from '../../../dist/ast/types.js';

// [css, expected output, { options, errors, throws }]: the errors are empty unless they are specified
const tests = [
    [".a{-webkit-transform:rotate(1deg)}", ".a{transform:rotate(1deg)}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{-ms-grid-columns:1fr 2fr}", ".a{grid-template-columns:1fr 2fr}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{-ms-grid-column-span:2}", ".a{grid-column-end:span 2}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{-moz-appearance:none}", ".a{appearance:none}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{background:-webkit-linear-gradient(top,red,blue)}", ".a{background:linear-gradient(red,blue)}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{background:-webkit-gradient(linear,0 0,0 100%,from(red),to(blue))}", ".a{background:-webkit-gradient(linear,0 0,0 100%,from(red),to(blue))}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{background:-moz-linear-gradient(45deg,red,blue)}", ".a{background:linear-gradient(45deg,red,blue)}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{background:-webkit-radial-gradient(center,red,blue)}", ".a{background:radial-gradient(red,blue)}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a::-moz-placeholder{color:red}", ".a::placeholder{color:red}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a::-webkit-input-placeholder{color:red}", ".a::placeholder{color:red}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    ["a:-webkit-any-link{color:red}", "a:any-link{color:red}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    ["a:-webkit-autofill{color:red}", "a:autofill{color:red}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    ["@-webkit-keyframes x{to{color:red}}", "@keyframes x{to{color:red}}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    ["@media (-webkit-min-device-pixel-ratio:2){.a{color:red}}", "@media (resolution>=2x){.a{color:red}}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{width:-webkit-fit-content}", ".a{width:fit-content}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{width:-moz-calc(1px + 2px)}", ".a{width:3px}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{-ms-flex-pack:justify}", ".a{justify-content:space-between}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{-ms-flex-align:start}", ".a{align-items:flex-start}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{-webkit-foo:1}", ".a{-webkit-foo:1}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{display:-webkit-box}", ".a{display:flex}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{display:-moz-box!important}", ".a{display:flex!important}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{display:-webkit-inline-box}", ".a{display:inline-flex}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{display:-ms-flexbox}", ".a{display:flex}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{display:-ms-inline-flexbox}", ".a{display:inline-flex}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{display:-moz-inline-stack}", ".a{display:inline-block}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{display:-ms-grid}", ".a{display:grid}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{display:-WEBKIT-BOX}", ".a{display:flex}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{display:-webkit-box;display:-ms-flexbox;display:flex}", ".a{display:flex}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical}", ".a{display:flex;line-clamp:3;flex-direction:column}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{-webkit-box-orient:vertical;-webkit-box-direction:reverse}", ".a{flex-direction:column-reverse}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{-webkit-box-direction:normal;-webkit-box-orient:vertical;flex-direction:column}", ".a{flex-direction:column}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{-webkit-box-orient:var(--a)}", ".a{-webkit-box-orient:var(--a)}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{-webkit-box-pack:justify;-webkit-box-align:end}", ".a{justify-content:space-between;align-items:flex-end}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{align-items:center;-webkit-box-align:start}", ".a{align-items:center}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{-webkit-box-ordinal-group:3;-moz-box-flex:1}", ".a{order:2;flex-grow:1}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{-webkit-box-lines:multiple}", ".a{flex-flow:wrap}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{width:-webkit-fill-available}", ".a{width:stretch}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{font-family:-apple-system,serif}", ".a{font-family:-apple-system,serif}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{animation:-webkit-foo 1s}", ".a{animation:-webkit-foo 1s}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{vertical-align:-webkit-baseline-middle}", ".a{vertical-align:-webkit-baseline-middle}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
    [".a{-ms-grid-row-span:2;-ms-grid-row:1}", ".a{grid-row:1/span 2}", { options: { features: Features.DEFAULT | Features.REMOVE_PREFIXES } }],
];

export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ColorType, EnumToken, ModuleCaseTransformEnum, ModuleScopeEnumOptions, transformSync) {

    describe("remove prefixes", function () {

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
