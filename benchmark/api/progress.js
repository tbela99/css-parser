// The progress bars of the benchmarks (npm run api, npm run large, npm run bench): two lines on stderr, the progress of
// all the work and the progress of the current part. They are drawn only on a terminal, between the measures.
import { createInterface } from "node:readline";

/**
 * true when the bars are drawn: stderr is a terminal
 */
export const terminal = process.stderr.isTTY === true;

let drawn = false;

/**
 * a bar of 30 characters and the percentage
 * @param fraction 0 to 1
 */
export function bar(fraction, width = 30) {
    const filled = Math.round(Math.min(1, Math.max(0, fraction)) * width);

    return `${"█".repeat(filled)}${"░".repeat(width - filled)} ${(fraction * 100).toFixed(0).padStart(3)}%`;
}

/**
 * the fraction of a measure that is done before a call: the warm up calls count for half of it
 * @param phase "warm up" or "run"
 * @param call the call, from 1
 * @param calls the number of calls of the phase
 */
export function callFraction(phase, call, calls) {
    return phase === "warm up" ? ((call - 1) / calls) * 0.5 : 0.5 + Math.min(1, (call - 1) / calls) * 0.5;
}

/**
 * erase the bars: call it before anything else is written
 */
export function clear() {
    if (drawn) {
        process.stderr.write("\r\x1b[2K\n\x1b[2K\x1b[1A\r");
        drawn = false;
    }
}

/**
 * draw the two bars, cut to the width of the terminal: the next draw overwrites them
 * @param all the progress of all the work
 * @param current the progress of the current part
 */
export function draw(all, current) {
    const columns = (process.stderr.columns ?? 120) - 1;

    process.stderr.write(`\r\x1b[2K${all.slice(0, columns)}\n\x1b[2K${current.slice(0, columns)}\x1b[1A\r`);
    drawn = true;
}

/**
 * report a progress event from a child process: a `@progress {json}` line on stderr, written between the measures
 * @param event
 */
export function report(event) {
    console.error(`@progress ${JSON.stringify(event)}`);
}

/**
 * read the stderr of a child process: the progress events go to `onProgress`, the other lines are written after the bars
 * are erased
 * @param stream the stderr of the child process
 * @param onProgress
 */
export function readProgress(stream, onProgress) {
    createInterface({ input: stream }).on("line", (line) => {
        if (line.startsWith("@progress ")) {
            onProgress(JSON.parse(line.slice(10)));
        } else {
            clear();
            console.error(line);
        }
    });
}
