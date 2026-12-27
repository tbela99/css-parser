/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { isWildCardType, isGenericLightDark } from '../../syntax/constants.js';
import { numericTokenTypes } from '../../ast/arena.js';
import { eqToken } from '../utils/eq.js';
import { EnumToken, EnumAstNodeStatus, ColorType } from '../../ast/types.js';
import { isLength } from '../../syntax/syntax.js';
import { isOkLabClose } from '../../syntax/color/utils/distance.js';
import { convertColor } from '../../syntax/color/color.js';
import { getOKLABComponents } from '../../syntax/color/oklab.js';
import { renderValue } from '../../printer/render.js';
import { remapUnits } from './remap.js';

/**
 * the alpha of a color
 * @param arena
 * @param color
 */
function alpha(arena, color) {
    const oklab = convertColor(arena, color, ColorType.OKLAB);
    return (oklab == null ? null : getOKLABComponents(arena, oklab)?.[3]) ?? 1;
}
/**
 * true if two values are equal: the same token, or two colors with the same value and the same alpha (`#00f` and
 * `blue`, `isOkLabClose()` does not compare the alpha)
 * @param arena
 * @param a
 * @param b
 */
function eqValue(arena, a, b) {
    return (eqToken(arena, a, b) ||
        (arena.dataTypes[a] === EnumToken.ColorTokenType &&
            arena.dataTypes[b] === EnumToken.ColorTokenType &&
            isOkLabClose(arena, a, b) &&
            alpha(arena, a) === alpha(arena, b)));
}
/**
 * true if two values of the sides are equal: the same value, or two zeros when one of them is a length (`0` and `0px`)
 * @param arena
 * @param t
 * @param k
 */
function isSameValue(arena, t, k) {
    if (
    // inlined: arena.isNumeric(t)
    numericTokenTypes.has(arena.dataTypes[t]) &&
        // inlined: arena.isNumeric(k)
        numericTokenTypes.has(arena.dataTypes[k]) &&
        arena.numericValue[t] === 0 &&
        arena.numericValue[k] === 0 &&
        !arena.hasFraction(t) &&
        !arena.hasFraction(k) &&
        (isLength(arena, k) || isLength(arena, t))) {
        return true;
    }
    return eqValue(arena, t, k);
}
/**
 * the index of the value of a side: the values of the omitted sides are the values of the opposite sides (`margin: 1px
 * 2px` is `margin: 1px 2px 1px 2px`)
 * @param index the index of the side
 * @param count the number of values
 */
function sideIndex(index, count) {
    while (index > 0 && index >= count) {
        if (index > 1) {
            index %= 2;
        }
        else {
            index = 0;
            break;
        }
    }
    return index;
}
/**
 * remove the values that are implied by the previous ones: `1px 2px 1px 2px` is `1px 2px`
 */
function dedup(arena, values) {
    for (const value of values) {
        let i = value.length;
        while (i-- > 1) {
            if (isSameValue(arena, value[i], value[i === 1 ? 0 : i % 2])) {
                value.splice(i, 1);
                continue;
            }
            break;
        }
    }
    return values;
}
/**
 * the tokens of the components, in order. the tokens that are shared with the original declarations are cloned
 * @param arena
 * @param components
 */
function unshare(arena, components) {
    const result = [];
    for (const component of components) {
        for (const token of component) {
            result.push(arena.parents[token] !== 0 ? arena.clone(token, true) : token);
        }
    }
    return result;
}
/**
 * the values of the sides that repeat the opposite sides are omitted, see {@link dedup}. a value is a list of tokens:
 * `auto 100px auto 100px` is `auto 100px`
 * @param arena
 * @param values
 */
