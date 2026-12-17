/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.6.0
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
 * the url of the source map of the css: the comment that ends it. null when there is none, or when the source map is set
 * @param result
 * @param options
 * @private
 */
function sourceMappingUrl(result, options) {
    if (!options.sourcemap ||
        (options.inputSourceMap != null && !isSourceMapFile(options.inputSourceMap)) ||
        options.source.getInputSourceMap() != null) {
        return null;
    }
    const arena = result.arena;
    const token = arena.lastChild[result.ast];
    return token !== 0 &&
        arena.dataTypes[token] === EnumToken.CommentTokenType &&
        arena.startsWith(token, "val", "/*# sourceMappingURL=")
        ? arena.resolveString(arena.stringValue[token]).slice(21, -2).trim()
        : null;
}
/**
 * load the file of the input source map:
 *
 * - `inputSourceMap: "style.css.map"`: the path is relative to the working directory
 * - the comment that ends the css, `sourceMappingURL=style.css.map`: the url is relative to the css
 *
 * an error is logged, the css is rendered without the file
 * @param result
 * @param options
 * @private
 */
async function loadInputSourceMap(result, options) {
    let url;
    let directory = options.cwd;
    if (options.sourcemap && isSourceMapFile(options.inputSourceMap)) {
        url = options.inputSourceMap;
    }
    else {
        url = sourceMappingUrl(result, options);
        if (!isSourceMapFile(url)) {
            return;
        }
        if (options.src) {
            directory = dirname(options.src);
        }
    }
    try {
        const map = await options.load(options.resolve(url, directory).absolute, ".", ResponseType.JSON);
        // a custom loader may return the text of the file
        options.source.setInputSourceMap(map);
    }
    catch (error) {
        console.error({ error });
    }
}
/**
 * parse result. process input sourcemap
 * @param result
 * @param options
 * @returns
 * @private
 */
function parseResult(result, options) {
    // the path of a file is ignored by the synchronous functions, see loadInputSourceMap()
    if (options.sourcemap &&
        options.inputSourceMap != null &&
        !isSourceMapFile(options.inputSourceMap) &&
        options.source.getInputSourceMap() == null) {
        options.source.setInputSourceMap(options.inputSourceMap);
    }
    const url = sourceMappingUrl(result, options);
    // a source map file is loaded by the asynchronous functions, see loadInputSourceMap()
    if (url?.startsWith("data:")) {
        options.source.setInputSourceMap(url);
    }
    if (options.module) {
        const { revMapping, ...res } = result;
        return res;
    }
    return result;
}
/**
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

export { loadInputSourceMap, parseResult, validateSyncArguments };
