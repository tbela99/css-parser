// Compare the builds of the library (typescript, napi, wasm) with tailwind css, from the benchmark folder:
//
//   npm run api                              every suite
//   npm run api -- walkers visitors          some suites
//   npm run api -- --file=my.css             another css file
//   npm run api -- --duration=2000           milliseconds per case (default 1000)
//   npm run api -- --warmup=1 --runs=3       calls before the measure (default 3), minimum measured calls (default 5)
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
import { bar, callFraction, callText, clear, draw, readProgress, terminal } from "./progress.js";
import { printTable } from "./table.js";

const { values: options, positionals } = parseArgs({
    allowPositionals: true,
    options: {
        file: { type: "string", default: resolve(import.meta.dirname, "../../test/files/css/tailwind-2.0.4.css") },
        files: { type: "string", multiple: true },
        duration: { type: "string", default: "1000" },
        warmup: { type: "string", default: "3" },
        runs: { type: "string", default: "5" },
        builds: { type: "string", default: Object.keys(builds).join() },
        output: { type: "string", default: "api-results.json" },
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

const output = resolve(import.meta.dirname, "../results");
const inputFiles = options.files?.length > 0 ? options.files : [options.file];
const reports = [];
const runs = inputFiles.length * options.builds.split(",").length;

// the progress of the cases: on a terminal, a bar of all the suites (files x builds x suites) and a bar of the cases of
// the current suite. a line per case otherwise
function showProgress(run, file, build, { suite, name, index, cases, title, phase, call, calls, elapsed, time }) {
    if (!terminal) {
        if (phase === "done") {
            process.stderr.write(`  ${file} ${build} ${name}: ${title}, ${(time / 1000).toFixed(1)} s\n`);
        }

        return;
    }

    const suites = runs * names.length;
    const current = run * names.length + suite;
    // the fraction of the suite that is done: the cases done, and the calls of the current case
    const done = phase === "prepare" ? 0 : phase === "done" ? (index + 1) / cases : (index + callFraction(phase, call, calls, elapsed)) / cases;

    draw(
        `${bar((current + done) / suites)} suite ${current + 1}/${suites}: ${file} ${build} ${name}`,
        phase === "prepare"
            ? `${bar(0)} preparing the cases (parse)`
            : `${bar(done)} case ${index + 1}/${cases}: ${title}${phase === "done" ? "" : `, ${callText(phase, call, calls)}`}`,
    );
}

let run = 0;

for (const file of inputFiles) {
    const results = {};

    for (const build of options.builds.split(",")) {
        if (!existsSync(builds[build])) {
            console.error(`${build}: ${builds[build]} not found, the build is skipped`);
            run++;
            continue;
        }

        if (!terminal) {
            console.error(`${basename(file)}: ${build}`);
        }

        // one at a time: the processes do not share the cpu. the progress of run.js is shown as it runs
        const child = promisify(execFile)(
            process.execPath,
            [resolve(import.meta.dirname, "run.js"), build, resolve(file), options.duration, options.warmup, options.runs, ...names],
            { maxBuffer: 1 << 26 },
        );

        readProgress(child.child.stderr, (event) => showProgress(run, basename(file), build, event));

        const { stdout } = await child.finally(() => {
            run++;
            clear();
        });

        results[build] = JSON.parse(stdout.trim().split("\n").at(-1));
    }

    const ran = Object.keys(results);

    if (ran.length === 0) {
        process.exit(1);
    }

    const report = {
        date: new Date().toISOString(),
        file: basename(file),
        size: statSync(file).size,
        node: process.version,
        platform: `${process.platform} ${process.arch}`,
        duration: Number(options.duration),
        warmup: Number(options.warmup),
        runs: Number(options.runs),
        builds: ran,
        suites: [],
    };

    console.log(`${basename(file)}, node ${process.version}, ${process.platform} ${process.arch}. median time, speedup over ${ran[0]}`);

    for (const name of names) {
        const { title } = await import(`./suites/${name}.js`);
        const table = {};
        const cases = [];

        report.suites.push({ name, title, cases });

        for (const label of Object.keys(results[ran[0]]?.[name] ?? {})) {
            const reference = results[ran[0]][name][label];
            const row = (table[label] = {});

            cases.push({
                label,
                times: Object.fromEntries(ran.map((build) => [build, results[build][name][label].time])),
                values: Object.fromEntries(ran.map((build) => [build, results[build][name][label].value])),
            });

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
        printTable(table);
    }

    reports.push(report);
}

mkdirSync(output, { recursive: true });
writeFileSync(resolve(output, options.output), JSON.stringify(reports.length === 1 ? reports[0] : { files: reports }, null, 2) + "\n");
console.log(`\nwrote results/${options.output}`);
