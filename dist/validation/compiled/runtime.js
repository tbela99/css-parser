/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { EnumToken } from '../../ast/types.js';
import { lowercase } from '../../parser/utils/text.js';
import { isFunctionDefType, funcLike, isFunctionType, isImageConstant } from '../../syntax/constants.js';
import { ValidationTokenEnum } from '../parser/typedef.js';
import { isCssWideKeyword, funcTypes, isValidSubstitution, matchProperty, ValidationTokenContext } from '../match.js';
import { keys, builders } from './syntaxes.js';
import { rawTypes } from './builtins.js';
import { buildTrace, traceNameId, isNestedFunction, flatSize } from '../trace.js';

/**
 * the position of the first token of a token of a context in the trace
 * @param c
 * @param i the index of the token
 */
function firstPosition(c, i) {
    return c.positions === null ? i : c.positions.first[i];
}
/**
 * the position of the last token of a token of a context in the trace: the closing parenthesis of a nested function
 * @param c
 * @param i the index of the token
 */
function lastPosition(c, i) {
    return c.positions === null ? i : c.positions.last[i];
}
/**
 * the positions in the trace of tokens that follow a position, see {@link MatchContext.positions}
 * @param arena
 * @param toks
 * @param start the position of the first token
 * @returns null if the tokens are not nested and start at 0
 */
function tracePositions(arena, toks, start) {
    if (start === 0 && !toks.some((token) => isNestedFunction(arena, token))) {
        return null;
    }
    const first = [];
    const last = [];
    let position = start;
    for (const token of toks) {
        first.push(position);
        position += flatSize(arena, token);
        last.push(position - 1);
    }
    return { first, last };
}
/**
 * the name of a compiled definition: `<'border'>` for a property, `<color>` for a type, `<rgb()>` for a function
 * @param key `group/name`
 */
function definitionName(key) {
    const slash = key.indexOf("/");
    const name = key.slice(slash + 1);
    return key.startsWith("declarations/") ? `<'${name}'>` : `<${name}>`;
}
/**
 * the names of the definitions, by index (see {@link traceNameId})
 */
const definitionNames = [];
/**
 * remove the entries added since a mark: the syntaxes that failed
 * @param c
 * @param mark
 */
function untrace(c, mark) {
    if (c.trace !== null) {
        c.trace.entries.length = mark;
    }
}
/**
 * the number of entries of the trace: the mark that {@link untrace} restores
 * @param c
 */
function traceMark(c) {
    return c.trace === null ? 0 : c.trace.entries.length;
}
/**
 * the position returned by a matcher that does not match the tokens at its position. a matcher that fails leaves the
 * trace as it was when it was called (see {@link TraceLog})
 */
const FAIL = -1;
/**
 * thrown by a matcher when the value must be validated by the interpreter (src/validation/match.ts): a construct the
 * compiled matchers do not handle (a selector type, see {@link interpreted}), or references nested deeper than
 * {@link maxDepth}. it aborts the whole match: {@link matchCompiled} returns false, {@link traceCompiled} returns null
 */
const BAIL = Object.freeze({ bail: true });
/**
 * the maximum depth of the references being matched: deeper, the interpreter validates the value
 */
const maxDepth = 256;
/**
 * the matchers of the definitions, by index (see {@link builders})
 */
const matchers = [];
/**
 * the matcher of a definition, built once
 * @param index
 */
function definition(index) {
    return (matchers[index] ??= builders[index]());
}
/**
 * a reference to a definition: `<color>`, `<'border-width'>`, `<rgb()>`. the definition is compiled when it is first
 * matched (the definitions reference each other, some recursively). `ref(39)` is the definition `keys[39]` of
 * ./syntaxes.ts.
 *
 * the references being matched are counted (`c.depth`): deeper than {@link maxDepth}, it throws {@link BAIL}. when the
 * match is traced, a reference that matches at least one token adds an entry, `<name>` for a type or a function and
 * `<'name'>` for a property, before the entries of the syntaxes it contains
 * @param index the index of the definition in `keys`
 * @returns a matcher of the definition
 */
function ref(index) {
    let matcher = null;
    return (c, p) => {
        if (++c.depth > maxDepth) {
            throw BAIL;
        }
        const trace = c.trace;
        if (trace === null) {
            const result = (matcher ??= definition(index))(c, p);
            c.depth--;
            return result;
        }
        // the entry precedes the entries of the syntaxes it contains: its tokens are set when it matches
        const mark = trace.entries.length;
        trace.entries.push((definitionNames[index] ??= traceNameId(definitionName(keys[index]))), trace.depth, 0, 0);
        trace.depth++;
        const result = (matcher ??= definition(index))(c, p);
        trace.depth--;
        c.depth--;
        // a syntax that matches no token is not traced
        if (result <= p) {
            trace.entries.length = mark;
            return result;
        }
        trace.entries[mark + 2] = firstPosition(c, p);
        trace.entries[mark + 3] = lastPosition(c, result - 1);
        return result;
    };
}
/**
 * a definition the compiler could not compile (a selector type, see `rawTypes` in ./builtins.ts): it throws
 * {@link BAIL}, the interpreter validates the value
 */
const interpreted = () => {
    throw BAIL;
};
/**
 * an empty syntax: it matches no token and never fails. it returns its position
 */
const empty = (_c, p) => p;
/**
 * a sequence of syntaxes, juxtaposed in the value definition syntax: `<length> <color>`. every item must match, in
 * order, each one from the position the previous one ended. when the tokens are consumed before the end of the
 * sequence, the remaining items must be nullable (optional): `<length> <color>?` matches `1px`.
 *
 * generated as `seq([leaf("length"), opt(leaf("color"))], [0, 1])`
 * @param items the matchers of the items
 * @param nullable nullable[i] is 1 when the items from i are all nullable
 * @returns the position after the last item, {@link FAIL} if an item does not match
 */
function seq(items, nullable) {
    const length = items.length;
    if (length === 1) {
        const item = items[0];
        const optional = nullable[0] === 1;
        return (c, p) => (p >= c.len ? (optional ? p : FAIL) : item(c, p));
    }
    return (c, p) => {
        const mark = traceMark(c);
        for (let i = 0; i < length; i++) {
            if (p >= c.len) {
                if (nullable[i] === 1) {
                    return p;
                }
                untrace(c, mark);
                return FAIL;
            }
            p = items[i](c, p);
            if (p < 0) {
                untrace(c, mark);
                return FAIL;
            }
        }
        return p;
    };
}
/**
 * alternatives, separated by `|` in the value definition syntax: `<length> | auto`. the alternatives are matched from
 * the same position, the one that matches the most tokens wins (the first one when they match as many tokens). the
 * search stops at the first alternative that matches all the tokens.
 *
 * generated as `alt([leaf("length"), kw("auto")])`. when the match is traced, only the entries of the alternative
 * that wins are kept
 * @param alternatives the matchers of the alternatives
 * @returns the position after the best alternative, {@link FAIL} if no alternative matches
 */
