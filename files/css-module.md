---
title: CSS Modules
group: Documents
category: Guides
---

# CSS Modules

CSS module is a feature that allows you to use CSS classes in a way that is safe from conflicts with other classes in the same project.
To enable CSS module support, pass the `module` option to the parse() or transform() function.
For a detailed explanation of the module options, see the [module options](../docs/interfaces/node.ParserOptions.html#module) section.

```typescript

parse(css, {module: boolean | ModuleCaseTransformEnum | ModuleScopeEnumOptions | ModuleOptions});
transform(css, {module: boolean | ModuleCaseTransformEnum | ModuleScopeEnumOptions | ModuleOptions});

```

## Scope

The `scoped` option is used to configure the scope of the generated class names.

### Local scope

This is the default scope.

```typescript

import {transform, ModuleScopeEnumOptions} from "@tbela99/css-parser";
import type {TransformResult} from "@tbela99/css-parser";

const css = `
.className {
  background: red;
  color: yellow;
}

.subClass {
  composes: className;
  background: blue;
}
`;

let result: TransformResult = await transform(css, {

    beautify: true,
    module: {scoped: ModuleScopeEnumOptions.Local
    }
});

console.log(result.code);
```

Output:

```css
.className_vimvb {
 background: red;
 color: #ff0
}
.subClass_sfjs8 {
 background: blue
}
```

### Global scope

The class names are not scoped unless they are scoped using :local or :local()

```typescript

result = await transform(css, {

    beautify: true,
    module: {scoped: ModuleScopeEnumOptions.Global
    }

});

console.log(result.code);
```

Output:

```css
.className {
    background: red;
    color: #ff0
}
.subClass {
    background: blue
}
```

### ICSS scope

Export CSS using ICSS format 
```typescript

 result = await transform(css, {

    beautify: true,
    module: {scoped: ModuleScopeEnumOptions.ICSS
    }

});

console.log(result.code);
```

Output:

```css
:export {
    className: className_vjnt1;
    subClass: subClass_sgkqy className_vjnt1;
}
.className_vjnt1 {
    background: red;
    color: #ff0
}
.subClass_sgkqy {
    background: blue
}
```

### Pure scope

Require the use at least one id or class in selectors. It will throw an error it there are no id or class name in the selector.

```typescript

 result = await transform(css, {

    beautify: true,
    module: {scoped: ModuleScopeEnumOptions.Pure
    }

});

console.log(result.code);
```

Output:

```css
.className {
    background: red;
    color: #ff0
}
.subClass {
    background: blue
}
```

### Shortest Scope

Produce short scope names.

```typescript

result = await transform(css, {

    beautify: true,
    module: {scoped: ModuleScopeEnumOptions.Shortest
    }

});

console.log(result.code);
```

Output:

```css
.a {
    background: red;
    color: #ff0
}
.b {
    background: blue
}
```

### Mixing scopes

Scopes can be mixed using the bitwise OR operator '|'

```typescript

 result = await transform(css, {

    beautify: true,
    module: {scoped: ModuleScopeEnumOptions.Pure | ModuleScopeEnumOptions.Global | ModuleScopeEnumOptions.ICSS
    }

});

console.log(result.code);
```

## Class composition

Class composition is supported using the `composes` property.

```typescript

import {transform, TransformOptions} from "@tbela99/css-parser";

const options: TransformOptions = {

    module: true,
    beautify: true,
};

const result = await transform(`
.goal .bg-indigo {
  background: indigo;
}

.indigo-white {
  composes: bg-indigo title;
  color: white;
}
`, options);

console.log(result.code);
console.log(result.mapping);


```

Generated css code:

```css
.goal_r6ajz .bg-indigo_gx1aq {
 background: indigo
}
.indigo-white_whlua {
 color: #fff
}
```
Generated class mapping:

```json

{
    "goal": "goal_r6ajz",
    "bg-indigo": "bg-indigo_gx1aq",
    "indigo-white": "indigo-white_whlua bg-indigo_gx1aq title_qvz8o",
    "title": "title_qvz8o"
}
```

Classes can be composed from other files as well as the global scope

```typescript

import {transform, TransformOptions} from "@tbela99/css-parser";

const options: TransformOptions = {

    module: true,
    beautify: true,
};

const result = await transform(`
.goal .bg-indigo {
  background: indigo;
}

.indigo-white {
  composes: bg-indigo;
  composes: title block ruler from global;
  composes: bg-indigo title from './other-file.css';
  color: white;
}
`, options);

```

## Naming

The `naming` option is used to configure the case of the generated class names as well as the class mapping. 

### Ignore Case

No case transformation

```typescript

import {transform, ModuleCaseTransformEnum} from '@tbela99/css-parser';
import type {TransformResult} from '@tbela99/css-parser';

let css = `

:local(.class-name) {
  background: red;
  color: yellow;
}

:local(.sub-class) {
  composes: class-name;
  background: blue;
`;

let result = await transform(css, {

    beautify: true,
    module: {
        naming: ModuleCaseTransformEnum.IgnoreCase
    }

});

console.log(result.code);
```
### Camel case

Use camel case for the mapping key names

```typescript

import {transform, ModuleCaseTransformEnum} from '@tbela99/css-parser';
import type {TransformResult} from '@tbela99/css-parser';

let css = `

:local(.class-name) {
  background: red;
  color: yellow;
}

:local(.sub-class) {
  composes: class-name;
  background: blue;
`;

let result = await transform(css, {

    beautify: true,
    module: {
        naming: ModuleCaseTransformEnum.CamelCase
    }

});

console.log(result.code);
```
Generated css:
```css
.class-name_afjs8 {
 background: red;
 color: #ff0
}
.sub-class_neir7 {
 background: blue
}
```
Generated mapping:

```ts
console.log(result.mapping);
```
```json
{
 "className": "class-name_afjs8",
 "subClass": "sub-class_neir7 class-name_afjs8"
}
```

### Camel case only

Use camel case key names and the scoped class names.

```typescript

import {transform, ModuleCaseTransformEnum} from '@tbela99/css-parser';
import type {TransformResult} from '@tbela99/css-parser';

let css = `

:local(.class-name) {
  background: red;
  color: yellow;
}

:local(.sub-class) {
  composes: class-name;
  background: blue;
`;

let result = await transform(css, {

    beautify: true,
    module: {
        naming: ModuleCaseTransformEnum.CamelCaseOnly
    }

});

console.log(result.code);
```
Generated css:

```css
.className_afjs8 {
 background: red;
 color: #ff0
}
.subClass_neir7 {
 background: blue
}
```
Generated mapping:

```ts
console.log(result.mapping);
```
```json
{
 "className": "className_afjs8",
 "subClass": "subClass_neir7 className_afjs8"
}
```

### Dash case

Use dash case for the mapping key names

```typescript

import {transform, ModuleCaseTransformEnum} from '@tbela99/css-parser';
import type {TransformResult} from '@tbela99/css-parser';

let css = `

:local(.className) {
  background: red;
  color: yellow;
}

:local(.subClass) {
  composes: className;
  background: blue;
}
`;

let result = await transform(css, {

    beautify: true,
    module: {
        naming: ModuleCaseTransformEnum.DashCase
    }

});

console.log(result.code);
```
Generated css:

```css
.className_vimvb {
 background: red;
 color: #ff0
}
.subClass_sfjs8 {
 background: blue
}
```
Generated mapping:

```ts
console.log(result.mapping);
```
```json
{
 "class-name": "className_vimvb",
 "sub-class": "subClass_sfjs8 className_vimvb"
}
```

### Dash case only

Use dash case key names and the scoped class names.

```typescript

import {transform, ModuleCaseTransformEnum} from '@tbela99/css-parser';
import type {TransformResult} from '@tbela99/css-parser';

let css = `

:local(.className) {
  background: red;
  color: yellow;
}

:local(.subClass) {
  composes: className;
  background: blue;
}
`;

let result = await transform(css, {

    beautify: true,
    module: {
        naming: ModuleCaseTransformEnum.DashCaseOnly
    }

});

console.log(result.code);
```
Generated css:

```css
.class-name_vimvb {
 background: red;
 color: #ff0
}
.sub-class_sfjs8 {
 background: blue
}
```
Generated mapping:

```ts
console.log(result.mapping);
```
```json
{
 "class-name": "class-name_vimvb",
 "sub-class": "sub-class_sfjs8 class-name_vimvb"
}
```

## Pattern

The `pattern` option is used to configure the generated scoped names.

```typescript

import {transform, ModulePatternEnum} from '@tbela99/css-parser';
import type {TransformResult} from '@tbela99/css-parser';

const css = `
.className {
  background: red;
  color: yellow;
}

.subClass {
  composes: className;
  background: blue;
}
`;

let result: TransformResult = await transform(css, {

    beautify: true,
    module: {
        pattern: '[local]-[hash:sha256]'
    }

});

console.log(result.code);
```
Generated css:

```css
.className-b629f {
 background: red;
 color: #ff0
}
.subClass-a0c35 {
 background: blue
}
```
Generated mapping:

```ts
console.log(result.mapping);
```
```json
{
    "className": "className-b629f",
    "subClass": "subClass-a0c35 className-b629f"
}
```
The supported placeholders are:
- name: the file base name without the extension
- hash: the file path hash
- local: the local name
- path: the file path
- folder: the folder name
- ext: the file extension

The pattern placeholders can optionally have a maximum number of characters:
```
pattern: '[local:2]-[hash:5]'
```
The hash pattern can take an algorithm, a maximum number of characters or both:
```
pattern: '[local]-[hash:base64:5]'
```
or
```
pattern: '[local]-[hash:5]'
```
or
```
pattern: '[local]-[hash:sha1]'
```

Supported hash algorithms are:
- base64
- hex
- base64url
- sha1
- sha256
- sha384
- sha512
------

[← Validation](./validation.md) | [Minification →](./minification.md)  