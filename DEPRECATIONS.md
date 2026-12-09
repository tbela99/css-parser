# Deprecations

This file lists the deprecated APIs of `@tbela99/css-parser`, the release that deprecated them, their replacement and
the release that removed them. A deprecated API keeps working until it is removed.

See [CHANGELOG.md](./CHANGELOG.md) for the details of each release and the [migration guide](./files/migration.md) for
the breaking changes of 2.0.0 that were not preceded by a deprecation.

## Current deprecations

### Boolean feature options

Deprecated in **v2.5.0**.

The boolean options of the syntax lowering and minification features are replaced by the flags of the `features`
option (`Features`). The default is `Features.DEFAULT` (`COMPUTE_CALC_EXPRESSION | COMPUTE_SHORTHAND |
COMPUTE_TRANSFORM | OPTIMIZE_SELECTORS`). A flag is added with `|` and removed with `& ~`.

The deprecated options still work: `true` sets their flag, `false` clears it. Each one adds a warning with the fix to
the errors of the result, for example `deprecated option 'removePrefix': add the flag to 'features' instead: 'features:
Features.DEFAULT | Features.REMOVE_PREFIXES'`.

| Deprecated option              | Options                                      | Replacement                                            |
|--------------------------------|----------------------------------------------|--------------------------------------------------------|
| `expandNestingRules: true`     | `ParserOptions`, `RenderOptions` (`render()`) | `Features.DEFAULT \| Features.EXPAND_NESTING_RULES`     |
| `expandIfSyntax: true`         | `ParserOptions`                              | `Features.DEFAULT \| Features.IF_SYNTAX`                |
| `evaluateMixins: true`         | `ParserOptions`                              | `Features.DEFAULT \| Features.MIXINS`                   |
| `removePrefix: true`           | `ParserOptions`                              | `Features.DEFAULT \| Features.REMOVE_PREFIXES`                 |
| `inlineCssVariables: true`     | `ParserOptions`                              | `Features.DEFAULT \| Features.INLINE_CSS_VARIABLES`     |
| `computeCalcExpression: false` | `ParserOptions`                              | `Features.DEFAULT & ~Features.COMPUTE_CALC_EXPRESSION`  |
| `computeShorthand: false`      | `ParserOptions`, `PropertyListOptions`       | `Features.DEFAULT & ~Features.COMPUTE_SHORTHAND`        |
| `computeTransform: false`      | `ParserOptions`                              | `Features.DEFAULT & ~Features.COMPUTE_TRANSFORM`        |
| `optimizeSelectors: false`     | `ParserOptions`                              | `Features.DEFAULT & ~Features.OPTIMIZE_SELECTORS`       |

```ts
import {transform, Features} from '@tbela99/css-parser';

// before: {expandNestingRules: true, removePrefix: true, computeShorthand: false}
const result = await transform(css, {
    features: (Features.DEFAULT | Features.EXPAND_NESTING_RULES | Features.REMOVE_PREFIXES) & ~Features.COMPUTE_SHORTHAND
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
