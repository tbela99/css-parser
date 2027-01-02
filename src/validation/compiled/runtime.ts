import type { ParserOptions, Token } from "../../@types/index.d.ts";
import type { AstArena } from "../../ast/arena.ts";
import { EnumToken } from "../../ast/types.ts";
import { lowercase } from "../../parser/utils/text.ts";
import { funcLike, isFunctionDefType, isFunctionType, isImageConstant } from "../../syntax/constants.ts";
import { ValidationTokenEnum } from "../parser/typedef.ts";
import type { ValidationPropertyToken } from "../parser/types.d.ts";
import { funcTypes, isCssWideKeyword, isValidSubstitution, matchProperty, ValidationTokenContext } from "../match.ts";
import { builders, keys } from "./syntaxes.ts";
import { rawTypes } from "./builtins.ts";
import { buildTrace, flatSize, isNestedFunction, traceNameId } from "../trace.ts";
import type { ValidationTrace } from "../trace.ts";

/**
 * the compiled matchers (see scripts/compile-syntax.ts). a matcher matches the tokens of a value from a position and
 * returns the position after the matched tokens, or {@link FAIL}. the positions are indexes in the significant tokens
 * of the value (the whitespace and the comments are skipped, like the interpreter does). a matcher throws
 * {@link BAIL} when the value must be validated by the interpreter (a construct it does not handle)
 *
 * a compiled matcher mirrors the syntax tree matched by the interpreter (src/validation/match.ts). its "valid" answer
 * is final, its "invalid" answer is not: the interpreter validates the value again and reports the errors
 */
export type Matcher = (c: MatchContext, p: number) => number;

/**
 * the value being matched
 */
export interface MatchContext {
    arena: AstArena;
    /**
     * the significant tokens of the value
     */
    toks: Token[];
    /**
     * the end of the tokens being matched: the items of a list are matched up to the next comma
     */
    len: number;
    options: ParserOptions;
    /**
     * the depth of the references being matched, see {@link ref}
     */
    depth: number;
    /**
     * the context passed to matchProperty(), see {@link leafContext}
     */
    leaf: ValidationTokenContext | null;
    leafLen: number;
    /**
     * the trace of the match, null when it is not traced (see {@link traceCompiled}). shared by the contexts of the
     * arguments of the functions
     */
    trace: TraceLog | null;
    /**
     * the position of each token in the trace (see {@link ValidationTrace}), and the position of its last token (the
     * closing parenthesis of a nested function). null: the position of a token is its index, the tokens are not nested
     */
    positions: TracePositions | null;
}

/**
 * the positions of the tokens of a context in the trace, see {@link MatchContext.positions}
 */
interface TracePositions {
    first: number[];
    last: number[];
}

/**
 * the position of the first token of a token of a context in the trace
 * @param c
 * @param i the index of the token
 */
function firstPosition(c: MatchContext, i: number): number {
    return c.positions === null ? i : c.positions.first[i];
}

/**
 * the position of the last token of a token of a context in the trace: the closing parenthesis of a nested function
 * @param c
 * @param i the index of the token
 */
function lastPosition(c: MatchContext, i: number): number {
    return c.positions === null ? i : c.positions.last[i];
}

/**
 * the positions in the trace of tokens that follow a position, see {@link MatchContext.positions}
 * @param arena
 * @param toks
 * @param start the position of the first token
 * @returns null if the tokens are not nested and start at 0
 */
function tracePositions(arena: AstArena, toks: Token[], start: number): TracePositions | null {
    if (start === 0 && !toks.some((token: Token) => isNestedFunction(arena, token))) {
        return null;
    }

    const first: number[] = [];
    const last: number[] = [];
    let position: number = start;

    for (const token of toks) {
        first.push(position);
        position += flatSize(arena, token);
        last.push(position - 1);
    }

    return { first, last };
}

/**
 * the trace of a match: the syntaxes that matched the tokens, in the order they are entered (a syntax precedes the
 * syntaxes it contains). an entry is 4 numbers: the index of the name of the syntax (see traceName() in ../trace.ts),
 * its depth (0: the syntax of the value), the position of the first and of the last token it matched (see
 * {@link ValidationTrace}). a matcher that fails leaves the entries as they were when it was called: the entries of the
 * syntaxes that are backtracked are removed
 */
