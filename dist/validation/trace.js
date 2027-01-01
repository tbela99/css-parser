/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { EnumToken, EnumAstNodeStatus } from '../ast/types.js';
import { isFunctionDefType, tokensfuncSet } from '../syntax/constants.js';

/**
 * the kind of the parenthesis that closes a function or a parenthesized group, see {@link tokenKind}
 */
const CLOSING = -1;
/**
 * the kind of a token that is not a function, see {@link tokenKind}
 */
const OTHER = 0;
/**
 * the names of the traced syntaxes, by index: `<'border'>`, `<color>`, `<rgb()>`
 */
const traceNames = [];
/**
 * the index of a name of {@link traceNames}
 */
const traceNameIds = new Map();
/**
 * the index of the name of a traced syntax
 * @param name
 *
 * @internal
 */
function traceNameId(name) {
    let id = traceNameIds.get(name);
    if (id === undefined) {
        id = traceNames.length;
        traceNames.push(name);
        traceNameIds.set(name, id);
    }
    return id;
}
/**
 * true if a token is a function or a parenthesized group whose arguments are nested in it: its closing parenthesis is
 * not a token. a function token of a value being validated (`rgb(`, a function definition token) is followed by its
 * arguments and its closing parenthesis
 * @param arena
 * @param token
 *
 * @internal
 */
function isNestedFunction(arena, token) {
    const type = arena.dataTypes[token];
    // a color is a function when it has arguments: `rgb(1 2 3)`, not `red`
    return (type === EnumToken.ParensTokenType ||
        (tokensfuncSet.has(type) && (type !== EnumToken.ColorTokenType || arena.firstToken[token] !== 0)));
}
/**
 * true if a token is not significant: the whitespace and the comments are not validated
 * @param type
 */
function ignored(type) {
    return (type === EnumToken.WhitespaceTokenType || type === EnumToken.CommentTokenType || type === EnumToken.CDOCOMMTokenType);
}
/**
 * the arguments of a nested function, in order: its tokens, then the tokens of its lists of children (like
 * `visitValues()`)
 * @param arena
 * @param token
 * @param visit called with each argument
 */
function forEachArgument(arena, token, visit) {
    for (let child = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
        visit(child);
    }
    if ((arena.flags[token] & EnumAstNodeStatus.HasChildren) === 0) {
        for (let child = arena.firstChild[token]; child !== 0; child = arena.nextSibling[child]) {
            if (arena.dataTypes[child] === EnumToken.ListTokenType) {
                for (let item = arena.firstToken[child]; item !== 0; item = arena.nextSibling[item]) {
                    visit(item);
                }
            }
            else {
                visit(child);
            }
        }
    }
}
/**
 * the significant tokens of a value at the positions of the validation (see {@link ValidationTrace}): a nested
 * function is at the position of the function and at the position of its closing parenthesis
 * @param arena
 * @param tokens the tokens of the value
 * @param out receives the tokens
 * @param closing receives true at the position of a closing parenthesis
 *
 * @internal
 */
function flatTokens(arena, tokens, out, closing) {
    const visit = (token) => {
        if (ignored(arena.dataTypes[token])) {
            return;
        }
        out.push(token);
        closing.push(false);
        if (isNestedFunction(arena, token)) {
            forEachArgument(arena, token, visit);
            out.push(token);
            closing.push(true);
        }
    };
    for (const token of tokens) {
        visit(token);
    }
    // !important is not validated
    if (out.length > 0 && arena.dataTypes[out[out.length - 1]] === EnumToken.ImportantTokenType) {
        out.pop();
        closing.pop();
    }
}
/**
 * the number of positions of a significant token, see {@link flatTokens}
 * @param arena
 * @param token
 *
 * @internal
 */
function flatSize(arena, token) {
    if (!isNestedFunction(arena, token)) {
        return 1;
    }
    let size = 2;
    forEachArgument(arena, token, (argument) => {
        if (!ignored(arena.dataTypes[argument])) {
            size += flatSize(arena, argument);
        }
    });
    return size;
}
/**
 * the kind of a token at a position: {@link CLOSING} for a closing parenthesis, {@link OTHER} for a token that is not a
 * function. a parenthesized group is 2, a function is the id of its lowercase name plus 3
 * @param arena
 * @param token
 * @param closing the position of the closing parenthesis of a nested function
 */
function tokenKind(arena, token, closing) {
    const type = arena.dataTypes[token];
    if (closing || type === EnumToken.EndParensTokenType) {
        return CLOSING;
    }
    if (type === EnumToken.StartParensTokenType || type === EnumToken.ParensTokenType) {
        return 2;
    }
    return isFunctionDefType(type) || isNestedFunction(arena, token)
        ? arena.lowerStringId(arena.stringValue[token]) + 3
        : OTHER;
}
/**
 * the trace of a value from the entries of its match, see {@link ValidationTrace}
 * @param arena
 * @param tokens the significant tokens of the value
 * @param entries the entries of the match: the positions are the positions of {@link flatTokens}
 *
 * @internal
 */
