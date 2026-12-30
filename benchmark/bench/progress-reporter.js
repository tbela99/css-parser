// The progress of npm run bench: on a terminal, a bar of all the benchmarks (files x minifiers) and a bar of the
// minifiers of the current file. a line per benchmark otherwise. The benchmarks report their progress with a
// `@progress {json}` line (see minify.bench.js), the other logs are written as they are.
import { bar, clear, draw, terminal } from "../api/progress.js";
function show({ file, fileIndex, files, minifier, index, minifiers }) {
    const total = files * minifiers;
    const done = fileIndex * minifiers + index;

    if (!terminal) {
        process.stderr.write(`benchmark ${done + 1}/${total}: ${file} with ${minifier}\n`);
        return;
    }

    draw(
        `${bar(done / total)} benchmark ${done + 1}/${total}, file ${fileIndex + 1}/${files}: ${file}`,
        `${bar(index / minifiers)} minifier ${index + 1}/${minifiers}: ${minifier}`,
    );
}

export default class ProgressReporter {
    onUserConsoleLog(log) {
        for (const line of log.content.split("\n")) {
            if (line.startsWith("@progress ")) {
                show(JSON.parse(line.slice(10)));
            } else if (line !== "") {
                clear();
                (log.type === "stderr" ? process.stderr : process.stdout).write(`${line}\n`);
            }
        }
    }

    onTestRunEnd() {
        clear();
        process.stderr.write("the benchmarks are done\n");
    }
}
