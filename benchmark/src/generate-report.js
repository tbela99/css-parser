import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { minifiers } from "./minifiers.js";
import { fixtures } from "./fixtures.js";
import { apiScript, apiSection, apiStyle, largeSection, modeBadge } from "../api/report.js";

const resultsDir = fileURLToPath(new URL("../results/", import.meta.url));

const benchRaw = JSON.parse(readFileSync(resultsDir + "bench-results.json", "utf8"));
const sizes = JSON.parse(readFileSync(resultsDir + "sizes.json", "utf8"));

// benchRaw.files[].groups[].benchmarks[] -> { [fixtureName]: { [minifierId]: meanMs } }
const timings = {};
for (const assertionResult of benchRaw.testResults[0]?.assertionResults ?? []) {
    // for (const group of file.groups) {
    // group.fullName looks like "bench/minify.bench.js > <fixtureName>"
    // const fixtureName = assertionResult.title;
    // timings[fixtureName] ??= {};
    for (const b of assertionResult.benchmarks) {
        timings[b.name] ??= {};

        for (const task of b.tasks) {

            const fixtureName = task.name;
            timings[b.name][fixtureName] ??= {};
            timings[b.name][fixtureName] = task.period; // milliseconds
        }
    }
    // }
}

function fmtBytes(n) {
    return n == null ? "n/a" : n.toLocaleString("en-US") + " bytes";
}
function fmtMs(n) {
    return n == null ? "n/a" : n.toFixed(2) + " ms";
}
function fmtReduction(original, minified) {
    if (minified == null) return "n/a";
    const pct = (1 - minified / original) * 100;
    return (pct >= 0 ? "-" : "+") + Math.abs(pct).toFixed(1) + "%";
}

const totalOriginal = fixtures.reduce((sum, f) => sum + f.size, 0);

// the files, from the largest to the smallest
const files = [...fixtures].sort((a, b) => b.size - a.size);

// one cell of the table: the final size, the reduction and the time
function cell(original, size, ms, partial = false) {
    // the values the rows are sorted by: empty when missing, a partial size is missing
    return `<td data-size="${size == null || partial ? "" : size}" data-time="${ms == null ? "" : ms}">
            <div class="metric"><span class="metric-label">final:</span> ${partial ? fmtBytes(size) + " (partial)" : fmtBytes(size)}</div>
            <div class="metric reduction${size == null || partial ? " missing" : ""}">${partial ? "n/a" : fmtReduction(original, size)}</div>
            <div class="metric time"><span class="metric-label">time:</span> ${fmtMs(ms)}</div>
        </td>`;
}

// the buttons that sort the rows by the time or the size of a column. the rows are sorted by the total time first
function sortButtons(column) {
    return `<div class="sort">${["time", "size"]
        .map(
            (key) =>
                `<button type="button" data-column="${column}" data-key="${key}"${column === 0 && key === "time" ? ' class="active asc"' : ""} title="sort by ${key}">${key}</button>`,
        )
        .join("")}</div>`;
}

// the files in the header, the total first
const headerCells = [
    `<th class="total-col">Total<br><span class="orig-size">original: ${totalOriginal.toLocaleString("en-US")} bytes</span>${sortButtons(0)}</th>`,
    ...files.map(
        (fixture, index) =>
            `<th>${fixture.name}<br><span class="orig-size">original: ${fixture.size.toLocaleString("en-US")} bytes</span>${sortButtons(index + 1)}</th>`,
    ),
].join("\n");

// the total time of a minifier, null when it has no timing
function totalTime(m) {
    const times = fixtures.map((f) => timings[f.name]?.[m.id]).filter((ms) => ms != null);
    return times.length === 0 ? null : times.reduce((sum, ms) => sum + ms, 0);
}

// the total size of a minifier
function totalSize(m) {
    return fixtures.reduce((sum, f) => sum + (sizes[f.name]?.[m.id] ?? 0), 0);
}

// the minifiers, from the fastest to the slowest (the minifiers without timing last), the smallest output first when
// the times are equal. the values are compared as numbers
const ranked = [...minifiers].sort(
    (a, b) => Number(totalTime(a) ?? Infinity) - Number(totalTime(b) ?? Infinity) || Number(totalSize(a)) - Number(totalSize(b)),
);

