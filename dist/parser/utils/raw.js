/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { ParseMode, EnumToken, EnumAstNodeStatus } from '../../ast/types.js';
import { stringCodeUnits } from '../input.js';
import { isWhiteSpace, commentEnd, isNameCode, stringEnd, RAW_PRELUDE, RAW_SELECTOR, RAW_CUSTOM_VALUE, RAW_VALUE } from './trim.js';
import { dropIdenticalDeclaration } from './duplicates.js';

// the skip modes of the parser (see ParseMode.SKIP_VALUES, ParseMode.SKIP_PRELUDES_AND_SELECTORS): the selectors, the
// preludes of the at-rules and the values of the declarations are not parsed, they are kept as the text of their
// source with the whitespace and the comments removed. the node has the flag EnumAstNodeStatus.Raw
/**
 * the ascii code units that the statement scanner reads (see {@link parseRawInput}): quotes, `\\`, `/`, parentheses,
 * brackets, braces, `:` and `;`. the other code units are skipped. 256 entries: a byte is looked up without a range check
 */
const scanned = new Uint8Array(256);
for (const code of [0x22, 0x27, 0x5c, 0x2f, 0x28, 0x29, 0x5b, 0x5d, 0x3a, 0x3b, 0x7b, 0x7d]) {
    scanned[code] = 1;
}
/**
 * the string id of a range of a source: a raw string (see `AstArena.storeRaw()`), trimmed when it is rendered or read
 * @param arena
 * @param source the source index
 * @param start
 * @param end
 * @param kind the kind of range: `RAW_PRELUDE`, `RAW_VALUE` or `RAW_SELECTOR` (see `trimRange()`)
 * @internal
 */
function rawString(arena, source, start, end, kind) {
    return arena.storeRaw(source, start, end, kind);
}
/**
 * true if a range has a code unit that is not whitespace or a comment: the trimmed range is not empty
 * @param codes
 * @param start
 * @param end
 */
function hasContent(codes, start, end) {
    while (start < end) {
        const code = codes[start];
        if (isWhiteSpace(code)) {
            start++;
        }
        else if (code === 0x2f && start + 1 < end && codes[start + 1] === 0x2a) {
            start = commentEnd(codes, start, end);
        }
        else {
            return true;
        }
    }
    return false;
}
/**
 * the string id of a range of a source: the range is interned, the non ascii text of a utf-8 source is decoded
 * @param arena
 * @param codes the code units of the source
 * @param source the source index
 * @param start
 * @param end
 */
function sourceRange(arena, codes, source, start, end) {
    if (arena.sourceUtf8(source)?.hasNonAscii(start, end)) {
        const decoded = stringCodeUnits(arena.sourceText(source, start, end));
        return arena.internRange(decoded, 0, decoded.length, -1 /* StringSource.Pool */);
    }
    return arena.internRange(codes, start, end, source);
}
/**
 * the skip flag of the values of the custom properties: the values are parsed (see {@link ParseMode.PARSE_VALUES}),
 * not the values of the custom properties, see {@link ParseMode.PARSE_CUSTOM_PROPERTIES}. a flag of the skip flags
 * only, see {@link skipFlags}
 * @internal
 */
const SKIP_CUSTOM_PROPERTIES = 0x40;
/**
 * the skip flags of the mode of the options that apply: without the flags that `ParseMode.PARSE_VALUES` and
 * `ParseMode.PARSE_PRELUDES_AND_SELECTORS` cancel, 0 when the css must be parsed: css modules rename the selectors,
 * `validation: true` validates the css. the visitors read the nodes as they are parsed: a part of the css that is not
 * parsed is a raw node, it has no tokens
 * @param mode the resolved mode, see `parseMode()`
 * @param options
 * @internal
 */
function skipFlags(mode, options) {
    if ((mode & ParseMode.WHITE_SPACE) === 0 || options.module || options.validation === true) {
        return 0;
    }
    // the parse flags cancel the skip flags: the css is parsed, the options of the skip modes still apply
    let skip = mode & ParseMode.WHITE_SPACE;
    if (mode & ParseMode.PARSE_VALUES) {
        skip &= ~ParseMode.SKIP_VALUES;
        // the values of the custom properties are raw, like css-tree
        if (!(mode & ParseMode.PARSE_CUSTOM_PROPERTIES)) {
            skip |= SKIP_CUSTOM_PROPERTIES;
        }
    }
    if (mode & ParseMode.PARSE_PRELUDES_AND_SELECTORS) {
        skip &= ~ParseMode.SKIP_PRELUDES_AND_SELECTORS;
    }
    return skip;
}
/**
 * the status of a raw node: its selector, its prelude or its value is not parsed, the node is not validated
 */
