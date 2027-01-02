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

    // the arena of each mode, parsed once: the walks are measured, not the parse. the default mode is the arena of the
    // other cases
    const arenas = {
        "": { arena, ast },
        ", fast mode": parseSync(css, { mode: ParseMode.FAST }),
    };

    // the renames change the arena: `color` is renamed to a name the css does not use, then back, one call after the
    // other. a call renames the same declarations either way, the other cases do not read the names
    const renamed = new Map();
    const rename = (arena) => {
        const from = renamed.get(arena) ? "renamed-color" : "color";

        return { from, to: from === "color" ? "renamed-color" : "color" };
    };
    const walk = ({ arena, ast }, fn) => () => {
        const names = rename(arena);
        let result = 0;

        for (const id of arena.walk(ast)) {
            result += fn(arena, id, names);
        }

        renamed.set(arena, names.from === "color");
        return result;
    };

    // the walks of each mode: in the default mode, then in fast mode. white space mode is not measured: its values are raw
    const walks = {
        "walk()": () => 1,
        "walk(), compare the names (stringEquals)": (arena, id) =>
            arena.getType(id) === EnumToken.DeclarationNodeType && arena.stringEquals(arena.name[id], "color") ? 1 : 0,
        "walk(), rename color (setNameString)": (arena, id, { from, to }) => {
            if (arena.getType(id) === EnumToken.DeclarationNodeType && arena.stringEquals(arena.name[id], from)) {
                arena.setNameString(id, to);
                return 1;
            }

            return 0;
        },
        "walk(), rename color (toObject().nam)": (arena, id, { from, to }) => {
            if (arena.getType(id) === EnumToken.DeclarationNodeType) {
                const node = arena.toObject(id);

                if (node.nam === from) {
                    node.nam = to;
                    return 1;
                }
            }

            return 0;
        },
    };

    return {
        ...Object.fromEntries(
            Object.entries(walks).flatMap(([name, fn]) =>
                Object.entries(arenas).map(([suffix, parsed]) => [`${name}${suffix}`, walk(parsed, fn)]),
            ),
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
