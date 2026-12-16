---
title: Performance
description: "CSS-Parser performance: the TypeScript, N-API and WebAssembly builds, minification versus speed, and benchmarks against lightningcss and esbuild."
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
| tailwind.css | 2.3 MB | 77.7 ms (2.3x) | 96.6 ms (1.8x) | 178.1 ms |
| bootstrap-5.css | 201 KB | 12.1 ms (1.9x) | 15.3 ms (1.5x) | 23.3 ms |
| bootstrap-4.css | 195 KB | 12.3 ms (1.9x) | 15.7 ms (1.5x) | 23.9 ms |
| animate.css | 93 KB | 5.1 ms (1.7x) | 6.2 ms (1.4x) | 8.6 ms |
| font-awesome-all.css | 71 KB | 2.6 ms (2.3x) | 3.0 ms (2.0x) | 5.9 ms |
| normalize.css | 6 KB | 0.2 ms (1.6x) | 0.3 ms (1.4x) | 0.4 ms |

The N-API build is the fastest on every file, up to 2.3 times faster than the TypeScript library. The WebAssembly build
is up to 2 times faster than the TypeScript library.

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
| Time                  | 101.31 ms          | 178.08 ms                 |
| Size reduction        | -26.4%             | -31.8%                    |

## Compared with lightningcss and esbuild

The 12 files of the [benchmark](https://tbela99.github.io/css-parser/benchmark/index.html) (3.0 MB), total of the
median times and of the output sizes:

| Library | Time | Output | Output vs lightningcss |
|---------|-----:|-------:|-----------------------:|
| lightningcss | 54.9 ms | 2370 KB |  |
| N-API, fastMode | 55.8 ms | 2270 KB | -4.2% |
| WebAssembly, fastMode | 69.7 ms | 2270 KB | -4.2% |
| esbuild | 106.2 ms | 2487 KB | +4.9% |
| N-API, default settings | 120.6 ms | 2103 KB | **-11.3%** |
| TypeScript, fastMode | 139.9 ms | 2270 KB | -4.2% |
| WebAssembly, default settings | 149.8 ms | 2103 KB | **-11.3%** |
| TypeScript, default settings | 260.3 ms | 2103 KB | **-11.3%** |

- With the default settings, the output is 11.3% smaller than lightningcss. Lightningcss is about 2.2 times faster
  than the N-API build.
- With `fastMode`, the N-API build is about as fast as lightningcss (within 2%), and its output is 4.2% smaller. It is
  8.7% smaller than the output of esbuild.

------
[← Rust crate](./rust.md) | [Usage →](./usage.md)
