/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.5.0
	License: MIT
 */
import { isWildCardType } from '../../syntax/constants.js';
import { lowercase } from '../utils/text.js';
import { eqToken } from '../utils/eq.js';
import { getConfig } from '../utils/config.js';
import { matchType } from '../utils/type.js';
import { EnumToken } from '../../ast/types.js';
import { renderValue } from '../../printer/render.js';
import { parseString } from '../parse.js';
import { PropertySet } from './set.js';

const propertiesConfig = getConfig();
/**
 * the properties of the pattern and the number of required properties, by configuration: computed once
 */
const mapSettings = new WeakMap();
/**
 * token type of a configuration token
 * @param config
 */
function configType(config) {
    return EnumToken[config.typ];
}
/**
 * create a token from the shorthand configuration
 * @param arena
 * @param config
 */
function configToken(arena, config) {
    if (config == null) {
        return arena.createToken(EnumToken.WhitespaceTokenType);
    }
    return arena.createToken(configType(config), config.val);
}
/**
 * true if the token matches the configuration token
 * @param arena
 * @param token
 * @param config
 */
function matchConfigToken(arena, token, config) {
    return (config != null &&
        arena.dataTypes[token] === configType(config) &&
        (config.val == null || arena.resolveString(arena.stringValue[token]) === config.val));
}
/**
 * map of declarations that can be merged into a single shorthand declaration.
 * declarations are arena node ids
 */
/**
 * true if a required property is missing, or if a property does not have a value for each of the `count` values of the
 * shorthand. the token groups that are a single comment do not count
 * @param arena
 * @param propertiesMapping
 * @param tokens the token groups of each property
 * @param count
 */
