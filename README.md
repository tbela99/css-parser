<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/tbela99/css-parser/master/files/assets/logo-dark.svg">
    <img alt="css-parser" src="https://raw.githubusercontent.com/tbela99/css-parser/master/files/assets/logo.svg" width="420">
  </picture>
</p>

[![playground](https://img.shields.io/badge/playground-try%20it%20now-%230a7398)](https://tbela99.github.io/css-parser/playground/) [![npm](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Ftbela99%2Fcss-parser%2Fmaster%2Fpackage.json&query=version&logo=npm&label=npm&link=https%3A%2F%2Fwww.npmjs.com%2Fpackage%2F%40tbela99%2Fcss-parser)](https://www.npmjs.com/package/@tbela99/css-parser) [![jsr](https://img.shields.io/jsr/v/%40tbela99/css-parser)](https://jsr.io/@tbela99/css-parser) [![cov](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Ftbela99.github.io%2Fcss-parser%2Fcoverage%2Fcoverage-summary.json&query=total.branches.pct&suffix=%25&label=coverage)](https://github.com/tbela99/css-parser/actions) [![Doc](https://tbela99.github.io/css-parser/docs/coverage.svg)](https://tbela99.github.io/css-parser/docs) [![NPM Downloads](https://img.shields.io/npm/dm/%40tbela99%2Fcss-parser)](https://www.npmjs.com/package/@tbela99/css-parser) [![bundle size](https://img.shields.io/bundlejs/size/%40tbela99/css-parser)](https://www.npmjs.com/package/@tbela99/css-parser)

<!-- [![](https://data.jsdelivr.com/v1/package/npm/@tbela99/css-parser/badge)](https://www.jsdelivr.com/package/npm/@tbela99/css-parser) -->

# css-parser

A high-performance CSS parser, validator, minifier and transformer for Node.js, Bun, Deno and the browser, with no
runtime dependencies. Every stylesheet is parsed into a typed AST, a reliable base for transformations, plugins and analysis.

## Why css-parser

- **Smaller output**: on the 12 stylesheets of the
  [benchmark](https://tbela99.github.io/css-parser/benchmark/index.html), the output is 11.3% smaller than
  lightningcss and 15.4% smaller than esbuild.
- **As fast as lightningcss when speed matters**: in `fastMode`, the native build processes the benchmark in 58.6 ms,
  lightningcss in 57.0 ms and esbuild in 113.8 ms. Its output is 4.2% smaller than lightningcss.
- **Complete color support**: CSS Color 4 and 5 (`oklch()`, `lab()`, `color()`, `color-mix()`, relative
  colors, `light-dark()`), and the HDR colors of CSS Color HDR 1, converted without loss and lowered with a
  fallback.
- **Standards-based validation**: the declarations are checked against the W3C definitions
  ([@webref/css](https://github.com/w3c/webref/tree/main/packages/css)), the invalid ones are reported with their
  reason and the exact token and location that failed (`validation: true`), and dropped with `lenient: false`.
- **Modern CSS across browser targets**: nesting, `if()`, vendor prefixes, custom media queries and HDR colors can be lowered for browsers
  that do not support them yet. Mixins and custom functions are experimental. Transform functions are minified too.
- **Custom transforms on a typed AST**: visitors and plugins receive typed nodes and tokens, to read, change, add or
  remove them.
- **Built for tooling**: no runtime dependencies, ESM, and TypeScript types.

## Installation

```shell
npm install @tbela99/css-parser
```

```shell
bun add @tbela99/css-parser
```

```shell
deno add jsr:@tbela99/css-parser
```

The package also provides a browser build through `@tbela99/css-parser/web`.

The library is also ported to Rust, with the same API and the same output, faster:

| Package | Runs in | Speed |
|---------|---------|-------|
| [`@tbela99/rust-css-parser-napi`](https://tbela99.github.io/css-parser/docs/documents/Guide.Native_build_%28N-API%29.html) | Node.js on macOS, Linux and Windows | up to 2.4x faster |
| [`@tbela99/rust-css-parser-wasm`](https://tbela99.github.io/css-parser/docs/documents/Guide.WebAssembly_build.html) | Node.js and the browsers, 1 MB gzipped | up to 1.9x faster |
| [`rust-css-parser`](https://crates.io/crates/rust-css-parser) | Rust (`cargo add rust-css-parser`) | |
| [`tbela99/css`](https://github.com/tbela99/css) | PHP 8.1+, native extension (`pie install tbela99/css`) | |
| [`@tbela99/rust-css-parser-cli`](https://github.com/tbela99/rust-css-parser/tree/master/extensions/css-parser-cli) | Command line on macOS, Linux and Windows, from npm or as a standalone executable | |

Switching between the JavaScript builds only changes the import.

The command line tool `css-parser` transforms, bundles, minifies and validates files, urls or the standard input:

```shell
npm install -g @tbela99/rust-css-parser-cli
css-parser reset.css theme.css -o dist/bundle.css -s
cat style.css | css-parser --remove-prefixes > style.min.css
```

A common performance pitfall for visitors and walkers in N-API and WebAssembly builds has been addressed.
In the `tailwind.css` benchmark, `walk()` is 33.0x faster in N-API (15.20 ms → 0.46 ms) and 34.3x faster in
WebAssembly (17.48 ms → 0.51 ms) in v2.6 compared with v2.5. The `All` visitor is 1.47x faster in N-API
(164.16 ms → 111.55 ms) and 1.67x faster in WebAssembly (179.16 ms → 107.34 ms).

## Usage

```javascript
import { transformSync } from "@tbela99/css-parser";

const result = transformSync(
  ".a { color: #ff0000; width: calc(100px + 20px) }"
);

console.log(result.code);
// .a{color:red;width:120px}
```

Use `result.write` as an `ArrayBuffer` for files or `Response` objects.

Try it in the [playground](https://tbela99.github.io/css-parser/playground/).

## Features

- **Parse and validate**: fault-tolerant [CSS Syntax Level 3](https://www.w3.org/TR/css-syntax-3/) parsing from
  strings, bytes, files, URLs or streams. Validate declarations, values, selectors and at-rules, with lenient mode and
  source maps.
- **Match syntaxes**: test values, declarations, selectors and at-rules against the CSS syntaxes with `matchSyntax()`,
  `isType()`, `matchDeclaration()`, `matchSelector()` and `matchAtRule()`, trace which syntaxes matched each
  declaration, validate again the declarations, rules and at-rules that a visitor changed with `validateSyntax()`,
  and add your own declarations, types, functions, selectors, at-rules and media features, removed at once with
  `clearUserSyntax()`. The syntaxes are written in the
  [CSS value definition syntax](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Values_and_units/Value_definition_syntax) used by mdn-data and
  @webref/css. See [Syntax Matcher](https://tbela99.github.io/css-parser/docs/documents/Guide.Syntax_Matcher.html).
- **Minify**: optimize math functions, 77 shorthands, transforms, colors, gradients, duplicate declarations, selectors,
  rules and nested CSS.
- **Support modern colors**: convert `color()`, `lab()`, `lch()`, `oklab()`, `oklch()`, relative colors,
  `color-mix()`, `light-dark()`, system colors and CSS Color HDR 1 values across supported color spaces. See
  [Colors](https://tbela99.github.io/css-parser/docs/documents/Guide.Colors.html).
- **Lower syntax**: transform nesting, `if()`, vendor-prefixed features, HDR fallbacks and CSS variables for older
  browsers. Mixins and custom functions are experimental.
- **Use CSS modules**: scope names and support `composes`, `@value` and ICSS. See
  [CSS Modules](https://tbela99.github.io/css-parser/docs/documents/Guide.CSS_Modules.html).
- **Build tools**: use typed AST visitors, plugins, traversal and search, plus the arena API. See
  [Custom Transform](https://tbela99.github.io/css-parser/docs/documents/Guide.Custom_Transform.html).
- **Choose a runtime**: use the TypeScript build, native N-API build or WebAssembly build with the same API, plus the
  Rust crate.

## Benchmark

Measured on Apple M2 with Node.js 27, median time across 12 stylesheet files totaling 3 MB. The full benchmark
includes the setup and configuration: [open the full benchmark](https://tbela99.github.io/css-parser/benchmark/index.html).

The output is the smallest of the benchmarked tools (lightningcss, esbuild, cssnano, csso, clean-css, css-tree):

| File | lightningcss | esbuild | css-parser |
|------|-------------:|--------:|-----------:|
| tailwind.css (2,380,419 bytes) | 1,864,728 | 1,961,145 | 1,623,885 |
| bootstrap-4.css (200,078 bytes) | 153,616 | 160,755 | 140,377 |
| bootstrap-5.css (205,484 bytes) | 159,987 | 162,024 | 150,944 |

`fastMode: true` trades the size for speed: the AST is not minified, only the duplicate declarations are dropped and
the rules are not merged. The 12 files of
the benchmark (3.0 MB), total of the median times (Apple M2, Node.js 27):

| Library | Time | Output vs lightningcss |
|---------|-----:|-----------------------:|
| lightningcss | 57.0 ms |  |
| N-API, fastMode | 58.6 ms | -4.2% |
| WebAssembly, fastMode | 75.9 ms | -4.2% |
| esbuild | 113.8 ms | +4.9% |
| N-API | 130.0 ms | **-11.3%** |
| TypeScript, fastMode | 144.0 ms | -4.2% |
| WebAssembly | 162.6 ms | **-11.3%** |
| TypeScript | 286.6 ms | **-11.3%** |

See [Performance](https://tbela99.github.io/css-parser/docs/documents/Guide.Performance.html) and the
[full benchmark](https://tbela99.github.io/css-parser/benchmark/index.html).

## Large files handling

The library can handle stylesheets of tens of megabytes. On `larger.css.txt` (23.5 MB) and `full.css.txt` (3.2 MB),
median time of `transformSync()` (Apple M2, Node.js 27):

| Build | larger.css.txt | fastMode | full.css.txt | fastMode |
|-------|---------------:|---------:|-------------:|---------:|
| N-API | 1,237 ms | 508 ms | 116 ms | 59 ms |
| WebAssembly | 1,612 ms | 647 ms | 144 ms | 71 ms |
| TypeScript | 2,088 ms | 1,149 ms | 262 ms | 135 ms |

The default settings shrink `larger.css.txt` to 8.9 MB (-62.1%) and `full.css.txt` by 14.0%. `fastMode: true` halves
the time, with a smaller reduction: 0.8% on `larger.css.txt` and 11.6% on `full.css.txt`.

For large files, prefer the N-API build and pass the CSS as UTF-8 bytes (tokenized without copy or decoding). In the
N-API and WebAssembly builds, call `result.arena.dispose()` once the result is read: the Rust memory is released at
once instead of when the garbage collector runs. See
[Arena memory](https://tbela99.github.io/css-parser/docs/documents/Guide.Arena_Memory.html) and the
[large files benchmark](https://tbela99.github.io/css-parser/benchmark/results/benchmark.html#large).

## FAQ

**When should I use `fastMode: true`?**

Use it when parsing speed matters more than the smallest possible output. It skips rule merging and some AST
minification while still removing duplicate declarations.

**Which runtime build should I use?**

Start with the TypeScript package. Use N-API for the fastest Node.js execution, WebAssembly for browser or
runtime-portable execution, and the Rust crate for Rust applications.

**Does validation remove invalid declarations?**

Use `validation: true` to report invalid declarations with their location and reason. Use `lenient: false` to drop
invalid and unknown declarations.

## Documentation

**Getting started**

- [Getting started](https://tbela99.github.io/css-parser/docs/documents/Guide.Getting_started.html)
- [Usage](https://tbela99.github.io/css-parser/docs/documents/Guide.Usage.html)
- [Migration to 2.0](https://tbela99.github.io/css-parser/docs/documents/Guide.Migration.html)
- [API reference](https://tbela99.github.io/css-parser/docs/)

**Processing CSS**

- [Validation](https://tbela99.github.io/css-parser/docs/documents/Guide.Validation.html)
- [Syntax Matcher](https://tbela99.github.io/css-parser/docs/documents/Guide.Syntax_Matcher.html)
- [Minification](https://tbela99.github.io/css-parser/docs/documents/Guide.Minification.html)
- [Colors](https://tbela99.github.io/css-parser/docs/documents/Guide.Colors.html)
- [Syntax Lowering](https://tbela99.github.io/css-parser/docs/documents/Guide.Syntax_Lowering.html)
- [Prefix Removal](https://tbela99.github.io/css-parser/docs/documents/Guide.Prefix_Removal.html)
- [Sourcemap](https://tbela99.github.io/css-parser/docs/documents/Guide.Sourcemap.html)
- [CSS Modules](https://tbela99.github.io/css-parser/docs/documents/Guide.CSS_Modules.html)

**Tools and integrations**

- [Custom Transform](https://tbela99.github.io/css-parser/docs/documents/Guide.Custom_Transform.html)
- [Plugins API](https://tbela99.github.io/css-parser/docs/documents/Guide.Plugins_API.html)
- [AST Manipulation](https://tbela99.github.io/css-parser/docs/documents/Guide.Ast_Manipulation.html)
- [Utility Functions](https://tbela99.github.io/css-parser/docs/documents/Guide.Utility_Functions.html)

**Runtime builds and internals**

- [Architecture](https://tbela99.github.io/css-parser/docs/documents/Guide.Architecture.html)
- [Arena Memory](https://tbela99.github.io/css-parser/docs/documents/Guide.Arena_Memory.html)
- [Native build](https://tbela99.github.io/css-parser/docs/documents/Guide.Native_build_%28N-API%29.html)
- [WebAssembly build](https://tbela99.github.io/css-parser/docs/documents/Guide.WebAssembly_build.html)
- [Rust crate](https://tbela99.github.io/css-parser/docs/documents/Guide.Rust_crate.html)
