// parseSync() with visitors, in the default mode, in fast mode and in white space mode: the cost of the visitors is the
// difference with the first case of the mode. in white space mode, a visitor of the nodes reads the raw nodes, a visitor of
// the tokens parses the values
import { ParseMode } from "@tbela99/css-parser";

export const title = "Visitors (parseSync)";

export function cases(library, css) {
    const fast = modeCases(library, css, { mode: ParseMode.FAST });
    const whiteSpace = modeCases(library, css, { mode: ParseMode.WHITE_SPACE });

    // each case in the default mode, then in fast mode, then in white space mode
    return Object.fromEntries(
        Object.entries(modeCases(library, css, {})).flatMap(([name, fn]) => [
            [name, fn],
            [`${name}, fast mode`, fast[name]],
            [`${name}, white space mode`, whiteSpace[name]],
        ]),
    );
}

/**
 * the cases of a parse mode
 * @param library
 * @param css
 * @param options the options of the parse
 */
function modeCases({ parseSync, parseDeclarations, EnumToken }, css, options) {
    let calls = 0;
    const run = (visitor) => () => {
        calls = 0;
        // the memory of the rust arenas is released now: the garbage collector does not release it in a synchronous loop
        parseSync(css, { ...options, visitor }).arena.dispose?.();
        return calls;
    };

    return {
        "no visitor": run(null),
        "Declaration, empty handler": run({ Declaration: () => void calls++ }),
        "Declaration, handler of one property": run({ Declaration: { color: () => void calls++ } }),
        "Declaration, read the name": run({
            Declaration: (arena, id) => {
                calls += arena.getName(id) === "color" ? 1 : 0;
            },
        }),
        "Declaration, compare the name (stringEquals)": run({
            Declaration: (arena, id) => {
                calls += arena.stringEquals(arena.name[id], "color") ? 1 : 0;
            },
        }),
        "Declaration, rename color (setNameString)": run({
            Declaration: (arena, id) => {
                if (arena.stringEquals(arena.name[id], "color")) {
                    arena.setNameString(id, "background-color");
                    calls++;
                }
            },
        }),
        "Declaration, rename color (toObject().nam)": run({
            Declaration: (arena, id) => {
                const node = arena.toObject(id);

                if (node.nam === "color") {
                    node.nam = "background-color";
                    calls++;
                }
            },
        }),
        "Declaration, insert after color (createDeclaration)": run({
            Declaration: {
                color: (arena, id) => {
                    calls++;
                    return [id, arena.createDeclaration(EnumToken.DeclarationNodeType, "width", [
                        arena.createToken(EnumToken.LengthTokenType, 3, "px"),
                    ], null, null)];
                },
            },
        }),
        "Declaration, remove color (return [])": run({
            Declaration: {
                color: () => {
                    calls++;
                    return [];
                },
            },
        }),
        "Rule, append a declaration (parseDeclarations)": run({
            Rule: (arena, id) => {
                calls++;
                arena.appendChildren(id, ...parseDeclarations(arena, "width: 3px").nodes);
            },
        }),
        "Rule, append a declaration (copy a parsed template)": (() => {
            // the template is parsed once, before the runs, in its own arena: the runs copy it into the arena of the
            // parse, the parse of the template is not measured
            const source = parseSync("", options).arena;
            const template = parseDeclarations(source, "width: 3px").nodes;

            return run({
                Rule: (arena, id) => {
                    calls++;
                    arena.appendChildren(id, ...template.map((node) => arena.import(source, node, true)));
                },
            });
        })(),
        "Declaration, update the flags": run({
            Declaration: (arena, id) => {
                arena.setFlags(id, arena.getFlags(id));
                calls++;
            },
        }),
        "Declaration, return the node": run({
            Declaration: (arena, id) => {
                calls++;
                return id;
            },
        }),
        "Rule, read the selector": run({
            Rule: (arena, id) => {
                calls += arena.getSelector(id).length;
            },
        }),
        "ColorTokenType, empty handler": run({ ColorTokenType: () => void calls++ }),
        "All, every node and token": run({ All: () => void calls++ }),
        // a function named visitor: the same handlers as All
        "function visitor(), every node and token": run(function visitor() {
            calls++;
        }),
        "Value, every token of the values": run({ Value: () => void calls++ }),
        "AtRule, replace a node": run({
            AtRule: (arena, id) => {
                calls++;
                return arena.getType(id) === EnumToken.AtRuleNodeType ? [id] : null;
            },
        }),
    };
}
