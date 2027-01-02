// The section of the report that compares the builds (results/api-results.json, npm run api), see src/generate-report.js
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const labels = { ts: "TypeScript", napi: "Rust, N-API", wasm: "Rust, WebAssembly" };
const name = (build) => labels[build] ?? build;
const escape = (text) => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

// the parse modes of the labels: the suffix of a case, the variant of a large file row, the suffix of a minifier
const modeNames = { default: "default", "fast mode": "fast", fast: "fast", "white space mode": "white space", "white space": "white space" };

/**
 * the badge of a parse mode: the mode is shown apart from the label of the test. empty for an unknown mode
 * @param mode the mode: `default`, `fast` or `white space`, or a variant (`fast mode`, `white space mode`)
 */
export function modeBadge(mode) {
    const name = modeNames[mode];

    return name == null ? "" : ` <span class="mode mode-${name.replace(" ", "-")}">${name}</span>`;
}

// the suffixes of the labels of the cases that are not in the default mode, by mode
const modeSuffixes = { fast: ", fast mode", "white space": ", white space mode" };

/**
 * the mode of the label of a case and the label without its mode suffix: `parseSync(), fast mode` is `parseSync()` in
 * fast mode. null when the label has no mode suffix
 * @param label the label of the case
 */
function caseMode(label) {
    for (const [mode, suffix] of Object.entries(modeSuffixes)) {
        if (label.endsWith(suffix)) {
            return { mode, name: label.slice(0, -suffix.length), suffix };
        }
    }

    return null;
}

/**
 * the label of a case of a suite and its mode: `parseSync(), white space mode` is `parseSync()` in white space mode. a
 * case is in the default mode when the suite has the same case in another mode
 * @param label the label of the case
 * @param labels the labels of the cases of the suite
 */
function caseLabel(label, labels) {
    const mode = caseMode(label);

    if (mode != null) {
        return `${escape(mode.name)}${modeBadge(mode.mode)}`;
    }

    return `${escape(label)}${Object.values(modeSuffixes).some((suffix) => labels.includes(label + suffix)) ? modeBadge("default") : ""}`;
}

// the time a visitor or a walk adds to the parse, relative to the parse of the same mode: the case without a visitor of
// the visitors suite, the parse without a walk of the walkers suite (the walks of a parsed arena have no baseline)
const baselines = {
    visitors: (label) => "no visitor" + (caseMode(label)?.suffix ?? ""),
    walkers: (label) => (label.startsWith("parseSync(), ") ? "parseSync()" + (caseMode(label)?.suffix ?? "") : null),
};

/**
 * the times of the baseline of a case (see {@link baselines}), null for the other suites, for the cases without a
 * baseline and for the baseline
 * @param suite the name of the suite
 * @param cases the cases of the suite
 * @param label the label of the case
 */
function baselineTimes(suite, cases, label) {
    const baseline = baselines[suite]?.(label);

    return baseline == null || baseline === label ? null : (cases.find((entry) => entry.label === baseline)?.times ?? null);
}

// the time added to the time of the baseline of a case, see baselines
const added = (time, baseline) => (baseline == null ? "" : ` <span class="added">(${time >= baseline ? "+" : "-"}${Math.abs(time - baseline).toFixed(2)} ms)</span>`);

// the time of a build: the bar is relative to the slowest build of the case. `baseline`: the times of the case without
// a visitor
function cell(times, build, reference, baseline = null) {
    const time = times[build];
    const width = (time / Math.max(...Object.values(times))) * 100;
    const ratio = times[reference] / time;
    const speedup =
        build === reference
            ? ""
            : ` <span class="${ratio >= 1 ? "faster" : "slower"}">${ratio >= 1 ? `${ratio.toFixed(2)}x faster` : `${(1 / ratio).toFixed(2)}x slower`}</span>`;

    return `<td data-time="${time}"><span class="time">${time.toFixed(2)} ms</span>${added(time, baseline?.[build])}${speedup}<div class="bar" style="width:${width.toFixed(1)}%"></div></td>`;
}

// the calls of a case, when the report has them
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
const calls = ({ warmup, runs }) =>
    runs == null ? "" : `, at least ${plural(runs, "measured call")} after ${plural(warmup, "warm up call")}`;

// the button that sorts the rows of a table by its column: the name of the case, or the time of a build. `active`: the
// rows are sorted by this button, the fastest first
function sortButton(column, key, active = false) {
    return `<div class="sort"><button type="button" data-column="${column}" data-key="${key}"${active ? ' class="active asc"' : ""} title="sort by ${key}">${key}</button></div>`;
}

// the time of the reference build first, the fastest first: the rows without a time stay last
const byTime = (x, y) => (x == null || y == null ? (x == null) - (y == null) : x - y);

/**
 * the html of the section, null when the benchmark did not run
 */
