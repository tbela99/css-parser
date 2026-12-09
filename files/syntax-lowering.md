---
title: Syntax Lowering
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
| `Features.IF_SYNTAX`               | convert the `if()` function                  |         | `expandIfSyntax`        |
| `Features.MIXINS`                  | evaluate the mixins and the custom functions |         | `evaluateMixins`        |
| `Features.REMOVE_PREFIXES`                | remove the vendor prefixes                   |         | `removePrefix`          |
| `Features.HDR_COLORS`              | convert the HDR colors                       |         |                         |
| `Features.COMPUTE_CALC_EXPRESSION` | compute the math functions (`calc()`, ...)   | yes     | `computeCalcExpression` |
| `Features.COMPUTE_SHORTHAND`       | compute the shorthand properties             | yes     | `computeShorthand`      |
| `Features.COMPUTE_TRANSFORM`       | compute the transform functions              | yes     | `computeTransform`      |
| `Features.INLINE_CSS_VARIABLES`    | inline the css variables                     |         | `inlineCssVariables`    |
| `Features.DEFAULT`                 | the features enabled by default              |         |                         |
| `Features.ALL`                     | every feature                                |         |                         |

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

## HDR colors

The HDR colors (`jzazbz()`, `jzczhz()`, `ictcp()`, `color(rec2100-pq …)`, `color(rec2100-hlg …)`,
`color(rec2100-linear …)`) are not supported by the browsers yet. With `Features.HDR_COLORS`, a copy of each
declaration that contains an HDR color is inserted before it, with the HDR colors converted to `xyz-d65`: the browsers
that do not support the HDR colors use the copy, the others use the HDR color.

`xyz-d65` does not lose information: the values are not clamped, the colors brighter than the HDR reference white
(203 cd/m²) and out of the sRGB gamut are kept. The converted colors are rendered with 8 decimals, the precision
required by CSS Color HDR 1. The option `hdrColorType` converts them to another color space: the colors converted to
sRGB (hex, `rgb()`, `hsl()`, `hwb()`) are clamped.

The copy is not removed as a duplicate declaration, and its colors are not converted by the option `convertColor`.
A declaration whose HDR colors cannot be converted is not copied.

```ts
import {transform, Features} from '@tbela99/css-parser';

const css = `
a {
    color: color(rec2100-pq .58 .58 .58);
    background: linear-gradient(jzczhz(.2 .1 30), red);
}
`;

const result = await transform(css, {
    beautify: true,
    features: Features.DEFAULT | Features.HDR_COLORS
});

console.debug(result.code);
```

result:

```css
a {
 color: color(xyz .9442113 .99342986 1.08190249);
 color: color(rec2100-pq .58 .58 .58);
 background: linear-gradient(color(xyz .92135697 .64897042 .44803775),red);
 background: linear-gradient(jzczhz(.2 .1 30),red)
}
```


### HDR colors in color-mix()

A `color-mix()` that mixes HDR colors is converted when it is interpolated in an xyz color space (`xyz`, `xyz-d65`,
`xyz-d50`): the colors are converted to xyz without losing information. The mixes interpolated in the other color
spaces are kept as they are.

```ts
import {transform, Features} from '@tbela99/css-parser';

const css = `
a {
    color: color-mix(in xyz-d65, color(rec2100-pq .58 .58 .58) 40%, jzczhz(.2 .1 30));
    border-color: color-mix(in oklab, ictcp(.5 0 0), red);
}
`;

const result = await transform(css, {
    beautify: true,
    features: Features.DEFAULT | Features.HDR_COLORS
});

console.debug(result.code);
```

result:

```css
a {
 color: color(xyz .9304987 .7867542 .70158365);
 color: color-mix(in xyz,color(rec2100-pq .58 .58 .58) 40%,jzczhz(.2 .1 30));
 border-color: color-mix(in oklab,ictcp(.5 0 0),red)
}
```

### HDR colors and convertColor

Without `Features.HDR_COLORS`, the HDR colors are converted by the option `convertColor` when it is
`ColorType.XYZ_D65` or an HDR color space only, they are replaced instead of copied. The other color spaces would clamp
the values: the HDR colors are kept as they are.

```ts
import {transform, ColorType} from '@tbela99/css-parser';

const css = `
a {
    color: color-mix(in xyz-d65, color(rec2100-pq .58 .58 .58) 40%, jzczhz(.2 .1 30));
    background: jzazbz(.2 .01 -.02);
}
`;

const result = await transform(css, {
    beautify: true,
    convertColor: ColorType.XYZ_D65
});

console.debug(result.code);
```

result:

```css
a {
 color: color(xyz .9304987 .7867542 .70158365);
 background: color(xyz .75816594 .74222483 .99478721)
}
```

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
    features: Features.DEFAULT | Features.IF_SYNTAX,
    beautify: true
}); 

console.debug(rendered.code);
````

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
````

## CSS color-mix() syntax

