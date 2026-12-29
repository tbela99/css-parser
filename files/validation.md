---
title: Validation
description: "Validate CSS with CSS-Parser against the W3C CSS definitions: lenient validation, validation errors and the validation state of the AST nodes."
group: Documents
category: Guides
---

## Validation

Validation is powered by the CSS definitions of the W3C specifications ([@webref/css](https://github.com/w3c/webref/tree/main/packages/css)) and can be enabled using the [`validation`](../docs/interfaces/node.ParserOptions.html#validation) parser option.

The `validation` option controls which declarations are validated and reported. The [`lenient`](#lenient-validation) option controls whether a declaration that fails the validation is kept. The declarations used to compute a shorthand or to remove a duplicate are always validated, the other declarations are validated when `validation` is `true`:

- `true` — Validates all CSS declaration nodes. A declaration that fails the validation is reported (action `drop`). It is preserved and marked `EnumAstNodeStatus.ValidationFailed` with `lenient: true` (the default), dropped and marked `EnumAstNodeStatus.Invalid` with `lenient: false`.
- `false` (default) — Validates declaration nodes only when they are used to compute a shorthand or to remove a duplicate. A declaration that fails the validation is marked `EnumAstNodeStatus.ValidationFailed` and preserved, it is not reported.

A declaration that fails the validation never replaces a valid declaration: it is kept after it, like a fallback.

| | `lenient: true` (default) | `lenient: false` |
|---|---|---|
| `validation: false` (default) | preserved, not reported | preserved, not reported |
| `validation: true` | preserved (`ValidationFailed`), reported | dropped (`Invalid`), reported |

CSS rules and at-rules are always validated, regardless of the `validation` setting.

```ts
import {transform} from "@tbela99/css-parser";

const css = `.a{margin: 1px; margin: foo(1); margin-top: 2px}`;

console.debug((await transform(css, {validation: true, lenient: false})).code);
// .a{margin:2px 1px 1px}

console.debug((await transform(css, {validation: true})).code);
// .a{margin:1px;margin:foo(1);margin-top:2px}, margin: foo(1) is reported

console.debug((await transform(css)).code);
// .a{margin:1px;margin:foo(1);margin-top:2px}
```

```ts


import {transform} from "@tbela99/css-parser";
import type {TransformOptions} from "@tbela99/css-parser";

const options: TransformOptions = {

    validation: true,
    lenient: false,
    beautify: true,
    preserveDeclarations: 'height'
};

const css = `

@supports(height: 30pti) {

    .foo {

            height: calc(100px * 2/ 15);
            height: 'new';
            height: auto;
    }
}
`;

const result = await transform(css, options);
console.debug(result.code);

// @supports (height:30pti) {
//  .foo {
//   height: calc(40px/3);
//   height: auto
//  }
// }
```

## Lenient validation

The [lenient](../docs/interfaces/node.ParserOptions.html#lenient) option controls the handling of the unknown declarations and at-rules: the declarations of the rules, the at-rule descriptors and the at-rules that have no syntax definition. It applies whatever the value of `validation`:

- `true` (default) — The unknown nodes are preserved (`foo: #333`, `@unknown {}`, the rules in the block of an unknown at-rule), they are marked `EnumAstNodeStatus.Unknown`. An unknown at-rule is reported with the action `ignore`.
- `false` — The unknown nodes are rejected, an error is reported with the action `drop`.

The custom properties and the `composes` declarations of CSS modules are not unknown declarations.

```ts
import {transform} from "@tbela99/css-parser";

const css = `.a{foo: #333; color: red}`;

console.debug((await transform(css)).code);
// .a{foo:#333;color:red}

console.debug((await transform(css, {lenient: false})).code);
// .a{color:red}
```

## Strict parsing

By default, the parser follows the error recovery rules of CSS: the end of the input closes the functions, the parentheses, the brackets, the blocks, the rules and the at-rules that are still open. With `strict: true`, the input is not patched: a statement or a node that is still open at the end of the input is dropped, and an `unexpected end of input` error is reported.

```ts
import {transform} from "@tbela99/css-parser";

const css = `.a { color: rgb(1 2 3`;

console.debug((await transform(css)).code);
// .a{color:#010203}

console.debug((await transform(css, {strict: true})).code);
// (empty)
```

The syntax matcher functions accept the same `strict` argument, see [the syntax matcher](./syntax.md#strict-matching).

## Validation errors

Validation errors are returned with [parse result](../docs/interfaces/node.ParseResult.html) or [transform result](../docs/classes/node.TransformResult.html).
Check the [typescript definition](../docs/interfaces/node.ErrorDescription.html) of ErrorDescription for more details.

The `node` of an error is the token that is not valid, not the declaration, and its `location` (`[source, line, column]`) is the location of that token, so a linter can point to it:

- `color: hsl(from red h s l / max(alpha, 50%))`: `50%` (the channel keyword `alpha` is a number)
- `width: calc(1px + 2deg)`: `2deg`
- `color: rgb(1 2 3 / 4 5)`: `5`
- `color: lab(1, 2, 3)`: the first `,`
- `transition: 1s foo bar`: `bar`
- `@keyframes a b {}`: `b`
- a missing argument points to the color: `color: rgb(1 2)`

```ts
import {transform} from "@tbela99/css-parser";

const result = await transform(`.a{color:hsl(from red h s l / max(alpha, 50%))}`, {validation: true});

for (const error of result.errors) {

    console.debug(error.message, result.arena.toPlainObject(error.node), error.location);
}

// could not match syntax { typ: 15, val: 50, loc: {...} } [ '', 1, 42 ]
// incompatible types in math function in hsl() { typ: 15, val: 50, loc: {...} } [ '', 1, 42 ]
```

## Ast nodes validation state

Validation results are available through the node's `state` property (`arena.getState(id)`), while detailed validation errors can be accessed from the node's `errors` property (`arena.getErrors(id)`).

The following example prints the validation state of each node, along with any validation error details.

```ts

import {EnumToken, EnumAstNodeStatus, transformSync} from "@tbela99/css-parser";
import type {AstArena, TransformSyncOptions, VisitorSyncNodeMap, AstAtRule, AstRule, AstDeclaration} from "@tbela99/css-parser";

const options: TransformSyncOptions = {

    beautify: true,
    validation: true,
    visitor: {
        AtRule: (arena: AstArena, id: AstAtRule) => {

            const node = arena.toObject(id);
            console.debug('>>> ' + node.nam, '\n state: ' + EnumAstNodeStatus[node.state], '\n errors:', node.errors)
        },
        Rule: (arena: AstArena, id: AstRule) => {

            const node = arena.toObject(id);
            console.debug('>>> ' + node.sel, '\n state: ' + EnumAstNodeStatus[node.state], '\n errors:', node.errors)
        },
        Declaration: (arena: AstArena, id: AstDeclaration) => {

            const node = arena.toObject(id);
            console.debug('>>> ' + node.nam, '\n state: ' + EnumAstNodeStatus[node.state], '\n errors:', node.errors)
        }
    } as VisitorSyncNodeMap
};

const css = `

.xl\\:stats-horizontal:where([dir="rtl"], [dir="rtl"] *),
.prose :where(tbody tr, thead):not(:where([class~="not-prose"] *)),
.prose :where(code):not(:where([class~="not-prose"] *, pre *)) {
  noise: 0.5;
}
@supports not selector(:has(*)) {
  noise: 0.5;
}
.table-bordered > :not(caption) > * {
    border-width: var(--bs-border-width) 0
}

.table-bordered > :not(caption) > * > * {
    border-width: 0 var(--bs-border-width);
    line-height: auto;
}
`;

const result = transformSync(css, options);

// > >>> .xl\:stats-horizontal:where([dir=rtl],[dir=rtl] *),.prose :where(tbody tr,thead):not(:where([class~=not-prose] *)),.prose :where(code):not(:where([class~=not-prose] *,pre *)) 
// >  state: Validated 
// >  errors: null
// > >>> noise 
// >  state: Unknown 
// >  errors: null
// > >>> supports 
// >  state: Validated 
// >  errors: null
// > >>> noise 
// >  state: Unknown 
// >  errors: null
// > >>> .table-bordered>:not(caption)>* 
// >  state: Validated 
// >  errors: null
// > >>> border-width 
// >  state: Validated 
// >  errors: null
// > >>> .table-bordered>:not(caption)>*>* 
// >  state: Validated 
// >  errors: null
// > >>> border-width 
// >  state: Validated 
// >  errors: null
// > >>> line-height 
// >  state: ValidationFailed 
// >  errors: [
// >   {
// >     action: 'drop',
// >     message: 'could not match syntax',
// >     node: 88, // the token auto: arena.toPlainObject(88) is { typ: 8, val: 'auto', ... }
// >     syntax: { typ: 28, chi: [Array] },
// >     location: [ '', 17, 18 ]
// >   }
// > ]

```

## Overriding Node Validation State

A node's validation state can be overridden using node visitors. The `state` property type is [`EnumAstNodeStatus`](../enums/node.EnumAstNodeStatus.html) value.

By default, nodes with any of the following states are discarded unless their state is overridden by a visitor:

- `EnumAstNodeStatus.Invalid`
- `EnumAstNodeStatus.Disallowed`
- `EnumAstNodeStatus.Unknown` (preserved when `lenient` is `true`, the default)
- `EnumAstNodeStatus.Unparsed`
- `EnumAstNodeStatus.Malformed`

A declaration that does not match its syntax is `EnumAstNodeStatus.Invalid` when `validation` is `true` and `lenient` is `false`, `EnumAstNodeStatus.ValidationFailed` otherwise.

In the example below, the node's validation state is changed from `EnumAstNodeStatus.Invalid` to `EnumAstNodeStatus.ValidationFailed`, causing the node to be preserved in the output instead of being discarded.

```ts

import {EnumAstNodeStatus, transformSync} from "@tbela99/css-parser";
import type {AstArena, AstAtRule, TransformSyncOptions, VisitorSyncNodeMap} from "@tbela99/css-parser";


const options: TransformSyncOptions = {

    beautify: true,
    validation: true,
    visitor: {
        AtRule: (arena: AstArena, id: AstAtRule) => {

            // the object view reads and writes the arena
            const node = arena.toObject(id);

            if (node.state == EnumAstNodeStatus.Invalid) {

                node.state = EnumAstNodeStatus.ValidationFailed;
            }
        },
    } as VisitorSyncNodeMap
};

const css = `

@supports 1 {

    .foo {

            height: calc(100px * 2/ 15);
            height: 'new';
            height: auto;
    }
}
`;

const result = transformSync(css, options);
console.debug(result.code);
```

## Syntax matcher

To validate a value without parsing a stylesheet, to trace which syntaxes matched a declaration, or to add your own
syntaxes, see the [syntax matcher](./syntax.md).

## Syntax definitions

The syntaxes are generated from the consolidated CSS definitions of the W3C specifications
([@webref/css](https://github.com/w3c/webref/tree/main/packages/css)) by `npm run syntax-update` (`scripts/webref.ts`).
The fixes of the specification syntaxes are maintained in `scripts/local-patch.json`.

## Performance

- a declaration value is validated once per distinct value: the result is cached by syntax and by value (the content of
  the strings is not part of the key)
- the alternatives of a syntax (`<length> | auto | <color>`) are indexed by the tokens they may start with: only the
  alternatives that may match the first token of the value are matched. the first tokens of a syntax are computed once,
  the references to the other syntaxes are resolved when they are computed

------
[← Architecture](./architecture.md) | [Syntax Matcher →](./syntax.md)