function alt(alternatives) {
    const length = alternatives.length;
    return (c, p) => {
        let best = FAIL;
        if (c.trace !== null) {
            return traceAlternatives(c, alternatives, p);
        }
        for (let i = 0; i < length; i++) {
            const result = alternatives[i](c, p);
            if (result > best) {
                best = result;
                if (result >= c.len) {
                    break;
                }
            }
        }
        return best;
    };
}
/**
 * {@link alt} when the match is traced: the entries of the alternative that matches the most tokens are kept
 * @param c
 * @param alternatives
 * @param p
 */
function traceAlternatives(c, alternatives, p) {
    const entries = c.trace.entries;
    const mark = entries.length;
    let best = FAIL;
    let kept = [];
    for (let i = 0; i < alternatives.length; i++) {
        const result = alternatives[i](c, p);
        if (result > best) {
            best = result;
            kept = entries.slice(mark);
        }
        entries.length = mark;
        if (result >= c.len && result === best) {
            break;
        }
    }
    for (let i = 0; i < kept.length; i++) {
        entries.push(kept[i]);
    }
    return best;
}
/**
 * the lowercase value of an ident token, null for another token
 * @param c
 * @param token
 */
function identValue(c, token) {
    // `none` is a constant that matches `<image>`: it is the keyword `none` too (`<image> | none`)
    return c.arena.dataTypes[token] === EnumToken.IdenTokenType || isImageConstant(c.arena, token)
        ? lowercase(c.arena.resolveString(c.arena.stringValue[token]))
        : null;
}
/**
 * a keyword: `auto`, `solid`. the keyword is matched ignoring the case, and the token is rewritten with its canonical
 * spelling, the spelling of the syntax: `AUTO` is rendered `auto`, `a4` is rendered `A4` (`<page-size>`). a token that
 * is not an identifier does not match, except `none`, which is also an image constant (`<image> | none`).
 *
 * generated as `kw("auto")`. a keyword is not traced: the trace contains the type or the property it belongs to
 * @param value the keyword, as it is written in the syntax
 * @returns a matcher of one token
 */
function kw(value) {
    const lower = lowercase(value);
    return (c, p) => {
        const substituted = substitute(c, p);
        if (substituted !== FAIL) {
            return substituted;
        }
        if (identValue(c, c.toks[p]) === lower) {
            const canonical = c.arena.internString(value);
            // enforce case
            if (canonical !== c.arena.stringValue[c.toks[p]]) {
                c.arena.stringValue[c.toks[p]] = canonical;
            }
            return p + 1;
        }
        return FAIL;
    };
}
/**
 * alternative keywords: `solid | dashed | dotted`, compiled into one map lookup instead of an {@link alt} of
 * {@link kw}. the keyword is matched ignoring the case and rewritten with its canonical spelling, like {@link kw}.
 *
 * generated as `kws(["solid", "dashed", "dotted"])`. the keywords are not traced
 * @param values the keywords, as they are written in the syntax
 * @returns a matcher of one token
 */
function kws(values) {
    // the spelling of the syntax, by lowercase keyword: the first one wins
    const spellings = new Map();
    for (const value of values) {
        if (!spellings.has(lowercase(value))) {
            spellings.set(lowercase(value), value);
        }
    }
    return (c, p) => {
        const substituted = substitute(c, p);
        if (substituted !== FAIL) {
            return substituted;
        }
        const value = identValue(c, c.toks[p]);
        const spelling = value === null ? undefined : spellings.get(value);
        if (spelling !== undefined) {
            const canonical = c.arena.internString(spelling);
            // enforce case
            if (canonical !== c.arena.stringValue[c.toks[p]]) {
                c.arena.stringValue[c.toks[p]] = canonical;
            }
            return p + 1;
        }
        return FAIL;
    };
}
/**
 * an optional syntax, `?` in the value definition syntax: `<color>?`. it matches the syntax, or no token.
 *
 * generated as `opt(leaf("color"))`
 * @param matcher
 * @returns the position after the syntax, or the position itself when the syntax does not match: it never fails
 */
function opt(matcher) {
    return (c, p) => {
        const result = matcher(c, p);
        return result < 0 ? p : result;
    };
}
/**
 * a repeated syntax: `*` (zero or more times) or `+` (one or more times) in the value definition syntax:
 * `<length>+`. the syntax is matched as many times as it matches, greedily: the repetition does not backtrack. it
 * stops when the syntax does not match, or matches no token (see matchRepeatableSyntax() in src/validation/match.ts).
 *
 * generated as `rep(leaf("length"), false)` for `+`, `rep(leaf("length"), true)` for `*`
 * @param item the matcher of the repeated syntax
 * @param zero true for `*`: zero matches are allowed
 * @returns the position after the last match, {@link FAIL} when `+` matches nothing
 */
function rep(item, zero) {
    return (c, p) => {
        let matched = false;
        while (true) {
            const result = item(c, p);
            if (result < 0) {
                break;
            }
            matched = true;
            if (result >= c.len) {
                p = c.len;
                break;
            }
            // no token matched
            if (result === p) {
                break;
            }
            p = result;
        }
        return matched || zero ? p : FAIL;
    };
}
/**
 * a syntax repeated from min to max times, `{n}` or `{min,max}` in the value definition syntax: `<length>{1,4}`
 * (see matchOccurenceSyntax() in src/validation/match.ts). the syntax is matched greedily, at most max times.
 *
 * generated as `occ(leaf("length"), 1, 4)`. `{2}` is `occ(item, 2, 2)`
 * @param item the matcher of the repeated syntax
 * @param min the minimum number of matches
 * @param max the maximum number of matches, `Infinity` for `{min,}`
 * @returns the position after the last match, {@link FAIL} when it matches fewer than min times
 */
