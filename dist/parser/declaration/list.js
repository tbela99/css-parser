/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.3.3
	License: MIT
 */
import { PropertySet } from './set.js';
import { getConfig } from '../utils/config.js';
import { PropertyMap } from './map.js';
import { EnumToken, EnumAstNodeStatus } from '../../ast/types.js';
import { getParsedSyntax } from '../../validation/config.js';
import { ValidationSyntaxGroupEnum } from '../../validation/parser/typedef.js';
import { isValidDeclarationValue } from '../../validation/match.js';
import { equalsIgnoreCase, lowercase } from '../utils/text.js';
import { StructuralMemo } from '../../ast/cache.js';
import { parseString } from '../parse.js';

const config = getConfig();
/**
 * the groups of declarations closed by a property, by property name: the property sets or resets a longhand of the
 * group, see {@link PropertyList.close}
 */
const closedBy = new Map();
for (const [group, properties] of Object.entries(config.overrides)) {
    for (const property of properties) {
        closedBy.set(property, [...(closedBy.get(property) ?? []), group]);
    }
}
/**
 * the keys of the groups of `!important` declarations, by group: `!` followed by the group. the groups are the names
 * of the configuration: the keys are created once
 */
const importantKeys = new Map();
/**
 * the key of the group of the `!important` declarations of a group
 * @param group
 */
function importantKey(group) {
    let key = importantKeys.get(group);
    if (key === undefined) {
        key = "!" + group;
        importantKeys.set(group, key);
    }
    return key;
}
/**
 * CSS-wide keywords
 */
const cssWideKeywords = new Set(["inherit", "initial", "unset", "revert", "revert-layer"]);
/**
 * true if the value of a declaration is a CSS-wide keyword
 * @param arena
 * @param declaration
 */
function isCssWideKeyword(arena, declaration) {
    let token = arena.firstToken[declaration];
    while (token !== 0 && arena.dataTypes[token] === EnumToken.WhitespaceTokenType) {
        token = arena.nextSibling[token];
    }
    return (token !== 0 &&
        arena.dataTypes[token] === EnumToken.IdenTokenType &&
        arena.stringFlag(arena.stringValue[token], 3 /* StringFlag.CssWideKeyword */, (value) => cssWideKeywords.has(lowercase(value))));
}
/**
 * Results shared by the property lists of a minification, valid for the arena they were computed for:
 * - the keys of the declarations that are not merged by name (invalid declarations, custom properties, comments, ...):
 *   identical declarations have the same key
 * - the tokens of the default values of the shorthand properties: each value is parsed once, the tokens are cloned
 *
 * @internal
 */
class DeclarationMemo {
    /**
     * An instance is kept alive: the hidden class of the instances would otherwise be collected by a full garbage
     * collection when no instance is alive, and the optimized code that depends on it discarded (deoptimized)
     */
    static shape = new DeclarationMemo();
    /**
     * key by structure. same equality as the structural signature: 0 and -0 are equal
     */
    keys = new StructuralMemo(true);
    /**
     * parsed values: detached tokens that are cloned, never attached to the tree
     */
    parsed = new Map();
    /**
     * the groups closed by a property, by string id of the property name, see {@link DeclarationMemo.closedBy}
     */
    groups = new Map();
    /**
     * the groups of declarations closed by the property of a declaration, see {@link PropertyList.close}. the name is
     * lowercased once by string: the lookup of the next declarations with the same name is a lookup by id
     * @param arena
     * @param declaration
     */
    closedBy(arena, declaration) {
        const id = arena.name[declaration];
        let groups = this.groups.get(id);
        if (groups === undefined) {
            groups = closedBy.get(lowercase(arena.resolveString(id))) ?? null;
            this.groups.set(id, groups);
        }
        return groups ?? undefined;
    }
    /**
     * the parsed tokens of a value, shared: they are compared, never attached to the tree or modified, see
     * {@link DeclarationMemo.parse}
     * @param arena
     * @param value
     */
    template(arena, value) {
        let template = this.parsed.get(value);
        if (template === undefined) {
            template = parseString(arena, value);
            this.parsed.set(value, template);
        }
        return template;
    }
    /**
     * tokens of a value, see {@link parseString}. the value is parsed once, the tokens are cloned
     * @param arena
     * @param value
     */
    parse(arena, value) {
        const template = this.template(arena, value);
        const tokens = new Array(template.length);
        for (let i = 0; i < template.length; i++) {
            tokens[i] = arena.clone(template[i], true);
        }
        return tokens;
    }
    /**
     * unique key of the structure of a node (type, name, values, tokens and children). identical nodes have the same key
     * @param arena
     * @param node
     */
    key(arena, node) {
        const slot = this.keys.token(arena, node);
        // inlined: this.keys.get(slot)
        let key = this.keys.values[slot];
        if (key === undefined) {
            // not a property name
            key = "\0" + slot;
            // inlined: this.keys.set(slot, key)
            this.keys.values[slot] = key;
        }
        return key;
    }
}
/**
 * true if the value of a declaration contains var(), env() or if()
 * @param arena
 * @param declaration
 */
