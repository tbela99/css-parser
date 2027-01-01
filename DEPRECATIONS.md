# Deprecations

This file lists the deprecated APIs of `@tbela99/css-parser`, the release that deprecated them, their replacement and
the release that removed them. A deprecated API keeps working until it is removed.

See [CHANGELOG.md](./CHANGELOG.md) for the details of each release and the [migration guide](./files/migration.md) for
the breaking changes of 2.0.0 that were not preceded by a deprecation.

## Current deprecations

### fastMode option

Deprecated in **v2.8.0**.

The `fastMode` option is replaced by the `mode` option (`ParseMode`). `fastMode: true` is `mode: ParseMode.FAST`,
`fastMode: false` is `mode: ParseMode.DEFAULT`. The deprecated option still works: it adds the warning `deprecated
option 'fastMode': use 'mode: ParseMode.FAST|DEFAULT' instead` to the errors of the result. `mode` takes precedence
when both are set.

| Deprecated option | Options                                  | Replacement               |
|-------------------|------------------------------------------|---------------------------|
| `fastMode: true`  | `ParserOptions`, `TransformOptions`      | `mode: ParseMode.FAST`    |
| `fastMode: false` | `ParserOptions`, `TransformOptions`      | `mode: ParseMode.DEFAULT` |

```ts
import {transformSync, ParseMode} from '@tbela99/css-parser';

// before: transformSync(css, {fastMode: true})
const result = transformSync(css, {mode: ParseMode.FAST});
```

### Feature flag aliases

Deprecated in **v2.6.0**.

Three flags are renamed so that the names say what they do, like `EXPAND_NESTING_RULES`. The old names are aliases with
the same values: they keep working, and no warning is reported (a flag value does not tell which name was used).

| Deprecated flag         | Replacement                   |
|-------------------------|-------------------------------|
| `Features.IF_SYNTAX`    | `Features.EXPAND_IF_SYNTAX`   |
| `Features.HDR_COLORS`   | `Features.LOWER_HDR_COLORS`   |
| `Features.REMOVE_EMPTY` | `Features.REMOVE_EMPTY_RULES` |

v2.5.0 released `Features.IF_SYNTAX` and `Features.HDR_COLORS` in every build. It released `Features.REMOVE_EMPTY` only in the native and
WebAssembly builds: the TypeScript library already named it `Features.REMOVE_EMPTY_RULES`.

```ts
// before: Features.DEFAULT | Features.IF_SYNTAX
const options = {features: Features.DEFAULT | Features.EXPAND_IF_SYNTAX};
```

### SyntaxLoweredEnum.HdrColorLowered

Deprecated in **v2.6.0**.

With `Features.LOWER_HDR_COLORS`, the converted copy of a declaration that contains an HDR color is rendered before it: it is
no longer inserted in the AST, so no declaration is flagged `SyntaxLoweredEnum.HdrColorLowered`. The flag keeps its
value. There is no replacement: the declarations that contain an HDR color are flagged `EnumAstNodeStatus.HdrColor`.

### Boolean feature options

Deprecated in **v2.5.0**.

The boolean options of the syntax lowering, minification and cleanup features are replaced by the flags of the
`features` option (`Features`). The default is `Features.DEFAULT` (`COMPUTE_CALC_EXPRESSION | COMPUTE_SHORTHAND |
COMPUTE_TRANSFORM | OPTIMIZE_SELECTORS | MINIFY_AST | REMOVE_EMPTY_RULES | REMOVE_CHARSET | REMOVE_DUPLICATE_DECLARATIONS`).
A flag is added with `|` and removed with `& ~`.

The deprecated options still work: `true` sets their flag, `false` clears it (`nestingRules` is the inverse: `false`
sets `EXPAND_NESTING_RULES`, `true` clears it). Each one adds a warning with the fix to the errors of the result, for
example `deprecated option 'removePrefix': add the flag to 'features' instead: 'features:
Features.DEFAULT | Features.REMOVE_PREFIXES'`.