function occ(item, min, max) {
    return (c, p) => {
        const mark = traceMark(c);
        let count = 0;
        do {
            const result = item(c, p);
            if (result < 0) {
                break;
            }
            count++;
            if (result >= c.len) {
                p = c.len;
                break;
            }
            if (result === p) {
                break;
            }
            p = result;
            if (count === max) {
                break;
            }
        } while (p < c.len);
        if (count === 0 || count < min || count > max) {
            untrace(c, mark);
            return FAIL;
        }
        return p;
    };
}
/**
 * the end of a comma separated item: the position of the comma that follows the item (the items may contain commas)
 * @param c
 * @param p
 * @param commas the number of commas of an item
 */
function itemEnd(c, p, commas) {
    let depth = 0;
    for (let i = p; i < c.len; i++) {
        const type = c.arena.dataTypes[c.toks[i]];
        if (type === EnumToken.StartParensTokenType || isFunctionDefType(type)) {
            depth++;
        }
        else if (type === EnumToken.EndParensTokenType) {
            depth--;
        }
        else if (depth === 0 && type === EnumToken.CommaTokenType && commas-- === 0) {
            return i;
        }
    }
    return c.len;
}
/**
 * a comma separated list, `#` in the value definition syntax: `<shadow>#`, `<length>#{1,4}` (see matchListSyntax() in
 * src/validation/match.ts). each item is matched up to the next comma that is not nested in a function or in
 * parentheses: an item that contains commas (`commas`) is matched up to the comma after its own commas. the list ends
 * with the first item that does not match all the tokens before its comma: the next syntax matches the rest.
 *
 * generated as `list(leaf("length"), 1, 4, 0)` for `<length>#{1,4}`, `list(item, 1, Infinity, 0)` for `#`
 * @param item the matcher of an item
 * @param min the minimum number of items
 * @param max the maximum number of items
 * @param commas the number of commas inside an item
 * @returns the position after the last item, {@link FAIL} when it has fewer than min items
 */
function list(item, min, max, commas) {
    return (c, p) => {
        const mark = traceMark(c);
        const len = c.len;
        let count = 0;
        // the position of the comma that precedes the item being matched: a comma is followed by an item, the comma
        // that is not followed by an item is not part of the list. `a,` is not `<ident>#`
        let comma = -1;
        while (true) {
            const end = itemEnd(c, p, commas);
            // BAIL aborts the whole match: the length is not restored
            c.len = end;
            const result = item(c, p);
            c.len = len;
            if (result < 0) {
                if (comma >= 0) {
                    p = comma;
                }
                break;
            }
            // the item does not match the tokens before the comma: the list ends with this item
            if (result < end) {
                if (result > p) {
                    count++;
                    p = result;
                }
                else if (comma >= 0) {
                    p = comma;
                }
                break;
            }
            count++;
            if (count === max) {
                p = end;
                break;
            }
            if (end >= len) {
                p = end;
                break;
            }
            // the comma
            comma = end;
            p = end + 1;
            if (p >= len) {
                p = comma;
                break;
            }
        }
        if (count === 0 || count < min) {
            untrace(c, mark);
            return FAIL;
        }
        return p;
    };
}
/**
 * the context passed to matchProperty(): the significant tokens, up to the end of the tokens being matched
 * @param c
 * @param p
 */
function leafContext(c, p) {
    if (c.leaf === null || c.leafLen !== c.len) {
        c.leaf = new ValidationTokenContext(c.arena, c.len === c.toks.length ? c.toks : c.toks.slice(0, c.len), p - 1);
        c.leafLen = c.len;
    }
    else {
        c.leaf.index = p - 1;
    }
    return c.leaf;
}
/**
 * the token types matched by the numeric types without calc() and the css wide keywords: the matchers of these types
 * do not call matchProperty() for the other tokens (see {@link leaf})
 */
const numericTypes = {
    number: (_c, _t, type) => type === EnumToken.NumberTokenType,
    integer: (c, t, type) => type === EnumToken.NumberTokenType && Number.isInteger(Number(c.arena.numericValue[t])),
    zero: (c, t, type) => type === EnumToken.NumberTokenType && c.arena.numericValue[t] === 0,
    length: (c, t, type) => type === EnumToken.LengthTokenType ||
        type === EnumToken.UserDefinedDimensionTokenType ||
        (type === EnumToken.NumberTokenType && c.arena.numericValue[t] === 0),
    percentage: (_c, _t, type) => type === EnumToken.PercentageTokenType,
    "length-percentage": (c, t, type) => type === EnumToken.PercentageTokenType ||
        type === EnumToken.LengthTokenType ||
        type === EnumToken.UserDefinedDimensionTokenType ||
        (type === EnumToken.NumberTokenType && c.arena.numericValue[t] === 0),
    angle: (_c, _t, type) => type === EnumToken.AngleTokenType || type === EnumToken.UserDefinedDimensionTokenType,
    "angle-percentage": (_c, _t, type) => type === EnumToken.AngleTokenType ||
        type === EnumToken.UserDefinedDimensionTokenType ||
        type === EnumToken.PercentageTokenType,
    time: (_c, _t, type) => type === EnumToken.TimeTokenType || type === EnumToken.UserDefinedDimensionTokenType,
    flex: (_c, _t, type) => type === EnumToken.FlexTokenType || type === EnumToken.UserDefinedDimensionTokenType,
    resolution: (_c, _t, type) => type === EnumToken.ResolutionTokenType,
    frequency: (_c, _t, type) => type === EnumToken.FrequencyTokenType,
    string: (_c, _t, type) => type === EnumToken.StringTokenType,
    "dashed-ident": (_c, _t, type) => type === EnumToken.DashedIdenTokenType,
    "custom-property-name": (_c, _t, type) => type === EnumToken.DashedIdenTokenType,
};
/**
 * true if a token is a substitution function: `var()`, `env()`, `if()`, `attr()`, a custom function `--name()`. the
 * value of the function is not known: it may stand for any number of values
 * @param type
 *
 * @internal
 */
function isSubstitution(type) {
    return (type === EnumToken.WildCardFunctionTokenType ||
        type === EnumToken.WildCardFunctionTokenDefType ||
        type === EnumToken.AttrFunctionTokenType ||
        type === EnumToken.AttrFunctionTokenDefType ||
        type === EnumToken.CustomFunctionTokenType ||
        type === EnumToken.CustomFunctionTokenDefType);
}
/**
 * the name of the entry of a substitution function: `<var()>`, `<--name()>`
 * @param arena
 * @param token
 *
 * @internal
 */