Convert new color-mix() syntax into legacy color syntax.

```ts
import {transform, ColorType} from '@tbela99/css-parser';

const css = `
table.colortable {
    color: color-mix(firebrick, goldenrod);
}
`;

const result = await transform(css, {
    beautify: true,
    convertColor: ColorType.SRGB
}); 

console.debug(result.code);
```

result:

```css
table.colortable {
 color: color(srgb .787974 .417033 .141376)
}
```

## CSS nesting

Expand CSS into legacy syntax.

```ts
import {transform} from '@tbela99/css-parser';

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
    beautify: true,
    nestingRules: false
}); 

console.debug(rendered.code);
````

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
````

## CSS mixins (experimental)

Evaluate [CSS mixins](https://drafts.csswg.org/css-mixins-1/#mixin-rule): the `@apply` rules are replaced by the body of the mixin they reference.
This feature is disabled by default. It is enabled using `{features: Features.DEFAULT | Features.MIXINS}`.

The custom properties visible to the mixin body are private variables, they are substituted with a copy of their value. By order of precedence:
- the custom properties declared with `@private` inside the mixin body
- the mixin arguments and the default values of the mixin parameters
- the custom properties declared in the rule that contains the `@apply` rule

`&` represents the rule that contains the `@apply` rule. The private variables of the mixin are only visible to that rule and its descendants (`& *`, `& > *`, ...).
They are undefined for its siblings (`& + *`, `& ~ *`): the fallback of `var()` is used.
In the nested rules, the private variables of the parent rule (`@private`) are also private variables of its nested rules. Each nested rule has its own context: its private variables are not visible from the other nested rules.

A value that is not valid (a variable that is not defined and has no fallback, a dependency cycle) is left as is.
A mixin that is not valid (its parameters are not unique, ...) is ignored: it is left as is, the `@apply` rules that reference it are not evaluated, the mixins it references are kept.

An `@apply` rule is evaluated when:
- the mixin is visible from the `@apply` rule and it is defined only once in its scope. A mixin can be defined at the top level of the stylesheet, in a cascade layer (`@layer`), or in a conditional rule (`@media`, `@supports`, `@container`, `@when`, `@else`). A mixin defined in a rule or an at-rule is only visible inside of it, it hides the mixins with the same name of the outer scopes. The mixins that contain conditional rules are evaluated
- the arguments match the mixin parameters: there are no extra arguments, every parameter without a default value has an argument, and the arguments and the default values match the parameter type (`--color <color>`, `--size type(<length> | auto)`). An argument that references a variable (`var()`, `env()`, ...) is not checked
- the mixin does not apply itself, directly or through other mixins
- the custom functions called by the mixin body are evaluated

Otherwise, the `@apply` rule is left as is. The comments and the whitespace in the arguments are ignored: `@apply --mixin(/* comment */)` applies the mixin without arguments.

The evaluated mixins and the mixins that are not referenced are dropped and replaced with a comment. They are kept using `{keepMixins: true}`.
The mixins referenced by an `@apply` rule that is not evaluated are kept, they are reduced to their last definition in the same scope.

Example
```css
@media (min-width: 100px) {
  @mixin --only-descs(--arg) {
    color: var(--arg);
  }
  .foo {
    /* evaluated */
    @apply --only-descs(green);
  }
}
.s {
  /* not evaluated: --only-descs is only visible in @media (min-width: 100px) {} */
  @apply --only-descs(brown);
}
```

Typescript code

```ts
import {transform, Features} from '@tbela99/css-parser';

const css = `
@mixin --shadowed-values(--color2: green, --color3: green) {
  @private { --color3: blue; }
  background: linear-gradient(var(--color1), var(--color2), var(--color3));
}

@mixin --only-descs(--arg) {
  color: var(--arg);
  & * { color: var(--arg, red); }
  & + * { color: var(--arg, red); }
}

p {
  --color1: red;
  --color2: red;
  --color3: red;
  @apply --shadowed-values();
}

.foo {
  @apply --only-descs(green);
}
`;

const result = await transform(css, {
    features: Features.DEFAULT | Features.MIXINS | Features.EXPAND_NESTING_RULES,
    beautify: true
});

console.debug(result.code);
````

result:

```css
p {
 --color1: red;
 --color2: red;
 --color3: red;
 background: linear-gradient(red,green,blue)
}
.foo,.foo * {
 color: green
}
.foo+* {
 color: red
}
````

### Contents block

A mixin can be applied with a contents block, a declaration list. `@contents` is replaced with a copy of that block. When the `@apply` rule has no contents block, `@contents` is replaced with a copy of its own block (the default contents), otherwise it is removed.
The content of `@result` is the result of the mixin.

```css
@mixin --one-column() {
  @media (width <= 800px) {
    @contents;
  }
}

@mixin --just-contents() {
  @contents { color: red; }
}

.a {
  @apply --one-column {
    display: flex;
    flex-flow: column;
  }
}

