/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.5.0
	License: MIT
 */
import { isWildCardType } from '../../../syntax/constants.js';
import { EnumToken } from '../../../ast/types.js';
import { renderValue } from '../../../printer/render.js';
import { lowercase } from '../../utils/text.js';
import { parseString } from '../../parse.js';
import { PropertyMap } from '../map.js';
import { PropertySet } from '../set.js';
import { getConfig } from '../../utils/config.js';

const propertiesConfig = getConfig();
const renderOptions = { minify: true };
/**
 * the helpers of the models
 *
 * @internal
 */
class ModelContext {
    arena;
    memo;
    constructor(arena, memo) {
        this.arena = arena;
        this.memo = memo;
    }
    /**
     * the minified value of a token, lowercase
     * @param token
     */
    render(token) {
        return lowercase(renderValue(this.arena, token, renderOptions));
    }
    /**
     * the minified value of tokens, lowercase, separated by a space
     * @param tokens
     */
    renderAll(tokens) {
        let result = "";
        for (let i = 0; i < tokens.length; i++) {
            result += (i > 0 ? " " : "") + this.render(tokens[i]);
        }
        return result;
    }
    /**
     * the keyword of an identifier, lowercase. null if the token is not an identifier
     * @param token
     */
    keyword(token) {
        return token !== undefined && this.arena.dataTypes[token] === EnumToken.IdenTokenType
            ? this.arena.resolveString(this.arena.lowerStringId(this.arena.stringValue[token]))
            : null;
    }
    /**
     * true if a token is the literal `/`
     * @param token
     */
    isSlash(token) {
        return (token !== undefined &&
            (this.arena.dataTypes[token] === EnumToken.LiteralTokenType ||
                this.arena.dataTypes[token] === EnumToken.Div) &&
            (this.arena.dataTypes[token] === EnumToken.Div ||
                this.arena.resolveString(this.arena.stringValue[token]) === "/"));
    }
    /**
     * the tokens of a value, without the whitespace. the tokens are shared: they are cloned when they are attached,
     * see {@link ModelMap.declaration}
     * @param value
     */
    template(value) {
        return this.significant(this.memo == null ? parseString(this.arena, value) : this.memo.template(this.arena, value));
    }
    /**
     * the tokens without the whitespace and the comments
     * @param tokens
     */
    significant(tokens) {
        return tokens.filter((token) => this.arena.dataTypes[token] !== EnumToken.WhitespaceTokenType &&
            this.arena.dataTypes[token] !== EnumToken.CommentTokenType);
    }
    /**
     * the items of a comma separated list, with their whitespace
     * @param tokens
     */
    items(tokens) {
        const result = [[]];
        for (const token of tokens) {
            if (this.arena.dataTypes[token] === EnumToken.CommaTokenType) {
                result.push([]);
            }
            else {
                result[result.length - 1].push(token);
            }
        }
        return result;
    }
    /**
     * a detached token
     * @param type
     * @param value
     */
    token(type, value) {
        return this.arena.createToken(type, value);
    }
    /**
     * a new number, percentage or dimension token
     * @param value `0`, `50%`, `10px`
     */
    numeric(value) {
        return this.template(value)[0];
    }
    /**
     * join parts: the tokens are separated by a space, except around the commas and the `/`. the whitespace of the
     * parts is replaced
     * @param parts
     */
    join(parts) {
        const arena = this.arena;
        const result = [];
        const tight = (token) => arena.dataTypes[token] === EnumToken.CommaTokenType || this.isSlash(token);
        for (const part of parts) {
            for (const token of part) {
                if (arena.dataTypes[token] === EnumToken.WhitespaceTokenType) {
                    continue;
                }
                if (result.length > 0 && !tight(token) && !tight(result[result.length - 1])) {
                    result.push(arena.createToken(EnumToken.WhitespaceTokenType));
                }
                result.push(token);
            }
        }
        return result;
    }
    /**
     * a slash token
     */
    slash() {
        return this.arena.createToken(EnumToken.LiteralTokenType, "/");
    }
    /**
     * a comma token
     */
    comma() {
        return this.arena.createToken(EnumToken.CommaTokenType);
    }
}
/**
 * true if a declaration contains var(), env(), if() or attr(): its value is computed when it is used
 * @param arena
 * @param declaration
 */
function isComputedLater(arena, declaration) {
    for (const token of arena.tokens(declaration)) {
        const type = arena.dataTypes[token];
        if (isWildCardType(type) || type === EnumToken.ImportantTokenType) {
            return true;
        }
    }
    return false;
}
/**
 * The declarations of a shorthand and of its longhands, merged into the shortest declarations with the grammar of the
 * shorthand, see {@link ShorthandModel}:
 *
 * - the shorthand overrides the declarations that precede it, a longhand overrides the longhand with the same name
 * - the longhands are merged into the shorthand when every longhand is set: the default values are applied when the
 *   shorthand is expanded, never when there are only longhands. they are not merged when a declaration that precedes
 *   them sets a property that the shorthand resets ({@link ModelMap.reset})
 * - the items of the lists are repeated or truncated to the number of items of the coordinating longhand. the lists
 *   that have another number of items are not merged
 * - the shorthand is minified, in the order it is written, or in the canonical order when it is merged with longhands
 * - the declarations are kept as they are written when a value contains `var()`, `env()` or `if()`, when a value is not
 *   parsed, or when they are not longer
 *
 * @internal
 */
