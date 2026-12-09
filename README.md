[![playground](https://img.shields.io/badge/playground-try%20it%20now-%230a7398
)](https://tbela99.github.io/css-parser/playground/) [![npm](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Ftbela99%2Fcss-parser%2Fmaster%2Fpackage.json&query=version&logo=npm&label=npm&link=https%3A%2F%2Fwww.npmjs.com%2Fpackage%2F%40tbela99%2Fcss-parser)](https://www.npmjs.com/package/@tbela99/css-parser) [![npm](https://img.shields.io/jsr/v/%40tbela99/css-parser?link=https%3A%2F%2Fjsr.io%2F%40tbela99%2Fcss-parser
)](https://jsr.io/@tbela99/css-parser) [![cov](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Ftbela99.github.io%2Fcss-parser%2Fcoverage%2Fcoverage-summary.json&query=total.branches.pct&suffix=%25&label=coverage)](https://github.com/tbela99/css-parser/actions) [![Doc](https://tbela99.github.io/css-parser/docs/coverage.svg)](https://tbela99.github.io/css-parser/docs) [![NPM Downloads](https://img.shields.io/npm/dm/%40tbela99%2Fcss-parser)](https://www.npmjs.com/package/@tbela99/css-parser) [![bundle size](https://img.shields.io/bundlejs/size/%40tbela99/css-parser%400.9.0?exports=cjs)](https://www.npmjs.com/package/@tbela99/css-parser)

# css-parser

A high-performance CSS parser, validator, minifier and transformer for Node.js, Bun, Deno and the browser, with no
dependencies. Every stylesheet is parsed into a typed AST, a reliable base for transformations, plugins and analysis.

## Why css-parser

- **Smaller output**: on the 12 stylesheets of the
  [benchmark](https://tbela99.github.io/css-parser/benchmark/index.html), the output is 11.1% smaller than
  lightningcss and 15.3% smaller than esbuild.
- **As fast as lightningcss when speed matters**: in `fastMode`, the native build processes the benchmark in 54.1 ms,
  lightningcss in 55.0 ms and esbuild in 106.1 ms.
- **Complete color support**: CSS Color 4 and 5 (`oklch()`, `lab()`, `color()`, `color-mix()`, relative
  colors, `light-dark()`), and the HDR colors of CSS Color HDR 1, converted without loss and lowered with a
  fallback.
- **Standards-based validation**: the declarations are checked against the W3C definitions
  ([@webref/css](https://github.com/w3c/webref/tree/main/packages/css)), the invalid ones are dropped and reported
  with their reason (`validation: true`).
- **Modern CSS for every browser**: nesting, `if()`, mixins and custom functions, vendor prefixes and HDR colors are
  lowered for the browsers that do not support them yet. The transform functions are minified too.
- **Custom transforms on a typed AST**: visitors and plugins receive typed nodes and tokens, to read, change, add or
  remove them.
- **Built for tooling**: Zero
  dependencies, ESM, with TypeScript types.

## Installation

```shell
$ npm install @tbela99/css-parser
$ deno add @tbela99/css-parser
```

The library is also ported to Rust, with the same API and the same output, faster:

| Package | Runs in | Speed |
|---------|---------|-------|
| [`@tbela99/rust-css-parser-napi`](https://tbela99.github.io/css-parser/docs/documents/Guide.Native_build_%28N-API%29.html) | Node.js on macOS, Linux and Windows | up to 2.1x faster |
| [`@tbela99/rust-css-parser-wasm`](https://tbela99.github.io/css-parser/docs/documents/Guide.WebAssembly_build.html) | Node.js and the browsers, 865 KB gzipped | up to 1.9x faster |
| [`rust-css-parser`](https://crates.io/crates/rust-css-parser) | Rust (`cargo add rust-css-parser`) | |
| [`tbela99/css`](https://github.com/tbela99/css) | PHP 8.1+, native extension (`pie install tbela99/css`), experimental | |

Switching between the JavaScript builds only changes the import.

## Usage

```javascript
import { transformSync } from "@tbela99/css-parser";

const result = transformSync(".a { color: #ff0000; width: calc(100px + 20px) }");
console.log(result.code); // .a{color:red;width:120px}
```

Try it in the [playground](https://tbela99.github.io/css-parser/playground/).

## Features

- **Parsing**: fault-tolerant ([CSS Syntax Level 3](https://www.w3.org/TR/css-syntax-3/)), from a string, UTF-8 bytes
  (tokenized without copy or decoding), a file, a URL or a stream. `@import` flattening and source maps
- **Validation** of the properties, the values, the selectors and the at-rules, with lenient mode
- **Minification**: math functions (`calc()`, `clamp()`, `min()`...), 77 shorthands, transform functions, colors,
  gradients, duplicate declarations, selectors (`:is()`), rule merging and automatic CSS nesting
- **Colors**: `color()`, `lab()`, `lch()`, `oklab()`, `oklch()`, relative colors, `color-mix()`, `light-dark()`, system
  colors and the HDR colors of CSS Color HDR 1, converted between every supported color space, see
  [Colors](https://tbela99.github.io/css-parser/docs/documents/Guide.Colors.html)
- **Syntax lowering**: nesting, `if()`, vendor prefixes, HDR color fallbacks, CSS variables inlining, mixins and
  custom functions (experimental)
- **CSS modules**: scoped names, `composes`, `@value`, ICSS, see [CSS Modules](https://tbela99.github.io/css-parser/docs/documents/Guide.CSS_Modules.html)
- **AST tooling**: visitors, plugins, traversal and search, an arena API, see
  [Custom Transform](https://tbela99.github.io/css-parser/docs/documents/Guide.Custom_Transform.html)
- **Three builds, one API**: TypeScript, native N-API (up to 2.1x faster) and WebAssembly (up to 1.9x faster), plus a
  Rust crate

## Features flags

The `features` option turns the features on and off. The default is `Features.DEFAULT`. A flag is added with `|`
and removed with `& ~`:

```ts
import { transform, Features } from "@tbela99/css-parser";

await transform(css, { features: Features.DEFAULT | Features.EXPAND_NESTING_RULES });
```

| Flag | Default | Effect |
|------|:-------:|--------|
| `COMPUTE_CALC_EXPRESSION` | ✅ | compute `calc()`, `min()`, `clamp()`... |
| `COMPUTE_SHORTHAND` | ✅ | merge the longhands into their shorthand |
| `COMPUTE_TRANSFORM` | ✅ | keep the shortest transform functions |
| `OPTIMIZE_SELECTORS` | ✅ | remove the redundant selectors, factor them with `:is()` |
| `MINIFY_AST` | ✅ | minify the tree (with `minify: true` only) |
| `REMOVE_EMPTY` | ✅ | remove the empty rules and at-rules |
| `REMOVE_CHARSET` | ✅ | remove the `@charset` at-rules |
| `REMOVE_DUPLICATE_DECLARATIONS` | ✅ | remove the duplicate and overridden declarations |
| `INLINE_CSS_VARIABLES` | | replace the variables with their value |
| `EXPAND_NESTING_RULES` | | flatten the nested rules |
| `IF_SYNTAX` | | replace `if()` with the value it selects |
| `MIXINS` | | evaluate `@apply` and the custom functions (experimental) |
| `REMOVE_PREFIXES` | | remove the vendor prefixes |
| `HDR_COLORS` | | add a fallback to the declarations that use HDR colors |
| `KEEP_MIXINS` | | keep the mixins and the custom functions once they are evaluated |

See [Syntax Lowering](https://tbela99.github.io/css-parser/docs/documents/Guide.Syntax_Lowering.html) and [Minification](https://tbela99.github.io/css-parser/docs/documents/Guide.Minification.html).

## Benchmark

The output is the smallest of the benchmarked tools (lightningcss, esbuild, cssnano, csso, clean-css, css-tree):

| File | lightningcss | esbuild | css-parser |
|------|-------------:|--------:|-----------:|
| tailwind.css (2,380,419 bytes) | 1,864,728 | 1,961,145 | 1,624,003 |
| bootstrap-4.css (200,078 bytes) | 153,616 | 160,755 | 144,638 |
| bootstrap-5.css (205,484 bytes) | 159,987 | 162,024 | 150,807 |

`fastMode: true` trades the size for speed: the AST is not minified and the rules are not merged. The 12 files of
the benchmark (3.0 MB), total of the median times (Apple M2, Node.js 27):

| Library | Time | Output vs lightningcss |
|---------|-----:|-----------------------:|
| N-API, fastMode | 54.1 ms | +1.8% |
| lightningcss | 55.0 ms | |
| WebAssembly, fastMode | 67.5 ms | +1.8% |
| esbuild | 106.1 ms | +4.9% |
| N-API | 118.3 ms | **-11.1%** |
| TypeScript, fastMode | 132.1 ms | +1.8% |
| WebAssembly | 147.2 ms | **-11.1%** |
| TypeScript | 253.8 ms | **-11.1%** |

See [Performance](https://tbela99.github.io/css-parser/docs/documents/Guide.Performance.html) and the
[full benchmark](https://tbela99.github.io/css-parser/benchmark/index.html).

## Documentation

- [Getting started](https://tbela99.github.io/css-parser/docs/documents/Guide.Getting_started.html)
- [Usage](https://tbela99.github.io/css-parser/docs/documents/Guide.Usage.html)
- [Architecture](https://tbela99.github.io/css-parser/docs/documents/Guide.Architecture.html)
- [Validation](https://tbela99.github.io/css-parser/docs/documents/Guide.Validation.html)
- [Minification](https://tbela99.github.io/css-parser/docs/documents/Guide.Minification.html)
- [Colors](https://tbela99.github.io/css-parser/docs/documents/Guide.Colors.html)
- [CSS Modules](https://tbela99.github.io/css-parser/docs/documents/Guide.CSS_Modules.html)
- [Syntax Lowering](https://tbela99.github.io/css-parser/docs/documents/Guide.Syntax_Lowering.html)
- [Prefix Removal](https://tbela99.github.io/css-parser/docs/documents/Guide.Prefix_Removal.html)
- [Sourcemap](https://tbela99.github.io/css-parser/docs/documents/Guide.Sourcemap.html)
- [Custom Transform](https://tbela99.github.io/css-parser/docs/documents/Guide.Custom_Transform.html)
- [Plugins API](https://tbela99.github.io/css-parser/docs/documents/Guide.Plugins_API.html)
- [Ast Manipulation](https://tbela99.github.io/css-parser/docs/documents/Guide.Ast_Manipulation.html)
- [Arena Memory](https://tbela99.github.io/css-parser/docs/documents/Guide.Arena_Memory.html)
- [Utility Functions](https://tbela99.github.io/css-parser/docs/documents/Guide.Utility_Functions.html)
- [Native build](https://tbela99.github.io/css-parser/docs/documents/Guide.Native_build_%28N-API%29.html)
- [WebAssembly build](https://tbela99.github.io/css-parser/docs/documents/Guide.WebAssembly_build.html)
- [Rust crate](https://tbela99.github.io/css-parser/docs/documents/Guide.Rust_crate.html)
- [Migration to 2.0](https://tbela99.github.io/css-parser/docs/documents/Guide.Migration.html)
- [API reference](https://tbela99.github.io/css-parser/docs/)
