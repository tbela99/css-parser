// Run the suites with one build, print the results as json: node run.js <build> <css file> <duration> <suites...>
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { builds } from "./builds.js";

const [build, file, duration, ...names] = process.argv.slice(2);
const api = await import(pathToFileURL(builds[build]).href);
const css = await readFile(file, "utf8");

// the suites release the rust arenas: the memory of the WebAssembly module is full otherwise, and the module aborts
if (build !== "ts" && typeof api.AstArena?.prototype.dispose !== "function") {
    console.error(`${build}: ${builds[build]} is outdated, build rust-css-parser again (npm run build)`);
    process.exit(1);
}

const results = {};

/**
 * run a function repeatedly
 * @param fn returns a number: the builds must return the same number
 * @returns the median time in milliseconds, and the number returned by the function
 */
function measure(fn) {
    const times = [];
    const end = performance.now() + Number(duration);
    let value;

    // warm up
    for (let i = 0; i < 3; i++) {
        value = fn();
    }

    while (times.length < 5 || performance.now() < end) {
        const start = performance.now();

        value = fn();
        times.push(performance.now() - start);
    }

    times.sort((a, b) => a - b);
    return { time: times[times.length >> 1], value };
}

for (const name of names) {
    const { cases } = await import(`./suites/${name}.js`);

    results[name] = {};

    for (const [title, fn] of Object.entries(cases(api, css))) {
        results[name][title] = measure(fn);
    }
}

console.log(JSON.stringify(results));
