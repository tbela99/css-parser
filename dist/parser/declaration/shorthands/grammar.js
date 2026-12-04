/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.5.0
	License: MIT
 */
import { EnumToken } from '../../../ast/types.js';
import { getConfig } from '../../utils/config.js';
import { matchType } from '../../utils/type.js';
import { matchesCalcType } from '../../../validation/calc-type.js';

const propertiesConfig = getConfig();
/**
 * the types of the configuration that a math function has, by type of its result
 */
const calcTypes = {
    Length: "length",
    Perc: "percentage",
    Angle: "angle",
    Time: "time",
    Frequency: "frequency",
    Resolution: "resolution",
    Number: "number",
    Flex: "flex",
};
/**
 * the grammar of a shorthand, from its configuration in properties.json (see scripts/shorthand.ts):
 *
 * - `pattern`: the longhands, in the order the values are matched
 * - the order of `properties`: the order of the values when the longhands are merged
 * - `separator`: a comma separates the items of a list, `coordinator` (the first longhand of the pattern by default)
 *   sets the number of items
 * - `keywords`: a value that is a single keyword of the shorthand is kept as it is written
 * - `default`: the value of an item whose values are the initial values, the shortest first
 * - `set`: the longhands set by another longhand when they are omitted (`background-origin` sets `background-clip`)
 * - `spans`: the start and the end lines of a grid placement, see {@link Grammar.spans}
 * - the properties: `types` and `keywords` match the values, `default` are the initial values (the shortest first),
 *   `mapping` folds the values (`repeat no-repeat` is `repeat-x`), `prefix` and `previous` (the value follows `/`),
 *   `multiple` (several values), `separator` (a comma separated list of values), `required` and `keepDefault` (the
 *   value is written when it is the initial value), `implied` (the value of an omitted value is the value of another
 *   longhand when it is a custom identifier), `final` (a value of the last item), `box` (the values of the sides)
 */
