// parse, minify and render
import { ParseMode } from "@tbela99/css-parser";

export const title = "Parse, transform and render";

/**
 * read a value of a result and release its arena: the garbage collector does not release the memory of the rust arenas in a
 * synchronous loop
 * @param result
 * @param read
 */
function use(result, read) {
    const value = read(result);

    result.arena?.dispose?.();
    return value;
}

export function cases({ parseSync, transformSync, render }, css) {
    const { arena, ast } = parseSync(css);

    return {
        "parseSync()": () => use(parseSync(css), (result) => result.stats.nodesCount),
        "parseSync(), white space mode": () => use(parseSync(css, { mode: ParseMode.WHITE_SPACE }), (result) => result.stats.nodesCount),
        "transformSync()": () => use(transformSync(css), (result) => result.write.length),
        "transformSync(), fast mode": () => use(transformSync(css, { mode: ParseMode.FAST }), (result) => result.write.length),
        "transformSync(), white space mode": () => use(transformSync(css, { mode: ParseMode.WHITE_SPACE }), (result) => result.write.length),
        "transformSync(), white space mode, parsed": () =>
            use(
                transformSync(css, {
                    mode: ParseMode.WHITE_SPACE | ParseMode.PARSE_VALUES | ParseMode.PARSE_PRELUDES_AND_SELECTORS,
                }),
                (result) => result.write.length,
            ),
        "render()": () => render(arena, ast, { minify: true }).write.length,
    };
}
