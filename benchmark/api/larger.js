// Compare the minifiers on large css files, from the benchmark folder:
//
//   npm run large                                     larger.css.txt and full.css.txt
//   npm run large -- --files=my.css                   other css files
//   npm run large -- --duration=2000                  milliseconds per case (default 1000)
//   npm run large -- --warmup=0 --runs=1              calls before the measure (default 1), minimum measured calls
//                                                     (default 3): a call takes more than a second on larger.css.txt
//   npm run large -- --minifiers=ts,napi,lightningcss some minifiers
//   npm run large -- --suites=walkers                 some suites of npm run api (default walkers,visitors)
//   npm run large -- --suites=                        no suite
//
// The minifiers: the three builds of the library (typescript, napi, wasm), with the default settings, in fast mode and
// in white space mode (skipped and parsed), yuku-css and stacksjs/ts-css. The time is the median time of the minification of the css text, the size is the size of
// the result in bytes. The results are written to results/large-results.json, `npm run report` adds them to the "Large"
// tab of results/benchmark.html.
//
// The suites (api/suites) then compare the builds of the library on the same files, with npm run api. Their results are
// written to results/large-api-results.json, and shown in the "Large" tab after the minifiers.
//
// Each minifier runs in its own process. The builds of the library must return the same size, the exit code is 1
// otherwise.
import { execFile, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs, promisify } from "node:util";
import { ParseMode } from "@tbela99/css-parser";
import { builds } from "./builds.js";
import { measure } from "./measure.js";
import { bar, callFraction, clear, draw, readProgress, report, terminal } from "./progress.js";
import { printTable } from "./table.js";

const fixtures = resolve(import.meta.dirname, "../fixtures");

// the version of an installed package
const version = (name) =>
    JSON.parse(readFileSync(resolve(import.meta.dirname, "../node_modules", name, "package.json"), "utf8")).version;

/**
 * the minifiers. `load()` returns the cases of the minifier: a function that minifies the css text and returns the size
 * of the result in bytes, per variant
 */
const minifiers = {
    ts: { label: "TypeScript", build: true },
    napi: { label: "Rust, N-API", build: true },
    wasm: { label: "Rust, WebAssembly", build: true },
    // "css-tree": {
    //     label: () => `css-tree ${version("css-tree")}`,
    //     async load() {
    //         const { parse, generate } = await import("css-tree");

    //         return { default: (css) => generate(parse(css)) };
    //     },
    // },
    "yuku-css": {
        label: () => `yuku-css ${version("yuku-css")}`,
        async load() {
            const { transform } = await import("yuku-css");

            return {
                default(css) {
                    // the tokens pack their end offset in 24 bits: past 16 MiB the offsets wrap, the result is not valid
                    if (Buffer.byteLength(css) > 0xffffff) {
                        throw new Error("the source is larger than 16 MiB, the offsets of yuku-css wrap");
                    }

                    return Buffer.byteLength(transform(css).code);
                },
            };
        },
    },
    // lightningcss: {
    //     label: () => `lightningcss ${version("lightningcss")}`,
    //     async load() {
    //         const { transform } = await import("lightningcss");

    //         return {
    //             default: (css) =>
    //                 transform({ filename: "style.css", code: Buffer.from(css), minify: true }).code.length,
    //         };
    //     },
    // },
    // esbuild: {
    //     label: () => `esbuild ${version("esbuild")}`,
    //     async load() {
    //         const { transform } = await import("esbuild");

    //         return {
    //             default: (css) => transform({ filename: "style.css", loader: "css", minify: true }).code.length,
    //         };
    //     },
    // },
    'stacksjs/ts-css': {
        label: () => `stacksjs/ts-css ${version("@stacksjs/ts-css")}`,
        async load() {
            const { minify } = await import("@stacksjs/ts-css");

            return {
                default: (css) => minify(css).css.length,
            };
        },
    },
};

// the cases of a build of the library: the arena is released after each call, the memory of the WebAssembly module is
// full otherwise
async function loadBuild(name) {
    const { transformSync } = await import(pathToFileURL(builds[name]).href);
    const run = (options) => (css) => {
        const result = transformSync(css, options);

        result.arena?.dispose?.();
        return result.write.length;
    };

    return {
        default: run(),
        "fast mode": run({ mode: ParseMode.FAST }),
        "white space mode": run({ mode: ParseMode.WHITE_SPACE }),
        "white space mode, parsed": run({
            mode: ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS,
        }),
    };
}

const { values: options } = parseArgs({
    options: {
        files: {
            type: "string",
            multiple: true,
            default: [resolve(fixtures, "larger.css.txt"), resolve(fixtures, "full.css.txt")],
        },
        duration: { type: "string", default: "1000" },
        warmup: { type: "string", default: "1" },
        runs: { type: "string", default: "3" },
        minifiers: { type: "string", default: Object.keys(minifiers).join() },
        output: { type: "string", default: "large-results.json" },
        suites: { type: "string", default: "walkers,visitors" },
        "suites-output": { type: "string", default: "large-api-results.json" },
        // internal: run one minifier on one file, print the results as json
        child: { type: "string" },
    },
});

