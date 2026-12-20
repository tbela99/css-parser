# Contributing

Thanks for your interest in contributing to CSS Parser. This guide explains how to get the project running locally, update its generated configuration data, run the checks, and submit a change. It is intended to help new contributors get started and make contributions easier to review.

## Get the source

1. Fork the repository on GitHub.
2. Clone your fork and enter the project directory:

	```sh
	git clone https://github.com/<your-user-name>/css-parser.git
	cd css-parser
	```

3. Add the upstream repository and install the root project dependencies:

	```sh
	git remote add upstream https://github.com/tbela99/css-parser.git
	npm install
	```

4. Create a branch for your change:

	```sh
	git switch -c descriptive-branch-name
	```

Use a current Node.js release compatible with the project dependencies.

## Update generated configuration

The repository includes scripts for refreshing generated CSS shorthand properties and syntax data. Run them from the project root:

```sh
npm run config-update
npm run syntax-update
npm run constants-update
```

`config-update` regenerates `src/data/properties.json`. `syntax-update` regenerates `src/data/validation.json` from the consolidated [W3C webref](https://github.com/w3c/webref) CSS definitions (`https://cdn.jsdelivr.net/npm/@webref/css@8.8.2/css.json`, `@webref/css` is not a dependency: update the version in `scripts/webref.ts` and `scripts/shorthand.ts` to use a newer version. mdn-data and the csstree patch are also pulled from versioned urls) and therefore requires an internet connection. It prints a summary of the syntax changes and appends it to `SYNTAX-CHANGES.md` (ignored by git): port the relevant changes to `CHANGELOG.md`. The removed definitions are grouped by origin (legacy mdn-data, mdn-data patch, `scripts/local-patch.json` or removed from webref), using the origins saved in `src/data/validation.origins.json`: commit it with `src/data/validation.json`. The properties and the selectors that webref does not define keep their mdn-data definition, with the types they reference (the non standard properties `box-orient`, `font-smooth`, `-ms-user-select`, `-webkit-tap-highlight-color`, the pseudo elements `::-webkit-slider-thumb`): the results are the same as with the syntax files generated from mdn-data. The other definitions that webref does not provide (prose syntaxes, units) are added to `scripts/local-patch.json`. The renamed properties (the legacy name aliases of webref that are not vendor prefixed) are reported as renamed: add them to `renamedStandardProperties` (`src/lib/syntax/syntax.ts`). The vendor prefixed legacy name aliases are stored as aliases of the standard property, with no other key (`"-webkit-align-content": { "alias": "align-content" }`): they are validated with its syntax and they are not renamed. When mdn-data, the csstree patch or `scripts/local-patch.json` provide a legacy syntax for a vendor prefixed alias, the syntax of the standard property is extended with it (`-webkit-mask-clip: <'mask-clip'> | [ <coord-box> | no-clip | border | padding | content | text ]#`): add the legacy syntax of a vendor prefixed alias to `scripts/local-patch.json`, the script adds the syntax of the standard property. The sources are applied in this order: mdn-data, the csstree patch, `scripts/local-patch.json`. A patch replaces the legacy syntax of the previous sources, or extends it when its syntax starts with `|`. Review the generated changes and include them when they are relevant to your contribution.

`syntax-update` also regenerates `src/data/constants.json` (see `scripts/constants.ts`), read by `src/syntax/constants.ts`. Do not edit it or the variables that read it:

- `colorsFunc`: the color functions, the functions referenced by the definition of `<color>` (`rgb()`, `color-mix()`, `light-dark()`). The name of a function is the name of the function token of its syntax (`<hdr-color()> = color-hdr( ... )` is `color-hdr`). Add the other color functions to `colorFunctions` in `scripts/local-patch.json` (`color-layers()`).
- `imageFunc`: the image functions, the functions referenced by the definition of `<image>` (`linear-gradient()`, `image-set()`), without the urls and the colors. Add the other image functions to `imageFunctions` in `scripts/local-patch.json` (`paint()`, `-webkit-image-set()`).
- `colorFuncColorSpace`: the color spaces of `color()` (`<predefined-rgb>`, `<xyz-space>`) and the rectangular color spaces (`<rectangular-color-space>`). `rectangularColorSpaces` (the interpolation color spaces of `color-mix()`) and `predefinedRgbColorSpaces` (the color spaces whose channels are `r`, `g`, `b`) are updated too. A new color space is valid, it is not converted: add it to `convertibleColorSpaces` (`src/syntax/constants.ts`) when its conversion is implemented (`color2srgbvalues()`). The color functions that have no color type (`ColorType`) are not converted either.
- `COLORS_NAMES`: the named colors of `<named-color>`, and their value, resolved from the pinned `color-name` package (`https://cdn.jsdelivr.net/npm/color-name@2.1.1/index.js`). A named color whose value is not resolved is not added, it is reported. Add the other named colors, or a value, to `namedColors` in `scripts/local-patch.json` (`transparent`).
- the known pseudo classes and pseudo elements are the selectors of `src/data/validation.json`: add a vendor specific pseudo to the `selectors` of `scripts/local-patch.json` (`"::-webkit-search-decoration": { "syntax": "::-webkit-search-decoration" }`), not to the constants.
- `pseudoAliasMap`, `webkitExtensions`, `mozExtensions`: the vendor prefixed aliases (`"::-moz-selection": "::selection"`) and the vendor extensions documented by MDN, maintained in `pseudoAliases` and `vendorExtensions` of `scripts/local-patch.json`.

The changes of the constants are reported in the summary (`### constants`). `constants-update` regenerates `src/data/constants.json` from the current `src/data/validation.json` and `scripts/local-patch.json`, without updating the syntax file: run it after editing the constants of `scripts/local-patch.json`. It requires an internet connection (the values of the named colors). A test checks that `src/data/constants.json` is in sync with both files.

## Support a new shorthand

`syntax-update` makes the parser validate a new shorthand, but it is not minified until it has a definition: the
minifier merges the longhands into the shorthand (`margin-top`, `margin-right`... into `margin`) and removes the default
values from the definitions of `scripts/shorthand.ts`, compiled to `src/data/properties.json` by `config-update`.

1. Check that the shorthand and its longhands are in `src/data/validation.json`. When webref does not define them, add
   their syntax to `scripts/local-patch.json` and run `npm run syntax-update`.
2. Add the definition to `scripts/shorthand.ts`, in one of two lists:

   - `properties`, the property sets, handled by `PropertySet` (`src/parser/declaration/set.ts`): the longhands take
     the same kind of value for different sides or axes, and the values can be shortened the way `margin` is
     (`1px 1px 1px 1px` is `1px`). List the longhands in the order of the values of the shorthand:

     ```ts
     {
         shorthand: "gap",
         properties: ["row-gap", "column-gap"],
         types: ["Length", "Perc"],
         multiple: false,
         separator: null,
         keywords: ["normal"],
     },
     ```

   - `map`, the mapped shorthands, handled by `PropertyMap` (`src/parser/declaration/map.ts`): the longhands are
     different properties (`font`, `border`, `flex-flow`). An entry is the definition of the shorthand, followed by the
     definition of each longhand: its token types, keywords and default value. `default` lists the values of the
     shorthand that set the initial value of every longhand, the shortest first:

     ```ts
     [
         {
             shorthand: "flex-flow",
             pattern: "flex-direction flex-wrap",
             keywords: [],
             default: ["row", "nowrap"],
         },
         [
             {
                 shorthand: "flex-direction",
                 properties: {
                     keywords: ["row", "row-reverse", "column", "column-reverse"],
                     default: ["row"],
                     types: [],
                 },
             },
             {
                 shorthand: "flex-wrap",
                 properties: { keywords: ["wrap", "nowrap", "wrap-reverse"], default: ["nowrap"], types: [] },
             },
         ],
     ],
     ```

     The longhands accept more settings when the syntax needs them: `keepDefault` (the value is required, even when it
     is the default), `multiple` and `constraints.mapping.max` (a longhand with several values), `implied` (an omitted
     value repeats another longhand, as in `grid-area`), `prefix` and `previous` (a value introduced by a `/` that
     follows another longhand, as in `font` and `grid-template`), `separator` (a list of values, as in `animation`).
     See `PropertyMapType` and `ShorthandPropertyType` in `src/@types/shorthand.d.ts` for every setting, and the
     existing definitions for examples.

3. Run `npm run config-update`. It also computes from webref the properties that each shorthand resets and overrides
   (`overrides`, `resets`, `longhands`, `zero` in `src/data/properties.json`): do not add them by hand. Set
   `CSS_WEBREF` to a local copy of `css.json` to run it offline.
4. Add tests to `test/specs/code/shorthand.js`, and to `test/specs/code/cascade-shorthands*.js` for the cascade. Cover
   at least: the longhands are merged only when all of them are declared, the default values are removed, a shorthand
   overrides the longhands declared before it, and the declarations with `!important` or `var()` are not merged with
   the others.
5. Add the shorthand to the list of the supported shorthands in `files/minification.md`.

## Building

Run the build command:

```sh
npm run build
```

Validate your changes before committing using deno:

```sh
deno publish --dry-run
```

Changes are also validated when building the documentation:

```sh
npm run doc
```

## Run tests

Run the complete Node.js and browser test suites before submitting a change:

```sh
npm test
```

For a quicker, focused check, run either suite:

```sh
npm run test:node
npm run test:web
```

The browser tests use Playwright with Chromium, Firefox, and WebKit. Install the required browsers if Playwright reports that they are missing.

For debugging, run either suite:

```sh
npm run debug:node
npm run debug:web
```
## Check code coverage

Generate Node.js coverage reports with:

```sh
npm run test:cov
```

The command prints a text summary and writes an HTML report under `coverage/`. Browser coverage can be collected separately with:

```sh
npm run test:web-cov
```

When changing behavior, add or update tests that exercise it and use the coverage reports to spot untested paths.

## Run the benchmark

The benchmark has its own dependencies and must be run from the `benchmark/` directory. Install them with [pnpm](https://pnpm.io): `npm install` fails to install them.

```sh
cd benchmark
pnpm install
pnpm run all
```

This computes output sizes, runs the timing benchmarks, and generates `benchmark/results/benchmark.html`. Open that report to inspect the results. To run individual stages, use `pnpm run sizes`, `pnpm run bench`, or `pnpm run report` from `benchmark/`.

## Open a pull request

1. Review your changes and make sure no unrelated generated files or benchmark results are included.
2. Run the relevant tests; include coverage or benchmark results when they help explain the change.
3. Push your branch to your fork:

	```sh
	git push -u origin descriptive-branch-name
	```

4. Open a pull request on GitHub against `tbela99/css-parser`'s `master` branch.
5. In the pull request description, explain the problem and the proposed change, link any related issue, and list the checks you ran. Include before-and-after benchmark results for performance-related changes.

Keep each pull request focused, and be ready to discuss or revise the change during review.
