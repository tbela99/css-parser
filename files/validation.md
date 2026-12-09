---
title: Validation
description: "Validate CSS with CSS-Parser against the W3C CSS definitions: lenient validation, validation errors and the validation state of the AST nodes."
group: Documents
category: Guides
---

## Validation

Validation is powered by the CSS definitions of the W3C specifications ([@webref/css](https://github.com/w3c/webref/tree/main/packages/css)) and can be enabled using the [`validation`](../docs/interfaces/node.ParserOptions.html#validation) parser option.

The `validation` option controls the handling of the declarations that fail the syntax validation. The declarations used to compute a shorthand are always validated, the other declarations are validated when `validation` is `true`:

- `true` — Validates all CSS declaration nodes. A declaration that fails the validation is marked `EnumAstNodeStatus.Invalid` and dropped, an error is reported.
- `false` (default) — Validates declaration nodes only when they are used to compute a shorthand. A declaration that fails the validation is marked `EnumAstNodeStatus.ValidationFailed` and preserved.

CSS rules and at-rules are always validated, regardless of the `validation` setting.

```ts
import {transform} from "@tbela99/css-parser";

const css = `.a{margin: 1px; margin: foo(1); margin-top: 2px}`;

console.debug((await transform(css, {validation: true})).code);
// .a{margin:2px 1px 1px}

console.debug((await transform(css)).code);
// .a{margin:1px;margin:foo(1);margin-top:2px}
```

```ts


import {transform, TransformOptions} from "@tbela99/css-parser";

const options: TransformOptions = {

    validation: true,
    beautify: true,
    removeDuplicateDeclarations: 'height'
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

// <empty>
```

## Lenient validation

The [lenient](../docs/interfaces/node.ParserOptions.html#lenient) option controls the handling of the unknown declarations and at-rules: the properties, the at-rule descriptors and the at-rules that have no syntax definition. It applies whatever the value of `validation`:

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

## Validation errors

Validation errors are returned with [parse result](../docs/interfaces/node.ParseResult.html) or [transform result](../docs/interfaces/node.TransformResult.html).
Check the [typescript definition](../docs/interfaces/node.ErrorDescription.html) of ErrorDescription for more details.


```ts

console.debug(result.errors);
```

## Ast nodes validation state

Validation results are available through the node's `state` property (`arena.getState(id)`), while detailed validation errors can be accessed from the node's `errors` property (`arena.getErrors(id)`).

The following example prints the validation state of each node, along with any validation error details.

```ts

import {EnumToken, EnumAstNodeStatus, transformSync} from "@tbela99/css-parser";
import type {AstArena, TransformSyncOptions, VisitorNodeMap, AstAtRule, AstRule, AstDeclaration} from "@tbela99/css-parser";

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
    } as VisitorNodeMap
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
// >  errors: []
// > >>> noise 
// >  state: Unknown 
// >  errors: []
// > >>> supports 
// >  state: Validated 
// >  errors: []
// > >>> noise 
// >  state: Unknown 
// >  errors: []
// > >>> .table-bordered>:not(caption)>* 
// >  state: Validated 
// >  errors: []
// > >>> border-width 
// >  state: Validated 
// >  errors: []
// > >>> .table-bordered>:not(caption)>*>* 
// >  state: Validated 
// >  errors: []
// > >>> border-width 
// >  state: Validated 
// >  errors: []
// > >>> line-height 
// >  state: ValidationFailed 
// >  errors: [
// >   {
// >     action: "drop",
// >     message: "could not match syntax",
// >     node: { typ: 7, val: "auto" },
// >     location: {
// >       src: "",
// >       sta: { ind: 444, lin: 17, col: 18 },
// >       end: { ind: 449, lin: 17, col: 23 }
// >     },
// >     syntax: {
// >       typ: 28,
// >       chi: [ [ [Object] ], [ [Object] ], [ [Object] ], [ [Object] ] ]
// >     }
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

A declaration that does not match the syntax of its property is `EnumAstNodeStatus.Invalid` when `validation` is `true`, `EnumAstNodeStatus.ValidationFailed` otherwise.

In the example below, the node's validation state is changed from `EnumAstNodeStatus.Invalid` to `EnumAstNodeStatus.ValidationFailed`, causing the node to be preserved in the output instead of being discarded.

```ts

import {EnumAstNodeStatus, transformSync} from "@tbela99/css-parser";
import type {AstArena, AstAtRule, TransformSyncOptions, VisitorNodeMap} from "@tbela99/css-parser";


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
    } as VisitorNodeMap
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
[← Architecture](./architecture.md) | [CSS Module →](./css-module.md)