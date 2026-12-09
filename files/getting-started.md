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
- **Safe with modern syntax**: the nested rules are flattened or kept, never dropped.
- **Built for tooling**: the AST is stored in a compact arena that moves to a worker without a copy. Zero
  dependencies, ESM, with TypeScript types.

## Features

- **Parsing**: from a string, UTF-8 bytes (tokenized without copy or decoding), a file, a URL or a stream, with
  `@import` flattening and [source maps](./sourcemap.md)
- **Minification**: math functions (`calc()`, `clamp()`, `min()`...), 77 shorthands, transform functions, colors,
  gradients, duplicate declarations, selectors (`:is()`), rule merging and automatic CSS nesting, see
  [Minification](./minification.md)
- **Colors**: `color()`, `lab()`, `lch()`, `oklab()`, `oklch()`, relative colors, `color-mix()`, `light-dark()`, system
  colors and the HDR colors of CSS Color HDR 1, converted between every supported color space, see
  [Colors](./colors.md)
- **Syntax lowering**: nesting, `if()`, vendor prefixes, HDR color fallbacks, CSS variables inlining, mixins and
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
| [`@tbela99/rust-css-parser-napi`](./native.md) | Node.js on macOS, Linux and Windows | up to 2.1x faster |
| [`@tbela99/rust-css-parser-wasm`](./wasm.md) | Node.js and the browsers, 865 KB gzipped | up to 1.9x faster |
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

The CommonJS entry point was removed in 2.0.0: use `import()` in a CommonJS module, see [Migration](./migration.md).

## From the browser

As an ES module:

```html
<script type="module">
    import { transformSync } from "https://unpkg.com/@tbela99/css-parser@2.5.0/web";

    console.log(transformSync(".a { color: #ff0000; width: calc(100px + 20px) }").code); // .a{color:red;width:120px}
</script>
```

As a UMD script, the library is the global `CSSParser`:

```html
<script src="https://unpkg.com/@tbela99/css-parser@2.5.0/dist/index-umd-web.js"></script>
<script>
    console.log(CSSParser.transformSync(".a { color: #ff0000; width: calc(100px + 20px) }").code);
</script>
```

Next: [Usage](./usage.md).

------
[← Index](./index.md) | [Native build →](./native.md)
