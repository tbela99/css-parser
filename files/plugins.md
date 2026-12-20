---
title: Plugins API
description: "Write CSS-Parser plugins with the visitor API: reusable transforms, conventions and analysis on top of the parsed CSS AST."
group: Documents
category: Guides
---

# Plugins

The CSS parser supports plugin-style extensions through its [visitor API](./transform.md). 

## Sanitizing user CSS

CSS written by users can load remote resources: `@import` fetches another stylesheet and `url()` fetches an image, a
font or a cursor, which can track the visitors of the page. The plugin below removes every `@import` rule and every
declaration that loads a resource.

The url is found wherever it is: `arena.walkValues()` walks the arguments of the functions, so the `url()` inside
`light-dark()`, `image-set()` or a custom property is found as well. The escaped form `u\72l()` is parsed as a `url()`.
The gradients are image functions (`EnumToken.ImageFunctionTokenType`): they are removed too, like
the keyword `none` used as an image (`EnumToken.ImageTokenType`): `background: none`.
Returning `[]` from a visitor removes the node.

```ts
import { EnumToken, transform } from "@tbela99/css-parser";
import type { AstArena } from "@tbela99/css-parser";

/**
 * a visitor that removes the @import rules and the declarations that load a resource
 */
function sanitizePlugin() {
    // the tokens of the urls and of the images. EnumToken.ImageTokenType is the keyword none used as an image
    const resources: number[] = [
        EnumToken.UrlFunctionTokenType,
        EnumToken.UrlTokenTokenType,
        EnumToken.BadUrlTokenType,
        EnumToken.ImageFunctionTokenType,
        EnumToken.ImageTokenType,
    ];

    // src("image.png") is not an image function. the escapes of the names are decoded: s\72 c() is src()
    const loads = (arena: AstArena, token: number): boolean =>
        resources.includes(arena.getType(token)) ||
        (arena.getType(token) === EnumToken.FunctionTokenType && arena.equalsIgnoreCase(token, "val", "src"));

    return {
        // remove the declarations that contain a url, even in a nested function
        Declaration(arena: AstArena, id: number) {
            for (const token of arena.walkValues(id)) {
                if (loads(arena, token)) {
                    return [];
                }
            }
        },
        // remove the @import rules: the names are normalized, @IMPORT and @\69mport are import
        AtRule: {
            import: () => [],
        },
    };
}

const css = String.raw`
@import url("https://evil.example/steal.css");
@import "https://evil.example/other.css" screen;
@\69mport "https://evil.example/escaped.css";