function substitutionName(arena, token) {
    return traceNameId(`<${lowercase(arena.resolveString(arena.stringValue[token]))}()>`);
}
/**
 * the position after a substitution function: after its closing parenthesis when its arguments follow it
 * @param c
 * @param p the position of the function
 * @returns {@link FAIL} if the function is not closed
 */
function substitutionEnd(c, p) {
    if (!isFunctionDefType(c.arena.dataTypes[c.toks[p]])) {
        return p + 1;
    }
    const close = closingParens(c, p);
    return close === -1 ? FAIL : close + 1;
}
/**
 * a substitution function (`var()`, `env()`, `if()`, `attr()`, `--name()`) that stands for one value of a syntax, when
 * the match is not traced: a keyword, a type, a function. its arguments are validated like the interpreter does (see
 * isValidSubstitution() in ../match.ts), they are its children or they follow it up to its closing parenthesis. a
 * function that is not closed is validated by the interpreter ({@link BAIL}). a substitution that stands for a part
 * of a value or for several values is not matched: the interpreter validates the value
 * @param c
 * @param p
 * @returns the position after the function, {@link FAIL} if the token is not a substitution function, if its arguments
 * are not valid or if the match is traced
 */
function substitute(c, p) {
    if (c.trace !== null || p >= c.len) {
        return FAIL;
    }
    const token = c.toks[p];
    const type = c.arena.dataTypes[token];
    if (!isSubstitution(type)) {
        return FAIL;
    }
    // the arguments of a function being validated follow it, up to its closing parenthesis
    if (isFunctionDefType(type)) {
        const close = closingParens(c, p);
        if (close === -1) {
            throw BAIL;
        }
        return isValidSubstitution(c.arena, token, c.toks.slice(p + 1, close), c.options) ? close + 1 : FAIL;
    }
    return isValidSubstitution(c.arena, token, null, c.options) ? p + 1 : FAIL;
}
/**
 * a type validated by the code of the interpreter (matchProperty() in src/validation/match.ts) instead of its
 * definition: the built-in types (`<number>`, `<length>`, `<color>`, `<url>`, ...) and the types whose definition is
 * not enough to validate them (see ./builtins.ts). the numeric types are matched here when the token is neither an
 * identifier (a css wide keyword is accepted by every type) nor a math function (`calc()`, validated by its type).
 * the selector types (`rawTypes`) are {@link interpreted}.
 *
 * generated as `leaf("length")`. when the match is traced, the type adds an entry `<length>`: the syntaxes matched by
 * matchProperty() are not traced
 * @param name the name of the type, without the brackets
 * @returns a matcher of the tokens of one value of the type
 */
function leaf(name) {
    if (rawTypes.has(name)) {
        return interpreted;
    }
    const property = {
        typ: ValidationTokenEnum.PropertyType,
        val: name,
    };
    const fast = numericTypes[name] ?? null;
    let nameId = -1;
    const color = name === "color" || name === "color-function";
    const matcher = (c, p) => {
        const token = c.toks[p];
        const type = c.arena.dataTypes[token];
        // a color function whose arguments follow it: its arguments are checked when the color is parsed, after the
        // validation (see checkColor() in src/parser/utils/declaration.ts)
        if (color && type === EnumToken.ColorFunctionTokenDefType && isCheckedColor(c, token)) {
            const close = closingParens(c, p);
            return close === -1 ? FAIL : close + 1;
        }
        if (fast !== null &&
            type !== EnumToken.IdenTokenType &&
            type !== EnumToken.MathFunctionTokenType &&
            type !== EnumToken.MathFunctionTokenDefType) {
            return fast(c, token, type) ? p + 1 : FAIL;
        }
        const context = leafContext(c, p);
        const result = matchProperty(c.arena, property, context, c.options);
        if (!result.success) {
            return FAIL;
        }
        return context.index >= c.len ? c.len : context.index + 1;
    };
    return (c, p) => {
        const substituted = substitute(c, p);
        if (substituted !== FAIL) {
            return substituted;
        }
        // a substitution function stands for one value of the type when the match is traced
        if (c.trace !== null && p < c.len && isSubstitution(c.arena.dataTypes[c.toks[p]])) {
            const end = substitutionEnd(c, p);
            if (end !== FAIL) {
                c.trace.entries.push(nameId === -1 ? (nameId = traceNameId(`<${name}>`)) : nameId, c.trace.depth, firstPosition(c, p), lastPosition(c, end - 1), substitutionName(c.arena, c.toks[p]), c.trace.depth + 1, firstPosition(c, p), lastPosition(c, end - 1));
                return end;
            }
        }
        const result = matcher(c, p);
        // the type is traced, not the syntaxes that matchProperty() matched
        if (c.trace !== null && result > p) {
            c.trace.entries.push(nameId === -1 ? (nameId = traceNameId(`<${name}>`)) : nameId, c.trace.depth, firstPosition(c, p), lastPosition(c, result - 1));
        }
        return result;
    };
}
/**
 * the color functions whose arguments are all checked when the color is parsed (see checkColor() in
 * src/parser/utils/declaration.ts): the compiled matchers do not validate them. `light-dark()`, `alpha()` and the other
 * functions are validated by the interpreter
 */
const checkedColors = new Set([
    "rgb",
    "rgba",
    "hsl",
    "hsla",
    "hwb",
    "lab",
    "lch",
    "oklab",
    "oklch",
    "color",
    "color-mix",
]);
/**
 * true if a color function is checked when it is parsed, see {@link checkedColors}. `parseColor: false` does not parse
 * the colors
 * @param c
 * @param token
 */
function isCheckedColor(c, token) {
    return c.options.parseColor !== false && checkedColors.has(lowercase(c.arena.resolveString(c.arena.stringValue[token])));
}
/**
 * see isInRange() in src/validation/match.ts
 * @param c
 * @param token
 * @param min
 * @param max
 * @param unit the unit of a dimension range, its token type
 */