export function apiSection(file = "api-results.json") {
  const input = resolve(import.meta.dirname, "../results", file);

    if (!existsSync(input)) {
        return null;
    }

    const report = JSON.parse(readFileSync(input, "utf8"));
    const reports = report.files ?? [report];

    return reports
      .map((fileReport) => {
        const builds = fileReport.builds;
        const reference = builds[0];
        const tables = fileReport.suites
          .map(
            ({ name: suite, title, cases }) => `<h2>${escape(title)}</h2>
<div class="table-wrapper">
<table>
  <thead><tr><th scope="col">Case${sortButton(0, "name")}</th>${builds.map((build, index) => `<th scope="col">${escape(name(build))}${sortButton(index + 1, "time", index === 0)}</th>`).join("")}</tr></thead>
  <tbody>
${cases.toSorted((a, b) => byTime(a.times[reference], b.times[reference])).map(({ label, times }) => `    <tr><th scope="row">${caseLabel(label, cases.map((entry) => entry.label))}</th>${builds.map((build) => cell(times, build, reference, baselineTimes(suite, cases, label))).join("")}</tr>`).join("\n")}
  </tbody>
</table>
</div>`,
        )
        .join("\n");

      return `<div class="subtitle">${builds.map((build) => escape(name(build))).join(" vs ")}: ${escape(fileReport.file)} (${fileReport.size.toLocaleString("en-US")} bytes). Median time, lower is better.${builds.length > 1 ? ` The ratios are relative to ${escape(name(reference))}.` : ""} The bars are relative to the slowest build of each row.</div>
${tables}
<div class="meta">Generated: ${new Date(fileReport.date).toUTCString()}
Node: ${escape(fileReport.node)}
Platform: ${escape(fileReport.platform)}
Bench engine: ${fileReport.duration} ms per case${calls(fileReport)}, one process per build</div>`;
    })
    .join("\n");
}

/**
 * the suites of several files, like the parsers table: one table per suite, a row per case and a group of columns per
 * file, a column per build. null when the benchmark did not run
 */
