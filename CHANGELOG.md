# Changelog

# v2.8.0

This release adds 13 features and fixes 10 bugs. New features include a syntax matcher that lets users extend the supported syntaxes and media features at runtime, a strict mode that rejects malformed tokens instead of recovering them, and the validation of files retrieved with fetch().

## Feature

- [x] syntax matcher: `matchSyntax()`, `isType()` and `matchDeclaration()` validate a string or a node of an arena,
  `matchSelector()` and `matchAtRule()` validate a selector and an at-rule
- [x] `Features.TRACE_VALIDATION` records the syntaxes that matched a declaration value, `var()` and the other
  substitution functions included, read with `arena.getTrace(id)`. the declarations that have the same value share
  their trace
- [x] `addUserSyntax()`, `setUserSyntax()` and `removeUserSyntax()` user defined syntaxes: declarations,
  types, functions, selectors, at-rules and descriptors. the syntaxes of the library are augmented, never replaced, and
  are matched first
- [x] a declaration altered by a visitor is unvalidated, without a new parse: `validateSyntax(arena, id, options)`
  validates a declaration, a rule or an at-rule again and updates its state and its errors, with the options `trace`
  and `recursive`
- [x] `defineMediaFeature()` and `removeMediaFeature()` user defined media features. the media features
  of the library are never changed
- [x] `clearUserSyntax()` removes all the user syntaxes and media features, and frees what was computed from
  them
- [x] `strict` parser option: the input is not patched, the nodes that are still open at the end of the input are
  dropped. the syntax matcher functions accept a `strict` argument
- [x] parse stats: `dropped`, `invalid`, `unparsed`, `malformed` count the nodes dropped by the parser,
  `validationFailed` the nodes that do not match their syntax and are kept. `droppedNodes` and `validationFailedNodes`
  give the file and the location of each of them. the counters include the imports and the inputs, each input and
  import has its own
- [x] the url loader rejects a response whose content type is not `text/css` or `text/plain` (`application/json`,
  `+json` or `text/plain` for the source maps). the `userAgent` option sets the user agent of the requests, node
  sends `DEFAULT_USER_AGENT` (the latest Firefox) by default
- [x] `events.invalid` parser option: a handler called before each invalid, malformed, unparsed or unknown node is
  dropped, it returns the new validation state of the node (`!important` is kept) or `null`. the dropped nodes, the bad
  tokens and the statements that are not parsed are kept until the end of the parse, so a visitor or the handler can
  keep them
- [x] a statement that is not parsed (`color red`, a stray `}`, an invalid block) is a raw node
  (`EnumToken.RawNodeTokenType`), rendered with its original text when it is kept
- [x] `arena.text(node)` and `node.text()` return the original text of a node
- [x] `arena.getSources()` lists the sources of an arena: their id (the `srcId` of the locations), their file and their
  css, decoded when it is read
- [x] the arena owns the code units of its sources and keeps no other copy of the css: a buffer given by the caller is
  copied once, a string input is not kept, the whole css is decoded only when it is read. the sources are transferred
  with the arena (`toTransferableArenaObject()`) instead of being copied
- [x] the validation errors of the nodes are stored in a table of numbers and interned strings, their location as an
  offset of their source. `arena.getErrors(id)` and `arena.errors` return copies: the errors of a node are changed
  with `arena.setErrors(id, errors)`. `compact()` removes the errors of the dropped nodes
- [x] `arena.toPlainObject()` and the export of an arena to another thread no longer carry the selectors of the
  minifier (`raw`, `optimized`): they are internal caches, built again when needed
- [x] the built-in type `<lang-ident>` validates a language tag: a language of the `languages` list, followed by
  subtags of letters and digits separated by `-` (`en`, `en-US`, `en-Latn-US`, `es-419`). `<language-code>` is `<lang-ident>#`: `:lang()` accepts a list. the languages of
  `:lang()` take the case of the configuration (`EN-US` is `en-US`) and the duplicates are removed
- [x] `mode` option (`ParseMode`): `DEFAULT`, `FAST`, `WHITE_SPACE`. combined modes: `DEFAULT` wins, then `FAST`. `fastMode` is deprecated: `mode: ParseMode.FAST`
- [x] fast mode: a duplicate declaration is dropped only when a valid declaration of the property follows it: `color:red;color:foo` is kept, `color:red;color:foo;color:blue` is `color:blue`. a value with `var()` is valid, it is not validated
- [x] `ParseMode.WHITE_SPACE`: the css is scanned without the tokenizer, the selectors, preludes and values are not
  parsed: the comments are removed (kept with `removeComments: false`), the whitespace is trimmed, the tokens are not optimized, nothing is validated or
  minified (`render()` included: `minify`, `minifyValues` and `convertColor` are `false`). css modules parse the css, `resolveImport` is not
  supported. `@charset` requires a single space and a double quoted string. the unparsed nodes have `EnumAstNodeStatus.Raw`
- [x] `ParseMode.WHITE_SPACE` does not parse what a visitor visits: the handlers receive the raw nodes and the raw
  tokens (a raw value is one `Literal` token). `validateSyntax()` parses a raw node on demand
- [x] the parse features of `ParseMode.WHITE_SPACE`: `Features.PARSE_AT_RULE_PRELUDES`, `Features.PARSE_SELECTORS`,
  `Features.PARSE_VALUES`, `Features.PARSE_CUSTOM_PROPERTIES` parse their part into tokens, without validation. they
  are not part of `Features.DEFAULT` nor `Features.ALL`, the other modes ignore them
- [x] `ParseMode.WHITE_SPACE` settings are defaults: the options that are given win (`minifyValues`, `beautify`,
  `features`, `removeComments`...). `minify: true` minifies the parsed values too, unless `minifyValues` is given.
  `transform()` minifies by default in `ParseMode.DEFAULT` only
- [x] the case-insensitive names are written in their canonical spelling, in all the modes: the pseudo-classes and the
  pseudo-elements (`:HOVER` is `:hover`, `::BEFORE` is `:before`), the an+b expressions, the modifiers of the attribute
  selectors, the names of the media and container features, the properties of `@supports`, the keyframe selectors and
  the function names (`FORMAT()` is `format()`, `SCALEX()` is `scaleX()`). the custom names (`:--a`, `--a()`) are kept.
  `ParseMode.WHITE_SPACE` writes them with the parse features of their part
- [x] the white space modes drop the leading zero of the numbers (`0.5em` is `.5em`) and write the declaration names
  in lowercase, the case of the custom properties is kept
- [x] the white space modes do not validate the selectors and the at-rule preludes
- [x] an explicit `validation: true` validates the css in the white space modes: the css is parsed
- [x] `parseDeclarations()` parses a string once per arena and returns copies: the same string costs a clone
- [x] `render()` renders an ast with the mode of its parse, unless the options set one
- [x] `validateSyntax()` parses a raw node on demand: its tokens are created and the `Raw` flag is removed
- [x] the compiled syntax matchers validate the values that contain `var()`, `env()`, `attr()`, `if()` or a custom
  function call: a substitution function stands for one value, its arguments are validated like the interpreter does
- [x] the arguments of `rgb()`, `hsl()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()`, `color()` and `color-mix()`
  are checked once, when the color is parsed: an invalid color reports its own error only
- [x] the syntax matcher (`matchDeclaration()`, `matchSelector()`, `matchAtRule()`, `validateSyntax()`) parses its strings with
  the sub-parsers, not the parser: no visitor runs
- [x] the empty rules and at-rules are removed in all the modes, also when the output is not minified
- [x] the whitespace before and after `)` is removed in all the modes, except in the custom properties and the
  beautified output
- [x] `ParseMode.WHITE_SPACE` converts the colors of the parsed values with `convertColor`, and drops only the
  identical declarations, found by name without creating strings: `color:red;color: red` is `color:red`
- [x] `ParseMode.WHITE_SPACE`: the errors were located on the first line, a string was cut at the new line that follows
  an escape sequence (`"\61\nb"`)
- [x] `parseDeclarations()` parses the declarations without with a sub-parser, with the mode of the arena
  (`arena.parseSettings`): raw declarations in a skip mode. the other internal parses follow the same mode
- [x] the playground uses shareable urls
- [x] the benchmarks measure `ParseMode.WHITE_SPACE`, with and without the values parsed: the minifiers, the large
  files, `parseSync()`, the walkers and the visitors. the large files include yuku-css
- [x] faster minification: a merge of rules is rejected without computing the sizes or building the merged selector
  when the merged selector is longer than the shared declarations, and a selector is optimized once. the declaration
  parser compacts the value tokens once. 3 to 4% faster in the default and fast modes
- [x] `matchSyntax()` and `isType()` use the compiled matcher of the definition first, and the interpreter when it
  does not accept the value (a user syntax, a substitution function). the descriptors of the at-rules and the
  parameters of `@function` and `@mixin` are compiled too
- [x] a keyword is written as the syntax spells it: `text-rendering: OPTIMIZESPEED` → `optimizeSpeed`, `size: a4` → `A4`
- [x] a declaration that exists but is not a descriptor of its at-rule is dropped: `color` in `@font-face`
- [x] `ParseMode.WHITE_SPACE` with `Features.PARSE_AT_RULE_PRELUDES` lowercases the names of the `@import` and
  `@container` preludes

## Bug Fixes

- [x] an attribute selector with an uppercase modifier (`[a="b" I]`) was dropped
- [x] `ParseMode.WHITE_SPACE` with `Features.PARSE_SELECTORS` dropped the rules of a `@keyframes` whose prelude is not
  parsed
- [x] `ParseMode.WHITE_SPACE`: the source whitespace next to `+` and `-` was doubled by `minifyValues`: `calc(1px  +  2px)`
- [x] `none` was never a `<custom-ident>`: it is a keyword only when the syntax lists it. `font-family: none` and
  `grid-row-end: none` are valid, `font-family: none` is merged into `font`
- [x] `position-area` and `position-anchor` were dropped from `@position-try`
- [x] the case of `@import "a.css" LAYER PRINT`, of a double range name `(1px < WIDTH < 2px)` and of a `@container`
  keyword value `(orientation: LANDSCAPE)` was kept

- [x] merging a run of rules that have the same declarations was quadratic: the rules are merged once, when the run
  ends. the empty rules are not merged
- [x] a nested rule visited again by the minifier was wrapped twice: its parent selector was repeated in it
- [x] an arena that held more than 256 sources wrote the text of another source: the index of the source of a
  location was 8 bits. the index is 32 bits, the start and the end of a location are 32 bits
- [x] a css larger than the 32 bits offsets is rejected with a `RangeError` instead of wrapping
- [x] the lookup of the source of a location, the raw strings read again and the duplicate selectors were quadratic
- [x] the end of the input closes the brackets and the blocks of a custom property value: `.a { --b: { c: d` is
  `.a { --b: { c: d } }`
- [x] a `;` or a `}` that ends a statement in which a parenthesis, a bracket or a function is open is a parse error:
  the rule, the at-rule or the declaration is malformed. `@import "a" layer(x;}` was patched into
  `@import "a" layer(x);`
- [x] the validation of the expressions in parentheses of the math functions in a value that is not a declaration:
  `calc((1px + 2em) * 3)`, `min(1px, (2px + 1px))`
- [x] the stats of the inputs that follow the first one did not count the nodes of their statements (`nodesCount`)
- [x] the minifier changed the order of the rules when it merged their shared declarations:
  `.a{color:red;width:3px}.b{color:blue;width:3px}` was `.b{color:blue}.a{color:red}...`
- [x] invalid selectors were accepted: `.a..b`, `.a > > .b`, `a>>b`, a combinator that is not followed by a compound
  selector (`.a > "x"`), a string or a `=` outside of an attribute selector
- [x] a stray `}` and the garbage at the end of a block or of the input (`foo`, `"abc"`) were dropped without an error:
  they are reported (`unexpected token '}'`, `invalid statement`)
- [x] a comma separated list (`#`) accepted a trailing comma: `transition-property: a,`
- [x] the tokenizer merged the text before a `;`, a `:` or a `.` with the next token: `color: red !imp;`, `..b`
- [x] the location of a declaration that ends with a function did not include the function
- [x] `parseColor: false` converted the colors: they are kept as they are written, their arguments still validated.
  `convertColor: false` writes the hex colors and the color functions as they are written
- [x] the whitespace after `url(` was kept: `url( a.png )` was `url( a.png)`, `@import url( a.css )` was
  `@import " a.css"`

# v2.7.0

This release adds five features, 1 performance improvement and fixes 9 bugs.

## Feature

- [x] Features.INLINE_CUSTOM_MEDIA is enabled by default
- [x] validate unknown and invalid media query features
- [x] declarations are case insensitive while custome properties are.
- [x] bump css validation syntax to @webref/css@8.8.4
- [x] normalize case for declarations and ident tokens

## Performance

- [x] minifier: the rules that are nested into the same rule are added to it, its children are no longer moved for each
  rule: `transformSync()` of `larger.css.txt` (23.5 MB, `npm run large` in `benchmark/`) takes 2,199 ms instead of
  3,003 ms

## Fix
- [x] names: the escape sequences in the names of the at-rules, of the declarations and of the custom properties were not decoded: `@\69mport` was an unknown at-rule and `c\6flor` was not `color`. the visitors and `arena.getName()` read the decoded names
- [x] at-rules: the names are case-insensitive: `@MEDIA` and `@IMPORT` were unknown at-rules, they are `@media` and `@import`. the names of the unknown at-rules are kept
- [x] functions: a function whose name has an escape sequence was not recognized, and its name or its url could be lost: `color: r\67 b(255 0 0)` was `color:(255 0 0)`. the known functions have their canonical spelling: `-webkit-image\2dset()` is `-webkit-image-set()`
- [x] images: `-webkit-image-set()` and the prefixed gradients `-moz-radial-gradient()`, `-o-radial-gradient()`, ... are image functions. the list of the image functions is generated from the syntaxes
- [x] values: the escape sequences in the identifiers, the units, the hex colors, the unquoted urls and `!important` were not decoded, and their values were not recognized: `color: r\65 d` is `color:red`, `width: 1p\78` is `width:1px`, `color: #\66 00` is `color:red`. the characters that are not printable stay escaped
- [x] selectors and at-rule preludes: the escape sequences were not decoded: `.f\6fo` is `.foo`, `@media pr\69nt` is `@media print`. the rules of `.foo` and `.f\6fo` are merged
- [x] strings: a decoded quote, backslash or new line was not escaped: `content: "\22"` was `content:"""`, it is `content:"\""`. `"\\e"` was decoded as an escape sequence
- [x] strings: a string that contains an escaped `\r\n`, or a hexadecimal escape followed by a new line, was an invalid string
- [x] declarations: a declaration that ends with a dimension followed by an escape was dropped when another declaration follows it: `margin: 1px\9; color: red`

# v2.6.0

This release bundles multiple inputs, minifies the conditions of the at-rules, introduces 21 features, 1 performance improvement and fixes 87 bugs.

- **Feature flags**: `Features.IF_SYNTAX` is renamed `Features.EXPAND_IF_SYNTAX` and `Features.HDR_COLORS` is renamed `Features.LOWER_HDR_COLORS`. `Features.IF_SYNTAX`, `Features.HDR_COLORS` and `Features.REMOVE_EMPTY` are deprecated aliases of `Features.EXPAND_IF_SYNTAX`, `Features.LOWER_HDR_COLORS` and `Features.REMOVE_EMPTY_RULES`.
- **Multiple inputs and bundling**: `input` and `file` accept arrays, merged into one stylesheet. `bundle()` merges files with the imports resolved by default, and `arena.appendText()` / `arena.appendFile()` append css to a parsed stylesheet.
- **Custom media queries**: the new flag `Features.INLINE_CUSTOM_MEDIA` replaces the `@custom-media` queries used by the `@media` rules with their definition.
- **Smaller output in fast mode**: `fastMode` drops the duplicate declarations and renames the Internet Explorer 10 flexbox properties. bootstrap 4 is 4.1% smaller (160,131 bytes → 153,541 bytes).
- **Faster plain objects**: `arena.toPlainObject()` of tailwind 2.0.4 takes 33.6 ms instead of 45.7 ms and uses 6% less memory.
- **Visitors**: the `Value` visitor visits the tokens of the values, and the value of a visitor key can be an array of handlers.
- **Shorter conditions**: the conditions of `@media`, `@container`, `@supports`, `@when`, `@else` and `@import` are minified, in fast mode too: `not (width <= 1024px)` is `(width>1024px)`.

## Performance

⚡ Zero-Crossing Rust & WASM AST Traversal
without serializing AST nodes across the Rust/JS boundary on every visitor callback, @tbela99/css-parser-napi and @tbela99/css-parser-wasm share the AstArena directly with JavaScript through columnar TypedArray views:

- 30x faster visitors & walkers: Traverse nodes, check types, and update flags in JS with zero FFI callsper node.
    0.78 ms to walk a 3.56 MB stylesheet (tailwind-2.0.4.css) in N-API (0.87 ms in WASM).
- ~2x faster end-to-end visitor transforms than pure TypeScript, even when visiting every single node and token.
Medians with tailwind 2.0.4 (3.6 MB) on an Apple M2, Node.js 27 (`npm run api` in `benchmark/`).
- [x] arena: `arena.toPlainObject()` is faster: 33.6 ms instead of 45.7 ms, 6% less memory

