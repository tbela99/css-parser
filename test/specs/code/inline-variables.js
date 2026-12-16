import { Features } from '../../../dist/ast/types.js';

// [css, expected output, { options, errors, throws }]: the errors are empty unless they are specified
const tests = [
    [":root{--a:red}.a{color:var(--a)}", ".a{color:red}", { options: { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES } }],
    [":root{--a:var(--b);--b:red}.a{color:var(--a)}", ".a{color:red}", { options: { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES } }],
    [".a{color:var(--x,red)}", ".a{color:var(--x,red)}", { options: { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES } }],
    [".a{color:var(--x)}", ".a{color:var(--x)}", { options: { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES } }],
    [":root{--a:1px}.a{width:calc(var(--a) + 1px)}", ".a{width:2px}", { options: { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES } }],
    [":root{--a:red}:root{--a:blue}.a{color:var(--a)}", ":root{--a:red}.a{color:blue}", { options: { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES } }],
    [":root{--a:red!important}.a{color:var(--a)}", ".a{color:red}", { options: { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES } }],
    ["html{--a:red}.a{--a:blue;color:var(--a)}", "html{--a:red}.a{--a:blue;color:var(--a)}", { options: { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES } }],
    [":root{--a:var(--b);--b:var(--c);--c:1px}.a{width:calc(var(--a) + var(--c))}", ".a{width:2px}", { options: { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES } }],
    [":root{--a:red!important}.a{color:var(--a)!important}", ".a{color:red!important}", { options: { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES } }],
    [":root{--a:1px!important}.a{margin:var(--a) 2px}", ".a{margin:1px 2px}", { options: { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES } }],
    [":root{--a:red!important}:root{--a:blue}.a{color:var(--a)}", ":root{--a:blue}.a{color:red}", { options: { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES } }],
];

export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ColorType, EnumToken, ModuleCaseTransformEnum, ModuleScopeEnumOptions, transformSync) {

    describe("inline css variables", function () {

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
