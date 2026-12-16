const css =
    '@import url("a\\"b.css");/* comment */.a{color:red;content:"x\\\ny";background:url( a\\)b.png )}' +
    '@media (min-width:10px) and (max-width:20px){.b::before{width:calc(100% - 10px);margin:-1.5e2px +3px}}' +
    ".\\31 0a{--x:{a:b};color:#fff!important}<!-- --> .é>😀{top:0}";

export function run(describe, expect, it, transform, parse) {
    function stream(bytes, size) {
        let offset = 0;

        return new ReadableStream({
            pull(controller) {
                if (offset >= bytes.length) {
                    controller.close();
                    return;
                }

                controller.enqueue(bytes.slice(offset, offset + size));
                offset += size;
            },
        });
    }

    describe("streams", function () {
        for (const size of [1, 2, 3, 7, 64]) {
            it(`the result does not depend on the size of the chunks: ${size}`, async function () {
                const options = { minify: false, removeComments: false };
                const expected = await transform(css, options);
                const result = await transform(stream(new TextEncoder().encode(css), size), options);

                expect(result.code).equals(expected.code);
                expect(result.errors.map((error) => error.message)).deep.equals(
                    expected.errors.map((error) => error.message),
                );
            });
        }

        it("aborted before parsing", async function () {
            const controller = new AbortController();
            let error = null;

            controller.abort(new Error("stopped"));

            try {
                await parse(css, { signal: controller.signal });
            } catch (e) {
                error = e;
            }

            expect(error?.message).equals("stopped");
        });

        it("aborted while reading the stream", async function () {
            const controller = new AbortController();
            const encoder = new TextEncoder();
            let count = 0;
            let error = null;

            const input = new ReadableStream({
                pull(c) {
                    if (++count === 3) {
                        controller.abort(new Error("stopped"));
                    }

                    if (count > 50) {
                        c.close();
                        return;
                    }

                    c.enqueue(encoder.encode(".a{color:red}"));
                },
            });

            try {
                await parse(input, { signal: controller.signal });
            } catch (e) {
                error = e;
            }

            expect(error?.message).equals("stopped");
        });
    });
}