function dedupComponents(arena, values) {
    let i = values.length;
    while (i-- > 1) {
        const a = values[i];
        const b = values[i === 1 ? 0 : i % 2];
        if (a.length === b.length && a.every((token, index) => isSameValue(arena, token, b[index]))) {
            values.splice(i, 1);
            continue;
        }
        break;
    }
    return values;
}
/**
 * true if a value contains var(), env(), if() or attr(), at any depth: the value is computed when it is used. the longhands
 * are merged when their values are identical, an invalid value would invalidate the other values of the shorthand
 * (`contain-intrinsic-width: var(--a); contain-intrinsic-height: 100px` is kept)
 * @param arena
 * @param tokens
 */
function isComputedLater(arena, tokens) {
    for (const token of tokens) {
        if (isWildCardType(arena.dataTypes[token]) ||
            // `light-dark()` of generic arguments is matched like var(): `light-dark(var(--a), var(--b))`
            isGenericLightDark(arena, token) ||
            (arena.firstToken[token] !== 0 && isComputedLater(arena, arena.tokens(token)))) {
            return true;
        }
    }
    return false;
}
/**
 * the tokens separated by a whitespace
 * @param arena
 * @param tokens
 */
function spaced(arena, tokens) {
    const result = [];
    for (const token of tokens) {
        if (result.length > 0) {
            result.push(arena.createToken(EnumToken.WhitespaceTokenType));
        }
        result.push(token);
    }
    return result;
}
/**
 * set of declarations that can be merged into a single shorthand declaration.
 * declarations are arena node ids
 */