class Grammar {
    config;
    pattern;
    /**
     * the order of the values when the longhands are merged
     */
    order;
    list;
    /**
     * the properties that match the values by type only
     */
    typed = new Map();
    /**
     * the minified initial values, by longhand
     */
    defaults = new Map();
    constructor(config) {
        this.config = config;
        this.pattern = config.pattern.split(" ");
        this.order = [
            ...Object.keys(config.properties).filter((property) => this.pattern.includes(property)),
            ...this.pattern.filter((property) => !(property in config.properties)),
        ];
        this.list = config.separator?.typ === "Comma";
    }
    property(name) {
        return this.config.properties[name];
    }
    prefix(name) {
        return this.property(name).prefix ?? null;
    }
    /**
     * the longhand that precedes a value that follows a prefix: `previous`, or the longhand that precedes it in the
     * pattern (`grid-area: 1 / 2`)
     * @param name
     */
    previous(name) {
        if (this.prefix(name) === null) {
            return null;
        }
        return this.property(name).previous ?? this.pattern[this.pattern.indexOf(name) - 1] ?? null;
    }
    /**
     * true if a token is a keyword of a longhand
     */
    keyword(context, name, token) {
        const keyword = context.keyword(token);
        return keyword !== null && (this.property(name).keywords ?? []).includes(keyword);
    }
    /**
     * true if a token has a type of a longhand. the type of a math function is the type of its result:
     * `clamp(12px, 1vw, 20px)` is a length, it is not a value of `font-weight`
     */
    type(context, name, token) {
        if (context.arena.dataTypes[token] === EnumToken.MathFunctionTokenType) {
            const types = (this.property(name).types ?? []);
            return types.some((type) => type in calcTypes &&
                (matchesCalcType(context.arena, token, calcTypes[type]) ||
                    (types.includes("Perc") &&
                        matchesCalcType(context.arena, token, calcTypes[type] + "-percentage"))));
        }
        let typed = this.typed.get(name);
        if (typed === undefined) {
            typed = { ...this.property(name), keywords: [] };
            this.typed.set(name, typed);
        }
        return matchType(context.arena, token, typed);
    }
    accepts(context, name, token) {
        return this.keyword(context, name, token) || this.type(context, name, token);
    }
    /**
     * true if a token is the prefix of a longhand
     */
    isPrefix(context, name, token) {
        const prefix = this.prefix(name);
        return (prefix !== null &&
            token !== undefined &&
            context.arena.dataTypes[token] === EnumToken[prefix.typ] &&
            (prefix.val == null || context.render(token) === prefix.val));
    }
    /**
     * the folded value: the `mapping` of the whole value, then of each value. the values of the sides of a `box` that
     * repeat the other sides are omitted
     * @param context
     * @param name
     * @param tokens
     */
    minify(context, name, tokens) {
        const property = this.property(name);
        const mapping = property.mapping;
        let result = tokens;
        if (mapping != null) {
            const whole = (tokens) => {
                const key = context.renderAll(tokens);
                return key in mapping ? context.template(mapping[key]) : null;
            };
            result = whole(tokens) ?? tokens;
            // the values are mapped one by one when there are not more values than `constraints.mapping.max`
            if (result === tokens && tokens.length <= (property.constraints?.mapping?.max ?? Infinity)) {
                result = tokens.map((token) => {
                    const value = mapping[context.render(token)];
                    const mapped = value === undefined ? null : context.template(value);
                    return mapped?.length === 1 ? mapped[0] : token;
                });
                result = whole(result) ?? result;
            }
        }
        return property.box != null && property.box !== false ? this.box(context, name, result) : result;
    }
    /**
     * the values of the sides that repeat the other sides are omitted: `30 30 30 30` is `30`, `1 2 1 2` is `1 2`. the
     * keywords listed by `box` are not sides (`fill`)
     */
    box(context, name, tokens) {
        const box = this.property(name).box;
        const flag = (token) => Array.isArray(box) && box.includes(context.keyword(token) ?? "");
        const sides = tokens.filter((token) => !flag(token));
        const keywords = tokens.filter(flag);
        const same = (a, b) => context.render(sides[a]) === context.render(sides[b]);
        if (sides.length === 4 && same(3, 1)) {
            sides.pop();
        }
        if (sides.length === 3 && same(2, 0)) {
            sides.pop();
        }
        if (sides.length === 2 && same(1, 0)) {
            sides.pop();
        }
        return [...sides, ...keywords];
    }
    /**
     * true if a value is an initial value
     */
    isDefault(context, name, tokens) {
        let defaults = this.defaults.get(name);
        if (defaults === undefined) {
            defaults = (this.property(name).default ?? []).map((value) => context.renderAll(this.minify(context, name, context.template(value))));
            this.defaults.set(name, defaults);
        }
        return defaults.includes(context.renderAll(this.minify(context, name, tokens)));
    }
    /**
     * the value of an omitted value: the value of the `implied` longhand when it is a custom identifier, the initial
     * value otherwise
     */
    omitted(context, name, values) {
        const implied = this.property(name).implied;
        const source = implied === undefined ? undefined : values[implied];
        if (source !== undefined &&
            source.length === 1 &&
            context.keyword(source[0]) !== null &&
            !this.keyword(context, implied, source[0])) {
            return source;
        }
        return context.template(this.property(name).default?.[0] ?? "");
    }
    /**
     * true if a value is the value of the omitted value
     */
    isOmitted(context, name, tokens, values) {
        if (this.property(name).implied !== undefined) {
            return (context.renderAll(this.minify(context, name, tokens)) ===
                context.renderAll(this.minify(context, name, this.omitted(context, name, values))));
        }
        return this.isDefault(context, name, tokens);
    }
    /**
     * the lines of a grid placement, for each pair of start and end lines of `spans` (CSS Grid, grid placement
     * conflict handling): an end line `span 1` is `auto`, whatever the start line is (`2 / span 1` is `2`, `span 2 /
     * span 1` is `span 2`, the end span is ignored). the other spans are kept: another declaration may set the other
     * line, `grid-column: span 6 / span 6` is combined with `grid-column-start: 2`
     * @param context
     * @param item
     */
    spans(context, item) {
        let result = item;
        for (const [, end] of this.config.spans ?? []) {
            const tokens = result[end];
            if (tokens !== undefined &&
                tokens.length === 2 &&
                tokens.some((token) => context.keyword(token) === "span") &&
                tokens.some((token) => context.render(token) === "1")) {
                result = { ...result, [end]: context.template("auto") };
            }
        }
        return result;
    }
    /**
     * the values of the longhands set by a value of the shorthand, or by an item of a list: a value follows a prefix
     * (`/`), or is matched with the first longhand of the pattern that is not set and accepts it as a keyword, or by
     * its type. a longhand of several values accepts the values that follow it
     * @param context
     * @param tokens
     * @returns null if a value is not matched
     */
    parse(context, tokens) {
        const arena = context.arena;
        const significant = context.significant(tokens);
        const values = {};
        const order = [];
        // the longhands that are omitted between two prefixes: `30 // 1px`
        const skipped = new Set();
        const free = (name) => values[name] === undefined && !skipped.has(name);
        // the longhand that accepts the values that follow
        let open = null;
        for (let i = 0; i < significant.length; i++) {
            const token = significant[i];
            const prefixed = this.pattern.find((name) => free(name) &&
                this.isPrefix(context, name, token) &&
                (this.previous(name) === null || !free(this.previous(name))));
            if (prefixed !== undefined) {
                order.push(prefixed);
                open = null;
                if (this.isPrefix(context, prefixed, significant[i + 1])) {
                    skipped.add(prefixed);
                }
                else {
                    values[prefixed] = [];
                    open = prefixed;
                }
                continue;
            }
            if (arena.dataTypes[token] === EnumToken.CommaTokenType) {
                // a list of values: `font-family`
                if (open === null || this.property(open).separator?.typ !== "Comma") {
                    return null;
                }
                values[open].push(token);
                continue;
            }
            // a keyword of another longhand is a value of this longhand: `font: italic normal`
            if (open !== null &&
                (values[open].length === 0 ||
                    (this.property(open).multiple &&
                        !this.pattern.some((name) => name !== open && free(name) && this.prefix(name) === null && this.keyword(context, name, token)))) &&
                this.accepts(context, open, token)) {
                values[open].push(token);
                continue;
            }
            open = null;
            const name = this.pattern.find((name) => free(name) && this.prefix(name) === null && this.keyword(context, name, token)) ??
                this.pattern.find((name) => free(name) && this.prefix(name) === null && this.type(context, name, token));
            if (name === undefined) {
                return null;
            }
            values[name] = [token];
            order.push(name);
            if (this.property(name).multiple || this.property(name).separator != null) {
                open = name;
            }
        }
        for (const name of order) {
            if (values[name]?.length === 0) {
                return null;
            }
        }
        for (const name of this.pattern) {
            if (values[name] === undefined && this.property(name).implied !== undefined) {
                values[name] = this.omitted(context, name, values);
            }
        }
        for (const [name, others] of Object.entries(this.config.set ?? {})) {
            for (const other of others) {
                if (values[name] !== undefined && values[other] === undefined) {
                    values[other] = values[name];
                }
            }
        }
        return { values, order };
    }
    /**
     * removeDefaults(): the values of an item without the initial values. the value of a longhand is written when it
     * is required, when the value that follows a prefix is written (the value of `previous`), when another longhand
     * would match the value that follows it (the duration of `transition` precedes a delay), or when a longhand of
     * `set` is not its value
     * @param context
     * @param item the values of every longhand
     * @param order the order of the values as they are written, null for the order of the properties
     * @param last the item is the last item of the list
     * @returns the tokens, an empty array when every value is omitted, null if the values are not a value of the
     * shorthand
     */
    serialize(context, item, order, last) {
        const values = {};
        const written = new Set();
        item = this.spans(context, item);
        for (const name of this.pattern) {
            const property = this.property(name);
            if (property.final && !last) {
                if (item[name] !== undefined) {
                    return null;
                }
                continue;
            }
            const value = this.minify(context, name, item[name]);
            // a value of the longhand that is not a value of the shorthand: `font-width: 80%`
            if (!value.every((token) => this.accepts(context, name, token) ||
                (context.arena.dataTypes[token] === EnumToken.CommaTokenType && property.separator != null))) {
                return null;
            }
            values[name] = value;
            if (property.required || property.keepDefault || !this.isOmitted(context, name, value, item)) {
                written.add(name);
            }
        }
        // the value of `set` is written when it is not the value of the longhand that sets it
        for (const [name, others] of Object.entries(this.config.set ?? {})) {
            for (const other of others) {
                if (written.has(name) || written.has(other)) {
                    written.add(name);
                    if (context.renderAll(values[name]) === context.renderAll(values[other])) {
                        written.delete(other);
                    }
                    else {
                        written.add(other);
                    }
                }
            }
        }
        for (let changed = true; changed;) {
            changed = false;
            for (const name of written) {
                const previous = this.previous(name);
                const others = previous === null
                    ? // the longhands that precede it in the pattern and have its type
                        this.pattern
                            .slice(0, this.pattern.indexOf(name))
                            .filter((other) => this.prefix(other) === null &&
                            values[other] !== undefined &&
                            values[name].length > 0 &&
                            !this.keyword(context, name, values[name][0]) &&
                            this.type(context, other, values[name][0]))
                    : [previous];
                for (const other of others) {
                    if (!written.has(other)) {
                        written.add(other);
                        changed = true;
                    }
                }
            }
        }
        const sequence = order !== null && [...written].every((name) => order.includes(name)) ? order : this.order;
        const parts = [];
        for (const name of sequence) {
            if (written.has(name)) {
                const prefix = this.prefix(name);
                parts.push(prefix === null
                    ? values[name]
                    : [context.token(EnumToken[prefix.typ], prefix.val), ...values[name]]);
            }
        }
        const tokens = context.join(parts);
        // the minified value sets the same values
        if (tokens.length > 0) {
            const parsed = this.parse(context, tokens);
            if (parsed === null) {
                return null;
            }
            for (const name of Object.keys(values)) {
                const value = parsed.values[name] ?? this.omitted(context, name, parsed.values);
                if (context.renderAll(this.minify(context, name, value)) !== context.renderAll(values[name]) &&
                    !(this.isDefault(context, name, value) && this.isDefault(context, name, values[name]))) {
                    return null;
                }
            }
        }
        return tokens;
    }
}
/**
 * the models of the shorthands, by name
 */