function buildTrace(arena, tokens, entries) {
    const out = [];
    const closing = [];
    flatTokens(arena, tokens, out, closing);
    const kinds = out.map((token, i) => tokenKind(arena, token, closing[i]));
    const referenced = new Uint8Array(out.length + 1);
    for (let i = 0; i < entries.length; i += 4) {
        referenced[entries[i + 2]] = 1;
        referenced[entries[i + 3]] = 1;
    }
    // the functions whose arguments are not referenced: their arguments are skipped
    const skip = new Int32Array(out.length).fill(-1);
    const openers = [];
    const counts = [];
    for (let i = 0; i < kinds.length; i++) {
        if (kinds[i] > 0) {
            openers.push(i);
            counts.push(0);
        }
        else if (kinds[i] === CLOSING && openers.length > 0) {
            const opener = openers.pop();
            const count = counts.pop();
            if (count === 0) {
                skip[opener] = i;
            }
            if (counts.length > 0) {
                counts[counts.length - 1] += count + referenced[opener] + referenced[i];
            }
            continue;
        }
        if (counts.length > 0 && kinds[i] <= 0) {
            counts[counts.length - 1] += referenced[i];
        }
    }
    const positions = new Int32Array(out.length).fill(-1);
    const result = [];
    for (let i = 0; i < kinds.length; i++) {
        positions[i] = result.length;
        if (skip[i] !== -1 && skip[i] > i + 1) {
            result.push(-kinds[i]);
            i = skip[i];
            positions[i] = result.length;
            result.push(CLOSING);
            continue;
        }
        result.push(kinds[i]);
    }
    const mapped = entries.slice();
    for (let i = 0; i < mapped.length; i += 4) {
        mapped[i + 2] = positions[mapped[i + 2]];
        mapped[i + 3] = positions[mapped[i + 3]];
    }
    return { entries: mapped, kinds: Int32Array.from(result) };
}
/**
 * the tokens of a value at the positions of a trace
 * @param arena
 * @param tokens the tokens of the value: nested (parsed), or not (being validated)
 * @param kinds the kinds of the positions, see {@link ValidationTrace.kinds}
 * @returns the token at each position, the function at the position of its closing parenthesis. null if the tokens do
 * not have the kinds
 */
function traceTokens(arena, tokens, kinds) {
    const out = [];
    const walk = (list) => {
        for (let i = 0; i < list.length; i++) {
            const token = list[i];
            const type = arena.dataTypes[token];
            if (ignored(type)) {
                continue;
            }
            if (out.length >= kinds.length) {
                // !important is not validated
                return type === EnumToken.ImportantTokenType && list === tokens && i === list.length - 1;
            }
            const kind = kinds[out.length];
            const own = tokenKind(arena, token, false);
            if (own === OTHER || own === CLOSING) {
                if (kind !== own) {
                    return false;
                }
                out.push(token);
                continue;
            }
            if (kind !== own && kind !== -own) {
                return false;
            }
            out.push(token);
            if (isNestedFunction(arena, token)) {
                if (kind > 0) {
                    const args = [];
                    forEachArgument(arena, token, (argument) => args.push(argument));
                    if (!walk(args)) {
                        return false;
                    }
                }
                if (kinds[out.length] !== CLOSING) {
                    return false;
                }
                out.push(token);
            }
            else if (kind < 0) {
                // a function of tokens being validated: its arguments, up to its closing parenthesis, are skipped
                let depth = 1;
                while (depth > 0 && ++i < list.length) {
                    const next = arena.dataTypes[list[i]];
                    if (next === EnumToken.StartParensTokenType || isFunctionDefType(next)) {
                        depth++;
                    }
                    else if (next === EnumToken.EndParensTokenType) {
                        depth--;
                    }
                }
                if (depth > 0 || kinds[out.length] !== CLOSING) {
                    return false;
                }
                out.push(list[i]);
            }
        }
        return true;
    };
    return walk(tokens) && out.length === kinds.length ? out : null;
}
/**
 * the entries of a trace, with the tokens of a value
 * @param arena
 * @param tokens the tokens of the value
 * @param trace
 * @param token a token of the value: only the entries of the syntaxes that matched it. null: all the entries
 * @returns the entries, null if the tokens are not the tokens that were validated (they changed after the validation),
 * or if the token was not matched
 *
 * @internal
 */
