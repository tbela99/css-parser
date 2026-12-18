// parseSync() with visitors: the cost of the visitors is the difference with the first case
export const title = "Visitors (parseSync)";

export function cases({ parseSync, EnumToken }, css) {
    let calls = 0;
    const run = (visitor) => () => {
        calls = 0;
        // the memory of the rust arenas is released now: the garbage collector does not release it in a synchronous loop
        parseSync(css, { visitor }).arena.dispose?.();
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