function inRange(c, token, min, max, unit) {
    const type = c.arena.dataTypes[token];
    if (type === EnumToken.MathFunctionTokenType ||
        type === EnumToken.MathFunctionTokenDefType ||
        type === EnumToken.WildCardFunctionTokenType ||
        type === EnumToken.WildCardFunctionTokenDefType ||
        type === EnumToken.AttrFunctionTokenType ||
        type === EnumToken.AttrFunctionTokenDefType) {
        return true;
    }
    let success = !c.arena.hasFraction(token) && c.arena.numericValue[token] >= min;
    if (unit !== null) {
        success = type === EnumToken[unit];
    }
    return success && c.arena.numericValue[token] <= max;
}
/**
 * a type with a range, `[min,max]` in the value definition syntax: `<integer [1,∞]>`, `<time [0s,∞]>`. the type is
 * matched, then the value of its first token is checked against the range (see isInRange() in
 * src/validation/match.ts): a value out of the range fails even if the type is optional. a math function, `attr()`
 * or a substitution function is not checked: its value is not known.
 *
 * generated as `rng(leaf("integer"), [1, Infinity, null, true], false)`
 * @param matcher the matcher of the type
 * @param bounds [min, max, the token type of the unit (`"Time"`) or null, true when the range has a minimum]
 * @param optional the type is optional: when it does not match, no token is matched
 * @returns the position after the type, {@link FAIL} when it does not match (and is not optional) or is out of range
 */
function rng(matcher, bounds, optional) {
    const [min, max, unit] = bounds;
    return (c, p) => {
        const mark = traceMark(c);
        const result = matcher(c, p);
        if (result < 0) {
            return optional ? p : FAIL;
        }
        if (inRange(c, c.toks[p], min, max, unit)) {
            return result;
        }
        untrace(c, mark);
        return FAIL;
    };
}
/**
 * the significant tokens of a list of tokens: the whitespace and the comments are skipped, a trailing `!important` is
 * removed (see createValidationContext())
 * @param arena
 * @param tokens
 * @param result
 */
function significantTokens(arena, tokens, result) {
    for (let i = 0; i < tokens.length; i++) {
        const type = arena.dataTypes[tokens[i]];
        if (type !== EnumToken.WhitespaceTokenType &&
            type !== EnumToken.CommentTokenType &&
            type !== EnumToken.CDOCOMMTokenType) {
            result.push(tokens[i]);
        }
    }
    if (result.length > 0 && arena.dataTypes[result[result.length - 1]] === EnumToken.ImportantTokenType) {
        result.pop();
    }
    return result;
}
/**
 * the position of the parenthesis that closes the function at a position: the arguments of a function are not nested
 * in the tokens being validated, they follow the function token (see peekRange()). -1 if the function is not closed
 * @param c
 * @param p
 */
function closingParens(c, p) {
    let depth = 0;
    for (let i = p; i < c.len; i++) {
        const type = c.arena.dataTypes[c.toks[i]];
        if (type === EnumToken.StartParensTokenType || isFunctionDefType(type)) {
            depth++;
        }
        else if (type === EnumToken.EndParensTokenType && --depth === 0) {
            return i;
        }
    }
    return -1;
}
/**
 * match the arguments of a function, from p to end (excluded)
 * @param c
 * @param matcher
 * @param p
 * @param end
 * @returns true if the matcher matches all the tokens
 */
function matchRange(c, matcher, p, end) {
    const len = c.len;
    // BAIL aborts the whole match: the length is not restored
    c.len = end;
    const result = matcher(c, p);
    c.len = len;
    return result === end;
}
/**
 * a function written inline in a definition: `snap-interval( <length>, <length> )` in a property syntax. the token
 * must be a function with this name (ignoring the case), and its arguments must match `args` exactly. the arguments
 * of a function token are its children; while a declaration is parsed, they follow the function token up to the
 * closing parenthesis, and are matched there.
 *
 * generated as `fn("snapinterval", seq([leaf("length"), comma, leaf("length")], [0, 0, 0]))`. the function itself is
 * not traced: the syntaxes of its arguments are
 * @param name the name of the function, in lowercase
 * @param args the matcher of the arguments
 * @returns the position after the function, {@link FAIL} if the name or the arguments do not match
 */
function fn(name, args) {
    return (c, p) => {
        const substituted = substitute(c, p);
        if (substituted !== FAIL) {
            return substituted;
        }
        const token = c.toks[p];
        const type = c.arena.dataTypes[token];
        if ((!isFunctionDefType(type) && !funcLike.includes(type) && !funcTypes.includes(type)) ||
            lowercase(c.arena.resolveString(c.arena.stringValue[token])) !== name) {
            return FAIL;
        }
        const mark = traceMark(c);
        if (isFunctionDefType(type)) {
            const close = closingParens(c, p);
            if (close !== -1 && matchRange(c, args, p + 1, close)) {
                return close + 1;
            }
            untrace(c, mark);
            return FAIL;
        }
        const toks = significantTokens(c.arena, c.arena.tokens(token), []);
        const sub = {
            arena: c.arena,
            toks,
            len: toks.length,
            options: c.options,
            depth: c.depth,
            leaf: null,
            leafLen: -1,
            trace: c.trace,
            // the arguments follow the function
            positions: c.trace === null ? null : tracePositions(c.arena, toks, firstPosition(c, p) + 1),
        };
        if (args(sub, 0) === toks.length) {
            return p + 1;
        }
        untrace(c, mark);
        return FAIL;
    };
}
/**
 * a function definition referenced as a type: `<rgb()>`, `<anchor()>`. the token must be a function with this name
 * (ignoring the case), the definition of the function (`rgb( ... )`) is matched with the function token and its
 * arguments.
 *
 * generated as `fndef("rgb", ref(961))`: the reference traces the function as `<rgb()>`
 * @param name the name of the function, in lowercase
 * @param syntax the matcher of the definition of the function, null when it is not defined
 * @returns the position after the function, {@link FAIL} if the function does not match
 */
function fndef(name, syntax) {
    return (c, p) => {
        const substituted = substitute(c, p);
        if (substituted !== FAIL) {
            return substituted;
        }
        const token = c.toks[p];
        const type = c.arena.dataTypes[token];
        if (syntax === null || lowercase(c.arena.resolveString(c.arena.stringValue[token])) !== name) {
            return FAIL;
        }
        const mark = traceMark(c);
        if (isFunctionDefType(type)) {
            const close = closingParens(c, p);
            if (close !== -1 && matchRange(c, syntax, p, close + 1)) {
                return close + 1;
            }
            untrace(c, mark);
            return FAIL;
        }
        if (!isFunctionType(type)) {
            return FAIL;
        }
        const sub = {
            arena: c.arena,
            toks: [token],
            len: 1,
            options: c.options,
            depth: c.depth,
            leaf: null,
            leafLen: -1,
            trace: c.trace,
            positions: c.trace === null ? null : { first: [firstPosition(c, p)], last: [lastPosition(c, p)] },
        };
        if (syntax(sub, 0) === 1) {
            return p + 1;
        }
        untrace(c, mark);
        return FAIL;
    };
}
/**
 * a literal number or dimension of a definition: `0` in `<length> | 0`, `90deg`. the token must have exactly this
 * value, without a fraction, and the same unit (ignoring the case). see isLiteralNumber() in src/validation/match.ts.
 *
 * generated as `num(0, null, null)`, `num(90, "AngleTokenType", "deg")`. literals are not traced
 * @param value the number
 * @param unit the token type of a dimension, null for a number
 * @param unitText the unit of a dimension, null for a number
 * @returns a matcher of one token
 */