function isIncomplete(arena, propertiesMapping, tokens, count) {
    for (const name in propertiesMapping) {
        if (propertiesMapping[name].required && !(name in tokens)) {
            return true;
        }
    }
    for (const name in tokens) {
        let values = 0;
        for (const group of tokens[name]) {
            if (group.length !== 1 || arena.dataTypes[group[0]] !== EnumToken.CommentTokenType) {
                values++;
            }
        }
        if (values !== count) {
            return true;
        }
    }
    return false;
}
class PropertyMap {
    declarations;
    config;
    arena;
    requiredCount;
    pattern;
    /**
     * longhand property name of the matched tokens
     */
    propertyNames = new Map();
    /**
     * the last shorthand declaration, as it is written
     */
    shorthand = 0;
    /**
     * the properties set by the declarations that follow the shorthand
     */
    touched = null;
    /**
     * the declarations as they are written, since the last shorthand
     */
    originals = [];
    /**
     * a declaration is expanded into its longhands: the shorthand, or a side (`border-block-start`)
     */
    expanded = false;
    /**
     * another declaration sets the properties of the shorthand: a declaration that follows it, or an `!important`
     * declaration. the value of the shorthand is not `0` when every value is the initial value (`border: none` is not
     * `border: 0`, which sets `border-width: 0`)
     */
    exact = false;
    /**
     * the shorthand is computed when every property is set: the omitted properties are set to their initial value,
     * another declaration sets them (the shorthand is `!important`, or a declaration that precedes it sets them)
     */
    complete = false;
    /**
     * results shared by the lists of a minification: the default values are parsed once
     */
    memo;
    /**
     * @param arena
     * @param config
     * @param memo results shared by the lists of a minification
     */
    constructor(arena, config, memo = null) {
        this.memo = memo;
        let settings = mapSettings.get(config);
        if (settings === undefined) {
            const pattern = config.pattern.split(" ");
            // the properties of the pattern: the properties of the longhands of the sides are not values of the shorthand
            const values = pattern.map((property) => config.properties[property]);
            settings = {
                pattern,
                requiredCount: values.reduce((acc, curr) => (curr.required ? ++acc : acc), 0) ||
                    values.length,
            };
            mapSettings.set(config, settings);
        }
        // shared by the maps of the configuration: not modified
        this.pattern = settings.pattern;
        this.arena = arena;
        this.requiredCount = settings.requiredCount;
        this.config = config;
        this.declarations = new Map();
    }
    /**
     * the shorthands of the properties that have the syntax of the shorthand, by configuration, see
     * {@link PropertyMap.sides}
     */
    static cache = new WeakMap();
    /**
     * the shorthands of the properties of the shorthand that have no definition, with their longhands: they have the
     * syntax of the shorthand. `border-block-start` is `border-block-start-color`, `border-block-start-style` and
     * `border-block-start-width` in `border-block`. a shorthand with its own definition (`grid-row` in `grid-area`)
     * is merged by its definition
     */
    sides() {
        let sides = PropertyMap.cache.get(this.config);
        if (sides === undefined) {
            sides = new Map();
            for (const [property, definition] of Object.entries(this.config.properties)) {
                const shorthand = definition.shorthand;
                // @ts-ignore
                if (shorthand != null && propertiesConfig.map[shorthand]?.pattern == null) {
                    sides.set(shorthand, [...(sides.get(shorthand) ?? []), property]);
                }
            }
            PropertyMap.cache.set(this.config, sides);
        }
        return sides;
    }
    /**
     *
     * @param declaration
     */
    add(declaration) {
        const arena = this.arena;
        const nam = arena.resolveString(arena.name[declaration]);
        // a shorthand of the properties of this shorthand, with the syntax of this shorthand: border-block-start and
        // border-block-end in border-block, see PropertyMap.sides()
        const longhands = this.sides().get(nam);
        if (longhands !== undefined) {
            const count = this.originals.length;
            // the values of the expanded shorthand are the values of its longhands, the omitted values are the
            // initial values. `border-block-start: 1px` is `border-block-start-width: 1px; border-block-start-style:
            // none; border-block-start-color: currentcolor`
            this.matchTypes(declaration);
            for (const longhand of longhands) {
                // the property of this shorthand that sets the longhand: `border-block-color`
                // @ts-ignore
                const property = propertiesConfig.properties[longhand]?.shorthand ?? longhand;
                const values = [];
                for (const token of arena.tokens(declaration)) {
                    if (this.propertyNames.get(token) === property) {
                        if (values.length > 0) {
                            values.push(arena.createToken(EnumToken.WhitespaceTokenType));
                        }
                        values.push(arena.clone(token, true));
                    }
                }
                this.add(arena.createDeclaration(EnumToken.DeclarationNodeType, longhand, values.length > 0
                    ? values
                    : this.memo == null
                        ? parseString(arena, this.config.properties[property].default[0])
                        : this.memo.parse(arena, this.config.properties[property].default[0]), null, null));
            }
            this.originals.length = count;
            this.originals.push(declaration);
            this.expanded = true;
            return this;
        }
        // a shorthand merged into this shorthand, and its longhands: `grid-row` and `grid-row-start` in `grid-area`
        // @ts-ignore
        const parent = propertiesConfig.map[nam];
        if (parent != null && parent.map === this.config.shorthand && parent.shorthand !== this.config.shorthand) {
            if (!this.declarations.has(parent.shorthand)) {
                this.declarations.set(parent.shorthand, 
                // @ts-ignore
                new PropertyMap(arena, propertiesConfig.map[parent.shorthand], this.memo));
            }
            this.declarations.get(parent.shorthand).add(declaration);
            this.originals.push(declaration);
            return this;
        }
        if (nam === this.config.shorthand) {
            this.shorthand = declaration;
            this.originals = [declaration];
            this.expanded = true;
            this.touched = null;
            this.declarations.clear();
            this.declarations.set(nam, declaration);
            this.matchTypes(declaration);
        }
        else {
            if (this.shorthand !== 0) {
                // @ts-ignore
                (this.touched ??= new Set()).add(propertiesConfig.properties[nam]?.shorthand ?? nam);
            }
            this.originals.push(declaration);
            const separator = this.config.separator ?? null;
            // expand shorthand
            if (this.declarations.has(this.config.shorthand)) {
                const tokens = {};
                const values = [];
                const val = [[]];
                for (const curr of arena.tokens(this.declarations.get(this.config.shorthand))) {
                    if (matchConfigToken(arena, curr, separator)) {
                        val.push([]);
                        continue;
                    }
                    val[val.length - 1].push(curr);
                }
                for (let current = 0; current < val.length; current++) {
                    values.push(...this.pattern.reduce((acc, property) => {
                        // let current: number = 0;
                        const props = this.config.properties[property];
                        for (let i = 0; i < acc.length; i++) {
                            if (arena.dataTypes[acc[i]] === EnumToken.CommentTokenType ||
                                arena.dataTypes[acc[i]] === EnumToken.WhitespaceTokenType) {
                                acc.splice(i, 1);
                                i--;
                                continue;
                            }
                            if (this.propertyNames.get(acc[i]) === property || matchType(arena, acc[i], props)) {
                                if ("prefix" in props && props.previous != null && !(props.previous in tokens)) {
                                    return acc;
                                }
                                if (!(property in tokens)) {
                                    tokens[property] = [[acc[i]]];
                                }
                                else {
                                    if (current === tokens[property].length) {
                                        tokens[property].push([acc[i]]);
                                    }
                                    else {
                                        tokens[property][current].push(arena.createToken(EnumToken.WhitespaceTokenType), acc[i]);
                                    }
                                }
                                acc.splice(i, 1);
                                i--;
                                if ("prefix" in props &&
                                    i >= 0 &&
                                    matchConfigToken(arena, acc[i], props.prefix)) {
                                    acc.splice(i, 1);
                                    i--;
                                }
                                if (props.multiple) {
                                    continue;
                                }
                                return acc;
                            }
                            else {
                                if (property in tokens && tokens[property].length > current) {
                                    return acc;
                                }
                            }
                        }
                        if (property in tokens && tokens[property].length > current) {
                            return acc;
                        }
                        // default
                        if (props.default.length > 0) {
                            // inlined: this.parse(props.default[0])
                            const defaults = this.memo == null
                                ? parseString(this.arena, props.default[0])
                                : this.memo.parse(this.arena, props.default[0]);
                            if (!(property in tokens)) {
                                tokens[property] = [[...defaults]];
                            }
                            else {
                                if (current === tokens[property].length) {
                                    tokens[property].push([]);
                                    for (let i = 0; i < defaults.length; i++) {
                                        tokens[property][current].push(defaults[i]);
                                    }
                                }
                                else {
                                    tokens[property][current].push(arena.createToken(EnumToken.WhitespaceTokenType));
                                    for (let i = 0; i < defaults.length; i++) {
                                        tokens[property][current].push(defaults[i]);
                                    }
                                }
                            }
                        }
                        return acc;
                    }, val[current]));
                }
                if (values.length === 0) {
                    this.declarations = Object.entries(tokens).reduce((acc, curr) => {
                        acc.set(curr[0], arena.createDeclaration(EnumToken.DeclarationNodeType, curr[0], curr[1].reduce((acc, curr) => {
                            if (acc.length > 0) {
                                acc.push(configToken(arena, separator));
                            }
                            for (let i = 0; i < curr.length; i++) {
                                acc.push(this.take(curr[i]));
                            }
                            return acc;
                        }, []), null, null));
                        return acc;
                    }, new Map());
                }
            }
            // @ts-ignore
            const config = propertiesConfig.properties[nam];
            let property = nam;
            if (config != null) {
                property = config.shorthand;
                let value = this.declarations.get(property);
                if (!(value instanceof PropertySet)) {
                    this.declarations.set(property, 
                    // @ts-ignore
                    new PropertySet(arena, propertiesConfig.properties[config.shorthand]));
                    // Token[]
                    if (value != null) {
                        // @ts-ignore
                        this.declarations.get(property).add(value);
                    }
                }
                this.declarations.get(property).add(declaration);
            }
            else {
                this.declarations.set(nam, declaration);
            }
        }
        return this;
    }
    [Symbol.iterator]() {
        // the shorthands merged into this shorthand (`grid-row` in `grid-area`) follow the shorthand that sets their
        // properties
        for (const value of this.declarations.values()) {
            if (value instanceof PropertyMap) {
                value.exact ||= this.exact;
                value.complete ||= this.complete || this.shorthand !== 0;
            }
        }
        if (!this.expanded) {
            return this.computed();
        }
        const arena = this.arena;
        const iterator = this.computed();
        let declarations = [];
        for (let value = iterator.next(); !value.done; value = iterator.next()) {
            declarations.push(value.value);
        }
        // the shorthand
        if (declarations.length === 1 &&
            typeof declarations[0] === "number" &&
            arena.resolveString(arena.name[declarations[0]]) === this.config.shorthand) {
            return declarations[Symbol.iterator]();
        }
        // a shorthand that is not computed from its expanded values is rendered as it is written, followed by the
        // properties set after it: the omitted values of the shorthand are kept (`flex: 1` sets `flex-basis: 0%`,
        // `border` resets `border-image`)
        if (this.shorthand !== 0) {
            declarations = [this.shorthand];
            for (const [property, value] of this.declarations) {
                if (value instanceof PropertyMap) {
                    // @ts-ignore
                    declarations.push(...value);
                }
                else if (this.touched?.has(property)) {
                    // @ts-ignore
                    declarations.push(...(value instanceof PropertySet ? value : [value]));
                }
            }
        }
        const length = (declarations) => declarations.reduce((acc, curr) => acc + renderValue(arena, curr, { minify: true }).length + 1, 0);
        // the shorthands of the sides, when they are shorter: `border-block-start: blue solid 2px;
        // border-block-end: solid 2px`
        const sides = this.sides().size === 0 ? null : this.bySide(declarations);
        if (sides !== null && length(sides) < length(declarations)) {
            declarations = sides;
        }
        // the declarations as they are written, when they are not longer
        return (length(this.originals) <= length(declarations) ? this.originals : declarations)[Symbol.iterator]();
    }
    /**
     * the declarations of the properties of the shorthand rendered with the shorthands of the sides, see
     * {@link PropertyMap.sides}: a side is rendered with its shorthand when every longhand is set, with its longhands
     * otherwise
     * @param declarations the declarations of the properties of the shorthand (`border-block-width: 1px 2px`) or of the
     * longhands of the sides
     * @returns null if a declaration is not a property of the shorthand
     */
    bySide(declarations) {
        const arena = this.arena;
        const values = new Map();
        for (const declaration of declarations) {
            const name = arena.resolveString(arena.name[declaration]);
            const tokens = arena
                .tokens(declaration)
                .filter((token) => arena.dataTypes[token] !== EnumToken.WhitespaceTokenType &&
                arena.dataTypes[token] !== EnumToken.CommentTokenType);
            // @ts-ignore
            const longhands = propertiesConfig.properties[name]?.properties;
            if (this.pattern.includes(name) && longhands != null && tokens.length <= longhands.length) {
                // a value by longhand, the first value sets the longhands that are omitted: `border-block-width: 1px`
                longhands.forEach((longhand, index) => {
                    values.set(longhand, [tokens[index] ?? tokens[0]]);
                });
            }
            else if (name in this.config.properties && !this.pattern.includes(name)) {
                values.set(name, tokens);
            }
            else {
                return null;
            }
        }
        const result = [];
        for (const [side, longhands] of this.sides()) {
            // a value that contains var(), env(), if() or attr() is not a value of the shorthand of the side
            if (!longhands.every((longhand) => values.has(longhand) &&
                values.get(longhand).every((token) => !isWildCardType(arena.dataTypes[token])))) {
                for (const longhand of longhands) {
                    if (values.has(longhand)) {
                        result.push(arena.createDeclaration(EnumToken.DeclarationNodeType, longhand, values.get(longhand).map((token) => arena.take(token)), null, null));
                    }
                }
                continue;
            }
            // the values that are not the initial value
            const tokens = [];
            for (const longhand of longhands) {
                const value = values.get(longhand);
                if (value.length === 1 &&
                    this.config.properties[longhand].default.includes(lowercase(renderValue(arena, value[0], { minify: true })))) {
                    continue;
                }
                for (const token of value) {
                    if (tokens.length > 0) {
                        tokens.push(arena.createToken(EnumToken.WhitespaceTokenType));
                    }
                    tokens.push(arena.take(token));
                }
            }
            result.push(arena.createDeclaration(EnumToken.DeclarationNodeType, side, 
            // every value is the initial value: the exact initial values (`none`)
            tokens.length > 0
                ? tokens
                : parseString(arena, this.config.default.find((value) => value !== "0") ?? "none"), null, null));
        }
        return result;
    }
    /**
     * the value of the shorthand when every value is the initial value
     */
    initial() {
        return this.exact
            ? (this.config.default.find((value) => value !== "0") ?? "")
            : this.config.default[0];
    }
    /**
     * the declarations: the shorthand when the declarations are merged
     */
    computed() {
        const arena = this.arena;
        // not modified
        const propertiesMapping = this.config.properties;
        const patterns = this.pattern;
        let hasMapping = false;
        let iterable;
        let requiredCount = 0;
        let property;
        let isShorthand = true;
        let declarations = this.declarations;
        for (const key of declarations.keys()) {
            if (declarations.has(key) && declarations.get(key) instanceof PropertyMap) {
                hasMapping = true;
                break;
            }
        }
        if (hasMapping) {
            const mapped = {};
            let key;
            for (const value of declarations.values()) {
                if (value instanceof PropertyMap) {
                    for (const [k, v] of value.declarations) {
                        if (k === value.config.shorthand) {
                            const values = arena.tokens(v);
                            for (const [key] of Object.entries(value.config.properties)) {
                                mapped[key] = arena.clone(v);
                                const mappedValues = [];
                                for (let i = 0; i < values.length; i++) {
                                    if (key === value.propertyNames.get(values[i])) {
                                        if (mappedValues.length > 0) {
                                            mappedValues.push(arena.createToken(EnumToken.WhitespaceTokenType));
                                        }
                                        mappedValues.push(value.take(values[i]));
                                    }
                                }
                                if (mappedValues.length === 0) {
                                    mappedValues.push(
                                    // inlined: this.parse((value as PropertyMap).config.properties[key].default[0])
                                    ...(this.memo == null
                                        ? parseString(this.arena, value.config.properties[key].default[0])
                                        : this.memo.parse(this.arena, value.config.properties[key].default[0])));
                                }
                                arena.setTokenList(mapped[key], mappedValues);
                            }
                        }
                        else {
                            mapped[k] = v;
                        }
                    }
                }
                else {
                    // a property set has no name
                    key =
                        value instanceof PropertySet ? "undefined" : arena.resolveString(arena.name[value]);
                    mapped[key] = value;
                }
            }
            // console.error(mapped);
            if (patterns.length === Object.keys(mapped).length) {
                declarations = new Map();
                for (const key of patterns) {
                    if (mapped[key] != null) {
                        declarations.set(key, mapped[key]);
                    }
                }
            }
        }
        for (property of Object.keys(propertiesMapping)) {
            const val = (declarations.get(property));
            // a set that does not set every property is not a value of the shorthand: `border-top-width: 1px` is not
            // merged into `border`
            if (val instanceof PropertySet && !val.isShortHand()) {
                isShorthand = false;
                break;
            }
            if (propertiesMapping[property].required) {
                if (val === undefined) {
                    isShorthand = false;
                    break;
                }
                requiredCount++;
            }
        }
        if (requiredCount === 0) {
            requiredCount = declarations.size;
        }
        // the omitted properties of a shorthand are set to their initial value: the shorthand is not computed when
        // another declaration sets them (an `!important` shorthand overrides the declarations that are not important)
        if (this.complete && this.shorthand === 0 && !patterns.every((pattern) => declarations.has(pattern))) {
            isShorthand = false;
        }
        if (!isShorthand || requiredCount < this.requiredCount) {
            if (isShorthand && declarations.has(this.config.shorthand)) {
                const cache = new Map();
                const removeDefaults = (declaration) => {
                    let i;
                    let t;
                    let map = new Map();
                    let value = [];
                    let values = [];
                    const sep = this.config.separator ?? null;
                    const typ = sep == null ? EnumToken.CommaTokenType : configType(sep);
                    const separator = sep == null ? "," : (sep.val ?? "");
                    this.matchTypes(declaration);
                    values.push(value);
                    const declarationValues = arena.tokens(declaration);
                    for (i = 0; i < declarationValues.length; i++) {
                        t = declarationValues[i];
                        if (!cache.has(t)) {
                            cache.set(t, renderValue(arena, t, { minify: true }));
                        }
                        if (arena.dataTypes[t] === typ && separator === cache.get(t)) {
                            this.removeDefaults(map, value);
                            value = [];
                            values.push(value);
                            map.clear();
                            continue;
                        }
                        value.push(t);
                        const propertyName = this.propertyNames.get(t);
                        if (propertyName != null) {
                            if (!map.has(propertyName)) {
                                map.set(propertyName, { t: [t], value: [cache.get(t)] });
                            }
                            else {
                                const v = map.get(propertyName);
                                v.t.push(t);
                                v.value.push(cache.get(t));
                            }
                        }
                    }
                    this.removeDefaults(map, value);
                    const result = values.reduce((acc, curr) => {
                        if (sep != null && acc.length > 0) {
                            acc.push(configToken(arena, sep));
                        }
                        for (const cr of curr) {
                            if (arena.dataTypes[cr] === EnumToken.WhitespaceTokenType &&
                                acc.length > 0 &&
                                arena.dataTypes[acc[acc.length - 1]] === EnumToken.WhitespaceTokenType) {
                                continue;
                            }
                            acc.push(cr);
                        }
                        return acc;
                    }, []);
                    while (result.length > 0 &&
                        arena.dataTypes[result[result.length - 1]] === EnumToken.WhitespaceTokenType) {
                        result.pop();
                    }
                    while (result.length > 0 && arena.dataTypes[result[0]] === EnumToken.WhitespaceTokenType) {
                        result.shift();
                    }
                    arena.setTokenList(declaration, result);
                    // the values separated by a whitespace are the key of the mapping, whatever whitespace is written:
                    // `grid-template: none/none` is `none / none`, mapped to `none`
                    if (this.config.mapping != null) {
                        const key = arena
                            .tokens(declaration)
                            .filter((t) => arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
                            arena.dataTypes[t] !== EnumToken.CommentTokenType)
                            .map((t) => renderValue(arena, t, { minify: true, removeComments: true }))
                            .join(" ");
                        if (key in this.config.mapping) {
                            arena.setTokenList(declaration, this.memo == null
                                ? parseString(this.arena, this.config.mapping[key])
                                : this.memo.parse(this.arena, this.config.mapping[key]));
                        }
                    }
                    return declaration;
                };
                const values = [...declarations.values()].reduce((acc, curr) => {
                    if (curr instanceof PropertySet || curr instanceof PropertyMap) {
                        for (const declaration of curr) {
                            acc.push(declaration);
                        }
                    }
                    else {
                        acc.push(curr);
                    }
                    return acc;
                }, []);
                let isImportant = false;
                let dec;
                const filtered = [];
                for (const declaration of values) {
                    // the initial values of the shorthand are removed, not the values of the declarations that follow
                    // it. the initial values are kept when they are set exactly: `0` is not the initial value of
                    // `border-width`
                    dec =
                        this.exact || arena.resolveString(arena.name[declaration]) !== this.config.shorthand
                            ? declaration
                            : // the declaration as it is written is kept when other declarations follow it, see
                                // [Symbol.iterator]()
                                removeDefaults(values.length === 1 ? declaration : arena.clone(declaration, true));
                    let empty = true;
                    for (const t of arena.tokens(dec)) {
                        if (arena.dataTypes[t] === EnumToken.ImportantTokenType) {
                            isImportant = true;
                        }
                        else if (arena.dataTypes[t] !== EnumToken.WhitespaceTokenType) {
                            empty = false;
                        }
                    }
                    // every declaration that has a value: `grid-area: 1/2/3/4; grid-row-start: 5`
                    if (!empty) {
                        filtered.push(dec);
                    }
                }
                if (filtered.length === 0 && this.config.default.length > 0) {
                    filtered.push(arena.createDeclaration(EnumToken.DeclarationNodeType, this.config.shorthand, 
                    // inlined: this.parse(this.initial())
                    this.memo == null
                        ? parseString(this.arena, this.initial())
                        : this.memo.parse(this.arena, this.initial()), null, null));
                    if (isImportant) {
                        arena.appendToken(filtered[0], arena.createToken(EnumToken.ImportantTokenType));
                    }
                }
                return (filtered.length > 0 ? filtered : values)[Symbol.iterator]();
            }
            for (const declaration of declarations.values()) {
                if (declaration instanceof PropertySet || declaration instanceof PropertyMap) {
                    continue;
                }
                const nam = arena.resolveString(arena.name[declaration]);
                const config = nam === this.config.shorthand ? this.config : (propertiesMapping[nam] ?? this.config);
                if (!("mapping" in config)) {
                    continue;
                }
                const declarationValues = arena.tokens(declaration);
                // @ts-ignore
                for (const [key, val] of Object.entries(config.mapping)) {
                    // compared, not attached: the tokens are not cloned
                    const keys = this.memo == null ? parseString(this.arena, key) : this.memo.template(this.arena, key);
                    if (keys.length !== declarationValues.length) {
                        continue;
                    }
                    if (keys.every((k, index) => eqToken(arena, k, declarationValues[index]))) {
                        // inlined: this.parse(val as string)
                        arena.setTokenList(declaration, this.memo == null
                            ? parseString(this.arena, val)
                            : this.memo.parse(this.arena, val));
                        break;
                    }
                }
            }
            // @ts-ignore
            iterable = declarations.values();
        }
        else {
            let count = 0;
            let match;
            const separator = this.config.separator ?? null;
            const tokens = {};
            // @ts-ignore
            Object.entries(propertiesMapping).reduce((acc, curr) => {
                if (!declarations.has(curr[0])) {
                    if (curr[1].required) {
                        acc.push(curr[0]);
                    }
                    return acc;
                }
                let current = 0;
                const props = propertiesMapping[curr[0]];
                const properties = (declarations.get(curr[0]));
                for (const declaration of properties instanceof PropertySet ||
                    properties instanceof PropertyMap
                    ? [...properties].flat()
                    : [properties]) {
                    for (const val of arena.tokens(declaration)) {
                        if (matchConfigToken(arena, val, separator)) {
                            current++;
                            if (tokens[curr[0]].length === current) {
                                tokens[curr[0]].push([]);
                            }
                            continue;
                        }
                        const valType = arena.dataTypes[val];
                        if (valType === EnumToken.WhitespaceTokenType || valType === EnumToken.CommentTokenType) {
                            continue;
                        }
                        if (props.multiple &&
                            props.separator != null &&
                            configType(props.separator) === valType &&
                            (valType === EnumToken.CommaTokenType ||
                                props.separator.val === arena.resolveString(arena.stringValue[val]))) {
                            continue;
                        }
                        match = matchType(arena, val, curr[1]);
                        if (isShorthand) {
                            // a property that is not multiple has a single value: the values by side of a set
                            // (`border-width: 1px 2px`) are not a value of `border`
                            isShorthand =
                                match &&
                                    (props.multiple ||
                                        !(properties instanceof PropertySet) ||
                                        !(tokens[curr[0]]?.[current]?.length > 0));
                        }
                        if (this.propertyNames.get(val) === property || match) {
                            if (!(curr[0] in tokens)) {
                                tokens[curr[0]] = [[]];
                            }
                            // is default value
                            tokens[curr[0]][current].push(val);
                        }
                        else {
                            acc.push(curr[0]);
                            break;
                        }
                    }
                }
                if (count === 0) {
                    count = current;
                }
                return acc;
            }, []);
            // grid-template: `<rows> / <columns>` when there are no areas, the track size of each row follows its string
            // otherwise (`'a' 10px 'b' 20px / 1fr`), the line names are kept where they are. the declarations are kept
            // when the rows are not a track size by string
            if (this.config.shorthand === "grid-template" && patterns.length === Object.keys(tokens).length) {
                const areas = tokens[patterns[0]][0];
                const rows = tokens[patterns[1]][0];
                const columns = tokens[patterns[2]][0];
                const keyword = (values, value) => values.length === 1 &&
                    arena.dataTypes[values[0]] === EnumToken.IdenTokenType &&
                    arena.stringEqualsIgnoreCase(arena.stringValue[values[0]], value);
                // the values of a track list separated by a whitespace, like the shorthands computed from their
                // properties: `1fr 2fr`
                const spaced = (values) => values.reduce((acc, curr) => {
                    if (acc.length > 0) {
                        acc.push(arena.createToken(EnumToken.WhitespaceTokenType));
                    }
                    acc.push(curr);
                    return acc;
                }, []);
                const separator = this.config.properties[patterns[2]]?.prefix;
                let result = null;
                if (keyword(areas, "none")) {
                    result =
                        keyword(rows, "none") && keyword(columns, "none")
                            ? [areas[0]]
                            : [...spaced(rows), configToken(arena, separator), ...spaced(columns)];
                }
                else if (areas.every((token) => arena.dataTypes[token] === EnumToken.StringTokenType) &&
                    !keyword(rows, "none")) {
                    const sizes = rows.filter((token) => arena.dataTypes[token] !== EnumToken.LineNamesTokenType);
                    // a track size by string, without repeat(). the strings without a track size are `auto`
                    if (sizes.length <= areas.length &&
                        !sizes.some((token) => lowercase(renderValue(arena, token, { minify: true })).startsWith("repeat("))) {
                        const values = [];
                        let index = 0;
                        for (const token of rows) {
                            if (arena.dataTypes[token] !== EnumToken.LineNamesTokenType) {
                                values.push(areas[index++]);
                            }
                            values.push(token);
                        }
                        // a string and the values that surround it are not separated: `'a'10px[b]'c'`
                        values.push(...areas.slice(index));
                        result = values;
                        if (!keyword(columns, "none")) {
                            result.push(configToken(arena, separator), ...spaced(columns));
                        }
                    }
                }
                if (result !== null) {
                    const declaration = arena.clone(declarations.get(patterns[0]));
                    arena.name[declaration] = arena.internString(this.config.shorthand);
                    arena.setTokenList(declaration, result.map((t) => this.take(t)));
                    return [declaration][Symbol.iterator]();
                }
                isShorthand = false;
            }
            count++;
            if (!isShorthand ||
                isIncomplete(arena, propertiesMapping, tokens, count)) {
                // @ts-ignore
                iterable = declarations.values();
            }
            else if (hasMapping) {
                if (patterns.length === Object.keys(tokens).length) {
                    const declaration = arena.clone(declarations.get(patterns[0]));
                    const declarationValues = arena.tokens(declaration);
                    arena.name[declaration] = arena.internString(this.config.shorthand);
                    for (let i = 0; i < patterns.length; i++) {
                        if (declarationValues.length > 0) {
                            declarationValues.push(configToken(arena, separator));
                        }
                        declarationValues.push(...tokens[patterns[i]].reduce((acc, curr) => {
                            if (acc.length > 0) {
                                acc.push(arena.createToken(EnumToken.WhitespaceTokenType));
                            }
                            acc.push(...curr.reduce((acc, curr) => {
                                if (acc.length > 0) {
                                    acc.push(arena.createToken(EnumToken.WhitespaceTokenType));
                                }
                                acc.push(this.take(curr));
                                return acc;
                            }, []));
                            return acc;
                        }, []));
                    }
                    arena.setTokenList(declaration, declarationValues);
                    return [declaration][Symbol.iterator]();
                }
                iterable = declarations.values();
            }
            else {
                let values = Object.entries(tokens)
                    .reduce((acc, curr) => {
                    const props = propertiesMapping[curr[0]];
                    for (let i = 0; i < curr[1].length; i++) {
                        if (acc.length === i) {
                            acc.push([]);
                        }
                        // if (acc[acc.length - 1].length > 0) {
                        //     acc[acc.length - 1].push(
                        //         // @ts-ignore
                        //         this.config.separator != null  ?
                        //         {
                        //             ...this.config.separator,
                        //             typ: EnumToken[this.config.separator.typ as keyof typeof EnumToken],
                        //         } : <Token>{ typ: EnumToken.WhitespaceTokenType },
                        //     )
                        // }
                        let values = curr[1][i];
                        // .reduce(
                        //     (acc, curr) => {
                        //         // if (acc.length > 0) {
                        //         //     acc.push(<Token>{ typ: EnumToken.WhitespaceTokenType });
                        //         // }
                        //         acc.push(curr);
                        //         return acc;
                        //     },
                        //     <Token[]>[],
                        //);
                        if (props.default.includes(curr[1][i]
                            .reduce((acc, curr) => acc + renderValue(arena, curr) + " ", "")
                            .trimEnd())) {
                            if (!propertiesMapping[curr[0]].required) {
                                continue;
                            }
                        }
                        // remove default values
                        let doFilterDefault = true;
                        if (curr[0] in propertiesConfig.properties) {
                            for (let v of values) {
                                if ((arena.dataTypes[v] !== EnumToken.WhitespaceTokenType &&
                                    arena.dataTypes[v] !== EnumToken.CommentTokenType &&
                                    arena.dataTypes[v] !== EnumToken.IdenTokenType) ||
                                    (arena.dataTypes[v] === EnumToken.IdenTokenType &&
                                        !propertiesMapping[curr[0]].default.includes(arena.resolveString(arena.stringValue[v])))) {
                                    doFilterDefault = false;
                                    break;
                                }
                            }
                        }
                        // remove default values
                        const filtered = values.filter((val) => {
                            if (arena.dataTypes[val] === EnumToken.WhitespaceTokenType ||
                                arena.dataTypes[val] === EnumToken.CommentTokenType) {
                                return false;
                            }
                            return (!doFilterDefault ||
                                !(arena.dataTypes[val] === EnumToken.IdenTokenType &&
                                    props.default.includes(arena.resolveString(arena.stringValue[val]))));
                        });
                        if (filtered.length > 0 ||
                            !(this.requiredCount == requiredCount && propertiesMapping[curr[0]].required)) {
                            values = filtered;
                        }
                        if (values.length > 0) {
                            if ("mapping" in props) {
                                if (!("constraints" in props) ||
                                    // @ts-ignore
                                    !("max" in props.constraints) ||
                                    values.length <= props.constraints.mapping.max) {
                                    let i = values.length;
                                    while (i--) {
                                        if (arena.dataTypes[values[i]] === EnumToken.IdenTokenType &&
                                            // @ts-expect-error
                                            arena.resolveString(arena.stringValue[values[i]]) in props.mapping) {
                                            // inlined: this.parse(props.mapping[arena.resolveString(arena.stringValue[values[i]])])
                                            values.splice(i, 1, ...(this.memo == null
                                                ? parseString(this.arena, 
                                                // @ts-ignore
                                                props.mapping[arena.resolveString(arena.stringValue[values[i]])])
                                                : this.memo.parse(this.arena, 
                                                // @ts-ignore
                                                props.mapping[arena.resolveString(arena.stringValue[values[i]])])));
                                        }
                                    }
                                }
                            }
                            if ("prefix" in props) {
                                acc[i].push(configToken(arena, props.prefix));
                            }
                            else if (acc[i].length > 0) {
                                acc[i].push(arena.createToken(EnumToken.WhitespaceTokenType));
                            }
                            for (const v of values.reduce((acc, curr) => {
                                if (acc.length > 0) {
                                    acc.push(configToken(arena, props.separator));
                                }
                                acc.push(this.take(curr));
                                return acc;
                            }, [])) {
                                acc[i].push(v);
                            }
                        }
                    }
                    return acc;
                }, [])
                    .reduce((acc, curr) => {
                    if (acc.length > 0) {
                        acc.push(configToken(arena, separator));
                    }
                    if (curr.length === 0 && this.config.default.length > 0) {
                        curr.push(
                        // inlined: this.parse(this.initial())
                        ...(this.memo == null
                            ? parseString(this.arena, this.initial())
                            : this.memo.parse(this.arena, this.initial())).reduce((acc, curr) => {
                            if (acc.length > 0) {
                                acc.push(arena.createToken(EnumToken.WhitespaceTokenType));
                            }
                            acc.push(curr);
                            return acc;
                        }, []));
                    }
                    for (const c of curr) {
                        acc.push(c);
                    }
                    return acc;
                }, []);
                if (this.config.mapping != null) {
                    const val = values.reduce((acc, curr) => acc +
                        renderValue(arena, curr, {
                            removeComments: true,
                            minify: true,
                        }), "");
                    if (val in this.config.mapping) {
                        values.length = 0;
                        values.push(arena.createToken(val.charCodeAt(0) === 0x22 || val.charCodeAt(0) === 0x27
                            ? EnumToken.StringTokenType
                            : EnumToken.IdenTokenType, 
                        // @ts-ignore
                        this.config.mapping[val]));
                    }
                }
                if (!this.exact &&
                    values.length === 1 &&
                    arena.stringValue[values[0]] !== 0 &&
                    this.config.default.includes(arena.resolveString(arena.lowerStringId(arena.stringValue[values[0]]))) &&
                    !arena.stringEqualsIgnoreCase(arena.stringValue[values[0]], this.initial())) {
                    // inlined: this.parse(this.initial())
                    values =
                        this.memo == null
                            ? parseString(this.arena, this.initial())
                            : this.memo.parse(this.arena, this.initial());
                }
                iterable = [
                    arena.createDeclaration(EnumToken.DeclarationNodeType, this.config.shorthand, values, null, null),
                ][Symbol.iterator]();
            }
        }
        const iterators = [];
        // @ts-ignore
        return {
            // @ts-ignore
            next() {
                let v = iterable.next();
                // @ts-ignore
                while (v.done || v.value instanceof PropertySet) {
                    if (v.value instanceof PropertySet) {
                        // @ts-ignore
                        iterators.push(iterable);
                        iterable = v.value[Symbol.iterator]();
                        v = iterable.next();
                    }
                    if (v.done) {
                        if (iterators.length > 0) {
                            // @ts-ignore
                            iterable = iterators.pop();
                            v = iterable.next();
                        }
                        if (v.done && iterators.length === 0) {
                            break;
                        }
                    }
                }
                return v;
            },
        };
    }
    /**
     * detach a token from its declaration: tokens are cloned when they are still attached to a declaration
     * @param token
     */
    take(token) {
        if (this.arena.parents[token] === 0) {
            return token;
        }
        const clone = this.arena.clone(token, true);
        const propertyName = this.propertyNames.get(token);
        if (propertyName != null) {
            this.propertyNames.set(clone, propertyName);
        }
        return clone;
    }
    matchTypes(declaration) {
        const arena = this.arena;
        const patterns = this.pattern.slice();
        const values = [];
        const declarationValues = arena.tokens(declaration);
        let i;
        let j;
        const map = new Map();
        for (i = 0; i < declarationValues.length; i++) {
            values.push(declarationValues[i]);
        }
        for (i = 0; i < patterns.length; i++) {
            for (j = 0; j < values.length; j++) {
                if (!map.has(patterns[i])) {
                    // @ts-ignore
                    map.set(patterns[i], this.config.properties?.[patterns[i]]?.constraints?.mapping?.max ?? 1);
                }
                let count = map.get(patterns[i]);
                if (count > 0 && matchType(arena, values[j], this.config.properties[patterns[i]])) {
                    this.propertyNames.set(values[j], patterns[i]);
                    map.set(patterns[i], --count);
                    values.splice(j--, 1);
                }
            }
        }
        if (this.config.set != null) {
            let modified = false;
            for (const [key, val] of Object.entries(this.config.set)) {
                if (map.has(key)) {
                    for (const v of val) {
                        // missing
                        if (map.get(v) === 1) {
                            let i = declarationValues.length;
                            while (i--) {
                                if (this.propertyNames.get(declarationValues[i]) === key) {
                                    const val = arena.clone(declarationValues[i], true);
                                    this.propertyNames.set(val, v);
                                    declarationValues.splice(i, 0, val, arena.createToken(EnumToken.WhitespaceTokenType));
                                    modified = true;
                                }
                            }
                        }
                    }
                }
            }
            if (modified) {
                arena.setTokenList(declaration, declarationValues);
            }
        }
    }
    removeDefaults(map, value) {
        for (const [key, val] of map) {
            const config = this.config.properties[key];
            // a default value that the syntax requires is written: `grid-template: none / 1fr` is not `/ 1fr`
            if (config == null || config.keepDefault) {
                continue;
            }
            const v = val.value.join(" ");
            if (config.default.includes(v) || (value.length === 1 && this.config.default.includes(v))) {
                for (const token of value) {
                    if (val.t.includes(token)) {
                        let index = value.indexOf(token);
                        value.splice(index, 1);
                        if (config.prefix != null) {
                            while (index-- > 0) {
                                if (this.arena.dataTypes[value[index]] === EnumToken.WhitespaceTokenType) {
                                    continue;
                                }
                                if (matchConfigToken(this.arena, value[index], config.prefix)) {
                                    value.splice(index, 1);
                                    break;
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

export { PropertyMap };
