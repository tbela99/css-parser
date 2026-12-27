/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { EnumToken } from '../ast/types.js';
import { dirname } from '../fs/resolve.js';
import { ResponseType } from '../types.js';

/**
 * true if an input source map is the path or the url of a `.map` file
 * @param map
 * @private
 */
function isSourceMapFile(map) {
    return typeof map === "string" && map.endsWith(".map") && !map.startsWith("data:");
}
/**
 * the url of the source map of the css: the comment that ends the stylesheet. null when there is none
 * @param arena
 * @param ast the stylesheet
 * @private
 */
function sourceMappingUrl(arena, ast) {
    const token = arena.lastChild[ast];
    return token !== 0 &&
        arena.dataTypes[token] === EnumToken.CommentTokenType &&
        arena.startsWith(token, "val", "/*# sourceMappingURL=")
        ? arena.resolveString(arena.stringValue[token]).slice(21, -2).trim()
        : null;
}
/**
 * load the file of the input source map of {@link transform}, the other source maps are read by `render()`:
 *
 * - `inputSourceMap: "style.css.map"`: the path is relative to the working directory
 * - the comment that ends the css, `sourceMappingURL=style.css.map`: the url is relative to the css
 *
 * an error is logged, the css is rendered without the file
 * @param result
 * @param options
 * @returns the source map, null when there is no file to load
 * @private
 */
async function loadInputSourceMap(result, options) {
    let url;
    let directory = options.cwd;
    if (!options.sourcemap) {
        return null;
    }
    if (isSourceMapFile(options.inputSourceMap)) {
        url = options.inputSourceMap;
    }
    else {
        url = options.inputSourceMap == null ? sourceMappingUrl(result.arena, result.ast) : null;
        if (!isSourceMapFile(url)) {
            return null;
        }
        if (options.src) {
            directory = dirname(options.src);
        }
    }
    try {
        // a custom loader may return the text of the file
        return (await options.load(options.resolve(url, directory).absolute, ".", ResponseType.JSON));
    }
    catch (error) {
        console.error({ error });
        return null;
    }
}
/**
 * parse result
 * @param result
 * @param options
 * @returns
 * @private
 */
function parseResult(result, options) {
    if (options.module) {
        const { revMapping, ...res } = result;
        return res;
    }
    return result;
}
/**
 * throw an error when an option of a synchronous function is a promise or an asynchronous function
 *
 * @param options
 * @param prefix
 * @private
 */
function validateSyncArguments(options, prefix = "options.") {
    const args = Object.entries(options);
    let i;
    for (i = 0; i < args.length; i++) {
        const [key, value] = args[i];
        if (value instanceof Promise ||
            (typeof value === "function" && Object.getPrototypeOf(value).constructor.name === "AsyncFunction")) {
            throw new Error(`[${prefix + key}]: Async functions are not supported in sync mode. Use parse() or transform() instead.`);
        }
        if (value != null &&
            typeof value === "object" &&
            // the plain objects (visitors, ...) and the arrays: the class instances (arenas, source files, maps, typed
            // arrays, ...) are not traversed
            (Array.isArray(value) ||
                Object.getPrototypeOf(value) === Object.prototype ||
                Object.getPrototypeOf(value) === null)) {
            validateSyncArguments(value, prefix + key + ".");
        }
    }
}

export { isSourceMapFile, loadInputSourceMap, parseResult, sourceMappingUrl, validateSyncArguments };