.profile {
  color: light-dark(#333, #eee);
  background: light-dark(url(https://tracker.example/light.gif), url(https://tracker.example/dark.gif)) #fff;
  --avatar: url(https://tracker.example/avatar.png);
  background-image: var(--avatar);
  mask: linear-gradient(#000, transparent), u\72l(https://tracker.example/escaped.svg);
  border-image: image("frame.png") 30;
  cursor: image-set("pointer.png" 1x), auto;
  content: -webkit-image-set("https://tracker.example/prefixed.png" 1x);
  mask-image: light-dark(none, url(https://tracker.example/mask.svg));
  list-style: square url("javascript:alert(1)");
  margin: 0;
}

@font-face {
  font-family: Tracker;
  src: url(https://tracker.example/font.woff2);
}
`;

const result = await transform(css, { beautify: true, visitor: sanitizePlugin() });

console.debug(result.code);
```

result:

```css
.profile {
 color: light-dark(#333,#eee);
 background-image: var(--avatar);
 margin: 0
}
@font-face {
 font-family: Tracker
}
```

The `src` of the `@font-face` rule is removed, a rule left empty is removed as well. Keep `resolveImport` disabled, which
is the default: the imports are otherwise fetched while the css is parsed, before the visitors run.

## Inlining images

A plugin implemented as visitor function that inlines all images under a specific size.

```ts
import {
    EnumToken,
    load,
    transform,
    ResponseType,
    AstArena,
} from "@tbela99/css-parser";
import type { Token } from "@tbela99/css-parser";

function toBase64(arraybuffer: Uint8Array) {
    // @ts-ignore
    if (typeof Uint8Array.prototype.toBase64 !== "function") {
        // @ts-ignore
        return arraybuffer.toBase64();
    }

    let binary = "";
    for (const byte of arraybuffer) {
        binary += String.fromCharCode(byte);
    }

    return btoa(binary);
}

function inlineImagesPlugin(maxSize: number, extensions: string[]) {
    return async function UrlFunctionTokenType(arena: AstArena, node: Token) {
        // the parent of a top level value token is the declaration node id
        if (arena.getType(arena.getParent(node)) == EnumToken.DeclarationNodeType) {
            const t = arena.findToken(
                node,
                (arena, t) => arena.getType(t) != EnumToken.WhitespaceTokenType && arena.getType(t) != EnumToken.CommaTokenType,
            );

            if (t == null) {
                return;
            }

            const url = arena.getType(t) == EnumToken.StringTokenType ? arena.str(t).slice(1, -1) : arena.str(t);

            if (url.startsWith("data:")) {
                return;
            }

            const matches = /(.*?\/)?([^/.]+)\.([^?#]+)([?#].*)?$/.exec(url);

            if (matches == null || !extensions.includes(matches[3].toLowerCase())) {
                return;
            }

            const buffer = (await load(url, ".", ResponseType.ArrayBuffer)) as ArrayBuffer;

            if (buffer.byteLength > maxSize) {
                return;
            }

            arena.setType(t, EnumToken.StringTokenType);
            arena.setStr(t, `"data:image/${matches[3].toLowerCase()};base64,${toBase64(new Uint8Array(buffer))}"`);
        }
    };
}

// 35 kb or something
const maxSize = 35 * 1024;
// accepted images
const extensions = ["jpg", "gif", "png", "webp"];
const css = `
.goal .bg-indigo {
  background: url(/img/animatecss-opengraph.jpg);
}
`;

const result = await transform(css, {
    visitor: inlineImagesPlugin(maxSize, extensions),
});

console.error(result.code);
// .goal .bg-indigo{background:url("data:image/jpg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/4QugRXhpZgAA ...")}
```

Here is the same example, with the plugin executed when entering the node.

```ts
import {
    AstArena,
    EnumToken,
    load,
    ResponseType,
    transform,
    WalkerEvent,
} from "@tbela99/css-parser";
import type { Token } from "@tbela99/css-parser";

function toBase64(arraybuffer: Uint8Array) {
    // @ts-ignore
    if (typeof Uint8Array.prototype.toBase64 !== "function") {
        // @ts-ignore
        return arraybuffer.toBase64();
    }

    let binary = "";
    for (const byte of arraybuffer) {
        binary += String.fromCharCode(byte);
    }

    return btoa(binary);
}

function inlineImagesPlugin(maxSize: number, extensions: string[]) {
    return {
        UrlFunctionTokenType: {
            type: WalkerEvent.Enter,
            handler: async function (arena: AstArena, node: Token) {
                // the parent of a top level value token is the declaration node id
                if (arena.getType(arena.getParent(node)) == EnumToken.DeclarationNodeType) {
                    const t = arena.findToken(
                        node,
                        (arena: AstArena, t: Token) => arena.getType(t) != EnumToken.WhitespaceTokenType && arena.getType(t) != EnumToken.CommaTokenType,
                    );

                    if (t == null) {
                        return;
                    }

                    const url = arena.getType(t) == EnumToken.StringTokenType ? arena.str(t).slice(1, -1) : arena.str(t);

                    if (url.startsWith("data:")) {
                        return;
                    }

                    const matches = /(.*?\/)?([^/.]+)\.([^?#]+)([?#].*)?$/.exec(url);

                    if (matches == null || !extensions.includes(matches[3].toLowerCase())) {
                        return;
                    }

                    const buffer = (await load(url, ".", ResponseType.ArrayBuffer)) as ArrayBuffer;

                    if (buffer.byteLength > maxSize) {
                        return;
                    }

                    arena.setType(t, EnumToken.StringTokenType);
                    arena.setStr(t, `"data:image/${matches[3].toLowerCase()};base64,${toBase64(new Uint8Array(buffer))}"`);
                }
            }
        }
    }
}

// 35 kb or something
const maxSize = 35 * 1024;
// accepted images
const extensions = ["jpg", "gif", "png", "webp"];
const css = `
.goal .bg-indigo {
  background: url(/img/animatecss-opengraph.jpg);
}
`;

const result = await transform(css, {
    visitor: inlineImagesPlugin(maxSize, extensions),
});

console.error(result.code);
// .goal .bg-indigo{background:url("data:image/jpg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/4QugRXhpZgAA ...")}
```

## Using multiple plugins

pass the plugins as an array of visitors.

```ts

const result = await transform(css, {
    visitor: [sanitizePlugin(), inlineImagesPlugin(maxSize, extensions)]
});

```

------
[← Custom Transform](./transform.md) | [Sourcemap →](./sourcemap.md)