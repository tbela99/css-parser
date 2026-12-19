// arena.walk() and arena.walkValues(), without and with javascript filters
export const title = "Walkers";

/**
 * exhaust a walker
 * @param walker
 * @returns the number of nodes
 */
function count(walker) {
    let result = 0;

    for (const id of walker) {
        result += id > 0 ? 1 : 0;
    }

    return result;
}

export function cases({ parseSync, EnumToken, WalkerOptionEnum }, css) {
    const { arena, ast } = parseSync(css);
    const declarations = [];

    for (const id of arena.walk(ast)) {
        if (arena.getType(id) === EnumToken.DeclarationNodeType) {
            declarations.push(id);
        }
    }

    const values = (options) => {
        let result = 0;

        for (const id of declarations) {
            result += count(arena.walkValues(id, options));
        }

        return result;
    };

    return {
        "walk()": () => count(arena.walk(ast)),
        "walk(), read the type of the nodes": () => {
            let result = 0;

            for (const id of arena.walk(ast)) {
                result += arena.getType(id) === EnumToken.RuleNodeType ? 1 : 0;
            }

            return result;
        },
        "walk({attributes: true})": () => count(arena.walk(ast, { attributes: true })),
        "walk(), empty filter": () => count(arena.walk(ast, () => null)),
        "walk(), filter that ignores the declarations": () =>
            count(
                arena.walk(ast, (arena, id) =>
                    arena.getType(id) === EnumToken.DeclarationNodeType ? WalkerOptionEnum.Ignore : null,
                ),
            ),
        "walkValues() of every declaration": () => values(),
        "walkValues() of every declaration, empty filter": () => values(() => null),
        "walkValues() of every declaration, type filter": () =>
            values({ type: EnumToken.ColorTokenType, fn: () => null }),
    };
}
