// Compare the builds of the library (typescript, napi, wasm) with tailwind css, from the benchmark folder:
//
//   npm run api                              every suite
//   npm run api -- walkers visitors          some suites
//   npm run api -- --file=my.css             another css file
//   npm run api -- --duration=2000           milliseconds per case (default 1000)
//   npm run api -- --builds=ts,napi          some builds
//
// The results are written to results/api-results.json, `npm run report` adds them to results/benchmark.html.
//
// Each build runs in its own process: the builds that run in the same process slow each other down. The builds must
// return the same results, the exit code is 1 otherwise.
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { parseArgs, promisify } from "node:util";
import { builds, suites } from "./builds.js";

const { values: options, positionals } = parseArgs({
    allowPositionals: true,
    options: {
        file: { type: "string", default: resolve(import.meta.dirname, "../../test/files/css/tailwind-2.0.4.css") },
        duration: { type: "string", default: "1000" },
        builds: { type: "string", default: Object.keys(builds).join() },
    },
});
const names = positionals.length > 0 ? positionals : suites;
const unknown = [
    ...names.filter((name) => !suites.includes(name)),
    ...options.builds.split(",").filter((name) => !(name in builds)),
];

if (unknown.length > 0) {
    console.error(`unknown suite or build: ${unknown.join(", ")}\nsuites: ${suites.join(", ")}\nbuilds: ${Object.keys(builds).join(", ")}`);
    process.exit(2);
}

const results = {};

for (const build of options.builds.split(",")) {
    if (!existsSync(builds[build])) {
        console.error(`${build}: ${builds[build]} not found, the build is skipped`);
        continue;
    }

    // one at a time: the processes do not share the cpu
    const { stdout } = await promisify(execFile)(
        process.execPath,
        [resolve(import.meta.dirname, "run.js"), build, resolve(options.file), options.duration, ...names],
        { maxBuffer: 1 << 26 },
    );

    results[build] = JSON.parse(stdout.trim().split("\n").at(-1));
}

const ran = Object.keys(results);

if (ran.length === 0) {
    process.exit(1);
}

const report = {
    date: new Date().toISOString(),
    file: basename(options.file),
    size: statSync(options.file).size,
    node: process.version,
    platform: `${process.platform} ${process.arch}`,
    duration: Number(options.duration),
    builds: ran,
    suites: [],
};

console.log(`${basename(options.file)}, node ${process.version}, ${process.platform} ${process.arch}. median time, speedup over ${ran[0]}`);

for (const name of names) {
    const { title } = await import(`./suites/${name}.js`);
    const table = {};
    const cases = [];

    report.suites.push({ name, title, cases });

    for (const label of Object.keys(results[ran[0]]?.[name] ?? {})) {
        const reference = results[ran[0]][name][label];
        const row = (table[label] = {});

        cases.push({ label, times: Object.fromEntries(ran.map((build) => [build, results[build][name][label].time])) });

        for (const build of ran) {
            const { time, value } = results[build][name][label];

            row[build] = `${time.toFixed(2)} ms`;

            if (build !== ran[0]) {
                row[`${build} speedup`] = `${(reference.time / time).toFixed(2)}x`;
            }

            if (value !== reference.value) {
                console.error(`${label}: ${build} returned ${value}, ${ran[0]} returned ${reference.value}`);
                process.exitCode = 1;
            }
        }
    }

    console.log(`\n${title}`);
    console.table(table);
}

const output = resolve(import.meta.dirname, "../results");

mkdirSync(output, { recursive: true });
writeFileSync(resolve(output, "api-results.json"), JSON.stringify(report, null, 2) + "\n");
console.log("\nwrote results/api-results.json");