.foo {
  /* the default contents: color: red */
  @apply --just-contents;
}

.bar {
  /* nothing at all */
  @apply --just-contents {};
}
```

result:

```css
.a {
 @media (width<=800px) {
  display: flex;
  flex-flow: column
 }
}
.foo {
 color: red
}
```

### Typed arguments

The value of a typed argument is computed on the element the mixin is applied to, the descendants inherit the computed value.
When a descendant references a typed argument, the value is stored in a registered custom property that is declared on that element.

```css
@mixin --same-size(--size <length>) {
  @result {
    &, & > * {
      width: calc(10 * var(--size));
    }
  }
}
.parent {
  font-size: 10px;
  @apply --same-size(1em);
}
.parent > .child {
  font-size: 20px;
}
```

result:

```css
@property --same-size-size-1 {
 syntax: "<length>";
 inherits: true;
 initial-value: 0px
}
.parent {
 font-size: 10px;
 --same-size-size-1: 1em;
 & {
  width: 10em
 }
 &>* {
  width: calc(10*var(--same-size-size-1))
 }
 >.child {
  font-size: 20px
 }
}
```

The width of `.parent > .child` is `100px`: `--same-size-size-1` is computed on `.parent`.

## CSS custom functions (experimental)

Evaluate [CSS custom functions](https://drafts.csswg.org/css-mixins-1/#defining-custom-functions): a custom function call is replaced by the result of the function, like `var()` is replaced by the value of a custom property.
This feature is enabled using `{features: Features.DEFAULT | Features.MIXINS}`.

The `var()` functions of the function body reference, by order of precedence:
- the local variables: the custom properties declared in the function body. A local variable declared with `initial` has the value of the parameter with the same name (the argument or the default value), a local variable declared with `inherit` (or `unset`) has the value of the variable with the same name in the calling context
- the arguments and the default values of the parameters
- the local variables and the arguments of the calling functions
- the custom properties of the call site: the custom properties declared by the rule that calls the function
- otherwise the `var()` function is kept, the browser evaluates it on the element that uses the function

A call is evaluated when:
- the function is visible from the call and it is defined only once in its scope. A function defined in a rule or an at-rule (`@media`, `@supports`, `@layer`, ...) is only visible inside of it, it hides the functions with the same name of the outer scopes
- the function body does not contain conditional rules (`@media`, `@supports`, `@container`, `@when`, `@else`)
- the arguments match the parameters: there are no extra arguments, every parameter without a default value has an argument, the arguments, the default values and the result match their types
- the function does not call itself, directly or through other functions
- the call is not located in a custom property declaration, or the function is not typed: the value of a typed argument or result is computed on the element that declares the custom property

Otherwise, the call is left as is, as well as a call that returns an invalid value or no value. A call that is not evaluated makes the declaration, the function and the mixin that contain it fail: they are not evaluated.
A function whose parameters contain the same name more than once is not valid: it is dropped. The custom functions are not modified when the feature is disabled.

```css
@function --body(
  --one: 10px,
  --two: 20px,
  --three: 30px,
) returns <length> {
  --one: initial; /* the argument: 5px */
  --two: initial; /* the default value: 20px */
  --three: inherit; /* the custom property of the call site: 3px */
  --four: inherit; /* the custom property of the call site: 4px */
  result: calc(var(--one) + var(--two) + var(--three) + var(--four));
}
.foo {
  --one: 1px;
  --two: 2px;
  --three: 3px;
  --four: 4px;
  width: --body(5px); /* 32px */
}

@function --add-a-b-c(--b, --c) {
  --c: 300;
  /* --a from the custom property of the call site, --b from the argument, --c from the local variable */
  result: calc(var(--a) + var(--b) + var(--c));
}
div {
  --a: 1;
  --b: 2;
  --c: 3;
  z-index: --add-a-b-c(20, 30);
}
```

result:

```css
.foo {
 --one: 1px;
 --two: 2px;
 --three: 3px;
 --four: 4px;
 width: 32px
}
div {
 --a: 1;
 --b: 2;
 --c: 3;
 z-index: 321
}
```

The evaluated functions are dropped and replaced with a comment. They are kept using `{keepMixins: true}`.

```ts
import {transform, Features} from '@tbela99/css-parser';

const css = `
@function --double(--v <length>: 1px) returns <length> {
  --two: 2;
  result: calc(var(--two) * var(--v));
}
@function --negative(--value) {
  result: calc(-1 * var(--value));
}
.x {
  width: --double();
  padding: --negative(var(--gap));
}
`;

const result = await transform(css, {
    features: Features.DEFAULT | Features.MIXINS,
    beautify: true
});

console.debug(result.code);
````

result:

```css
.x {
 width: 2px;
 padding: calc(-1*var(--gap))
}
```

------
[← Plugins API](./plugins.md) | [Prefix Removal →](../documents/Guide.Prefix_Removal.html) 