---
title: Minification
description: "CSS minification with CSS-Parser: values, colors, math functions, shorthands, transforms, CSS variables, rule merging, selectors and nesting."
group: Documents
category: Guides
---

## Minification

Minification is on by default. It makes the tree and the generated CSS shorter. Turn it off with `{minify: false}`.
The flags of the `features` option turn some of the steps on or off, see
[Architecture](./architecture.md#transform-the-tree).

The examples below run this code, with the options that the example names:

```ts
import { transform } from "@tbela99/css-parser";

const result = await transform(css, { beautify: true });
console.log(result.code);
```

### Values

The numbers, the dimensions and the units are made shorter:

```css
.a { width: 0px; opacity: 0.50; margin: 0.0em }
```

```css
.a {
 width: 0;
 opacity: .5;
 margin: 0
}
```

The escape sequences are decoded: `content: "\2014 \00A9"` becomes `content: "—©"`.

### Colors

The colors, the relative colors and `color-mix()` are computed and rendered in their shortest form, see
[Colors](./colors.md#minification).

### Gradients

```css
.a { background: linear-gradient(to bottom, white, black) }
```

```css
.a {
 background: linear-gradient(#fff,#000)
}
```

### Math functions

`calc()` and the other math functions are computed (`Features.COMPUTE_CALC_EXPRESSION`, on by default). What cannot be
computed is simplified:

```css
.a {
  width: calc(100px * log(625, 5));
  height: hypot(30px, 40px);
  max-width: calc(3.5rem + calc(var(--w) * 2));
}
```

```css
.a {
 width: 400px;
 height: 50px;
 max-width: calc(3.5rem + var(--w)*2)
}
```

A division is never rounded: its value replaces the fraction only when it is written exactly and is shorter. Otherwise
the fraction is kept:

```css
.a {
  line-height: calc(1/8);
  width: calc(1px/8);
  flex-grow: calc(100/3);
  height: calc(10px/4);
}
```

```css
.a {
 line-height: .125;
 width: .125px;
 flex-grow: calc(100/3);
 height: 2.5px
}
```

The math functions of a mixin body are computed when the mixin is applied.

### Transform functions

The transform functions are computed and the shortest form is kept (`Features.COMPUTE_TRANSFORM`, on by default):

```css
.a { transform: scaleX(1) scaleY(1) }
.b { transform: scaleX(1.5) scaleY(2) }
```

```css
.a {
 transform: none
}
.b {
 transform: scale(1.5,2)
}
```

### Shorthands

The longhands are merged into their shorthand, and the default values are removed (`Features.COMPUTE_SHORTHAND`, on
by default):

```css
.a { margin-left: 25px; margin-top: 20px; margin-right: 25px; margin-bottom: 15px }
```

```css
.a {
 margin: 20px 25px 15px
}
```

The longhands are merged only when all of them are declared: `margin-top: 1px; margin-left: 2px` is kept. A shorthand
overrides the longhands declared before it: `margin-top: 1px; margin: 2px` is `margin: 2px`.

The supported shorthands: `all`, `animation`, `animation-range`, `background`, `border`, `border-block`,
`border-block-end`, `border-block-start`, `border-block-width`, `border-block-style`, `border-block-color`,
`border-bottom`, `border-color`, `border-image`, `border-inline`, `border-inline-end`, `border-inline-start`,
`border-inline-width`, `border-inline-style`, `border-inline-color`, `border-left`, `border-radius`, `border-right`,
`border-style`, `border-top`, `border-width`, `column-rule`, `columns`, `container`, `contain-intrinsic-size`, `flex`,
`flex-flow`, `font`, `font-synthesis`, `font-variant`, `gap`, `grid`, `grid-area`, `grid-column`, `grid-row`,
`grid-template`, `inset`, `inset-block`, `inset-inline`, `list-style`, `margin`, `margin-block`, `margin-inline`,
`mask`, `mask-border`, `offset`, `outline`, `overflow`, `overscroll-behavior`, `padding`, `padding-block`,
`padding-inline`, `place-content`, `place-items`, `place-self`, `position-try`, `scroll-margin`, `scroll-margin-block`,
`scroll-margin-inline`, `scroll-padding`, `scroll-padding-block`, `scroll-padding-inline`, `scroll-timeline`,
`text-box`, `text-decoration`, `text-emphasis`, `text-wrap`, `transition`, `view-timeline`, `-webkit-text-stroke`,
`-webkit-border-before`, `-webkit-mask-box-image`.

### CSS variables

With `features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES` (off by default), the variables are replaced by
their value. A variable is inlined when it is declared once, in `:root` or `html`:

```css
:root { --size: 10px }
.a { width: calc(var(--size) * 2) }
```

```css
.a {
 width: 20px
}
```

A relative color that uses a variable is computed once the variable is inlined, see [Colors](./colors.md#minification).

### Keyframes

```css
@keyframes slide { from { transform: translateX(0%) } 100% { transform: translateX(100%) } }
```

```css
@keyframes slide {
 0% {
  transform: translateX(0)
 }
 to {
  transform: translateX(100%)
 }
}
```

### Mixins

A mixin applied without arguments is written without parentheses: `@apply --m()` becomes `@apply --m`. The mixins are
evaluated with `Features.MIXINS`, see [Mixins](./mixins.md).

### Duplicate declarations

Only the last declaration of a property is kept (`Features.REMOVE_DUPLICATE_DECLARATIONS`, on by default).
`features: Features.DEFAULT & ~Features.REMOVE_DUPLICATE_DECLARATIONS` keeps all of them, and `preserveDeclarations`
with a string or array of names keeps all the declarations of those
properties:

```css
.a { width: 100%; width: calc(100% + 40px); margin: 0; margin: 1px }
```

With `preserveDeclarations: ['width']`:

```css
.a {
 width: 100%;
 width: calc(100% + 40px);
 margin: 1px
}
```

The legacy `removeDuplicateDeclarations` string and array values are still supported.

### Merging rules

The adjacent at-rules with the same name and prelude are merged, and so are the rules with the same declarations:

```css
@media tv { .a { color: red } }
@media tv { .b { color: blue } }
.c { color: red; width: 1px }
.d { color: red; width: 1px }
```

```css
@media tv {
 .a {
  color: red
 }
 .b {
  color: blue
 }
}
.c,.d {
 color: red;
 width: 1px
}
```

`mergeRules` controls how the rules with different selectors are merged. `true` is `MergeRulesEnum.All`, `false` is
`MergeRulesEnum.None`:

- `MergeRulesEnum.All` (the default when the tree is minified): the shared declarations are moved into a rule with
  both selectors, when the output is smaller
- `MergeRulesEnum.Identical`: only the rules that have the same declarations are merged, without measuring the output.
  `.a{color:red}.b{color:red}` becomes `.a,.b{color:red}`, `.a{color:red;width:1px}.b{color:red}` is kept
- `MergeRulesEnum.None`: the rules with different selectors are not merged

With `minify: false`, `MergeRulesEnum.Identical` and `MergeRulesEnum.All` still merge the rules, and nothing else is
minified:

- the adjacent rules and keyframes rules with the same selector are merged
- the adjacent at-rules with the same prelude are merged, except `@font-face`
- the last `@keyframes` of a name is kept
- the rules with different selectors are merged as above

The [fast mode](./performance.md#minification-vs-execution-speed) only merges the rules that have the same declarations
(`MergeRulesEnum.Identical`).

```ts
import { transformSync, MergeRulesEnum } from "@tbela99/css-parser";

// the tree is not minified, the adjacent rules are merged
const result = transformSync(css, { minify: false, mergeRules: MergeRulesEnum.Identical });
```

### Selectors

The selectors are made shorter, wrapped in `:is()` or taken out of it. With `Features.EXPAND_NESTING_RULES`:

```css
.table td, .table th, .table tr { padding: 8px }
```

```css
.table :is(td,th,tr) {
 padding: 8px
}
```

The selectors are optimized by `Features.OPTIMIZE_SELECTORS`, on by default.
`features: Features.DEFAULT & ~Features.OPTIMIZE_SELECTORS` keeps the selectors as they are. It applies only with
`Features.EXPAND_NESTING_RULES`, because the nesting reads the optimized selectors.

### Nesting

The rules are nested when the output is shorter. Turn it off with
`features: Features.DEFAULT | Features.EXPAND_NESTING_RULES`, which also expands the nested rules of the source:

```css
.table { width: 100% }
.table td, .table th { padding: 8px }
.table tr:hover { color: red }
```

```css
.table {
 width: 100%;
 & td,& th {
  padding: 8px
 }
 & tr:hover {
  color: red
 }
}
```

------
[← CSS Modules](./css-module.md) | [Colors →](./colors.md)
