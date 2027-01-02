<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./files/assets/logo-dark.svg">
    <img alt="css-parser" src="./files/assets/logo.svg" width="420">
  </picture>
</p>

[![playground](https://img.shields.io/badge/playground-try%20it%20now-%230a7398)](https://tbela99.github.io/css-parser/playground/) [![npm](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Ftbela99%2Fcss-parser%2Fmaster%2Fpackage.json&query=version&logo=npm&label=npm&link=https%3A%2F%2Fwww.npmjs.com%2Fpackage%2F%40tbela99%2Fcss-parser)](https://www.npmjs.com/package/@tbela99/css-parser) [![jsr](https://img.shields.io/jsr/v/%40tbela99/css-parser)](https://jsr.io/@tbela99/css-parser) [![cov](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Ftbela99.github.io%2Fcss-parser%2Fcoverage%2Fcoverage-summary.json&query=total.branches.pct&suffix=%25&label=coverage)](https://github.com/tbela99/css-parser/actions) [![Doc](https://tbela99.github.io/css-parser/docs/coverage.svg)](https://tbela99.github.io/css-parser/docs) [![NPM Downloads](https://img.shields.io/npm/dm/%40tbela99%2Fcss-parser)](https://www.npmjs.com/package/@tbela99/css-parser) [![bundle size](https://img.shields.io/bundlejs/size/%40tbela99/css-parser)](https://www.npmjs.com/package/@tbela99/css-parser)

<!-- [![](https://data.jsdelivr.com/v1/package/npm/@tbela99/css-parser/badge)](https://www.jsdelivr.com/package/npm/@tbela99/css-parser) -->

# css-parser

A high-performance CSS parser, validator, minifier and transformer for Node.js, Bun, Deno and the browser, with no
runtime dependencies. Every stylesheet is parsed into a typed AST, a reliable base for transformations, plugins and analysis.

## Why css-parser

- **The smallest output**: 11.3% smaller than lightningcss and 15.5% smaller than esbuild on the
  [benchmark](#benchmark).
- **Faster when speed matters**: removing the whitespace is 4.4 times faster than lightningcss, and fast mode minifies
  about as fast as lightningcss with a 4.2% smaller output.
- **Complete color support**: CSS Color 4 and 5 (`oklch()`, `lab()`, `color()`, `color-mix()`, relative
  colors, `light-dark()`), and the HDR colors of CSS Color HDR 1, converted without loss and lowered with a
  fallback.
- **Standards-based validation**: the declarations are checked against the W3C definitions
  ([@webref/css](https://github.com/w3c/webref/tree/main/packages/css)), the invalid ones are reported with their
  reason and the exact token and location that failed (`validation: true`), and dropped with `lenient: false`.
- **Modern CSS across browser targets**: nesting, `if()`, vendor prefixes, custom media queries and HDR colors can be lowered for browsers
  that do not support them yet. Mixins and custom functions are experimental. Transform functions are minified too.
- **Custom transforms on a typed AST**: visitors and plugins receive typed nodes and tokens, to read, change, add or
  remove them. In `ParseMode.WHITE_SPACE`, they receive raw nodes instead, unless the `Features.PARSE_*` flags are set.
- **Tailor parse speed to fit your needs**: three [parsing modes](#parsing-modes), default (the smallest output), fast
  (about 2x faster) and white space only (about 9x faster).
- **Built for tooling**: no runtime dependencies, ESM and TypeScript types. In the N-API and WebAssembly builds,
  visitors and walkers run close to the speed of the TypeScript library.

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
| [`@tbela99/rust-css-parser-napi`](https://tbela99.github.io/css-parser/docs/documents/Guide.Native_build_%28N-API%29.html) | Node.js on macOS, Linux and Windows | up to 2.5x faster |
| [`@tbela99/rust-css-parser-wasm`](https://tbela99.github.io/css-parser/docs/documents/Guide.WebAssembly_build.html) | Node.js and the browsers, 1 MB gzipped | up to 2.1x faster |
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

## Parsing modes

The `mode` option trades the size of the output for speed:

| Mode | Output | Speed |
|------|--------|------:|
| `ParseMode.WHITE_SPACE` | the comments and the whitespace are removed, the values, the selectors and the preludes are raw | about 9x |
| `ParseMode.FAST` | the inexpensive minifications only: the AST is not minified, the rules are not merged | about 2x |
| `ParseMode.DEFAULT` | validated with `validation: true` and minified: the smallest output | 1x |

```javascript
import { transformSync, ParseMode } from "@tbela99/css-parser";

const result = transformSync(css, { mode: ParseMode.WHITE_SPACE });
```

In `ParseMode.WHITE_SPACE`, a visitor does not parse anything: its handlers receive the raw nodes and the raw tokens (a
raw value is one `Literal` token). `validateSyntax(arena, id)` parses a raw node on demand. The parse features parse a
part into tokens, without validation: `Features.PARSE_AT_RULE_PRELUDES`, `Features.PARSE_SELECTORS`,
`Features.PARSE_VALUES` and `Features.PARSE_CUSTOM_PROPERTIES`. They are not part of `Features.DEFAULT` nor
`Features.ALL`, and only `ParseMode.WHITE_SPACE` reads them:

```javascript
import { transformSync, Features, ParseMode } from "@tbela99/css-parser";

// the values are parsed, the selectors, the preludes and the custom properties stay raw
transformSync(css, { mode: ParseMode.WHITE_SPACE, features: Features.DEFAULT | Features.PARSE_VALUES });
```

`ParseMode.WHITE_SPACE` does not resolve the imports. See
[Parsing modes](https://tbela99.github.io/css-parser/docs/documents/Guide.Performance.html#parsing-modes) for what
each mode does.

## Features

- **Parse and validate**: fault-tolerant [CSS Syntax Level 3](https://www.w3.org/TR/css-syntax-3/) parsing from
  strings, bytes, files, URLs or streams. Validate declarations, values, selectors and at-rules, with lenient mode and
  source maps.
- **Match syntaxes**: test values, declarations, selectors and at-rules against the CSS syntaxes with `matchSyntax()`,
  `isType()`, `matchDeclaration()`, `matchSelector()` and `matchAtRule()`, trace which syntaxes matched each
  declaration, revalidate the declarations, rules and at-rules that a visitor changed with `validateSyntax()`,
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
- **Choose a runtime**: use the TypeScript build, the native N-API build or the WebAssembly build with the same API,
  or the Rust crate.

## Benchmark

The 12 stylesheets of the [benchmark](https://tbela99.github.io/css-parser/benchmark/index.html) (3 MB), total of the
median times, from the fastest to the slowest (Apple M2, Node.js 27):

| Library | Build, mode | Time | Output vs lightningcss |
|---------|-------------|-----:|-----------------------:|
| **css-parser** | N-API, white space only | **13.1 ms** | +3.9% |
| yuku-css | | 13.5 ms | +5.6% |
| **css-parser** | TypeScript, white space only | **31.5 ms** | +3.9% |
| lightningcss | | 57.3 ms | |
| **css-parser** | N-API, fast mode | **60.2 ms** | **-4.2%** |
| esbuild | | 109.7 ms | +4.9% |
| css-tree | | 124.4 ms | +5.6% |
| **css-parser** | N-API, default | **129.1 ms** | **-11.3%** |
| **css-parser** | TypeScript, fast mode | **146.3 ms** | **-4.2%** |
| **css-parser** | TypeScript, default | **284.5 ms** | **-11.3%** |

The TypeScript library removes the whitespace 1.8 times faster than lightningcss. The default output is the smallest of the benchmarked tools (lightningcss, esbuild,
cssnano, csso, clean-css, css-tree, yuku-css).

See [Performance](https://tbela99.github.io/css-parser/docs/documents/Guide.Performance.html) for the WebAssembly build.

## Large files handling

The library handles stylesheets of tens of megabytes: the N-API build minifies a 23.5 MB stylesheet in 1.27 s
(-62.1%), and removes its whitespace in 72 ms. Pass the CSS as UTF-8 bytes (tokenized without copy or decoding), and
call `result.arena.dispose()` once the result is read, see
[Arena memory](https://tbela99.github.io/css-parser/docs/documents/Guide.Arena_Memory.html) and the
[large files benchmark](https://tbela99.github.io/css-parser/benchmark/results/benchmark.html#large).

## FAQ

**Which parsing mode should I use?**

`ParseMode.DEFAULT` for the smallest output. `ParseMode.FAST` when speed matters more than the size: the duplicate
declarations are still removed. `ParseMode.WHITE_SPACE` to remove the comments and the whitespace only, the fastest.
`ParseMode.FAST` replaces the deprecated `fastMode: true`.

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