const RAW_NODE_STATUS = EnumAstNodeStatus.Raw | EnumAstNodeStatus.Unvalidated;
/**
 * a statement as a raw node: a rule whose selector is not parsed, an at-rule whose prelude is not parsed, a declaration
 * whose value is not parsed. `@import` and `@charset` are parsed: they are resolved or removed
 * @param arena
 * @param tokens the tokens of the statement, without its delimiter and its leading whitespace
 * @param contextType the type of the parent node
 * @param block the statement is followed by a block
 * @param skip the skip flags, see {@link skipFlags}
 * @param delimiter the code unit of the delimiter of the statement (`;`, `{`, `}`), -1 at the end of the input
 * @param delimiterStart the offset of the delimiter, the end of the last token at the end of the input
 * @param start the index of the first token of the statement: the array is not changed
 * @param end the index after the last token of the statement
 * @returns the node, 0 when the statement is parsed, -1 when it is dropped
 * @internal
 */
function parseRawNode(arena, tokens, contextType, block, skip, delimiter, delimiterStart, start = 0, end = tokens.length) {
    const first = tokens[start];
    const last = tokens[end - 1];
    if (arena.dataTypes[first] === EnumToken.AtRuleTokenType) {
        if (!(skip & ParseMode.SKIP_PRELUDES_AND_SELECTORS)) {
            return 0;
        }
        const source = arena.getSourceId(first);
        const codes = arena.sourceCodes(source);
        // `@charset` is followed by a single space and a double quoted string: it is dropped otherwise
        if (codes !== undefined &&
            charsetStatus(codes, arena.getSpanStart(first), arena.getSpanEnd(first), delimiterStart, delimiter) === -1) {
            return -1;
        }
        const prelude = end - start === 1
            ? arena.internString("")
            : rawString(arena, arena.getSourceId(first), arena.getSpanEnd(first), arena.getSpanEnd(last), RAW_PRELUDE);
        const node = arena.createAtRule(EnumToken.AtRuleNodeType, arena.name[first], prelude, block, null, RAW_NODE_STATUS, null);
        arena.spanLocation(node, first, last);
        return node;
    }
    if (block) {
        if (!(skip & ParseMode.SKIP_PRELUDES_AND_SELECTORS)) {
            return 0;
        }
        const node = arena.createRule(EnumToken.RuleNodeType, rawString(arena, arena.getSourceId(first), arena.getSpanStart(first), arena.getSpanEnd(last), RAW_SELECTOR), null, RAW_NODE_STATUS, null);
        arena.spanLocation(node, first, last);
        return node;
    }
    // a declaration: `name: value`. a declaration of the stylesheet is invalid: it is parsed and reported. the value of
    // a custom property is raw unless they are parsed, see ParseMode.PARSE_CUSTOM_PROPERTIES
    if ((!(skip & ParseMode.SKIP_VALUES) &&
        !(skip & SKIP_CUSTOM_PROPERTIES && arena.dataTypes[first] === EnumToken.DashedIdenTokenType)) ||
        contextType === EnumToken.StyleSheetNodeType ||
        (arena.dataTypes[first] !== EnumToken.IdenTokenType && arena.dataTypes[first] !== EnumToken.DashedIdenTokenType)) {
        return 0;
    }
    let colon = start + 1;
    while (colon < end &&
        (arena.dataTypes[tokens[colon]] === EnumToken.WhitespaceTokenType ||
            arena.dataTypes[tokens[colon]] === EnumToken.CommentTokenType)) {
        colon++;
    }
    if (colon >= end || arena.dataTypes[tokens[colon]] !== EnumToken.ColonTokenType) {
        return 0;
    }
    const custom = arena.dataTypes[first] === EnumToken.DashedIdenTokenType;
    // a declaration without a value is not valid, unless it is a custom property: `--a:;`. it is dropped
    if (colon === end - 1 && !custom) {
        return -1;
    }
    const valueStart = arena.getSpanEnd(tokens[colon]);
    const valueEnd = arena.getSpanEnd(last);
    const valueCodes = arena.sourceCodes(arena.getSourceId(first));
    // a comment is not a value: `a: /* b */;` is not valid, it is dropped
    if (!custom && valueCodes !== undefined && !hasContent(valueCodes, valueStart, valueEnd)) {
        return -1;
    }
    const text = rawString(arena, arena.getSourceId(first), valueStart, valueEnd, custom ? RAW_CUSTOM_VALUE : RAW_VALUE);
    const value = arena.createToken(EnumToken.LiteralTokenType);
    arena.stringValue[value] = text;
    arena.flags[value] |= EnumAstNodeStatus.Raw;
    const node = arena.createDeclaration(EnumToken.DeclarationNodeType, 
    // the name is in lowercase, the case of a custom property is kept: `COLOR` is `color`
    custom ? arena.stringValue[first] : arena.lowerStringId(arena.stringValue[first]), [value], RAW_NODE_STATUS, null);
    arena.spanLocation(value, colon + 1 < end ? tokens[colon + 1] : last, last);
    arena.spanLocation(node, first, last);
    return node;
}
/**
 * the status of an at-rule statement that may be `@charset`: 0 when it is another at-rule, 1 when it is a valid
 * `@charset`, -1 when it is not valid. `@charset` is followed by a single space and a double quoted string, and
 * nothing else: `@charset "utf-8";`
 * @param codes
 * @param name the offset of the name, after `@`
 * @param nameEnd the offset after the name
 * @param end the offset of the delimiter of the statement
 * @param delimiter the delimiter, -1 at the end of the input
 */