const cache = new Map();
/**
 * the grammar of a shorthand and of its sides (`grid-row` in `grid-area`), from the configuration
 * @param shorthand
 *
 * @internal
 */
function modelOf(shorthand) {
    let model = cache.get(shorthand);
    if (model !== undefined) {
        return model;
    }
    const map = propertiesConfig.map;
    const grammar = new Grammar(map[shorthand]);
    const sides = {};
    for (const [name, definition] of Object.entries(map)) {
        if (name !== shorthand && definition.map === shorthand && definition.pattern != null) {
            sides[name] = new Grammar(definition);
        }
    }
    const longhands = grammar.pattern;
    const required = longhands.filter((name) => grammar.property(name).required === true);
    model = {
        shorthand,
        longhands,
        coordinator: grammar.list ? (grammar.config.coordinator ?? longhands[0]) : undefined,
        last: longhands.filter((name) => grammar.property(name).final === true),
        required: required.length > 0 ? required : undefined,
        sides: Object.fromEntries(Object.entries(sides).map(([name, side]) => [name, side.pattern])),
        keywords: grammar.config.keywords ?? [],
        initial: Object.fromEntries(longhands.map((name) => [name, grammar.property(name).default?.[0] ?? ""])),
        empty: grammar.config.default?.[0] ?? "",
        parse: (context, tokens) => grammar.parse(context, tokens),
        serialize: (context, item, order, last) => grammar.serialize(context, item, order, last),
        parseSide: (context, side, tokens) => {
            const values = sides[side].parse(context, tokens)?.values;
            if (values === undefined) {
                return null;
            }
            for (const name of sides[side].pattern) {
                values[name] ??= context.template(sides[side].property(name).default?.[0] ?? "");
            }
            return values;
        },
        serializeSide: (context, side, item) => {
            const tokens = sides[side].serialize(context, item, null, true);
            // every value is the initial value
            return tokens?.length === 0 ? context.template(sides[side].config.default?.[0] ?? "") : tokens;
        },
        minify: (context, longhand, tokens) => {
            const result = grammar.minify(context, longhand, tokens);
            return context.renderAll(result).length < context.renderAll(tokens).length ? result : null;
        },
    };
    cache.set(shorthand, model);
    return model;
}

export { modelOf };