export function suitesByFile(file) {
    const input = resolve(import.meta.dirname, "../results", file);

    if (!existsSync(input)) {
        return null;
    }

    const report = JSON.parse(readFileSync(input, "utf8"));
    const reports = report.files ?? [report];
    const builds = reports[0].builds;
    const reference = builds[0];
    // the sort buttons of a column: one per build
    const sortButtons = (column) =>
        `<div class="sort">${builds.map((build) => `<button type="button" data-column="${column}" data-key="${build}"${column === 1 && build === reference ? ' class="active asc"' : ""} title="sort by ${escape(name(build))}">${escape(build)}</button>`).join("")}</div>`;
    const header = [
        `<th scope="col">Case${sortButton(0, "name")}</th>`,
        `<th scope="col" class="total-col">Total<br><span class="orig-size">original: ${formatBytes(reports.reduce((sum, { size }) => sum + size, 0))}</span>${sortButtons(1)}</th>`,
        ...reports.map(
            ({ file, size }, index) =>
                `<th scope="col">${escape(file)}<br><span class="orig-size">original: ${formatBytes(size)}</span>${sortButtons(index + 2)}</th>`,
        ),
    ].join("");
    // a cell: a line per build, its time, its speedup and a bar relative to the slowest build of the cell
    const buildsCell = (times, total = false, baseline = null) => {
        const known = builds.filter((build) => times?.[build] != null);
        const slowest = Math.max(...known.map((build) => times[build]));
        const lines = builds.map((build) => {
            if (times?.[build] == null) {
                return `<div class="metric"><span class="metric-label">${escape(name(build))}:</span> n/a</div>`;
            }

            const time = times[build];
            const ratio = times[reference] / time;
            const speedup =
                build === reference || times[reference] == null
                    ? ""
                    : ` <span class="${ratio >= 1 ? "faster" : "slower"}">${ratio >= 1 ? `${ratio.toFixed(2)}x faster` : `${(1 / ratio).toFixed(2)}x slower`}</span>`;

            return `<div class="metric"><span class="metric-label">${escape(name(build))}:</span> <span class="time">${time.toFixed(2)} ms</span>${added(time, baseline?.[build])}${speedup}<div class="bar" style="width:${((time / slowest) * 100).toFixed(1)}%"></div></div>`;
        });

        return `<td${total ? ' class="total-col"' : ""} ${known.map((build) => `data-${build}="${times[build]}"`).join(" ")}>${lines.join("")}</td>`;
    };
    const tables = reports[0].suites
        .map(({ name: suite, title, cases }) => {
            // the times of a case: per file and their total
            const timesOf = (label) => {
                const perFile = reports.map(
                    (fileReport) => fileReport.suites.find((entry) => entry.name === suite)?.cases.find((entry) => entry.label === label)?.times,
                );
                // the total of a build: the sum of its times, n/a when a file has no time
                const total = Object.fromEntries(
                    builds.map((build) => [build, perFile.every((times) => times?.[build] != null) ? perFile.reduce((sum, times) => sum + times[build], 0) : null]),
                );

                return { perFile, total };
            };
            const rows = cases
                .map(({ label }) => {
                    const { perFile, total } = timesOf(label);
                    // the times of the baseline of the case: the parse of the same mode, see baselines
                    const baseline = baselineTimes(suite, cases, label) == null ? null : timesOf(baselines[suite](label));

                    return {
                        time: total[reference],
                        html: `    <tr><th scope="row">${caseLabel(label, cases.map((entry) => entry.label))}</th>${buildsCell(total, true, baseline?.total)}${perFile.map((times, index) => buildsCell(times, false, baseline?.perFile[index])).join("")}</tr>`,
                    };
                })
                // the fastest total of the reference build first
                .sort((a, b) => byTime(a.time, b.time))
                .map(({ html }) => html);

            return `<h2>${escape(title)}</h2>
<div class="table-wrapper">
<table class="by-file">
  <thead><tr>${header}</tr></thead>
  <tbody>
${rows.join("\n")}
  </tbody>
</table>
</div>`;
        })
        .join("\n");

    return `<h2>Walkers and visitors</h2>
<div class="subtitle">${builds.map((build) => escape(name(build))).join(" vs ")}. Median time, lower is better.${builds.length > 1 ? ` The ratios are relative to ${escape(name(reference))}.` : ""} The bars are relative to the slowest build of each cell.</div>
${tables}
<div class="meta">Generated: ${new Date(reports[0].date).toUTCString()}
Node: ${escape(reports[0].node)}
Platform: ${escape(reports[0].platform)}
Bench engine: ${reports[0].duration} ms per case${calls(reports[0])}, one process per build</div>`;
}

  function formatBytes(size) {
    return size == null ? "n/a" : `${size.toLocaleString("en-US")} bytes`;
  }

  function largeCell(original, size, time) {
    const reduction =
      size == null ? "n/a" : `${size <= original ? "-" : "+"}${Math.abs((1 - size / original) * 100).toFixed(1)}%`;

    return `<td data-size="${size ?? ""}" data-time="${time ?? ""}">
        <div class="metric"><span class="metric-label">final:</span> ${formatBytes(size)}</div>
        <div class="metric reduction${size == null ? " missing" : ""}">${reduction}</div>
        <div class="metric time"><span class="metric-label">time:</span> ${time == null ? "n/a" : `${time.toFixed(2)} ms`}</div>
      </td>`;
  }

  // the sort buttons of a column. the rows are sorted by the total time first
  function largeSortButtons(column) {
    return `<div class="sort">${["time", "size"]
      .map((key) => `<button type="button" data-column="${column}" data-key="${key}"${column === 1 && key === "time" ? ' class="active asc"' : ""} title="sort by ${key}">${key}</button>`)
      .join("")}</div>`;
  }

  /**
   * the large-file transform comparison, with the same per-file size and reduction metrics as the parsers table
   */
  export function largeSection(file = "large-results.json") {
    const input = resolve(import.meta.dirname, "../results", file);

    if (!existsSync(input)) {
      return null;
    }

    const report = JSON.parse(readFileSync(input, "utf8"));

    // the format of npm run large before api/larger.js
    if (report.rows == null) {
      return null;
    }

    const files = report.files;
    const originalTotal = files.reduce((total, file) => total + file.size, 0);
    const header = [
      `<th class="minifier-cell" scope="col">Minifier</th>`,
      `<th class="total-col" scope="col">Total<br><span class="orig-size">original: ${formatBytes(originalTotal)}</span>${largeSortButtons(1)}</th>`,
      ...files.map(
        ({ file, size }, index) =>
          `<th scope="col">${escape(file)}<br><span class="orig-size">original: ${formatBytes(size)}</span>${largeSortButtons(index + 2)}</th>`,
      ),
    ].join("\n");
    const rows = report.rows.map(({ label, variant, results }) => {
      const measurements = files.map((_, index) => results[index] ?? { size: null, time: null });
      const totalSize = measurements.every(({ size }) => size != null)
        ? measurements.reduce((total, { size }) => total + size, 0)
        : null;
      const totalTime = measurements.every(({ time }) => time != null)
        ? measurements.reduce((total, { time }) => total + time, 0)
        : null;

      return { totalTime, totalSize, html: `<tr><th class="minifier-cell" scope="row">${escape(label)}${Object.values(labels).includes(label) ? modeBadge(variant) : ""}</th>${largeCell(originalTotal, totalSize, totalTime).replace("<td ", '<td class="total-col" ')}${measurements.map(({ size, time }, index) => largeCell(files[index].size, size, time)).join("")}</tr>` };
    });

    // the total time, then the total size, from the smallest. the rows without a value stay last
    const ascending = (x, y) => (x == null || y == null ? (x == null) - (y == null) : x - y);

    rows.sort((a, b) => ascending(a.totalTime, b.totalTime) || ascending(a.totalSize, b.totalSize));

    return `<h2>Transform output</h2>
  <div class="subtitle">Final CSS size, reduction and median time. The ratios compare final output size with each original file.</div>
  <div class="table-wrapper">
  <table>
    <thead><tr>${header}</tr></thead>
    <tbody>${rows.map(({ html }) => html).join("\n")}</tbody>
  </table>
  </div>
  <div class="meta">Generated: ${new Date(report.date).toUTCString()}
Node: ${escape(report.node)}
Platform: ${escape(report.platform)}
Bench engine: ${report.duration} ms per case${calls(report)}, one process per minifier</div>
${suitesByFile("large-api-results.json") ?? ""}`;
  }

