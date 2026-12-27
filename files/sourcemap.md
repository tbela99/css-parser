---
title: Sourcemap
description: "Generate source maps with CSS-Parser when CSS is transformed or minified, inline or as a separate file, and read an input source map."
group: Documents
category: Guides
---

# Sourcemaps

**CSS-Parser** supports generating sourcemaps. To enable it, you must pass `sourcemap: true` or `sourcemap: 'inline'`.
When the `output` parameter is provided, sourcemap file paths are resolved relative to the specified output file.

```ts

import {transform} from '@tbela99/css-parser';

const css = `
@import 'styles.css';
button {
	background: linear-gradient(
		if(media(min-width: 768px): to right; else: to bottom),
		if(style(--dark-mode): #333; else: #fff),
		if(style(--dark-mode): #000; else: #ccc)
	);
}`;

const result = await transform(css, {

    beautify: true,
    sourcemap: true,
    resolveImport: true,
    output: 'dist/doc.css'
});

console.log(result.map.toJSON());
```

### Parsing and rendering

The `sourcemap` and `inputSourceMap` options are read by `render()`, `transform()` and `transformSync()`. `parse()` and
`parseSync()` ignore them: they always keep the location of the nodes, the source map is generated when the ast is
rendered.

```ts

import {parseSync, render} from '@tbela99/css-parser';

const {arena, ast} = parseSync('a{color:red}\nb{color:blue}', {src: 'style.css'});
let result = render(arena, ast, {sourcemap: true});

console.log(result.map.toJSON().sources);
// [ 'style.css' ]

// the input source map is passed to render()
result = render(arena, ast, {sourcemap: true, inputSourceMap: {version: 3, sources: ['style.scss'], names: [], mappings: 'AAAA;AACA'}});

console.log(result.map.toJSON().sources);
// [ 'style.scss' ]
```

### Input sourcemap

When the input CSS comes from another tool, pass its source map with the `inputSourceMap` option: the generated positions
are linked to the original files. The option accepts a source map object, its JSON, a `data:` URL, or the path or the URL of a `.map` file.

If the input CSS ends with an inline source map, it is used without any option:

```ts

import {transform} from '@tbela99/css-parser';

// compiled from button.scss
const css = `
.button {
  color: #ff0000;
}
.button:hover {
  color: rgb(0 0 255);
}
/*# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJzb3VyY2VzIjpbImJ1dHRvbi5zY3NzIl0sInNvdXJjZXNDb250ZW50IjpbIiRjb2xvcjogI2ZmMDAwMDtcblxuLmJ1dHRvbiB7XG4gIGNvbG9yOiAkY29sb3I7XG5cbiAgJjpob3ZlciB7XG4gICAgY29sb3I6IHJnYigwIDAgMjU1KTtcbiAgfVxufVxuIl0sIm1hcHBpbmdzIjoiQUFFQTtFQUNFOztBQUVBO0VBQ0UifQ== */
`.trim();

const result = await transform(css, {sourcemap: true});

console.log(result.code);
// .button{color:red;&:hover{color:blue}}

console.log(result.map.toJSON().sources);
// [ 'button.scss' ]

// the original position of '&:hover': [file, line, column, content]
console.log(result.map.find(1, 19)[0].slice(0, 3));
// [ 'button.scss', 6, 3 ]
```

The source map can also be a file: a path or a URL that ends with `.map`. Loading a file is asynchronous: `transform()`
loads it, `render()` and `transformSync()` ignore it. A source map object, its JSON and a `data:` URL do not need to be
loaded: `render()` and `transformSync()` use them too. If the file cannot be loaded, the error is logged and the CSS is rendered without it.

With the `inputSourceMap` option, the path is relative to the working directory (the `cwd` option):

```ts
const result = await transform({file: 'dist/button.css', inputSourceMap: 'dist/button.css.map', sourcemap: true});
```

With a comment in the CSS, the path is relative to the CSS file (the `src` option):

```css
.button {
  color: red
}

/*# sourceMappingURL=button.css.map */
```

------
[← Custom Transform](./transform.md) | [Syntax Lowering](./syntax-lowering.md)