function hasWildCardFunction(arena, declaration) {
    for (const token of arena.tokens(declaration)) {
        if (arena.dataTypes[token] === EnumToken.WildCardFunctionTokenType ||
            arena.dataTypes[token] === EnumToken.WildCardFunctionTokenDefType) {
            return true;
        }
    }
    return false;
}
/**
 * Represents a list of property declarations, compute shorthand and remove duplicate declarations.
 */
class PropertyList {
    /**
     * options
     */
    options = { removeDuplicateDeclarations: true, computeShorthand: true };
    /**
     * the number of closed groups, by group key, see {@link PropertyList.close}
     */
    generations = null;
    /**
     * a group of `!important` declarations is created
     */
    hasImportant = false;
    /**
     * the groups whose properties are set by an `!important` declaration, see {@link PropertyMap.exact}
     */
    exact = null;
    /**
     * the positions of the closed groups and of the declarations that are not merged, by group key: they are
     * overridden by the declarations of the group that follow them
     */
    previous = null;
    /**
     * declarations, by property name
     * @ignore
     */
    declarations;
    /**
     * arena the declarations are stored in
     */
    arena;
    /**
     * keys shared by the lists that use the same arena
     */
    memo;
    /**
     * syntaxes of the descriptors of the at-rule that contains the declarations: `result` in `@function`. the
     * declarations that are not validated are validated with them
     */
    descriptors;
    /**
     * create an empty declaration list
     * @param arena the arena the declarations are stored in
     * @param options
     * @param memo keys shared by the lists that use the same arena
     * @param descriptors syntaxes of the descriptors of the at-rule that contains the declarations
     */
    constructor(arena, options = {}, memo = null, descriptors = null) {
        this.arena = arena;
        this.options = options;
        this.declarations = new Map();
        this.memo = memo ?? new DeclarationMemo();
        this.descriptors = descriptors;
    }
    /**
     * add a declaration
     * @param declaration node id
     */
    addDeclaration(declaration) {
        let name;
        let syntaxRules = null;
        const arena = this.arena;
        name =
            arena.dataTypes[declaration] !== EnumToken.DeclarationNodeType
                ? null
                : arena.resolveString(arena.name[declaration]);
        // do not compute shorthand for invalid declarations
        if (name == null) {
            this.declarations.set(this.memo.key(arena, declaration), declaration);
            return this;
        }
        // the declaration sets or resets the longhands of groups: the declarations that follow it are not merged with
        // the declarations that precede it. `border-block-end-color: red; border: 0; border-block-end-width: 1px`
        const groups = this.memo.closedBy(arena, declaration);
        if (groups !== undefined) {
            for (const group of groups) {
                this.close(group);
                if (this.hasImportant) {
                    this.close(importantKey(group));
                }
                if (arena.flags[declaration] & EnumAstNodeStatus.ImportantDeclaration) {
                    this.setExact(group);
                }
            }
        }
        // @functiom / result
        if (arena.flags[declaration] & EnumAstNodeStatus.Unknown && equalsIgnoreCase("result", name)) {
            this.declarations.set(name, declaration);
            return this;
        }
        if (arena.flags[declaration] &
            (EnumAstNodeStatus.Invalid | EnumAstNodeStatus.Unknown | EnumAstNodeStatus.ValidationFailed) ||
            equalsIgnoreCase("composes", name) ||
            (typeof this.options.removeDuplicateDeclarations === "string" &&
                this.options.removeDuplicateDeclarations === name) ||
            (Array.isArray(this.options.removeDuplicateDeclarations)
                ? this.options.removeDuplicateDeclarations.includes(name)
                : !this.options.removeDuplicateDeclarations)) {
            const key = this.memo.key(arena, declaration);
            if (this.declarations.has(key)) {
                this.declarations.delete(key);
            }
            this.declarations.set(key, declaration);
            return this;
        }
        if (!this.options.computeShorthand) {
            this.declarations.delete(name);
            this.declarations.set(name, declaration);
            return this;
        }
        if (arena.flags[declaration] & EnumAstNodeStatus.Unvalidated) {
            syntaxRules =
                this.descriptors?.[lowercase(name)] ??
                    getParsedSyntax(ValidationSyntaxGroupEnum.Declarations, lowercase(name));
            if (syntaxRules != null) {
                arena.flags[declaration] |=
                    (isValidDeclarationValue(arena, syntaxRules, declaration, this.options)
                        ? EnumAstNodeStatus.Validated
                        : EnumAstNodeStatus.ValidationFailed) & ~EnumAstNodeStatus.Unvalidated;
            }
        }
        // do not compute shorthand for invalid declarations
        if (!(arena.flags[declaration] & EnumAstNodeStatus.Validated)) {
            this.declarations.set(this.memo.key(arena, declaration), declaration);
            return this;
        }
        let propertyName = name;
        let shortHandType;
        let shorthand = null;
        // the definition of the property in a set (`margin-top`, `border-top-width`), or in a map (`outline-color`)
        const definition = 
        // @ts-ignore
        config.properties[propertyName];
        const mapping = definition === undefined
            // @ts-ignore
            ? config.map[propertyName]
            : undefined;
        if (definition !== undefined) {
            if ("map" in definition) {
                shortHandType = "map";
                shorthand = definition.map;
            }
            else {
                shortHandType = "set";
                shorthand = definition.shorthand;
            }
        }
        else if (mapping !== undefined) {
            shortHandType = "map";
            shorthand = mapping.shorthand;
        }
        else if (propertyName in config.property) {
            shortHandType = "single";
            // @ts-ignore
            shorthand = config.property[propertyName];
        }
        const important = (arena.flags[declaration] & EnumAstNodeStatus.ImportantDeclaration) !== 0;
        // the parent shorthand of a shorthand that is merged into another one: `grid-row` is merged into `grid-area`
        const mapName = mapping?.map !== shorthand ? mapping?.map : undefined;
        // the group of the declaration. the !important declarations are merged together
        const group = typeof mapName === "string" ? mapName : shorthand;
        const base = important ? importantKey(group) : group;
        // the position of the open group
        const key = this.position(base);
        // a declaration that is not !important is overridden by an !important declaration with the same name
        const importantGroup = important || !this.hasImportant ? undefined : this.declarations.get(this.position(importantKey(group)));
        if (importantGroup !== undefined && typeof importantGroup !== "number") {
            if (typeof importantGroup.declarations.get(name) === "number") {
                return this;
            }
        }
        // the declarations of the closed groups and the declarations that are not merged are overridden
        this.override(base, name, name === group);
        // a shorthand of the properties of the group, with the syntax of the shorthand of the group:
        // `border-block-start` in `border-block`
        const side = name !== group &&
            mapping?.shorthand === group &&
            // @ts-ignore
            !(name in (config.map[group]?.properties ?? {}));
        // a CSS-wide keyword, or a shorthand that contains var(), env() or if(), is not merged: the declarations that
        // follow it are not merged with the declarations that precede it.
        // `background: var(--bg); background-clip: text`
        if ((shortHandType === "map" || shortHandType === "set") &&
            (((shorthand === name || side) && hasWildCardFunction(arena, declaration)) ||
                isCssWideKeyword(arena, declaration))) {
            if (name === group) {
                // the shorthand overrides the declarations of the group
                this.declarations.delete(key);
            }
            else {
                this.close(base);
            }
            const memoKey = this.memo.key(arena, declaration);
            this.declarations.delete(memoKey);
            this.declarations.set(memoKey, declaration);
            this.setPrevious(base, memoKey);
            return this;
        }
        if (important && (shortHandType === "map" || shortHandType === "set")) {
            this.hasImportant = true;
            this.setExact(group);
            // merged without !important, see [Symbol.iterator]()
            const tokens = arena
                .tokens(declaration)
                .filter((token) => arena.dataTypes[token] !== EnumToken.ImportantTokenType);
            while (tokens.length > 0 && arena.dataTypes[tokens[tokens.length - 1]] === EnumToken.WhitespaceTokenType) {
                tokens.pop();
            }
            arena.setTokenList(declaration, tokens);
            arena.flags[declaration] &= ~EnumAstNodeStatus.ImportantDeclaration;
        }
        // @ts-ignore
        if (shortHandType === "map") {
            if (!this.declarations.has(key)) {
                // @ts-ignore
                this.declarations.set(key, new PropertyMap(arena, config.map[group], this.memo));
            }
            // an !important declaration sets the properties of the group
            if (!important && this.exact?.has(group)) {
                this.declarations.get(key).exact = true;
            }
            // the omitted properties of a shorthand are not set to their initial value: the group is !important, or a
            // declaration that precedes the group sets its properties, a closed group or a declaration that is not
            // merged (`flex: var(--x); flex-grow: 1; flex-basis: auto` is not `flex: 1 auto`)
            if (important || this.previous?.has(base)) {
                this.declarations.get(key).complete = true;
            }
            // the shorthands merged into the group are added by the group: `grid-row` in `grid-area`
            this.declarations.get(key).add(declaration);
        }
        // @ts-ignore
        else if (shortHandType === "set") {
            if (!this.declarations.has(key)) {
                this.declarations.set(key, 
                // @ts-ignore
                new PropertySet(arena, config.properties[shorthand]));
            }
            // @ts-ignore
            this.declarations.get(key).add(declaration);
        }
        else {
            if (shorthand != null) {
                this.mapValues(declaration, shorthand);
            }
            const existing = this.declarations.get(propertyName);
            // a previous declaration with the same name takes precedence when it is !important and the new one is not
            if (existing != null &&
                typeof existing === "number" &&
                arena.flags[existing] & EnumAstNodeStatus.ImportantDeclaration &&
                (arena.flags[declaration] & EnumAstNodeStatus.ImportantDeclaration) == 0) {
                return this;
            }
            // the declaration that overrides a declaration with the same name takes its place:
            // `color: red; all: unset; color: blue` the last `color` is not moved before `all`
            this.declarations.delete(propertyName);
            this.declarations.set(propertyName, declaration);
        }
        return this;
    }
    /**
     * Normalize the values of a declaration with the mapping of its property: the values are reordered by the patterns
     * of the mapping, the keywords are replaced by their mapped value
     *
     * @param declaration
     * @param mapping
     */
    mapValues(declaration, mapping) {
        let name;
        const arena = this.arena;
        const declarationValues = arena.tokens(declaration);
        let values = declarationValues;
        if (mapping.pattern != null) {
            // match pattern
            for (const patterns of mapping.pattern) {
                const set = new Set(values.filter((v) => arena.dataTypes[v] !== EnumToken.CommentTokenType &&
                    arena.dataTypes[v] !== EnumToken.WhitespaceTokenType));
                const val = [];
                for (const pattern of patterns) {
                    switch (pattern) {
                        case "<length>":
                            for (const v of set) {
                                if (arena.dataTypes[v] === EnumToken.LengthTokenType ||
                                    (arena.dataTypes[v] === EnumToken.NumberTokenType && arena.numericValue[v] === 0)) {
                                    val.push(v);
                                    set.delete(v);
                                }
                            }
                        default: {
                            for (const v of set) {
                                if (arena.dataTypes[v] === EnumToken.IdenTokenType) {
                                    const value = arena.resolveString(arena.stringValue[v]).toLowerCase();
                                    if (value === pattern || new RegExp(`(^|\|)${pattern}(\||$)`).test(value)) {
                                        val.push(v);
                                        set.delete(v);
                                    }
                                }
                            }
                        }
                    }
                }
                if (set.size === 0) {
                    values = val.reduce((acc, curr) => {
                        if (acc.length > 0) {
                            acc.push(arena.createToken(EnumToken.WhitespaceTokenType));
                        }
                        acc.push(curr);
                        return acc;
                    }, []);
                    break;
                }
            }
        }
        for (const val of declarationValues) {
            if (arena.dataTypes[val] === EnumToken.IdenTokenType) {
                name = arena.resolveString(arena.stringValue[val]).toLowerCase();
                if (mapping.mapping[name] != null) {
                    const typ = EnumToken[mapping.mapping[name].typ];
                    arena.resetToken(val, typ, mapping.mapping[name].val);
                }
            }
        }
        if (values !== declarationValues) {
            arena.setTokenList(declaration, values);
        }
    }
    /**
     * iterate over the declarations, the shorthands are expanded into their declarations
     * @returns
     */
    [Symbol.iterator]() {
        const arena = this.arena;
        const entries = this.declarations.entries();
        const iterators = [];
        let iterator = null;
        // the group of !important declarations: the declarations are rendered with !important
        let important = false;
        // @ts-ignore
        return {
            next() {
                while (true) {
                    if (iterator === null) {
                        const entry = entries.next();
                        if (entry.done) {
                            return { value: undefined, done: true };
                        }
                        if (typeof entry.value[1] === "number") {
                            return { value: entry.value[1], done: false };
                        }
                        important = entry.value[0].includes("!");
                        iterator = entry.value[1][Symbol.iterator]();
                    }
                    const value = iterator.next();
                    if (value.done) {
                        iterator = iterators.pop() ?? null;
                    }
                    else if (value.value instanceof PropertySet || value.value instanceof PropertyMap) {
                        // stack of the parent iterators
                        iterators.push(iterator);
                        iterator = value.value[Symbol.iterator]();
                    }
                    else {
                        if (important && !(arena.flags[value.value] & EnumAstNodeStatus.ImportantDeclaration)) {
                            arena.appendToken(value.value, arena.createToken(EnumToken.ImportantTokenType));
                            arena.flags[value.value] |= EnumAstNodeStatus.ImportantDeclaration;
                        }
                        return value;
                    }
                }
            },
        };
    }
    /**
     * an `!important` declaration sets the properties of a group: the group that is not `!important` sets the initial
     * values exactly, see {@link PropertyMap.exact}
     * @param group
     */
    setExact(group) {
        (this.exact ??= new Set()).add(group);
        const value = this.declarations.get(this.position(group));
        if (value instanceof PropertyMap) {
            value.exact = true;
        }
    }
    /**
     * close a group of declarations: the declarations that follow are not merged with the declarations that precede.
     * the declarations of the closed group are still merged together, at their position
     *
     * `border-block-end-color: red; border: 0; border-block-end-width: 1px`: `border-block-end-width` is not moved
     * before `border`, `border` would override it
     * @param key
     */
    close(key) {
        const position = this.position(key);
        const group = this.declarations.get(position);
        if (group === undefined) {
            return;
        }
        if (group instanceof PropertyMap) {
            group.exact = true;
        }
        // the group keeps its position, the declarations that follow are merged into a new group
        (this.generations ??= new Map()).set(key, (this.generations.get(key) ?? 0) + 1);
        this.setPrevious(key, position);
    }
    /**
     * the position of the open group with a key: the key, followed by the number of closed groups with the key
     * @param key
     */
    position(key) {
        const generation = this.generations?.get(key);
        return generation === undefined ? key : key + "\x01" + generation;
    }
    /**
     * save the position of a closed group or of a declaration that is not merged
     * @param key the key of the group
     * @param position
     */
    setPrevious(key, position) {
        this.previous ??= new Map();
        if (!this.previous.has(key)) {
            this.previous.set(key, []);
        }
        this.previous.get(key).push(position);
    }
    /**
     * remove the declarations that are overridden by a declaration of a group: the declarations with the same name, or
     * every declaration when the declaration is the shorthand of the group
     * @param key the key of the group
     * @param name the name of the declaration
     * @param shorthand the declaration is the shorthand of the group
     */
    override(key, name, shorthand) {
        const positions = this.previous?.get(key);
        if (positions === undefined) {
            return;
        }
        for (const position of positions) {
            const value = this.declarations.get(position);
            if (value === undefined) {
                continue;
            }
            if (shorthand || (typeof value === "number" && this.arena.resolveString(this.arena.name[value]) === name)) {
                this.declarations.delete(position);
            }
            else if (typeof value !== "number" && typeof value.declarations.get(name) === "number") {
                value.declarations.delete(name);
            }
        }
        if (shorthand) {
            this.previous.delete(key);
        }
    }
}

export { DeclarationMemo, PropertyList };
