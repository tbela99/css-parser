---
title: Performance
description: "CSS-Parser performance: the TypeScript, N-API and WebAssembly builds, minification versus speed, walkers and visitors, and benchmarks against lightningcss and esbuild."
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

The measures below are the median of several runs of `transformSync()`, on an Apple M2 with Node.js 27: the results
depend on the machine.

## The three builds

Time to minify with the default settings. The output of the three builds is identical byte for byte.

| File | Size | N-API | WebAssembly | TypeScript |
|------|-----:|------:|------------:|-----------:|
| tailwind.css | 2.3 MB | 81.2 ms (2.2x) | 104.2 ms (1.7x) | 178.5 ms |
| tailwind.css, `fastMode` | 2.3 MB | 40.0 ms (2.4x) | 50.4 ms (1.9x) | 95.2 ms |
| bootstrap-5.css | 201 KB | 13.0 ms (2.1x) | 19.1 ms (1.4x) | 27.1 ms |
| bootstrap-4.css | 195 KB | 13.1 ms (1.9x) | 20.3 ms (1.2x) | 25.3 ms |
| animate.css | 93 KB | 5.3 ms (1.7x) | 7.8 ms (1.1x) | 8.9 ms |
| font-awesome-all.css | 71 KB | 2.7 ms (2.3x) | 4.8 ms (1.3x) | 6.2 ms |
| normalize.css | 6 KB | 0.3 ms (1.7x) | 0.6 ms (0.7x) | 0.4 ms |

The N-API build is the fastest on every file, up to 2.4 times faster than the TypeScript library. The WebAssembly build
is up to 1.9 times faster than the TypeScript library on large files. On small files, the cost of a call to WebAssembly
is larger than the time saved.

## Minification vs execution speed

