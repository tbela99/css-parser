import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PageEvent, RendererEvent } from "typedoc";

/**
 * the button of the theme that opens the search dialog, and its icon
 */
const searchButton = /(<button type="button" popovertarget="search-dialog">)(<svg[\s\S]*?<\/svg>)(<\/button>)/;

/**
 * the changes of the assets of the theme: the file, the text and its replacement
 * @type {Array<[string, string, string]>}
 */
const patches = [
    // the search index is compressed with deflate
    ["decompress.js", "new DecompressionStream('gzip')", "new DecompressionStream('deflate')"],
    // the url of a search result is relative to the page
    [
        "init-search.js",
        "const rowUrl = window.location.origin + basePath + row.url",
        "const rowUrl = basePath + row.url",
    ],
];

/**
 * a TypeDoc plugin for the search of the documentation:
 *
 * - a search box is added to the header of every page, before the search button of the theme. it opens the search
 *   dialog of the theme, see files/assets/typedoc-custom.js
 * - the search index is compressed with deflate by TypeDoc, the theme decompresses it with gzip: the search does not
 *   load. the theme decompresses it with deflate
 * - the theme builds the url of a search result from the origin and the `basePath` option, a path of the file system:
 *   the url is invalid (`//functions/node.transform.html`). the base path is the relative path from the page to the
 *   root of the documentation, the url of a search result is relative: the documentation is served from any url
 * @param {import("typedoc").Application} app
 */
export function load(app) {
    app.renderer.on(PageEvent.END, (page) => {
        if (page.contents == null) {
            return;
        }

        // the path from the page to the root of the documentation: `functions/node.transform.html` -> `../`
        const depth = page.url.split("/").length - 1;
        const root = depth === 0 ? "./" : "../".repeat(depth);

        page.contents = page.contents
            .replace(
                searchButton,
                (match, open, icon, close) =>
                    `<label class="header-search">${icon}<input type="search" placeholder="Search the docs…" aria-label="Search the documentation" aria-keyshortcuts="/"/></label>${open}${icon}${close}`,
            )
            .replace(/window\.basePath=("(?:[^"\\]|\\.)*")/, `window.basePath=${JSON.stringify(root)}`);
    });

    // after the theme copies its assets: the theme is created when the rendering starts, its listener is added after
    // this one. the listeners of the event are not awaited: the files are written synchronously
    app.renderer.on(
        RendererEvent.END,
        (event) => {
            for (const [file, search, replace] of patches) {
                const path = join(event.outputDirectory, "assets", file);
                let source;

                try {
                    source = readFileSync(path, "utf8");
                } catch {
                    // not the theme
                    continue;
                }

                if (source.includes(search)) {
                    writeFileSync(path, source.replace(search, replace));
                }
            }
        },
        -100,
    );
}