function num(value, unit, unitText) {
    const unitType = unit === null ? null : EnumToken[unit];
    const lowerUnit = unitText === null ? null : unitText.toLowerCase();
    return (c, p) => {
        const token = c.toks[p];
        if (c.arena.hasFraction(token) || c.arena.numericValue[token] !== value) {
            return FAIL;
        }
        if (unitType === null) {
            return c.arena.dataTypes[token] === EnumToken.NumberTokenType ? p + 1 : FAIL;
        }
        return c.arena.dataTypes[token] === unitType &&
            lowerUnit !== null &&
            c.arena.stringEqualsIgnoreCase(c.arena.unit[token], lowerUnit)
            ? p + 1
            : FAIL;
    };
}
/**
 * a quoted literal of a definition: `'+'`, `'/'`, `','`. the delimiters `+` and `-` match their operator tokens, the
 * other literals match a literal token with the same text.
 *
 * generated as `str("+")`. literals are not traced
 * @param value the text of the literal
 * @returns a matcher of one token
 */
function str(value) {
    return (c, p) => {
        const token = c.toks[p];
        switch (c.arena.dataTypes[token]) {
            case EnumToken.Add:
                return value === "+" ? p + 1 : FAIL;
            case EnumToken.Sub:
                return value === "-" ? p + 1 : FAIL;
            case EnumToken.LiteralTokenType:
                return c.arena.resolveString(c.arena.stringValue[token]) === value ? p + 1 : FAIL;
            case EnumToken.Plus:
                return p + 1;
        }
        return FAIL;
    };
}
/**
 * a token of a type
 * @param type
 */
function tokenType(type) {
    return (c, p) => (c.arena.dataTypes[c.toks[p]] === type ? p + 1 : FAIL);
}
/**
 * the `,` of a definition: `<length> , <length>`. literals are not traced
 */
const comma = tokenType(EnumToken.CommaTokenType);
/**
 * the `:` token of a definition. literals are not traced
 */
const colon = tokenType(EnumToken.ColonTokenType);
/**
 * the `(` token of a definition. literals are not traced
 */
const openParens = tokenType(EnumToken.StartParensTokenType);
/**
 * the `)` token of a definition. literals are not traced
 */
const closeParens = tokenType(EnumToken.EndParensTokenType);
/**
 * the `/` separator of a definition: `<'font-size'> [ / <'line-height'> ]?`. it matches a literal `/` token.
 * literals are not traced
 */
const slash = (c, p) => {
    const token = c.toks[p];
    return c.arena.dataTypes[token] === EnumToken.LiteralTokenType &&
        c.arena.resolveString(c.arena.stringValue[token]) === "/"
        ? p + 1
        : FAIL;
};
/**
 * an optional group, `[ ... ]?` in the value definition syntax: `[ / <'line-height'> ]?`. the same as {@link opt}: the
 * compiler emits it for the groups
 * @param group the matcher of the group
 */
function optGroup(group) {
    return opt(group);
}
/**
 * the optional items of a list followed by its last item: `<bg-layer>#? , <final-bg-layer>` is compiled into
 * `optList(seq([bg-layer, comma]))` followed by the last item, `[ <bg-layer> , ]*`. the items followed by a comma are
 * matched as long as they match, the last item is left to the next syntax.
 * @param group the matcher of an item followed by a comma
 * @returns the position after the last matched item: it never fails
 */
function optList(group) {
    return (c, p) => {
        while (p < c.len) {
            const result = group(c, p);
            if (result <= p) {
                break;
            }
            p = result;
        }
        return p;
    };
}
/**
 * syntaxes in any order: `a || b` (one or more of the syntaxes, in any order) and `a && b` (all the syntaxes, in any
 * order) in the value definition syntax: `<line-width> || <line-style> || <color>`. every order is searched, the one
 * that matches the most tokens wins (see searchUnorderedSyntaxes() in src/validation/match.ts). the match of an
 * operand at a position is memoized: an operand is matched once per position. with `&&`, the operands that are not
 * matched must be nullable.
 *
 * generated as `unordered([ref(39), ref(40), leaf("color")], [0, 0, 0], false)` for `||`, with `true` for `&&`. when
 * the match is traced, only the entries of the operands of the order that wins are kept
 * @param operands the matchers of the operands
 * @param nullable nullable[i] is 1 when the operand i may match no token
 * @param all true for `&&`, false for `||`
 * @returns the position after the operands of the best order, {@link FAIL} if no operand matches
 */
function unordered(operands, nullable, all) {
    const count = operands.length;
    const allNullable = nullable.every((value) => value === 1);
    return (c, p) => {
        const size = c.len + 1;
        // the position after an operand, by operand and position. -2: not matched yet
        const memo = new Int32Array(count * size).fill(-2);
        const remaining = [];
        for (let i = 0; i < count; i++) {
            remaining.push(i);
        }
        if (c.trace !== null) {
            const kept = [];
            const traced = searchTraced(c, operands, nullable, all, remaining, p, memo, [], size, kept);
            if (traced >= 0) {
                for (let i = 0; i < kept.length; i++) {
                    c.trace.entries.push(kept[i]);
                }
                return traced;
            }
            return all && allNullable ? p : FAIL;
        }
        const best = search(c, operands, nullable, all, remaining, p, memo, size);
        if (best >= 0) {
            return best;
        }
        return all && allNullable ? p : FAIL;
    };
}
/**
 * the position after the operands that match the most tokens, -1 if no operand matches
 */