The default settings apply the safe [minifications](./minification.md); the others are opt-in
(`Features.INLINE_CSS_VARIABLES`, `Features.REMOVE_PREFIXES`, `Features.MIXINS`, ..., see [Features](./syntax-lowering.md)). The fast mode does not minify the ast: the duplicate
declarations of a rule are dropped while it is parsed, the rules are not merged and
the values are minified when they are rendered. The output is larger, the
minification is faster. See
[Minification performance vs execution speed](./usage.md#minification-performance-vs-execution-speed).

```javascript
const result = transformSync(css, {fastMode: true});
```

`fastMode: true` sets these options, an option given explicitly takes precedence (`{fastMode: true, minify: true}`
minifies the ast):

```javascript
{
    // the ast is not minified
    minify: false,
    // the rules are not merged
    mergeRules: MergeRulesEnum.None,
}
```

tailwind.css, TypeScript library:

| File:  tailwind.css   | fastMode           | Default settings          |
| --------------------- | ------------------ | ------------------------- |
| Size: 2,380,419 bytes | 1,750,957 bytes    | 1,623,885 bytes           |
| Time                  | 95.18 ms           | 178.48 ms                 |
| Size reduction        | -26.4%             | -31.8%                    |

## Compared with lightningcss and esbuild

The 12 files of the [benchmark](https://tbela99.github.io/css-parser/benchmark/index.html) (3.0 MB), total of the
median times and of the output sizes:

| Library | Time | Output | Output vs lightningcss |
|---------|-----:|-------:|-----------------------:|
| lightningcss | 57.9 ms | 2370 KB |  |
| N-API, fastMode | 57.8 ms | 2270 KB | -4.2% |
| WebAssembly, fastMode | 75.1 ms | 2270 KB | -4.2% |
| esbuild | 112.2 ms | 2487 KB | +4.9% |
| N-API, default settings | 129.9 ms | 2103 KB | **-11.3%** |
| TypeScript, fastMode | 141.3 ms | 2270 KB | -4.2% |
| WebAssembly, default settings | 158.2 ms | 2103 KB | **-11.3%** |
| TypeScript, default settings | 278.5 ms | 2103 KB | **-11.3%** |

- With the default settings, the output is 11.3% smaller than lightningcss. Lightningcss is about 2.2 times faster
  than the N-API build.
- With `fastMode`, the N-API build is about as fast as lightningcss (within 2%), and its output is 4.2% smaller. It is
  8.7% smaller than the output of esbuild.

## Walkers, visitors and object views

`npm run api` in the [benchmark](https://github.com/tbela99/css-parser/tree/v2.6.0/benchmark) folder measures the
callbacks of the three builds with tailwind 2.0.4 (3.6 MB, 94,000 nodes). The times are medians.

The walkers of the Rust builds read the columns of the arena in JavaScript: Rust is not called for every node. The
visitors receive the node ids as numbers: their arguments and their results are not encoded.

### Walkers

The ast of `parseSync()` is walked:

| Walker | TypeScript | N-API | WebAssembly |
|--------|-----------:|------:|------------:|
| `walk()` | 0.6 ms | 0.9 ms | 0.9 ms |
| `walk()`, read the type of the nodes | 0.6 ms | 1.5 ms | 1.7 ms |
| `walk({attributes: true})` | 3.5 ms | 6.9 ms | 6.6 ms |
| `walk()`, empty filter | 0.7 ms | 0.9 ms | 1.3 ms |
| `walk()`, filter that ignores the declarations | 1.0 ms | 1.5 ms | 1.6 ms |
| `walkValues()` of every declaration | 5.4 ms | 6.2 ms | 6.6 ms |
| `walkValues()` of every declaration, empty filter | 6.4 ms | 6.2 ms | 6.6 ms |
| `walkValues()` of every declaration, type filter | 5.5 ms | 8.4 ms | 8.9 ms |

### Visitors

Time of `parseSync()` with a visitor, and the time added by the visitor:

| Visitor | TypeScript | N-API | WebAssembly |
|---------|-----------:|------:|------------:|
| no visitor | 259.9 ms | 121.4 ms | 147.4 ms |
| `Declaration`, empty handler | 273.9 ms (+14.0) | 127.3 ms (+5.9) | 150.8 ms (+3.4) |
| `Declaration`, handler of one property: `{Declaration: {color() {}}}` | 275.3 ms (+15.4) | 123.2 ms (+1.8) | 149.5 ms (+2.2) |
| `Declaration`, read the name | 275.0 ms (+15.1) | 132.6 ms (+11.2) | 158.5 ms (+11.1) |
| `Declaration`, update the flags | 274.6 ms (+14.7) | 127.9 ms (+6.5) | 151.1 ms (+3.8) |
| `Declaration`, return the node | 274.0 ms (+14.1) | 128.2 ms (+6.8) | 151.8 ms (+4.4) |
| `Rule`, read the selector | 275.0 ms (+15.1) | 128.1 ms (+6.7) | 160.3 ms (+12.9) |
| `ColorTokenType`, empty handler | 285.1 ms (+25.2) | 126.2 ms (+4.8) | 152.2 ms (+4.8) |
| `All`, every node and token | 306.8 ms (+46.9) | 159.2 ms (+37.8) | 166.7 ms (+19.3) |
| `AtRule`, replace a node | 274.3 ms (+14.4) | 121.9 ms (+0.5) | 148.8 ms (+1.4) |

With the Rust builds, a handler that reads only numbers (ids, flags) costs less than a handler that reads strings
(`getName()`, `getSelector()`): the strings are copied from Rust to JavaScript.

### Object views and plain objects

| Object | TypeScript | N-API | WebAssembly |
|--------|-----------:|------:|------------:|
| `toObject()`, read the name of every declaration | 1.6 ms | 5.6 ms | 8.6 ms |
| `toObject()`, read the selector of every rule | 0.5 ms | 3.4 ms | 10.4 ms |
| `toPlainObject()` of every declaration | 12.3 ms | 27.8 ms | 29.6 ms |
| `toPlainObject()` of every rule | 18.9 ms | 55.0 ms | 59.1 ms |
| `toPlainObject()` of the stylesheet | 32.8 ms | 64.2 ms | 69.0 ms |

The TypeScript library is faster here: its objects read the arena directly, the objects of the Rust builds read their
strings from Rust.

------
[← Rust crate](./rust.md) | [Usage →](./usage.md)
