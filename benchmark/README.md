# CSS minification benchmark (Vitest)

using [Vitest's built-in `bench()`](https://vitest.dev/guide/features.html#benchmarking)
(powered by tinybench) for timing, plus a separate deterministic pass for
output size, merged into a self-contained dark-themed HTML report.

The libraries: `clean-css`, `cssnano`, `csso`, `css-tree`, `esbuild`, `lightningcss`, `yuku-css`, `@stacksjs/ts-css`,
and `@tbela99/css-parser` with its two Rust builds (`@tbela99/rust-css-parser-napi` and `@tbela99/rust-css-parser-wasm`).
Each `@tbela99` build runs four times: with the default settings, in fast mode (marked "fast": `mode: ParseMode.FAST`),
in white space mode (marked "white space": `mode: ParseMode.WHITE_SPACE`) and in white space mode with the css parsed
(marked "white space, parsed": `ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS`).

## Layout

```
fixtures/               real-world CSS files used as benchmark input
src/minifiers.js        adapter: unifies each library's API + reads its installed version
src/fixtures.js         loads every .css file of fixtures/ (except foundation.css and fotorama.css)
src/compute-sizes.js    one deterministic pass -> results/sizes.json (byte size per file x library)
src/generate-report.js  merges sizes.json + bench-results.json + api-results.json -> results/benchmark.html
bench/minify.bench.js   the actual Vitest bench file (one describe per file, one bench per library)
api/                    TypeScript vs N-API vs WebAssembly builds, see below
api/larger.js           the minifiers on the large files (npm run large), see below
```

## Run it

```bash
npm install
npm run all       # sizes -> bench -> api -> large -> report
open results/benchmark.html
```

Or step by step:

```bash
npm run sizes      # writes results/sizes.json
npm run bench       # writes results/bench-results.json (vitest bench --outputJson)
npm run api         # writes results/api-results.json, see below
npm run large       # writes results/large-results.json: the minifiers on larger.css.txt and full.css.txt
npm run report      # writes results/benchmark.html
```

The report has three tabs: the parsers (`sizes` and `bench`), the visitors (`api`) and the large CSS parser benchmarks (`larger.css.txt` and `full.css.txt`). The selected tab is reflected in the URL hash and restored when the report is opened.

Every table can be sorted, and a second click on a sort button reverses the order:

- in the parsers table, the `time` and `size` buttons of a column sort the libraries by that column. The rows start
  sorted by the total time.
- in the visitors and large tables, the buttons sort the cases by name or by the time of a build, the fastest first.
  The large tables start sorted by the total time, then by the size.
- a click on a row highlights it, a second click removes the highlight.

## Notes

- Each (file x library) benchmark is time-boxed to 300ms with a 5-iteration
  floor (`bench/minify.bench.js`'s `BENCH_OPTIONS`) to keep the full 12-file
  x 15-library suite finishing in a reasonable time. Raise `time`/`iterations`
  for tighter confidence intervals if you have a few more minutes to spare.
- Size and timing are computed in separate passes on purpose: byte size is
  deterministic per input and doesn't benefit from repeated sampling, so
  bundling it inside the timed `bench()` function would just add noise to
  the timing without adding any information.
- If a library throws on a given file, both passes catch it and render
  `n/a` for that cell rather than crashing the whole run. `foundation.css`
  (`esbuild`) and `fotorama.css` (`lightningcss`) are left out for that reason.
- To add more fixture files: drop a `.css` file in `fixtures/`. The `.txt`
  files are only used by `npm run large`.
- The `@tbela99/css-parser` dependency points to a commit of the GitHub
  repository, and the two Rust builds to `../../rust-css-parser/extensions`:
  run `npm run build` there first.
- To add another library: add an entry to the `minifiers` array in
  `src/minifiers.js` with an `id`, a `label`, and a `minify(css)` function
  (sync or async).

## Compare the TypeScript, N-API and WebAssembly builds

`npm run api` measures the parser, the walkers, the visitors and the object views of `@tbela99/css-parser` and of its two
Rust builds with Tailwind CSS 2.0.4. It prints the tables and writes `results/api-results.json`, the "Visitors" tab of
the report. The cases that parse also run in white space mode.

It uses the local builds, not the installed packages: run `npm run build` in this repository and in
`../rust-css-parser` first.

Options of `npm run api`:

```bash
npm run api -- walkers visitors     # some suites: transform, walkers, visitors, objects
npm run api -- --file=my.css        # another css file
npm run api -- --files=a.css --files=b.css --output=my-results.json   # several files, another output file in results/
npm run api -- --duration=2000      # milliseconds per case (default 1000)
npm run api -- --builds=ts,napi     # some builds
```

- The path of a build is changed with `CSS_PARSER_TS`, `CSS_PARSER_NAPI` and `CSS_PARSER_WASM` (the path of `node.js`).
- Each build runs in its own process, one after the other. The time is the median.
- The builds must return the same values: the command fails otherwise.
- The report contains the last run of `npm run api`: the suites that did not run are not in it.

## Compare the minifiers on large files

`npm run large` (`api/larger.js`) minifies `fixtures/larger.css.txt` and `fixtures/full.css.txt` with the three builds of
`@tbela99/css-parser` (default settings, fast mode, white space mode with and without the css parsed), `yuku-css` and
`@stacksjs/ts-css`. It prints the median time and the
size of the result of each minifier, and writes `results/large-results.json` for the "Large" tab of the report.
`yuku-css` is not run on the files larger than 16 MiB (`larger.css.txt`): its tokens pack their end offset in 24 bits,
the offsets wrap past 16 MiB and the result is not valid. Its result is n/a.

```bash
npm run large -- --files=my.css --files=other.css        # other css files
npm run large -- --duration=2000                         # milliseconds per case (default 1000)
npm run large -- --minifiers=ts,napi,yuku-css            # some minifiers: ts, napi, wasm, yuku-css, stacksjs/ts-css
npm run large -- --output=my-results.json                # another output file in results/
```

- Like `npm run api`, it uses the local builds of `@tbela99/css-parser`, and each minifier runs in its own process.
- The builds of `@tbela99/css-parser` must return the same size: the command fails otherwise.
- A minifier that throws on a file gets `n/a` for that file and for the total: `lightningcss` fails on
  `larger.css.txt` ("Invalid state").
