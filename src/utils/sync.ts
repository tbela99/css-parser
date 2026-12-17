import type {
    ParseResult,
    ParserOptions,
    SourceMapObject
} from "../@types/index.d.ts";
import { EnumToken } from "../ast/types.ts";
import { AstArena } from "../ast/arena.ts";
import { dirname } from "../fs/resolve.ts";
import { ResponseType } from "../types.ts";

/**
 * true if an input source map is the path or the url of a `.map` file
 * @param map
 * @private
 */
function isSourceMapFile(map: SourceMapObject | string | null | undefined): map is string {
    return typeof map === "string" && map.endsWith(".map") && !map.startsWith("data:");
}

/**
 * the url of the source map of the css: the comment that ends it. null when there is none, or when the source map is set
 * @param result
 * @param options
 * @private
 */
function sourceMappingUrl(result: ParseResult, options: ParserOptions): string | null {
    if (
        !options.sourcemap ||
        (options.inputSourceMap != null && !isSourceMapFile(options.inputSourceMap)) ||
        options.source!.getInputSourceMap() != null
    ) {
        return null;
    }

    const arena: AstArena = result.arena;
    const token: number = arena.lastChild[result.ast];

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
export async function loadInputSourceMap(result: ParseResult, options: ParserOptions): Promise<void> {
    let url: string | null;
    let directory: string = options.cwd as string;

    if (options.sourcemap && isSourceMapFile(options.inputSourceMap)) {
        url = options.inputSourceMap;
    } else {
        url = sourceMappingUrl(result, options);

        if (!isSourceMapFile(url)) {
            return;
        }

        if (options.src) {
            directory = dirname(options.src as string);
        }
    }

    try {
        const map = await options.load!(options.resolve!(url, directory).absolute, ".", ResponseType.JSON);

        // a custom loader may return the text of the file
        options.source!.setInputSourceMap(map as unknown as SourceMapObject | string);
    } catch (error) {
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
export function parseResult(result: ParseResult, options: ParserOptions): ParseResult {
    // the path of a file is ignored by the synchronous functions, see loadInputSourceMap()
    if (
        options.sourcemap &&
        options.inputSourceMap != null &&
        !isSourceMapFile(options.inputSourceMap) &&
        options.source!.getInputSourceMap() == null
    ) {
        options.source!.setInputSourceMap(options.inputSourceMap);
    }

    const url: string | null = sourceMappingUrl(result, options);

    // a source map file is loaded by the asynchronous functions, see loadInputSourceMap()
    if (url?.startsWith("data:")) {
        options.source!.setInputSourceMap(url);
    }

    if (options.module) {
        const { revMapping, ...res } = result;
        return res as ParseResult;
    }

    return result;
}

/**
 *
 * @param options
 * @param prefix
 * @private
 */
export function validateSyncArguments(options: object, prefix: string = "options."): void {
    const args = Object.entries(options);

    let i: number;

    for (i = 0; i < args.length; i++) {
        const [key, value] = args[i];

        if (
            value instanceof Promise ||
            (typeof value === "function" && Object.getPrototypeOf(value).constructor.name === "AsyncFunction")
        ) {
            throw new Error(
                `[${prefix + key}]: Async functions are not supported in sync mode. Use parse() or transform() instead.`,
            );
        }

        if (
            value != null &&
            typeof value === "object" &&
            // the plain objects (visitors, ...) and the arrays: the class instances (arenas, source files, maps, typed
            // arrays, ...) are not traversed
            (Array.isArray(value) ||
                Object.getPrototypeOf(value) === Object.prototype ||
                Object.getPrototypeOf(value) === null)
        ) {
            validateSyncArguments(value, prefix + key + ".");
        }
    }
}