/**
 * the style of the section
 */
export const apiStyle = `  .api-report h2 { font-size: 1.05rem; margin: 2rem 0 0.6rem; }
  .api-report .table-wrapper { max-height: none; }
  /* columns of the same width: the bars of a row are comparable */
  .api-report table { table-layout: fixed; min-width: 60rem; }
  .api-report th:first-child { width: 28%; }
  /* the tables of the files: a line per build in a cell */
  .api-report table.by-file .metric + .metric { margin-top: 0.35rem; }
  .api-report table.by-file .bar { margin-top: 0.15rem; }
  .api-report tbody th { background: #11161c; font-weight: 600; white-space: normal; }
  /* the headers of the rows follow the highlight of their row */
  .api-report tbody tr:hover th { background: #1c2430; }
  .api-report tbody tr:active th { background: #243042; }
  .api-report tbody tr.selected th {
    background: #1f3a5f;
    box-shadow: inset 0 1px 0 #388bfd, inset 0 -1px 0 #388bfd;
  }
  .api-report tbody tr.selected:hover th { background: #24456f; }
  .api-report .time { font-variant-numeric: tabular-nums; }
  .api-report .faster, .api-report .slower { font-size: 0.75rem; margin-left: 0.4rem; }
  .api-report .faster { color: #7ee787; }
  .api-report .slower { color: #f0883e; }
  .api-report .added { color: #8b949e; }
  .mode { border: 1px solid; border-radius: 999px; display: inline-block; font-size: 0.75em; font-weight: 600; margin-left: 0.4rem; padding: 0 0.5rem; white-space: nowrap; }
  .mode-default { color: #8b949e; }
  .mode-fast { color: #d29922; }
  .mode-white-space { color: #3fb950; }
  .api-report .bar { background: #388bfd; border-radius: 2px; height: 4px; margin-top: 0.4rem; min-width: 1px; }
`;

/**
 * the script of the section: a click highlights a row (a second click removes the highlight), a sort button sorts the
 * rows of its table by the name of the case or by the time of a build, the fastest first. a second click reverses the
 * order. the rows without a time stay last
 */
export const apiScript = `  for (const table of document.querySelectorAll(".api-report table")) {
    const tbody = table.tBodies[0];

    tbody.addEventListener("click", (event) => {
      event.target.closest("tr")?.classList.toggle("selected");
    });

    table.tHead.addEventListener("click", (event) => {
      const button = event.target.closest(".sort button");

      if (button == null) {
        return;
      }

      const ascending = !(button.classList.contains("active") && button.classList.contains("asc"));
      const column = Number(button.dataset.column);
      const value = (row) => {
        const number = Number.parseFloat(row.cells[column].dataset[button.dataset.key] ?? "");

        return Number.isNaN(number) ? null : number;
      };
      const compare = (a, b) => {
        if (button.dataset.key === "name") {
          return a.cells[0].textContent.localeCompare(b.cells[0].textContent);
        }

        const x = value(a);
        const y = value(b);

        // the rows without a value stay last in both orders
        if (x === null || y === null) {
          return x === y ? 0 : x === null ? 1 : -1;
        }

        return ascending ? x - y : y - x;
      };
      // equal times are sorted by the size of the column, from the smallest (the tables that have a size)
      const size = (row) => Number.parseFloat(row.cells[column].dataset.size ?? "");
      const tie = (a, b) => (button.dataset.key === "time" && !Number.isNaN(size(a)) && !Number.isNaN(size(b)) ? size(a) - size(b) : 0);
      const rows = [...tbody.rows].sort((a, b) => compare(a, b) || tie(a, b));

      tbody.append(...rows);

      for (const other of table.tHead.querySelectorAll(".sort button")) {
        other.classList.remove("active", "asc", "desc");
      }

      button.classList.add("active", ascending ? "asc" : "desc");
    });
  }
`;
