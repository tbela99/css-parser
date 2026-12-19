// parse, minify and render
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
        "transformSync()": () => use(transformSync(css), (result) => result.write.length),
        "transformSync(), fast mode": () => use(transformSync(css, { fastMode: true }), (result) => result.write.length),
        "render()": () => render(arena, ast, { minify: true }).write.length,
    };
}