function search(c, operands, nullable, all, remaining, p, memo, size) {
    let best = -1;
    for (let k = 0; k < remaining.length; k++) {
        const operand = remaining[k];
        const key = operand * size + p;
        let next = memo[key];
        if (next === -2) {
            next = p < c.len ? operands[operand](c, p) : FAIL;
            // the operand must match a token
            if (next <= p) {
                next = -1;
            }
            memo[key] = next;
        }
        if (next < 0) {
            continue;
        }
        const rest = remaining.slice(0, k).concat(remaining.slice(k + 1));
        let complete = true;
        if (all) {
            for (let i = 0; i < rest.length; i++) {
                if (nullable[rest[i]] !== 1) {
                    complete = false;
                    break;
                }
            }
        }
        if (next < c.len && rest.length > 0) {
            const deeper = search(c, operands, nullable, all, rest, next, memo, size);
            if (deeper >= 0) {
                if (deeper >= c.len) {
                    return deeper;
                }
                if (deeper > best) {
                    best = deeper;
                }
            }
        }
        if (complete) {
            if (next >= c.len) {
                return next;
            }
            if (next > best) {
                best = next;
            }
        }
    }
    return best;
}
/**
 * {@link search} when the match is traced: the entries of the operands are memoized with their position, `kept`
 * receives the entries of the operands of the best order
 * @param memoEntries the entries of an operand matched at a position, by key (see `memo`)
 * @param kept
 */
function searchTraced(c, operands, nullable, all, remaining, p, memo, memoEntries, size, kept) {
    const entries = c.trace.entries;
    let best = -1;
    let bestEntries = [];
    for (let k = 0; k < remaining.length; k++) {
        const operand = remaining[k];
        const key = operand * size + p;
        let next = memo[key];
        if (next === -2) {
            const mark = entries.length;
            next = p < c.len ? operands[operand](c, p) : FAIL;
            // the operand must match a token
            if (next <= p) {
                next = -1;
            }
            memo[key] = next;
            memoEntries[key] = next < 0 ? [] : entries.slice(mark);
            entries.length = mark;
        }
        if (next < 0) {
            continue;
        }
        const own = memoEntries[key];
        const rest = remaining.slice(0, k).concat(remaining.slice(k + 1));
        let complete = true;
        if (all) {
            for (let i = 0; i < rest.length; i++) {
                if (nullable[rest[i]] !== 1) {
                    complete = false;
                    break;
                }
            }
        }
        if (next < c.len && rest.length > 0) {
            const sub = [];
            const deeper = searchTraced(c, operands, nullable, all, rest, next, memo, memoEntries, size, sub);
            if (deeper >= 0) {
                if (deeper >= c.len) {
                    kept.push(...own, ...sub);
                    return deeper;
                }
                if (deeper > best) {
                    best = deeper;
                    bestEntries = own.concat(sub);
                }
            }
        }
        if (complete) {
            if (next >= c.len) {
                kept.push(...own);
                return next;
            }
            if (next > best) {
                best = next;
                bestEntries = own;
            }
        }
    }
    if (best >= 0) {
        kept.push(...bestEntries);
    }
    return best;
}
/**
 * the compiled matcher of a definition, by `group/name`
 */
let definitions = null;
/**
 * the compiled matcher of a definition: `compiledMatcher("declarations/border")`,
 * `compiledMatcher("syntaxes/color")`. the matcher is built when it is first requested
 * @param key `group/name`: the group is `declarations`, `syntaxes` or `types`
 * @returns the matcher, null if the definition is not compiled
 */
function compiledMatcher(key) {
    if (definitions === null) {
        definitions = new Map();
        for (let i = 0; i < keys.length; i++) {
            definitions.set(keys[i], i);
        }
    }
    const index = definitions.get(key);
    return index === undefined ? null : definition(index);
}
/**
 * the compiled definition of a syntax that is a single declaration, type or function (`<'border'>`, `<color>`,
 * `<rgb()>`), null for another syntax
 * @param syntax
 */
function definitionKey(syntax) {
    const declaration = syntax.match(/^\s*<'([\w-]+)'>\s*$/);
    if (declaration !== null) {
        return "declarations/" + lowercase(declaration[1]);
    }
    const type = syntax.match(/^\s*<([\w-]+(?:\(\))?)>\s*$/);
    if (type === null) {
        return null;
    }
    for (const group of ["syntaxes/", "types/"]) {
        if (compiledMatcher(group + type[1]) !== null) {
            return group + type[1];
        }
    }
    return null;
}
/**
 * match the tokens of a value with a compiled matcher
 * @param arena
 * @param matcher
 * @param tokens the value tokens
 * @param options
 * @returns true if the value is valid, false if the interpreter must validate it
 */
function matchCompiled(arena, matcher, tokens, options) {
    const toks = significantTokens(arena, tokens, []);
    // a css wide keyword (see matchSyntax())
    if (toks.length === 1 &&
        arena.dataTypes[toks[0]] === EnumToken.IdenTokenType &&
        isCssWideKeyword(arena.resolveString(arena.stringValue[toks[0]]))) {
        return true;
    }
    const c = {
        arena,
        toks,
        len: toks.length,
        options,
        depth: 0,
        leaf: null,
        leafLen: -1,
        trace: null,
        positions: null,
    };
    try {
        return matcher(c, 0) === toks.length;
    }
    catch (error) {
        if (error === BAIL) {
            return false;
        }
        throw error;
    }
}
/**
 * match the tokens of a value with the compiled matcher of a definition, and trace the syntaxes that matched the tokens
 * (see {@link TraceLog} and `Features.TRACE_VALIDATION`)
 * @param arena
 * @param key the definition, `group/name`
 * @param tokens the value tokens
 * @param options
 * @returns the trace, the definition first. null if the value does not match the compiled matcher, or if it must be
 * validated by the interpreter: the value is not traced
 */
function traceCompiled(arena, key, tokens, options) {
    const toks = significantTokens(arena, tokens, []);
    const entries = toks.length === 0 ? null : traceEntries(arena, key, toks, options);
    return entries === null ? null : buildTrace(arena, toks, entries);
}
/**
 * the entries of the trace of the compiled matcher of a definition, see {@link traceCompiled}
 * @param arena
 * @param key the definition, `group/name`
 * @param toks the significant tokens of the value
 * @param options
 * @returns the entries, their positions are the positions of flatTokens() in ../trace.ts. null if the value does not
 * match the compiled matcher
 */