// one row per minifier: more minifiers can be added without scrolling right
let bodyRows = "";
for (const m of ranked) {
    // the mode of a build of the library: `(fast)` and `(white space)` are shown as a badge, the default mode too
    const mode = /^@tbela99\//.test(m.label) ? (/ \((fast|white space)\)/.exec(m.label)?.[1] ?? "default") : null;
    const text = mode == null ? m.label : m.label.replace(/ \((fast|white space)\)/, "").replace(/  +/g, " ");
    const label = `${m.url != null ? `<a href="${m.url}" target="_top"${m.title != null ? ` title="${m.title}"` : ""}>${text}</a>` : text}${mode == null ? "" : modeBadge(mode)}`;
    const size = totalSize(m);
    const anyMissing = fixtures.some((f) => sizes[f.name]?.[m.id] == null);
    const totalMs = fixtures.reduce((sum, f) => sum + (timings[f.name]?.[m.id] ?? 0), 0);

    bodyRows += `<tr><th class="minifier-cell" scope="row">${label}</th>`;
    bodyRows += cell(totalOriginal, size, totalMs, anyMissing).replace("<td ", '<td class="total-col" ');

    for (const fixture of files) {
        bodyRows += cell(fixture.size, sizes[fixture.name]?.[m.id], timings[fixture.name]?.[m.id]);
    }

    bodyRows += `</tr>\n`;
}

