import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { PageEvent, RendererEvent } from "typedoc";

/**
 * the images copied from `files/assets/` to the `assets/` directory of the documentation
 */
const images = ["logo.svg", "logo-dark.svg", "favicon.svg"];

/**
 * a TypeDoc plugin that adds the favicon to the pages, and replaces the name of the project in their header with the
 * logo. the logo that matches the theme is shown by `files/assets/typedoc-custom.css`
 *
 * @param {import("typedoc").Application} app
 */
export function load(app) {
    app.renderer.on(RendererEvent.END, (event) => {
        const directory = join(event.outputDirectory, "assets");

        mkdirSync(directory, { recursive: true });

        for (const image of images) {
            copyFileSync(new URL(`../files/assets/${image}`, import.meta.url), join(directory, image));
        }
    });

    app.renderer.on(PageEvent.END, (page) => {
        if (page.contents == null || !page.url.endsWith(".html")) {
            return;
        }

        // the pages are not at the same depth: `index.html`, `documents/Guide.html`
        const assets = "../".repeat(page.url.split("/").length - 1) + "assets/";

        page.contents = page.contents
            .replace("</title>", `</title><link rel="icon" type="image/svg+xml" href="${assets}favicon.svg"/>`)
            .replace(
                /(<a [^>]*class="header-logo"[^>]*>)([^<]*)<\/a>/,
                (_, link, name) =>
                    `${link}<img class="logo-light" src="${assets}logo.svg" alt="${name}"/>` +
                    `<img class="logo-dark" src="${assets}logo-dark.svg" alt="${name}"/></a>`,
            );
    });
}
