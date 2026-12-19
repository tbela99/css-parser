// arena.toObject(): a view of a node, its properties are read from the arena. arena.toPlainObject(): a copy
export const title = "Object views and plain objects";

export function cases({ parseSync, EnumToken }, css) {
    const { arena, ast } = parseSync(css);
    const declarations = [];
    const rules = [];

    for (const id of arena.walk(ast)) {
        if (arena.getType(id) === EnumToken.DeclarationNodeType) {
            declarations.push(id);
        } else if (arena.getType(id) === EnumToken.RuleNodeType) {
            rules.push(id);
        }
    }

    return {
        "toObject(), read the name of every declaration": () =>
            declarations.reduce((length, id) => length + arena.toObject(id).nam.length, 0),
        "toObject(), read the selector of every rule": () =>
            rules.reduce((length, id) => length + arena.toObject(id).sel.length, 0),
        "toPlainObject() of every declaration": () =>
            declarations.reduce((length, id) => length + arena.toPlainObject(id).val.length, 0),
        "toPlainObject() of every rule": () =>
            rules.reduce((length, id) => length + arena.toPlainObject(id).chi.length, 0),
        "toPlainObject() of the stylesheet": () => arena.toPlainObject(ast).chi.length,
    };
}
