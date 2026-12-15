---
title: Syntax Lowering
description: "Convert modern CSS for older browsers with CSS-Parser: nesting, if(), mixins, custom functions, vendor prefixes and HDR colors, using feature flags."
group: Documents
category: Guides
---

The parser features are enabled with the flags of the `features` option (`Features`). The syntax lowering
features convert the modern CSS syntax into a syntax that the older browsers support, the minification features compute
the values. The default is `Features.DEFAULT`: the math functions, the shorthands and the transform functions are
computed, the other features are opt-in.

| Flag                               | Feature                                      | Default | Deprecated option       |
|------------------------------------|----------------------------------------------|---------|-------------------------|
| `Features.EXPAND_NESTING_RULES`    | expand the nested rules                      |         | `expandNestingRules`    |
| `Features.EXPAND_IF_SYNTAX`        | convert the `if()` function (deprecated alias `Features.IF_SYNTAX`) |         | `expandIfSyntax`        |
| `Features.MIXINS`                  | evaluate the [mixins](./mixins.md) and the [custom functions](./custom-functions.md) |         | `evaluateMixins`        |
| `Features.REMOVE_PREFIXES`                | remove the vendor prefixes                   |         | `removePrefix`          |
| `Features.LOWER_HDR_COLORS`              | convert the [HDR colors](./colors.md)        |         |                         |
| `Features.COMPUTE_CALC_EXPRESSION` | compute the math functions (`calc()`, ...)   | yes     | `computeCalcExpression` |
| `Features.COMPUTE_SHORTHAND`       | compute the shorthand properties             | yes     | `computeShorthand`      |
| `Features.COMPUTE_TRANSFORM`       | compute the transform functions              | yes     | `computeTransform`      |
| `Features.INLINE_CSS_VARIABLES`    | inline the css variables                     |         | `inlineCssVariables`    |
| `Features.INLINE_CUSTOM_MEDIA`     | inline the [custom media queries](#custom-media-queries) |         |                         |
| `Features.DEFAULT`                 | the features enabled by default              |         |                         |
| `Features.ALL`                     | every feature but `LOWER_HDR_COLORS` and `KEEP_MIXINS` |         |                         |

A flag is added with `|` and removed with `& ~`. Setting `features` replaces the default: start from
`Features.DEFAULT` to keep the default features.

```ts
import {transform, Features} from '@tbela99/css-parser';

// the default features, and the nested rules are expanded for the browsers that do not support css nesting
await transform(css, {features: Features.DEFAULT | Features.EXPAND_NESTING_RULES});

// the default features, but the shorthands are not computed: the longhand properties are kept
await transform(css, {features: Features.DEFAULT & ~Features.COMPUTE_SHORTHAND});
```

Every feature but the nested rules: the variables are inlined, the HDR colors are lowered, the output keeps the css
nesting.

```ts
import {transform, Features} from '@tbela99/css-parser';

const css = `
:root { --accent: color(rec2100-pq .58 .58 .58) }
.card {
    margin: 0 calc(2 * 4px) 0 0;
    border-color: var(--accent);
    & .title { margin-top: 1px; margin-left: 1px; margin-right: 1px; margin-bottom: 1px }
}
`;

const result = await transform(css, {
    beautify: true,
    features: Features.ALL & ~Features.EXPAND_NESTING_RULES
});

console.debug(result.code);
```

result:

```css
.card {
 margin: 0 8px 0 0;
 border-color: color(xyz .9442113 .99342986 1.08190249);
 border-color: color(rec2100-pq .58 .58 .58);
 & .title {
  margin: 1px
 }
}
```

The deprecated options still work: `true` sets their flag, `false` clears it, and a warning with the fix is added to
the errors of the result.

## Colors

The HDR colors and the `color-mix()` syntax are lowered for the older browsers, see [Colors](./colors.md#syntax-lowering).

## CSS if() syntax

Expand CSS if() syntax into legacy syntax.

```ts
import {transform, Features} from '@tbela99/css-parser';

const css = `
button {
	background: linear-gradient(
		if(media(min-width: 768px): to right; else: to bottom),
		if(style(--dark-mode): #333; else: #fff),
		if(style(--dark-mode): #000; else: #ccc)
	);
}
`;

const result = await transform(css, {
    features: Features.DEFAULT | Features.EXPAND_IF_SYNTAX,
    beautify: true
}); 

console.debug(result.code);
```

result:

```css
button {
 background: linear-gradient(#fff,#ccc);
 @media (min-width:768px) {
  background: linear-gradient(90deg,#fff,#ccc);
  @container style(--dark-mode) {
   background: linear-gradient(90deg,#333,#000)
  }
 }
 @container style(--dark-mode) {
  background: linear-gradient(#333,#000)
 }
}
```

## CSS nesting

Expand CSS into legacy syntax.

```ts
import {transform, Features} from '@tbela99/css-parser';

const css = `
table.colortable {
    & td {
        text-align: center;

        &.c {
            text-transform: uppercase
        }

        &:first-child, &:first-child + td {
            border: 1px solid #000
        }
    }

    & th {
        text-align: center;
        background: #000;
        color: #fff
    }
}
`;

const result = await transform(css, {
    features: Features.DEFAULT | Features.EXPAND_NESTING_RULES,
    beautify: true
}); 

console.debug(result.code);
```

result:

```css
table.colortable td {
 text-align: center
}
table.colortable td.c {
 text-transform: uppercase
}
table.colortable td:is(:first-child,:first-child+td) {
 border: 1px solid #000
}
table.colortable th {
 text-align: center;
 background: #000;
 color: #fff
}
```

## Custom media queries

With `Features.INLINE_CUSTOM_MEDIA`, the custom media queries (`@custom-media`) used by the `@media` rules are
replaced with their definition. Only the prelude of `@media` is changed: the media queries of `@import` and
`@when`/`@else media()` are kept. A comma is `or`: a custom media query used in a media condition is wrapped in parens.

```ts
import {transform, Features} from '@tbela99/css-parser';

const css = `
@custom-media --modern (color), (hover);
@custom-media --narrow (max-width: 30em);

@media (--modern) and (width > 1024px) { .a { color: red } }
@media (--narrow), print { .b { color: red } }
`;

const result = await transform(css, {
    beautify: true,
    removeComments: false,
    features: Features.DEFAULT | Features.INLINE_CUSTOM_MEDIA
});

console.debug(result.code);
```

result:

```css
/* @custom-media --modern (color),(hover) */
/* @custom-media --narrow (max-width:30em) */
@media ((color) or (hover)) and (width>1024px) {
 .a {
  color: red
 }
}
@media (width<=30em),print {
 .b {
  color: red
 }
}
```

- the definitions are replaced with a comment, like the inlined css variables. a definition that is still used is kept
- a definition is used by the `@media` rules that follow it in its scope, until a new definition with the same name
  replaces it. the scope is the first ancestor at-rule (`@media`, `@container`, `@supports`, `@layer`, ...) or the
  stylesheet. the rules before a definition are not updated
- `true` is `all`, `false` is `not all`, and a custom media query can use other custom media queries
- a custom media query that refers to itself, directly or through other custom media queries, is invalid: an error
  is reported and it is not inlined
- a `@media` rule is unchanged when a custom media query is not defined, is invalid, or cannot be replaced (a media
  type in a media condition: `@custom-media --s screen; @media (--s) and (hover)`), or when the result is not valid

## CSS mixins (experimental)

`Features.MIXINS` evaluates the [CSS mixins](https://drafts.csswg.org/css-mixins-1/#mixin-rule): the `@apply` rules
are replaced by the body of the mixin they reference. See [Mixins](../documents/Guide.Mixins.html):

- [Contents block](../documents/Guide.Mixins.html#contents-block)
- [Typed arguments](../documents/Guide.Mixins.html#typed-arguments)

## CSS custom functions (experimental)

`Features.MIXINS` evaluates the [CSS custom functions](https://drafts.csswg.org/css-mixins-1/#defining-custom-functions):
a custom function call is replaced by the result of the function. See [Custom Functions](../documents/Guide.Custom_Functions.html).

------
[← Plugins API](./plugins.md) | [Mixins →](../documents/Guide.Mixins.html)
