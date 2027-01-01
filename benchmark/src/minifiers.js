// Unified adapter over every CSS minifier shown on the official
// @tbela99/css-parser benchmark page (https://tbela99.github.io/css-parser/benchmark/index.html),
// so the same list can drive both the Vitest bench file and the
// size-computation pass that feeds the HTML report.

import { readFileSync } from "node:fs";
import CleanCSS from "clean-css";
import postcss from "postcss";
import cssnano from "cssnano";
import * as csso from "csso";
import * as csstree from "css-tree";
import * as esbuild from "esbuild";
import { transform } from "lightningcss";
import { minify } from "@stacksjs/ts-css";
import { transform as yukuTransform } from "yuku-css";
import { ParseMode, transformSync as tbelaDevTransform } from "@tbela99/css-parser";
import { transformSync as tbelaDevNApiTransform } from "@tbela99/rust-css-parser-napi";
import { transformSync as tbelaDevWasmTransform } from "@tbela99/rust-css-parser-wasm";

function pkgVersion(name, pathToPkgJson) {
    const { version, repository } = JSON.parse(
        readFileSync(new URL(`../node_modules/${pathToPkgJson}`, import.meta.url)),
    );

    const response = {};

    if (version) {
        response.version = version;
    }

    if (repository != null) {
        let url = null;

        if (typeof repository === "string") {
            url = repository;
        } else if (repository.url != null) {
            url = repository.url;
        }

        if (url != null) {
            // github:user/repo
            const githubShorthand = url.match(/^github:([^/]+\/[^/]+)$/);
            if (githubShorthand) {
                url = `https://github.com/${githubShorthand[1]}`;
            } else {
                url = url
                    .replace(/^git\+/, "")
                    .replace(/^git@github\.com:/, "https://github.com/")
                    .replace(/^ssh:\/\/git@github\.com\//, "https://github.com/")
                    .replace(/\.git$/, "");
            }

            if (!url.match(/[a-zA-Z]+:/)) {
                url = "https://github.com/" + url;
            }

            response.url = url;
        }
    }

    return response;
}

const versions = {
    "clean-css": pkgVersion("clean-css", "clean-css/package.json"),
    cssnano: pkgVersion("cssnano", "cssnano/package.json"),
    csso: pkgVersion("csso", "csso/package.json"),
    "css-tree": pkgVersion("css-tree", "css-tree/package.json"),
    esbuild: pkgVersion("esbuild", "esbuild/package.json"),
    lightningcss: pkgVersion("lightningcss", "lightningcss/package.json"),
    "yuku-css": pkgVersion("yuku-css", "yuku-css/package.json"),
    "stacksjs/ts-css": pkgVersion("stacksjs/ts-css", "@stacksjs/ts-css/package.json"),
    "css-parser": pkgVersion("css-parser", "@tbela99/css-parser/package.json"),
    "css-parser-dev": pkgVersion("css-parser-dev", "@tbela99/css-parser/package.json"),
    "css-parser-napi": pkgVersion("css-parser-napi", "@tbela99/rust-css-parser-napi/package.json"),
    "css-parser-wasm": pkgVersion("css-parser-wasm", "@tbela99/rust-css-parser-wasm/package.json"),
};

/**
 * the fast mode of css-parser (`ParseMode.FAST`): the inexpensive minifications only (see files/performance.md). requires
 * a version that supports `mode` (2.8.0 or later): an older version ignores it and runs the default minification
 */
const fastSettings = { mode: ParseMode.FAST };

/**
 * the white space mode of css-parser (`ParseMode.WHITE_SPACE`): the selectors, the preludes and the values are not
 * parsed, the whitespace and the comments are removed, nothing is minified. requires a version that supports `mode`
 * (2.8.0 or later): an older version ignores it and runs the default minification
 */
const whiteSpaceSettings = { mode: ParseMode.WHITE_SPACE };

/**
 * the white space mode of css-parser with the selectors, the preludes and the values parsed
 * (`ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS`): nothing is validated or
 * minified. requires a version that supports the `PARSE_*` flags (2.8.0 or later)
 */
const whiteSpaceParsedSettings = {
    mode: ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS,
};

const cleanCssInstance = new CleanCSS();
const cssnanoProcessor = postcss([cssnano]);

/**
 * Every entry: { id, url, label, minify(css: string): Promise<string> | string }
 * `id` is used as the bench()/report column key; `label` mirrors the
 * official table's "name - version" formatting.
 */
export const minifiers = [
    // infinite loop bug
    {
        id: "yuku-css",
        url: versions["yuku-css"].url,
        label: `yuku-css - ${versions["yuku-css"].version}`,
        minify: (css) => yukuTransform(css).code,
    },
    {
        id: "lightningcss",
        url: versions.lightningcss.url,
        label: `lightningcss - ${versions.lightningcss.version}`,
        minify: (css) => transform({ filename: "style.css", code: Buffer.from(css), minify: true }).code.toString(),
    },
    {
        id: "css-parser-napi",
        url: versions["css-parser-napi"].url,
        label: `@tbela99/css-parser-napi (fast) - ${versions["css-parser-napi"].version}`,
        minify: (css) =>
            tbelaDevNApiTransform({
                input: Buffer.from(css),
                ...fastSettings,
            }).code,
    },
    {
        id: "css-parser-wasm",
        url: versions["css-parser-wasm"].url,
        label: `@tbela99/css-parser-wasm (fast) - ${versions["css-parser-wasm"].version}`,
        minify: (css) =>
            tbelaDevWasmTransform({
                input: Buffer.from(css),
                ...fastSettings,
            }).code,
    },
    {
        id: "css-parser-napi-ws",
        url: versions["css-parser-napi"].url,
        label: `@tbela99/css-parser-napi (white space) - ${versions["css-parser-napi"].version}`,
        title: `settings: ${JSON.stringify(whiteSpaceSettings)}`,
        minify: (css) =>
            tbelaDevNApiTransform({
                input: Buffer.from(css),
                ...whiteSpaceSettings,
            }).code,
    },
    {
        id: "css-parser-wasm-ws",
        url: versions["css-parser-wasm"].url,
        label: `@tbela99/css-parser-wasm (white space) - ${versions["css-parser-wasm"].version}`,
        title: `settings: ${JSON.stringify(whiteSpaceSettings)}`,
        minify: (css) =>
            tbelaDevWasmTransform({
                input: Buffer.from(css),
                ...whiteSpaceSettings,
            }).code,
    },
    {
        id: "css-parser-napi-wsp",
        url: versions["css-parser-napi"].url,
        label: `@tbela99/css-parser-napi (white space, parsed) - ${versions["css-parser-napi"].version}`,
        title: `settings: ${JSON.stringify(whiteSpaceParsedSettings)}`,
        minify: (css) =>
            tbelaDevNApiTransform({
                input: Buffer.from(css),
                ...whiteSpaceParsedSettings,
            }).code,
    },
    {
        id: "css-parser-wasm-wsp",
        url: versions["css-parser-wasm"].url,
        label: `@tbela99/css-parser-wasm (white space, parsed) - ${versions["css-parser-wasm"].version}`,
        title: `settings: ${JSON.stringify(whiteSpaceParsedSettings)}`,
        minify: (css) =>
            tbelaDevWasmTransform({
                input: Buffer.from(css),
                ...whiteSpaceParsedSettings,
            }).code,
    },
    {
        id: "esbuild",
        url: versions.esbuild.url,
        label: `esbuild - ${versions.esbuild.version}`,
        minify: async (css) => (await esbuild.transform(css, { loader: "css", minify: true })).code,
    },
    {
        id: "css-tree",
        url: versions["css-tree"].url,
        label: `css-tree - ${versions["css-tree"].version}`,
        // css-tree has no dedicated minifier API; parse+generate already
        // drops whitespace/comments, which is how the official benchmark
        // treats it too (no property-level optimization, just compact output).
        minify: (css) => csstree.generate(csstree.parse(css)),
    },
    {
        id: "css-parser-napi2",
        url: versions["css-parser-napi"].url,
        label: `@tbela99/css-parser-napi - ${versions["css-parser-napi"].version}`,
        minify: (css) => tbelaDevNApiTransform({ input: Buffer.from(css) }).code,
    },
    {
        id: "stacksjs/ts-css",
        url: versions["stacksjs/ts-css"].url,
        label: `@stacksjs/ts-css - ${versions["stacksjs/ts-css"].version}`,
        minify: (css) => minify(css).css,
    },
    {
        id: "css-parser-dev-speed",
        url: versions["css-parser-dev"].url,
        label: `@tbela99/css-parser-dev (fast) - ${versions["css-parser-dev"].version}`,
        title: `settings: ${JSON.stringify(fastSettings)}`,
        minify: (css) =>
            tbelaDevTransform({
                input: Buffer.from(css),
                ...fastSettings,
            }).code,
    },
    {
        id: "css-parser-dev-ws",
        url: versions["css-parser-dev"].url,
        label: `@tbela99/css-parser-dev (white space) - ${versions["css-parser-dev"].version}`,
        title: `settings: ${JSON.stringify(whiteSpaceSettings)}`,
        minify: (css) =>
            tbelaDevTransform({
                input: Buffer.from(css),
                ...whiteSpaceSettings,
            }).code,
    },
    {
        id: "css-parser-dev-wsp",
        url: versions["css-parser-dev"].url,
        label: `@tbela99/css-parser-dev (white space, parsed) - ${versions["css-parser-dev"].version}`,
        title: `settings: ${JSON.stringify(whiteSpaceParsedSettings)}`,
        minify: (css) =>
            tbelaDevTransform({
                input: Buffer.from(css),
                ...whiteSpaceParsedSettings,
            }).code,
    },
    {
        id: "css-parser-dev",
        url: versions["css-parser-dev"].url,
        label: `@tbela99/css-parser-dev - ${versions["css-parser-dev"].version}`,
        minify: (css) => tbelaDevTransform({ input: Buffer.from(css) }).code,
    },
    {
        id: "css-parser-wasm2",
        url: versions["css-parser-wasm"].url,
        label: `@tbela99/css-parser-wasm  - ${versions["css-parser-wasm"].version}`,
        minify: (css) => tbelaDevWasmTransform({ input: Buffer.from(css) }).code,
    },
    {
        id: "csso",
        url: versions.csso.url,
        label: `csso - ${versions.csso.version}`,
        minify: (css) => csso.minify(css).css,
    },
    {
        id: "clean-css",
        url: versions["clean-css"].url,
        label: `clean-css - ${versions["clean-css"].version}`,
        minify: (css) => cleanCssInstance.minify(css).styles,
    },
    {
        id: "cssnano",
        url: versions.cssnano.url,
        label: `cssnano - ${versions.cssnano.version}`,
        minify: async (css) => (await cssnanoProcessor.process(css, { from: undefined })).css,
    },
];
