---
title: Minification
group: Documents
category: Guides
---

## Minification

The minification process is enabled by default. The minification process is applied to the ast as well as the generated CSS code.
It can be disabled by setting `{minify:false}` in the options.

Flags are used to control specific minification features.

### Keyframes

Keyframes rules are minified.

```ts

import {transform, TransformOptions} from "@tbela99/css-parser";

const options: TransformOptions = {

    beautify: true,
};

const css = `@keyframes slide-in {
  from {
    transform: translateX(0%);
  }

  100% {
    transform: translateX(100%);
  }
}
    `;

const result = await transform(css, options);

console.debug(result.code);

```

Output:
```css
@keyframes slide-in {
    0% {
        transform: translateX(0)
    }
    to {
        transform: translateX(100%)
    }
}
```

### CSS variables inlining

This feature is disabled by default.
It is enabled using `{features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES}`, see [Features](./syntax-lowering.md).
The CSS variables must be defined only once, and they must be defined in 'html' or ':root' selectors.

```ts

import {transform, ColorType, Features} from '@tbela99/css-parser';

const css = `
:root {
--color: green;
}
._19_u :focus {
    color:  hsl(from var(--color) calc(h * 2) s l);
}
`;
const result = await transform(css, {
    features: (Features.DEFAULT | Features.INLINE_CSS_VARIABLES) & ~Features.COMPUTE_CALC_EXPRESSION,
    beautify: true,
    convertColor: true
});

console.log(result.code);

```

Output:
```css
._19_u :focus {
 color: navy
}
```

### Mixins

A mixin applied without arguments is referenced by its name: `@apply --mixin()` is minified to `@apply --mixin`.
The mixins are evaluated using `{features: Features.DEFAULT | Features.MIXINS}`, see [syntax lowering](./syntax-lowering.md).

### Math functions

This feature is enabled by default (`Features.COMPUTE_CALC_EXPRESSION`). It is disabled using `{features: Features.DEFAULT & ~Features.COMPUTE_CALC_EXPRESSION}`.
Math functions such as `calc()` are evaluated when it is enabled.
The math functions of a mixin body are not evaluated: they are evaluated when the mixin is applied, see `Features.MIXINS`.

```ts

import {transform, ColorType, Features} from '@tbela99/css-parser';

const css = `

:root {
  --size-0: 100px;
  --size-1: hypot(var(--size-0));
  --size-2: hypot(var(--size-0), var(--size-0));
  --size-3: hypot(
    calc(var(--size-0) * 1.5),
    calc(var(--size-0) * 2)
  );
}
.one {
  width: var(--size-1);
  height: var(--size-1);
}
.two {
  width: var(--size-2);
  height: var(--size-2);
}
.three {
  width: var(--size-3);
  height: var(--size-3);
}
`;
const result = await transform(css, {
    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
    beautify: true
});

console.log(result.code);

```

Output:

```css
.one {
 width: 100px;
 height: 100px
}
.two {
 width: 141.421356px;
 height: 141.421356px
}
.three {
 width: 250px;
 height: 250px
}
```
### CSS Gradient functions

CSS gradients are minified.

```ts

import {transform, ColorType} from '@tbela99/css-parser';

const css = `

.s {
      background: linear-gradient(to bottom, white, black);
  }
`;
const result = await transform(css, {
    beautify: true
});

console.log(result.code);

```

Output:

```css
.s {
 background: linear-gradient(#fff,#000)
}
```

### Color minification

CSS colors level 4&5 are fully supported. The library will convert between all supported color formats.
It can also compute relative colors and color-mix() functions.

```ts

import {transform, ColorType, TransformOptions} from '@tbela99/css-parser';

const options: TransformOptions = {

    beautify: true,
};

const css = `