function charsetStatus(codes, name, nameEnd, end, delimiter) {
    if (nameEnd - name !== 7) {
        return 0;
    }
    const charset = "charset";
    let exact = true;
    for (let i = 0; i < 7; i++) {
        const code = codes[name + i];
        if ((code | 0x20) !== charset.charCodeAt(i)) {
            return 0;
        }
        exact &&= code === charset.charCodeAt(i);
    }
    return exact &&
        delimiter === 0x3b &&
        codes[nameEnd] === 0x20 &&
        codes[nameEnd + 1] === 0x22 &&
        end - nameEnd > 2 &&
        stringEnd(codes, nameEnd + 1, end) === end &&
        codes[end - 1] === 0x22
        ? 1
        : -1;
}
/**
 * the end of a range without its trailing whitespace
 * @param codes
 * @param start
 * @param end
 */
function trimEnd(codes, start, end) {
    while (end > start && isWhiteSpace(codes[end - 1])) {
        end--;
    }
    return end;
}
/**
 * parse a css input in {@link ParseMode.WHITE_SPACE} without the tokenizer: the statements are scanned in the code
 * units of the source, their delimiters are found outside the strings, the comments, the escape sequences, the
 * unquoted urls, the parentheses and the brackets. the rules, the at-rules and the declarations are raw nodes (see
 * {@link parseRawNode}), the statements that are not valid are dropped, the comments are dropped unless they are
 * kept: `removeComments: false` keeps them, `preserveLicense` keeps the license comments (`/*!`)
 * @param arena
 * @param source the source index of the input
 * @param start the offset of the first code unit
 * @param end the offset after the last code unit
 * @param root the node the statements are appended to
 * @param preserveLicense the license comments (`/*!`) are kept
 * @param removeComments the comments are removed
 * @param skip the skip flags (see {@link skipFlags}): the selectors and the preludes are parsed without
 * {@link ParseMode.SKIP_PRELUDES_AND_SELECTORS}, the values without {@link ParseMode.SKIP_VALUES}
 * @param parse parses the statements whose selector, prelude or value is parsed, see {@link RawStatementParser}. with
 * no skip flag, every statement is parsed: the text is parsed by the sub-parsers, see `parseTextStatements()`
 * @param open the blocks that the end of the input leaves open are added to it
 * @returns the number of raw nodes created
 * @internal
 */
