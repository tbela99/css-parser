---
title: Utility Functions
description: "CSS-Parser utility functions: cloning and replacing AST nodes and value tokens, parsing CSS values, declarations, rules and at-rules, and converting and comparing colors."
group: Documents
category: Guides
---

# Ast utility functions

## arena.clone()

[Clone](../classes/node.AstArena.html#clone) an ast node. The clone is allocated in the same arena, detached, and
returned as a node id. The children are cloned too when `deep` is true.

```ts

import {parse} from '@tbela99/css-parser';

const css = `
body { color:    color(from var(--base-color) display-p3 r calc(g + 0.24) calc(b + 0.15)); }

html,
body {
    line-height: 1.474;
}

.ruler {

    height: 10px;
}
`;

const result = await parse(css);

// deep clone
const clonedAst = result.arena.clone(result.ast, true);
```


### Replacing AST nodes

`arena.replaceChild()` replaces an AST node in its parent with one or more node IDs.

```ts
import {parse, render} from '@tbela99/css-parser';

const result = await parse(`.foo { color: red } .bar { color: blue }`);
const arena = result.arena;
const [foo, bar] = arena.children(result.ast);

arena.replaceChild(foo, arena.clone(bar, true));

console.debug(render(arena, result.ast).code); // .bar{color:blue}.bar{color:blue}
```

### Replacing value tokens

`arena.replaceToken()` replaces a value token in its parent token list with one or more token IDs.

```ts
arena.replaceToken(target: Token, ...replacement: Token[]): void;
```

```ts
import {parse, render, EnumToken} from '@tbela99/css-parser';

const result = await parse(`.foo { width: calc(1px + 2px) }`);
const arena = result.arena;
const declaration = arena.getFirstChild(arena.getFirstChild(result.ast));

// replace the first value token
arena.replaceToken(arena.getFirstToken(declaration), arena.createToken(EnumToken.LengthTokenType, 3, 'px'));

console.debug(render(arena, result.ast).code); // .foo{width:3px}
```

# CSS Parsing utility functions

`css-parser` offers several helper functions to help you parse CSS.

## Parsing CSS values

[parseString()](../functions/node.parseString.html) is used to parse CSS values. The tokens are allocated in the arena
passed as the first argument, or in a new arena when only the css is passed. It returns the arena and the token ids
(`{arena, tokens}`). The colors are parsed unless `parseColor` is `false`, the parse errors are added to the array passed
as the last argument.

```ts
import {AstArena, parseString} from '@tbela99/css-parser';

const arena = new AstArena();
const {tokens: values} = parseString(arena, `linear-gradient(to bottom, white, black) color-mix(red, green)`);

// the same, in a new arena
const {arena: other, tokens} = parseString(`linear-gradient(to bottom, white, black) color-mix(red, green)`);

// the identifiers are not parsed as colors. strict: the end of the input does not close `a(`, the parse errors are
// collected
const errors = [];
parseString(arena, `red a(`, {parseColor: false, strict: true}, errors);
console.debug(errors[0].message); // Unbalanced token. Expecting ')'

console.debug(arena.toObject(values[0])); // image function
console.debug(arena.toObject(values[2])); // color function

// {
//   typ: 20,
//   val: "linear-gradient",
//   chi: [
//     {
//       typ: 8,
//       val: "to",
//     },
//     {
//       typ: 37,
//     },
//     {
//       typ: 8,
//       val: "bottom",
//     },
// ...
```

## Parse CSS declarations

[parseDeclarations()](../functions/node.parseDeclarations.html) is used to parse a CSS string representing declarations.

```ts
import {parseDeclarations} from '@tbela99/css-parser';

// the declarations are allocated in the arena passed as the first argument, or in a new arena when only the css is passed
const {arena, nodes} = parseDeclarations(`width: 2px; background: linear-gradient(to bottom, white, black) color-mix(red, green)`);

console.debug(arena.toObject(nodes[0])); // first declaration
console.debug(arena.toObject(nodes[1])); // second declaration

```

## Parse CSS rules and at-rules

CSS rules and at-rules are parsed using [parse()](../functions/node.parse.html) and [parseSync()](../functions/node.parseSync.html) functions.

```ts
import {parseSync} from '@tbela99/css-parser';

// minify: false keeps the two rules: the minifier would merge them into `.s,.g`
const result = parseSync(`
.s {width: 2px; background: linear-gradient(to bottom, white, black) color-mix(red, green)
}
.g {width: 2px; background: linear-gradient(to bottom, white, black) color-mix(red, green)
}
`, {minify: false});

const rules = result.arena.children(result.ast);

console.debug(result.arena.toObject(rules[0])); // first rule
console.debug(result.arena.toObject(rules[1])); // second rule

```

# Color manipulation

Color tokens are converted and compared with five functions:

- `convertColor(arena, token, ColorType)` converts a color to another color space: the result is a new token
  allocated in the arena, or `null` if the color cannot be converted.
- `okLabDistance(arena, color1, color2)` returns the distance between two colors in the oklab color space.
- `isOkLabClose(arena, color1, color2, threshold?)` tells if two colors, alpha included, are equal within `threshold`
  in the oklab color space (`1e-5` by default, the standardized oklab ε of
  [CSS Color 4](https://www.w3.org/TR/css-color-4/#comparing-color-values)).
- `hdr1ColorDistance(arena, color1, color2)` returns the deltaE ITP (ΔE<sub>ITP</sub>) of two colors, defined by
  [CSS Color HDR 1](https://drafts.csswg.org/css-color-hdr-1/#deltaEITP). The colors are converted to ICtCp, from any
  color space, HDR or not. 1 is a just noticeable difference. The difference of the alphas is part of the distance.
- `isHDR1ColorClose(arena, color1, color2, threshold?)` tells if the deltaE ITP of two colors is at most `threshold`.
  The default, `1`, is a just noticeable difference, as defined by
  [Recommendation ITU-R BT.2124-0](https://www.itu.int/rec/R-REC-BT.2124-0-201901-I), Annex 1, the metric of
  CSS Color HDR 1.

The distance functions return `null` (`false` for `isOkLabClose()` and `isHDR1ColorClose()`) when a color cannot be
converted: `currentcolor`, the system colors, `var()`.

```ts
import {AstArena, ColorType, parseString, convertColor, renderValue, okLabDistance, isOkLabClose} from '@tbela99/css-parser';

const arena = new AstArena();
const [orange] = parseString(arena, `#ff8000`).tokens;

const oklch = convertColor(arena, orange, ColorType.OKLCH) as number;
console.debug(renderValue(arena, oklch, {convertColor: false}));
// oklch(.731895 .185803 52.984674)

const [other] = parseString(arena, `#ff8001`).tokens;
console.debug(okLabDistance(arena, orange, other)); // 0.00018
console.debug(isOkLabClose(arena, orange, oklch)); // true
console.debug(isOkLabClose(arena, orange, other)); // false
console.debug(isOkLabClose(arena, orange, other, 0.001)); // true
```

```ts
import {parseString, hdr1ColorDistance, isHDR1ColorClose} from '@tbela99/css-parser';

// an HDR color and its ICtCp value, rounded to 3 digits
const {arena, tokens: [pq, , ictcp]} = parseString(`color(rec2100-pq .58 0 0) ictcp(44.6% -.129 .399)`);

console.debug(hdr1ColorDistance(arena, pq, ictcp)); // 0.353896
console.debug(isHDR1ColorClose(arena, pq, ictcp)); // true
console.debug(isHDR1ColorClose(arena, pq, ictcp, 0.1)); // false
```

The supported color spaces, the conversion rules, the minification of colors and the HDR colors are described in
[Colors](./colors.md).

------
[← Arena Memory](./arena.md) | [Migration →](./migration.md)