| Deprecated option                    | Options                                       | Replacement                                                   |
|--------------------------------------|-----------------------------------------------|---------------------------------------------------------------|
| `expandNestingRules: true`           | `ParserOptions`, `RenderOptions` (`render()`) | `Features.DEFAULT \| Features.EXPAND_NESTING_RULES`           |
| `nestingRules: false`                | `ParserOptions`                               | `Features.DEFAULT \| Features.EXPAND_NESTING_RULES`           |
| `expandIfSyntax: true`               | `ParserOptions`                               | `Features.DEFAULT \| Features.EXPAND_IF_SYNTAX`               |
| `evaluateMixins: true`               | `ParserOptions`                               | `Features.DEFAULT \| Features.MIXINS`                         |
| `removePrefix: true`                 | `ParserOptions`                               | `Features.DEFAULT \| Features.REMOVE_PREFIXES`                |
| `inlineCssVariables: true`           | `ParserOptions`                               | `Features.DEFAULT \| Features.INLINE_CSS_VARIABLES`           |
| `computeCalcExpression: false`       | `ParserOptions`                               | `Features.DEFAULT & ~Features.COMPUTE_CALC_EXPRESSION`        |
| `computeShorthand: false`            | `ParserOptions`, `PropertyListOptions`        | `Features.DEFAULT & ~Features.COMPUTE_SHORTHAND`              |
| `computeTransform: false`            | `ParserOptions`                               | `Features.DEFAULT & ~Features.COMPUTE_TRANSFORM`              |
| `optimizeSelectors: false`           | `ParserOptions`                               | `Features.DEFAULT & ~Features.OPTIMIZE_SELECTORS`             |
| `minifyAST: false`                   | `ParserOptions`                               | `Features.DEFAULT & ~Features.MINIFY_AST`                     |
| `removeEmpty: false`                 | `ParserOptions`, `RenderOptions` (`render()`) | `Features.DEFAULT & ~Features.REMOVE_EMPTY_RULES`             |
| `removeCharset: false`               | `ParserOptions`                               | `Features.DEFAULT & ~Features.REMOVE_CHARSET`                 |
| `removeDuplicateDeclarations: false` | `ParserOptions`, `PropertyListOptions`        | `Features.DEFAULT & ~Features.REMOVE_DUPLICATE_DECLARATIONS`  |
| `keepMixins: true`                   | `ParserOptions`                               | `Features.DEFAULT \| Features.MIXINS \| Features.KEEP_MIXINS` |

The behavior of these options is unchanged, with three exceptions:

- `minifyAST`: the ast is minified only with `minify: true`, like the other minification features. `{minify: false,
  minifyAST: true}` no longer minifies the ast.
- `removeDuplicateDeclarations`: only `true` and `false` are deprecated. A string or an array of strings still lists
  the properties whose duplicate declarations are kept, when `REMOVE_DUPLICATE_DECLARATIONS` is set.
- `removeEmpty` in `render()`: when `features` is not set, `render()` uses `Features.DEFAULT` without `REMOVE_EMPTY_RULES` if
  the output is not minified (`minify: false`), as `removeEmpty` defaulted to `minify`. An explicit `features` value is
  used as given.

`Features.ALL` sets every flag but `KEEP_MIXINS`.

```ts
import {transform, Features} from '@tbela99/css-parser';

// before: {nestingRules: false, removePrefix: true, computeShorthand: false, removeEmpty: false}
const result = await transform(css, {
    features: (Features.DEFAULT | Features.EXPAND_NESTING_RULES | Features.REMOVE_PREFIXES) &
        ~Features.COMPUTE_SHORTHAND &
        ~Features.REMOVE_EMPTY_RULES
});
```

### parseDeclarations(declaration, arena)

Deprecated in **v2.5.0**.

The arena is now the first argument of `parseDeclarations()`. The old order still works: the arguments are swapped, and
the first call logs a warning with `console.warn()`.

| Deprecated call                         | Replacement                              |
|-----------------------------------------|------------------------------------------|
| `parseDeclarations(declaration, arena)` | `parseDeclarations(arena, declaration)`  |
| `parseDeclarations(declaration, null)`  | `parseDeclarations(declaration)`: the declarations are allocated in a new arena |

```ts
import {AstArena, parseDeclarations} from '@tbela99/css-parser';

const arena = new AstArena();

// before: parseDeclarations('color: red', arena)
const {nodes} = parseDeclarations(arena, 'color: red');
```

## Past deprecations

Each of these was deprecated in **v1.4.4** and removed in **v2.0.0**.

| Deprecated API                                                                                                    | Replacement                                                                                         |
|-------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------|
| commonjs entry point (`@tbela99/css-parser/cjs`, `dist/index.cjs`)                                                | the ES module: `import ... from '@tbela99/css-parser'`                                              |
| `parseFile()`                                                                                                     | `parse({file, asStream, ...options})`                                                               |
| `transformFile()`                                                                                                 | `transform({file, asStream, ...options})`                                                           |
| `ValidationLevel` enum (the `validation` option)                                                                  | a boolean: `validation: true` or `validation: false`                                                |
| `EnumToken.InvalidRuleNodeType`, `EnumToken.InvalidAtRuleNodeType`, `EnumToken.InvalidDeclarationNodeType`        | the nodes keep their type, an invalid node has the state `EnumAstNodeStatus.Invalid`                |
| `AstInvalidRule`, `AstInvalidAtRule`, `AstInvalidDeclaration` types                                               | `AstRule`, `AstAtRule`, `AstDeclaration` with the state `EnumAstNodeStatus.Invalid`                 |

When the invalid node types were removed, the `EnumToken` values that followed them were renumbered and `EnumToken`
now starts at 1. Use the `EnumToken` names, not their values.