## Feature
- [x] added visitors and walkers benchmark comparing ts, napi and wasm performance.
- [x] visitors: `Value` visits the tokens of the values (declaration values, at-rule preludes and their tokens), not the nodes. `All` and a function named `visitor` visit every node and token. `Value` takes the same forms as `All`: a function, a named function, an array, `{type: WalkerEvent.Enter, handler}`
- [x] visitors: the value of a key can be an array of handlers: `{Declaration: [handler, {color: handler}, {type: WalkerEvent.Leave, handler}]}`
- [x] source maps: `render()` reads the input source map: the `inputSourceMap` option or the `data:` url of the `sourceMappingURL` comment that ends the stylesheet. `parse()` and `parseSync()` ignore `sourcemap` and `inputSourceMap`
- [x] inputs: `input` and `file` accept arrays, merged into one stylesheet: `transform({file: ['a.css', 'b.css']})`
- [x] bundle: `bundle(input, options?)` is `transform()` with `resolveImport` on by default: `bundle(['a.css', 'b.css'])`
- [x] arena: `arena.appendText(css)` and `arena.appendFile(file)` parse css with the options of the stylesheet and append it to the stylesheet
- [x] custom media: `Features.INLINE_CUSTOM_MEDIA` inlines `@custom-media` in `@media` rules: `@custom-media --modern (color), (hover); @media (--modern)` is `@media (color),(hover)`
- [x] features: `Features.IF_SYNTAX` is renamed `Features.EXPAND_IF_SYNTAX`, `Features.HDR_COLORS` is renamed `Features.LOWER_HDR_COLORS`. `Features.IF_SYNTAX`, `Features.HDR_COLORS` and `Features.REMOVE_EMPTY` are deprecated aliases
- [x] @import: `CircularImportError` is exported (`error.code` is `ERR_CIRCULAR_IMPORT`, `error.files` is the chain of imports)
- [x] light-dark(): `light-dark()` of images is an image, not a color: `light-dark(url(a.png), none)`
- [x] none: `none` matches `<image>` (`EnumToken.ImageTokenType`): `background-image: none`
- [x] hdr colors: `Features.ALL` does not include `Features.LOWER_HDR_COLORS`: the hdr colors are not supported by the browsers yet, their fallbacks are opt-in (`Features.ALL | Features.LOWER_HDR_COLORS`)
- [x] hdr colors: with `Features.LOWER_HDR_COLORS`, the converted copy of a declaration is rendered, not inserted in the ast: the stylesheet is not walked by the parser. `SyntaxLoweredEnum.HdrColorLowered` is deprecated
- [x] fast mode: the duplicate declarations of a rule are dropped: `.a{color:red;color:blue}` is `.a{color:blue}`. the rules are not merged (`mergeRules: MergeRulesEnum.None`)
- [x] flexbox: the Internet Explorer 10 properties are renamed: `-ms-flex-pack: justify` is `justify-content: space-between`, `-ms-flex-align: start` is `align-items: flex-start`. a value that contains a vendor prefixed value is not renamed. with `validation`, the renamed value must match the syntax of the standard property
- [x] flexbox: the `-ms-` property is dropped when the rule contains the standard property: `-ms-flex-pack: -ms-foo; justify-content: center` is `justify-content:center`
- [x] font-family: the quotes of the family names made of identifiers are removed: `font-family: "Segoe UI", serif` is `font-family:Segoe UI,serif`
- [x] resolution: a resolution is rendered with its shortest unit, the result of a calculation included: `@media (min-resolution: 192dpi)` is `@media (resolution>=2x)`, `image-set(url(a.png) 96dpi)` is `image-set(url(a.png) 1x)`
- [x] conditions: the conditions of `@media`, `@container`, `@supports`, `@when`, `@else` and `@import` are minified, in fast mode too:
  - the negation of a comparison, or of a keyword: `not (width <= 1024px)` is `(width>1024px)`, `not all and (max-width: 1024px)` is `(width>1024px)`, `not (orientation: portrait)` is `(orientation:landscape)`, `not (hover: none)` is `(hover)`
  - the double negations, the redundant parentheses, the duplicate operands: `not (not (color))`, `((color))` and `(color) and (color)` are `(color)`
  - `all and (color)` is `(color)`, `not all, (color)` is `(color)`, `(min-color: 1)` is `(color)`
  - a lower bound and an upper bound are merged in every at-rule, in any order: `screen and (max-width: 700px) and (min-width: 400px)` is `screen and (400px<=width<=700px)`
- [x] errors: the validation error names the token and the property: `unexpected token` is `unexpected token 'solid' in 'background'`

## Fix
- [x] @container: two lower bounds, or two upper bounds were merged into an invalid range: `(width > 400px) and (width >= 700px)` was `(400px<width>=700px)`
- [x] tokenizer: a name ends with `<`: the feature of `(width<700px)` was not parsed as an identifier
- [x] selectors: an attribute value that is not an identifier was unquoted: `[tabindex="-1"]` was `[tabindex=-1]`, an invalid selector that browsers drop
- [x] values: two tokens that are not separated by a whitespace were merged when a function was rendered as a name or a number, or when a comment was removed: `border: 1px rgb(255 0 0)solid` was `border:1px redsolid`, it is `border:1px red solid`. the arguments of the gradients and the values nested in `light-dark()`, `if()`, `style()` and `{}` are fixed too: `linear-gradient(rgb(255 0 0)10%, blue)` was `linear-gradient(red10%,blue)`
- [x] numbers: a number followed by `[`, `]`, `<`, `>`, `=`, `:`, `|` or `~` without a whitespace was lost: `grid-template-columns: 100px[a]` was `grid-template-columns:[a]`, `@media (400px>width)` threw an error and `@media (400px<width)` was dropped
- [x] conditions: the whitespace around `and` and `or` is written in `if()` and `@custom-media`: `@custom-media --m (color)and (hover)` is `@custom-media --m (color) and (hover)`
- [x] conditions: `and(` and `or(` are functions, not operators: `@media (color) and(hover)`, `@supports` and `@when` with such a condition were accepted, they are invalid
- [x] @supports: the rules with several `or` were dropped: `@supports (a: b) or (c: d) or (e: f)`. the conditions that mix `and` and `or` at the same level are invalid
- [x] @container: the rules that use `or`, or `not` after the name of the container were dropped: `@container (width > 1px) or (height > 1px)`, `@container foo not (width > 1px)`
- [x] @container: `(not (width > 1px))` was rendered `(not( (width>1px))`, and the commas of a list of conditions were dropped
- [x] @media: a color in a media feature threw `Unexpected syntax undefined`: `@media (min-width: rgb(255 0 0))`. the media query is invalid
- [x] selectors: the sign of an an+b expression was lost with `fastMode` or `minify: false`: `:nth-child(n+3)` was `:nth-child(n3)`, an invalid selector that browsers drop
- [x] selectors: the rules that use a valid an+b expression were dropped when it has a whitespace before the offset, a leading `+` or uppercase letters: `:nth-child(n - 3)`, `:nth-child(2n- 1)`, `:nth-child(+n+3)`, `:nth-child(2N+1)`, `:nth-child(EVEN)`
- [x] selectors: `:nth-child(-2n+1)` was `:nth-child(odd)`. it is kept, it only matches the first child
- [x] selectors: `:nth-child(-n)` and `:nth-child(-n+0)` were `:nth-child(n)`, `:nth-child(-2n+0)` was `:nth-child(2n)`. they are `:nth-child(-n)` and `:nth-child(-2n)`, they do not match any child
- [x] selectors: the sign of an an+b expression was lost when the name of the pseudo class has uppercase letters: `:NTH-CHILD(n+3)` was `:NTH-CHILD(n 3)`
- [x] prefixes: `-ms-grid-column-span` and `-ms-grid-row-span` are a number of tracks, they were converted to a line: `-ms-grid-column: 2; -ms-grid-column-span: 3` was `grid-column: 2/3`. it is `grid-column: 2/span 3`
- [x] @import: an `@import` after a rule or nested in an at-rule was accepted. it is dropped with an error
- [x] @import: a circular `@import` (`a.css` imports `b.css` that imports `a.css`) ran out of memory. the promise is rejected with a `CircularImportError`
- [x] @import: the imports of an imported file were resolved against the wrong directory
- [x] dirname: `dirname('/a.css')` was an empty string instead of `/`
- [x] source maps: `render(arena, ast, {sourcemap: true})` after `parse()` threw `Cannot read properties of undefined (reading 'get')`
- [x] source maps: an arena transferred to or from a worker (`toTransferableArenaObject()`) lost its source files: its source map had no mappings
- [x] dirname: `dirname('https://cdn.example.com')` was `https:/`
- [x] resolve: `resolve('../../q.css', 'a/b/c')` was `a/b/c/q.css` instead of `a/q.css`
- [x] resolve: `resolve('fonts/a.woff2', 'https://cdn.example.com/css/')` was `https:/cdn.example.com/css/fonts/a.woff2`
- [x] css variables: `:root{--c:red}.a{color:var(--c, blue)}` removed `--c` but kept `var(--c, blue)`. it is `.a{color:red}`
- [x] custom media: an invalid `@custom-media` rule was flagged valid
- [x] light-dark(): `background: light-dark(var(--a), var(--b)) none` dropped `none`
- [x] grid: `grid-template` and its longhands were not merged into `grid`: `grid-template: auto 1fr / auto 1fr` with the initial implicit grid is `grid: auto 1fr / auto 1fr`
- [x] shorthands: `grid: 1fr / 2fr; grid-auto-flow: row` kept the initial value of `grid-auto-flow`. it is `grid: 1fr / 2fr`
- [x] nesting: a nested rule whose selector contains a name followed by `&` was dropped: `.a{b&{color:red}}`, `.a{.x&{color:red}}`
- [x] nesting: a nested rule that uses `&` in the arguments of `:is()`, `:where()` or `:not()` was dropped: `.a{:not(&){color:red}}`
- [x] nesting: the selectors of the same element were nested as descendants: `.btn.focus,.btn:focus{color:red}.btn{top:0}` was `.btn{top:0;.focus,&:focus{color:red}}`. it is `.btn{top:0;&.focus,&:focus{color:red}}`
- [x] nesting: a part of the common prefix of the selectors was lost: `.x .a b,.x .a c{color:red}` was `.x{& b,& c{color:red}}`. it is `.x .a{& b,& c{color:red}}`
- [x] nesting: the expanded selectors were wrong when the parent has several selectors, when `&` is not the first part of the selector, or when the selectors with and without `&` are mixed: `.y,.x{.z{color:red}}` was `.y,.x .z{color:red}`, it is `:is(.y,.x) .z{color:red}`. the selector of `.a{.dark &,.theme &{color:red}}` was lost, it is `.dark .a,.theme .a{color:red}`. `.a{.b,&.c{color:red}}` was `.a:is(.b,.c){color:red}`, it is `.a .b,.a.c{color:red}`
- [x] selectors: `:is()` was removed when the selectors do not match the same elements: `.a :is(.b .c,.d)` was `.a{.b .c,.d{…}}`, `.a{&:is(.b,p){…}}` was `.a{&.b,&p{…}}`, an invalid selector
- [x] selectors: a selector list that starts with a comma was accepted: `,a{color:red}`. it is invalid
- [x] declarations: `!important` that contains whitespace was not recognized: `top: 0 ! important` is `top:0!important`
- [x] declarations: a string that contains a newline was rendered without its quotes. the declaration is dropped
- [x] url(): the escaped characters, the whitespace before the url and the newlines were not handled by the tokenizer: `url(a\)b.png)`
- [x] colors: the hues lower than 0deg, or greater than 360deg were converted to black, or to another color: `hsl(-30 100% 50%)` was `#000`. it is `#ff0080`
- [x] colors: the numbers of `hwb()` were multiplied by 100: `hwb(120 20 30)` was `#666`. it is `#33b333`
- [x] color-mix(): the hue of a mix in hsl or hwb was wrong: `color-mix(in hsl, red, blue)` was `#00ff02`. it is `#f0f`
- [x] color-mix(): `color-mix(in srgb)` threw `Cannot read properties of undefined (reading '3')`. it is kept
- [x] relative colors: the numbers of the `hsl()` and `hwb()` channels were multiplied by 100, and the alpha of the origin color was lost: `hsl(from red h s 25)` was `#fff`, it is `maroon`. `rgb(from rgb(255 0 0/50%) r g b)` was `red`, it is `#ff000080`
- [x] math: `abs()` lost the unit: `abs(-5px)` was `5`. it is `5px`
- [x] math: `hypot()`, `mod()`, `rem()` and `atan2()` ignored the units of their arguments: `hypot(3px,4em)` was `5px`. it is kept
- [x] math: `round()` rounded down by default, and rounded the negative numbers up with `down`: `round(11px,4px)` was `8px`, it is `12px`. `round(down,-11px,5px)` was `-10px`, it is `-15px`. `round(5.5)` was `calc(NaN)`, it is `6`
- [x] math: the sign of `infinity` was wrong: `calc(1 - infinity)` was `calc(1/0)`. it is `calc(-1/0)`
- [x] css variables: a variable that references a variable declared after it was not resolved: `:root{--a:var(--b);--b:red}.x{color:var(--a)}` was `.x{color:var(--b)}`. it is `.x{color:red}`
- [x] css variables: `!important` of a variable was copied to the declarations that use it, and an important variable was overridden: `:root{--a:red!important}.x{color:var(--a)}` was `.x{color:red!important}`. it is `.x{color:red}`
- [x] css modules: the names of the grid areas and of the grid lines were not scoped consistently: `grid-area: a` and the areas of `grid` were not scoped, `grid-column: main-start/main-end` lost the suffix `-end`
- [x] css modules: `parseSync()` and `transformSync()` ignored `naming` and did not generate the short names of `ModuleScopeEnumOptions.Shortest`
- [x] selectors: `:is()` was added or removed when its arguments do not have the same specificity: `.a{&:is(.b,#c){top:0}}` was `.a{&.b,&#c{top:0}}`. it is kept
- [x] selectors: an escape sequence followed by a whitespace was not parsed, the rule was dropped: `.\31 0{top:0}`
- [x] selectors: the rules that use a custom selector were dropped: `@custom-selector :--h h1,h2;:--h{top:0}`
- [x] nesting: the rules that use `&` outside of a rule, or in `@scope` were dropped: `@scope (.a){& .b{top:0}}`
- [x] errors: the rules dropped because of an invalid selector, a hash that is not an identifier or an invalid keyframe selector were not reported in `errors`: `a[{top:0}`
- [x] @keyframes: the keyframes that use a timeline range were dropped: `@keyframes x{entry 0%{top:0}exit 100%{top:1px}}`
- [x] declarations: `!important` that contains a comment was not recognized: `top:0!/**/important` was `top:0 important`, it is `top:0!important`
- [x] prefixes: the 2009 flexbox properties and values were converted to names that do not exist: `display:-webkit-box;-webkit-box-pack:justify` was `display:box;box-pack:justify`. it is `display:flex;justify-content:space-between`.
- [x] prefixes: `-ms-flexbox` was `flexbox` and `-webkit-fill-available` was `fill-available`. they are `flex` and `stretch`
- [x] prefixes: the prefix of a value was removed when the result is not valid: `font-family:-apple-system` was `font-family:system`, `color:-webkit-foo` was `color:foo`. they are kept
- [x] css modules: `:global` and `:local` without parentheses were ignored: `:global .a .b{top:0}` and `:global{.a{top:0}}` were scoped. they keep the names `a` and `b`
- [x] source maps: the mappings were wrong from the third mapping of a line for the browsers and the other tools: all the rules of a minified css. `SourceMap` also read the source maps of the other tools incorrectly
- [x] source maps: the generated positions were wrong after a comment or an at-rule without a block (`@layer a;`), and the original position of an at-rule was the character that follows `@`
- [x] source maps: the file of an input source map (`/*# sourceMappingURL=style.css.map */`) was loaded after the css was rendered: it was ignored. the async functions wait for the file
- [x] source maps: `inputSourceMap: 'style.css.map'` threw a JSON error. the path or the url of a `.map` file is loaded by `transform()`, it is ignored by `render()` and `transformSync()`
- [x] source maps: the non-ASCII characters of a base64 input source map were not decoded: `é.css` was `Ã©.css`
- [x] web: the option `cwd` was ignored in the browsers: the directory of the page was used
- [x] `parseSync()` and `transformSync()` returned an empty stylesheet when the input is a promise: `transformSync(readFile('a.css'))`. they throw an error, like for the async callbacks
- [x] `@scope`: a prelude that contains a pseudo class, a pseudo element, a comment or an id such as `#abc` was dropped without an error: `@scope (.a:not(.b)) to (:scope > .c)`. the errors of an invalid prelude are reported
- [x] `@scope`: the whitespace that follows a function in the prelude was removed, the selector matched other elements: `@scope (:not(.a) .b)` became `@scope (:not(.a).b)`
- [x] css modules: the class names in the prelude of `@scope` were not renamed: `@scope (.card) to (.content)`
- [x] css modules: an id that looks like a color was minified as a color: `#ff0000{}` became `red{}`. such an id is accepted by the pure mode
- [x] selectors: the whitespace next to a comment was removed, the selector matched other elements: `.a /*x*/ .b` became `.a/*x*/.b`
- [x] `removeComments`: the comments of the selectors and of the preludes of the at-rules were kept in the minified output: `.a /*x*/ .b` is `.a .b`, `@media screen/*x*/ and (width>1px)` is `@media screen and (width>1px)`. `preserveLicense` keeps the comments that start with `/*!`
- [x] `@page`: a margin box with a comment in its prelude was dropped: `@page {@top-left /* comment */ {}}`
- [x] css modules: the values of `composes` that are not class names were added to the mapping: `composes: 3`, `composes: a, b`, `composes: a !important`. a declaration without a class name is an error
- [x] css modules: a class named like a color was ignored by `composes: red from global` and `composes: red from "file.css"`, and a dashed name by `from global`
- [x] css modules: `composes: a from "file.css"` and `@value a from "file.css"` threw a `TypeError` when the file does not contain a class or a value
- [x] css modules: `importMapping` contained the names of the last rule only when several rules compose classes from the same file
- [x] `parseString()`: the names of `a b from c` were reversed, the token that follows was removed and `parseString('a from b')` was empty
- [x] `parseString()`: the error of an unbalanced `)` or `]` did not contain the token
- [x] visitors: a `null` visitor threw a `TypeError`. an invalid visitor is reported as an error, `All` included
- [x] parser: the message of the error of a misplaced `<!--` contained an internal id


# v2.5.0

This release improves parser accuracy, introduces 38 features and fixes 62 bugs.

- **HDR colors (CSS Color HDR 1)**: `ictcp()`, `jzazbz()`, `jzczhz()` and the `rec2100-pq`, `rec2100-hlg` and `rec2100-linear` color spaces are validated. They are converted without loss through the new `xyz-d65` conversion hub and mixed in the xyz color spaces. They can be lowered to fallback declarations with `Features.HDR_COLORS`.
- **Feature flags**: the new `features` option (`Features` enum) replaces the boolean options of the syntax lowering and minification features, `optimizeSelectors`, `nestingRules`, `minifyAST`, `removeEmpty`, `removeCharset`, `keepMixins` and the boolean values of `removeDuplicateDeclarations`. The boolean options still work but are deprecated: each one reports a warning with the flag that replaces it.
- **API**: `parseDeclarations()` takes the arena first, like `parseString()`: `parseDeclarations(arena, css)`. The previous order still works but is deprecated: it logs a warning. `parseString()` returns `{arena, tokens}` (breaking: it returned the tokens) and allocates the tokens in a new arena when the arena is omitted.
- **Validation errors**: the `node` and `location` of an error point to the token that is not valid instead of the declaration, the exact token can be shown.
- **Color distance**: `hdr1ColorDistance()` and `isHDR1ColorClose()` compare two colors with the deltaE ITP of CSS Color HDR 1. `isOkLabClose()` compares the alpha too.
- **Shorthands**: 18 shorthands are new or now computed from their grammar, among them `border-image`, `mask`, `mask-border`, `view-timeline`, `animation-range`, `font-variant`, `font-synthesis`, `offset` and `contain-intrinsic-size`. The items of a list are minified separately.
- **Minifier**: `light-dark()` whose arguments resolve to the same value is that value, the lengths in px of `stroke-width` are numbers, and `preserveDeclarations` keeps the duplicates of the listed properties.
- **Media queries**: the new media feature `horizontal-viewport-segments` is supported.
- **Syntax update script**: the color functions, the color spaces and the named colors are now regenerated from the syntax definitions each time the script runs.
- **Performance**: the 15 columns of an arena share one `ArrayBuffer`, which is transferred without a copy. Small stylesheets are transformed 10 to 20% faster.
- **Fixes**: 13 validation fixes, 13 color fixes (including the D50→D65 matrix and the channel keywords of relative colors), 11 shorthand fixes, 10 math fixes (fractions are no longer rounded), 5 minifier fixes, plus fixes to the parser, lenient mode, at-rules, the syntax definitions, prefix removal, CSS variable inlining and custom functions.