if (options.child != null) {
    const css = readFileSync(options.files[0], "utf8");
    const cases = minifiers[options.child].build
        ? await loadBuild(options.child)
        : await minifiers[options.child].load();
    const results = {};

    for (const [index, [variant, fn]] of Object.entries(cases).entries()) {
        const event = { variant, index, variants: Object.keys(cases).length };

        try {
            // the progress, on stderr (stdout is the result): before each call, out of the measured time
            results[variant] = measure(() => fn(css), options.duration, options.warmup, options.runs, (phase, call, calls) =>
                report({ ...event, phase, call, calls }),
            );
        } catch (error) {
            // the minifier fails on this file: n/a in the report
            console.error(`${options.child} ${variant}: ${error.message}`);
            results[variant] = null;
        }
    }

    console.log(JSON.stringify(results));
    process.exit(0);
}

const names = options.minifiers.split(",");
const unknown = names.filter((name) => !(name in minifiers));

if (unknown.length > 0) {
    console.error(`unknown minifier: ${unknown.join(", ")}\nminifiers: ${Object.keys(minifiers).join(", ")}`);
    process.exit(2);
}

const ran = names.filter((name) => {
    if (minifiers[name].build && !existsSync(builds[name])) {
        console.error(`${name}: ${builds[name]} not found, the build is skipped`);
        return false;
    }

    return true;
});

if (ran.length === 0) {
    process.exit(1);
}

const files = options.files.map((file) => ({ file: basename(file), size: statSync(file).size }));
// one row per minifier and variant, one result per file
const rows = new Map();

for (const [index, file] of options.files.entries()) {
    const table = {};

    for (const [position, name] of ran.entries()) {
        // one at a time: the processes do not share the cpu
        const child = promisify(execFile)(
            process.execPath,
            [import.meta.filename, `--child=${name}`, `--files=${resolve(file)}`, `--duration=${options.duration}`, `--warmup=${options.warmup}`, `--runs=${options.runs}`],
            { maxBuffer: 1 << 26 },
        );

        // the progress: a bar of all the minifiers (files x minifiers) and a bar of the variants of the minifier
        readProgress(child.child.stderr, ({ variant, index: variantIndex, variants, phase, call, calls }) => {
            const total = options.files.length * ran.length;
            const current = index * ran.length + position;
            const done = (variantIndex + callFraction(phase, call, calls)) / variants;

            if (terminal) {
                draw(
                    `${bar((current + done) / total)} minifier ${current + 1}/${total}: ${files[index].file} ${name}`,
                    `${bar(done)} variant ${variantIndex + 1}/${variants}: ${variant}, ${phase} ${call}/${calls}`,
                );
            } else if (call === 1 && phase === (Number(options.warmup) > 0 ? "warm up" : "run")) {
                console.error(`  ${files[index].file} ${name} ${variant}`);
            }
        });

        const { stdout } = await child.finally(clear);

        for (const [variant, result] of Object.entries(JSON.parse(stdout.trim().split("\n").at(-1)))) {
            const label = typeof minifiers[name].label === "function" ? minifiers[name].label() : minifiers[name].label;
            const id = `${name} ${variant}`;

            if (!rows.has(id)) {
                rows.set(id, { minifier: name, variant, label, build: minifiers[name].build === true, results: [] });
            }

            rows.get(id).results[index] = result == null ? null : { time: result.time, size: result.value };
            table[`${label} (${variant})`] =
                result == null
                    ? { time: "n/a", size: "n/a" }
                    : { time: `${result.time.toFixed(2)} ms`, size: result.value };
        }
    }

    // the builds of the library return the same size
    for (const variant of ["default", "fast mode", "white space mode"]) {
        const sizes = [...rows.values()]
            .filter((row) => row.build && row.variant === variant && row.results[index] != null)
            .map((row) => [row.minifier, row.results[index].size]);

        for (const [name, size] of sizes.slice(1)) {
            if (size !== sizes[0][1]) {
                console.error(
                    `${files[index].file} ${variant}: ${name} returned ${size} bytes, ${sizes[0][0]} returned ${sizes[0][1]}`,
                );
                process.exitCode = 1;
            }
        }
    }

    console.log(
        `\n${files[index].file} (${files[index].size.toLocaleString("en-US")} bytes), node ${process.version}, ${process.platform} ${process.arch}. median time`,
    );
    printTable(table);
}

const output = resolve(import.meta.dirname, "../results");

mkdirSync(output, { recursive: true });
writeFileSync(
    resolve(output, options.output),
    JSON.stringify(
        {
            date: new Date().toISOString(),
            node: process.version,
            platform: `${process.platform} ${process.arch}`,
            duration: Number(options.duration),
            warmup: Number(options.warmup),
            runs: Number(options.runs),
            files,
            rows: [...rows.values()].map(({ label, variant, results }) => ({ label, variant, results })),
        },
        null,
        2,
    ) + "\n",
);
console.log(`\nwrote results/${options.output}`);

// the suites of npm run api, on the same files
const suites = options.suites.split(",").filter((name) => name !== "");

if (suites.length > 0) {
    const builds = ran.filter((name) => minifiers[name].build);

    if (builds.length > 0) {
        console.log(`\nthe suites: ${suites.join(", ")}`);

        // the output of npm run api is shown as it runs
        const child = spawn(
            process.execPath,
            [
                resolve(import.meta.dirname, "index.js"),
                ...suites,
                ...options.files.map((file) => `--files=${resolve(file)}`),
                `--duration=${options.duration}`,
                `--warmup=${options.warmup}`,
                `--runs=${options.runs}`,
                `--builds=${builds.join()}`,
                `--output=${options["suites-output"]}`,
            ],
            { stdio: "inherit" },
        );
        const code = await new Promise((resolve) => child.on("close", resolve));

        // the builds returned different results: index.js exits with 1 after it wrote the results
        if (code !== 0) {
            process.exitCode = 1;
        }
    }
}