.color1 {
    --color1: color(from green srgb r g b / 0.5);
    --color2: color(from #123456 xyz calc(x + 0.75) y calc(z - 0.35));
    --color3: 
color(display-p3 1 0.5 0);
--color4: color(display-p3 1 0.5 0 / .5);
--color5: color-mix(in lab, plum 60%, #123456 50%);
--color6: color-mix(in lch longer hue, hsl(200deg 50% 80%), coral);
}
    `;

const result = await transform(css, options);

console.debug(result.code);

```

Output:

```css
.color1 {
 --color1: #00800080;
 --color2: red;
 --color3: #ff7600;
 --color4: #ff760080;
 --color5: #816d9d;
 --color6: #88ca86
}
```

The color result color format can be specified using the `convertColor` option.

```ts

import {transform, ColorType, TransformOptions} from '@tbela99/css-parser';

const options: TransformOptions = {

    beautify: true,
        convertColor: ColorType.OKLCH
};

const css = `

.color1 {
    --color1: color(from green srgb r g b / 0.5);
    --color2: color(from #123456 xyz calc(x + 0.75) y calc(z - 0.35));
    --color3: 
color(display-p3 1 0.5 0);
--color4: color(display-p3 1 0.5 0 / .5);
--color5: color-mix(in lab, plum 60%, #123456 50%);
--color6: color-mix(in lch longer hue, hsl(200deg 50% 80%), coral);
}
    `;

const result = await transform(css, options);

console.debug(result.code);

```

Output:

```css
.color1 {
    --color1: oklch(.519752 .176858 142.495/50%);
    --color2: oklch(.473385 .954378 47.1833);
    --color3: oklch(.742513 .219804 51.1597);
    --color4: oklch(.742513 .219804 51.1597/50%);
    --color5: oklch(.572282 .075648 303.425);
    --color6: oklch(.77643 .115501 143.964)
}
```

### CSS transform functions

This feature is enabled by default. It computes CSS transform functions and preserve the shortest value. It is disabled using `{features: Features.DEFAULT & ~Features.COMPUTE_TRANSFORM}`.

```ts

import {transform, ColorType} from '@tbela99/css-parser';

const css = `

.now {
    transform: scaleX(1) scaleY(1) ;
}

  .now1 {
    transform: scaleX(1.5)  scaleY(2);
}
`;
const result = await transform(css);

console.log(result.code);

```

Output:

```css
.now{transform:none}.now1{transform:scale(1.5,2)}
```

### CSS values

Dimensions and numeric values are minified.

```ts

import {transform} from '@tbela99/css-parser';

const css = `

.now {
    width: 0px;
}
`;
const result = await transform(css);

console.log(result.code);

```

Output:

```css
.now{width:0}
```

### Redundant declarations

By default, only the last declaration is preserved.
To preserve all declarations, pass the option `{removeDuplicateDeclarations: false}`.

```ts

import {transform} from '@tbela99/css-parser';

const css = `

.table {

    width: 100%;
    width: calc(100% + 40px);
    margin-left: 20px;
    margin-left: min(100% , 20px)
}
    
`;
const result = await transform(css, {

            beautify: true,
            validation: true,
            removeDuplicateDeclarations: false
        }
);

console.log(result.code);

```
Output:

```css
.table {
 width: 100%;
 width: calc(100% + 40px);
 margin-left: 20px;
 margin-left: min(100%,20px)
}
```

To preserve only specific declarations, pass an array of declaration names.

```ts

import {transform} from '@tbela99/css-parser';

const css = `

.table {

    width: 100%;
    width: calc(100% + 40px);
    margin-left: 20px;
    margin-left: min(100% , 20px)
}
    
`;
const result = await transform(css, {

    beautify: true,
    validation: true,
    removeDuplicateDeclarations: ['width']
}
);

console.log(result.code);

```
Output:

```css
.table {
 width: 100%;
 width: calc(100% + 40px);
 margin-left: min(100%,20px)
}
```

### Calc() resolution

Calc() functions are evaluated.

```javascript

import {parse, render} from '@tbela99/css-parser';

const css = `
a {

width: calc(100px * log(625, 5));
}
.foo-bar {
    width: calc(100px * 2);
    height: calc(((75.37% - 63.5px) - 900px) + (2 * 100px));
    max-width: calc(3.5rem + calc(var(--bs-border-width) * 2));
}
`;

const prettyPrint = await parse(css).then(result => render(result.ast, {minify: false}).code);

```

result:

```css
a {
    width: 400px;
}

.foo-bar {
    width: 200px;
    height: calc(75.37% - 763.5px);
    max-width: calc(3.5rem + var(--bs-border-width) * 2)
}
```

### CSS variable inlining and relative color

This feature is disabled by default.

```javascript

import {parse, render, Features} from '@tbela99/css-parser';

const css = `

html { --bluegreen:  oklab(54.3% -22.5% -5%); }
.overlay {
  background:  oklab(from var(--bluegreen) calc(1.0 - l) calc(a * 0.8) b);
}
`

const prettyPrint = await parse(css, { features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES }).then(result => render(result.ast, {minify: false}).code);

```

result

```css
.overlay {
    background: #0c6464
}

```

### Merging adjacent rules

Adjacent rules with common declarations and at-rules with the same name and prelude are merged.

```ts

const options: TransformOptions = {

    beautify: true,
    validation: true,
    removeDuplicateDeclarations: ['background', 'width']
};

const css = `

@media tv {

  .rule {
    
    width: 100%;
    width: calc(100% + 40px);
    margin-left: min(100% , 20px)
  }
}
    
@media tv {

  .rule {
    
    margin-left: min(100% , 20px)
  }
}

    #converted-text { color: color(from green display-p3 r calc(g + .2) b ); 
      background: -o-linear-gradient(top, white, black);
      background: -webkit-gradient(linear, left top, left bottom, from(white), to(black));
      background: linear-gradient(to bottom, white, black);}
    `;

const result = await transform(css, options);

console.debug(result.code);

```

Output:

```css
@media tv {
 .rule {
  width: 100%;
  width: calc(100% + 40px);
  margin-left: min(100%,20px)
 }
}
#converted-text {
 color: #00b400;
 background: -o-linear-gradient(top,#fff,#000);
 background: -webkit-gradient(linear,left top,left bottom,from(#fff),to(#000));
 background: linear-gradient(to bottom,#fff,#000)
}
```

`mergeRules` controls the merge of the rules that have different selectors (`true` is a shortcut for
`MergeRulesEnum.All`, `false` for `MergeRulesEnum.None`):

- `MergeRulesEnum.All` (default when the ast is minified): the shared declarations are moved into a rule with both
  selectors, when the output is smaller
- `MergeRulesEnum.Identical`: only the rules that have the same declarations are merged, the size of the output is not
  computed: `.a{color:red}.b{color:red}` is merged into `.a,.b{color:red}`, `.a{color:red;width:1px}.b{color:red}` is
  left as is
- `MergeRulesEnum.None`: the rules that have different selectors are not merged

With `minify: false`, `MergeRulesEnum.Identical` and `MergeRulesEnum.All` merge the rules without minifying the ast: the
adjacent rules and keyframes rules that have the same selector and the adjacent at-rules that have the same prelude are
merged (`@font-face` is not merged), the last `@keyframes` of a name is kept, and the rules that have different
selectors are merged as above. The other minifications are not applied. The
[fast mode](./performance.md#minification-vs-execution-speed) does not merge the rules (`MergeRulesEnum.None`).

```javascript
import {transformSync, MergeRulesEnum} from '@tbela99/css-parser';

// the ast is not minified, the adjacent rules are merged
const result = transformSync(css, {minify: false, beautify: false, mergeRules: MergeRulesEnum.Identical});
```

`optimizeSelectors: false` keeps the selectors as they are: they are not reduced or factored with `:is()`. It only
applies with `nestingRules: false`: the nesting of the rules reads the optimized selectors.

### Conditional wrapping or unwrapping selectors using :is()

This feature is enabled by default. It is disabled by turning off minification using `{minify: false}`.
It will attempt to wrap or unwrap rules using :is() and use the shortest possible selector.

```ts

import {transform} from '@tbela99/css-parser';

const css = `

.table {
    border-collapse: collapse;
    width: 100%;
}
    
.table td,  .table  th,  .table tr {
    border: 1px solid #ddd;
    padding: 8px;
}
`;
const result = await transform(css, {

            beautify: true,
            nestingRules: false
        }
);

console.log(result.code);

```

Output:

```css
.table {
 border-collapse: collapse;
 width: 100%
}
.table :is(td,th,tr) {
 border: 1px solid #ddd;
 padding: 8px
}
```

### CSS nesting

This feature is enabled by default. it is disabled using `{nestingRules: false}`.
When enabled, css rules are automatically nested whenever possible.

```ts

import {transform, ColorType} from '@tbela99/css-parser';

const css = `

.table {
    border-collapse: collapse;
    width: 100%;
}
    
.table td, .table th {
    border: 1px solid #ddd;
    padding: 8px;
}
    
.table tr:nth-child(even){background-color: #f2f2f2;}
    
.table tr:hover {background-color: #ddd;}
    
.table th {
    padding-top: 12px;
    padding-bottom: 12px;
    text-align: left;
    background-color: #4CAF50;
    color: white;
}
`;
const result = await transform(css, {

            beautify: true,
            convertColor: ColorType.OKLCH
        }
);

console.log(result.code);

```

Output:

```css
.table {
 border-collapse: collapse;
 width: 100%;
 & td,& th {
  border: 1px solid oklch(.897547 0 0);
  padding: 8px
 }
 & tr {
  &:nth-child(2n) {
   background-color: oklch(.961151 0 0)
  }
  &:hover {
   background-color: oklch(.897547 0 0)
  }
 }
 & th {
  padding-top: 12px;
  padding-bottom: 12px;
  text-align: left;
  background-color: oklch(.673098 .162442 144.208259);
  color: oklch(1 0 0)
 }
}
```

### Shorthands

Shorthand properties are computed and default values are removed. The longhands are merged into the shorthand when
every longhand is declared: the default values are only applied when a shorthand is expanded, `margin-top: 1px;
margin-left: 2px` is kept. A shorthand overrides the longhands declared before it, `margin-top: 1px; margin: 2px` is
`margin: 2px`.

```ts
import {transform} from '@tbela99/css-parser';

const css = `

.table {

    margin-left: 25px;
    margin-top: 20px;
    margin-right: 25px;
    margin-bottom: 15px;
}
    
`;
const result = await transform(css, {

            beautify: true,
        }
);

console.log(result.code);

```

Output:

```css
.table {
 margin: 20px 25px 15px
}
```

### Computed shorthands properties

Below is the list of computed shorthands properties. Minification is fully supported for the properties with a checkmark.

- [x] all
- [x] animation
- [x] animation-range
- [x] background
- [x] border
- [x] border-block
- [x] border-block-end
- [x] border-block-start
- [x] border-block-width
- [x] border-block-style
- [x] border-block-color
- [x] border-bottom
- [x] border-color
- [x] border-image
- [x] border-inline
- [x] border-inline-end
- [x] border-inline-start
- [x] border-inline-width
- [x] border-inline-style
- [x] border-inline-color
- [x] border-left
- [x] border-radius
- [x] border-right
- [x] border-style
- [x] border-top
- [x] border-width
- [x] column-rule
- [x] columns
- [x] container
- [x] contain-intrinsic-size
- [x] flex
- [x] flex-flow
- [x] font
- [x] font-synthesis
- [x] font-variant
- [x] gap
- [x] grid
- [x] grid-area
- [x] grid-column
- [x] grid-row
- [x] grid-template
- [x] inset
- [x] inset-block
- [x] inset-inline
- [x] list-style
- [x] margin
- [x] margin-block
- [x] margin-inline
- [x] mask
- [x] mask-border
- [x] offset
- [x] outline
- [x] overflow
- [x] overscroll-behavior
- [x] padding
- [x] padding-block
- [x] padding-inline
- [x] place-content
- [x] place-items
- [x] place-self
- [x] position-try
- [x] scroll-margin
- [x] scroll-margin-block
- [x] scroll-margin-inline
- [x] scroll-padding
- [x] scroll-padding-block
- [x] scroll-padding-inline
- [x] scroll-timeline
- [x] text-box
- [x] text-decoration
- [x] text-emphasis
- [x] text-wrap
- [x] transition
- [x] view-timeline
- [x] -webkit-text-stroke
- [x] -webkit-border-before
- [x] -webkit-mask-box-image

### UTF-8 escape sequence

UTF-8 escape sequences are decoded and replaced by their corresponding characters.

------
[← CSS Modules](./css-module.md) | [Custom Transform →](./transform.md) 