function resolveTrace(arena, tokens, trace, token) {
    const out = traceTokens(arena, tokens, trace.kinds);
    if (out === null) {
        return null;
    }
    let at = -1;
    if (token !== null) {
        at = out.indexOf(token);
        // a token of the arguments of a function that is not traced: the entries of the function
        for (let parent = arena.parents[token]; at === -1 && parent !== 0; parent = arena.parents[parent]) {
            at = out.indexOf(parent);
        }
        if (at === -1) {
            return null;
        }
    }
    const entries = [];
    const list = trace.entries;
    for (let i = 0; i < list.length; i += 4) {
        if (at === -1 || (list[i + 2] <= at && at <= list[i + 3])) {
            entries.push({ syntax: traceNames[list[i]], depth: list[i + 1], start: out[list[i + 2]], end: out[list[i + 3]] });
        }
    }
    return entries.length === 0 ? null : entries;
}
/**
 * the fingerprint of the name and of the value of a declaration: a visitor that changes them changes the fingerprint
 * (see {@link snapshotDeclarations}). what the validation ignores is ignored: the comments, the whitespace at the start
 * and at the end of a list of tokens, and the runs of whitespace, that count as one whitespace between two tokens. a
 * visitor that only adds or removes comments does not change the fingerprint
 * @param arena
 * @param declaration
 */
function declarationFingerprint(arena, declaration) {
    let hash = 0x811c9dc5;
    const mix = (value) => {
        hash = Math.imul(hash ^ (value | 0), 0x01000193);
        hash = Math.imul(hash ^ ((value * 4096) | 0), 0x01000193);
    };
    // a list of tokens: the value of the declaration, or the arguments of a token
    const visitList = (each) => {
        // a whitespace follows a token of the list: it is mixed before the next token
        let whitespace = false;
        let started = false;
        each((token) => {
            const type = arena.dataTypes[token];
            if (isIgnored(type)) {
                return;
            }
            if (type === EnumToken.WhitespaceTokenType) {
                whitespace = started;
                return;
            }
            if (whitespace) {
                mix(EnumToken.WhitespaceTokenType);
                whitespace = false;
            }
            started = true;
            mix(type);
            mix(arena.name[token]);
            mix(arena.stringValue[token]);
            mix(arena.numericValue[token]);
            mix(arena.unit[token]);
            mix(arena.colorType[token]);
            mix(-1);
            visitList((visit) => forEachArgument(arena, token, visit));
            mix(-2);
        });
    };
    mix(arena.name[declaration]);
    mix(arena.flags[declaration] & EnumAstNodeStatus.ImportantDeclaration);
    visitList((visit) => {
        for (let token = arena.firstToken[declaration]; token !== 0; token = arena.nextSibling[token]) {
            visit(token);
        }
    });
    return hash;
}
/**
 * the tokens that the validation ignores, like the comments, see {@link declarationFingerprint}
 * @param type
 */
function isIgnored(type) {
    return (type === EnumToken.CommentTokenType ||
        type === EnumToken.CDOCOMMTokenType ||
        type === EnumToken.BadCdoTokenType ||
        type === EnumToken.BadCommentTokenType);
}
/**
 * the fingerprints of the declarations of a stylesheet, before the visitors run: the declarations that the visitors
 * change are found by {@link resetChangedDeclarations}. the snapshot is the active snapshot of the arena until then:
 * the declarations that are recycled are removed from it, see {@link Arena.recycle}
 * @param arena
 * @param root
 *
 * @internal
 */
function snapshotDeclarations(arena, root) {
    const fingerprints = new Map();
    for (const node of arena.walk(root)) {
        if (arena.dataTypes[node] === EnumToken.DeclarationNodeType) {
            fingerprints.set(node, declarationFingerprint(arena, node));
        }
    }
    const snapshot = { fingerprints, previous: arena.declarationSnapshot };
    arena.declarationSnapshot = snapshot;
    return snapshot;
}
/**
 * the validation state flags of a declaration value: reset when a visitor changes the declaration
 */
const validationStates = EnumAstNodeStatus.Validated |
    EnumAstNodeStatus.Invalid |
    EnumAstNodeStatus.ValidationFailed |
    EnumAstNodeStatus.Unknown |
    EnumAstNodeStatus.Malformed;
/**
 * reset the validation of the declarations that the visitors altered (see {@link snapshotDeclarations}): their name,
 * their value or their `!important`. an altered declaration is not validated again, it is unvalidated: its trace and
 * its errors are removed. the declarations that are created or parsed while the visitors run, the recycled ids
 * included, keep the state that the parser or their creator set
 * @param arena
 * @param snapshot the fingerprints before the visitors ran
 *
 * @internal
 */
function resetChangedDeclarations(arena, snapshot) {
    arena.declarationSnapshot = snapshot.previous;
    for (const [declaration, fingerprint] of snapshot.fingerprints) {
        // a removed declaration
        if (arena.dataTypes[declaration] !== EnumToken.DeclarationNodeType) {
            continue;
        }
        if (declarationFingerprint(arena, declaration) !== fingerprint) {
            arena.flags[declaration] = (arena.flags[declaration] & ~validationStates) | EnumAstNodeStatus.Unvalidated;
            arena.setErrors(declaration, null);
            arena.setTrace(declaration, null);
        }
    }
}

export { buildTrace, flatSize, flatTokens, isNestedFunction, resetChangedDeclarations, resolveTrace, snapshotDeclarations, traceNameId };