// the comparison of the builds (npm run api): the tabs are written when it ran
const api = apiSection();
const large = largeSection("large-results.json");
const hasTabs = api != null || large != null;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CSS minification benchmark results</title>
<meta name="description" content="CSS minification benchmark results">
<meta name="keywords" content="@tbela99/css-parser, css, minifier, benchmark">
<style>
  body {
    background: #0d1117;
    color: #c9d1d9;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
    margin: 0;
    padding: 2rem;
  }
  h1 { font-size: 1.4rem; margin-bottom: 0.25rem; }
  .subtitle { color: #8b949e; margin-bottom: 1.5rem; font-size: 0.9rem; }
  table {
    border-collapse: collapse;
    width: 100%;
    font-size: 0.82rem;
  }
  th, td {
    border: 1px solid #30363d;
    padding: 0.5rem 0.6rem;
    text-align: left;
    white-space: nowrap;
  }
  .table-wrapper { overflow-x: auto; max-height: calc(100vh - 8rem); }
  thead th {
    background: #161b22;
    position: sticky;
    top: 0;
    z-index: 1;
    font-weight: 600;
    vertical-align: top;
  }
  /* the minifiers stay visible when the files scroll */
  .minifier-cell {
    position: sticky;
    left: 0;
    z-index: 2;
    background: #11161c;
    font-weight: 600;
  }
  thead th.minifier-cell { z-index: 3; background: #161b22; }
  .orig-size { color: #8b949e; font-weight: 400; font-size: 0.78rem; }
  .metric { line-height: 1.5; }
  .metric-label { color: #8b949e; font-size: 0.75rem; }
  .metric.reduction { color: #7ee787; font-size: 0.78rem; font-weight: 600; }
  .metric.reduction.missing { color: #8c241a; }
  .metric.time { color: #58a6ff; font-size: 0.78rem; }
  td.total-col { background: #161b22; font-weight: 700; }
  td.total-col .metric.time { color: #79c0ff; }
  td.total-col .metric.reduction { color: #56d364; }
  td.total-col .metric.reduction.missing { color: #8c241a; }

  .meta {
    margin-top: 1.5rem;
    color: #8b949e;
    font-size: 0.8rem;
    white-space: pre-wrap;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  a { color: #58a6ff; }

  /* the rows: hovered, pressed, and highlighted by a click to ease reading */
  tbody tr { cursor: pointer; }
  tbody tr:hover td, tbody tr:hover .minifier-cell { background: #1c2430; }
  tbody tr:active td, tbody tr:active .minifier-cell { background: #243042; }
  tbody tr.selected td, tbody tr.selected .minifier-cell {
    background: #1f3a5f;
    box-shadow: inset 0 1px 0 #388bfd, inset 0 -1px 0 #388bfd;
  }
  tbody tr.selected:hover td, tbody tr.selected:hover .minifier-cell { background: #24456f; }

  /* the sort buttons of a column: the active one shows the direction */
  .sort { display: flex; gap: 0.3rem; margin-top: 0.4rem; }
  .sort button {
    background: #21262d;
    color: #8b949e;
    border: 1px solid #30363d;
    border-radius: 4px;
    padding: 0.1rem 0.45rem;
    font: inherit;
    font-size: 0.72rem;
    cursor: pointer;
  }
  .sort button:hover { color: #c9d1d9; border-color: #8b949e; }
  .sort button.active { background: #1f3a5f; color: #c9d1d9; border-color: #388bfd; }
  .sort button.active.asc::after { content: " \\25B2"; }
  .sort button.active.desc::after { content: " \\25BC"; }

  /* the tabs: one panel is visible */
  .tabs { display: flex; gap: 0.3rem; margin: 1rem 0; border-bottom: 1px solid #30363d; }
  .tabs button {
    background: none;
    color: #8b949e;
    border: 0;
    border-bottom: 2px solid transparent;
    padding: 0.5rem 0.9rem;
    font: inherit;
    font-size: 0.9rem;
    cursor: pointer;
  }
  .tabs button:hover { color: #c9d1d9; }
  .tabs button:focus-visible { outline: 2px solid #388bfd; outline-offset: -2px; }
  .tabs button[aria-selected="true"] { color: #c9d1d9; border-bottom-color: #388bfd; font-weight: 600; }
  [role="tabpanel"][hidden] { display: none; }
${apiStyle}</style>
</head>
<body>
<h1>CSS Benchmark</h1>
${
  hasTabs
    ? `<div class="tabs" role="tablist" aria-label="Benchmarks">
  <button type="button" role="tab" id="tab-parsers" aria-controls="parsers" aria-selected="true">Parsers</button>
  ${api == null ? "" : '<button type="button" role="tab" id="tab-visitors" aria-controls="visitors" aria-selected="false" tabindex="-1">Visitors</button>'}
  ${large == null ? "" : '<button type="button" role="tab" id="tab-large" aria-controls="large" aria-selected="false" tabindex="-1">Large files</button>'}
</div>`
    : ""
}
<div id="parsers"${hasTabs ? ' role="tabpanel" aria-labelledby="tab-parsers"' : ""}>
<div class="table-wrapper">
<table>
  <thead>
    <tr><th class="minifier-cell">Minifier</th>${headerCells}</tr>
  </thead>
  <tbody>
    ${bodyRows}
  </tbody>
</table>
</div>
<div class="meta">Generated: ${new Date().toUTCString()}
Node: ${process.version}
Platform: ${process.platform} ${process.arch}
Bench engine: Vitest bench (tinybench) -- time-boxed to 300ms per (file x library) with a 5-iteration floor
</div>
</div>
${api == null ? "" : `<div id="visitors" class="api-report" role="tabpanel" aria-labelledby="tab-visitors" hidden>\n${api}\n</div>`}
${large == null ? "" : `<div id="large" class="api-report" role="tabpanel" aria-labelledby="tab-large" hidden>\n${large}\n</div>`}
<script>
  // a click highlights the row (a second click removes the highlight). the links keep their behavior
  document.querySelector("#parsers tbody").addEventListener("click", (event) => {
    if (event.target.closest("a") == null) {
      event.target.closest("tr")?.classList.toggle("selected");
    }
  });

  // a click on a sort button sorts the rows by the time or the size of its column, from the smallest. a second click
  // reverses the order. the rows without a value stay last
  document.querySelector("#parsers thead").addEventListener("click", (event) => {
    const button = event.target.closest(".sort button");

    if (button == null) {
      return;
    }

    const ascending = !(button.classList.contains("active") && button.classList.contains("asc"));
    const column = Number(button.dataset.column);
    const key = button.dataset.key;
    const tbody = document.querySelector("#parsers tbody");
    // equal values are sorted by the other metric of the column: the size in the same order, the time from the
    // fastest whatever the order of the sizes (the fastest comes first when the sizes are equal)
    const other = key === "time" ? "size" : "time";
    // the values are numbers, not text: "9.5" is less than "10.4"
    const value = (row, metric) => {
      const data = row.querySelectorAll("td")[column].dataset[metric];
      const number = data == null || data === "" ? NaN : Number.parseFloat(data);

      return Number.isNaN(number) ? null : number;
    };
    const compare = (a, b, metric, ascending) => {
      const x = value(a, metric);
      const y = value(b, metric);

      if (x === null || y === null) {
        return x === y ? 0 : x === null ? 1 : -1;
      }

      return ascending ? x - y : y - x;
    };

    const rows = [...tbody.rows].sort(
      (a, b) => compare(a, b, key, ascending) || compare(a, b, other, other === "time" ? true : ascending),
    );

    tbody.append(...rows);

    for (const other of document.querySelectorAll("#parsers .sort button")) {
      other.classList.remove("active", "asc", "desc");
    }

    button.classList.add("active", ascending ? "asc" : "desc");
  });

${!hasTabs ? "" : apiScript}
  // the tabs: the url fragment (#visitors) selects a tab, the arrow keys move between the tabs
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const select = (id) => {
    for (const tab of tabs) {
      const selected = tab.getAttribute("aria-controls") === id;

      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      document.getElementById(tab.getAttribute("aria-controls")).hidden = !selected;
    }
  };
  const selectFragment = () => {
    const id = location.hash.slice(1);

    select(tabs.some((tab) => tab.getAttribute("aria-controls") === id) ? id : "parsers");
  };

  for (const tab of tabs) {
    tab.addEventListener("click", () => {
      const id = tab.getAttribute("aria-controls");

      select(id);
      // replaced: the page does not scroll to the panel
      history.replaceState(null, "", "#" + id);
    });
    tab.addEventListener("keydown", (event) => {
      const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;

      if (step !== 0) {
        const next = tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length];

        next.focus();
        next.click();
      }
    });
  }

  if (tabs.length > 0) {
    addEventListener("hashchange", selectFragment);
    selectFragment();
  }
</script>
</body>
</html>
`;

writeFileSync(resultsDir + "benchmark.html", html);
console.log("wrote results/benchmark.html");