export interface TraceLog {
    entries: number[];
    depth: number;
}

/**
 * the name of a compiled definition: `<'border'>` for a property, `<color>` for a type, `<rgb()>` for a function
 * @param key `group/name`
 */
function definitionName(key: string): string {
    const slash: number = key.indexOf("/");
    const name: string = key.slice(slash + 1);

    return key.startsWith("declarations/") ? `<'${name}'>` : `<${name}>`;
}

/**
 * the names of the definitions, by index (see {@link traceNameId})
 */
const definitionNames: number[] = [];

/**
 * remove the entries added since a mark: the syntaxes that failed
 * @param c
 * @param mark
 */
function untrace(c: MatchContext, mark: number): void {
    if (c.trace !== null) {
        c.trace.entries.length = mark;
    }
}

/**
 * the number of entries of the trace: the mark that {@link untrace} restores
 * @param c
 */
function traceMark(c: MatchContext): number {
    return c.trace === null ? 0 : c.trace.entries.length;
}

/**
 * the position returned by a matcher that does not match the tokens at its position. a matcher that fails leaves the
 * trace as it was when it was called (see {@link TraceLog})
 */
export const FAIL: number = -1;

/**
 * thrown by a matcher when the value must be validated by the interpreter (src/validation/match.ts): a construct the
 * compiled matchers do not handle (a selector type, see {@link interpreted}), or references nested deeper than
 * {@link maxDepth}. it aborts the whole match: {@link matchCompiled} returns false, {@link traceCompiled} returns null
 */
export const BAIL: object = Object.freeze({ bail: true });

/**
 * the maximum depth of the references being matched: deeper, the interpreter validates the value
 */
const maxDepth: number = 256;

/**
 * the matchers of the definitions, by index (see {@link builders})
 */
const matchers: Array<Matcher | undefined> = [];

/**
 * the matcher of a definition, built once
 * @param index
 */