class ModelMap extends PropertyMap {
    /**
     * a declaration that precedes the declarations sets a property that the shorthand resets (`font-kerning: none;
     * font-size: 12px; font-family: serif`): the longhands are not merged into the shorthand
     */
    reset = false;
    model;
    context;
    /**
     * @param arena
     * @param config
     * @param memo
     * @param model
     */
    constructor(arena, config, memo, model) {
        super(arena, config, memo);
        this.model = model;
        this.context = new ModelContext(arena, memo);
    }
    /**
     * add a declaration: the shorthand overrides the declarations that precede it, a side overrides the declarations of
     * its longhands, a longhand overrides the declaration with the same name
     * @param declaration
     */
    add(declaration) {
        const name = this.arena.resolveString(this.arena.lowerStringId(this.arena.name[declaration]));
        if (name === this.model.shorthand) {
            this.declarations.clear();
        }
        else {
            // a side overrides its longhands
            for (const longhand of this.model.sides?.[name] ?? []) {
                this.declarations.delete(longhand);
            }
            // the declaration takes the place of the declaration it overrides
            this.declarations.delete(name);
        }
        // a longhand defined by a set and its longhands are wrapped into the set, like border-width in border: the set
        // expands, reduces and reconstructs the values, `view-timeline-inset: 10px 10px` is `view-timeline-inset: 10px`
        const sets = propertiesConfig.properties;
        const definition = sets[name];
        if (definition?.map === this.config.shorthand) {
            const value = this.declarations.get(definition.shorthand);
            if (value instanceof PropertySet) {
                value.add(declaration);
            }
            else {
                this.declarations.set(definition.shorthand, new PropertySet(this.arena, sets[definition.shorthand]).add(declaration));
            }
        }
        else {
            this.declarations.set(name, declaration);
        }
        return this;
    }
    [Symbol.iterator]() {
        // the values of a longhand defined by a set are reduced by the set
        const declarations = [...this.declarations.values()].flatMap((value) => value instanceof PropertySet ? [...value] : [value]);
        const result = this.compute(declarations);
        if (result !== null && this.length(result) < this.length(declarations)) {
            return result[Symbol.iterator]();
        }
        return declarations[Symbol.iterator]();
    }
    /**
     * the length of the minified declarations
     * @param declarations
     */
    length(declarations) {
        let length = 0;
        for (const declaration of declarations) {
            length += renderValue(this.arena, declaration, renderOptions).length + 1;
        }
        return length;
    }
    /**
     * the minified declarations
     * @param declarations
     * @returns null when the declarations are kept as they are written
     */
    compute(declarations) {
        const arena = this.arena;
        const context = this.context;
        const model = this.model;
        // the items of the values of the longhands
        const state = new Map();
        // the longhands set by a longhand declaration, or by a side, in their order
        const set = [];
        let shorthand = null;
        for (const declaration of declarations) {
            if (isComputedLater(arena, declaration)) {
                return null;
            }
            const name = arena.resolveString(arena.lowerStringId(arena.name[declaration]));
            const tokens = arena.tokens(declaration);
            if (name === model.shorthand) {
                const significant = context.significant(tokens);
                // a single keyword of the shorthand is kept as it is written: `animation: none`. the values of a
                // longhand that follows it are matched with the longhands
                if (declarations.length === 1 &&
                    significant.length === 1 &&
                    model.keywords?.includes(context.keyword(significant[0]) ?? "")) {
                    return null;
                }
                const items = model.coordinator == null ? [tokens] : context.items(tokens);
                const parsed = [];
                for (let i = 0; i < items.length; i++) {
                    const value = model.parse(context, items[i], i === items.length - 1);
                    if (value === null) {
                        return null;
                    }
                    parsed.push(value);
                }
                for (const longhand of model.longhands) {
                    state.set(longhand, model.last?.includes(longhand)
                        ? [parsed[parsed.length - 1].values[longhand] ?? context.template(model.initial[longhand])]
                        : parsed.map((value) => value.values[longhand] ?? context.template(model.initial[longhand])));
                }
                shorthand = parsed;
                continue;
            }
            if (model.sides?.[name] != null) {
                const values = model.parseSide?.(context, name, tokens) ?? null;
                if (values === null) {
                    return null;
                }
                for (const longhand of model.sides[name]) {
                    state.set(longhand, [values[longhand]]);
                    set.push(longhand);
                }
                continue;
            }
            const items = model.coordinator == null || model.last?.includes(name) ? [tokens] : context.items(tokens);
            state.set(name, items.map((item) => context.significant(item)));
            set.push(name);
        }
        const merged = this.implies(state, set)
            ? this.merge(state, shorthand, declarations.length === 1 && shorthand !== null)
            : null;
        if (merged !== null) {
            return [merged];
        }
        // the shorthand is not merged: the shorthand is written as it is
        if (shorthand !== null) {
            return null;
        }
        return this.split(declarations, state);
    }
    /**
     * true if the values of the longhand declarations contain the keywords they require to be merged into the
     * shorthand (`requires`): `-webkit-mask-box-image-slice: 30` is not merged into `-webkit-mask-box-image: 30`,
     * which is `30 fill`, `font-synthesis-position: auto` is not merged into `font-synthesis: position`, which is
     * ignored by the browsers that do not implement `font-synthesis-position`
     * @param state the items of the values of the longhands
     * @param set the longhands set by a longhand declaration
     */
    implies(state, set) {
        const context = this.context;
        for (const longhand of set) {
            const keywords = this.model.requires?.[longhand];
            if (keywords !== undefined &&
                !(state.get(longhand) ?? []).every((item) => keywords.every((keyword) => item.some((token) => context.keyword(token) === keyword)))) {
                return false;
            }
        }
        return true;
    }
    /**
     * the shorthand that sets the values of the longhands
     * @param state the items of the values of the longhands
     * @param shorthand the values of the shorthand, null when the declarations are longhands
     * @param alone the shorthand is the only declaration: it is minified in the order it is written
     */
    merge(state, shorthand, alone) {
        const context = this.context;
        const model = this.model;
        if (shorthand === null) {
            // a declaration that precedes the longhands sets a property that the shorthand resets
            if (this.reset) {
                return null;
            }
            // the default values are applied when the shorthand is expanded, never when there are only longhands:
            // every longhand is set. `font-size: 12px; font-family: serif` is kept
            for (const longhand of model.longhands) {
                if (!state.has(longhand)) {
                    return null;
                }
            }
        }
        // the number of items
        const count = model.coordinator == null ? 1 : (state.get(model.coordinator)?.length ?? 1);
        const items = Array.from({ length: count }, () => ({}));
        for (const longhand of model.longhands) {
            const values = state.get(longhand) ?? [context.template(model.initial[longhand])];
            if (model.last?.includes(longhand)) {
                items[count - 1][longhand] = values[0];
                continue;
            }
            // a list with another number of items is not merged: the extra items would be dropped
            if (values.length !== 1 && values.length !== count) {
                return null;
            }
            for (let i = 0; i < count; i++) {
                items[i][longhand] = values[i % values.length];
            }
        }
        const parts = [];
        for (let i = 0; i < count; i++) {
            const tokens = model.serialize(context, items[i], alone && shorthand !== null ? shorthand[i].order : null, i === count - 1);
            if (tokens === null) {
                return null;
            }
            if (i > 0) {
                parts.push([context.comma()]);
            }
            parts.push(tokens.length > 0 ? tokens : context.template(model.empty));
        }
        return this.declaration(model.shorthand, context.join(parts));
    }
    /**
     * the declarations of the longhands that are not merged into the shorthand: the sides whose longhands are set, the
     * minified longhands
     * @param declarations
     * @param state
     */
    split(declarations, state) {
        const arena = this.arena;
        const context = this.context;
        const model = this.model;
        const result = [];
        const done = new Set();
        for (const declaration of declarations) {
            const name = arena.resolveString(arena.lowerStringId(arena.name[declaration]));
            let side;
            for (const key in model.sides) {
                if (key === name || model.sides[key].includes(name)) {
                    side = key;
                    break;
                }
            }
            if (side !== undefined) {
                if (done.has(side)) {
                    continue;
                }
                const longhands = model.sides[side];
                // the longhands of the side are set: the side
                if (longhands.every((longhand) => state.has(longhand))) {
                    const item = {};
                    for (const longhand of longhands) {
                        item[longhand] = state.get(longhand)[0];
                    }
                    const tokens = model.serializeSide?.(context, side, item) ?? null;
                    if (tokens !== null) {
                        done.add(side);
                        result.push(this.declaration(side, tokens));
                        continue;
                    }
                }
            }
            const items = state.get(name) ?? [];
            const minified = [];
            for (const item of items) {
                minified.push(model.minify?.(context, name, item) ?? item);
            }
            if (items.length === 0) {
                result.push(declaration);
                continue;
            }
            const parts = [];
            for (let i = 0; i < minified.length; i++) {
                if (i > 0) {
                    parts.push([context.comma()]);
                }
                parts.push(minified[i]);
            }
            result.push(this.declaration(name, context.join(parts)));
        }
        return result;
    }
    /**
     * a declaration. the tokens are cloned: they are the tokens of the declarations, which are kept when they are not
     * longer, or shared templates
     * @param name
     * @param tokens
     */
    declaration(name, tokens) {
        const arena = this.arena;
        return arena.createDeclaration(EnumToken.DeclarationNodeType, name, tokens.map((token) => arena.clone(token, true)), null, null);
    }
}

export { ModelContext, ModelMap };
