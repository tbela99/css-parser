---
title: Performance
description: "CSS-Parser performance: the TypeScript, N-API and WebAssembly builds, minification versus speed, large files, walkers and visitors, and benchmarks against lightningcss and esbuild."
group: Documents
category: Guides
---

## Performance

CSS-Parser is available in three builds with the same API and the same output:

- `@tbela99/css-parser`: the TypeScript library
- [`@tbela99/rust-css-parser-napi`](./native.md): the Rust port, a native addon for Node.js (macOS, Linux and Windows)
- [`@tbela99/rust-css-parser-wasm`](./wasm.md): the Rust port compiled to WebAssembly, for Node.js and the browsers

This page compares their speed, and compares them with [lightningcss](https://lightningcss.dev/) and
[esbuild](https://esbuild.github.io/). The results of all the minifiers are on the
[benchmark](https://tbela99.github.io/css-parser/benchmark/index.html) page.

The measurements below are the median of several runs of `transformSync()`, on an Apple M2 with Node.js 27: the results
depend on the machine.

## The three builds

Time to minify with the default settings. The output of the three builds is identical byte for byte.

| File | Size | N-API | WebAssembly | TypeScript |
|------|-----:|------:|------------:|-----------:|
| tailwind.css | 2.3 MB | 83.8 ms (2.1x) | 109.4 ms (1.6x) | 179.7 ms |
| tailwind.css, fast mode | 2.3 MB | 40.7 ms (2.3x) | 50.4 ms (1.9x) | 93.6 ms |
| tailwind.css, white space only | 2.3 MB | 7.5 ms (2.0x) | 9.9 ms (1.5x) | 15.1 ms |
| bootstrap-5.css | 201 KB | 13.1 ms (2.1x) | 19.2 ms (1.4x) | 27.4 ms |
| bootstrap-4.css | 195 KB | 13.3 ms (2.0x) | 20.4 ms (1.3x) | 26.3 ms |
| animate.css | 93 KB | 5.3 ms (1.7x) | 7.9 ms (1.1x) | 9.0 ms |
| font-awesome-all.css | 71 KB | 2.7 ms (2.3x) | 4.9 ms (1.3x) | 6.3 ms |
| normalize.css | 6 KB | 0.3 ms (1.6x) | 0.6 ms (0.7x) | 0.4 ms |

The N-API build is the fastest on every file, up to 2.4 times faster than the TypeScript library. The WebAssembly build
is up to 1.9 times faster than the TypeScript library on large files. On small files, the cost of a call to WebAssembly
is larger than the time saved.

## Parsing modes

The `mode` option (`ParseMode`) sets how much of the css is parsed and minified. tailwind.css (2,380,419 bytes):

| Mode | N-API | WebAssembly | TypeScript | Output |
|------|------:|------------:|-----------:|-------:|
| `ParseMode.DEFAULT` | 83.8 ms | 109.4 ms | 179.7 ms | 1,623,595 bytes (-31.8%) |
| `ParseMode.FAST` | 40.7 ms | 50.4 ms | 93.6 ms | 1,750,957 bytes (-26.4%) |
| `ParseMode.WHITE_SPACE` | 7.5 ms | 9.9 ms | 15.1 ms | 1,974,837 bytes (-17.0%) |

- `ParseMode.DEFAULT`, the default: the css is parsed, validated when `validation` is set, and minified as set by the
  other options. The output is the smallest.
- `ParseMode.FAST`: the AST is not minified, the duplicate declarations of a rule are dropped while it is parsed, the
  rules are not merged and the values are minified when they are rendered. It replaces the deprecated
  `fastMode: true`. See [Minification vs execution speed](#minification-vs-execution-speed).
- `ParseMode.WHITE_SPACE`: the css is scanned without the tokenizer. The selectors, the at-rule preludes and the values
  are not parsed: the comments are removed (kept with `removeComments: false`, the license comments with
  `preserveLicense`) and the whitespace is trimmed. The tokens are not optimized. Nothing is validated or minified,
  `render()` included (`minify`, `minifyValues` and `convertColor` are `false`). The unparsed nodes have the flags `EnumAstNodeStatus.Raw` and
  `EnumAstNodeStatus.Unvalidated`.
  - the values are parsed with a visitor or with css modules;
  - `resolveImport` is not supported: the imports are kept;
  - `@charset` requires a single space before a double quoted string, it is dropped otherwise;
  - a declaration without a value is dropped, unless it is a custom property: `--a:;` is kept;
  - `ParseMode.PARSE_VALUES` parses the values, `ParseMode.PARSE_PRELUDES_AND_SELECTORS` the selectors and the
    preludes: the css is scanned like `ParseMode.WHITE_SPACE`, only these parts are tokenized and parsed, still
    without validation or minification. Their tokens have their types (colors, functions, ...), the parsed nodes have
    the flag `EnumAstNodeStatus.Unvalidated`.

`ParseMode.SKIP_VALUES` and `ParseMode.SKIP_PRELUDES_AND_SELECTORS` skip only the values, or only the selectors and the
preludes. `ParseMode.WHITE_SPACE` is both flags. When the flags are combined, `DEFAULT` wins over the other modes and
`FAST` wins over the skip modes.

All the modes:

| Mode | Selectors and preludes | Values | Validation | Minification |
|------|------------------------|--------|:----------:|--------------|
| `DEFAULT` | parsed | parsed | yes | all |
| `FAST` | parsed | parsed | yes | the inexpensive ones |
| `WHITE_SPACE` | trimmed | trimmed | no | whitespace only |
| `SKIP_VALUES` | written as parsed | trimmed | no | whitespace only |
| `SKIP_PRELUDES_AND_SELECTORS` | trimmed | written as parsed | no | whitespace only |
| `WHITE_SPACE \| PARSE_VALUES` | trimmed | written as parsed | no | whitespace only |
| `WHITE_SPACE \| PARSE_PRELUDES_AND_SELECTORS` | written as parsed | trimmed | no | whitespace only |
| `WHITE_SPACE \| PARSE_VALUES \| PARSE_PRELUDES_AND_SELECTORS` | written as parsed | written as parsed | no | whitespace only |
| `WHITE_SPACE \| PARSE_VALUES \| PARSE_CUSTOM_PROPERTIES` | trimmed | written as parsed, custom properties included | no | whitespace only |

- trimmed: the text is not parsed, the comments and the whitespace that separates no tokens are removed. The leading
  zero of the numbers is dropped: `0.5em` is `.5em`. The declaration names are in lowercase, except the custom
  properties.
- written as parsed: the tokens are parsed (a visitor reads them) and written as they are in the source, with the
  whitespace trimmed like the trimmed text. The units, the function names and the languages of `:lang()` are
  normalized like `DEFAULT`: `1PX` is `1px`, `CALC(` is `calc(`. The names of the properties and the media features
  are kept: `grid-gap` is not renamed, `min-width` is not a range.
- the skip modes do not validate: the selectors and the at-rule preludes are kept even when they are not valid
  (`.a..b`, `@media foo bar`), also when they are parsed. An explicit `validation: true` parses and validates the css.
- a visitor does not parse the css: it reads the raw nodes, a raw value has no tokens. The values are parsed with
  `PARSE_VALUES`, the selectors and the preludes with `PARSE_PRELUDES_AND_SELECTORS`: the css is scanned like
  `WHITE_SPACE`, only the parts they name are tokenized. The raw nodes have the flags `EnumAstNodeStatus.Raw` and
  `EnumAstNodeStatus.Unvalidated`, the parsed nodes `EnumAstNodeStatus.Unvalidated`.
  `validateSyntax(arena, id)` parses a raw node on demand, in a walker or a visitor: its tokens are created and the
  `Raw` flag is removed. See [Parsing the raw nodes on demand](syntax.md#parsing-the-raw-nodes-on-demand).
- the empty rules and at-rules are removed in all the modes.
- the colors are converted only with `convertColor`. `parseColor: false` keeps the colors as they are written in all
  the modes, like `convertColor: false`.
- `PARSE_VALUES` and `PARSE_PRELUDES_AND_SELECTORS` have no effect without a skip flag.
- `PARSE_VALUES` keeps the custom properties raw, like csstree: `--a: foo(a) b` is trimmed, not tokenized.
  `PARSE_CUSTOM_PROPERTIES` parses them too. It has no effect without `PARSE_VALUES`.
- in all the modes, the whitespace before and after `)` is removed, except in the custom properties and in the
  beautified output: `url(a.png) no-repeat` is `url(a.png)no-repeat`.

```ts
import {transformSync, ParseMode} from '@tbela99/css-parser';

const result = transformSync(css, {mode: ParseMode.WHITE_SPACE});
```

## Minification vs execution speed

The default settings apply the safe [minifications](./minification.md); the others are opt-in
(`Features.INLINE_CSS_VARIABLES`, `Features.REMOVE_PREFIXES`, `Features.MIXINS`, ..., see [Features](./syntax-lowering.md)). The fast mode does not minify the ast: the duplicate
declarations of a rule are dropped while it is parsed, the rules are not merged and
the values are minified when they are rendered. The output is larger, the
minification is faster. See
[Minification performance vs execution speed](./usage.md#minification-performance-vs-execution-speed).

```javascript
const result = transformSync(css, {mode: ParseMode.FAST});
```

`mode: ParseMode.FAST` sets these options, an option given explicitly takes precedence (`{mode: ParseMode.FAST, minify: true}`
minifies the ast). It replaces the deprecated `fastMode: true`:

```javascript
{
    // the ast is not minified
    minify: false,
    // the rules are not merged
    mergeRules: MergeRulesEnum.None,
}
```

The sizes and the times of the three modes are in [Parsing modes](#parsing-modes).

## Compared with lightningcss and esbuild

The 12 files of the [benchmark](https://tbela99.github.io/css-parser/benchmark/index.html) (3.0 MB), total of the
median times and of the output sizes:

| Library | Time | Output | Output vs lightningcss |
|---------|-----:|-------:|-----------------------:|
| N-API, white space only | 11.0 ms | 2523 KB | +6.4% |
| WebAssembly, white space only | 14.0 ms | 2523 KB | +6.4% |
| yuku-css | 14.1 ms | 2503 KB | +5.6% |
| TypeScript, white space only | 25.3 ms | 2523 KB | +6.4% |
| lightningcss | 55.9 ms | 2370 KB |  |
| N-API, fast mode | 57.9 ms | 2270 KB | -4.2% |
| WebAssembly, fast mode | 73.5 ms | 2270 KB | -4.2% |
| esbuild | 112.5 ms | 2487 KB | +4.9% |
| N-API, default settings | 130.2 ms | 2103 KB | **-11.3%** |
| TypeScript, fast mode | 143.2 ms | 2270 KB | -4.2% |
| WebAssembly, default settings | 171.5 ms | 2103 KB | **-11.3%** |
| TypeScript, default settings | 286.4 ms | 2103 KB | **-11.3%** |

- With the default settings, the output is 11.3% smaller than lightningcss. Lightningcss is about 2.3 times faster
  than the N-API build.
- In fast mode, the N-API build is about as fast as lightningcss (within 4%), and its output is 4.2% smaller. It is
  8.7% smaller than the output of esbuild.
- In white space only mode, the N-API build is 5 times faster than lightningcss and 1.3 times faster than yuku-css.
  Nothing is minified: the output is 6.4% larger than lightningcss.

## Large files

`npm run large` in the [benchmark](https://github.com/tbela99/css-parser/tree/v2.8.0/benchmark) folder measures
`transformSync()` on two large stylesheets: `larger.css.txt` (23.5 MB, already minified, 389,000 nodes and 4.2 million
tokens) and `full.css.txt` (3.2 MB). The times are medians, the ratios compare with the TypeScript library.

| File | N-API | WebAssembly | TypeScript |
|------|------:|------------:|-----------:|
| larger.css.txt | 1,286 ms (1.7x) | 1,697 ms (1.3x) | 2,197 ms |
| larger.css.txt, fast mode | 552 ms (2.1x) | 698 ms (1.7x) | 1,175 ms |
| larger.css.txt, white space only | 76 ms (1.8x) | 97 ms (1.4x) | 137 ms |
| full.css.txt | 124 ms (2.4x) | 155 ms (2.0x) | 303 ms |
| full.css.txt, fast mode | 61 ms (2.3x) | 75 ms (1.9x) | 141 ms |
| full.css.txt, white space only | 9.4 ms (2.2x) | 12.2 ms (1.7x) | 20.5 ms |

The output of the three builds is identical:

| File | Size | Default settings | fast mode | white space only |
|------|-----:|-----------------:|----------:|-----------------:|
| larger.css.txt | 23,550,944 bytes | 8,924,498 bytes (-62.1%) | 23,358,897 bytes (-0.8%) | 23,550,350 bytes (0.0%) |
| full.css.txt | 3,249,629 bytes | 2,789,887 bytes (-14.1%) | 2,873,576 bytes (-11.6%) | 2,957,541 bytes (-9.0%) |

Fast mode halves the time. `larger.css.txt` is already minified: its reduction comes from the minification of the
ast (merged and duplicate rules), which fast mode does not do. White space only mode is 13 to 17 times faster than the
default settings: it removes the whitespace and the comments only.

`npm run large` then runs the walkers and the visitors of `npm run api` on the same files. On `larger.css.txt`, the
ast of `parseSync()` is walked:

| Walker | TypeScript | N-API | WebAssembly |
|--------|-----------:|------:|------------:|
| `walk()` | 3.0 ms | 3.7 ms | 3.8 ms |
| `walk()`, read the type of the nodes | 3.3 ms | 7.2 ms | 7.5 ms |
| `walk({attributes: true})` | 9.6 ms | 17.2 ms | 18.1 ms |
| `walkValues()` of every declaration | 14.9 ms | 17.3 ms | 17.3 ms |

Time of `parseSync()` with a visitor:

| Visitor | TypeScript | N-API | WebAssembly |
|---------|-----------:|------:|------------:|
| no visitor | 2,199 ms | 1,293 ms | 1,710 ms |
| `Declaration`, compare the name (`stringEquals()`) | 2,265 ms | 1,294 ms | 1,654 ms |
| `All`, every node and token | 2,367 ms | 1,351 ms | 1,781 ms |
| `Rule`, append a declaration parsed with `parseDeclarations()` | 10,008 ms | 16,309 ms | 18,658 ms |
| `Rule`, append a clone of a declaration parsed once | 2,509 ms | 1,534 ms | 1,987 ms |

On a large file, a handler that reads or compares a name is lost in the time of the parse. A handler that parses css
is not: parse the css once, out of the visitor, and append a clone of the result.

For large files:

- prefer the N-API build, then the WebAssembly build
- pass the css as UTF-8 bytes (a `Uint8Array` or a `Buffer`): the bytes are tokenized without copy or decoding
- with the N-API and WebAssembly builds, call `result.arena.dispose()` once the result is read, or declare the result
  with `using`: the memory of the arena is released at once instead of when the garbage collector runs, see
  [Arena memory](./arena.md#disposing-an-arena-n-api-and-webassembly)
- the results of all the builds are on the
  [large files benchmark](https://tbela99.github.io/css-parser/benchmark/results/benchmark.html#large)

## Walkers, visitors and object views

`npm run api` in the [benchmark](https://github.com/tbela99/css-parser/tree/v2.8.0/benchmark) folder measures the
callbacks of the three builds with tailwind 2.0.4 (3.6 MB, 94,000 nodes). The times are medians.

The walkers of the Rust builds read the columns of the arena in JavaScript: Rust is not called for every node. The
visitors receive the node ids as numbers: their arguments and their results are not encoded.

### Walkers

The ast of `parseSync()` is walked:

| Walker | TypeScript | N-API | WebAssembly |
|--------|-----------:|------:|------------:|
| `walk()` | 0.6 ms | 0.8 ms | 0.9 ms |
| `walk()`, read the type of the nodes | 0.6 ms | 1.5 ms | 1.7 ms |
| `walk({attributes: true})` | 3.5 ms | 6.0 ms | 6.6 ms |
| `walk()`, empty filter | 0.7 ms | 1.2 ms | 1.2 ms |
| `walk()`, filter that ignores the declarations | 1.0 ms | 1.5 ms | 1.6 ms |
| `walkValues()` of every declaration | 5.4 ms | 6.2 ms | 6.6 ms |
| `walkValues()` of every declaration, empty filter | 6.4 ms | 6.3 ms | 6.6 ms |
| `walkValues()` of every declaration, type filter | 5.5 ms | 7.3 ms | 7.9 ms |

### Visitors

Time of `parseSync()` with a visitor, and the time added by the visitor:

| Visitor | TypeScript | N-API | WebAssembly |
|---------|-----------:|------:|------------:|
| no visitor | 259.7 ms | 122.5 ms | 147.9 ms |
| `Declaration`, empty handler | 275.0 ms (+15.3) | 130.2 ms (+7.7) | 150.3 ms (+2.5) |
| `Declaration`, handler of one property: `{Declaration: {color() {}}}` | 276.4 ms (+16.7) | 124.6 ms (+2.1) | 149.7 ms (+1.8) |
| `Declaration`, read the name | 275.7 ms (+16.0) | 134.1 ms (+11.6) | 158.2 ms (+10.3) |
| `Declaration`, update the flags | 275.6 ms (+16.0) | 129.8 ms (+7.4) | 151.6 ms (+3.7) |
| `Declaration`, return the node | 275.9 ms (+16.2) | 129.6 ms (+7.1) | 150.9 ms (+3.0) |
| `Rule`, read the selector | 274.7 ms (+15.0) | 130.4 ms (+7.9) | 159.8 ms (+12.0) |
| `ColorTokenType`, empty handler | 288.2 ms (+28.5) | 127.5 ms (+5.0) | 152.5 ms (+4.6) |
| `All`, every node and token | 308.3 ms (+48.6) | 160.7 ms (+38.2) | 166.8 ms (+18.9) |
| `function visitor() {}`, every node and token | 310.5 ms (+50.8) | 160.5 ms (+38.0) | 166.3 ms (+18.4) |
| `Value`, every token of the values | 300.7 ms (+41.0) | 150.3 ms (+27.8) | 162.5 ms (+14.6) |
| `AtRule`, replace a node | 274.3 ms (+14.6) | 121.5 ms (-1.0) | 148.5 ms (+0.7) |

With the Rust builds, a handler that reads only numbers (ids, flags) costs less than a handler that reads strings
(`getName()`, `getSelector()`): the strings are copied from Rust to JavaScript. To test a name, compare it instead
(`arena.stringEquals(arena.name[id], "color")`): the comparison reads views of the Rust memory and creates no string
(see [Comparing strings without creating them](./arena.md#comparing-strings-without-creating-them)).

### Avoid allocation in walkers and visitors

This applies to every build. A string read in a handler (`getName()`, `getValue()`, `getSelector()`,
`toObject().nam`) is created from the string table of the arena the first time it is read, and with the Rust builds it
is also copied from Rust. The string helpers of the arena compare the strings without creating them: the TypeScript
library reads its string table, the Rust builds read zero-copy views of the Rust string table.

A `Declaration` visitor that tests if the name of each declaration is `color`, on tailwind (3.6 MB). The times are
the times the handler adds to `parseSync()`:

| Test of the name | N-API | WebAssembly |
|------------------|------:|------------:|
| `arena.stringEquals(arena.name[id], "color")`: no string is created | +8.0 ms | +2.5 ms |
| `arena.getName(id) === "color"`: a string is created for each name | +12.2 ms | +10.5 ms |

The same test in a walker, `arena.stringEquals()` on every declaration, adds 2.4 ms with N-API and 0.9 ms with
WebAssembly. Renaming `color` with `arena.setNameString()` adds:

| Rename of `color` | N-API | WebAssembly |
|-------------------|------:|------------:|
| in a visitor | +11.9 ms | +8.8 ms |
| in a walker | +4.8 ms | +3.6 ms |

Without the views, each comparison was a call into Rust: about 25 ms on this file, 4 times slower with N-API and 10
times slower with WebAssembly.

#### Clone the nodes instead of parsing them again

To add the same nodes to many rules, parse the css once and clone the nodes, rather than parsing it in each call of the
handler. On tailwind, a `Rule` visitor that appends `width: 3px` to every rule:

| Append a declaration to every rule | TypeScript | N-API | WebAssembly |
|------------------------------------|-----------:|------:|------------:|
| no visitor | 249 ms | 115 ms | 143 ms |
| `parseDeclarations()` in every call | 904 ms | 1,130 ms | 1,258 ms |
| parsed once, `arena.clone(node, true)` in every call | 349 ms | 177 ms | 215 ms |

```ts
import {parseSync, parseDeclarations} from '@tbela99/css-parser';

let template = null;

parseSync(css, {
    visitor: {
        Rule(arena, id) {
            // parsed once per arena, the nodes belong to the arena of the visitor
            template ??= parseDeclarations(arena, 'width: 3px').nodes;
            // a deep copy: the declaration and its values
            arena.appendChildren(id, ...template.map((node) => arena.clone(node, true)));
        }
    }
});
```

`arena.clone(node, true)` copies the node with its values and its children. On the other hand, `arena.cloneNode(id)`
copies only the node itself (its type, its name, its flags and its location): a declaration copied with `cloneNode()`
has no value. On `larger.css.txt`, cloning is 4 to 11 times faster than parsing (see [Large files](#large-files)).

#### Create fewer strings


- filter by name in the visitor key (`{Declaration: {color(arena, id) {}}}`) rather than testing the name in the handler:
  the handler is called only for the matching declarations
- compare with `stringEquals()`, `stringEqualsIgnoreCase()`, `equalsIgnoreCase()`, `stringStartsWith()` and
  `startsWith()`. read a character with `stringCodeAt()` or `stringIndexOf()`, and the length with `stringLength()`
- read a string (`getName()`, `resolveString()`) only when the string itself is needed
- intern a new name once, out of the handler, then set the id: `const id = arena.internString("background")`, and
  `arena.setName(node, id)` in the handler. `setNameString()` interns the string on every call
- prefer the arena methods (`arena.getType()`, `arena.name[id]`, `arena.firstChild[id]`, ...) to the object views:
  `toObject()` and `toPlainObject()` create an object for every node, and `toPlainObject()` creates its strings

### Object views and plain objects

| Object | TypeScript | N-API | WebAssembly |
|--------|-----------:|------:|------------:|
| `toObject()`, read the name of every declaration | 1.5 ms | 2.4 ms | 2.4 ms |
| `toObject()`, read the selector of every rule | 0.5 ms | 1.3 ms | 1.4 ms |
| `toPlainObject()` of every declaration | 12.1 ms | 14.0 ms | 14.6 ms |
| `toPlainObject()` of every rule | 18.4 ms | 27.2 ms | 28.9 ms |
| `toPlainObject()` of the stylesheet | 35.0 ms | 40.8 ms | 47.4 ms |

With the Rust builds, `toObject()` and `toPlainObject()` run in JavaScript: they read the columns of the arena and
their strings from the string views, without copying them from Rust. Rust is called only for the locations of a UTF-8
css that has non-ASCII characters and for the errors and the selectors kept by the minifier (`raw`, `optimized`).
`toPlainObject()` is about twice as fast as when it was built by Rust and copied to JavaScript.

------
[← Rust crate](./rust.md) | [Usage →](./usage.md)
