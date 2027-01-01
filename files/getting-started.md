---
title: Getting started
description: "Install CSS-Parser from NPM or JSR and use it from Node.js, Bun, Deno or the browser, as an ES module or a UMD module."
group: Documents
category: Guides
---

## Getting started

CSS-Parser parses, validates, minifies and transforms CSS in Node.js, Bun, Deno and the browser, with no dependencies.
It follows [CSS Syntax Level 3](https://www.w3.org/TR/css-syntax-3/), validates with the W3C CSS definitions
([@webref/css](https://github.com/w3c/webref/tree/main/packages/css)), and produces the smallest output of the
[benchmark](https://tbela99.github.io/css-parser/benchmark/index.html). Try it in the
[playground](https://tbela99.github.io/css-parser/playground/).

## Why CSS-Parser

- **Smaller output**: on the 12 stylesheets of the
  [benchmark](https://tbela99.github.io/css-parser/benchmark/index.html), the output is 11.3% smaller than
  lightningcss and 15.4% smaller than esbuild.
- **As fast as lightningcss when speed matters**: in fast mode (`mode: ParseMode.FAST`), the native build processes the benchmark in 57.9 ms,
  lightningcss in 55.9 ms and esbuild in 112.5 ms. Its output is 4.2% smaller than lightningcss.
- **Complete color support**: CSS Color 4 and 5 (`oklch()`, `lab()`, `color()`, `color-mix()`, relative
  colors, `light-dark()`), and the HDR colors of CSS Color HDR 1, converted without loss and lowered with a
  fallback.
- **Standards-based validation**: the declarations are checked against the W3C definitions
  ([@webref/css](https://github.com/w3c/webref/tree/main/packages/css)), the invalid ones are reported with their
  reason and the exact token and location that failed (`validation: true`), and dropped with `lenient: false`.
- **Modern CSS for every browser**: nesting, `if()`, mixins and custom functions, vendor prefixes, custom media queries and HDR colors are
  lowered for the browsers that do not support them yet. The transform functions are minified too.
- **Custom transforms on a typed AST**: visitors and plugins receive typed nodes and tokens, to read, change, add or
  remove them.
- **Built for tooling**: no runtime dependencies, ESM and TypeScript types.

## Parsing modes

The `mode` option trades the size of the output for speed. tailwind.css (2,380,419 bytes), TypeScript build:

| Mode | Output | Time | Size |
|------|--------|-----:|-----:|
| `ParseMode.DEFAULT` | validated with `validation: true` and minified: the smallest output | 179.7 ms | 1,623,595 bytes |
| `ParseMode.FAST` | the inexpensive minifications only: the AST is not minified, the rules are not merged | 93.6 ms (1.9x) | 1,750,957 bytes |
| `ParseMode.WHITE_SPACE` | the comments and the whitespace are removed: the selectors, the preludes and the values are not parsed, nothing is minified | 15.1 ms (12x) | 1,974,837 bytes |

```ts
import {transformSync, ParseMode} from '@tbela99/css-parser';

// the fastest: the whitespace and the comments are removed
const result = transformSync(css, {mode: ParseMode.WHITE_SPACE});
```

`ParseMode.DEFAULT` is used when `mode` is not set. See [Parsing modes](./performance.md#parsing-modes) for the
details of each mode.

## Large files

The library handles stylesheets of tens of megabytes. On `larger.css.txt` (23.5 MB) and `full.css.txt` (3.2 MB),
median time of `transformSync()` (Apple M2, Node.js 27):

| Build | larger.css.txt | fast mode | white space only | full.css.txt | fast mode | white space only |
|-------|---------------:|----------:|-----------------:|-------------:|----------:|-----------------:|
| N-API | 1,286 ms | 552 ms | 76 ms | 124 ms | 61 ms | 9.4 ms |
| WebAssembly | 1,697 ms | 698 ms | 97 ms | 155 ms | 75 ms | 12.2 ms |
| TypeScript | 2,197 ms | 1,175 ms | 137 ms | 303 ms | 141 ms | 20.5 ms |

The default settings shrink `larger.css.txt` to 8.9 MB (-62.1%) and `full.css.txt` by 14.1%. `ParseMode.FAST` halves
the time, with a smaller reduction: 0.8% on `larger.css.txt` and 11.6% on `full.css.txt`. `ParseMode.WHITE_SPACE` is 13
to 17 times faster than the default settings: it removes the whitespace and the comments only, and shrinks
`full.css.txt` by 9.0% (`larger.css.txt` is already minified).

For large files, prefer the N-API build and pass the CSS as UTF-8 bytes (tokenized without copy or decoding). In the
N-API and WebAssembly builds, call `result.arena.dispose()` once the result is read: the Rust memory is released at
once instead of when the garbage collector runs. See
[Arena memory](https://tbela99.github.io/css-parser/docs/documents/Guide.Arena_Memory.html) and the
[large files benchmark](https://tbela99.github.io/css-parser/benchmark/results/benchmark.html#large).

## Features

- **Parsing**: from a string, UTF-8 bytes (tokenized without copy or decoding), a file, a URL or a stream, with
  `@import` flattening and [source maps](./sourcemap.md)
- **Parsing modes**: the smallest output by default, a fast mode (about 2 times faster), and a white space only mode
  (about 11 times faster) that removes the comments and the whitespace without parsing the values. See
  [Parsing modes](#parsing-modes)
- **Syntax matcher**: `matchSyntax()`, `isType()`, `matchDeclaration()`, `matchSelector()` and `matchAtRule()` test
  values, declarations, selectors and at-rules against the CSS syntaxes, `Features.TRACE_VALIDATION` traces the
  syntaxes that matched each declaration, `validateSyntax()` revalidates a declaration, a rule or an at-rule that
  a visitor changed, and `addUserSyntax()` and `defineMediaFeature()` augment the syntaxes and the media features with
  your own, see [Syntax Matcher](./syntax.md)
- **Minification**: math functions (`calc()`, `clamp()`, `min()`...), 77 shorthands, transform functions, colors,
  gradients, duplicate declarations, selectors (`:is()`), rule merging and automatic CSS nesting, see
  [Minification](./minification.md)
- **Colors**: `color()`, `lab()`, `lch()`, `oklab()`, `oklch()`, relative colors, `color-mix()`, `light-dark()`, system
  colors and the HDR colors of CSS Color HDR 1, converted between every supported color space, see
  [Colors](./colors.md)
- **Syntax lowering**: nesting, `if()`, vendor prefixes, HDR color fallbacks, CSS variables inlining, mixins, custom media queries and
  custom functions (experimental), see [Syntax Lowering](./syntax-lowering.md)
- **CSS modules**: scoped names, `composes`, `@value`, ICSS, see [CSS Modules](./css-module.md)
- **AST tooling**: visitors, plugins, traversal and search, an arena API, see [Custom Transform](./transform.md)

## Installation

```shell
$ npm install @tbela99/css-parser
$ deno add @tbela99/css-parser
```

The library is also ported to Rust, with the same API and the same output, faster. Switching build only changes the
import:

| Package | Runs in | Speed |
|---------|---------|-------|
| [`@tbela99/rust-css-parser-napi`](./native.md) | Node.js on macOS, Linux and Windows | up to 2.4x faster |
| [`@tbela99/rust-css-parser-wasm`](./wasm.md) | Node.js and the browsers, 1 MB gzipped | up to 1.9x faster |
| [`rust-css-parser`](./rust.md) | Rust (`cargo add rust-css-parser`) | |
| [`tbela99/css`](https://github.com/tbela99/css) | PHP 8.1+, native extension (`pie install tbela99/css`), experimental | |

## From Node.js, Bun or Deno

```ts
import { transformSync, ColorType } from "@tbela99/css-parser";

const result = transformSync(".a { color: #b3222280; margin-top: 0px; margin-right: 0px; margin-bottom: 0px; margin-left: 0px }", {
    convertColor: ColorType.OKLCH,
});

console.log(result.code); // .a{color:oklch(.498633 .180635 26.839386/50%);margin:0}
```

The library is an ES module with two entry points:

- `@tbela99/css-parser` (or `@tbela99/css-parser/node`) reads the files with `node:fs`
- `@tbela99/css-parser/web` reads the files with `fetch()`

## From the browser

As an ES module:

```html
<script type="module">
    import { transformSync } from "https://unpkg.com/@tbela99/css-parser@2.8.0/web";

    console.log(transformSync(".a { color: #ff0000; width: calc(100px + 20px) }").code); // .a{color:red;width:120px}
</script>
```

As a UMD script, the library is the global `CSSParser`:

```html
<script src="https://unpkg.com/@tbela99/css-parser@2.8.0/dist/index-umd-web.js"></script>
<script>
    console.log(CSSParser.transformSync(".a { color: #ff0000; width: calc(100px + 20px) }").code);
</script>
```

Next: [Usage](./usage.md).

------
[← Index](./index.md) | [Native build →](./native.md)
