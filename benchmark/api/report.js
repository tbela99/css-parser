// The section of the report that compares the builds (results/api-results.json, npm run api), see src/generate-report.js
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const labels = { ts: "TypeScript", napi: "Rust, N-API", wasm: "Rust, WebAssembly" };
const name = (build) => labels[build] ?? build;
const escape = (text) => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

// the time of a build: the bar is relative to the slowest build of the case
function cell(times, build, reference) {
    const time = times[build];
    const width = (time / Math.max(...Object.values(times))) * 100;
    const ratio = times[reference] / time;
    const speedup =
        build === reference
            ? ""
            : ` <span class="${ratio >= 1 ? "faster" : "slower"}">${ratio >= 1 ? `${ratio.toFixed(2)}x faster` : `${(1 / ratio).toFixed(2)}x slower`}</span>`;

    return `<td data-time="${time}"><span class="time">${time.toFixed(2)} ms</span>${speedup}<div class="bar" style="width:${width.toFixed(1)}%"></div></td>`;
}

// the button that sorts the rows of a table by its column: the name of the case, or the time of a build
function sortButton(column, key) {
    return `<div class="sort"><button type="button" data-column="${column}" data-key="${key}" title="sort by ${key}">${key}</button></div>`;
}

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
            ({ title, cases }) => `<h2>${escape(title)}</h2>
<div class="table-wrapper">
<table>
  <thead><tr><th scope="col">Case${sortButton(0, "name")}</th>${builds.map((build, index) => `<th scope="col">${escape(name(build))}${sortButton(index + 1, "time")}</th>`).join("")}</tr></thead>
  <tbody>
${cases.map(({ label, times }) => `    <tr><th scope="row">${escape(label)}</th>${builds.map((build) => cell(times, build, reference)).join("")}</tr>`).join("\n")}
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
Bench engine: ${fileReport.duration} ms per case, one process per build</div>`;
    })
    .join("\n");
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
    const reports = report.files ?? [report];
    const files = reports.map(({ file, size }) => ({ file, size }));
    const originalTotal = files.reduce((total, file) => total + file.size, 0);
    const builds = reports[0].builds;
    const variants = ["transformSync()", "transformSync(), fast mode"];
    const header = [
      `<th class="minifier-cell" scope="col">Parser</th>`,
      `<th class="total-col" scope="col">Total<br><span class="orig-size">original: ${formatBytes(originalTotal)}</span>${largeSortButtons(1)}</th>`,
      ...files.map(
        ({ file, size }, index) =>
          `<th scope="col">${escape(file)}<br><span class="orig-size">original: ${formatBytes(size)}</span>${largeSortButtons(index + 2)}</th>`,
      ),
    ].join("\n");
    const rows = [];

    for (const build of builds) {
      for (const variant of variants) {
        const measurements = reports.map((fileReport) => {
          const benchmark = fileReport.suites
            .find(({ name }) => name === "transform")
            ?.cases.find(({ label }) => label === variant);

          return {
            size: benchmark?.values?.[build] ?? null,
            time: benchmark?.times?.[build] ?? null,
          };
        });
        const totalSize = measurements.every(({ size }) => size != null)
          ? measurements.reduce((total, { size }) => total + size, 0)
          : null;
        const totalTime = measurements.every(({ time }) => time != null)
          ? measurements.reduce((total, { time }) => total + time, 0)
          : null;

        rows.push({ totalTime, totalSize, html: `<tr><th class="minifier-cell" scope="row">${escape(name(build))} (${variant === variants[0] ? "default" : "fast mode"})</th>${largeCell(originalTotal, totalSize, totalTime).replace("<td ", '<td class="total-col" ')}${measurements.map(({ size, time }, index) => largeCell(files[index].size, size, time)).join("")}</tr>` });
      }
    }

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
  </div>`;
  }

/**
 * the style of the section
 */
export const apiStyle = `  .api-report h2 { font-size: 1.05rem; margin: 2rem 0 0.6rem; }
  .api-report .table-wrapper { max-height: none; }
  /* columns of the same width: the bars of a row are comparable */
  .api-report table { table-layout: fixed; min-width: 60rem; }
  .api-report th:first-child { width: 28%; }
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
