
// [css, expected output, { options, errors, throws }]: the errors are empty unless they are specified
const tests = [
    [".a{width:}", "", { errors: ["declaration value missing"] }],
    [".a{width}", "", { errors: ["invalid statement"] }],
    [".a{width:1px 2px}", ".a{width:1px 2px}"],
    [".a{width:foo}", ".a{width:foo}"],
    [".a{width:1px!important}", ".a{width:1px!important}"],
    [".a{width:1px ! important}", ".a{width:1px!important}"],
    [".a{width:1px!imp}", ".a{width:1px!imp}"],
    [".a{color:red;color:foo}", ".a{color:red;color:foo}"],
    [".a{color:currentcolor}", ".a{color:currentcolor}"],
    [".a{color:RED}", ".a{color:red}"],
    ['.a{content:"abc}', '.a{content:"abc}}'],
    [".a{content:'a\"b'}", ".a{content:'a\"b'}"],
    [".a{content:\"\\66 oo\"}", '.a{content:"foo"}'],
    [".a{content:\"\\\\66\"}", ".a{content:\"\\\\66\"}"],
    [".a{content:\"\\\\\"}", ".a{content:\"\\\\\"}"],
    [".a{content:\"a\\\nb\"}", '.a{content:"ab"}'],
    ['.a{content:""}', '.a{content:""}'],
    [".a{background:url(a.png)}", ".a{background:url(a.png)}"],
    ['.a{background:url("a b.png")}', '.a{background:url("a b.png")}'],
    [".a{background:url( a.png )}", ".a{background:url( a.png)}"],
    [".a{background:url(a\\)b.png)}", ".a{background:url(a\\)b.png)}"],
    [".a{background:url('a.png')}", ".a{background:url(a.png)}"],
    ['.a{background:url(a"b)}', ".a{background:url()}", { errors: ["Bad token"] }],
    ['.a{background:url("a.png")}', ".a{background:url(a.png)}"],
    [".a{background:url(\"a\\20 b.png\")}", '.a{background:url("a b.png")}'],
    [".a{background:url(a(b)}", ".a{background:url()}", { errors: ["Bad token"] }],
    [".a{background:url()}", ".a{background:url()}"],
    [".a{width:1e3px}", ".a{width:1000px}"],
    [".a{width:1e-400px}", ".a{width:0}"],
    [".a{width:1e400px}", ".a{width:calc(1/0*1px)}"],
    [".a{width:0.0000001px}", ".a{width:0}"],
    [".a{width:.5px}", ".a{width:.5px}"],
    [".a{width:+.5px}", ".a{width:.5px}"],
    [".a{width:-0px}", ".a{width:0}"],
    [".a{width:123456789012345678901234567890px}", ".a{width:1.2345678901234568e+29px}"],
    [".a{width:5e-324px}", ".a{width:0}"],
    [".a{width:1e+3px}", ".a{width:1000px}"],
    [".a{width:2.2250738585072014e-308px}", ".a{width:0}"],
    [".a{line-height:0.10}", ".a{line-height:.1}"],
    [".a{opacity:50%}", ".a{opacity:.5}"],
    [".a{width:0Q}", ".a{width:0}"],
    [".a{width:10Q}", ".a{width:10Q}"],
    [".a{width:1in}", ".a{width:1in}"],
    [".a{width:2.54cm}", ".a{width:2.54cm}"],
    [".a{width:calc(1in + 1cm)}", ".a{width:3.54cm}"],
    [".a{width:calc(1in + 1pc + 1pt + 1px + 1mm + 1cm + 1Q)}", ".a{width:1.633886in}"],
    [".a{width:\\31 px}", ".a{width:\\31px}"],
    [".a{width:1\\70 x}", ".a{width:1px}"],
    [".a{--a:{b:c}}", ".a{--a:{b:c}}"],
    [".a{--a:}", ".a{--a:}"],
    [".a{--a: }", ".a{--a:}"],
    [".a{--a:foo(bar)}", ".a{--a:foo(bar)}"],
    [".a{--a:[b]}", ".a{--a:[b]}"],
    ['.a{--a:"x}', '.a{--a:"x}}'],
    [".a{--a:(1}", "", { errors: ["unbalanced token"] }],
    [".a{color:#fff}", ".a{color:#fff}"],
    [".a{color:#ffff}", ".a{color:#ffff}"],
    [".a{color:#fffffff}", ".a{color:#fffffff}"],
    [".a{color:#ggg}", ".a{color:#ggg}"],
    [".a{color:#f}", ".a{color:#f}"],
    [".a{unicode-range:U+26}", ".a{unicode-range:U+26}"],
    [".a{unicode-range:U+0-7F,U+4??}", ".a{unicode-range:U+0-7F,U+4??}"],
    [".a{font:12px/1.5 a}", ".a{font:12px/1.5 a}"],
    ['.a{font:bold 12px "A B",serif}', '.a{font:700 12px "A B",serif}'],
    [".a{grid-area:a}", ".a{grid-area:a}"],
    [".a{top:calc(1px}", "", { errors: ["unbalanced token"] }],
    [".a{transform:rotate(90deg) rotate(1turn)}", ".a{transform:rotate(90deg)rotate(1turn)}"],
    [".a{transform:rotate(400grad)}", ".a{transform:rotate(1turn)}"],
    [".a{transform:translate(0,0)}", ".a{transform:none}"],
    [".a{transform:scale(1,1)}", ".a{transform:none}"],
    [".a{transform:translate3d(0,0,0)}", ".a{transform:none}"],
    [".a{transform:matrix(1,0,0,1,0,0)}", ".a{transform:none}"],
    [".a{transform:matrix(1,0,0,1,0)}", ".a{transform:matrix(1,0,0,1,0)}"],
    [".a{transform:skew(1deg,2deg,3deg)}", ".a{transform:skew(1deg,2deg,3deg)}"],
    [".a{transform:translate(1px,2px,3px)}", ".a{transform:translate(1px,2px,3px)}"],
    [".a{transform:scale(1,2,3)}", ".a{transform:scale(1,2,3)}"],
    [".a{transform:rotate3d(1,0,0)}", ".a{transform:rotate3d(1,0,0)}"],
    [".a{transform:rotate3d(1,0,0,0deg)}", ".a{transform:none}"],
    [".a{transform:perspective(none)}", ".a{transform:none}"],
    [".a{transform:perspective(1px)}", ".a{transform:perspective(1px)}"],
    [".a{transform:perspective(1px,2px)}", ".a{transform:perspective(1px,2px)}"],
    [".a{transform:perspective(foo)}", ".a{transform:perspective(foo)}"],
    [".a{transform:rotate(1deg,2deg)}", ".a{transform:rotate(1deg,2deg)}"],
    [".a{transform:skewX(10deg) skewX(-10deg)}", ".a{transform:none}"],
    [".a{transform:translateX(1px) translateX(2px)}", ".a{transform:translate(3px)}"],
    [".a{transform:translateX(1px/**/)}", ".a{transform:translate(1px)}"],
    [".a{transform:foo(1px)}", ".a{transform:foo(1px)}"],
    [".a{transform:matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)}", ".a{transform:none}"],
    [".a{transform:scale(2) translate(1px,2px)}", ".a{transform:matrix(2,0,0,1,2,2)}"],
    [".a{transform:translate(10px,20px) rotate(45deg)}", ".a{transform:translate(10px,20px)rotate(45deg)}"],
    [".a{transform:translateX(var(--a))}", ".a{transform:translateX(var(--a))}"],
    [".a{transform:rotate(calc(1deg + 2deg))}", ".a{transform:rotate(3deg)}"],
    [".a{transform:scaleZ(2) rotateX(0)}", ".a{transform:scaleZ(2)}"],
    [".a{transform:perspective(100px) translateZ(0)}", ".a{transform:perspective(100px)translateZ(0)}"],
    [".a{transform:none}", ".a{transform:none}"],
    [".a{background:url( )}", ".a{background:url( )}"],
    [".a{background:url(  a.png  )}", ".a{background:url(  a.png)}"],
    [".a{background:url(\\)a)}", ".a{background:url(\\)a)}"],
    [".a{background:url(a\\nb.png)}", ".a{background:url(anb.png)}"],
    [".a{background:url((a)}", ".a{background:url()}", { errors: ["Bad token"] }],
    ['.a{background:url("a)b")}', '.a{background:url("a)b")}'],
    ["@import url();", '@import "";'],
    ["a{,b{color:red}}", "", { errors: ["Unexpected token Comma"] }],
    // light-dark() of images is an image of the shorthand
    [".a{background-repeat:no-repeat;background-position:0 0;background-size:auto;background-origin:padding-box;background-clip:border-box;background-attachment:scroll;background-color:red;background-image:light-dark(url(a.png),url(b.png))}", ".a{background:light-dark(url(a.png),url(b.png))red no-repeat}"],
    [".a{background-repeat:no-repeat;background-position:0 0;background-size:auto;background-origin:padding-box;background-clip:border-box;background-attachment:scroll;background-color:red;background-image:light-dark(none,url(b.png))}", ".a{background:light-dark(none,url(b.png))red no-repeat}"],
    [".a{background-repeat:no-repeat;background-position:0 0;background-size:auto;background-origin:padding-box;background-clip:border-box;background-attachment:scroll;background-color:red;background-image:light-dark(var(--a),url(b.png))}", ".a{background:light-dark(var(--a),url(b.png))red no-repeat}"],
    [".a{background-repeat:no-repeat;background-position:0 0;background-size:auto;background-origin:padding-box;background-clip:border-box;background-attachment:scroll;background-color:red;background-image:light-dark(linear-gradient(red,blue),none)}", ".a{background:light-dark(linear-gradient(red,blue),none)red no-repeat}"],
    [".a{background:light-dark(url(a.png),url(b.png)) no-repeat red;background-repeat:repeat}", ".a{background:light-dark(url(a.png),url(b.png))red}"],
    [".a{list-style-type:disc;list-style-position:inside;list-style-image:light-dark(url(a.png),url(b.png))}", ".a{list-style:inside light-dark(url(a.png),url(b.png))}"],
    [".a{border-image:light-dark(url(a.png),url(b.png)) 30;border-image-width:2}", ".a{border-image:light-dark(url(a.png),url(b.png))30/2}"],
    // light-dark() of colors is not
    [".a{background-repeat:no-repeat;background-position:0 0;background-size:auto;background-origin:padding-box;background-clip:border-box;background-attachment:scroll;background-color:red;background-image:light-dark(red,blue)}", ".a{background-repeat:no-repeat;background-position:0 0;background-size:auto;background-origin:padding-box;background-clip:border-box;background-attachment:scroll;background-color:red;background-image:light-dark(red,blue)}"],
    // a math function has the type of its result
    [".a{background-repeat:no-repeat;background-position:calc(1px + 2%) 0;background-size:auto;background-origin:padding-box;background-clip:border-box;background-attachment:scroll;background-color:red;background-image:url(a.png)}", ".a{background:url(a.png)red no-repeat calc(1px + 2%)0}"],
];

export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ColorType, EnumToken, ModuleCaseTransformEnum, ModuleScopeEnumOptions, transformSync) {

    describe("declaration values", function () {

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