class PropertySet {
    /**
     * the configuration of the shorthand
     */
    config;
    /**
     * the arena of the declarations
     */
    arena;
    /**
     * the declarations, by property name
     */
    declarations;
    /**
     * a declaration that precedes the set sets a property that the shorthand resets without setting it, see
     * {@link close}
     */
    closed = false;
    /**
     * the declarations are minified: the values of the shorthand and its longhands are replaced by their equivalent values of another
     * token type when they are not longer, see {@link remapUnits}
     */
    minify = false;
    /**
     * @param config the configuration of the shorthand
     */
    constructor(arena, config) {
        this.arena = arena;
        this.config = config;
        this.declarations = new Map();
    }
    /**
     * the values of the shorthand are a comma separated list: the items are expanded and merged separately
     */
    isList() {
        return this.config.multiple === true && this.config.separator?.typ === "Comma";
    }
    /**
     * add a declaration: a shorthand is split into its longhands
     */
    add(declaration) {
        const arena = this.arena;
        const nam = arena.resolveString(arena.name[declaration]);
        // the longhands of a set have the same syntax: the values of the shorthand are remapped like their values
        if (this.minify) {
            remapUnits(arena, arena.tokens(declaration), this.config.remapUnits);
        }
        if (nam === this.config.shorthand) {
            this.declarations = new Map();
        }
        else {
            // the shorthand is not expanded when a value that follows it contains var(), env() or if(): the declarations
            // are kept as they are written. `margin: 1px; margin-top: var(--a)` is kept
            if (this.declarations.has(this.config.shorthand) &&
                (this.declarations.size > 1 || isComputedLater(arena, arena.tokens(declaration)))) {
                this.declarations.set(nam, declaration);
                return this;
            }
            // expand shorthand
            if (this.declarations.has(this.config.shorthand) && this.config.modifiers != null) {
                this.expand();
                this.declarations.set(nam, declaration);
                return this;
            }
            if (this.declarations.has(this.config.shorthand)) {
                let isValid = true;
                let current = -1;
                const tokens = [];
                for (const token of arena.tokens(this.declarations.get(this.config.shorthand))) {
                    const typ = arena.dataTypes[token];
                    if (
                    // @ts-expect-error
                    this.config.types.some((t) => typ == EnumToken[t]) ||
                        (typ === EnumToken.NumberTokenType &&
                            arena.numericValue[token] === 0 &&
                            (this.config.types.includes("Length") ||
                                this.config.types.includes("Angle") ||
                                this.config.types.includes("Dimension")))) {
                        if (tokens.length === 0) {
                            tokens.push([]);
                            current++;
                        }
                        tokens[current].push(token);
                        continue;
                    }
                    if (typ !== EnumToken.WhitespaceTokenType && typ !== EnumToken.CommentTokenType) {
                        if (typ === EnumToken.IdenTokenType &&
                            this.config.keywords.includes(arena.resolveString(arena.stringValue[token]))) {
                            if (tokens.length === 0) {
                                tokens.push([]);
                                current++;
                            }
                            tokens[current].push(token);
                            // the keyword is a value: `margin-inline: auto` is expanded
                            continue;
                        }
                        if ((typ === EnumToken.LiteralTokenType &&
                            arena.resolveString(arena.stringValue[token]) === this.config.separator?.val) ||
                            (typ === EnumToken.CommaTokenType && this.isList())) {
                            tokens.push([]);
                            current++;
                            continue;
                        }
                        isValid = false;
                        break;
                    }
                }
                if (isValid && tokens.length > 0) {
                    this.declarations.delete(this.config.shorthand);
                    for (const values of tokens) {
                        this.config.properties.forEach((property, index) => {
                            if (!this.declarations.has(property)) {
                                this.declarations.set(property, arena.createDeclaration(EnumToken.DeclarationNodeType, property, [], null, null));
                            }
                            index = sideIndex(index, values.length);
                            const node = this.declarations.get(property);
                            if (arena.firstToken[node] !== 0) {
                                // the items of a list are separated by commas: `view-timeline-inset: 1px 2px, 3px`
                                // is `view-timeline-inset-start: 1px, 3px; view-timeline-inset-end: 2px, 3px`
                                arena.appendToken(node, arena.createToken(this.isList() ? EnumToken.CommaTokenType : EnumToken.WhitespaceTokenType));
                            }
                            arena.appendToken(node, arena.clone(values[index], true));
                        });
                    }
                }
                this.declarations.set(nam, declaration);
                return this;
            }
        }
        this.declarations.set(nam, declaration);
        return this;
    }
    /**
     * true if a token is a value of the properties: a type or a keyword of the configuration
     * @param token
     */
    accepts(token) {
        const arena = this.arena;
        const typ = arena.dataTypes[token];
        return (
        // @ts-expect-error
        this.config.types.some((t) => typ == EnumToken[t]) ||
            (typ === EnumToken.NumberTokenType &&
                arena.numericValue[token] === 0 &&
                (this.config.types.includes("Length") ||
                    this.config.types.includes("Angle") ||
                    this.config.types.includes("Dimension"))) ||
            (typ === EnumToken.IdenTokenType &&
                this.config.keywords.includes(arena.resolveString(arena.lowerStringId(arena.stringValue[token])))));
    }
    /**
     * the values of the properties of a set with `modifiers`: a value is a modifier followed by a value, or a value.
     * `auto 100px none` is `auto 100px` and `none`
     * @param tokens
     * @param validate the values are a type or a keyword of the configuration
     * @returns null if a modifier is not followed by a value, or if a value is not valid
     */
    components(tokens, validate) {
        const arena = this.arena;
        const modifiers = this.config.modifiers ?? [];
        const result = [];
        let modifier = null;
        for (const token of tokens) {
            const typ = arena.dataTypes[token];
            if (typ === EnumToken.WhitespaceTokenType || typ === EnumToken.CommentTokenType) {
                continue;
            }
            if (typ === EnumToken.IdenTokenType &&
                modifiers.includes(arena.resolveString(arena.lowerStringId(arena.stringValue[token])))) {
                if (modifier !== null) {
                    return null;
                }
                modifier = token;
                continue;
            }
            if (validate && !this.accepts(token)) {
                return null;
            }
            result.push(modifier === null ? [token] : [modifier, token]);
            modifier = null;
        }
        return modifier === null ? result : null;
    }
    /**
     * the shorthand of a set with `modifiers` is expanded into its properties: `contain-intrinsic-size: auto 100px`
     * is `contain-intrinsic-width: auto 100px; contain-intrinsic-height: auto 100px`. the shorthand is kept when a
     * value is not valid
     */
    expand() {
        const arena = this.arena;
        const values = this.components(arena.tokens(this.declarations.get(this.config.shorthand)), true);
        if (values === null || values.length === 0 || values.length > this.config.properties.length) {
            return;
        }
        this.declarations.delete(this.config.shorthand);
        this.config.properties.forEach((property, index) => {
            this.declarations.set(property, arena.createDeclaration(EnumToken.DeclarationNodeType, property, spaced(arena, values[sideIndex(index, values.length)].map((token) => arena.clone(token, true))), null, null));
        });
    }
    /**
     * true if the declarations can be written as the shorthand
     */
    isShortHand() {
        if (this.declarations.has(this.config.shorthand)) {
            return this.declarations.size === 1;
        }
        return this.config.properties.length === this.declarations.size;
    }
    /**
     * close the shorthand: a declaration that precedes the set sets a property that the shorthand resets without
     * setting it. the shorthand is not constructed from the longhands, it would reset the declaration. a shorthand that
     * is written is kept, see the `resets` of the configuration (scripts/shorthand.ts) and {@link PropertyList.add}
     */
    close() {
        this.closed = true;
        return this;
    }
    /**
     * true if the shorthand is not constructed from the longhands, see {@link close}
     */
    isClosed() {
        return this.closed;
    }
    /**
     * iterate over the declarations
     */
    [Symbol.iterator]() {
        let iterator;
        const arena = this.arena;
        const declarations = this.declarations;
        // the shorthand is not constructed from the longhands: it would reset a declaration that precedes them
        if (this.closed && !declarations.has(this.config.shorthand)) {
            return declarations.values();
        }
        // the !important declarations are not merged: `column-gap: 16px !important; row-gap: 40px !important`
        if (!declarations.has(this.config.shorthand)) {
            for (const declaration of declarations.values()) {
                if (arena.flags[declaration] & EnumAstNodeStatus.ImportantDeclaration) {
                    return declarations.values();
                }
            }
        }
        // the shorthand is not expanded (a value is not a length, a percentage or a keyword): the declarations are
        // rendered as they are written
        if (declarations.has(this.config.shorthand) && declarations.size > 1) {
            return declarations.values();
        }
        if (declarations.size < this.config.properties.length) {
            const values = [...declarations.values()];
            if (this.isShortHand()) {
                const val = arena.tokens(values[0]).reduce((acc, curr) => {
                    if (arena.dataTypes[curr] !== EnumToken.WhitespaceTokenType &&
                        arena.dataTypes[curr] !== EnumToken.CommentTokenType) {
                        acc.push(curr);
                    }
                    return acc;
                }, []);
                // the values that can be computed from the previous ones are omitted: `margin: 1px 1px` is `margin: 1px`,
                // `border-color: red #f00` is `border-color: red`
                if (this.config.modifiers != null) {
                    // a value is a modifier and the value that follows it: `auto 100px auto 100px` is `auto 100px`
                    const components = this.components(val, false);
                    if (components !== null) {
                        val.length = 0;
                        for (const component of dedupComponents(arena, components)) {
                            val.push(...component);
                        }
                    }
                }
                else if (this.config.separator == null || this.isList()) {
                    // each item of a list is minified: `view-timeline-inset: 10px 10px, auto auto` is `10px, auto`
                    const items = [[]];
                    for (const token of val) {
                        if (arena.dataTypes[token] === EnumToken.CommaTokenType) {
                            items.push([]);
                        }
                        else {
                            items[items.length - 1].push(token);
                        }
                    }
                    val.length = 0;
                    for (const item of dedup(arena, items)) {
                        if (val.length > 0) {
                            val.push(arena.createToken(EnumToken.CommaTokenType));
                        }
                        val.push(...item);
                    }
                }
                // inlined: arena.setTokens(values[0], ...val.reduce((acc: Token[], curr: Token) => { if (acc.length > 0) { acc.push(arena.createToken(EnumToken.WhitespaceTokenType)); } acc.push(curr); return acc; }, <Token[]>[]))
                arena.setTokenList(values[0], val.reduce((acc, curr) => {
                    if (acc.length > 0) {
                        acc.push(arena.createToken(EnumToken.WhitespaceTokenType));
                    }
                    acc.push(curr);
                    return acc;
                }, []));
            }
            return values[Symbol.iterator]();
        }
        else if (this.config.properties.some((property) => isComputedLater(arena, arena.tokens(this.declarations.get(property))))) {
            // a value contains var(), env() or if(): the properties are merged when their values are identical.
            // `margin-top: var(--a); margin-right: var(--a); margin-bottom: var(--a); margin-left: var(--a)` is
            // `margin: var(--a)`, `margin-top: var(--a); margin-right: 1px; ...` is kept. the values of a set whose
            // properties have several values (`border-radius`) are kept: `var(--a)` may be one or two values of a corner
            if (this.config.separator != null) {
                return declarations.values();
            }
            const values = this.config.properties.map((property) => arena
                .tokens(this.declarations.get(property))
                .filter((token) => arena.dataTypes[token] !== EnumToken.WhitespaceTokenType &&
                arena.dataTypes[token] !== EnumToken.CommentTokenType));
            const render = (tokens) => tokens.map((token) => renderValue(arena, token, { minify: true })).join(" ");
            const value = render(values[0]);
            if (!values.every((tokens) => render(tokens) === value)) {
                return declarations.values();
            }
            iterator = [
                arena.createDeclaration(EnumToken.DeclarationNodeType, this.config.shorthand, spaced(arena, values[0].map((token) => arena.clone(token, true))), null, null),
            ][Symbol.iterator]();
        }
        else if (this.config.modifiers != null) {
            // the value of each property is a modifier and a value, or a value: `contain-intrinsic-width: auto 100px;
            // contain-intrinsic-height: none` is `contain-intrinsic-size: auto 100px none`
            const values = [];
            for (const property of this.config.properties) {
                const components = this.components(arena.tokens(this.declarations.get(property)), false);
                if (components === null || components.length !== 1) {
                    return declarations.values();
                }
                values.push(components[0]);
            }
            iterator = [
                arena.createDeclaration(EnumToken.DeclarationNodeType, this.config.shorthand, spaced(arena, unshare(arena, dedupComponents(arena, values))), null, null),
            ][Symbol.iterator]();
        }
        else {
            const values = [];
            this.config.properties.forEach((property) => {
                let index = 0;
                const id = this.declarations.get(property);
                for (const token of id == null ? [] : arena.tokens(id)) {
                    // the items of a list are separated by commas
                    if (arena.dataTypes[token] === EnumToken.WhitespaceTokenType ||
                        (arena.dataTypes[token] === EnumToken.CommaTokenType && this.isList())) {
                        continue;
                    }
                    if (values.length === index) {
                        values.push([]);
                    }
                    values[index].push(token);
                    index++;
                }
            });
            if (this.config.valueSeparator == null) {
                dedup(arena, values);
            }
            iterator = [
                arena.createDeclaration(EnumToken.DeclarationNodeType, this.config.shorthand, values.reduce((acc, curr) => {
                    if (curr.length > 1) {
                        const k = curr.length * 2 - 1;
                        let i = 1;
                        while (i < k) {
                            curr.splice(i, 0, arena.createToken(EnumToken.WhitespaceTokenType));
                            i += 2;
                        }
                    }
                    if (acc.length > 0) {
                        acc.push(this.isList()
                            ? arena.createToken(EnumToken.CommaTokenType)
                            : arena.createToken(EnumToken.LiteralTokenType, this.config.separator.val));
                    }
                    for (const token of curr) {
                        // tokens are shared with the original declarations
                        acc.push(arena.parents[token] !== 0 ? arena.clone(token, true) : token);
                    }
                    return acc;
                }, []), null, null),
            ][Symbol.iterator]();
        }
        return iterator;
    }
}

export { PropertySet };
