// arena.walk() and arena.walkValues(), without and with javascript filters
import { ParseMode } from "@tbela99/css-parser";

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

    // a parse for each run: the walkers that change the nodes change the arena
    const modify = (fn, options) => () => {
        const { arena, ast } = parseSync(css, options);
        let result = 0;

        for (const id of arena.walk(ast)) {
            result += fn(arena, id);
        }

        arena.dispose?.();
        return result;
    };

    // the parse without a walk, in each mode: the time a walk adds to the parse is the difference with it
    const parse = (options) => () => {
        const { arena, stats } = parseSync(css, options);

        arena.dispose?.();
        return stats.nodesCount;
    };

    // the cases that parse: in the default mode, then in fast mode, then in white space mode
    const parsed = {
        "parseSync(), walk()": () => 1,
        "parseSync(), walk(), compare the names (stringEquals)": (arena, id) =>
            arena.getType(id) === EnumToken.DeclarationNodeType && arena.stringEquals(arena.name[id], "color") ? 1 : 0,
        "parseSync(), walk(), rename color (setNameString)": (arena, id) => {
            if (arena.getType(id) === EnumToken.DeclarationNodeType && arena.stringEquals(arena.name[id], "color")) {
                arena.setNameString(id, "background-color");
                return 1;
            }

            return 0;
        },
        "parseSync(), walk(), rename color (toObject().nam)": (arena, id) => {
            if (arena.getType(id) === EnumToken.DeclarationNodeType) {
                const node = arena.toObject(id);

                if (node.nam === "color") {
                    node.nam = "background-color";
                    return 1;
                }
            }

            return 0;
        },
    };

    return {
        "walk()": () => count(arena.walk(ast)),
        "parseSync()": parse(),
        "parseSync(), fast mode": parse({ mode: ParseMode.FAST }),
        "parseSync(), white space mode": parse({ mode: ParseMode.WHITE_SPACE }),
        ...Object.fromEntries(
            Object.entries(parsed).flatMap(([name, fn]) => [
                [name, modify(fn)],
                [`${name}, fast mode`, modify(fn, { mode: ParseMode.FAST })],
                [`${name}, white space mode`, modify(fn, { mode: ParseMode.WHITE_SPACE })],
            ]),
        ),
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
