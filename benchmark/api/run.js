// Run the suites with one build, print the results as json:
// node run.js <build> <css file> <duration> <warm up calls> <runs> <suites...>
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { builds } from "./builds.js";
import { measure } from "./measure.js";
import { report } from "./progress.js";

const [build, file, duration, warmup, runs, ...names] = process.argv.slice(2);
const api = await import(pathToFileURL(builds[build]).href);
const css = await readFile(file, "utf8");

// the suites release the rust arenas: the memory of the WebAssembly module is full otherwise, and the module aborts
if (build !== "ts" && typeof api.AstArena?.prototype.dispose !== "function") {
    console.error(`${build}: ${builds[build]} is outdated, build rust-css-parser again (npm run build)`);
    process.exit(1);
}

const results = {};

// the progress, on stderr (stdout is the result): a json line before a suite is prepared, before each call of a case
// and after a case, written out of the measured time. the cases of a suite are created when the suite starts: they
// parse the css
for (const [suite, name] of names.entries()) {
    report({ suite, name, phase: "prepare" });

    const { cases } = await import(`./suites/${name}.js`);
    const entries = Object.entries(cases(api, css));

    results[name] = {};

    for (const [index, [title, fn]] of entries.entries()) {
        const start = performance.now();
        const event = { suite, name, index, cases: entries.length, title };

        results[name][title] = measure(fn, duration, warmup, runs, (phase, call, calls, elapsed) =>
            report({ ...event, phase, call, calls, elapsed }),
        );
        report({ ...event, phase: "done", time: performance.now() - start });
    }
}

console.log(JSON.stringify(results));