## Feature
- [x] api: `parseString()` returns the arena and the tokens (`ParsedString`: `{arena, tokens}`) instead of the tokens. `parseString(css, options?, errors?)` allocates the tokens in a new arena, `parseString(arena, css, options?, errors?)` in the given arena. the options (`ParseStringOptions`) are optional: `null` and `undefined` parse the colors
- [x] minifier: `preserveDeclarations` accepts a property name or an array and keeps those duplicate declarations while `Features.REMOVE_DUPLICATE_DECLARATIONS` removes other duplicates. the string and array forms of `removeDuplicateDeclarations` remain supported
- [x] colors: `isOkLabClose()` compares the alpha too, as the color comparison of css color 4 (https://www.w3.org/TR/css-color-4/#comparing-color-values): all the components, alpha included, are compared with the standardized oklab ε of 0.00001 (the default threshold). `red` and `#ff000080` are not close. an omitted alpha is 1
- [x] colors: `hdr1ColorDistance(arena, color1, color2)` returns the deltaE ITP (ITU-R BT.2124, css color hdr 1) of two colors, converted to ICtCp without rounding from any color space: `color(rec2100-pq .58 0 0)` and `ictcp(44.6% -.129 .399)` are 0.353896 apart. the difference of the alphas is added to the root sum of squares when a color has an alpha (`red` and `#ff000080` are 360 apart). `isHDR1ColorClose(arena, color1, color2, threshold = 1)` tells if the distance is at most the threshold, 1 is a just noticeable difference (ITU-R BT.2124-0, Annex 1). the colors that cannot be converted (`currentcolor`, the system colors, `var()`) have no distance
- [x] syntax update script: the color functions (`colorsFunc`), the color spaces (`colorFuncColorSpace`) and the named colors (`COLORS_NAMES`) are updated every time the script is executed (`npm run syntax-update`), from the definitions of `<color>`, `<predefined-rgb>`, `<xyz-space>`, `<rectangular-color-space>` and `<named-color>`. the value of a named color is resolved from the pinned `color-name` package, a named color whose value is not resolved is not added. they are written to `src/data/constants.json` with the vendor prefixed aliases (`pseudoAliasMap`) and the vendor extensions (`webkitExtensions`, `mozExtensions`), which are moved to `scripts/local-patch.json` (`pseudoAliases`, `vendorExtensions`). the other color functions and named colors are added by the local patch (`color-layers()`, `transparent`). the changes are reported in the summary. `npm run constants-update` regenerates the constants without updating the syntax file
- [x] support new media feature `horizontal-viewport-segments`
- [x] shorthand: `border-image` is computed from `border-image-source`, `border-image-slice`, `border-image-width`, `border-image-outset` and `border-image-repeat`: `border-image-source: url(a.png); border-image-slice: 30; border-image-width: 1; border-image-outset: 0; border-image-repeat: stretch` is `border-image: url(a.png) 30`. the values of the sides that repeat the other sides are omitted: `border-image: url(a.png) 30 30 30 30 / 1 2 1` is `border-image: url(a.png) 30/1 2`. the slice is kept before the width: `border-image: url(a.png) 100%/2px`
- [x] shorthand: `view-timeline` is computed from `view-timeline-name`, `view-timeline-axis` and `view-timeline-inset`: `view-timeline-name: --a; view-timeline-axis: x; view-timeline-inset: 10px 20px` is `view-timeline: --a x 10px 20px`, `view-timeline: --a block auto` is `view-timeline: --a`. the name is required: `view-timeline: none x` is kept. `view-timeline` sets `view-timeline-inset`, which webref does not list as a longhand: `view-timeline-name: --a !important; view-timeline-axis: x !important; view-timeline: --b 10px` is kept (`view-timeline: --b 10px` was dropped)
- [x] shorthand: `-webkit-text-stroke` is computed from `-webkit-text-stroke-width` and `-webkit-text-stroke-color`: `-webkit-text-stroke-width: 1px; -webkit-text-stroke-color: red` is `-webkit-text-stroke: 1px red`, `-webkit-text-stroke: 1px currentcolor` is `-webkit-text-stroke: 1px`
- [x] shorthand: `background`, `transition`, `animation`, `font`, `container`, `grid-area` (with `grid-row` and `grid-column`), `border-image`, `mask`, `mask-border`, `view-timeline`, `scroll-timeline` and `-webkit-text-stroke` are computed with the grammar of their configuration in `properties.json`: a value is matched with the longhands of `pattern` that accept it as a keyword, then by its type, a value that follows a prefix (`/`) is the value of the longhand of the prefix, the values are folded with `mapping`, the initial values (`default`) are removed. the minified value is parsed again: the declarations are kept as they are written when it does not set the same values, when a value is not matched, or when a value contains `var()`, `env()` or `if()`
- [x] shorthand: a value that is a single keyword of a shorthand is kept as it is written: `animation: none`, `background: none`, `transition: none`, `grid-area: auto`. the values of a list are matched with the longhands: `animation: a none` is `animation: a`
- [x] shorthand: the items of a list are minified separately, the value of an item whose values are the initial values is the first value of `default`: `transition: all 0s ease 0s, opacity 1s` is `transition: 0s, opacity 1s` (was `transition: ,opacity 1s`, invalid), `animation: none, a 1s` is `animation: 1, a 1s` (was `animation: ,a 1s`, invalid), `animation: a 1s 0s, b 1s 0s` is `animation: a 1s, b 1s` (was `animation: a 1s ,b 1s 0s`), `background: none, url(b)` is `background: 0 0, url(b)` (was `background: ,url(b)`, invalid). the longhands are merged into the items: `animation: a 1s, b 1s; animation-fill-mode: both` is `animation: a 1s both, b 1s both`. the lists that have another number of items than the first longhand of the pattern (`coordinator`) are not merged
- [x] minifier: the lengths in px of `stroke-width` are numbers, which have the same meaning: `stroke-width: 2px` is `stroke-width: 2`, `stroke-width: 1px, 2px` is `stroke-width: 1, 2`. the units of a single property are converted with `units` in `properties.json` (`"stroke-width": {"units": {"px": {"typ": "Number"}}}`)
- [x] colors: `light-dark()` whose arguments resolve to the same value is its first argument when it is a color, an image or a generic value (`var()`, `env()`, `if()`): `color: light-dark(red, #f00)` is `color: red`, `light-dark(rgb(255 0 0), hsl(0 100% 50%))` is `red`, `light-dark(var(--a), var(--a))` is `var(--a)`, `background-image: light-dark(url(a.png), url('a.png'))` is `background-image: url(a.png)`. `none` is `image(transparent)`: `light-dark(none, none)` is `image(transparent)`, minified as `image(#0000)`. the colors that are not converted (`convertColor: false`) and the values that are not minified (`minifyValues: false`, the custom properties) are kept. `light-dark()` is kept in the conditions of `@supports` and `supports()`: `@supports (color: light-dark(red, red))` is not `@supports (color: red)`
- [x] shorthand: `-webkit-border-before` is computed from `-webkit-border-before-width`, `-webkit-border-before-style` and `-webkit-border-before-color`, like `outline`, the values are written in the order width, color, style: `-webkit-border-before-width: 1px; -webkit-border-before-color: red; -webkit-border-before-style: solid` is `-webkit-border-before: 1px red solid`, `-webkit-border-before: 1px solid red; -webkit-border-before-color: blue` is `-webkit-border-before: 1px blue solid`. the longhands are not merged into `border-block-start`, the longhands that follow `border-block-start` are not merged
- [x] shorthand: `mask` is computed from `mask-image`, `mask-position`, `mask-size`, `mask-repeat`, `mask-origin`, `mask-clip`, `mask-composite` and `mask-mode`, like `background`: the layers are a comma separated list, the first longhand sets the number of layers, a box is the origin and the clip (`set`), `no-clip` is the clip. `mask-image: url(a.png); mask-position: 0 0; mask-size: auto; mask-repeat: repeat; mask-origin: border-box; mask-clip: border-box; mask-composite: add; mask-mode: match-source` is `mask: url(a.png)`, `mask: url(a.png) no-repeat; mask-mode: luminance` is `mask: url(a.png) no-repeat luminance`. `mask` resets `mask-border`: the longhands are not merged when a declaration that precedes them sets `mask-border`
- [x] shorthand: `mask-border` is computed from `mask-border-source`, `mask-border-slice`, `mask-border-width`, `mask-border-outset`, `mask-border-repeat` and `mask-border-mode`, like `border-image` with the initial values of the mask (the slice is `0`, the width is `auto`, the mode is `alpha`): `mask-border: url(a.png) 0 / auto / 0 stretch alpha` is `mask-border: url(a.png)`, `mask-border: url(a.png) 30; mask-border-mode: luminance` is `mask-border: url(a.png) 30 luminance`. the longhands that follow `mask` or the legacy alias `-webkit-mask-box-image` are not merged. `-webkit-mask-box-image` is computed separately, see below
- [x] shorthand: `contain-intrinsic-size` is computed from `contain-intrinsic-width` and `contain-intrinsic-height`: `auto` is a part of the value that follows it (`modifiers` of a set in `properties.json`). `contain-intrinsic-width: auto 100px; contain-intrinsic-height: none` is `contain-intrinsic-size: auto 100px none`, `contain-intrinsic-size: auto 100px auto 100px` is `contain-intrinsic-size: auto 100px`. the logical properties are not merged with the physical properties
- [x] shorthand: the properties of a set (`margin`, `padding`, `gap`, `contain-intrinsic-size`, ...) whose values contain `var()`, `env()` or `if()` are merged when their values are identical: `margin-top: var(--a); margin-right: var(--a); margin-bottom: var(--a); margin-left: var(--a)` is `margin: var(--a)`. the other values are not merged (`row-gap: var(--a); column-gap: 1px` was `gap: var(--a) 1px`, an invalid value would reset both gaps), the corners of `border-radius` are not merged (`var(--a)` may be two values). the shorthand that precedes a longhand that contains `var()` is kept: `margin: 1px; margin-top: var(--a)` was `margin: var(--a) 1px 1px`
- [x] shorthand: an end line `span 1` of `grid-area`, `grid-row` and `grid-column` is `auto`, whatever the start line is: `grid-row: span 1 / span 1` is `grid-row: span 1`, `grid-column: 2 / span 1` is `grid-column: 2`. the other spans are kept: another declaration may set the start line (`grid-column: span 6 / span 6` is combined with `grid-column-start: 2`)
- [x] shorthand: `animation-range` is computed from `animation-range-start` and `animation-range-end`: a value is `normal`, a length-percentage, or a timeline range name followed by an optional offset (`modifiers`). the offset of a name is `0%` for the start and `100%` for the end when it is omitted, the end is the name of the start and `100%` when it is omitted (`impliedValue`): `animation-range-start: entry 10%; animation-range-end: entry 100%` is `animation-range: entry 10%`, `animation-range: cover 0% cover 100%` is `animation-range: cover`, `animation-range-start: entry 0%` is `animation-range-start: entry`. `normal` is kept when it is required: `animation-range: entry normal`, `animation-range: normal exit`. the lists are merged like the other lists: `animation-range-start: entry, exit; animation-range-end: exit` is `animation-range: entry exit, exit`
- [x] shorthand: `-webkit-mask-box-image`, the deprecated legacy alias of `mask-border`, is computed from its three values `-webkit-mask-box-image-source`, `-webkit-mask-box-image-slice` and `-webkit-mask-box-image-repeat`: `-webkit-mask-box-image: url(a.png) 30 30 30 30 stretch stretch` is `-webkit-mask-box-image: url(a.png) 30`. a value that contains a width or an outset (`/`) and the legacy syntax whose offsets are lengths are kept as they are written. the browsers add `fill` to the slice of the shorthand: a slice of a longhand declaration is merged when it contains `fill` (`requires`), `-webkit-mask-box-image-slice: 30` is not merged
- [x] shorthand: `font-variant` is computed from `font-variant-ligatures`, `font-variant-caps`, `font-variant-alternates`, `font-variant-numeric`, `font-variant-east-asian`, `font-variant-position` and `font-variant-emoji`: a keyword is a value of its longhand, `font-variant-ligatures: common-ligatures; font-variant-caps: all-small-caps; font-variant-numeric: ordinal` (the others `normal`) is `font-variant: common-ligatures all-small-caps ordinal`. `none` (the ligatures) and `normal` are the whole value (`exclusive`): `font-variant-ligatures: none; font-variant-caps: small-caps` is kept. font-variant is merged into `font` like `grid-row` into `grid-area`: the variant of `font` is `font-variant-caps` (`normal` or `small-caps`), `font` resets the other longhands of font-variant (`reset`): `font: 12px serif; font-variant: small-caps` is `font: small-caps 12px serif`, `font: 12px serif; font-variant: all-small-caps` and `font: 12px serif; font-variant-numeric: ordinal` are kept
- [x] shorthand: `font-synthesis` is computed from `font-synthesis-weight`, `font-synthesis-style`, `font-synthesis-small-caps` and `font-synthesis-position`: a keyword sets its longhand to `auto`, the omitted keywords set it to `none` (`flag`): `font-synthesis-weight: auto; font-synthesis-style: none; font-synthesis-small-caps: auto; font-synthesis-position: none` is `font-synthesis: weight small-caps`. `font-synthesis-style: oblique-only` is not merged. the browsers that do not implement `font-synthesis-position` ignore a value that contains `position`: `font-synthesis-position: auto` is not merged (`requires`), `position` is written when the shorthand that is minified contains it
- [x] shorthand: `offset` is computed from `offset-position`, `offset-path`, `offset-distance`, `offset-rotate` and `offset-anchor`: the position precedes the path (`before`), the distance and the rotation follow the path (`after`): `offset: 10px 20px` is a position, `offset: path("M0 0") 10px` is a distance, `offset-path: none; offset-distance: 50%` (the others initial) is `offset: none 50%`. `offset: path("M0 0") 0 auto` is `offset: path("M0 0")`, `auto 0deg` is `auto`. the anchor follows a position: `offset: path("M0 0") / center` is kept
- [x] shorthand: a longhand that precedes a value in the pattern is written when the value is one of its keywords: `animation-range: normal exit` is not minified into `animation-range: exit`, whose start is `exit`
- [x] colors: HDR colors (CSS Color HDR 1): `ictcp()`, `jzazbz()`, `jzczhz()` and the color spaces `rec2100-pq`, `rec2100-hlg` and `rec2100-linear` of `color()` are colors, validated like the other colors: `color(rec2100-pq 1 0 0)` was an invalid color. they are not interpolation color spaces: `color-mix(in rec2100-pq, red, blue)` is not valid. `color-hdr()` (the function of `<hdr-color()>`) is a color, it is not converted: its value depends on the headroom of the display. `hdr-color()` is not a color
- [x] colors: the HDR colors are converted to `xyz-d65` and to the other HDR color spaces without losing information (`convertColor: ColorType.XYZ_D65`, `ColorType.ICTCP`, ...): the values are not clamped. they are not converted to the other color spaces, which would clamp them: they are kept as they are written. the converted channels are rendered with 8 decimals (`hdrColorPrecision`), the precision required by the bit depths of CSS Color HDR 1, the values below `epsilon` are not zeroed
- [x] colors: a `color-mix()` of HDR colors is computed when it is interpolated in an xyz color space (`xyz`, `xyz-d65`, `xyz-d50`): `color-mix(in xyz-d65, color(rec2100-pq .58 .58 .58) 40%, jzczhz(.2 .1 30))` is `color(xyz .9304987 .7867542 .70158365)` with `convertColor: ColorType.XYZ_D65`. a `color-mix()` in an xyz color space is an xyz color, it is not converted through `lch()`
- [x] colors: the color conversions go through `xyz-d65`: the color spaces convert their values to and from `xyz-d65`, the linear color spaces with precomputed matrices. the values are not rounded nor clamped during the conversion, they are rounded when they are rendered (`colorPrecision`)
- [x] colors: the color space `xyz-d65` of `color()` and `color-mix()` is its alias `xyz`: `color-mix(in xyz-d65, red, blue)` is `color-mix(in xyz, red, blue)`, `color(xyz-d65 .1 .2 .3)` is `color(xyz .1 .2 .3)`
- [x] features: the features of the parser are the flags of the `features` option (`Features`). the default is `Features.DEFAULT` (`COMPUTE_CALC_EXPRESSION | COMPUTE_SHORTHAND | COMPUTE_TRANSFORM | OPTIMIZE_SELECTORS | MINIFY_AST | REMOVE_EMPTY_RULES | REMOVE_CHARSET | REMOVE_DUPLICATE_DECLARATIONS`), `Features.ALL` sets every flag, `Features.NONE` none. a flag is added with `|` and removed with `& ~`: `features: Features.ALL & ~Features.EXPAND_NESTING_RULES`. the flags are run in this order: the mixins, the nesting, the visitors, the minification (with the features of the minifier, see below), the HDR colors, the CSS modules. the features of the minifier are skipped with `minify: false`, even when their flag is set. `render()` accepts the flag `EXPAND_NESTING_RULES`. the flags:
  - `EXPAND_NESTING_RULES` (was `expandNestingRules`): the nested rules are flattened. it is set by the `module` option
  - `IF_SYNTAX` (was `expandIfSyntax`): the `if()` functions are replaced by the value they select. a feature of the minifier
  - `MIXINS` (was `evaluateMixins`): `@apply` and the custom functions are replaced by their result, before the nesting is expanded
  - `REMOVE_PREFIXES` (was `removePrefix`): the vendor prefixes of the properties, the values, the selectors and the at-rules are removed. a feature of the minifier
  - `HDR_COLORS` (new): a copy of each declaration that contains an HDR color is inserted before it, converted to `hdrColorType`, see below. it runs after the minification, with `minify: false` too
  - `COMPUTE_CALC_EXPRESSION` (was `computeCalcExpression`, set by default): the math functions are computed. a feature of the minifier
  - `COMPUTE_SHORTHAND` (was `computeShorthand`, set by default): the longhands are merged into their shorthand, the initial values are removed. a feature of the minifier
  - `COMPUTE_TRANSFORM` (was `computeTransform`, set by default): the transform functions are computed and the shortest form is kept. a feature of the minifier
  - `INLINE_CSS_VARIABLES` (was `inlineCssVariables`): the variables declared once in `:root` or `html` are replaced by their value. a feature of the minifier
  - `OPTIMIZE_SELECTORS` (was `optimizeSelectors`, set by default): the redundant selectors are removed and the selectors are factored with `:is()`. it is only cleared with `EXPAND_NESTING_RULES`: the nesting of the rules reads the optimized selectors
- [x] features: the options `minifyAST`, `removeEmpty`, `removeCharset`, `keepMixins` and the boolean values of `removeDuplicateDeclarations` are deprecated, replaced by the flags `MINIFY_AST`, `REMOVE_EMPTY_RULES`, `REMOVE_CHARSET`, `KEEP_MIXINS` and `REMOVE_DUPLICATE_DECLARATIONS`. `MINIFY_AST`, `REMOVE_EMPTY_RULES`, `REMOVE_CHARSET` and `REMOVE_DUPLICATE_DECLARATIONS` are set by `Features.DEFAULT` and `Features.ALL`, `KEEP_MIXINS` by neither. the ast is minified only with `minify: true`: `{minify: false, minifyAST: true}` no longer minifies it. a string or an array of `removeDuplicateDeclarations` is not deprecated: it lists the properties whose duplicates are kept. `render()` without `features` clears `REMOVE_EMPTY_RULES` when the output is not minified, like the default of `removeEmpty`. a warning with the fix is added to the errors of the result
- [x] features: the option `nestingRules` is deprecated: it is the inverse of `EXPAND_NESTING_RULES`, `nestingRules: false` sets the flag (the nested rules are expanded and the rules are not nested), `nestingRules: true` clears it. a warning with the fix is added to the errors of the result (`deprecated option 'nestingRules': add the flag to 'features' instead: 'features: Features.DEFAULT | Features.EXPAND_NESTING_RULES'`)
- [x] features: the options `expandNestingRules`, `expandIfSyntax`, `evaluateMixins`, `removePrefix`, `computeCalcExpression`, `computeShorthand`, `computeTransform`, `inlineCssVariables` and `optimizeSelectors` are deprecated: `true` sets their flag, `false` clears it, a warning with the fix is added to the errors of the result (`deprecated option 'removePrefix': add the flag to 'features' instead: 'features: Features.DEFAULT | Features.REMOVE_PREFIXES'`)
- [x] syntax lowering: `Features.HDR_COLORS` inserts a copy of each declaration that contains an HDR color before it, the HDR colors of the copy are converted to `xyz-d65` (`hdrColorType`) for the browsers that do not support them: `color: color(rec2100-pq .58 .58 .58)` is `color: color(xyz .9442113 .99342986 1.08190249); color: color(rec2100-pq .58 .58 .58)`. the copy is not removed as a duplicate declaration (`EnumAstNodeStatus.Preserve`), its colors are not converted again (`EnumAstNodeStatus.ColorFallback`). the declarations whose HDR colors are invalid or cannot be converted are not copied. a variable that contains an HDR color is lowered where it is inlined (`Features.INLINE_CSS_VARIABLES`)
- [x] api: the arena is the first argument of `parseDeclarations()`, like `parseString()`: `parseDeclarations(arena, css)` parses the declarations of `css` in `arena`, `parseDeclarations(css)` in a new arena. it returns `{arena, nodes}` (`ParsedDeclarations`): the arena the nodes are allocated in, and the declaration and comment nodes in their order. the nodes are detached, they are added to a rule with `arena.appendChildren(rule, ...nodes)`. the declarations are not validated nor minified. the order `parseDeclarations(css, arena)` is deprecated, it still works: the first argument is the declaration when it is a string, and the first call logs a warning with `console.warn()`
- [x] validation: the errors point to the token that is not valid and to its location, instead of the declaration: the `node` and the `location` of an error are the token. `hsl(from red h s l / max(alpha, 50%))` points to `50%`, `width: calc(1px + 2deg)` to `2deg`, `rgb(1 2 3 / 4 5)` to `5`, `lab(1, 2, 3)` to the first `,`, `transition: 1s foo bar` to `bar`, `@keyframes a b {}` to `b`. a missing argument points to the color: `rgb(1 2)`. the cached errors of a declaration validated again point to the tokens of that declaration

## Performance

- [x] arena: the 15 columns of an arena are typed array views of one `ArrayBuffer` (62 bytes per node) instead of one buffer per column: one allocation when an arena is created, grows or is compacted. the columns of 8 bytes come first, then the columns of 4 bytes and of 1 byte, every view is aligned. the small stylesheets are transformed 10 to 20% faster (`transformSync('a { color: red }')`: 14.4µs to 11.7µs with `fastMode`), the large stylesheets as fast as before
- [x] arena: `AstArena.toTransferableArenaObject()` returns the buffer of the columns, without a copy. `AstArena.fromTransferableArenaObjects()` accepts that buffer, or one buffer per column in the order of `arenaColumns`

## Fix

- [x] colors: the channel keyword `h` of a relative color is the hue of the origin color in degrees, without its unit, whatever the unit of the origin: `oklch(from oklch(52.6% .115 44.6deg) l c calc(h + 90))` is `oklch(.526 .115 134.6)` (was not computed), `oklch(from oklch(52.6% .115 .5turn) l c h)` is `oklch(.526 .115 180)`
- [x] colors: the colors contained in an invalid color are not converted: `lch(from red l c min(h, 10deg))` is kept with `convertColor: ColorType.LCH` (the origin `red` was converted to `lch(54.290541 106.837182 40.857657)`)
- [x] math: a top level fraction is replaced by its value when it is written without rounding and is shorter: `line-height: calc(1/8)` is `line-height: .125` (was `calc(1/8)`), `width: calc(1px/8)` is `width: .125px`. `calc(1/3)` is kept
- [x] math: a fraction is not rendered as a rounded number: `calc(1234567/9999991)` was rendered `calc(.123457)`
- [x] math: subtraction of a parenthesized sum inlines the inverted signs before combining like terms: `calc((2px + max(1em, 2vw)) - (2px + min(1px, 1vw)))` is `calc(max(1em,2vw) - min(1px,1vw))`, `calc((1em - 2px) - (3px - 4em))` is `calc(5em - 5px)`. adding a value multiplied by `-1` is rendered as subtraction: `calc(var(--a) + var(--b) * -1)` is `calc(var(--a) - var(--b))`
- [x] math: sums divided by a positive number are inlined and computed with the other terms, and `min()`/`max()` arguments are divided when possible: `calc(32px + ((min(100vw, 1724px) - 464px) / 12) + ((100vw - min(100vw - 112px, 1612px)) / 2))` is `calc(-20px/3 + 50vw + min(25vw,431px)/3 - min(50vw - 56px,806px))`
- [x] math: a sum of convertible units is evaluated in each candidate unit, keeping the shortest result: `calc(1in + 1px - .75pt)` is `1in`, `calc(1turn + 90deg - 100grad)` is `1turn`
- [x] math: quotients support non-integer operands; `calc()` compares the minified quotient with the fraction, using the minified numerator and denominator lengths, and keeps the shorter rendering: `calc(100/3)` is `calc(100/3)`, `calc(3/6)` is `.5`, `calc(2.5/.5)` is `5`, and `calc(1.2/.5)` is `2.4`. a quotient is never rounded: it replaces the fraction only when it is written without rounding, `min(40.857657/6,10)` is `calc(40.857657/6)` (was `6.80961`), `calc(1234567/9999991)` is kept (was `.123457`)
- [x] math: a common fractional divisor of the arguments of `min()` and `max()` is factored out after reducing the fractions: `calc(min(100vw, 1724px) / 12)` is `calc(min(25vw,431px)/3)`
- [x] syntax: restore the obsolete Opera media features `-o-device-pixel-ratio` and `-o-min-device-pixel-ratio` omitted by webref; `-o-min-device-pixel-ratio` maps to `min-resolution`
- [x] color: the D50 to D65 Bradford matrix is the inverse of the D65 to D50 matrix of CSS Color 4: the colors converted through `lab()` and `lch()` were shifted by 5e-8. `hwb(346 0 0)` is `#ff003c` (was `#ff003b`): its blue channel is exactly 59.5, rounded towards +∞
- [x] color: the channels are rounded to `colorPrecision` before they are rounded to the 0 - 255 range of sRGB: the floating point errors of a conversion (`254.49999999999997`) do not change the hex value
- [x] color: the hue of an achromatic color is powerless in `color-mix()` in `lch` and `oklch` (white, black, a grey): the chroma of a converted white is not exactly 0. the powerless hue thresholds of CSS Color 4 are used for `lch()` (0.0015) and `oklch()` (0.000004), and of CSS Color HDR 1 for `jzczhz()` (0.0000026)
- [x] colors: the channel keywords of a relative color are numbers, in every relative syntax (`rgb()`, `hsl()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()`, `color()`): a math function that mixes them with an angle or a percentage is an invalid color, reported as `incompatible types in math function in lch()`, and kept as it is written: `lch(from red l c min(h, 10deg))` was `#ff006a`, `lch(from red calc(l + 10%) c h)`, `hsl(from red h s l / max(alpha, 50%))` and `color(from red xyz calc(x + 10%) y z)` are invalid. `lch(from red l c min(h, 10))` and `rgb(from red calc(r / 2) g b)` are valid
- [x] color: `device-cmyk()` is not a color of `color-mix()`: the result is not computed
- [x] color: the named colors have the values of CSS Color: `mediumpurple` is `#9370db` (was `#9370d8`), `palevioletred` is `#db7093` (was `#d87093`)
- [x] color: a color of `color()` in a color space that the library does not convert is kept as it is written (`convertibleColorSpaces`). the `lab` and `oklab` color spaces of `color()` are converted like `lab()` and `oklab()`, their percentages included: `color(lab 50 20 30)` is `#a16945` (was `#fff`, the channels were read as srgb channels)
- [x] color: the hue is not interpolated in a rectangular color space: `color-mix(in lab, red, blue)` is `#c10088` (was `#d20000`, the `b` channel of lab was interpolated as a hue)
- [x] color: the channels of a relative color in the `display-p3-linear` color space are `r`, `g`, `b`: `color(from red display-p3-linear r g b)` was an invalid color
- [x] minifier: a valid declaration replaces every declaration of the same property that precedes it, valid or not, a declaration that fails the validation never replaces a valid declaration. the declarations are visited from the last to the first: the declarations that precede the last valid declaration are removed without being validated, the declarations that follow it are kept: `width: 2px; width: foo(1); width: 1vh; width: bar` is `width: 1vh; width: bar` (was `width: foo(1); width: 1vh; width: bar`). an `!important` declaration is replaced by a valid `!important` declaration only: `top: -100%; top: 0 !important` is `top: 0!important`. the custom properties, the unknown declarations, `removeDuplicateDeclarations: false` (and the properties it lists) and `computeShorthand: false` preserve the declarations. the declaration that is kept keeps its position (it took the position of the first declaration of the property)
- [x] parser: the custom properties are never dropped by the validation, whatever the values of `validation` and `lenient`: their value may contain a block (`--a: {b: c}` was parsed as a nested rule and dropped) or a colon (`--a: b:c` was dropped). a malformed value is dropped (see below). a statement of the stylesheet that starts with a custom property is a rule
- [x] math: a malformed `calc()` expression makes the declaration malformed (`EnumAstNodeStatus.Malformed`), it is always dropped, whatever the values of `validation` and `lenient`, a custom property included (`malformed calc() expression`): `calc(1px +)`, `calc(1px * )`, `calc( / 1px)`, `calc( + )`, `calc( + 1px)`, `calc( - 1px)`, `calc()`, `calc(1px 2px)`, `calc(1px + (2px *))`. `calc(1px +)` threw an error. an expression that contains a substituted function may be completed by it: `calc(1px var(--op) 2px)` is kept
- [x] custom functions: a call whose result is not a value of the declaration (`width: initial --b: 2px`) is not evaluated, the function is kept: the function was dropped, the call was kept
- [x] lenient: a dimension whose unit is not known is handled like an unknown pseudo: the declaration or the at-rule that contains it is unknown (`EnumAstNodeStatus.Unknown`), it is preserved in lenient mode whatever the value of `validation` (its syntax is not matched), it is rejected with `lenient: false` (`unknown unit`): `width: 10foo`, `margin: 1px 2foo`, `@media (width > 10foo)`, `@container (width > 10foo)`. `width: 10foo` was dropped with `validation: true`, `@media (min-width: 10foo)` was always dropped. the known units are the units of the syntax definitions, ignoring the case. the custom properties, the user defined units (`10--a`) and the conditions of `@supports` are not checked. a valid declaration that follows a declaration with an unknown unit replaces it
- [x] validation: the container query units (`cqw`, `cqh`, `cqi`, `cqb`, `cqmin`, `cqmax`) are units of the syntax definitions (local patch)
- [x] at-rules: the url of `@import url()` is written as a string: `@import url(a.css)` is `@import "a.css"` (was `@import a.css`, not valid)
- [x] at-rules: the sign of the offset of an+b in a `selector()` condition of `@supports` is kept: `@supports selector(:nth-child(-n+3))` was `@supports selector(:nth-child(-n3))`, `:nth-child(2n+1)` is `:nth-child(odd)` (was `:nth-child(2n1)`)
- [x] prefix removal: `-webkit-grab` and `-moz-grab` are aliases of `grab` (`pseudoAliases` of the local patch)
- [x] validation: the pseudo elements `::-webkit-search-decoration`, `::-webkit-outer-spin-button`, `::-webkit-details-marker` and the pseudo class `:-moz-focusring` are known (local patch): they are preserved with `lenient: false`
- [x] validation: a function that is not a color function is not a `<color>`: `color: foo(1)` was valid with `validation: true`, and `color: #321; color: foo(1)` was minified into `color: foo(1)`. a declaration that fails the validation never replaces a valid declaration: `color: #321; color: foo(1)` is `color: #321; color: foo(1)` (`validation: false`, or `validation: true` with `lenient: true`) or `color: #321` (`validation: true` with `lenient: false`). the color functions (`rgb()`, `hsl()`, `color-mix()`, `light-dark()`, ..., the HDR functions `ictcp()`, `jzazbz()`, `jzczhz()`, `color-hdr()`) and the substituted functions (`var()`, `env()`, `if()`, `attr()`, `--custom()`) are colors
- [x] lenient: the rules whose selector contains an unknown pseudo-class or pseudo-element are handled like the unknown declarations and at-rules, whatever the value of `validation`: they are preserved with `lenient: true` (the default), marked `EnumAstNodeStatus.Unknown`, and dropped with `lenient: false`, reported with `unknown pseudo-class` or `unknown pseudo-element` (action `drop`): `.s, b:foo {}`, `b::foo {}`, `:not(b:foo) {}`. the unknown pseudos were not detected. a pseudo is known when it is defined by the syntaxes, when it is a vendor prefixed alias of a standard pseudo (`::-webkit-input-placeholder`) or when its name without the prefix is defined (`::-moz-selection`). the arguments of an unknown pseudo function are not validated: `b:foo(1) {}` is preserved with `lenient: true` (was dropped, without error)
- [x] validation: a known pseudo written in a form that is not defined is invalid, the rule is always dropped and reported: `:hover()`, `:-webkit-any-link()` (not a function), `:not` (a function without arguments was kept)
- [x] minifier: a rule whose selector contains an unknown pseudo is not merged with another rule, a browser that does not support the pseudo drops the whole selector list: `.a{color:red} b:foo{color:red}` was `.a,b:foo{color:red}`
- [x] validation: the state of a declaration validated by the minifier replaces `EnumAstNodeStatus.Unvalidated`: the state was `Unvalidated | ValidationFailed` or `Unvalidated | Validated`
- [x] validation: an invalid color value with `validation: true` is reported (action `drop`), preserved with `lenient: true` (the default, state `EnumAstNodeStatus.ValidationFailed`) and dropped with `lenient: false`: `color: rgb(1 2`. a color function left open at the end of the input is closed, like the CSS syntax requires: `color: rgb(1 2 3` is `color: #010203` (threw a `TypeError`, the source of the error was not known)
- [x] validation: a declaration that does not match the syntax of its property is reported when the declarations are validated (`validation: true`), with the action `drop`. it is dropped with `lenient: false`: `margin: 1px; margin: foo(1); margin-top: 2px` is `margin: 2px 1px 1px` (was `margin: 1px; margin: foo(1); margin-top: 2px`), its state is `EnumAstNodeStatus.Invalid`, a visitor may preserve it with the state `EnumAstNodeStatus.ValidationFailed`. it is preserved with `lenient: true` (the default), its state is `EnumAstNodeStatus.ValidationFailed`. it is kept when the declarations are not validated. a malformed declaration is always dropped, whatever the value of `lenient`
- [x] validation: `lenient: false` rejects the unknown declarations whatever the value of `validation`: `foo: #333` and the unknown descriptors (`@font-face { foo: bar }`) were kept when the declarations were not validated. the rejected declarations are reported (`unknown declaration`). `lenient: true` (the default) preserves the rules in the block of an unknown at-rule: `@unknown { .a { color: red } }` was `@unknown {}`. an unknown at-rule that is preserved is reported with the action `ignore` (was `drop`)
- [x] validation: `composes` (CSS modules) is not validated: `composes: a from "./a.css"` was dropped with `validation: true`. the syntax of `<composes-selector>` is `<ident>+ [ from [ global | <string> ] ]?` (was `global && <string>`, local patch)
- [x] validation: `<any-value>` is a sequence of tokens without an unmatched `)`, `]` or `}` (was a single token of some types): `filter: alpha(opacity=50)` (`<-ms-filter-function-legacy>`) and `attr(data-a type(<length>), 1px 2px)` are valid. a legacy Microsoft filter named like a color function (`name=value` arguments) is not an invalid color when it matches the syntax of the declaration
- [x] validation: `-ms-user-select` accepts `auto` (local patch): the mdn-data definition is `none | element | text`, Bootstrap 4 and Tailwind use `-ms-user-select: auto`
- [x] minifier: a zero angle keeps its unit where a unitless zero is not an angle: `rotate: 0deg` was `rotate: 0` (invalid), `offset-rotate: auto 0deg`, `font-style: oblique 0deg`, `image-orientation: 0deg`, `ray(0deg)`. the unit is omitted in the functions that accept `<zero>` (`rotate(0)`, `skew(0)`, `hue-rotate(0)`, `linear-gradient(0, red, blue)`, the color stops of `conic-gradient()`) and in the hue of a color (`<number> | <angle>`)
- [x] validation: the radii of `circle()` and `ellipse()` are the radii of CSS Shapes (local patch): `clip-path: circle(50%)`, `shape-outside: circle(50%) margin-box`, `offset-path: circle(50%) border-box` and `clip-path: ellipse(closest-side farthest-side)` were not valid. webref defines them with the `<radial-size>` of the radial gradients, which does not accept a percentage for a circle nor two extents
- [x] minifier: the declarations of a group that follow a declaration that is not merged (not valid for the validator, or whose duplicates are preserved) are not moved before it: `transition: opacity 1s; transition: foo(1) 2s; transition: color 3s` was `transition: color 3s; transition: foo(1) 2s`, the declaration that follows won the cascade. the group of the declaration is closed
- [x] shorthand: a keyword of `font-style`, `font-variant`, `font-weight` or `font-width` that follows the size of `font` is a part of the family name: `font: 12px/1 Foo bold` was `font: 12px/1 Foo 700` (invalid), `font: 12px Foo normal` was `font: 12px Foo` (the family `Foo normal` was `Foo`)
- [x] inline css variables: a declaration whose substitution produces an invalid color is kept as it is written, the substitution is not completed (the declaration was dropped): `:root{--rgb: 0, 0, 0}.p{color: rgba(var(--rgb) .03)}` is kept, the declaration of the variable is kept while it is referenced. the error is reported with the action `ignore`
- [x] math: a zero dimension is dropped from a sum with a dimension of the same type and another unit: `calc(0px + 1em)` is `1em` (was kept), `calc(1em - 0px)` is `1em`, `calc(0px - 1em)` is `-1em`. a zero, or a zero percentage, is dropped when it can be added to every term of the sum (CSS Values 4 type checking): `calc(0% + 1rem)` is `1rem`, `calc(0rem + 1%)` is `1%`. a zero that cannot be added is kept, the sum is invalid: `transition-delay: calc(0px + 1s)` was `transition-delay: 1s` (valid), `calc(0 + 1px)` was `1px`, `calc(0s + 3% + 10px)` was `calc(3% + 10px)`. a subtracted zero is rendered as a subtraction: `calc(1px - 0)` is kept
- [x] math: the arguments of several values of `repeat()`, `minmax()`, `fit-content()` and `anchor()` were truncated: `repeat(2, 1fr 2fr)` was `repeat(2,1fr)`, `repeat(2, [a] 1fr [b])` was `repeat(2,[)`, `anchor(--a right)` was `anchor(--a)`. their values are kept, their math functions are computed: `repeat(2, calc(1px + 2px) 1fr)` is `repeat(2,3px 1fr)`
- [x] colors: `light-dark()` of images (`light-dark( [ <image> | none ] , [ <image> | none ] )`) was an invalid color: `background-image: light-dark(url(a.png), url(b.png))` is an image
- [x] colors: `light-dark()` is a color token of the color type `LIGHT_DARK`, whether its arguments are colors or images: `light-dark(url(a.png), var(--a))` was an invalid color. it is validated with its definition in the syntax configuration (webref, css-color-5: `light-dark() = <light-dark-color> | <light-dark-image>`), `var()`, `env()` and `if()` are accepted for any value: `color: light-dark(red, none)` could not match the syntax (it was a color), like the other invalid colors, it is not reported when the values are not validated. the shorthands match `light-dark()` of images as an image: `background: light-dark(url(a.png), url(b.png)) no-repeat`
- [x] validation: `<image>` accepts `light-dark()` (`<light-dark()>`, in scripts/local-patch.json: webref does not extend `<image>`): `background-image: light-dark(url(a.png), url(b.png))` could not match the syntax with `lenient: false`. a function defined by other types (`light-dark() = <light-dark-color> | <light-dark-image>`) threw `Unexpected syntax` when it was referenced by a syntax (`<light-dark()>`)
- [x] shorthand: the keyword `none` of `list-style-image` was misspelled `node`: `list-style-type: none; list-style-position: outside; list-style-image: none` is `list-style: none`, `list-style: square inside none` is `list-style: square inside`
- [x] minifier: the conditions of `@supports`, `@when` and `@else` are not minified with `minifyValues: true`: `@supports (background-image: url('a.png'))` was `@supports (background-image: url(a.png))`
- [x] parser: the whitespace around a dashed ident was dropped from the values: `scroll-timeline: --a inline` was rendered `--ainline`, `1px --a` was rendered `1px--a` (a dimension)
- [x] shorthand: the name of `scroll-timeline` was dropped when it was `none`: `scroll-timeline: none x` was `scroll-timeline: x` (invalid). the commas of a list were dropped: `scroll-timeline: --a, --b` was `scroll-timeline: --a--b`, `scroll-timeline: --a, --b x; scroll-timeline-axis: y` was `scroll-timeline: y`, it is `scroll-timeline: --a y, --b y`
- [x] shorthand: the first time of `transition` and `animation` is the duration, the second time is the delay: the duration is kept before a delay (`transition: step-end 0s 2s opacity` was `transition: step-end 2s opacity`, a duration of 2s). a keyword of another longhand is not a property or a name: `transition: ease-in; transition-property: color` is `transition: color ease-in` (was `transition: color`). a keyword is a value of the other longhands of `animation` before the name, like in the browsers: `animation: none ease-in 2s 2 forwards` is an animation named `forwards`, it is kept (was `animation: ease-in 2s 2 forwards`)
- [x] shorthand: `transition: none` is kept (was `transition: 0s`): a duration or a delay set by another declaration would run the transitions of every property. `none` is not a default value of `transition`
- [x] shorthand: `animation-timeline` is not merged into `animation`: `animation: a 1s; animation-timeline: --t` was `animation: a 1s --t`. the shorthand resets it, it is not one of its values in the browsers
- [x] shorthand: the position of `background` is kept before a size: `background: url(a) 0 0 / auto 10px red` was `background: url(a)10px red` (the size was dropped), `background-size: cover` was merged into `background: red url(a)/cover` (invalid). a box sets the origin and the clip (`set`): `background: url(a.png) padding-box content-box` was `background: url(a.png)content-box`, `background: url(a.png) padding-box; background-repeat: repeat-x` was `background: repeat-x url(a.png)` (the clip was dropped), `background: url(a.png) content-box` was `background: url(a.png)content-box content-box`. a keyword of a position is mapped on its axis: `background-position: top` was merged as `0` (`left center`), it is `50% 0`. `background: url(a.png) 0 0 / 10px; background-repeat: repeat no-repeat` is `background: repeat-x url(a.png) 0 0/10px` (was `background: no-repeat url(a.png)/10px`)
- [x] shorthand: the initial values of `font` and `container` are removed: `font: normal normal 400 12px/normal serif` is `font: 12px serif`, `container: a / normal` is `container: a`. the line height of `font` is the value that follows `/`: `font: normal 400 small serif; font-family: Arial` was `font: small/400 Arial` (a line height of 400). `font-variant` was merged after the size, into the family: `font: 12px/20px serif; font-variant: small-caps` was `font: 12px/20px small-caps serif`. `font-stretch` (`font-width`) is merged into `font`: `font-stretch: condensed; font-size: 12px; font-family: serif` was `font-width: condensed; font: 12px serif` (the width was reset). a value of `font-variant` or `font-width` that is not a value of `font` is not merged
- [x] shorthand: the longhands are not merged into a shorthand computed with its grammar when a declaration that precedes them sets a property that the shorthand resets: `font-kerning: none; font-size: 12px; font-family: serif` was `font-kerning: none; font: 12px serif` (the kerning was reset)
- [x] shorthand: only the trailing lines of `grid-area`, `grid-row` and `grid-column` that are the value of an omitted line (`implied`) are omitted: `grid-area: 1 / 2 / auto / auto` was `grid-area: 1/2//` (invalid), `grid-area: auto / -1` was `grid-area: /-1` (invalid), `grid-area: a / b / auto / auto` was `grid-area: a/b//` (`a / b` is `a / b / a / b`). `grid-column: span 6 / span 6; grid-row: span 1 / span 1` was `grid-area: span/span/1/6` (invalid). a longhand that follows `grid-area` is merged: `grid-area: 1/2/3/4; grid-row-start: 5` is `grid-area: 5/2/3/4`
- [x] shorthand: the keyword `ease-in-out` of `transition` and `animation` was mapped from `cubic-bezier(.42,0,.58,.42)`, it is `cubic-bezier(.42,0,.58,1)`

# v2.4.0

## Feature

- [x] shorthand: `all` discards the declarations that precede it, except the custom properties, `direction` and `unicode-bidi` that it does not reset: `color: red; margin: 0; all: unset; width: 1px` is `all: unset; width: 1px`. the `!important` declarations are kept when `all` is not `!important`: `color: red !important; all: unset` is kept, `color: red !important; all: unset !important` is `all: unset!important`. an `!important` `all` also discards the declarations that follow it and are not `!important`: `all: unset !important; color: red; width: 1px !important` is `all: unset!important; width: 1px!important`. the comments are kept. the declarations of the style rules and of the nested conditional at-rules are changed, the descriptors of the other at-rules (`@font-face`, `@page`) and the keyframes are not
- [x] shorthand: a declaration is discarded when the `!important` declarations that precede it set every longhand it sets: `margin: 0 !important; margin-top: 1px` is `margin: 0!important`, `border-block: 1px solid red !important; border-block-color: blue` is `border-block: 1px solid red!important`. the longhands are generated from the webref definitions (`longhands` in `properties.json`). the longhands that are only reset by a shorthand (`background-blend-mode` by `background`), the logical and the physical properties (`margin: 0 !important; margin-block-start: 1px`), the legacy aliases and the vendor prefixed properties are not discarded
- [x] shorthand: `none` is minified into `0` in the shorthands of a width, a style and a color: the shorthand accepts `none` and its width accepts `0` (`border-top: none` is `border-top: 0`, `border-block-start`, `border-inline-end`, `column-rule`, `-webkit-border-before`, like `border`, `border-block`, `border-inline` and `outline`). the shorthands are generated from the webref definitions (`zero` in `properties.json`). `none` is kept when a declaration that sets the style overrides it, the width would be used: `border-top: none; border-top-style: solid`, `border-top: none; border-block-start-style: solid`, `border-style: solid !important; border: none` (`border: none` has a medium border, `border: 0` has none)
- [x] shorthand: `border-inline` is computed like `border-block`, from `border-inline-color`, `border-inline-style` and `border-inline-width` (the longhands of `border-inline-start` and `border-inline-end`): `border-inline-start: 1px solid red; border-inline-end: 1px solid red` is `border-inline: red solid 1px`, `border-inline: 1px solid red; border-inline-color: blue` is `border-inline: blue solid 1px`
- [x] shorthand: `overscroll-behavior` is computed from `overscroll-behavior-x` and `overscroll-behavior-y`: `overscroll-behavior-x: contain; overscroll-behavior-y: none` is `overscroll-behavior: contain none`, `overscroll-behavior: auto; overscroll-behavior-y: none` is `overscroll-behavior: auto none`
- [x] shorthand: `border-block` is computed like `border`, from `border-block-color`, `border-block-style` and `border-block-width` (the longhands of `border-block-start` and `border-block-end`): `border-block-width: 1px; border-block-style: solid; border-block-color: red` is `border-block: red solid 1px`, `border-block: 1px solid red; border-block-color: blue` is `border-block: blue solid 1px`
- [x] shorthand: the `!important` declarations are merged together: `margin-inline-start: 1px !important; margin-inline-end: 1px !important` is `margin-inline: 1px!important`
- [x] shorthand: a shorthand that is not computed with the declarations that follow it is kept as it is written, followed by the properties set after it, instead of being expanded into its longhands: `animation: a 1s, b 1s; animation-fill-mode: both` is kept (was expanded into the 9 longhands of `animation`, which do not reset `animation-range`), `border: #333 solid 1px; border-width: 2px thin` is kept (`border` resets `border-image`), `flex: 1; flex-grow: 2` is kept
- [x] shorthand: the children of a shorthand have the `map` property of their parent shorthand in `properties.json`: `grid-row-start` is merged into `grid-area`, `outline-color` into `outline`
- [x] shorthand: the properties of a shorthand can be the longhands of other shorthands, with the syntax of the shorthand (`map` is the shorthand, `shorthand` the other shorthand, like `grid-row-start` in `grid-area`): `border-block` has the longhands of `border-block-start` and `border-block-end`. a side is expanded into the longhands of `border-block-color`, `border-block-style` and `border-block-width`, the declarations are rendered with the shorthands of the sides when they are shorter: `border-block-start: 1px solid red; border-block-end: 1px solid red` is `border-block: red solid 1px`, `border-block-start: 1px solid blue; border-block-end: 1px solid; border-block-width: 2px` is `border-block-start: blue solid 2px; border-block-end: solid 2px`. the unused keys `expandShorthands` and `expandedProperties` of `grid-area` are removed
- [x] shorthand: the colors of a set are equal when they are close in the okLab space, with the same alpha: `border-block-start: thick double #00f; border-block-end: thick double blue` is `border-block: blue double thick`, `border-color: red #f00` is `border-color: red`
- [x] shorthand: the values of a set that can be computed from the previous ones are omitted: `margin: 1px 2px 1px 2px` is `margin: 1px 2px` (was kept)
- [x] shorthand: the declarations that are expanded are rendered as they are written when the computed declarations are not shorter: `border-block: 1px solid red; border-block-end-width: 2px` is kept

## Fix

- [x] tokenizer: a hex color that starts with a digit followed by `!important` or by a comment was tokenized as `#` and a number or a dimension: `background-color: #00f!important` was `background-color: #0!important`, `#00649f!important` was `#649f!important` and `#1e3!important` was `#1000!important` (other colors), `#00f/**/` was `#0`. a hash that starts with a digit and is not a color is a hash token, kept as it is written: `color: #00fz` was `color: #0`, `#0g` was `#0`. it is not an id selector: `#1abc {}` is invalid
- [x] render: the whitespace after a color function rendered as a name or a hex color was dropped: `box-shadow: rgb(255 0 0) 1px 1px` was rendered `red1px 1px`, `rgba(0,0,0,.25) 0 25px` was rendered `#000000400 25px`
- [x] shorthand: `border` with several values by side was invalid: `border: #333 solid 1px; border-width: 2px thin` was `border: #333 solid 2px thin`, `border-color: red blue; border-style: solid; border-width: 1px` was `border: red blue solid 1px`. the longhands of a single side were merged into `border`: `border-top-width: 1px; border-top-style: solid; border-top-color: red` was `border: red solid 1px`
- [x] shorthand: an `!important` longhand was dropped by a shorthand that follows it: `border-color: blue !important; border: 1px solid red` was `border: 1px solid red`. an `!important` longhand that follows an `!important` shorthand was dropped: `border: 1px solid red !important; border-color: blue !important` was `border: 1px solid red!important`. a shorthand dropped an `!important` longhand: `margin-top: 1px !important; margin: 0` was `margin: 0`
- [x] shorthand: a longhand that follows a CSS-wide keyword shorthand was dropped: `border: inherit; border-color: red` was `border: inherit`. a CSS-wide keyword was merged into a shorthand: `font-family: inherit; font-size: 100%; line-height: 1.15` was `font: 100%/1.15 inherit` (invalid)
- [x] shorthand: a longhand was moved before a declaration that overrides it: `margin-inline-start: 1px; margin: 0; margin-inline-end: 2px` was `margin-inline: 1px 2px; margin: 0`, `color: red; all: unset; color: blue` was `color: blue; all: unset`, `border-top: 1px solid; border: 0; border-top: 2px` was `border-top: 2px; border: 0`. the properties that override a computed shorthand (the shorthands, the logical and physical properties, the properties reset by a shorthand and the legacy aliases) are generated from the webref definitions
- [x] shorthand: `border: none` is not minified into `border: 0` when a declaration that follows it, or an `!important` declaration, sets the style: `border: none; border-top-style: solid !important` (`border: 0` sets `border-width: 0`)
- [x] shorthand: a keyword of a shorthand of two values was not expanded: `margin-inline: auto; margin-inline-start: 1px` was `margin-inline: 1px`, `gap: normal; row-gap: 1px` was `gap: 1px`. `overflow: auto; overflow-x: hidden` was `overflow-x: hidden`
- [x] shorthand: `flex` was computed without `flex-basis`, which is `0%` in the shorthand: `flex-grow: 1; flex-shrink: 0` was `flex: 1 0`, `flex-grow: 1` was `flex: 1`
- [x] shorthand: a zero basis of `flex` keeps its unit: `flex: 1 0%` was `flex: 1 0` (`flex-shrink: 0`), `flex: 0%` was `flex: 0`, `flex: 2; flex-basis: 0px` was `flex: 2 0`. a zero percentage is not a length: `flex: 1 1 0%` is kept (was `flex: 1 1 0`)
- [x] shorthand: a declaration that follows `grid-area` was dropped: `grid-area: 1/2/3/4; grid-row-start: 5` was `grid-area: 1/2/3/4`. the first line of `grid-row` and `grid-column` was dropped: `grid-row: auto; grid-row-end: 2` was `grid-row: /2` (invalid)
- [x] shorthand: an `!important` shorthand is computed when every property is set, it overrides the declarations that are not important: `grid-row-end: 3; grid-row-start: 2 !important` is not `grid-row: 2!important`. a shorthand is computed when every property is set when a declaration that precedes it sets its properties: `flex: var(--x); flex-grow: 1; flex-basis: auto` is not `flex: 1 auto`
- [x] math: a sum of zeros was empty: `calc(0% + 0px)` was `calc()`, it is `0px`. a zero percentage does not change a sum or a difference: `calc((0% + 1px) * 2)` is `2px`, `calc((0% - 1px) * 2)` is `-2px` (were kept)
- [x] prefix removal: `-webkit-margin-start` and `-webkit-margin-end` are `margin-inline-start` and `margin-inline-end` (were `margin-block-start` and `margin-block-end`), `-moz-border-image` is `border-image`
- [x] math: NaN and the infinities with a unit are rendered as calculations: `NaN*1px`, `1/0*1rad`, `-1/0*1%` in a math function, in `calc()` elsewhere (`rotate: calc(acos(2) + 1deg)` was rendered `NaNrad`, an identifier). a NaN or infinite number outside of a math function is rendered in `calc()`
- [x] math: the division of a dimension by zero keeps the unit: `calc(1px / 0 + 0px)` is `calc(1/0*1px)` (was `calc(1/0)`)
- [x] math: a math function is kept when its computed value is longer: `calc(asin(2) * 1px)` is kept (was `calc((NaN*1rad)*1px)`), `calc(1px / 0)` is kept, `calc(infinity * 1px)` is `calc(1/0*1px)`
- [x] math: the operands of a sum with compatible units are converted to the unit of either operand, the shorter result is kept: `calc(1dppx + 1x)` is `2x`, `calc(96dpi + 1x)` is `2x`, `calc(1in + 1px)` is `97px`, `calc(1cm + 1mm)` is `11mm` (were unchanged)
- [x] math: zero keeps its unit and its sign in a calculation: `calc(0px / 0)` was rendered `calc(0/0)`, `calc(1px / -0)` was rendered `calc(1px/0)`
- [x] math: `NaN` as the right operand of an operation threw an error (`calc(1px * NaN)`)
- [x] media queries: a range with the value before the name was dropped (`expected <mf-value>`): `@media (400px <= width)` is `@media (width>=400px)`, `@media (1/1 <= aspect-ratio)` is `@media (aspect-ratio>=1)`. the operands are swapped and the operator is reversed, in the media queries and the container queries
- [x] media queries, container queries: `<` is tokenized like `>`: `@container (width < 400px)` was dropped (`could not match syntax`), `@media (width < 400px)` was not parsed. `@container (400px < width < 700px)` was dropped
- [x] media queries, container queries: a math function in a range was dropped (`unexpected token`, `expected <mf-value>`): `calc()` is computed (`@media (width >= calc(100px * 4))` is `@media (width>=400px)`), the type of the other functions is checked (`@media (width >= min(1px, 2px))`). a ratio or a function before the operator was dropped in a container query (`@container (1/1 < aspect-ratio)`)
- [x] validation: a sum in a product of `calc()` was invalid when validated with all the syntaxes (`calc((100px + 1px) * 2)` in a media query)
- [x] validation: the type of a math function is checked against the syntax (CSS Values 4 type checking): `rotate: atan2(10%, 20%)` is invalid (`rotate` does not accept percentages), `width: calc(1deg)` and `width: atan2(1px, 2px)` are invalid (an angle is not a length), `border-width: calc(10% + 1px)` is invalid. the math functions were only matched by the syntax of their arguments, for some types: `rotate: calc(1deg)` and `rotate: atan2(1, 2)` were invalid
- [x] validation: the trigonometric functions (`sin()`, `cos()`, `tan()`, `asin()`, `acos()`, `atan()`, `atan2()`) do not accept percentages: `calc(sin(10%) * 1px)`, `calc(sin(10% + 1deg) * 1px)`, `calc(atan2(10%, 20%) / 1deg * 1px)` are invalid, they are not computed by the minifier. `calc(sin(10% + 1deg) * 1px)` was rendered `calc(sin( + )*1px)`
- [x] math: the quotient of two dimensions with compatible units is a number: `calc(10px / 2px)` is `5` (was `5px`), `calc(1s / 500ms)` is `2`, `calc(90deg / 1turn)` is `.25`, `calc(1in / 1px)` is `96`, `calc(45deg / 1deg * 1px)` is `45px` (was `45deg`). the quotients of dimensions with units that are not compatible (`1px / 1em`, `1px / 1deg`) and of a number by a dimension (`10 / 3px`) are unchanged (`calc(22px / (10/3px))` was `6.6px`). the product of two dimensions is unchanged: `calc(1px * 2px)` was `2px`
- [x] render: the whitespace around a `/` separator is dropped: `aspect-ratio: 16/9`, `grid-area: 1/2/3`, `font: 12px/1.5 serif`, `border-radius: 10px/20px` (the whitespace was already dropped in the colors, the media queries and the calculations: `calc(1px*2px)`). the value of a custom property and the fallback of `var()` are kept as they are written
- [x] minifier: a ratio whose denominator is 1 is a number: `aspect-ratio: 3/1` is `aspect-ratio: 3`, `aspect-ratio: auto 3/1` is `aspect-ratio: auto 3`, the media features `aspect-ratio` and `device-aspect-ratio` (`@media`, `@container`): `@media (min-aspect-ratio: 3/1)` is `@media (aspect-ratio>=3)`, `@media (1/1 < aspect-ratio < 3/1)` is `@media (1 < aspect-ratio < 3)`
- [x] render: the right operand of a division is in parentheses when it is a product, a quotient or a fraction, the right operand of a subtraction when it is a sum: `calc(10px / (2 * var(--a)))` was rendered `calc(10px/2*var(--a))`, `calc(var(--a) / (10 / 3))` was rendered `calc(var(--a)/10/3)`
- [x] math: the sign of a subtracted sum is distributed to its terms: `calc(var(--a) - (var(--b) + var(--c)))` was `calc(var(--a) + var(--c) - var(--b))`, `calc(1px - (var(--a) + 1px))` was `calc(2px - var(--a))`, it is `calc(-1*var(--a))`. the subtracted terms that are not computed are not added together: `calc(var(--a) - var(--b) - var(--c))` was rendered `calc(var(--a) - var(--b) +  - var(--c))`. a negative first term keeps its sign: `calc(-1px - var(--a))` was rendered `calc( - 1px - var(--a))`
- [x] math: the argument of `sin()`, `cos()` and `tan()` is computed, then converted to radians: `sin(pi*1rad / 4)` is `sin(pi / 4)`. the numbers of the argument were converted to angles (`pi / 4` was `pi / 4rad`)
- [x] math: the functions whose arguments do not have the expected type are not computed: `atan2(10%, 20%)` and `atan(10%)` were computed into an angle, `sin(10%)`, `sqrt(10%)`, `exp(10%)`, `log(10%)` and `pow(10%, 2)` into a number or a percentage. `log(x)` without a base is the natural logarithm (it was 0)
- [x] colors: a NaN alpha of `alpha()` is 0, the infinities are clamped to 0 and 1 (`alpha(from red / calc(0 / 0))` was rendered `#ff0000NaN`)

## Performance

- [x] tokenizer: a UTF-8 input that is not ASCII (a string or bytes) is tokenized from its bytes, like an ASCII input: it is not decoded to a string then copied to UTF-16 code units. the positions of the tokens are byte offsets, the locations of the nodes, the columns of the errors and of the source maps, and `stats.bytesIn` are still UTF-16 offsets. the values of the tokens that have non-ASCII characters are decoded when they are interned. the input that is not valid UTF-8 (the invalid sequences are replaced by U+FFFD), that contains U+2028, U+2029 or U+212A, or that is mostly not ASCII, and the streams, are decoded to UTF-16 code units as before. the input is loaded 2.5 times faster with node.js and 9 times faster in the browsers (no native decoder for the code units), the tokenizer is 3 to 7% faster (13 to 15% in the browsers)

## Syntax

- [x] updated webref/css syntax to v8.8.1

# v2.3.2

## Feature

- [x] minifier: `mergeRules` option (`MergeRulesEnum`: `All`, `Identical`, `None`; `true` and `false` are shortcuts for `All` and `None`): `MergeRulesEnum.Identical` merges only the adjacent rules that have the same declarations, without computing the size of the output. with `minify: false`, `mergeRules` merges the adjacent rules and at-rules without minifying the ast
- [x] minifier: `optimizeSelectors` option (`true` by default): `false` does not reduce the selectors or factor them with `:is()` (with `nestingRules: false`)
- [x] `fastMode` option: `{fastMode: true}` sets `{minify: false, mergeRules: MergeRulesEnum.None}` (the ast is not minified, the rules are not merged), an option given explicitly takes precedence.

## Performance

- [x] minifier: two rules that have the same declarations are merged without computing the size of the output
- [x] minifier: the vendor prefixes of the selectors are compared only when the rules share declarations
- [x] parser: the selectors made of types, classes, ids, pseudo-classes and pseudo-elements, and the keyframe selectors (`from`, `to`, percentages) are not matched with the selector syntax
- [x] parser: the whitespace at the start of a statement and before `;`, `{` and `}` is not allocated in the arena
- [x] parser: the tokens of a statement without errors are recycled without looking for references
- [x] binary input: the ascii check reads the bytes 4 at a time
- [x] `ReadableStream` input: the stream is parsed while it is read, chunk by chunk, instead of being read to its end first
- [x] `ReadableStream` input: the chunks are appended in batches that grow with the css (at least 64 KB, or half of the css read so far): the text is not copied for each chunk
- [x] `ReadableStream` input: the size of a file loaded with `{file, asStream: true}` (or the content length of an uncompressed response) is recorded by the loader: the code units and the arena are allocated once, like for an ArrayBuffer. 0 means unknown: the buffers grow as the stream is read
- [x] memory: the last arena used by the selector, validation, minification and transform helpers is no longer referenced by a module variable after the call: it was kept alive until the next parse

## Fix

- [x] media queries: `@media not print` and `@media only screen` were dropped
- [x] gradients: the positions `left top`, `left bottom`, `right bottom` and `X X` (`20% 20%`) were minified into a single value, which is centered vertically (`at left top` became `at 0`, which means `at left center`)
- [x] colors: `hwb()` with a `var()` component was rendered as `#`
- [x] colors: the percentages of `rgb()` were not converted to `hsl()` and `hwb()` (`rgb(100% 50% 0%)` was converted to `hsl(30 100% .196078%)`)
- [x] colors: converting `rgb()` with a `var()` component to `hwb()` threw an error
- [x] `signal`: an aborted signal did not stop `parse()` / `transform()`

## Types

- [x] the bundled type declarations (dist/index.d.ts) type-check without `skipLibCheck`: duplicate exports, missing imports, wrong `EnumToken` members and visitor types fixed
- [x] TSDoc for every exported symbol (JSR documentation lint)
- [x] `LOC` and `ValidationTokenEnum` are exported (the keys of the tokens returned by `parseSyntax()`)
- [x] the visitor maps accept the token type names (`VisitorTokenMap`, `VisitorSyncTokenMap`); `DeclarationVisitorSyncHandler`, `RuleVisitorSyncHandler` and `AtRuleVisitorSyncHandler` added
- [x] the internal shorthand configuration types (`PropertiesConfig`, `Map`, ...) are no longer exported

# v2.3.1

- [x] fix deno install
- [x] document native and wasm builds

# v2.3.0

## Performance

- [x] validation: the syntaxes of the declarations, the types and the functions are compiled at build time into matchers (`npm run syntax-compile`, src/validation/compiled). a value accepted by a compiled matcher is valid, the other values are validated by the interpreter, which reports the errors. the values that contain `var()` or a custom function call are validated by the interpreter. `npm run syntax-verify` checks the compiled matchers against the interpreter
- [x] selectors: the validated tokens are written back in place instead of emptying the selector and pushing them again (the backing store of the array was released and allocated again for each selector)
- [x] validation: the validation contexts read a range of the tokens instead of a copy (`slice()`)
- [x] selectors: the syntax of a selector function (`:name()`) and the rules allowed in an at-rule are looked up once per name, the names are not concatenated for each selector. `:name` and `::name` are interned without creating a string
- [x] minifier: the size of the rules compared when they are merged is computed from the memoized sizes of their declarations instead of rendering them
- [x] render memo: the keys are hashed while they are serialized (one pass)

## Feature

- [x] update to webref/css syntax v8.7.10
- [x] syntax: `npm run syntax-update` compiles the syntaxes (`npm run syntax-compile`). a type that is referenced but neither defined nor built in fails the build: a definition renamed or removed upstream is reported (src/data/syntax-report.json)
- [x] visitors: the events are flags, a handler registered with `{type: WalkerEvent.Enter | WalkerEvent.Leave}` is called when the node is entered and when it is left

## Bugs

- [x] syntax: @webref/css 8.7.10. `<marker-ref>` (removed upstream, still referenced by `marker`, `marker-start`, `marker-mid`, `marker-end`) is defined by the local patch. an at-rule defined with several forms (`@property … { … } | @property … ;`) keeps the form with a block: `@property` rules were dropped
- [x] validation: a custom function call (`--fn()`) is validated like `var()`: it may be substituted by any value, the declaration that contains it is no longer reported as not valid. `width: --max-plus-x({ 1px, 7px, 2px }, 3px)` -> no error
- [x] web: `parse()` and `transform()` called with `{file}` lost the source of the file: the css module names lost the file parts (`[name]`, `[folder]`, `[ext]`, `[path]`), the source maps and the relative urls the file path
- [x] css modules: the case transform options are flags: they are tested with bitwise operators (`(naming & ModuleCaseTransformEnum.IgnoreCase) == 0`, `getKeyName()`)

# v2.2.0

## Bugs

- [x] minifier: the universal selector was removed before a combinator: `.foo *+.x` became `.foo +.x`, `.a * .b` became `.a .b`, `*|*` became `|*`
- [x] minifier: the selectors factored with `:is()` lost the descendant combinator: `.foo .a,.foo .b` became `.foo:is(.a,.b)` instead of `.foo :is(.a,.b)`
- [x] minifier: the declarations of a rule were moved across an `@apply` rule, an empty contents block was removed: `@apply --mixin {}`
- [x] minifier: the unit of the `initial-value` of `@property` was removed: `initial-value: 0deg` became `initial-value: 0`, which is not a valid `<angle>`
- [x] minifier: there is no early return in a `@function`: the `result` that precedes the conditional rules is moved after them. `result: 16px; @media (...) { result: 20px }` -> `@media (...) { result: 20px } result: 16px`
- [x] minifier: the conditional rules of a `@function` were removed when they were placed before the last `result`: they are never removed
- [x] minifier: the `result` descriptors of a `@function` were only deduplicated with `{validation: true}`: `@function --mypi() { result: 3; result: 3.14; }` -> `@function --mypi(){result:3.14}`
- [x] an empty `@function` or `@mixin` was removed with `removeEmpty`, and a `@function` with an empty result (`result: ;`) was dropped: they are valid definitions
- [x] a declaration that is not `!important` no longer overrides a previous `!important` declaration of the same property: `.a{color:red !important;color:blue}` -> `.a{color:red!important}`
- [x] minifier: the merge of two rules is kept only when the output is smaller (or has the same size and removes a rule). the merge of a rule into a rule that keeps some declarations repeated the selector of that rule: `html{margin:0}body,div,...{margin:0;font:inherit}` became `html,body,div,...{margin:0}body,div,...{font:inherit}`. the minified output
- [x] minifier: `text-emphasis` declarations threw `Cannot read properties of undefined (reading 'includes')` (`text-emphasis-color` has no keyword)
- [x] `parse()`, `parseSync()`, `transform()`, `transformSync()` and `render()` no longer modify the options object of the caller: a reused options object kept the source and the code units of the first input, and its validation (sync api) traversed them at every call. the sync api options check only traverses the plain objects and the arrays of `blueprint.css` was larger than the output of the fast mode (`minify: false`)

## Feature
- [x] experimental: evaluate css mixins with `{evaluateMixins: true}`: the `@apply` rules are replaced by the mixin body, the private variables (`@private`, mixin arguments, custom properties of the rule) are substituted https://drafts.csswg.org/css-mixins-1/#mixin-rule
- [x] minification: `@apply --mixin()` is minified to `@apply --mixin`
- [x] the evaluated mixins and the mixins that are not referenced are replaced with a comment, they are kept with `{keepMixins: true}`
- [x] a mixin can be defined in a cascade layer or a conditional group rule that is not nested in a style rule
- [x] custom functions: a call that is not evaluated makes the declaration, the custom function and the mixin that contain it fail, they are not evaluated
- [x] custom functions that contain conditional rules (`@media`, `@supports`, `@container`, `@when`, `@else`) are not evaluated
- [x] mixins and custom functions: a definition located in a rule or an at-rule is only visible inside of it, it hides the definitions with the same name of the outer scopes. a reference that does not see a definition is not evaluated
- [x] mixins: `@contents` is replaced with a copy of the contents block of the `@apply` rule, or with its default contents. `@result` is supported
- [x] mixins: the value of a typed argument is computed on the element the mixin is applied to, using a registered custom property (`@property`) when a descendant references it
- [x] evaluate the custom functions with `{evaluateMixins: true}`: the custom function calls (`--fn(1px)`) are replaced by the result of the function
- [x] the rules that apply a mixin are not merged
- [x] mixins and custom functions: a value that is not valid is left as is. a mixin that is not valid is ignored and left as is
- [x] custom functions: a `@function` rule whose parameters contain the same name more than once is invalid, it is dropped when `{evaluateMixins: true}`. the custom functions see the custom properties of the call site. the css-wide keywords of the local variables: `initial` is the value of the parameter, `inherit` and `unset` the value of the calling context. the invalid declarations are not evaluated
- [x] shorthand properties `padding-inline`, `padding-block`, `margin-inline` and `margin-block`: `.a{margin-inline-start:auto;margin-inline-end:auto}` -> `.a{margin-inline:auto}`
- [x] `RenderResult` and `TransformResult` are classes. the generated css is accumulated as UTF-8 bytes in `result.write` (`Uint8Array`), `result.code` is a getter that decodes the bytes once, when it is first read.

## Performance
- [x] avoid temporary strings allocation
- [x] faster css transform minification

## Validation
- [x] rewrite validation to reduce execution time

# v2.1.0

## Bugs

- [x] do not strip unit from dash ident #180
- [x] deduplicate important rule #180
- [x] incorrectly parsing keyframe rule 0% as literal token #180

## Feature

- [x] now accepting arraybuffer as input data: transformSync(arraybuffer);
- [ ]  renamed 'word-wrap' to 'overflow-wrap', 'grid-gap' to 'gap', 'grid-row-gap' to 'row-gap', 'grid-column-gap' to 'column-gap', 'font-stretch' to 'font-width'.

## Validation
- [x] switching syntax definitions source from mdn-data to webref/css
- [x] the validation syntaxes are generated from the CSS definitions of [W3C webref](https://github.com/w3c/webref) instead of mdn-data (deprecated): `npm run syntax-update` runs `scripts/webref.ts`, `scripts/validation.ts` is removed
- [x] the units are listed in `scripts/local-patch.json`: `@webref/css` does not list them
- [x] a function or a type defined differently for different scopes keeps its definitions: the scoped definition is inlined in the syntax of its scope (`clip: rect( <top>, <right>, <bottom>, <left> ) | auto`, the `<basic-shape>` `rect()` is the shared definition)
- [x] a group is no longer matched when the value ends before its mandatory parts: `cubic-bezier(.4,0,.2)`, `[ <a> && <b> ]` with `<a>` only
- [x] the range of a numeric type is checked when it is the last token: `grid-row: 0`, `width: -10px`
- [x] `<x>#? , <y>` (`background`) leaves the last item to `<y>`, a list item must match all the tokens before the next comma, `var()` may be a part of a syntax (`var(--color) 65%` in a gradient)
- [x] the longhands that follow a shorthand that contains `var()` are not merged into it: `border: var(--b); border-color: red`
- [x] a value is invalid when the tokens are not all consumed by the syntax: `color: red blue`, `width: 10px 20px`
- [x] `:` is parsed as a colon (`ValidationTokenEnum.Colon`, matches `EnumToken.ColonTokenType`) in the validation syntaxes: `<ident-token> : <declaration-value>?`, `name: <value>`
- [x] a media feature length may be the number `0`: `@when media(width > 0)`
- [x] the `||` syntaxes are matched in the order that matches the most tokens: `transition: .2s ease-in-out transform`
- [x] the `&&` syntaxes are matched in any order, the optional syntaxes may be omitted: `[ <ident> && <length> ]` matches `thin 10px` and `10px thin`, `box-shadow: 0 0 red`
- [x] new length units: `rex`, `rcap`, `rch`, `ric`, `lvmin`, `svmax`. the unit functions (`isLengthUnit()`, `isFrequencyUnit()`, ...) are case-insensitive (`Q`, `Hz`, `kHz`)
- [x] `length2Px()` converts `in` (96px) and `pc` (16px) correctly, the units are case-insensitive
- [x] a number followed by `!important` is no longer dropped: `margin: 8px 0 0!important`
- [x] the `!important` longhands are not merged into a shorthand (the minifier threw an error): `column-gap: 16px !important; row-gap: 40px !important`
- [x] new token type `EnumToken.UniCodeRange`: `U+0025-00FF`, `U+4??` are read as a single token and rendered as they are. `u+a` is a selector in a rule prelude
- [x] `unicode-range` is validated (the validation threw an error)
- [x] the units are rendered in their canonical spelling: `20hz` is rendered `20Hz`, `2q` `2Q`, `6DB` `6dB`
- [x] the numbers with an exponent are parsed: `1.5e2!important`, `1e-3`, `1e+3`, `1.5e2px`
- [x] `<resolution>`, `<frequency>`, `<decibel>` and `<semitones>` are validated (the validation threw an error): `image-resolution`, `image-set()`, `voice-pitch`, `voice-volume`
- [x] the line endings are LF
- [x] `npm run syntax-update` prints a summary of the changes between the previous and the new syntax file (added, removed and changed declarations, types and functions, selectors, at-rules, descriptors, media features, units and languages) and appends it to `SYNTAX-CHANGES.md`, ignored by git
- [x] `npm run syntax-update` reports the removed definitions grouped by origin, with the url of the file that provided them: legacy mdn-data, mdn-data patch (csstree), `local-patch.json` or removed from webref. the origins are saved in `src/data/validation.origins.json`
- [x] the syntaxes are generated from the consolidated css definitions of `@webref/css`, pulled from a versioned url (`https://cdn.jsdelivr.net/npm/@webref/css@8.7.8/css.json`, updated manually: a new version may introduce breaking changes): the definitions of the latest level of a spec are used, the extensions and the descriptors defined by other specs are merged
- [x] the renamed properties (the legacy name aliases that are not vendor prefixed) are removed from the syntax file and reported as renamed, the parser renames them: `font-stretch` -> `font-width`, `grid-gap` -> `gap`, `grid-row-gap` -> `row-gap`, `grid-column-gap` -> `column-gap`, `word-wrap` -> `overflow-wrap`. `renamedStandardProperties` is updated manually: the report flags the renamed properties it does not contain
- [x] the at-rule descriptors defined by another spec are merged: `@font-face/size-adjust`
- [x] the value types are stored without their angle brackets (`types.color` for `<color>`)

# v2.0.1

rename file due to firefox blocking it

# v2.0.0

breaking changes

see the [migration guide](./files/migration.md)

- [x] removed the deprecated commonjs build (`dist/index.cjs`, export `@tbela99/css-parser/cjs`): the package is an ES module
- [x] `EnumToken.CommentTokenType` is 1: the value 0 is reserved for the null node, the `EnumToken` values are renumbered
- [x] the arena is never compacted nor trimmed by the library: detached nodes and the tokens allocated while rendering stay allocated. call `arena.compact()` to reclaim the memory
- [x] the initial arena capacity is computed from the input length: the arena seldom grows
- [x] `render()` renders copies (`withParents`, `expandNestingRules`) in the same arena, under a temporary stylesheet node
- [x] memory is reclaimed on demand only: `arena.mark(...nodes)` marks nodes, `arena.release()` releases the marked nodes, `arena.trim()` releases them and compacts the arena. `arena.rewind()` is removed
- [x] removed the deprecated `ValidationLevel` enum: the `validation` option is a boolean
- [x] removed the deprecated `parseFile()` and `transformFile()` functions: use `parse({file})` and `transform({file})`
- [x] removed the deprecated node types `EnumToken.InvalidRuleNodeType`, `EnumToken.InvalidAtRuleNodeType` and `EnumToken.InvalidDeclarationNodeType` (they were no longer produced: invalid nodes keep their type and get the `EnumAstNodeStatus.Invalid` state) and the deprecated `AstInvalidRule`, `AstInvalidAtRule` and `AstInvalidDeclaration` types. the `EnumToken` values that followed them are renumbered: use the `EnumToken` names, not their values
- [x] removed `EnumToken.InvalidClassSelectorTokenType`, `EnumToken.InvalidAttrTokenType` and `EnumToken.InvalidMediaQueryTokenType` (not produced by the parser) and `EnumToken.InvalidCommentTokenType`: a CDO / CDC comment outside of the stylesheet is a `EnumToken.BadCdoTokenType` token, reported and rendered as an empty string as before. the `InvalidClassSelectorToken`, `InvalidAttrToken` and `InvalidMediaQueryToken` types are removed. `EnumToken` starts at 1
- [x] the arrays returned by the object views (`chi`, `val`, `tokens`, fields), their locations (`loc`) and their error lists (`errors`) are frozen: assign the property to modify the arena
- [x] the traversal and search functions are methods of the arena: `walk()`, `walkValues()`, `find()`, `findAll()`, `findLast()`, `findByValue()` and `findValue()` are removed, use `arena.walk(node, filter?, reverse?)`, `arena.walkValues(tokens, filter?, reverse?)`, `arena.find(node, matcher)`, `arena.findAll(node, matcher)`, `arena.findLast(node, matcher)`, `arena.findByValue(node, matcher)` and `arena.findValue(node, matcher)`
- [x] `arena.walk()` and `arena.walkValues()` return node ids instead of result objects (`{node, parent, root, arena, parents}`, `{value, parent, previousValue, nextValue, root, parents}`): the parent is `arena.getParent(node)`, the parent of a value token `arena.getValueParent(token)` (the field list token of a structured token is skipped) and the node that owns it `arena.getValueOwner(token)`. `walkValues()` has no `root` argument, it accepts an array of token ids or a node id (its value tokens are walked). `findByValue()` returns `{node, value}` (ids), `findValue()` returns the token id. the `WalkResult`, `WalkAttributesResult` and `TokenSearchResult` types are removed
- [x] the callbacks are called with the arena and the node id, the arguments that can be read from the arena are removed: walk filters `(arena, node)`, walkValues filters `(arena, token, event)` and type filters `(arena, token)`, matchers `(arena, node)` / `(arena, token)`, `arena.findToken()`, `arena.tokens()`, `arena.children()` and `arena.siblings()` filters `(arena, id)`
- [x] visitors are called with the arena and the node id: `handler(arena, id)` instead of `handler(node, arena, parent, root)`. they return nothing to keep the node, or an object (an object view or a plain object) or a node id, or an array of objects and node ids, to replace it
- [x] `arena.toObject(id)` returns an object view of the node (`AstArenaNode`) instead of a plain copy: its properties (`typ`, `nam`, `sel`, `val`, `chi`, `tokens`, `unit`, `kin`, `l`, `r`, `op`, `loc`, `state`, `errors`, `parent`, ...) are getters and setters that read and write the arena, the view only holds the arena (`ARENA`) and the node id (`ARENAID`, keyed symbols). `arena.toPlainObject(id)` (and `view.toJSON()`, `JSON.stringify(view)`) returns the plain copy. `arena.fromObject()` imports views: importing a view of the same arena is a noop, the views of another arena are copied
- [x] the css module variables (`result.cssModuleVariables`) are object views of the variable nodes
- [x] removed `replaceNodeOrValue()`; use `arena.replaceToken(id, ...tokens)` for value token replacement
- [x] removed `replaceNode()`; use `arena.replaceChild(id, ...nodes)` to replace AST nodes
- [x] removed `cloneNode()` and `cloneValue()`: use `arena.clone(id, deep?, cloneMap?)`
- [x] removed `expand()`: use `arena.expand(node)`
- [x] removed `getNodeProperty()` and `setNodeProperty()`: use the arena methods (`arena.getState()`, `arena.setState()`, `arena.getErrors()`, ...) or the object view properties (`arena.toObject(id).state = ...`)
- [x] `WalkerEvent` and `WalkerOptionEnum` are declared with the other enums (they are still exported by the package)

## performance

- [x] the parser recycles the tokens that are not attached to the tree (whitespace, `:`, `;`, `{`, `}`, ...): the arena allocates about half the nodes. `arena.recycle(id)` reuses the id of a detached leaf node
- [x] the initial arena capacity is one node for every 4 bytes of css
- [x] the validations of declaration values are cached per arena: a value is validated once per property syntax. the failed validations are cached too: their errors are rebuilt with the node and the location of each declaration. the cache is keyed by the string table of the arena: compacting the arena does not reuse stale results
- [x] validation allocates less: the validation context is a class, the options are not copied, `matchAllSyntaxes()` passes its result object to the matching functions
- [x] the syntax definitions are tokenized by character code (no per character strings, regular expressions or position copies)
- [x] tokenizer: symbols, units and function names are looked up in hash tables by source range (no string per lookup), the characters are read by code (no single character strings), numbers are parsed without a string when the result is exact, the whitespace text is not kept
- [x] `arena.walk()` and `arena.walkValues()` return iterator objects instead of generators: one small object per walk, the iteration result object is reused, no closure, no result object or array per visited node. the children are read when the next node is requested. the iteration protocol (`next()`, `return()`, `for ... of`) is unchanged
- [x] parser: the declaration colors are parsed without an iterator, the selector string is built without intermediate arrays, maps or closures, `toLowerCase()` is not called on lowercase strings
- [x] renderer: `renderValue()` creates no options / cache object and no closure per call, token lists are rendered from the linked lists, `render()` copies the options with a fast clone and does not flatten the rendered children to remove the last semicolon
- [x] renderer: identical declarations (same name and value tokens) are rendered once per render: `.s{width:10px} .g{width:10px}` renders `width:10px` once. colors and constructs (functions, parentheses, binary expressions, ...) are memoized too, the individual tokens are not (`convertColor()` is called once per distinct color, fewer tokens are allocated while rendering). the source map locations are still computed for every node
- [x] renderer: numbers are minified once, the last semicolon of a block is known from the type of the last child (the rendered child is not read)
- [x] renderer: the memo keys are serialized compactly (most tokens take 1 or 2 values) directly in the key pool, the memos are reused by the next renders
- [x] minifier: the rule / at-rule preludes are not parsed again after the selectors are rewritten (at-rules used to get their name parsed as prelude tokens), the default values of the shorthand properties are parsed once
- [x] minifier: the rule sizes are compared with a renderer that resolves the options once and shares the rendered values, tokens are compared and deduplicated by structure instead of signature strings
- [x] parser: small inputs of known length do not allocate 4096 nodes
- [x] the single line methods (arena accessors and setters, tokenizer, line map and source file accessors, validation context, memo lookups) are inlined at their call sites inside the library. each inlined line is preceded by a `// inlined: <call>` comment. the public methods are unchanged

features

- [x] `AstArenaNode`: lightweight object view of an arena node, see `arena.toObject()`
- [x] `arena.getValueParent(token)`, `arena.getValueOwner(token)`, `arena.toPlainObject(id)`
- [x] arena accessors: `arena.getNextSibling(id)`, `arena.getPreviousSibling(id)`, `arena.getFirstToken(id)`, `arena.getLastToken(id)`, `arena.getCapacity()`, `arena.getLastId()` and `arena.getStringCount()`

documentation

- [x] [Arena Memory](./files/arena.md): memory used by the arena, capacity and growth, what allocates nodes, reclaiming memory with `mark()`, `release()`, `compact()`, `trim()`
- [x] the traversal, the visitors and the object views are documented with the new signatures ([Ast Manipulation](./files/ast.md), [Custom Transform](./files/transform.md), [Validation](./files/validation.md), [Plugins](./files/plugins.md), [Utility Functions](./files/utilities.md))
- [x] [Migration](./files/migration.md): the breaking changes of 2.0 and how to update the code
- [x] the documentation, the README and the examples read and write the arena with its methods (`arena.getType(n)`, `arena.getName(n)`, `arena.getFirstChild(n)`, `arena.setType(n, type)`, ...) instead of accessing the columns

# 1.8.2

remove left over console debug

# 1.8.1

no code change

# 1.8.0

- [x] the walker functions now use DFS instead of BFS
- [x] [disallow](https://drafts.csswg.org/css-mixins-1/#mixin-rule) mixin inside rules or nested groups 
- [x] [disallow](https://drafts.csswg.org/css-mixins-1/#mixin-rule) layer inside mixin
- [x] [disallow](https://drafts.csswg.org/css-mixins-1/#contents-rule) contents outside mixin
- [x] support dashed indent as unit

```css
.module {
  margin-block: 1.5--bs;
  border-block: .5--bs;
  /* gives a vertical margin of 12px,
     and vertical border of 4px */
}
```

is rendered as 

```css
.module {
 margin-block: 1.5--bs;
 border-block: .5--bs
}
```

# v1.7.0

- [x] implement CSS [Custom Functions and Mixins Modules and Level 1](https://drafts.csswg.org/css-mixins/#apply-rule)  
- [x] allow \<or\> [outside parenthesis](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Using#testing_for_multiple_features_with_or)

```ts
@media ((color) and (hover)) or (monochrome) {
  /* … */
}
```

# v1.6.9

fix import path #166 from package.json

# v1.6.8

- [x] allow a visitor to visit all nodes

```ts
import {transformSync} from '@tbela99/css-parser';

 const options = {
            input: `
    
    button {
            	line-height: 2.5 !important;
            	line-height: 1.5;
            }
    `,
            beautify: true,
// visit all nodes
  visitor (node) {
      
    console.error(EnumToken[node.typ]);
  }
        };

  const result = transformSync(options);
  console.debug(result.code);
```

- [x] implement CSS [at-rule function](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@function) support

# v1.6.7

## Improvement

- [x] limit the amount of memory used when parsing large files
- [x] use node flags as bitmasks
- [x] merging properties now takes into consideration the !important flag

```ts
import {transformSync} from '@tbela99/css-parser';

 const options = {
            input: `
    
    button {
            	line-height: 2.5 !important;
            	line-height: 1.5;
            }
    `,
            beautify: true,
        };

  const result = transformSync(options);
  console.debug(result.code);
```

result

```css
button {
 line-height: 2.5!important
}
```

## Fixes

- [x] fix powerless and missing components handling with color-mix(). missing and powerless colors are now [carried forward](https://drafts.csswg.org/css-color-5/#rcs-intro)

```ts
const css = `

    button {
    
color: color-mix(in hsl, hwb(none none none), hsl(11 33 44));
color: color-mix(in hsl, lch(none none 180), hsl(11 33 44));
color: color-mix(in srgb, white, black);
color: color-mix(in oklch, oklch(0.783 0.108 326.5 / 0.5), oklch(0.392 0.4 0 / none));

    color: color-mix(in srgb, color(display-p3 none none none), color(srgb 0.11 0.33 0.44));
color: color-mix(in oklch, oklch(78.3% 0.108 326.5), oklch(39.2% 0.4 none)) ;

}
`;

const result =  transformSync({input: css, 
  beautify: true, 
  inlineCssVariables: true,
  removeDuplicateDeclarations: false,
  convertColor: ColorType.SRGB
});

console.debug(result.code);
```

result

```css
button {
 color: color(srgb .78255 .272052 .15745);
 color: color(srgb .5852 .32384 .2948);
 color: color(srgb .5 .5 .5);
 color: color(srgb .843871 -.026576 .636173/50%);
 color: color(srgb .11 .33 .44);
 color: color(srgb .764947 .131643 .788822)
}
```

# v1.6.6

## Fixes

- [x] parsing aspect ratio using a single number
- [x] bugs in calc()
- [x] computing media range in container at-rule  

```css
 
    @media (aspect-ratio: 1.77) {
  html {
    background-color: cyan;
  }
}

body {
  left: sin(45deg);
  left: cos(45deg);
  left: tan(45deg);
  left: asin(0.5);
  left: acos(0.5);
  left: atan(10);
  left: atan2(-1, 1);
}

p {
  font-size: calc(pow(10, 12) * 1rem);
  font-size: calc(sqrt(100) * 1rem);
  font-size: calc(hypot(3, 4) * 1rem);
  font-size: calc(log(10) * 1rem);
  font-size: calc(exp(10) * 1rem);
}


p {
  color: alpha(from red / calc(alpha * 0.5));
}
p {
  font-size: calc(pow(e, pi) * 1rem);
}

@container (min-width: 700px) {
  .container {

display: grid;
  }
}
    
@container (max-width: 1400px) {
  .container {

display: grid;
  }
}
    
@container (min-width: 700px) and  (max-width: 1400px) {
  .container {

display: grid;
    /* styles applied when a container is at least 700px */
  }
}

```
is now computed as 

```css
@media (aspect-ratio:1.77) {
 html {
  background-color: cyan
 }
}
body {
 left: .707107;
 left: .707107;
 left: 1;
 left: 30deg;
 left: 60deg;
 left: .234turn;
 left: -45deg
}
p {
 font-size: 23.140693rem;
 color: #ff000080
}
@container (width>=700px) {
 .container {
  display: grid
 }
}
@container (width<=1400px) {
 .container {
  display: grid
 }
}
@container (700px<=width<=1400px) {
 .container {
  display: grid
 }
}
```

# v1.6.5

## New

- [x] Added fine-grained minification parameters:
  - [x] RenderOptions#minifyValues: minify CSS values such as numbers and dimension tokens
  - [x] ParseOptions#minifyAST: minify the AST.

## Improvement

```css
  .footer{
     grid-row:4;
     grid-column:1;
     grid-column-end:2;
  }
```

is now computed as 

```css
.footer {
 grid-area: 4/1/auto/2
}
```

## Fixes

- [x] fix a98-rgb, hwb color color space handling in color-mix()
- [x] fix percentage handling in relative rgb color

```css
 .c {
color: rgb(from rgb(20% 40%  60% / 80%) r g b / calc(alpha / 2));
```
is now computed as 

```css
.c {
 color: #3696
}
```

# v1.6.4

## New

Compute shorthand properties:
- grid-area
- grid-row
- grid-column

## Improvement

faster tokenizer and node walker functions.

# v1.6.3

## Fix
- [x] fix infinity rendering as 1/0 instead of 0/0 (NaN)

```css

    @media (min-width: 300px) and (max-width: 768px){
    .s {
  
    margin-left: calc(infinity + 1 + calc(infinity - 1 + calc(infinity / 1 + calc(infinity * 1))));
    margin-right: calc(infinity + 1px + calc(infinity - 1 + calc(infinity / 1 + calc(infinity * 1))));

}

```
is parsed as 

```css
@media (300px<=width<=768px) {
 .s {
  margin-left: calc(1/0);
  margin-right: calc(1/0 + 1px)
 }
}
```

# v1.6.2

## Fix
- [x] fix base64 encoding error when inline sourcemap is enabled

## Improvements
- [x] handle division by zero in calc()
- [x] strip escaped new line from string
- [x] range media query : parse more expression as range query
- [x] handle NaN and Infinity in computation
- [x] parse \<url-modifiers\>

strip escaped new line from string
```css
a[title="a not s\
o very long title"] {
  
color: blue;
```

is escaped as 

```css
a[title="a not so very long title"] {
 color: blue
}
```
parsing range query is improved

```css

@media (min-resolution: 2dppx) {}
```
is parsed as 

```css
@media (resolution>=2x) {}
```

NaN and Infinity are now handled in calc().

```css

    @media (min-width: 300px) and (max-width: 768px){
    .s {
  
    top: calc(NaN * 1px);
    line-height: calc(NaN * 1);
  color: alpha(from red/calc(0/0));
  background: alpha(from red/calc(pi/0));
    height: calc(1px * (NaN + 1));  
    width: calc(NaN + 1 + calc(NaN - 1 + calc(NaN / 1 + calc(NaN * 1))));
    margin-left: calc(infinity + 1 + calc(infinity - 1 + calc(infinity / 1 + calc(infinity * 1))));
    margin-right: calc(infinity + 1px + calc(infinity - 1 + calc(infinity / 1 + calc(infinity * 1))));

}

```
is parsed as 

```css
@media (300px<=width<=768px) {
 .s {
  top: calc(NaN*1px);
  line-height: calc(NaN);
  color: alpha(from red/calc(NaN));
  background: alpha(from red/calc(1/0));
  height: calc(1px*NaN);
  width: calc(NaN);
  margin-left: calc(0/0);
  margin-right: calc(0/0 + 1px)
 }
}
```
Parsing url() \<url-modifiers\> is supported.

```css

    .s {
    background: url("star.gif" crossorigin(anonymous));
}
```
is parsed as 

```css
.s {
 background: url(star.gif crossorigin(anonymous))
}
```

# v1.6.1

## Fixes
- [x] fix bugs when computing math functions.
- [x] reduce array mutations
- [x] supporting additional shorthands: scroll-timeline, scroll-padding, scroll-margin.
- [x] do not minify transform function when the absolute angle is greater or equals to 360deg

```css

  a:hover {

transform: rotate(calc(2.5*pi * 1rad))  }
  .now {
    transform: translate(100px, 100px) rotate(1215deg) skewX(10deg);
}
```
should be minified to
```css
a:hover {
 transform: rotate(450deg)
}
.now {
 transform: translate(100px,100px)rotate(1215deg)skew(10deg)
}
```

# v1.6.0

## Improvements
- [x] added support for math function `tan()`.
- [x] faster tokenizer
- [x] ensure transform: rotate(360deg) is not minified to transform: none
- [x] support input sourcemap from inline sourcemap file. This is only supported by the async parser.

```css

table.colortable {
 width: 100%;
 text-shadow: none;
 border-collapse: collapse
}
table.colortable td {
 text-align: center
}
table.colortable td.c {
 text-transform: uppercase;
 background: #ff0
}
table.colortable th {
 text-align: center;
 color: green;
 font-weight: 400;
 padding: 2px 3px
}

/*# sourceMappingURL=sourcemap.css.map */
```

# v1.5.0

## Improvements

- [x] Add support for input sourcemap

# v1.4.11

- fix bug in url resolution

# v1.4.10

- failure to convert colors to display-p3-linear due to missing import

# v1.4.9

## Improvements

### Provide sync Api
- [x] Added parseSync() and transformSync() with the limitations below: 

  Unsupported parse features
    - [x] flattened at-rule import files
    - [x] using file loader as options.load() is forbidden
    - [x] parse from stream
    - [x] parse file as input parameter
  
  Unsupported CSS modules features
    - [x] pattern cannot use sha1, sha256 or sha512 algorithms
    - [x] composes classes from file will throw an error
    - [x] import css at-rule value from file will throw an error

### Sourcemap
- [x] Embed CSS content into the sourcemap when the src file is not provided

### Performance
- [x] Implement lazy token offsets calculation
- [x] Remove unnecessary values rounding

## v1.4.8

### Improvements

- [x] Support display-p3-linear color space. 

## v1.4.7

### Improvements

- [x] Added support for parsing wrapped function arguments as defined in the CSS Values & Units Level 5 specification for component functions. 

  ```css
  font-family: random-item(--x,{Times,serif},{Arial,sans-serif},{Courier,monospace})
  ```
### Fixes

- [x] Fixed a performance regression, resulting in approximately ***25%*** performance gain.
- [x] Fixed a `conic-gradient()` minification bug.
- [x] Fixed missing characters by the streaming tokenizer
- [x] `walk()` with reverse parameter enabled was reversing the node's children
- [x] merging nodes could introduce a null reference
  
## v1.4.6

- [x] Fix if() syntax expansion regression bug #134

## v1.4.5

- [x] Temporarily disable if() syntax expansion #131

## v1.4.4

### Validation changes

- [x] Added the `state` and `errors` properties to nodes to expose their validation status and any associated validation errors. #127
- [x] Nodes that fail validation are no longer discarded. Nodes are discarded only if they are invalid, unparsed, or malformed. Unknown nodes are discarded when lenient parsing is disabled.

### Color

- [x] `alpha()`: Added support for minifying the CSS Color 5 `alpha()` color function.

```ts

import {transform} from '@tbela99/css-parser';

const css = `

:root {
--mycolor:  oklch(60% 0.25 315 / 0.8);
}
    .s {
    
    color:
 alpha(from var(--mycolor)  / calc(alpha * 0.5));

`;

const result = await transform(css, {
                    beautify: true,
                    inlineCssVariables: true,
                });

console.debug(result.code);

```

result:

```css
.s {
 color: #b538e366
}
```

- [x] `color-mix()`: Implemented support for the updated `color-mix()` syntax defined in https://www.w3.org/TR/css-values-5/#color-mix


```ts

import {transform} from '@tbela99/css-parser';

const css = `
.hsl { color: color-mix(firebrick, goldenrod); }
`;

const result = await transform(css, {
                    beautify: true,
                    convertColor: ColorType.OKLAB
                });

console.debug(result.code);

```

result:

```css
.hsl {
 color: oklab(.624172 .087878 .113592)
}
```

### Webkit gradient prefix removal

- [x] Convert -webkit-* gradient functions
  - [x] -webkit-gradient() to:
    - [x] linear-gradient()
    - [ ] radial-gradient() - not supported ⚠️
  - [x] -webkit-linear-gradient()
  - [x] -webkit-repeating-linear-gradient()
  - [x] -webkit-radial-gradient()
  - [x] -webkit-repeating-radial-gradient()  
  
### CSS gradient minification

- [x] Minify gradient functions
  - [x] linear-gradient()
  - [x] radial-gradient()
  - [x] conic-gradient()
  - [x] repeating-linear-gradient()
  - [x] repeating-radial-gradient()
  - [x] repeating-conic-gradient()

### Other changes

- [x] Minify transform-origin property
- [x] Changing oklab distance threshold to `0.00001` according to https://drafts.csswg.org/css-color-4/#comparing-color-values
  
### Bug fixes
- [x] Fix path resolution on Windows
- [x] Do not minify supports() arguments
  
CSS incorrectly parsed:

```css
body {
  background-color: if(
    supports(color: oklch(0.7 0.185 232)): oklch(0.7 0.185 232);
    else: #00adf3;
  );
  
  &::after {
    content: if(
    supports(color: oklch(0.7 0.185 232)): "Your browser supports OKLCH";
    else: "Your browser does not support OKLCH";
    );
  }
}
```

result:

```css
body {
 background-color: if(supports(color:#00aefc):#00aefc;else:#00adf3);
 &:after {
  content: if(supports(color:#00aefc):"Your browser supports OKLCH";else:"Your browser does not support OKLCH")
 }
}
```

instead of:

```css
body {
 background-color: #00adf3;
 @supports (color:oklch(.7 .185 232)) {
  background-color: #00aefc
 }
 &:after {
  content: "Your browser does not support OKLCH";
  @supports (color:oklch(.7 .185 232)) {
   content: "Your browser supports OKLCH"
  }
 }
}
```

- [x] Incorrectly parse selector when removePrefix and css module settings are enabled

```css
*,:before,:after {
 box-sizing: border-box
}
```
is parsed and rendered as:

```css
,,*:before:after {
 box-sizing: border-box
}
```

instead of:

```css
*,:before,:after {
 box-sizing: border-box
}
```

### Deprecation

#### Loading as commonjs module
- [x] Deprecate commonjs entry point. It will be removed in a future release.

#### Functions
- [x] Deprecate `parseFile()`. Use `parse({file, asStream, ...options})` instead.
- [x] Deprecate `transformFile()`. Use `transform({file, asStream, ...options})` instead

#### Enums
- [x] Deprecate using `ValidationLevel` to configure parsing validation settings. Use `boolean` values instead.
- [x] Deprecate invalid `EnumToken` node types. There are no longer used.
- [x] `EnumToken.InvalidRuleNodeType`
- [x] `EnumToken.InvalidAtRuleNodeType`
- [x] `EnumToken.InvalidDeclarationNodeType`

#### Interfaces
- [x] `AstInvalidRule`
- [x] `AstInvalidDeclaration`
- [x] `AstInvalidAtRule`

## v1.4.3

### CSS Modules

- [x] Add css module scope 'shortest' to produce short scoped names

```typescript

result = await transform(css, {

    beautify: true,
    module: {scoped: ModuleScopeEnumOptions.Shortest
    }
});

console.log(result.code);
```

output

```css
.a {
    background: red;
    color: #ff0
}
.b {
    background: blue
}
```

### CSS if() function

- [x] support if() css function syntax https://drafts.csswg.org/css-values-5/#if-notation
- [x] convert css if() function into legacy syntax

```typescript

const css = `
button {
	background: linear-gradient(
		if(media(min-width: 768px): to right; else: to bottom),
		if(style(--dark-mode): #333; else: #fff),
		if(style(--dark-mode): #000; else: #ccc)
	);
}`;

result = await transform(css, {

    beautify: true,
    expandIfSyntax: true
    }

});

console.log(result.code);
```

output

```css
button {
 background: linear-gradient(to bottom,#fff,#ccc);
 @media (min-width:768px) {
  background: linear-gradient(to right,#fff,#ccc);
  @container style(--dark-mode) {
   background: linear-gradient(to right,#333,#000)
  }
 }
 @container style(--dark-mode) {
  background: linear-gradient(to bottom,#333,#000)
 }
}
```


### CSS Color Module Level 5 (Draft)
- [x] support contrast-color() https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/color_value/contrast-color
- [x] custom color space in color() https://drafts.csswg.org/css-color-5/#custom-color
    - [x] relative color syntax
    - [x] color syntax

### Media Queries
- [x] media queries validation
- [x] automatically generate range media query
- [x] add at-rule() and named-feature() to @support-condition syntax https://drafts.csswg.org/css-conditional-5/#changes-from-L4
- [x] support calc() in media features


```typescript

const css = `

@media (width >= calc(1024px + 50px)) {
  h1 {
    color: Highlight;
  }
}`;

result = await transform(css, {

    beautify: true,
    validation: true
    }

});

console.log(result.code);
```

output

```css
@media (width>=1074px) {
 h1 {
  color: Highlight
 }
}
```

### Ast

- [x] add ast search functions
  - [x] find() search the ast tree and return the first match
  - [x] findAll() search the ast tree and return all matches
  - [x] findLast() search the ast tree and return the last match
  - [x] findByValue() search the ast tree by checking each node's value and return the first match

### Other Changes
- [x] fix parsing bugs
- [x] automatically rename standard declaration names : color-adjust => print-color-adjust
- [x] rewrite parsing and validation logic
    - [x] selector
    - [x] declaration
    - [x] at-rules
        - [x] @charset
        - [x] @color-profile
        - [x] @container
        - [x] @counter-style
        - [x] @custom-media
        - [x] @document
        - [x] @font-face
        - [x] @font-feature-values
        - [x] @font-palette-values
        - [x] @import
        - [x] @keyframes
        - [x] @layer
        - [x] @media 
        - [x] @namespace
        - [x] @page
        - [x] @position-try
        - [x] @property
        - [x] @scope
        - [x] @starting-style
        - [x] @supports
        - [x] @view-transition
- [x] introduce rawToken type to capture unparseable tokens

## v1.4.2

- [x] add css-conditional-5 @support at-rule(<at-keyword-token>) function
- [x] fix bug when using remove prefix #120

## v1.4.0

### CSS Module support

- [x] scoped name generation
- [x] composes:
  - [x] compose from local selector
  - [x] compose from other files
  - [x] compose from global selector
  - [x] comma separated compose list
- [x] :local
- [x] :global
- [x] :local()
- [x] :global()
- [x] selector
- [x] dashed ident (custom properties)
- [x] css at-rule property
- [x] css at-rule value
- [x] keyframe animations
- [x] grid
- [x] naming
  - [x] ignore
  - [x] camelCase
  - [x] camelCaseOnly
  - [x] dashCase
  - [x] dashCaseOnly
- [x] default mode
  - [x] global
  - [x] local
  - [x] pure(at least one class or id)
  - [x] icss
    - [x] :import
    - [x] :export

### Bug Fixes
- [x] fix \<integer\> syntax validation #115

## v1.3.4

- [x] make streaming optional #109
- [x] patch at-rule syntax for @font-feature-value #110
- [x] support percentage in transform() and scale() #111
- [x] allow arrays in visitor definition #112

## v1.3.3

- [x] relative color computation bug #105
- [x] allow duplicated declarations of whitelisted properties #106

## v1.3.2

- [x] add missing return type

## v1.3.1

- [x] generate documentation
- [x] parse input from readable stream
- [x] add parseFile() and transformFile()
- 
## v1.3.0

- [x] numerical and dimension tokens use numbers instead of string
- [x] fix bug when inlineCssVariables is disabled and computeCalcExpression is enabled

## V1.2.0

- [x] convert color to any supported color space #94
- [x] dead code removal #93
- [x] validation syntax update #92

## v1.1.1

- [x] fix bug when css nesting is disabled #89
- [x] validation rules update #87

## v1.1.0

- [x] inline sourcemap
- [x] CSS validation using mdn-data
- [x] prefix removal now remove prefixes from all nodes. prefixed linear gradients are not supported

# v1.0.0

- [x] current color parse error when used in color functions
- [x] minification : CSS transform module level 2
  - [x] translate
  - [x] scale
  - [x] rotate
  - [x] skew
  - [x] perspective                                  
  - [x] matrix
  - [x] matrix3d
- [x] keyframes
    - [x] remove consecutive keyframes with the same name
    - [x] reduce keyframe selector 'from' to '0%'
    - [x] reduce keyframe selector '100%' to 'to'
    - [x] remove keyframe selector ignored declarations
    - [x] merge keyframe rules and declarations
- [x] trim extra space in declaration value 'url() 15%' -> 'url()15%', '1% !important' -> '1%!important'
- [x] allow empty value for css variable declaration '--color: ;'
- [x] change generate nesting rule default to true

# v0.9.1

- [x] minification passes #66
- [x] nesting selector cannot match pseudo element #67

# v0.9.0

validation
- [x] validate invalid pseudo classes
- [x] rewrite selector validation
- [x] lenient mode that preserves 
  - [x] unknown at-rules
  - [x] unknown declarations 
  - [x] unknown pseudo classes

media query level 5
- [x] at-rule custom-media
- [x] at-rule when-else custom media
- [x] at-rule charset validation
- [x] media query error handling
- [x] at-rule container
- [ ] expand at-rule custom-media
- [ ] expand at-rule when-else

selector validation
- [ ] pseudo class arguments validation
- [ ] pseudo class validation

declaration validation
- [ ] validate declaration

error validation
- [ ] when a parent is marked as invalid node, do not parse or validate descendant nodes

# v0.8.0

- [x] validate selectors using mdn data
- [x] at-rules prefix removal
- [x] at rules validation
    - [x] at-rule prelude
    - [x] at-rule body
    - [x] keyframe validation
    - [ ] :not() does not accept pseudo classes
    - [ ] do not validate declarations in @supports
- [ ] declarations validation
- [x] evaluate math functions: calc(), clamp(), min(), max(), round(), mod(), rem(), sin(), cos(), tan(), asin(),
  acos(), atan(), atan2(), pow(), sqrt(), hypot(), log(), exp(), abs(), sign() #49
- [x] incorrectly parse compound selector #51

# v0.7.1

- [x] fix nesting rules expansion #45

# v0.7.0

- [x] fix merging rules
- [ ] experimental CSS prefix removal
    - [x] declaration name
    - [ ] declaration value
    - [ ] exclude -webkit-* gradients
- [x] css selector validation
    - [x] pseudo element
    - [x] partial pseudo class validation. does not validate parameters
    - [x] attribute selector
    - [x] combinator
    - [x] simple selector
    - [x] nested selector
    - [x] strict vs permissive validation: allow unknown items such as pseudo classes
        - [x] allow unknown pseudo classes
        - [x] allow unknown attribute selectors
- [x] strip universal selector when possible

# v0.6.0

- [x] light-dark() color
- [x] system color

## V0.5.4

- [x] incorrectly expand css nesting rules

## v0.5.3

- [x] incorrectly expand css nesting rules

## v0.5.1

- [x] failed to flatten @import when using url() syntax

## v0.5.0

- [x] render node with parents
- [x] fix relative color from xyz
- [x] fix bug when inlineCss is true but no css variable exists
- [x] compute more shorthands
- [x] (web) fetch imported css files from external domains using cors

## v0.4.1

no code change

## v0.4.0

Parsing

- [x] allow async node visitors
- [x] adding declaration parsing helper async parseDeclarations(source: string): Promise<AstDeclarations[]>

CSS color level 4 & 5

- [x] color space: srgb, srgb-linear, display-p3, prophoto-rgb, a98-rgb, rec2020, xyz, xyz-d50
- [x] color-mix()
- [x] color()
- [x] relative color
- [x] lab()
- [x] lch()
- [x] oklab()
- [x] oklch()

## v0.3.0

### shorthands

- [x] column-rule
- [x] columns
- [x] container
- [x] flex
- [x] flex-flow
- [x] gap

### Other

- [x] renamed RenderOptions.colorConvert to RenderOptions.convertColor
- [x] support none keyword in color
- [x] css relative color syntax for rgb(), hsl() and hwb() colors https://www.w3.org/TR/css-color-5/#relative-colors
    - [x] rgb
    - [x] hex
    - [x] hsl
    - [x] hwb
    - [x] calc()
    - [x] calc() and inline var()

## v0.2.0

- [x] cancellable parser promise using abortSignal
- [x] node visitor (callback) :
    - [x] Declaration visitor
    - [x] selector visitor
    - [x] at-rule visitor
- [x] support mixing units with calc()

### shorthands

- [x] transition
- [x] list-style
- [x] text-emphasis
- [x] animation

### Minification

- [x] parsing column combinator
- [x] css selector level 4 attribute modifiers
- [x] selector-4 parsing https://www.w3.org/TR/selectors-4/

## v0.1.0

- [x] sourcemap generation
- [x] reduce calc():
- [x] inline css variables
- [x] configure duplicate declarations removal
- [x] configure shorthand properties computation

## v0.0.1

### Minification

- [x] merge identical rules
- [x] merge adjacent rules
- [x] minify colors
- [x] minify numbers and Dimensions tokens
- [x] compute shorthand: see the list below
- [x] remove redundant declarations
- [x] simple shorthand properties (padding, margin, etc). must have all required properties
- [x] complex shorthand properties (background, font, etc.). may have optional properties
- [x] conditionally unwrap :is()
- [x] automatic css nesting
- [x] automatically wrap selectors using :is()
- [x] multi-level shorthand properties (
  border - [border-width, border-color, border-style, etc.]) https://developer.mozilla.org/en-US/docs/Web/CSS/Shorthand_properties
- [x] avoid reparsing (declarations, selectors, at-rule)
- [x] node and browser versions
- [x] decode and replace utf-8 escape sequence

### Computed shorthands

- [x] background
- [x] border
- [x] border-bottom
- [x] border-color
- [x] border-left
- [x] border-radius
- [x] border-right
- [x] border-style
- [x] border-top
- [x] border-width
- [x] font
- [x] inset
- [x] margin
- [x] outline
- [x] overflow
- [x] padding
- [x] text-decoration

### Performance

- [x] flatten @import

### Error handling

- [x] parse bad comments / cdo comments
- [x] parse bad string 1
- [x] parse bad string 2
- [x] parse empty declaration
- [x] parse unclosed rule
- [x] parse unclosed at-rule
- [x] parse bad import

# Testing

- [x] node tests
- [x] browser tests

# Code Coverage

- [x] node
- [x] browser
