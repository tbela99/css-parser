import { test } from "vitest";
import { minifiers } from "../src/minifiers.js";
import { fixtures } from "../src/fixtures.js";

// Time budget per (file x library) benchmark. Keeps the whole suite
// (6 files x 7 libraries = 42 benchmarks) finishing in a reasonable time
// while still giving Vitest/tinybench enough samples for a stable mean.
const BENCH_OPTIONS = { time: 300, iterations: 5 };

for (const [fileIndex, fixture] of fixtures.entries()) {
    test(fixture.name, async ({ bench }) => {
        for (const [index, minifier] of minifiers.entries()) {
            // the progress, drawn by progress-reporter.js between the benchmarks
            console.error(
                `@progress ${JSON.stringify({ file: fixture.name, fileIndex, files: fixtures.length, minifier: minifier.id, index, minifiers: minifiers.length })}`,
            );

            try {
                await bench(minifier.id, async () => {
                    return minifier.minify(fixture.css);
                }).run(BENCH_OPTIONS);
            } catch (err) {}
        }
    });
}