function definition(index: number): Matcher {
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
export function ref(index: number): Matcher {
    let matcher: Matcher | null = null;

    return (c: MatchContext, p: number): number => {
        if (++c.depth > maxDepth) {
            throw BAIL;
        }

        const trace: TraceLog | null = c.trace;

        if (trace === null) {
            const result: number = (matcher ??= definition(index))(c, p);

            c.depth--;
            return result;
        }

        // the entry precedes the entries of the syntaxes it contains: its tokens are set when it matches
        const mark: number = trace.entries.length;

        trace.entries.push((definitionNames[index] ??= traceNameId(definitionName(keys[index]))), trace.depth, 0, 0);
        trace.depth++;

        const result: number = (matcher ??= definition(index))(c, p);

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
export const interpreted: Matcher = (): number => {
    throw BAIL;
};

/**
 * an empty syntax: it matches no token and never fails. it returns its position
 */
export const empty: Matcher = (_c: MatchContext, p: number): number => p;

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
export function seq(items: Matcher[], nullable: number[]): Matcher {
    const length: number = items.length;

    if (length === 1) {
        const item: Matcher = items[0];
        const optional: boolean = nullable[0] === 1;

        return (c: MatchContext, p: number): number => (p >= c.len ? (optional ? p : FAIL) : item(c, p));
    }

    return (c: MatchContext, p: number): number => {
        const mark: number = traceMark(c);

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
export function alt(alternatives: Matcher[]): Matcher {
    const length: number = alternatives.length;

    return (c: MatchContext, p: number): number => {
        let best: number = FAIL;

        if (c.trace !== null) {
            return traceAlternatives(c, alternatives, p);
        }

        for (let i = 0; i < length; i++) {
            const result: number = alternatives[i](c, p);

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
function traceAlternatives(c: MatchContext, alternatives: Matcher[], p: number): number {
    const entries: number[] = (c.trace as TraceLog).entries;
    const mark: number = entries.length;
    let best: number = FAIL;
    let kept: number[] = [];

    for (let i = 0; i < alternatives.length; i++) {
        const result: number = alternatives[i](c, p);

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
function identValue(c: MatchContext, token: Token): string | null {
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
export function kw(value: string): Matcher {
    const lower: string = lowercase(value);

    return (c: MatchContext, p: number): number => {
        const substituted: number = substitute(c, p);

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
export function kws(values: string[]): Matcher {
    // the spelling of the syntax, by lowercase keyword: the first one wins
    const spellings: Map<string, string> = new Map();

    for (const value of values) {
        if (!spellings.has(lowercase(value))) {
            spellings.set(lowercase(value), value);
        }
    }

    return (c: MatchContext, p: number): number => {
        const substituted: number = substitute(c, p);

        if (substituted !== FAIL) {
            return substituted;
        }

        const value: string | null = identValue(c, c.toks[p]);
        const spelling: string | undefined = value === null ? undefined : spellings.get(value);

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
export function opt(matcher: Matcher): Matcher {
    return (c: MatchContext, p: number): number => {
        const result: number = matcher(c, p);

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
export function rep(item: Matcher, zero: boolean): Matcher {
    return (c: MatchContext, p: number): number => {
        let matched: boolean = false;

        while (true) {
            const result: number = item(c, p);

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
export function occ(item: Matcher, min: number, max: number): Matcher {
    return (c: MatchContext, p: number): number => {
        const mark: number = traceMark(c);
        let count: number = 0;

        do {
            const result: number = item(c, p);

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
function itemEnd(c: MatchContext, p: number, commas: number): number {
    let depth: number = 0;

    for (let i = p; i < c.len; i++) {
        const type: EnumToken = c.arena.dataTypes[c.toks[i]];

        if (type === EnumToken.StartParensTokenType || isFunctionDefType(type)) {
            depth++;
        } else if (type === EnumToken.EndParensTokenType) {
            depth--;
        } else if (depth === 0 && type === EnumToken.CommaTokenType && commas-- === 0) {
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
export function list(item: Matcher, min: number, max: number, commas: number): Matcher {
    return (c: MatchContext, p: number): number => {
        const mark: number = traceMark(c);
        const len: number = c.len;
        let count: number = 0;
        // the position of the comma that precedes the item being matched: a comma is followed by an item, the comma
        // that is not followed by an item is not part of the list. `a,` is not `<ident>#`
        let comma: number = -1;

        while (true) {
            const end: number = itemEnd(c, p, commas);

            // BAIL aborts the whole match: the length is not restored
            c.len = end;

            const result: number = item(c, p);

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
                } else if (comma >= 0) {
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
function leafContext(c: MatchContext, p: number): ValidationTokenContext {
    if (c.leaf === null || c.leafLen !== c.len) {
        c.leaf = new ValidationTokenContext(c.arena, c.len === c.toks.length ? c.toks : c.toks.slice(0, c.len), p - 1);
        c.leafLen = c.len;
    } else {
        c.leaf.index = p - 1;
    }

    return c.leaf;
}

/**
 * the token types matched by the numeric types without calc() and the css wide keywords: the matchers of these types
 * do not call matchProperty() for the other tokens (see {@link leaf})
 */
const numericTypes: Record<string, (c: MatchContext, token: Token, type: EnumToken) => boolean> = {
    number: (_c, _t, type) => type === EnumToken.NumberTokenType,
    integer: (c, t, type) => type === EnumToken.NumberTokenType && Number.isInteger(Number(c.arena.numericValue[t])),
    zero: (c, t, type) => type === EnumToken.NumberTokenType && c.arena.numericValue[t] === 0,
    length: (c, t, type) =>
        type === EnumToken.LengthTokenType ||
        type === EnumToken.UserDefinedDimensionTokenType ||
        (type === EnumToken.NumberTokenType && c.arena.numericValue[t] === 0),
    percentage: (_c, _t, type) => type === EnumToken.PercentageTokenType,
    "length-percentage": (c, t, type) =>
        type === EnumToken.PercentageTokenType ||
        type === EnumToken.LengthTokenType ||
        type === EnumToken.UserDefinedDimensionTokenType ||
        (type === EnumToken.NumberTokenType && c.arena.numericValue[t] === 0),
    angle: (_c, _t, type) => type === EnumToken.AngleTokenType || type === EnumToken.UserDefinedDimensionTokenType,
    "angle-percentage": (_c, _t, type) =>
        type === EnumToken.AngleTokenType ||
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
export function isSubstitution(type: EnumToken): boolean {
    return (
        type === EnumToken.WildCardFunctionTokenType ||
        type === EnumToken.WildCardFunctionTokenDefType ||
        type === EnumToken.AttrFunctionTokenType ||
        type === EnumToken.AttrFunctionTokenDefType ||
        type === EnumToken.CustomFunctionTokenType ||
        type === EnumToken.CustomFunctionTokenDefType
    );
}

/**
 * the name of the entry of a substitution function: `<var()>`, `<--name()>`
 * @param arena
 * @param token
 *
 * @internal
 */
export function substitutionName(arena: AstArena, token: Token): number {
    return traceNameId(`<${lowercase(arena.resolveString(arena.stringValue[token]))}()>`);
}

/**
 * the position after a substitution function: after its closing parenthesis when its arguments follow it
 * @param c
 * @param p the position of the function
 * @returns {@link FAIL} if the function is not closed
 */
function substitutionEnd(c: MatchContext, p: number): number {
    if (!isFunctionDefType(c.arena.dataTypes[c.toks[p]])) {
        return p + 1;
    }

    const close: number = closingParens(c, p);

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
function substitute(c: MatchContext, p: number): number {
    if (c.trace !== null || p >= c.len) {
        return FAIL;
    }

    const token: Token = c.toks[p];
    const type: EnumToken = c.arena.dataTypes[token];

    if (!isSubstitution(type)) {
        return FAIL;
    }

    // the arguments of a function being validated follow it, up to its closing parenthesis
    if (isFunctionDefType(type)) {
        const close: number = closingParens(c, p);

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
export function leaf(name: string): Matcher {
    if (rawTypes.has(name)) {
        return interpreted;
    }

    const property: ValidationPropertyToken = {
        typ: ValidationTokenEnum.PropertyType,
        val: name,
    } as ValidationPropertyToken;
    const fast = numericTypes[name] ?? null;

    let nameId: number = -1;
    const color: boolean = name === "color" || name === "color-function";
    const matcher: Matcher = (c: MatchContext, p: number): number => {
        const token: Token = c.toks[p];
        const type: EnumToken = c.arena.dataTypes[token];

        // a color function whose arguments follow it: its arguments are checked when the color is parsed, after the
        // validation (see checkColor() in src/parser/utils/declaration.ts)
        if (color && type === EnumToken.ColorFunctionTokenDefType && isCheckedColor(c, token)) {
            const close: number = closingParens(c, p);

            return close === -1 ? FAIL : close + 1;
        }

        if (
            fast !== null &&
            type !== EnumToken.IdenTokenType &&
            type !== EnumToken.MathFunctionTokenType &&
            type !== EnumToken.MathFunctionTokenDefType
        ) {
            return fast(c, token, type) ? p + 1 : FAIL;
        }

        const context: ValidationTokenContext = leafContext(c, p);
        const result = matchProperty(c.arena, property, context, c.options);

        if (!result.success) {
            return FAIL;
        }

        return context.index >= c.len ? c.len : context.index + 1;
    };

    return (c: MatchContext, p: number): number => {
        const substituted: number = substitute(c, p);

        if (substituted !== FAIL) {
            return substituted;
        }

        // a substitution function stands for one value of the type when the match is traced
        if (c.trace !== null && p < c.len && isSubstitution(c.arena.dataTypes[c.toks[p]])) {
            const end: number = substitutionEnd(c, p);

            if (end !== FAIL) {
                c.trace.entries.push(
                    nameId === -1 ? (nameId = traceNameId(`<${name}>`)) : nameId,
                    c.trace.depth,
                    firstPosition(c, p),
                    lastPosition(c, end - 1),
                    substitutionName(c.arena, c.toks[p]),
                    c.trace.depth + 1,
                    firstPosition(c, p),
                    lastPosition(c, end - 1),
                );

                return end;
            }
        }

        const result: number = matcher(c, p);

        // the type is traced, not the syntaxes that matchProperty() matched
        if (c.trace !== null && result > p) {
            c.trace.entries.push(
                nameId === -1 ? (nameId = traceNameId(`<${name}>`)) : nameId,
                c.trace.depth,
                firstPosition(c, p),
                lastPosition(c, result - 1),
            );
        }

        return result;
    };
}

/**
 * the color functions whose arguments are all checked when the color is parsed (see checkColor() in
 * src/parser/utils/declaration.ts): the compiled matchers do not validate them. `light-dark()`, `alpha()` and the other
 * functions are validated by the interpreter
 */
const checkedColors: Set<string> = new Set([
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
function isCheckedColor(c: MatchContext, token: Token): boolean {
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
function inRange(c: MatchContext, token: Token, min: number, max: number, unit: string | null): boolean {
    const type: EnumToken = c.arena.dataTypes[token];

    if (
        type === EnumToken.MathFunctionTokenType ||
        type === EnumToken.MathFunctionTokenDefType ||
        type === EnumToken.WildCardFunctionTokenType ||
        type === EnumToken.WildCardFunctionTokenDefType ||
        type === EnumToken.AttrFunctionTokenType ||
        type === EnumToken.AttrFunctionTokenDefType
    ) {
        return true;
    }

    let success: boolean = !c.arena.hasFraction(token) && (c.arena.numericValue[token] as number) >= min;

    if (unit !== null) {
        success = type === (EnumToken as unknown as Record<string, EnumToken>)[unit];
    }

    return success && (c.arena.numericValue[token] as number) <= max;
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
export function rng(matcher: Matcher, bounds: [number, number, string | null, boolean], optional: boolean): Matcher {
    const [min, max, unit] = bounds;

    return (c: MatchContext, p: number): number => {
        const mark: number = traceMark(c);
        const result: number = matcher(c, p);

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
function significantTokens(arena: AstArena, tokens: Token[], result: Token[]): Token[] {
    for (let i = 0; i < tokens.length; i++) {
        const type: EnumToken = arena.dataTypes[tokens[i]];

        if (
            type !== EnumToken.WhitespaceTokenType &&
            type !== EnumToken.CommentTokenType &&
            type !== EnumToken.CDOCOMMTokenType
        ) {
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
function closingParens(c: MatchContext, p: number): number {
    let depth: number = 0;

    for (let i = p; i < c.len; i++) {
        const type: EnumToken = c.arena.dataTypes[c.toks[i]];

        if (type === EnumToken.StartParensTokenType || isFunctionDefType(type)) {
            depth++;
        } else if (type === EnumToken.EndParensTokenType && --depth === 0) {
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
function matchRange(c: MatchContext, matcher: Matcher, p: number, end: number): boolean {
    const len: number = c.len;

    // BAIL aborts the whole match: the length is not restored
    c.len = end;

    const result: number = matcher(c, p);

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
export function fn(name: string, args: Matcher): Matcher {
    return (c: MatchContext, p: number): number => {
        const substituted: number = substitute(c, p);

        if (substituted !== FAIL) {
            return substituted;
        }

        const token: Token = c.toks[p];
        const type: EnumToken = c.arena.dataTypes[token];

        if (
            (!isFunctionDefType(type) && !funcLike.includes(type) && !funcTypes.includes(type)) ||
            lowercase(c.arena.resolveString(c.arena.stringValue[token])) !== name
        ) {
            return FAIL;
        }

        const mark: number = traceMark(c);

        if (isFunctionDefType(type)) {
            const close: number = closingParens(c, p);

            if (close !== -1 && matchRange(c, args, p + 1, close)) {
                return close + 1;
            }

            untrace(c, mark);
            return FAIL;
        }

        const toks: Token[] = significantTokens(c.arena, c.arena.tokens(token), []);
        const sub: MatchContext = {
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
export function fndef(name: string, syntax: Matcher | null): Matcher {
    return (c: MatchContext, p: number): number => {
        const substituted: number = substitute(c, p);

        if (substituted !== FAIL) {
            return substituted;
        }

        const token: Token = c.toks[p];
        const type: EnumToken = c.arena.dataTypes[token];

        if (syntax === null || lowercase(c.arena.resolveString(c.arena.stringValue[token])) !== name) {
            return FAIL;
        }

        const mark: number = traceMark(c);

        if (isFunctionDefType(type)) {
            const close: number = closingParens(c, p);

            if (close !== -1 && matchRange(c, syntax, p, close + 1)) {
                return close + 1;
            }

            untrace(c, mark);
            return FAIL;
        }

        if (!isFunctionType(type)) {
            return FAIL;
        }

        const sub: MatchContext = {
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
export function num(value: number, unit: string | null, unitText: string | null): Matcher {
    const unitType: EnumToken | null = unit === null ? null : (EnumToken as unknown as Record<string, EnumToken>)[unit];
    const lowerUnit: string | null = unitText === null ? null : unitText.toLowerCase();

    return (c: MatchContext, p: number): number => {
        const token: Token = c.toks[p];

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
export function str(value: string): Matcher {
    return (c: MatchContext, p: number): number => {
        const token: Token = c.toks[p];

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
function tokenType(type: EnumToken): Matcher {
    return (c: MatchContext, p: number): number => (c.arena.dataTypes[c.toks[p]] === type ? p + 1 : FAIL);
}

/**
 * the `,` of a definition: `<length> , <length>`. literals are not traced
 */
export const comma: Matcher = tokenType(EnumToken.CommaTokenType);
/**
 * the `:` token of a definition. literals are not traced
 */
export const colon: Matcher = tokenType(EnumToken.ColonTokenType);
/**
 * the `(` token of a definition. literals are not traced
 */
export const openParens: Matcher = tokenType(EnumToken.StartParensTokenType);
/**
 * the `)` token of a definition. literals are not traced
 */
export const closeParens: Matcher = tokenType(EnumToken.EndParensTokenType);
/**
 * the `{` token of a definition. literals are not traced
 */
export const openCurly: Matcher = tokenType(EnumToken.BlockStartTokenType);

/**
 * the `/` separator of a definition: `<'font-size'> [ / <'line-height'> ]?`. it matches a literal `/` token.
 * literals are not traced
 */
export const slash: Matcher = (c: MatchContext, p: number): number => {
    const token: Token = c.toks[p];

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
export function optGroup(group: Matcher): Matcher {
    return opt(group);
}

/**
 * the optional items of a list followed by its last item: `<bg-layer>#? , <final-bg-layer>` is compiled into
 * `optList(seq([bg-layer, comma]))` followed by the last item, `[ <bg-layer> , ]*`. the items followed by a comma are
 * matched as long as they match, the last item is left to the next syntax.
 * @param group the matcher of an item followed by a comma
 * @returns the position after the last matched item: it never fails
 */
export function optList(group: Matcher): Matcher {
    return (c: MatchContext, p: number): number => {
        while (p < c.len) {
            const result: number = group(c, p);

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
export function unordered(operands: Matcher[], nullable: number[], all: boolean): Matcher {
    const count: number = operands.length;
    const allNullable: boolean = nullable.every((value: number) => value === 1);

    return (c: MatchContext, p: number): number => {
        const size: number = c.len + 1;
        // the position after an operand, by operand and position. -2: not matched yet
        const memo: Int32Array = new Int32Array(count * size).fill(-2);
        const remaining: number[] = [];

        for (let i = 0; i < count; i++) {
            remaining.push(i);
        }

        if (c.trace !== null) {
            const kept: number[] = [];
            const traced: number = searchTraced(c, operands, nullable, all, remaining, p, memo, [], size, kept);

            if (traced >= 0) {
                for (let i = 0; i < kept.length; i++) {
                    c.trace.entries.push(kept[i]);
                }

                return traced;
            }

            return all && allNullable ? p : FAIL;
        }

        const best: number = search(c, operands, nullable, all, remaining, p, memo, size);

        if (best >= 0) {
            return best;
        }

        return all && allNullable ? p : FAIL;
    };
}

/**
 * the position after the operands that match the most tokens, -1 if no operand matches
 */
function search(
    c: MatchContext,
    operands: Matcher[],
    nullable: number[],
    all: boolean,
    remaining: number[],
    p: number,
    memo: Int32Array,
    size: number,
): number {
    let best: number = -1;

    for (let k = 0; k < remaining.length; k++) {
        const operand: number = remaining[k];
        const key: number = operand * size + p;
        let next: number = memo[key];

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

        const rest: number[] = remaining.slice(0, k).concat(remaining.slice(k + 1));
        let complete: boolean = true;

        if (all) {
            for (let i = 0; i < rest.length; i++) {
                if (nullable[rest[i]] !== 1) {
                    complete = false;
                    break;
                }
            }
        }

        if (next < c.len && rest.length > 0) {
            const deeper: number = search(c, operands, nullable, all, rest, next, memo, size);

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
function searchTraced(
    c: MatchContext,
    operands: Matcher[],
    nullable: number[],
    all: boolean,
    remaining: number[],
    p: number,
    memo: Int32Array,
    memoEntries: number[][],
    size: number,
    kept: number[],
): number {
    const entries: number[] = (c.trace as TraceLog).entries;
    let best: number = -1;
    let bestEntries: number[] = [];

    for (let k = 0; k < remaining.length; k++) {
        const operand: number = remaining[k];
        const key: number = operand * size + p;
        let next: number = memo[key];

        if (next === -2) {
            const mark: number = entries.length;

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

        const own: number[] = memoEntries[key];
        const rest: number[] = remaining.slice(0, k).concat(remaining.slice(k + 1));
        let complete: boolean = true;

        if (all) {
            for (let i = 0; i < rest.length; i++) {
                if (nullable[rest[i]] !== 1) {
                    complete = false;
                    break;
                }
            }
        }

        if (next < c.len && rest.length > 0) {
            const sub: number[] = [];
            const deeper: number = searchTraced(c, operands, nullable, all, rest, next, memo, memoEntries, size, sub);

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
let definitions: Map<string, number> | null = null;

/**
 * the compiled matcher of a definition: `compiledMatcher("declarations/border")`,
 * `compiledMatcher("syntaxes/color")`. the matcher is built when it is first requested
 * @param key `group/name`: the group is `declarations`, `syntaxes` or `types`
 * @returns the matcher, null if the definition is not compiled
 */
export function compiledMatcher(key: string): Matcher | null {
    if (definitions === null) {
        definitions = new Map();

        for (let i = 0; i < keys.length; i++) {
            definitions.set(keys[i], i);
        }
    }

    const index: number | undefined = definitions.get(key);

    return index === undefined ? null : definition(index);
}

/**
 * the compiled definition of a syntax that is a single declaration, type or function (`<'border'>`, `<color>`,
 * `<rgb()>`), null for another syntax
 * @param syntax
 */
export function definitionKey(syntax: string): string | null {
    const declaration: RegExpMatchArray | null = syntax.match(/^\s*<'([\w-]+)'>\s*$/);

    if (declaration !== null) {
        return "declarations/" + lowercase(declaration[1]);
    }

    const type: RegExpMatchArray | null = syntax.match(/^\s*<([\w-]+(?:\(\))?)>\s*$/);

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
export function matchCompiled(arena: AstArena, matcher: Matcher, tokens: Token[], options: ParserOptions): boolean {
    const toks: Token[] = significantTokens(arena, tokens, []);

    // a css wide keyword (see matchSyntax())
    if (
        toks.length === 1 &&
        arena.dataTypes[toks[0]] === EnumToken.IdenTokenType &&
        isCssWideKeyword(arena.resolveString(arena.stringValue[toks[0]]))
    ) {
        return true;
    }

    const c: MatchContext = {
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
    } catch (error) {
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
export function traceCompiled(
    arena: AstArena,
    key: string,
    tokens: Token[],
    options: ParserOptions,
): ValidationTrace | null {
    const toks: Token[] = significantTokens(arena, tokens, []);
    const entries: number[] | null = toks.length === 0 ? null : traceEntries(arena, key, toks, options);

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
function traceEntries(arena: AstArena, key: string, toks: Token[], options: ParserOptions): number[] | null {
    const matcher: Matcher | null = compiledMatcher(key);

    if (matcher === null) {
        return null;
    }

    const positions: TracePositions | null = tracePositions(arena, toks, 0);
    const trace: TraceLog = {
        entries: [traceNameId(definitionName(key)), 0, 0, lastPosition({ positions } as MatchContext, toks.length - 1)],
        depth: 1,
    };

    // a css wide keyword matches every property
    if (
        toks.length === 1 &&
        arena.dataTypes[toks[0]] === EnumToken.IdenTokenType &&
        isCssWideKeyword(arena.resolveString(arena.stringValue[toks[0]]))
    ) {
        return trace.entries;
    }

    const c: MatchContext = {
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
    } catch (error) {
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
export function traceValid(
    arena: AstArena,
    key: string,
    tokens: Token[],
    options: ParserOptions,
): ValidationTrace | null {
    if (compiledMatcher(key) === null) {
        return null;
    }

    const toks: Token[] = significantTokens(arena, tokens, []);

    if (toks.length === 0) {
        return null;
    }

    const positions: TracePositions | null = tracePositions(arena, toks, 0);
    const c: MatchContext = { positions } as MatchContext;
    const ranges: number[] = substitutionRanges(arena, toks, c);

    // a value of substitution functions only may stand for any value of the definition: they are not matched
    if (!onlySubstitutions(arena, toks)) {
        const compiled: number[] | null = traceEntries(arena, key, toks, options);

        if (compiled !== null) {
            return buildTrace(arena, toks, withSubstitutions(arena, toks, compiled, ranges, c));
        }
    }

    const entries: number[] = [traceNameId(definitionName(key)), 0, 0, lastPosition(c, toks.length - 1)];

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
function onlySubstitutions(arena: AstArena, toks: Token[]): boolean {
    for (let i = 0; i < toks.length; i++) {
        if (!isSubstitution(arena.dataTypes[toks[i]])) {
            return false;
        }

        // the arguments of a function being validated follow it
        if (isFunctionDefType(arena.dataTypes[toks[i]])) {
            for (let depth: number = 1; depth > 0 && i + 1 < toks.length; ) {
                const type: EnumToken = arena.dataTypes[toks[++i]];

                if (type === EnumToken.StartParensTokenType || isFunctionDefType(type)) {
                    depth++;
                } else if (type === EnumToken.EndParensTokenType) {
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
function withSubstitutions(
    arena: AstArena,
    toks: Token[],
    entries: number[],
    ranges: number[],
    c: MatchContext,
): number[] {
    let result: number[] = entries;

    for (let r = 0; r < ranges.length; r += 3) {
        const start: number = ranges[r + 1];
        let inner: number = -1;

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
function insideMath(arena: AstArena, toks: Token[], c: MatchContext, position: number): boolean {
    for (let i = 0; i < toks.length; i++) {
        const type: EnumToken = arena.dataTypes[toks[i]];

        if (type !== EnumToken.MathFunctionTokenType && type !== EnumToken.MathFunctionTokenDefType) {
            continue;
        }

        const first: number = firstPosition(c, i);
        let last: number = lastPosition(c, i);

        if (type === EnumToken.MathFunctionTokenDefType) {
            const close: number = closingParens({ arena, toks, len: toks.length } as MatchContext, i);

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
function substitutionRanges(arena: AstArena, toks: Token[], c: MatchContext): number[] {
    const ranges: number[] = [];

    for (let i = 0; i < toks.length; i++) {
        if (!isSubstitution(arena.dataTypes[toks[i]])) {
            continue;
        }

        let end: number = i;

        // the arguments of a function being validated follow it
        if (isFunctionDefType(arena.dataTypes[toks[i]])) {
            for (let depth: number = 1; depth > 0 && end + 1 < toks.length; ) {
                const type: EnumToken = arena.dataTypes[toks[++end]];

                if (type === EnumToken.StartParensTokenType || isFunctionDefType(type)) {
                    depth++;
                } else if (type === EnumToken.EndParensTokenType) {
                    depth--;
                }
            }
        }

        ranges.push(substitutionName(arena, toks[i]), firstPosition(c, i), lastPosition(c, end));
    }

    return ranges;
}
