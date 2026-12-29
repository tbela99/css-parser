// node only: the urls of the default loader (load()): the content type of the responses and the user agent of the
// requests, with a local http server
import { createServer } from "node:http";
import { DEFAULT_USER_AGENT, load, ResponseType, transform } from "../../../dist/node.js";

export function run(describe, expect, it) {
    describe("loader: content type and user agent", function () {
        let server;
        let base;
        // the user agent of the last request
        let userAgent;

        before(async function () {
            server = createServer((request, response) => {
                userAgent = request.headers["user-agent"];

                const routes = {
                    "/a.css": ["text/css; charset=utf-8", ".a { color: #ff0000 }"],
                    "/b.txt": ["text/plain", ".b { color: #ff0000 }"],
                    "/page.css": ["text/html; charset=utf-8", "<!DOCTYPE html><html></html>"],
                    "/image.css": ["image/png", "png"],
                    "/none.css": [null, ".c { color: red }"],
                    "/map.json": ["application/json", '{"version":3}'],
                    "/import.css": ["text/css", '@import "a.css"; .d { color: blue }'],
                };
                const [type, body] = routes[request.url] ?? [];

                if (body == null) {
                    response.statusCode = 404;
                    response.end();
                    return;
                }

                if (type != null) {
                    response.setHeader("content-type", type);
                }

                response.end(body);
            });

            await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
            base = `http://127.0.0.1:${server.address().port}`;
        });

        after(() => server.close());

        it("text/css and text/plain are loaded #1", async function () {
            expect(await load(`${base}/a.css`, ".", ResponseType.Text)).equals(".a { color: #ff0000 }");
            expect(await load(`${base}/b.txt`, ".", ResponseType.Text)).equals(".b { color: #ff0000 }");
            expect((await transform({ file: `${base}/a.css` })).code).equals(".a{color:red}");
        });

        it("the other content types are rejected #2", async function () {
            await expect(load(`${base}/page.css`, ".", ResponseType.Text)).to.be.rejectedWith(/unsupported content type 'text\/html; charset=utf-8': expected text\/css or text\/plain/);
            await expect(load(`${base}/image.css`, ".", ResponseType.ArrayBuffer)).to.be.rejectedWith(/unsupported content type 'image\/png'/);
            await expect(load(`${base}/none.css`, ".", ResponseType.Text)).to.be.rejectedWith(/unsupported content type \(none\)/);
            await expect(load(`${base}/map.json`, ".", ResponseType.Text)).to.be.rejectedWith(/unsupported content type 'application\/json'/);
            await expect(transform({ file: `${base}/page.css` })).to.be.rejectedWith(/unsupported content type/);
        });

        it("json is application/json or text/plain #3", async function () {
            expect(await load(`${base}/map.json`, ".", ResponseType.JSON)).deep.equals({ version: 3 });
            await expect(load(`${base}/a.css`, ".", ResponseType.JSON)).to.be.rejectedWith(/expected application\/json or text\/plain/);
        });

        it("the user agent is the user agent of firefox by default #4", async function () {
            await load(`${base}/a.css`, ".", ResponseType.Text);
            expect(userAgent).equals(DEFAULT_USER_AGENT);
            expect(DEFAULT_USER_AGENT).to.match(/^Mozilla\/5\.0 \(.+; rv:\d+\.0\) Gecko\/20100101 Firefox\/\d+\.0$/);

            await load(`${base}/a.css`, ".", ResponseType.Text, "my-agent/1.0");
            expect(userAgent).equals("my-agent/1.0");
        });

        it("the userAgent option is the user agent of the files and of the imports #5", async function () {
            const agents = [];
            const listener = (request) => agents.push(request.headers["user-agent"]);

            server.on("request", listener);

            try {
                const result = await transform({ file: `${base}/import.css`, resolveImport: true, userAgent: "my-agent/2.0" });

                expect(result.code).equals(".a{color:red}.d{color:blue}");
                expect(agents).deep.equals(["my-agent/2.0", "my-agent/2.0"]);
            } finally {
                server.off("request", listener);
            }
        });
    });
}
