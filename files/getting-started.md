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

- **The smallest output**: 11.3% smaller than lightningcss and 15.5% smaller than esbuild on the
  [benchmark](https://tbela99.github.io/css-parser/benchmark/index.html).
- **Faster when speed matters**: removing the whitespace is 4.4 times faster than lightningcss, and fast mode minifies
  about as fast as lightningcss with a 4.2% smaller output.
- **Complete color support**: CSS Color 4 and 5 (`oklch()`, `lab()`, `color()`, `color-mix()`, relative
  colors, `light-dark()`), and the HDR colors of CSS Color HDR 1, converted without loss and lowered with a
  fallback.
- **Standards-based validation**: the declarations are checked against the W3C definitions
  ([@webref/css](https://github.com/w3c/webref/tree/main/packages/css)), the invalid ones are reported with their
  reason and the exact token and location that failed (`validation: true`), and dropped with `lenient: false`.
- **Modern CSS for every browser**: nesting, `if()`, mixins and custom functions, vendor prefixes, custom media queries and HDR colors are
  lowered for the browsers that do not support them yet. The transform functions are minified too.
- **Custom transforms on a typed AST**: visitors and plugins receive typed nodes and tokens, to read, change, add or
  remove them. In `ParseMode.WHITE_SPACE`, they receive raw nodes instead, unless the `Features.PARSE_*` flags are set.
- **Built for tooling**: no runtime dependencies, ESM and TypeScript types.

## Parsing modes

The `mode` option trades the size of the output for speed:

| Mode | Output |
|------|--------|
| `ParseMode.WHITE_SPACE` | the comments and the whitespace are removed, nothing is parsed or minified |
| `ParseMode.FAST` | the inexpensive minifications only: the AST is not minified, the rules are not merged |
| `ParseMode.DEFAULT` | validated with `validation: true` and minified: the smallest output |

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

```ts
import {transformSync, ParseMode} from '@tbela99/css-parser';

// the fastest: the whitespace and the comments are removed
const result = transformSync(css, {mode: ParseMode.WHITE_SPACE});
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

`ParseMode.DEFAULT` is used when `mode` is not set. See [Parsing modes](./performance.md#parsing-modes) for the
details of each mode.

## Large files

The library handles stylesheets of tens of megabytes: the N-API build minifies a 23.5 MB stylesheet in 1.27 s
(-62.1%), and removes its whitespace in 72 ms. Pass the CSS as UTF-8 bytes (tokenized without copy or decoding), and
call `result.arena.dispose()` once the result is read, see [Arena memory](./arena.md) and the
[large files benchmark](./performance.md#large-files).

## Features

- **Parsing**: from a string, UTF-8 bytes (tokenized without copy or decoding), a file, a URL or a stream, with
  `@import` flattening and [source maps](./sourcemap.md)
- **Parsing modes**: the smallest output by default, a fast mode (about 2 times faster), and a white space only mode
  (about 9 times faster) that removes the comments and the whitespace without parsing the values. See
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
| [`@tbela99/rust-css-parser-napi`](./native.md) | Node.js on macOS, Linux and Windows | up to 2.5x faster |
| [`@tbela99/rust-css-parser-wasm`](./wasm.md) | Node.js and the browsers, 1 MB gzipped | up to 2.1x faster |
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
