// Run the suites with one build, print the results as json: node run.js <build> <css file> <duration> <suites...>
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { builds } from "./builds.js";
import { measure } from "./measure.js";

const [build, file, duration, ...names] = process.argv.slice(2);
const api = await import(pathToFileURL(builds[build]).href);
const css = await readFile(file, "utf8");

// the suites release the rust arenas: the memory of the WebAssembly module is full otherwise, and the module aborts
if (build !== "ts" && typeof api.AstArena?.prototype.dispose !== "function") {
    console.error(`${build}: ${builds[build]} is outdated, build rust-css-parser again (npm run build)`);
    process.exit(1);
}

const results = {};

for (const name of names) {
    const { cases } = await import(`./suites/${name}.js`);

    results[name] = {};

    for (const [title, fn] of Object.entries(cases(api, css))) {
        results[name][title] = measure(fn, duration);
    }
}

console.log(JSON.stringify(results));
