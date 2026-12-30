---
title: Custom Transform
description: "Transform the CSS AST with visitors: the function, object and array syntaxes, enter and leave handlers, and examples that change, add or replace nodes."
group: Documents
category: Guides
---

## Custom transform

The `visitor` option runs your functions on the nodes of the tree, after it is parsed and before it is minified (see
[Architecture](./architecture.md#transform-the-tree)). Use it to read, change, add or remove nodes, or to build
reusable [plugins](./plugins.md). See [VisitorNodeMap](../docs/interfaces/node.VisitorNodeMap.html) for the types.

A handler receives the [arena](../docs/classes/node.AstArena.html) and the id of the node: `handler(arena, id)`. The
nodes and the tokens are numbers, and everything else is read from the arena: `arena.getType(id)`,
`arena.getName(id)`, `arena.getParent(id)`... and changed with the methods of the arena (`arena.setNameString(id, name)`,
`arena.appendChildren(id, ...nodes)`...):

```ts
import { transform } from "@tbela99/css-parser";

const result = await transform(`.a { height: 10px; margin: 0 }`, {
    visitor: {
        Declaration(arena, id) {
            // compares the name without creating a string
            if (arena.stringEquals(arena.name[id], "height")) {
                arena.setNameString(id, "width");
            }
        },
    },
});

// .a{width:10px;margin:0}
```

A handler returns:

- nothing or `null`: the node is kept
- a node id, an object, or an array of them: they replace the node. Returning the node itself keeps it
- the plain objects ([PlainAstNode](../docs/interfaces/node.PlainAstNode.html),
  [PlainToken](../docs/types/node.PlainToken.html)) are allocated in the arena

New nodes can also be made with `arena.createDeclaration()`, `arena.createRule()`, `arena.createAtRule()`,
`arena.createToken()`, `arena.clone()`, `arena.import()` or
[parseDeclarations()](../docs/functions/node.parseDeclarations.html).

### Fast handlers

A handler runs once per node: keep it to the numbers and the methods of the arena.

- compare the strings, do not read them: `arena.stringEquals(arena.name[id], "height")`,
  `arena.equalsIgnoreCase(id, "nam", "HEIGHT")` and `arena.startsWith(id, "nam", "--")` compare the code units and
  create no string, `arena.getName(id) == "height"` creates one. With the N-API and WebAssembly builds, the
  comparison reads views of the Rust memory without calling Rust, reading the string copies it from Rust to
  JavaScript (see
  [Comparing strings without creating them](./arena.md#comparing-strings-without-creating-them)). Read a string
  only when it is needed: to log it, or to build a new one
- visit by name (`Declaration: { height() {} }`, see [Visiting by name](#visiting-by-name)): the handler is called
  only for the nodes of that name, it does not test the name
- use the methods of the arena instead of the object views and the plain objects: `arena.toObject(id)` and
  `arena.toPlainObject(id)` allocate an object per node, and the properties of a view read and write the arena one
  call at a time

| To                                  | Use                                                                                        |
|-------------------------------------|--------------------------------------------------------------------------------------------|
| read the type, the parent, a child  | `arena.getType(id)`, `arena.getParent(id)`, `arena.getFirstChild(id)`, `arena.getNextSibling(id)` |
| test a name or a value              | `arena.stringEquals(arena.name[id], str)`, `arena.equalsIgnoreCase(id, key, str)`, `arena.startsWith(id, key, str)` |
| rename, change a value              | `arena.setNameString(id, name)`, `arena.setValueString(id, value)`                         |
| create nodes                        | `arena.createDeclaration()`, `arena.createRule()`, `arena.createAtRule()`, `arena.createToken()`, `parseDeclarations(arena, css)` |
| copy nodes                          | `arena.clone(id, true)` (deep), `arena.import(source, id)`                                               |
| add nodes                           | `arena.appendChildren(id, ...nodes)`, `arena.prependChildren(id, ...nodes)`, or return them |
| replace, remove a node              | return the new nodes, or an empty array                                                    |

To add the same nodes in many places, parse them once and clone them: `parseDeclarations()` parses its text on each
call (15 to 30 µs), a deep clone copies the nodes in the arena (about 1 µs). Adding a declaration to the 38,119
rules of tailwind 2.0.4 takes 560 ms (TypeScript) to 1.1 s (Rust) with a `parseDeclarations()` per rule, and 30 to
40 ms with a template:

```ts
import { transform, parseDeclarations } from "@tbela99/css-parser";

let template: number[] | null = null;

await transform(`.a { color: red } .b { top: 0 }`, {
    visitor: {
        Rule(arena, id) {
            // parsed once, in the arena of the transform
            template ??= parseDeclarations(arena, "width: 3px").nodes;
            arena.appendChildren(id, ...template.map((node) => arena.clone(node, true)));
        },
    },
});

// .a,.b{width:3px}.b{top:0}.a{color:red}
```

The template belongs to the arena that parsed it: create it again for each `transform()` (`template = null`).

## Visitor syntax

The `visitor` option is a function, an object, or an array of functions and objects.

### Function

A function visits every node and token, like the key `All`. Write it as a method of the options, or name it `visitor`:

```ts
import { transform, EnumToken } from "@tbela99/css-parser";

await transform(`.a { color: red }`, {
    visitor(arena, id) {
        console.log(EnumToken[arena.getType(id)]);
    },
});

// StyleSheetNodeType
// RuleNodeType
// DeclarationNodeType
// Color (the short alias of ColorTokenType)
```

A function named after an [EnumToken](../docs/enums/node.EnumToken.html) visits only that type:

```ts
function UrlFunctionTokenType(arena, id) {
    console.log(arena.toObject(id));
}

await transform(`.a { background: url(star.gif) }`, { visitor: UrlFunctionTokenType });
```

### Object

An object maps the node types to their handlers:

- to visit every node of the type, pass a function as the value of the key. A function visits every node of its key's
  type:
    - `Declaration(arena, id) {}` visits every declaration
    - `AtRule(arena, id) {}` visits every at-rule
    - `KeyframesAtRule(arena, id) {}` visits every `@keyframes`
    - `Rule(arena, id) {}` visits every rule, the nested rules and the rules of the at-rules included
    - `KeyframesRule(arena, id) {}` visits every rule of a `@keyframes`: `from`, `50%`, `to`...
- to visit only some nodes, pass a mapped object: it visits only the nodes whose name is one of its keys. The key is
  the name capitalized after each `-`: `slide-in` is `slideIn`, see [Visiting by name](#visiting-by-name):
    - `Declaration: { width(arena, id) {} }` visits only the `width` declarations
    - `AtRule: { media(arena, id) {} }` visits only the `@media` at-rules
    - `KeyframesAtRule: { slideIn(arena, id) {} }` visits only `@keyframes slide-in`

  `Rule` and `KeyframesRule` have no mapped object: their function visits every rule.

| Key                                     | A function visits                         | Visiting by name                     |
|-----------------------------------------|-------------------------------------------|--------------------------------------|
| `Declaration`                           | every declaration                         | `{ marginTop: handler }`             |
| `AtRule`                                | every at-rule                             | `{ fontFace: handler }`              |
| `KeyframesAtRule`                       | every `@keyframes`                        | `{ slideIn: handler }`               |
| `Rule`                                  | every rule                                |                                      |
| `KeyframesRule`                         | every rule of a `@keyframes`: `from`, `50%`... |                                 |
| a name of [EnumToken](../docs/enums/node.EnumToken.html) | every node or token of that type: `UrlFunctionTokenType`, `ColorTokenType`, `StyleSheetNodeType`... | |
| `All`                                   | every node and token, like a function named `visitor` |                          |
| `Value`                                 | every token of the values: the values of the declarations, the preludes of the at-rules and their tokens | |

```ts
await transform(`.a { color: red; width: 1px } @media print { .b { width: 2px } } @font-face { font-family: Inter }`, {
    visitor: {
        // every declaration
        Declaration(arena, id) {
            console.log("declaration", arena.getName(id));
        },
        // only the @media at-rules
        AtRule: {
            media(arena, id) {
                console.log("@" + arena.getName(id));
            },
        },
    },
});

// declaration color
// declaration width
// @media
// declaration width
// declaration font-family
```

`All`, `visitor` and `Value` take the same forms as the other keys: a function, a function with their name, an
[array](#array) of visitors or of handlers, and the events of [Enter, visit, leave](#enter-visit-leave)
(`{ Value: { type: WalkerEvent.Enter, handler } }`). They differ by the nodes they visit:

```ts
import { parseSync, EnumToken } from "@tbela99/css-parser";

const css = `@media print { .a { color: red } }`;
const types = (visitor) => {
    const types = [];

    parseSync(css, { visitor: visitor((arena, id) => void types.push(EnumToken[arena.getType(id)])) });
    return types.join(" ");
};

// every node and token
console.log(types((handler) => ({ All: handler })));
console.log(types((handler) => function visitor(arena, id) { handler(arena, id); }));
// StyleSheetNodeType AtRuleNodeType Iden RuleNodeType DeclarationNodeType Color

// the tokens of the values
console.log(types((handler) => ({ Value: handler })));
// Iden Color
```

A key that is not in the table is ignored and reported in `errors`.

#### Visiting by name

`Declaration`, `AtRule` and `KeyframesAtRule` also take a mapped object: an object of handlers keyed by name. A mapped
object visits only the nodes whose name, capitalized, is one of its keys. The name is capitalized after each `-`: the
`-` followed by a lowercase letter is removed and the letter is uppercased (`margin-top` is `marginTop`).

| Key               | Name                  | CSS                                   | Handler key        |
|-------------------|-----------------------|---------------------------------------|--------------------|
| `Declaration`     | the property          | `margin-top: 2px`                     | `marginTop`        |
| `AtRule`          | the at-rule           | `@font-face { ... }`                  | `fontFace`         |
| `KeyframesAtRule` | the animation name    | `@keyframes slide-in { ... }`         | `slideIn`          |

```ts
await transform(
    `.a { height: 10px; margin-top: 2px }
@font-face { font-family: Inter; src: url(inter.woff2) }
@keyframes slide-in { to { left: 0 } }`,
    {
        visitor: {
            Declaration: {
                // only the height declarations
                height(arena, id) {
                    arena.setNameString(id, "min-height");
                },
            },
            AtRule: {
                // only the @font-face at-rules
                fontFace(arena, id) {
                    console.log("@" + arena.getName(id));
                },
            },
            KeyframesAtRule: {
                // only the animation named slide-in
                slideIn(arena, id) {
                    arena.setValueString(id, "slide");
                },
            },
        },
    },
);

// @font-face
// .a{min-height:10px;margin-top:2px}@font-face{font-family:Inter;src:url(inter.woff2)}@keyframes slide{to{left:0}}
```

The names are matched as they are written in the CSS, case included:

- a vendor prefix starts with an uppercase letter: `-webkit-transition` is `WebkitTransition`
- `@-webkit-keyframes fade` is matched by the animation name: `fade`
- a custom property keeps one leading `-`: `--main-color` is `"-MainColor"`
- `HEIGHT: 1px` is matched by `HEIGHT`, not by `height`

`Rule` and `KeyframesRule` have no names: their handlers are called on every rule.

### Array

An array combines functions and objects. Use it to register several handlers for the same key:

```ts
function ColorTokenType(arena, id) {
    console.log("color token");
}

await transform(`.a { color: red; width: 1px }`, {
    visitor: [ColorTokenType, { Declaration: (arena, id) => console.log(arena.getName(id)) }],
});

// color
// color token
// width
```

A function in an array must have a name: the name of an `EnumToken`, or `visitor` for every node.

The value of a key can also be an array: each item takes one of the forms of the key, a function, a mapped object or
an [event](#enter-visit-leave):

```ts
import { transform, WalkerEvent } from "@tbela99/css-parser";

await transform(`.a { color: red; width: 1px }`, {
    visitor: {
        Declaration: [
            (arena, id) => console.log("declaration", arena.getName(id)),
            { color: (arena, id) => console.log("color only") },
            { type: WalkerEvent.Leave, handler: (arena, id) => console.log("leave", arena.getName(id)) },
        ],
    },
});

// declaration color
// color only
// leave color
// declaration width
// leave width
```

## Enter, visit, leave

A handler can run when a node is entered, before its children, or when it is left, after them:
`{ type: WalkerEvent.Enter, handler }` or `{ type: WalkerEvent.Leave, handler }`. A plain function runs between the two.

The handlers of the same key run in this order: enter, visit, leave. Several handlers for a key are registered
with an [array](#array):

```ts
import { transform, WalkerEvent } from "@tbela99/css-parser";

await transform(`@media screen { .a { color: red } } @supports (display: grid) { .b { color: red } }`, {
    visitor: [
        { AtRule: { type: WalkerEvent.Enter, handler: (arena, id) => console.log(`enter @${arena.getName(id)}`) } },
        { AtRule: (arena, id) => console.log(`visit @${arena.getName(id)}`) },
        { AtRule: { media: (arena, id) => console.log(`visit only @${arena.getName(id)}`) } },
        { AtRule: { type: WalkerEvent.Leave, handler: (arena, id) => console.log(`leave @${arena.getName(id)}`) } },
    ],
});

// enter @media
// visit @media
// visit only @media
// leave @media
// enter @supports
// visit @supports
// leave @supports
```

## Examples

### Change an at-rule prelude

```ts
await transform(`@media screen { .a { color: red } }`, {
    visitor: {
        AtRule: {
            media(arena, id) {
                arena.setValueString(id, "tv,screen");
            },
        },
    },
});

// @media tv,screen{.a{color:red}}
```

### Add a declaration

Return the node and the new declaration:

```ts
import { transform, EnumToken } from "@tbela99/css-parser";

await transform(`.a { height: 10px }`, {
    visitor: {
        Declaration: {
            height: (arena, id) => [
                id,
                arena.createDeclaration(EnumToken.DeclarationNodeType, "width", [
                    arena.createToken(EnumToken.LengthTokenType, 3, "px"),
                ], null, null),
            ],
        },
    },
});

// .a{height:10px;width:3px}
```

### Change a rule

```ts
import { transform, parseDeclarations } from "@tbela99/css-parser";

await transform(`.a { color: red } .b { color: blue }`, {
    visitor: {
        Rule(arena, id) {
            // the selector of a rule is its name
            if (arena.stringEquals(arena.name[id], ".a")) {
                // the declarations are parsed in the same arena
                arena.appendChildren(id, ...parseDeclarations(arena, "width: 3px").nodes);
            }
        },
    },
});

// .a{color:red;width:3px}.b{color:blue}
```

### Rename a keyframes animation

```ts
await transform(`@keyframes slide-in { to { left: 0 } }`, {
    visitor: {
        KeyframesAtRule: {
            slideIn(arena, id) {
                arena.setValueString(id, "slide");
            },
        },
    },
});

// @keyframes slide{to{left:0}}
```

### Insert nodes from another stylesheet

A handler can be async with `transform()` and `parse()`. The nodes of another arena are copied with `arena.import()`:

```ts
import { transform, parse, Features } from "@tbela99/css-parser";

await transform(`body { color: var(--base) }`, {
    features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES,
    visitor: {
        async StyleSheetNodeType(arena, id) {
            const result = await parse(":root { --base: pink }");

            arena.prependChildren(id, arena.import(result.arena, result.arena.getFirstChild(result.ast)));
        },
    },
});

// body{color:pink}
```

------
[← Colors](./colors.md) | [Plugins →](./plugins.md)