function traceEntries(arena, key, toks, options) {
    const matcher = compiledMatcher(key);
    if (matcher === null) {
        return null;
    }
    const positions = tracePositions(arena, toks, 0);
    const trace = {
        entries: [traceNameId(definitionName(key)), 0, 0, lastPosition({ positions }, toks.length - 1)],
        depth: 1,
    };
    // a css wide keyword matches every property
    if (toks.length === 1 &&
        arena.dataTypes[toks[0]] === EnumToken.IdenTokenType &&
        isCssWideKeyword(arena.resolveString(arena.stringValue[toks[0]]))) {
        return trace.entries;
    }
    const c = {
        arena,
        toks,
        len: toks.length,
        options,
        depth: 0,
        leaf: null,
        leafLen: -1,
        trace,
        positions,
    };
    try {
        if (matcher(c, 0) !== toks.length) {
            return null;
        }
    }
    catch (error) {
        if (error === BAIL) {
            return null;
        }
        throw error;
    }
    return trace.entries;
}
/**
 * the trace of a valid value: the trace of its compiled matcher (see {@link traceCompiled}), or the definition and the
 * substitution functions of the value (`var()`, `env()`, ...) when the compiled matcher does not trace it (a
 * substitution function that stands for several values, a value validated by the interpreter)
 * @param arena
 * @param key the definition, `group/name`
 * @param tokens the value tokens
 * @param options
 * @returns null if the definition is not compiled, or the value has no significant token
 *
 * @internal
 */
function traceValid(arena, key, tokens, options) {
    if (compiledMatcher(key) === null) {
        return null;
    }
    const toks = significantTokens(arena, tokens, []);
    if (toks.length === 0) {
        return null;
    }
    const positions = tracePositions(arena, toks, 0);
    const c = { positions };
    const ranges = substitutionRanges(arena, toks, c);
    // a value of substitution functions only may stand for any value of the definition: they are not matched
    if (!onlySubstitutions(arena, toks)) {
        const compiled = traceEntries(arena, key, toks, options);
        if (compiled !== null) {
            return buildTrace(arena, toks, withSubstitutions(arena, toks, compiled, ranges, c));
        }
    }
    const entries = [traceNameId(definitionName(key)), 0, 0, lastPosition(c, toks.length - 1)];
    // the arguments of a math function are not entries: the parser changes them after the validation
    for (let i = 0; i < ranges.length; i += 3) {
        if (!insideMath(arena, toks, c, ranges[i + 1])) {
            entries.push(ranges[i], 1, ranges[i + 1], ranges[i + 2]);
        }
    }
    return buildTrace(arena, toks, entries);
}
/**
 * true if the significant tokens of a value are substitution functions and their arguments
 * @param arena
 * @param toks
 */
function onlySubstitutions(arena, toks) {
    for (let i = 0; i < toks.length; i++) {
        if (!isSubstitution(arena.dataTypes[toks[i]])) {
            return false;
        }
        // the arguments of a function being validated follow it
        if (isFunctionDefType(arena.dataTypes[toks[i]])) {
            for (let depth = 1; depth > 0 && i + 1 < toks.length;) {
                const type = arena.dataTypes[toks[++i]];
                if (type === EnumToken.StartParensTokenType || isFunctionDefType(type)) {
                    depth++;
                }
                else if (type === EnumToken.EndParensTokenType) {
                    depth--;
                }
            }
        }
    }
    return true;
}
/**
 * add the entries of the substitution functions that the entries do not contain: a substitution function in the
 * arguments of a function matched as a type (`rgb(var(--r) 0 0)` is a `<color>`) is an entry of the innermost entry that
 * contains it. the arguments of a math function are not entries: the parser changes them after the validation
 * @param arena
 * @param toks
 * @param entries
 * @param ranges see {@link substitutionRanges}
 * @param c the positions of the tokens
 */
function withSubstitutions(arena, toks, entries, ranges, c) {
    let result = entries;
    for (let r = 0; r < ranges.length; r += 3) {
        const start = ranges[r + 1];
        let inner = -1;
        for (let i = 0; i < result.length; i += 4) {
            if (result[i + 2] === start) {
                inner = -2;
                break;
            }
            if (result[i + 2] <= start && start <= result[i + 3] && (inner === -1 || result[i + 1] >= result[inner + 1])) {
                inner = i;
            }
        }
        if (inner < 0 || insideMath(arena, toks, c, start)) {
            continue;
        }
        result = [
            ...result.slice(0, inner + 4),
            ranges[r],
            result[inner + 1] + 1,
            start,
            ranges[r + 2],
            ...result.slice(inner + 4),
        ];
    }
    return result;
}
/**
 * true if a position is in the arguments of a math function
 * @param arena
 * @param toks
 * @param c the positions of the tokens
 * @param position
 */
function insideMath(arena, toks, c, position) {
    for (let i = 0; i < toks.length; i++) {
        const type = arena.dataTypes[toks[i]];
        if (type !== EnumToken.MathFunctionTokenType && type !== EnumToken.MathFunctionTokenDefType) {
            continue;
        }
        const first = firstPosition(c, i);
        let last = lastPosition(c, i);
        if (type === EnumToken.MathFunctionTokenDefType) {
            const close = closingParens({ arena, toks, len: toks.length }, i);
            last = close === -1 ? Infinity : lastPosition(c, close);
        }
        if (first < position && position <= last) {
            return true;
        }
    }
    return false;
}
/**
 * the substitution functions of a value: 3 numbers each, the name of the entry (see {@link substitutionName}), the
 * position of the function and the position of its last token
 * @param arena
 * @param toks
 * @param c the positions of the tokens
 */
function substitutionRanges(arena, toks, c) {
    const ranges = [];
    for (let i = 0; i < toks.length; i++) {
        if (!isSubstitution(arena.dataTypes[toks[i]])) {
            continue;
        }
        let end = i;
        // the arguments of a function being validated follow it
        if (isFunctionDefType(arena.dataTypes[toks[i]])) {
            for (let depth = 1; depth > 0 && end + 1 < toks.length;) {
                const type = arena.dataTypes[toks[++end]];
                if (type === EnumToken.StartParensTokenType || isFunctionDefType(type)) {
                    depth++;
                }
                else if (type === EnumToken.EndParensTokenType) {
                    depth--;
                }
            }
        }
        ranges.push(substitutionName(arena, toks[i]), firstPosition(c, i), lastPosition(c, end));
    }
    return ranges;
}

export { BAIL, FAIL, alt, closeParens, colon, comma, compiledMatcher, definitionKey, empty, fn, fndef, interpreted, isSubstitution, kw, kws, leaf, list, matchCompiled, num, occ, openParens, opt, optGroup, optList, ref, rep, rng, seq, slash, str, substitutionName, traceCompiled, traceValid, unordered };
