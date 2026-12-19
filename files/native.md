---
title: Native build (N-API)
description: "The native N-API build of CSS-Parser for Node.js: performance, installation from NPM or JSR, usage and differences with the TypeScript library."
group: Documents
category: Guides
---

## Native build

`@tbela99/rust-css-parser-napi` is the native build of CSS-Parser: the library ported to Rust, loaded by Node.js as an
[N-API](https://nodejs.org/api/n-api.html) addon. It has the same API as `@tbela99/css-parser` and produces the
same output, faster.

Two Rust builds are available:

| Package | Runs in | Speed |
|---------|---------|-------|
| `@tbela99/rust-css-parser-napi` | Node.js on macOS, Linux and Windows | the fastest |
| [`@tbela99/rust-css-parser-wasm`](./wasm.md) | Node.js, the browsers | faster than TypeScript, slower than N-API |

The source code is in the [rust-css-parser](https://github.com/tbela99/rust-css-parser) repository.

## Performance

The N-API build is the fastest build: up to 2.3 times faster than the TypeScript library, with the same output. See
[Performance](./performance.md) for the measures and a comparison with lightningcss and esbuild.

## Installation

### From NPM

```shell
$ npm install @tbela99/rust-css-parser-napi
```

The prebuilt addon of the platform is downloaded from the
[GitHub release](https://github.com/tbela99/rust-css-parser/releases) of the version, and verified with the checksums of
the package. The Rust toolchain is not needed.

- Requirements: Node.js 22 or later, on Linux (glibc 2.28 or later, or musl: Alpine Linux), macOS (11 or later) or
  Windows, x64 or arm64.
- The install script downloads the addon. When it did not run, the addon is downloaded the first time the package is
  imported.

#### Install scripts

npm 12 and pnpm block the install scripts by default: npm prints a warning. **No approval is needed**: the addon is
downloaded the first time the package is imported.

Approve the script when the addon must be there before the first import: the application runs without network access, or
it cannot write in `node_modules` (a container image, a read-only file system, another user).

With npm, approve it once:

```shell
$ npm install-scripts approve @tbela99/rust-css-parser-napi
```

The approval is saved in `package.json` for the installed version: the next clean installs (`npm ci`) download the
addon. Approve the package again when its version changes.

With pnpm, allow the build of the package in `pnpm-workspace.yaml`:

```yaml
allowBuilds:
  "@tbela99/rust-css-parser-napi": true
```

`node install.js` in the directory of the package downloads the addon as well.

#### Offline install, build from the sources

These environment variables are read when the addon is installed:

| Variable | Effect |
|----------|--------|
| `CSS_PARSER_NAPI_BINARY_PATH` | the path of an addon to use instead of the download (not verified) |
| `CSS_PARSER_NAPI_MIRROR` | the URL, or the directory, the addons are downloaded from (verified) |
| `CSS_PARSER_NAPI_SKIP_DOWNLOAD=1` | the addon is not downloaded |
| `CSS_PARSER_NAPI_BUILD_FROM_SOURCE=1` | the addon is built from the Rust sources of the package |

To build the addon from the sources, install the [Rust toolchain](https://rustup.rs) and run `node install.js --build`
in the directory of the package.

### From JSR

```shell
$ npx jsr add @tbela99/rust-css-parser-napi
```

JSR does not run install scripts: the addon is downloaded the first time the package is imported, or by
`node node_modules/@tbela99/rust-css-parser-napi/install.js`. With npm 12 or later, `npx jsr add` needs
`npm_config_allow_remote=all`: npm refuses the JSR tarballs, served from another host, by default.

On a platform without a prebuilt addon, use the [WebAssembly build](./wasm.md).

## Usage

Replace the name of the package in the imports: the functions, the options, the enums and the results are the same.

```javascript
import { transformSync, ColorType } from "@tbela99/rust-css-parser-napi";

const result = transformSync(`.ruler { height: 10px; background-color: orange } .hsl { color: #b3222280 }`, {
    beautify: true,
    convertColor: ColorType.SRGB,
});

console.debug(result.code);
```

The package has one entry point, for Node.js: `@tbela99/rust-css-parser-napi` (or
`@tbela99/rust-css-parser-napi/node`). It relies on node fs and fs/promises to read files, like
`@tbela99/css-parser/node`. The addon is loaded when the package is imported (top-level `await`).

## Differences with the TypeScript library

- Same API: the same exports, options and results, and the same output.
- Node.js only: there is no browser entry point (`/web`) and no UMD build.
- `result.write` is a view of memory owned by the addon: it cannot be transferred to a worker thread (`postMessage()`
  throws a `DataCloneError`). Transfer `result.write.slice()` instead, see
  [Zero copy between threads](./usage.md#zero-copy-between-threads).
- The addon is downloaded on install, or the first time the package is imported (see above).
- The AST lives in Rust memory: the nodes are views of the arena columns, read when their properties are accessed (see
  [Arena Memory](./arena.md)).
- The memory of an arena is released when the arena is garbage collected, or at once by `arena.dispose()`. The arenas
  and the results of `parse()`, `parseSync()`, `transform()` and `transformSync()` have a `[Symbol.dispose]()` method:
  declared with `using`, their arena is disposed at the end of the block. See
  [Disposing an arena](./arena.md#disposing-an-arena-n-api-and-webassembly).
- Do not mix the builds: an AST parsed by `@tbela99/rust-css-parser-napi` must be rendered and transformed by
  `@tbela99/rust-css-parser-napi`. Passed to `@tbela99/css-parser` or to `@tbela99/rust-css-parser-wasm`, it throws or
  renders an empty string.
- From Deno, use the [WebAssembly build](./wasm.md).

------
[← Getting started](./getting-started.md) | [WebAssembly →](./wasm.md)
