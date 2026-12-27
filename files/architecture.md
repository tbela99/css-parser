---
title: Architecture
description: "How CSS-Parser works: parsing CSS into an AST, the transform steps (mixins, nesting, plugins, minification, CSS modules) and rendering."
group: Documents
category: Guides
---

# CSS parser architecture

The library works in two steps: it **parses** the CSS into a tree (the AST), then **renders** the tree back into CSS.
`transform()` runs both steps, `parse()` and `render()` run each step on its own.

```mermaid
flowchart TB
    Input(["CSS"]) --> Parse["Parse"]

    subgraph Transform["Transform the tree"]
        direction TB
        Mixins["Mixins"] --> Nesting["Nesting"]
        Nesting --> Visitors["Plugins"]
        Visitors --> Minify["Minify"]
        Minify --> Modules["CSS modules"]
    end

    Parse --> Transform
    Transform --> Render["Render<br/>HDR color fallbacks"]
    Render --> Output(["CSS"])
    Render --> SourceMap(["Source map"])
```

## Parse

The input can be a string, an `ArrayBuffer` (or a `Uint8Array`) or a `ReadableStream` (see
[Usage](./usage.md#parsing-from-a-readable-stream)). A stream is parsed while it is read: the parser waits for the next chunk when the
tokenizer reaches the end of the CSS received so far.

The tokenizer reads the bytes of an ASCII or UTF-8 input, without copy or decoding: the positions of the tokens are
byte offsets, the locations of the nodes, the columns of the errors and of the source maps, and `stats.bytesIn` are
converted to UTF-16 offsets (the offsets in a JavaScript string). The input that is not valid UTF-8, that contains
U+2028, U+2029 or U+212A, or that is mostly not ASCII, and the streams, are decoded to UTF-16 code units.

The parser reads the CSS and builds a tree of rules, at-rules and declarations. It is fault-tolerant, like a browser:
it always produces a tree. What is invalid is dropped and reported in `errors`, the rest is kept.

With `resolveImport`, the stylesheets of the `@import` rules are loaded and included in the tree.

## Transform the tree

Once the tree is built, these steps run in this order. Most of them are enabled by a flag of the `features` option.
When `features` is not set, it is `Features.DEFAULT`:
`COMPUTE_CALC_EXPRESSION | COMPUTE_SHORTHAND | COMPUTE_TRANSFORM | OPTIMIZE_SELECTORS | MINIFY_AST | REMOVE_EMPTY_RULES |
REMOVE_CHARSET | REMOVE_DUPLICATE_DECLARATIONS`.

1. **Mixins** (`Features.MIXINS`): `@apply` and the custom functions are replaced by their result (see
   [Mixins](./mixins.md) and [Custom Functions](./custom-functions.md)). Mixins are one of the seven features of the
   minifier (see step 4), but they are evaluated once, before the nesting rules are expanded: the body of a mixin is
   nested in the rule it is applied to.
2. **Nesting** (`Features.EXPAND_NESTING_RULES`): the nested rules are turned into flat rules. The `module` option
   turns this flag on.
3. **Plugins** (`visitor`): your [plugins](./plugins.md) read and change the tree
4. **Minification** (`minify`, on by default): the rules, the declarations and the values are made shorter, and the
   selectors are optimized (`Features.OPTIMIZE_SELECTORS`, on by default), see [Minification](./minification.md). The minifier has seven features. Mixins already ran at step 1, so it runs the
   six others on each node, in this order:
    - **Prefix removal** (`Features.REMOVE_PREFIXES`): the vendor prefixes are removed (see
      [Prefix Removal](./prefix-removal.md))
    - **`if()`** (`Features.EXPAND_IF_SYNTAX`): the `if()` functions are replaced by the value they select
    - **CSS variables** (`Features.INLINE_CSS_VARIABLES`): the variables are replaced by their value. The custom media
      queries (`Features.INLINE_CUSTOM_MEDIA`) are replaced in the same step
    - **`calc()`** (`Features.COMPUTE_CALC_EXPRESSION`, on by default): the math functions are computed
    - **Transforms** (`Features.COMPUTE_TRANSFORM`, on by default): the transform functions are made shorter
    - **Shorthands** (`Features.COMPUTE_SHORTHAND`, on by default): the longhand properties are merged into
      shorthands
5. **CSS modules** (`module`): the class names are made unique (see [CSS Modules](./css-module.md))

With `minify: false`, the features that run inside the minifier are skipped, even when their flag is set. Mixins and
nesting run either way, and so do the HDR color fallbacks, which are written by the [renderer](#render). When you call
the minifier on a tree yourself, it runs each of the seven features whose flag is set, mixins included.

To add a flag to the defaults, use `features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES`. To remove one, use
`features: Features.DEFAULT & ~Features.COMPUTE_SHORTHAND`. `Features.ALL` turns every flag on but
`Features.LOWER_HDR_COLORS` and `Features.KEEP_MIXINS`.

## Render

The renderer turns the tree back into CSS, minified or readable (`beautify`), with a
[source map](./sourcemap.md) if you ask for one. With `Features.LOWER_HDR_COLORS`, a converted copy is written before each
declaration that uses HDR colors (see [Colors](./colors.md)). The copy only exists in the output: it is not added to the
tree.

## The tree

The tree is stored in an [arena](./arena.md): a compact structure where each node is a number. This keeps the parser
fast and the memory usage low. You can still work with the nodes as plain objects when it is more convenient.

## Three builds

The library is available as TypeScript, as a [native addon](./native.md) for Node.js and as
[WebAssembly](./wasm.md). The native and WebAssembly builds are written in Rust, they follow the same steps and produce
the same output, faster. See [Performance](./performance.md).

------
[← Usage](./usage.md) | [Validation →](./validation.md)
