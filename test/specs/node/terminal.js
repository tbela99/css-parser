// node only: the terminal output of the scripts (scripts/terminal.ts). the script is a typescript module: it is imported
// when node strips the types (node 22.18+), the tests are skipped otherwise
import { PassThrough } from "node:stream";
import { stripVTControlCharacters } from "node:util";

export function run(describe, expect, it, dirname) {
    describe("syntax scripts terminal output", function () {
        const root = dirname(new URL(import.meta.url).pathname) + "/../../../";
        let module = null;

        before(async function () {
            try {
                module = await import(root + "scripts/terminal.ts");
            } catch (error) {
                this.skip();
            }
        });

        // the messages written by the level functions: [console method, text without the colors]
        const capture = (callback) => {
            const lines = [];
            const log = console.log;
            const error = console.error;

            console.log = (message) => lines.push(["log", stripVTControlCharacters(message)]);
            console.error = (message) => lines.push(["error", stripVTControlCharacters(message)]);

            try {
                callback();
            } finally {
                console.log = log;
                console.error = error;
            }

            return lines;
        };

        it("a text is colored for a terminal only #1", function () {
            const terminal = Object.assign(new PassThrough(), { isTTY: true, getColorDepth: () => 8, hasColors: () => true });

            expect(module.color("red", "text", terminal)).equals("\u001b[31mtext\u001b[39m");

            // FORCE_COLOR colors the output that is not a terminal
            if (process.env.FORCE_COLOR == null) {
                expect(module.color("red", "text", new PassThrough())).equals("text");
            }
        });

        it("the steps and the problems are written on stderr, the results on stdout #2", function () {
            expect(
                capture(() => {
                    module.info(">> adding type syntax >> name");
                    module.warn(">> skipping >> a >> b");
                    module.error("plain message");
                    module.success(">> 3/3 definitions compiled");
                }),
            ).deep.equals([
                ["error", ">> adding type syntax >> name"],
                ["error", ">> skipping >> a >> b"],
                ["error", "plain message"],
                ["log", ">> 3/3 definitions compiled"],
            ]);
        });

        it("the summary keeps its text #3", function () {
            const text = "# heading\nadded: a\nremoved:\nchanged:\n  - old: x\n  - new: y\nno changes\nno syntax changes\nother";

            expect(capture(() => module.summary(text))).deep.equals([["log", text]]);
        });
    });
}
