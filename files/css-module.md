---
title: CSS Modules
description: "CSS modules with CSS-Parser: scoped class names, composes, @value, the ICSS, global, pure and shortest scopes, naming and scoped name patterns."
group: Documents
category: Guides
---

# CSS Modules

CSS modules make the names of a stylesheet local to it: each class name gets a unique suffix, so two stylesheets can
use the same name without conflicts. The result has a `mapping` from the names you wrote to the names in the CSS.

```typescript
import { transform } from "@tbela99/css-parser";

const result = await transform(`.button { color: red }`, { module: true, beautify: true });

console.log(result.code);
console.log(result.mapping);
```

```css
.button_ohlua {
 color: red
}
```

```json
{ "button": "button_ohlua" }
```

The `module` option works with `parse()` and `transform()`. It takes one of these values:

- `true`: the default settings
- flags of `ModuleScopeEnumOptions` and `ModuleCaseTransformEnum`, combined with `|`:
  `module: ModuleScopeEnumOptions.ICSS | ModuleCaseTransformEnum.CamelCase`
- an object with the settings below, see [ModuleOptions](../docs/interfaces/node.ParserOptions.html#module)

| Setting              | Default                                                      | Description                                  |
|----------------------|--------------------------------------------------------------|----------------------------------------------|
| `scoped`             | `ModuleScopeEnumOptions.Local`                               | how the names are scoped, see [Scope](#scope) |
| `naming`             | `ModuleCaseTransformEnum.IgnoreCase`                         | the case of the names, see [Naming](#naming) |
| `pattern`            | `[local]_[hash]`, or `[local]_[hash]_[name]` with a file path | the scoped names, see [Pattern](#pattern)   |
| `hashLength`         | `5`                                                          | the length of `[hash]`                       |
| `filePath`           | the `src` option                                             | the file path used by the pattern            |
| `generateScopedName` |                                                              | your function that makes the scoped names    |

CSS modules turn on `Features.EXPAND_NESTING_RULES`: the nested rules are flattened, and their names are scoped too.

## What is scoped

- the class names: `.card`, also in the prelude of `@scope (.card)`
- the custom properties: `--gap`, and the names of the `@property` rules
- the animations: `@keyframes fade` and `animation: fade 1s`
- the grid areas and lines: `grid-template-areas`, `grid-template-columns`, `grid-column-start`...

The ids, the element names and the other selectors are kept.

```css
#main .card { --gap: 4px; animation: fade 1s }
@keyframes fade { from { opacity: 0 } }
```

```css
#main .card_krv4k {
 --gap_k15eu: 4px;
 animation: fade_qnr0g 1s
}
@keyframes fade_qnr0g {
 0% {
  opacity: 0
 }
}
```

`:global()` keeps a class name as is. `:local()` marks a name as local, which is already the default:

```css
.a :global(.b) { color: red }
```

```css
.a_r8cl1 .b {
 color: red
}
```

Without parentheses, `:global` applies to the rest of the selector, until `:local`. `:global { … }` applies to its rules:

```css
:global .a :local .b { color: red }
:global { .c { color: navy } }
```

```css
.a .b_qx1aq {
 color: red
}
.c {
 color: navy
}
```

## Composition

`composes` adds the class names of other rules to the mapping of a class. The declaration is removed from the CSS:

```css
.title { font-weight: bold }
.heading {
  composes: title;
  color: navy;
}
```

```json
{
  "title": "title_qvz8o",
  "heading": "heading_gx1aq title_qvz8o"
}
```

A class can also be composed from the global scope or from another file:

```css
.button {
  composes: btn btn-primary from global;
  composes: title from "./typography.css";
}
```

The global names are added as is. The names from the file are scoped as they are in that file.
`composes ... from "file"` is not supported by `parseSync()` and `transformSync()`.

## Values

`@value` imports the values another stylesheet exports. The names are replaced by their values:

```css
/* colors.css */
@value blue: #0c77f8;
@value red: #ff0020;
```

```css
@value colors: "./colors.css";
@value blue, red from colors;

.button {
  color: blue;
  background: red;
}
```

```css
.button_ohlua {
 color: #0c77f8;
 background: #ff0020
}
```

A value the file does not export is reported in `errors`. `@value` imports are not supported by `parseSync()` and
`transformSync()`.

## Scope

The `scoped` setting takes one or more flags of `ModuleScopeEnumOptions`, combined with `|`:

| Flag       | Effect                                                                  |
|------------|-------------------------------------------------------------------------|
| `Local`    | the default: the names are scoped                                       |
| `Global`   | the names are kept as is (`scoped: false` does the same)                |
| `ICSS`     | the mapping is also written in the CSS, in an `:export` rule            |
| `Shortest` | the shortest names: `a`, `b`, `c`... The pattern is ignored             |
| `Pure`     | every selector must have a class or an id, an error is thrown otherwise |

```typescript
import { transform, ModuleScopeEnumOptions } from "@tbela99/css-parser";

const result = await transform(`
.title { font-weight: bold }
.heading { composes: title; color: navy }
`, { module: { scoped: ModuleScopeEnumOptions.ICSS | ModuleScopeEnumOptions.Shortest }, beautify: true });
```

```css
:export {
 title: a;
 heading: b a;
}
.a {
 font-weight: 700
}
.b {
 color: navy
}
```

With `ICSS`, the classes composed from other files are also listed in an `:import` rule and in
`result.importMapping`.

With `Pure`, `div { color: red }` throws `pure module: No id or class found in selector 'div' at '1:1'`.

## Naming

The `naming` setting changes the case of the keys of the mapping. With the `...Only` flags, it also changes the names
in the CSS. For `.class-name { color: red }`:

| `naming`                                | CSS                 | Mapping                                |
|-----------------------------------------|---------------------|----------------------------------------|
| `ModuleCaseTransformEnum.IgnoreCase`    | `.class-name_afjs8` | `{ "class-name": "class-name_afjs8" }` |
| `ModuleCaseTransformEnum.CamelCase`     | `.class-name_afjs8` | `{ "className": "class-name_afjs8" }`  |
| `ModuleCaseTransformEnum.CamelCaseOnly` | `.className_afjs8`  | `{ "className": "className_afjs8" }`   |

And for `.className { color: red }`:

| `naming`                               | CSS                 | Mapping                                |
|----------------------------------------|---------------------|----------------------------------------|
| `ModuleCaseTransformEnum.DashCase`     | `.className_vimvb`  | `{ "class-name": "className_vimvb" }`  |
| `ModuleCaseTransformEnum.DashCaseOnly` | `.class-name_vimvb` | `{ "class-name": "class-name_vimvb" }` |

## Pattern

The `pattern` setting builds the scoped names from these placeholders:

| Placeholder | Value                                                                    |
|-------------|--------------------------------------------------------------------------|
| `[local]`   | the name in the CSS                                                      |
| `[hash]`    | a hash of the name and of the file path                                  |
| `[name]`    | the file name, without the extension                                     |
| `[ext]`     | the file extension                                                       |
| `[folder]`  | the folder of the file                                                   |
| `[path]`    | the file path, with `_` in place of the characters that are not allowed |

The file path is `filePath`, or the `src` option. A placeholder can be shortened with a length: `[local:3]`. `[hash]`
takes a length, an algorithm, or both: `[hash:8]`, `[hash:sha256]`, `[hash:sha256:8]`.

```typescript
const result = await transform(`.button { color: red }`, {
    src: "src/components/button.module.css",
    module: { pattern: "[name]__[local]--[hash:sha256:6]" },
});
// .button__button--6768f4{color:red}
```

The algorithms are `sha1`, `sha256`, `sha384` and `sha512`. The `sha` algorithms are not supported by `parseSync()`
and `transformSync()`. `hex`, `base64` and `base64url` are encodings: they encode the name instead of hashing it. With
a short length, the names that start with the same characters get the same suffix.

`generateScopedName` replaces the pattern with your own function:

```typescript
const result = await transform(`.button { color: red }`, {
    module: { generateScopedName: (localName, filePath, pattern, hashLength) => `app-${localName}` },
});
// .app-button{color:red}
```

------

[← Validation](./validation.md) | [Minification →](./minification.md)