function parseRawInput(arena, source, start, end, root, preserveLicense, removeComments, skip = ParseMode.WHITE_SPACE, parse = null, open = null) {
    // the statements that are parsed: their selector or their prelude, their value. no skip flag: every statement
    const parsePreludes = parse !== null && (skip & ParseMode.SKIP_PRELUDES_AND_SELECTORS) === 0;
    const parseValues = parse !== null && (skip & ParseMode.SKIP_VALUES) === 0;
    const parseAll = parse !== null && skip === 0;
    const codes = arena.sourceCodes(source);
    if (codes === undefined) {
        return 0;
    }
    const bytes = codes instanceof Uint8Array;
    const stack = [];
    let context = root;
    let count = 0;
    let i = start;
    while (i < end) {
        let code = codes[i];
        // whitespace and comments between the statements
        if (isWhiteSpace(code)) {
            i++;
            continue;
        }
        if (code === 0x2f && i + 1 < end && codes[i + 1] === 0x2a) {
            const close = commentEnd(codes, i, end);
            if (!removeComments || (preserveLicense && i + 2 < end && codes[i + 2] === 0x21)) {
                const comment = arena.createComment(EnumToken.CommentTokenType, sourceRange(arena, codes, source, i, close));
                arena.setTokenLocation(comment, source, i, close);
                arena.appendNewChild(context, comment);
                count++;
            }
            i = close;
            continue;
        }
        if (code === 0x7d) {
            if (stack.length > 0) {
                arena.setSpan(context, arena.getSourceId(context), arena.getSpanStart(context), i + 1);
                stack.pop();
                context = stack.length > 0 ? stack[stack.length - 1] : root;
            }
            i++;
            continue;
        }
        if (code === 0x3b) {
            i++;
            continue;
        }
        // the statement: up to `;`, `{` or `}` outside the parentheses and the brackets
        const statement = i;
        const custom = code === 0x2d && i + 1 < end && codes[i + 1] === 0x2d;
        let depth = 0;
        // the blocks of a value: `--a: {b: c}`, `@apply --m({a})`
        let blocks = 0;
        let colon = -1;
        let t = i;
        scan: for (; t < end; t++) {
            code = codes[t];
            // the code units that do not delimit anything. the bytes of an ascii or a utf-8 source are looked up without a
            // range check
            if (bytes) {
                while (scanned[code] === 0) {
                    if (++t === end) {
                        break scan;
                    }
                    code = codes[t];
                }
            }
            else {
                while (code > 0xff || scanned[code] === 0) {
                    if (++t === end) {
                        break scan;
                    }
                    code = codes[t];
                }
            }
            switch (code) {
                case 0x22:
                case 0x27:
                    t = stringEnd(codes, t, end) - 1;
                    break;
                case 0x5c:
                    t++;
                    break;
                case 0x2f:
                    if (t + 1 < end && codes[t + 1] === 0x2a) {
                        t = commentEnd(codes, t, end) - 1;
                    }
                    break;
                case 0x28:
                    // an unquoted url: up to `)`
                    if (t >= 3 &&
                        (codes[t - 1] | 0x20) === 0x6c &&
                        (codes[t - 2] | 0x20) === 0x72 &&
                        (codes[t - 3] | 0x20) === 0x75 &&
                        (t === 3 || !isNameCode(codes[t - 4]))) {
                        let j = t + 1;
                        while (j < end && isWhiteSpace(codes[j])) {
                            j++;
                        }
                        if (j < end && codes[j] !== 0x22 && codes[j] !== 0x27) {
                            while (j < end && codes[j] !== 0x29) {
                                j += codes[j] === 0x5c ? 2 : 1;
                            }
                            t = j;
                            break;
                        }
                    }
                    depth++;
                    break;
                case 0x5b:
                    depth++;
                    break;
                case 0x29:
                case 0x5d:
                    if (depth > 0) {
                        depth--;
                    }
                    break;
                case 0x3a:
                    if (colon === -1 && depth === 0) {
                        colon = t;
                    }
                    break;
                case 0x7b:
                    if (depth > 0 || blocks > 0 || (custom && colon !== -1)) {
                        blocks++;
                        break;
                    }
                    break scan;
                case 0x7d:
                    if (blocks > 0) {
                        blocks--;
                        break;
                    }
                    break scan;
                case 0x3b:
                    if (depth === 0 && blocks === 0) {
                        break scan;
                    }
                    break;
            }
        }
        if (t > end) {
            t = end;
        }
        const delimiter = t < end ? codes[t] : -1;
        let node = 0;
        // the statement is parsed: the node is appended by the parser, the block of a dropped statement is dropped
        let parsed = false;
        if (parseAll ||
            (codes[statement] === 0x40 || delimiter === 0x7b
                ? parsePreludes
                : parseValues && colon !== -1 && context !== root && !(custom && skip & SKIP_CUSTOM_PROPERTIES))) {
            parsed = true;
            node = parse(statement, t, delimiter, context) ?? 0;
        }
        else if (codes[statement] === 0x40) {
            // an at-rule: its name, then its prelude
            let name = statement + 1;
            while (name < end && (isNameCode(codes[name]) || codes[name] === 0x5c)) {
                name += codes[name] === 0x5c ? 2 : 1;
            }
            const block = delimiter === 0x7b;
            const preludeEnd = trimEnd(codes, name, t);
            const nameId = arena.atRuleNameId(sourceRange(arena, codes, source, statement + 1, name));
            const prelude = rawString(arena, source, name, preludeEnd, RAW_PRELUDE);
            // `@charset` is followed by a single space and a double quoted string: it is dropped otherwise
            if (charsetStatus(codes, statement + 1, name, t, delimiter) !== -1) {
                node = arena.createAtRule(EnumToken.AtRuleNodeType, nameId, prelude, block, null, RAW_NODE_STATUS, null);
                // the location of an at-rule starts with its name
                arena.setTokenLocation(node, source, statement + 1, preludeEnd);
            }
            else if (block) {
                // the block of the dropped at-rule is dropped
                const dropped = arena.createAtRule(EnumToken.AtRuleNodeType, nameId, prelude, true, null, RAW_NODE_STATUS, null);
                stack.push(dropped);
                context = dropped;
            }
        }
        else if (delimiter === 0x7b) {
            const selectorEnd = trimEnd(codes, statement, t);
            node = arena.createRule(EnumToken.RuleNodeType, rawString(arena, source, statement, selectorEnd, RAW_SELECTOR), null, RAW_NODE_STATUS, null);
            arena.setTokenLocation(node, source, statement, selectorEnd);
        }
        else if (colon !== -1 && context !== root) {
            // a declaration: `name: value`. a declaration of the stylesheet is not valid
            const nameEnd = trimEnd(codes, statement, colon);
            const valueEnd = trimEnd(codes, colon + 1, t);
            let valueStart = colon + 1;
            while (valueStart < valueEnd && isWhiteSpace(codes[valueStart])) {
                valueStart++;
            }
            // a declaration without a value is not valid, unless it is a custom property: `--a:;`. a comment is not a
            // value: `a: /* b */;`
            if (nameEnd > statement && (custom || hasContent(codes, valueStart, valueEnd))) {
                const value = arena.createToken(EnumToken.LiteralTokenType);
                arena.stringValue[value] = rawString(arena, source, valueStart, valueEnd, custom ? RAW_CUSTOM_VALUE : RAW_VALUE);
                arena.flags[value] |= EnumAstNodeStatus.Raw;
                arena.setTokenLocation(value, source, valueStart, valueEnd);
                const name = sourceRange(arena, codes, source, statement, nameEnd);
                node = arena.createDeclaration(EnumToken.DeclarationNodeType, 
                // the name is in lowercase, the case of a custom property is kept: `COLOR` is `color`
                custom ? name : arena.lowerStringId(name), null, RAW_NODE_STATUS, null);
                arena.appendNewToken(node, value);
                arena.setTokenLocation(node, source, statement, valueEnd);
            }
        }
        if (parsed) {
            if (delimiter === 0x7b) {
                // the block of a statement that is dropped, or that has no children, is dropped
                const block = node !== 0 && arena.flags[node] & EnumAstNodeStatus.HasChildren
                    ? node
                    : arena.createRule(EnumToken.RuleNodeType, "", null, RAW_NODE_STATUS, null);
                stack.push(block);
                context = block;
            }
        }
        else if (node !== 0) {
            arena.appendNewChild(context, node);
            count++;
            if (arena.dataTypes[node] === EnumToken.DeclarationNodeType &&
                arena.dataTypes[context] === EnumToken.RuleNodeType) {
                dropIdenticalDeclaration(arena, context, node);
            }
            if (arena.flags[node] & EnumAstNodeStatus.HasChildren) {
                stack.push(node);
                context = node;
            }
        }
        // `}` closes the block at the next iteration
        i = delimiter === 0x7d ? t : t + 1;
    }
    if (open !== null) {
        for (const node of stack) {
            open.push(node);
        }
    }
    return count;
}

export { SKIP_CUSTOM_PROPERTIES, parseRawInput, parseRawNode, rawString, skipFlags };
