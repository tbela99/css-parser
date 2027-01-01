---
title: Syntax Matcher
description: "Match CSS values and declarations against the W3C CSS syntaxes with CSS-Parser: matchSyntax(), isType(), matchDeclaration(), matchSelector(), matchAtRule(), validateSyntax(), the validation trace, the user syntaxes and the user media features."
group: Documents
category: Guides
---

## Syntax Matcher

The syntax matcher validates values, declarations, selectors and at-rules against the syntaxes that the [validation](./validation.md)
uses, without parsing a stylesheet. The validation can record which syntaxes matched each declaration, and you can
augment the syntaxes of the library with your own.

The syntaxes, those of the library and yours, are written in the
[CSS value definition syntax](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Values_and_units/Value_definition_syntax), the notation of the CSS
specifications used by [mdn-data](https://github.com/mdn/data) and
[@webref/css](https://github.com/w3c/webref/tree/main/packages/css): `<length> | auto`, `<color>#`, `[ <a> && <b> ]?`,
`<integer [1,9]>`, `<'width'>`.

## Matching values

`matchSyntax()`, `isType()` and `matchDeclaration()` validate a value without parsing a stylesheet. A string is parsed in
a new arena, returned in the result with the matched tokens: the arena of the caller does not grow. An id is matched in
the arena that contains it.

```typescript
import {EnumToken, isType, matchDeclaration, matchSyntax, parseSync} from "@tbela99/css-parser";

matchSyntax("<length>{2}", "1px 2px").valid; // true
matchSyntax("<'border'>", "1px solid 2px").errors; // [...]
isType("<color>", "color-mix(in srgb, red, blue)"); // true

matchDeclaration("width", "red").valid; // false
// the declaration is validated in a rule, or in an at-rule
matchDeclaration("src", "url(a.woff2)", "@font-face").valid; // true

// a node of an arena: the value of a declaration, or a token
const {arena, ast} = parseSync(`
.a {
    width: 1px;
}`);
const width = arena.find(ast, (arena, id) =>
    arena.getType(id) === EnumToken.DeclarationNodeType && arena.stringEquals(arena.name[id], "width"));

matchSyntax("<length>", arena, width).valid; // true
matchDeclaration(arena, width).valid; // true
```

### A declaration or a type

The quotes make the difference: `<'width'>` is the value of the declaration `width`, `<width>` is a type named `width`.

- `<'width'>` matches what the declaration `width: ...` accepts: `auto`, a `<length-percentage>`, `fit-content`, the
  css-wide keywords...
- `<width>` references a type, like `<length>` or `<color>`. There is no type named `width`: the syntax is rejected with
  a `TypeError` before any value is matched, whatever the value.

```typescript
import {matchSyntax} from "@tbela99/css-parser";

// the declaration width
matchSyntax("<'width'>", "1px").valid; // true
matchSyntax("<'width'>", "auto").valid; // true
matchSyntax("<'width'>", "1px").trace.map(({syntax}) => syntax); // ["<'width'>", "<box-size>", "<length-percentage>"]

// a type named width: it does not exist
matchSyntax("<width>", "1px"); // throws TypeError: unknown type: <width>

// the type that width uses for its lengths
matchSyntax("<length-percentage>", "1px").valid; // true
matchSyntax("<length-percentage>", "auto").valid; // false: auto is a keyword of the declaration, not a length
```

An undefined declaration is rejected the same way: `matchSyntax("<'widht'>", "1px")` throws `TypeError: unknown declaration:
<'widht'>`.

### Built-in types

These types are matched by the code of the library, not by a definition of the specifications. They can be used in a
syntax like any other type: `matchSyntax("<lang-ident>", "en-US")`, `isType("<language-code>", "en, fr-CA")`.

| Group | Types |
|---|---|
| numbers and dimensions | `<number>`, `<integer>`, `<zero>`, `<percentage>`, `<dimension>`, `<length>`, `<length-percentage>`, `<angle>`, `<angle-percentage>`, `<time>`, `<frequency>`, `<resolution>`, `<flex>`, `<decibel>`, `<semitones>` |
| math | `<calc-sum>`, `<calc-product>` |
| identifiers | `<ident>`, `<ident-token>`, `<custom-ident>`, `<dashed-ident>`, `<dashed-function>`, `<custom-property-name>`, `<extension-name>`, `<counter-name>`, `<counter-style-name>`, `<namespace-prefix>`, `<wq-name>`, `<mf-name>`, `<line-names>` |
| languages | `<lang-ident>`: a language of the `languages` list of the configuration, followed by subtags separated by `-` (`en`, `en-US`, `en-Latn-US`), see below. `<language-code>` is `<lang-ident>#`, the argument of `:lang()` |
| strings and tokens | `<string>`, `<quote>`, `<hash-token>`, `<unicode-range-token>`, `<function-token>`, `<url>`, `<any-value>`, `<declaration-value>`, `<block-contents>` |
| colors | `<color>`, `<color-function>` |
| display | `<display-box>`, `<display-inside>`, `<display-internal>`, `<display-outside>`, `<display-legacy>`, `<content-position>` |
| selectors | `<type-selector>`, `<compound-selector>`, `<complex-selector>`, `<complex-selector-unit>`, `<complex-selector-list>`, `<subclass-selector>`, `<attribute-selector>`, `<pseudo-compound-selector>`, `<forgiving-relative-selector-list>`, `<an+b>` |
| at-rules | `<size-feature>`, `<style-feature>`, `<css-type>` |

A `<lang-ident>` is a language tag, see the
[lang](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/lang) attribute: a language of
the `languages` list of the configuration, ignoring the case, followed by subtags separated by `-`, each made of
letters and digits: `en`, `en-US`, `en-Latn-US`, `es-419`, `de-CH-1996`. `en-` and `en--US` are not valid. The parser normalizes the language tags of `:lang()` and removes the duplicates, compared
ignoring the case: the language takes the case of the configuration, the rest of the tag is not changed.

```typescript
import {isType, transformSync} from "@tbela99/css-parser";

isType("<lang-ident>", "en-Latn-US"); // true
isType("<lang-ident>", "xx-US"); // false: xx is not a language
isType("<language-code>", "en, fr-CA"); // true
isType("<language-code>", "en,"); // false: a comma separated list does not end with a comma

console.log(transformSync(`a:lang(EN-US, en-us, ZH-Hans) {color: red}`).code);
// a:lang(en-US,zh-Hans){color:red}
```

## Matching selectors and at-rules

`matchSelector()` and `matchAtRule()` validate a selector, and the name and the prelude of an at-rule. They take no
options. The text is parsed in a new arena that is returned in the result, with options that drop or alter nothing:
there is no minification, no merge of rules and no feature, and the empty rule or block is kept. `rule` and `atRule`
are the parsed node, or null when the parser dropped it. An unknown pseudo-class or at-rule is kept by the parser, but
it is not valid.

```typescript
import {matchAtRule, matchSelector} from "@tbela99/css-parser";

matchSelector(`
.nav > li:hover,
.nav > li:focus-within`).valid; // true
matchSelector(`a:foo`).errors[0].message; // 'unknown pseudo-class'

matchAtRule(`media`, `
screen and (width > 600px),
print`).valid; // true
matchAtRule(`@import`, `url(a.css) layer(base)`).valid; // true
matchAtRule(`media`, `(widht > 600px)`).valid; // false
```

### The end of a rule or an at-rule

The text may contain the end of the rule or of the at-rule: a block (`.a {}`, `print {}`) or a `;` (`url(a.css);`).
When it contains no `;`, `{` or `}` outside of a string or a comment, the end is implied. A text that contains one is
parsed as it is written: `@foo bar {}` is an unknown at-rule with a block.

| Text without an end | Implied end | Example |
|---|---|---|
| a selector | `{}` | `.a` is `.a {}` |
| an at-rule that has a block | `{}` | `@media print` is `@media print {}` |
| an at-rule that has no block | `;` | `@import url(a.css)` is `@import url(a.css);` |
| an at-rule whose block is optional | `;` | `@apply --x` is `@apply --x;` |
| an unknown at-rule written without a block | `;` | `@foo bar` is `@foo bar;` |

The implied end follows the text: when a parenthesis is still open, it is in the parenthesis, and there is no block.

```typescript
import {matchAtRule, matchSelector} from "@tbela99/css-parser";

matchSelector(`.a`).valid; // true
matchSelector(`:is(.a, .b`).valid; // false, the block is in the parentheses
matchSelector(`:is(.a, .b) {`).valid; // true, the end of the input closes the block

matchAtRule(`media`, `print`).valid; // true
matchAtRule(`media`, `print;`).valid; // false: 'at-rule block is required'
matchAtRule(`import`, `url(a.css) {}`).valid; // false: 'at-rule block not supported'
```

A `;` that ends a text in which a parenthesis, a bracket or a function is still open is a parse error: the rule, the
at-rule or the declaration is malformed. `matchAtRule("import", '"a" layer(x;')` is not valid, and neither is
`@import "a" layer(x;` in a stylesheet.

## Strict matching

A value, a declaration, a selector or a prelude is parsed with the error recovery of CSS, as if it were followed by the
end of the input: the end of the input closes the functions, the parentheses and the blocks that are open. With the
`strict` argument, the input is not patched, and the input that needs the error recovery is not valid.

```typescript
import {matchAtRule, matchDeclaration, matchSelector, matchSyntax} from "@tbela99/css-parser";

matchSyntax("<color>", "rgb(1 2 3").valid; // true
matchSyntax("<color>", "rgb(1 2 3", true).valid; // false

matchDeclaration("color", "rgb(1 2 3").valid; // true
matchDeclaration("color", "rgb(1 2 3", ".x", true).valid; // false

matchSelector(".a {").valid; // true
matchSelector(".a {", true).valid; // false

matchAtRule("media", "print {").valid; // true
matchAtRule("media", "print {", true).valid; // false
```

The parser has the same option, see [strict parsing](./validation.md#strict-parsing).

## Validation trace

With `Features.TRACE_VALIDATION`, the parser records which syntaxes matched a declaration value.
`arena.getTrace(id)` returns them for a declaration, or the entries that contain a token. It returns null when:

- the stylesheet was parsed without the flag;
- the declaration is a custom property;
- the value is invalid;
- the tokens changed after the parse, see [Changed declarations](#changed-declarations);
- the declaration was validated by `validateSyntax()` without the `trace` option.

A value is traced once. Like its validation, the trace is cached and shared by every declaration that has the same
value. The cache is kept when the flag is turned on: a value that the arena cached without the flag is traced the first
time a parse with the flag reads it, and the trace is added to the cache.

Substitution functions (`var()`, `env()`, `attr()`, `--name()`) are entries: `<var()>`. When one stands for a single
value, it is traced under the syntax it stands for: in `border: 1px solid var(--c)`, `<var()>` is under `<color>`.
Otherwise it is traced under the syntax of the declaration: `border: var(--b)` is `<'border'>`, `<var()>`. The arguments
of a function that is matched as a whole (`calc()`, `rgb()`) are not traced, except for its substitution functions
outside math functions: a token of these arguments has the entries of the function.

```typescript
import {EnumToken, Features, parseSync} from "@tbela99/css-parser";

const css = `
.a {
    border: 1px solid red;
}`;

const {arena, ast} = parseSync(css, {
    validation: true,
    features: Features.TRACE_VALIDATION
});
const border = arena.find(ast, (arena, id) =>
    arena.getType(id) === EnumToken.DeclarationNodeType && arena.stringEquals(arena.name[id], "border"));

for (const {syntax, depth, start, end} of arena.getTrace(border)) {
    console.debug("  ".repeat(depth) + syntax);
}
// <'border'>
//   <line-width>
//     <length>
//   <line-style>
//   <color>
```

`matchSyntax()` and `matchDeclaration()` take no flag: they always return the trace,
`matchDeclaration("border", "1px solid red").trace`.

## Changed declarations

A visitor that alters a declaration, its name, its value or its `!important`, does not trigger a new parse. The parser
resets the validation of the declaration instead: its state is `EnumAstNodeStatus.Unvalidated`, and its errors and its
trace are removed. Its other flags are kept. Comments and whitespace that the validation ignores are not alterations.
A declaration that a visitor creates or parses (`parseDeclarations()`) keeps the state that its parse or its creator
set. When the stylesheet is minified, the removal of the duplicate declarations validates the unvalidated declarations
it compares, without a trace.

## Validating nodes

`validateSyntax(arena, id, options?)` validates a node of an arena on request and updates it in place: its state
(`Validated`, `ValidationFailed` or `Unknown`) and its errors. The stylesheet is not parsed again, and an invalid node is
not dropped. The id is a node or one of its tokens:

- a declaration: its value is matched against the syntax of the declaration, or of the descriptor of its at-rule;
- a rule: its selector;
- an at-rule: its name and its prelude;
- a stylesheet: nothing by itself, see `recursive`.

A selector and a prelude are validated as they are rendered, from the strings of the node (`arena.getSelector()`,
`arena.getName()`, `arena.getValue()`), in the context of the rules and the at-rules that contain the node: `& .b` in
a rule, `from` in `@keyframes`.

| Option      | Default | Description                                                                                        |
|-------------|---------|----------------------------------------------------------------------------------------------------|
| `trace`     | `false` | capture the trace of the valid declarations, read with `arena.getTrace(id)` and in `result.trace` |
| `recursive` | `false` | validate the children too: the declarations, the rules and the at-rules, at any depth              |

`result.invalid` lists the nodes that are not valid: the node, and its children with `recursive`.

```typescript
import {EnumAstNodeStatus, EnumToken, parseSync, validateSyntax} from "@tbela99/css-parser";

// parsed without validation: the nodes are validated on request
const {arena, ast} = parseSync(`
.a {
    color: auto;
    width: 10px;
    & :foo {
        top: 0;
    }
}`, {
    validation: false,
    minify: false
});
const rule = arena.firstChild[ast];
const color = arena.find(ast, (arena, id) =>
    arena.getType(id) === EnumToken.DeclarationNodeType && arena.stringEquals(arena.name[id], "color"));

(arena.flags[color] & EnumAstNodeStatus.Unvalidated) !== 0; // true

// a declaration
validateSyntax(arena, color).valid; // false
(arena.flags[color] & EnumAstNodeStatus.ValidationFailed) !== 0; // true

// a rule: its selector only, not its children
validateSyntax(arena, rule).valid; // true

// the stylesheet and all its children
const result = validateSyntax(arena, ast, {recursive: true});

result.invalid.map((id) => arena.getName(id)); // ['color', '& :foo']
result.errors.map((error) => error.message); // ['could not match syntax', 'unknown pseudo-class']
```

### Parsing the raw nodes on demand

The skip modes (`ParseMode.WHITE_SPACE`, `ParseMode.SKIP_VALUES`, `ParseMode.SKIP_PRELUDES_AND_SELECTORS`) do not parse
the values, the selectors or the preludes: these nodes have the flags `EnumAstNodeStatus.Raw` and
`EnumAstNodeStatus.Unvalidated`, and a raw value is one `Literal` token, its text. `validateSyntax()` parses a raw node
first with the sub-parsers, not the parser (no visitor runs): its tokens are created from its text, the `Raw` flag is removed, then the node is validated. The library never does it: only
the nodes a walker or a visitor passes to `validateSyntax()` are parsed, the others stay raw and cost nothing.

In a walker:

```typescript
import {EnumAstNodeStatus, EnumToken, ParseMode, parseSync, validateSyntax} from "@tbela99/css-parser";

const {arena, ast} = parseSync(`.a { color: red; width: calc(1px + 2px) }`, {mode: ParseMode.WHITE_SPACE});

for (const node of arena.walk(ast)) {
    if (arena.getType(node) !== EnumToken.DeclarationNodeType || !arena.stringEquals(arena.name[node], "width")) {
        continue;
    }

    (arena.flags[node] & EnumAstNodeStatus.Raw) !== 0; // true
    arena.tokens(node).map((token) => EnumToken[arena.getType(token)]); // ['Literal']: the raw text

    validateSyntax(arena, node).valid; // true
    (arena.flags[node] & EnumAstNodeStatus.Raw) !== 0; // false
    arena.tokens(node).map((token) => EnumToken[arena.getType(token)]); // ['MathFunctionTokenType']
}
```

In a visitor:

```typescript
import {EnumToken, ParseMode, transform, validateSyntax} from "@tbela99/css-parser";
import type {AstArena, AstNode} from "@tbela99/css-parser";

const result = await transform(`.a { color: red; width: calc(1px + 2px) } @media (min-width: 1px) { .b { top: 0 } }`, {
    mode: ParseMode.WHITE_SPACE,
    visitor: {
        Declaration: {
            // only the width declarations are parsed. their tokens are visited next by the token visitors
            width(arena: AstArena, node: AstNode) {
                validateSyntax(arena, node);

                for (const token of arena.walkValues(arena.tokens(node))) {
                    // the tokens of calc(1px + 2px)
                }
            }
        },
        AtRule: {
            media(arena: AstArena, node: AstNode) {
                // the prelude is parsed: its tokens are media queries
                validateSyntax(arena, node);
            }
        }
    }
});
```

A raw node that `validateSyntax()` parses is written from its tokens, like the nodes of `ParseMode.PARSE_VALUES` and
`ParseMode.PARSE_PRELUDES_AND_SELECTORS`.

## User syntaxes

`addUserSyntax()` adds syntaxes to the syntaxes of the library. They are organized like `src/data/validation.json`: by
group (`ValidationSyntaxGroupEnum`), then by name, with the keys of the json.

| Group | Names |
|---|---|
| `ValidationSyntaxGroupEnum.Declarations` | declarations: `width` |
| `ValidationSyntaxGroupEnum.Syntaxes` | functions and types: `brand()`, `color` |
| `ValidationSyntaxGroupEnum.Types` | types: `color` |
| `ValidationSyntaxGroupEnum.Selectors` | pseudo classes and pseudo elements: `:name`, `::name`, `:name()` |
| `ValidationSyntaxGroupEnum.AtRules` | at-rules: `@name`, with their descriptors |

Like `scripts/local-patch.json`, the user syntaxes augment the syntaxes of the library and never replace them. The
library syntax is always matched first, and the user syntax only when it does not match. The values that the library
syntaxes match are validated and minified as before:

- a name that is not defined gets the user syntax;
- a declaration, a type, a function or a pseudo function that is defined is augmented. Every syntax that references the
  name accepts the user syntax. Adding a keyword to the type `bg-position` (in `Syntaxes`) makes it valid in
  `background-position` and `background`. Adding it to the declaration `background-position` makes it valid there only;
- the prelude and the descriptors of an at-rule that is defined are augmented, and new descriptors are added. The
  preludes that the parser validates itself (`@media`, `@supports`, `@import`, `@container`, ...) cannot be augmented;
- adding another syntax to the same name adds another alternative. Adding a syntax that is already added changes
  nothing: it is not added twice, and `removeUserSyntax()` counts it once.

A malformed syntax throws a `TypeError`, and so does a syntax that cannot be augmented: a pseudo class or pseudo element
that is defined, or the prelude of `@media`. When one syntax of a call throws, none is added. The user syntaxes are
global: they apply to every parse and match that follows.

```typescript
import {addUserSyntax, matchDeclaration, transform, ValidationSyntaxGroupEnum} from "@tbela99/css-parser";

addUserSyntax({
    [ValidationSyntaxGroupEnum.Syntaxes]: {
        // a new function, accepted where a color is
        "brand()": {syntax: "brand( <integer [1,9]> )"},
        "color": {syntax: "<brand()>"},
        // a new keyword of background-position and background
        "bg-position": {syntax: "middle"}
    },
    [ValidationSyntaxGroupEnum.Declarations]: {
        "tint": {syntax: "none | <color>"}
    },
    [ValidationSyntaxGroupEnum.Selectors]: {
        ":x-hover": {syntax: ":x-hover"}
    },
    [ValidationSyntaxGroupEnum.AtRules]: {
        "@theme": {syntax: "@theme <custom-ident> { <declaration-list> }"},
        // a new descriptor, and a new value of font-display
        "@font-face": {descriptors: {"brand-weight": "<integer>", "font-display": {syntax: "lazy"}}}
    }
});

matchDeclaration("border", "1px solid brand(3)").valid; // true
matchDeclaration("border", "1px solid brand(12)").valid; // false

const css = `
@theme dark {
    tint: brand(2);
}

.a:x-hover {
    color: brand(3);
}`;

const result = await transform(css, {validation: true});
// result.errors: []
```

`setUserSyntax()` replaces the user syntaxes of the names it is given, and `removeUserSyntax()` removes them. Neither
changes the syntaxes of the library. For an at-rule, `setUserSyntax()` replaces the user prelude when a syntax is
given, and only the user descriptors it is given.

```typescript
import {removeUserSyntax, setUserSyntax, ValidationSyntaxGroupEnum} from "@tbela99/css-parser";

// tint accepts auto | <color>: none is no longer valid
setUserSyntax({[ValidationSyntaxGroupEnum.Declarations]: {"tint": {syntax: "auto | <color>"}}});

// returns the number of user syntaxes that were removed: 3
removeUserSyntax({
    [ValidationSyntaxGroupEnum.Declarations]: ["tint"],
    // the user syntax of color: the syntax of the library is kept
    [ValidationSyntaxGroupEnum.Syntaxes]: ["color"],
    // a user descriptor of @font-face
    [ValidationSyntaxGroupEnum.AtRules]: {"@font-face": ["brand-weight"]}
});
```

The groups `units`, `languages` and `mediaFeatures` are not supported: the media features have their own functions,
see [User media features](#user-media-features).

## User media features

`defineMediaFeature(name, feature)` defines a media feature, or augments a media feature of the library.
`removeMediaFeature(name)` removes its user definitions and returns their number. The media features of the library are
never changed or removed:

- a name that is not defined gets the definition;
- a media feature that is defined keeps its definition, which is matched first. The user definition is matched when it
  does not match: a keyword added to `scan` is valid, and the keywords of `scan` are still valid;
- a name can be defined more than once: each definition is matched in turn.

| Key        | Description                                                                                                  |
|------------|--------------------------------------------------------------------------------------------------------------|
| `type`     | the type of the value, a `MediaFeatureType`: `length`, `integer`, `number`, `ratio`, `resolution`, `keyword`, `boolean` or `string` |
| `values`   | the keywords of a `keyword` media feature. The values of a `boolean` media feature, `0` and `1`, are implied |
| `range`    | `{min?, max?}`, the bounds of a numeric value, included: a length in `px`, a resolution in `dppx`. It applies to a value the media feature is equal to, `(foo: 1px)`, not to a comparison, `(foo > 1px)` |
| `prefixes` | a media feature of a range type also defines its `min-` and `max-` prefixed names. `true` by default         |

```typescript
import {defineMediaFeature, MediaFeatureType, matchAtRule, removeMediaFeature} from "@tbela99/css-parser";

// a new media feature, and its min-foldable-width and max-foldable-width names
defineMediaFeature(`foldable-width`, {type: MediaFeatureType.LengthType, range: {min: 0}});
// a keyword added to scan
defineMediaFeature(`scan`, {type: MediaFeatureType.KeywordType, values: [`fast`]});

matchAtRule(`media`, `(foldable-width >= 600px) and (scan: fast)`).valid; // true
matchAtRule(`media`, `(min-foldable-width: 600px)`).valid; // true
matchAtRule(`media`, `(foldable-width: -1px)`).valid; // false: out of the range
matchAtRule(`media`, `(scan: interlace)`).valid; // true: a keyword of the library

removeMediaFeature(`foldable-width`); // 1
removeMediaFeature(`width`); // 0: a media feature of the library is not removed
```

### Media feature types

An example of each type. The range of a numeric media feature applies to a value it is equal to, not to a comparison:

```typescript
import {defineMediaFeature, MediaFeatureType, matchAtRule} from "@tbela99/css-parser";

const matchMediaFeature = (prelude) => matchAtRule(`media`, prelude).valid;

// boolean: 0 or 1, or no value. the values are implied
defineMediaFeature(`foldable`, {type: MediaFeatureType.BooleanType});

matchMediaFeature(`(foldable)`); // true
matchMediaFeature(`(foldable: 0)`); // true
matchMediaFeature(`(foldable: 1)`); // true
matchMediaFeature(`(foldable: 2)`); // false

// integer
defineMediaFeature(`fold-count`, {type: MediaFeatureType.IntergerType, range: {min: 0, max: 4}});

matchMediaFeature(`(fold-count: 2)`); // true
matchMediaFeature(`(min-fold-count: 1)`); // true
matchMediaFeature(`(fold-count: 1.5)`); // false: not an integer
matchMediaFeature(`(fold-count: 5)`); // false: out of the range
matchMediaFeature(`(fold-count > 5)`); // true: a comparison is not checked against the range

// keyword. Provide the list of accepted values
defineMediaFeature(`fold-posture`, {type: MediaFeatureType.KeywordType, values: [`flat`, `book`, `tent`]});

matchMediaFeature(`(fold-posture: book)`); // true
matchMediaFeature(`(fold-posture: open)`); // false

// length, in px for the range. 0 is a length
defineMediaFeature(`fold-width`, {type: MediaFeatureType.LengthType, range: {min: 0}});

matchMediaFeature(`(fold-width >= 600px)`); // true
matchMediaFeature(`(fold-width: 0)`); // true
matchMediaFeature(`(fold-width: -1px)`); // false: out of the range
matchMediaFeature(`(fold-width: 2)`); // false: not a length

// number
defineMediaFeature(`fold-angle`, {type: MediaFeatureType.NumberType, range: {min: 0, max: 360}});

matchMediaFeature(`(fold-angle: 90.5)`); // true
matchMediaFeature(`(fold-angle: 400)`); // false: out of the range

// ratio: <number> / <number>, or a number
defineMediaFeature(`fold-ratio`, {type: MediaFeatureType.RatioType});

matchMediaFeature(`(fold-ratio: 16/9)`); // true
matchMediaFeature(`(fold-ratio: 2)`); // true
matchMediaFeature(`(min-fold-ratio: 4 / 3)`); // true

// resolution, in dppx for the range
defineMediaFeature(`fold-density`, {type: MediaFeatureType.ResolutionType, range: {min: 1}});

matchMediaFeature(`(fold-density >= 2dppx)`); // true
matchMediaFeature(`(fold-density: 192dpi)`); // true: 2dppx
matchMediaFeature(`(fold-density: 0.5dppx)`); // false: out of the range
matchMediaFeature(`(fold-density: 2)`); // false: not a resolution

// string
defineMediaFeature(`fold-vendor`, {type: MediaFeatureType.StringType});

matchMediaFeature(`(fold-vendor: "acme")`); // true
matchMediaFeature(`(fold-vendor: acme)`); // false: not a string
```

## Removing all the user syntaxes

`clearUserSyntax()` removes all the user syntaxes and all the user media features, and frees what was computed from
them: the validation uses the syntaxes and the media features of the library only. It returns the number of user
syntaxes and media features that it removed. In a long-running process, call it when the task that defined them ends.

```typescript
import {addUserSyntax, clearUserSyntax, defineMediaFeature, matchDeclaration, MediaFeatureType, ValidationSyntaxGroupEnum} from "@tbela99/css-parser";

addUserSyntax({[ValidationSyntaxGroupEnum.Declarations]: {"tint": {syntax: "none | <color>"}}});
defineMediaFeature(`foldable`, {type: MediaFeatureType.BooleanType});

matchDeclaration("tint", "none").valid; // true
clearUserSyntax(); // 2
matchDeclaration("tint", "none").valid; // false
clearUserSyntax(); // 0
```

------
[← Validation](./validation.md) | [CSS Module →](./css-module.md)
