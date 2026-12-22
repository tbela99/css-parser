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
export function apiSection() {
    const input = resolve(import.meta.dirname, "../results/api-results.json");

    if (!existsSync(input)) {
        return null;
    }

    const report = JSON.parse(readFileSync(input, "utf8"));
    const builds = report.builds;
    const reference = builds[0];
    const tables = report.suites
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

    return `<div class="subtitle">${builds.map((build) => escape(name(build))).join(" vs ")}: ${escape(report.file)} (${report.size.toLocaleString("en-US")} bytes). Median time, lower is better.${builds.length > 1 ? ` The ratios are relative to ${escape(name(reference))}.` : ""} The bars are relative to the slowest build of each row.</div>
${tables}
<div class="meta">Generated: ${new Date(report.date).toUTCString()}
Node: ${escape(report.node)}
Platform: ${escape(report.platform)}
Bench engine: ${report.duration} ms per case, one process per build</div>`;
}

/**
 * the style of the section
 */
export const apiStyle = `  #visitors h2 { font-size: 1.05rem; margin: 2rem 0 0.6rem; }
  #visitors .table-wrapper { max-height: none; }
  /* columns of the same width: the bars of a row are comparable */
  #visitors table { table-layout: fixed; min-width: 60rem; }
  #visitors th:first-child { width: 28%; }
  #visitors tbody th { background: #11161c; font-weight: 600; white-space: normal; }
  /* the headers of the rows follow the highlight of their row */
  #visitors tbody tr:hover th { background: #1c2430; }
  #visitors tbody tr:active th { background: #243042; }
  #visitors tbody tr.selected th {
    background: #1f3a5f;
    box-shadow: inset 0 1px 0 #388bfd, inset 0 -1px 0 #388bfd;
  }
  #visitors tbody tr.selected:hover th { background: #24456f; }
  #visitors .time { font-variant-numeric: tabular-nums; }
  #visitors .faster, #visitors .slower { font-size: 0.75rem; margin-left: 0.4rem; }
  #visitors .faster { color: #7ee787; }
  #visitors .slower { color: #f0883e; }
  #visitors .bar { background: #388bfd; border-radius: 2px; height: 4px; margin-top: 0.4rem; min-width: 1px; }
`;

/**
 * the script of the section: a click highlights a row (a second click removes the highlight), a sort button sorts the
 * rows of its table by the name of the case or by the time of a build, the fastest first. a second click reverses the
 * order. the rows without a time stay last
 */
export const apiScript = `  for (const table of document.querySelectorAll("#visitors table")) {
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
        const number = Number.parseFloat(row.cells[column].dataset.time ?? "");

        return Number.isNaN(number) ? null : number;
      };
      const compare = (a, b) => {
        if (button.dataset.key === "name") {
          return a.cells[0].textContent.localeCompare(b.cells[0].textContent);
        }

        const x = value(a);
        const y = value(b);

        return x === null || y === null ? (x === y ? 0 : x === null ? 1 : -1) : x - y;
      };
      const rows = [...tbody.rows].sort((a, b) => {
        const order = compare(a, b);

        // the rows without a time stay last in both orders
        return ascending || (button.dataset.key === "time" && (value(a) === null || value(b) === null)) ? order : -order;
      });

      tbody.append(...rows);

      for (const other of table.tHead.querySelectorAll(".sort button")) {
        other.classList.remove("active", "asc", "desc");
      }

      button.classList.add("active", ascending ? "asc" : "desc");
    });
  }
`;
