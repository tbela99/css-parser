// the skip flags of the parser (see ParseMode.WHITE_SPACE, skipFlags()): the selectors, the preludes of the at-rules and
// the values of the declarations are not parsed, they are kept as the text of their
// source with the whitespace and the comments removed. the node has the flag EnumAstNodeStatus.Raw
import { EnumAstNodeStatus, EnumToken, Features, ParseMode } from "../../ast/types.ts";
import type { AstArena } from "../../ast/arena.ts";
import type { CodeUnits } from "./codes.ts";
import { stringCodeUnits } from "../input.ts";
import { commentEnd, isNameCode, isWhiteSpace, RAW_CUSTOM_VALUE, RAW_PRELUDE, RAW_SELECTOR, RAW_VALUE, stringEnd, trimRange } from "./trim.ts";
import { StringSource } from "../../ast/strings.ts";
import type { AstNode, Token } from "../../@types/index.d.ts";

/**
 * the ascii code units that the statement scanner reads (see {@link parseRawInput}): quotes, `\\`, `/`, parentheses,
 * brackets, braces, `:` and `;`. the other code units are skipped. 256 entries: a byte is looked up without a range check
 */
const scanned: Uint8Array = new Uint8Array(256);

for (const code of [0x22, 0x27, 0x5c, 0x2f, 0x28, 0x29, 0x5b, 0x5d, 0x3a, 0x3b, 0x7b, 0x7d]) {
    scanned[code] = 1;
}

/**
 * the last declaration of each name in the rule that is parsed (see {@link dropIdenticalDeclaration}), by name id: the
 * declaration, its rule and the number of the run of declarations. the arrays are reused by the parses
 */
let lastDeclaration: Int32Array = new Int32Array(1024);
let lastRule: Int32Array = new Int32Array(1024);
let lastRun: Int32Array = new Int32Array(1024);

/**
 * the number of the run of declarations: it changes with the arena, and when a declaration does not follow a
 * declaration or a comment (the first declaration of a rule, a declaration after a nested rule). 0 is no run
 */
let runNumber: number = 0;

/**
 * the arena of the declarations that are tracked
 */
let trackedArena: AstArena | null = null;

/**
 * the buffers the declarations are trimmed to, see {@link sameValue}. reused
 */
let previousValue: Uint16Array = new Uint16Array(256);
let currentValue: Uint16Array = new Uint16Array(256);

/**
 * the offset of the next code unit of a value that is rendered: the whitespace, the comments and the leading zero of a
 * number (`0.5` is `.5`) are skipped
 * @param codes
 * @param i
 * @param end
 */
function nextSignificant(codes: CodeUnits, i: number, end: number): number {
    while (i < end) {
        const code: number = codes[i];

        if (isWhiteSpace(code)) {
            i++;
        } else if (code === 0x2f && i + 1 < end && codes[i + 1] === 0x2a) {
            i = commentEnd(codes, i, end);
        } else if (code === 0x30 && i + 1 < end && codes[i + 1] === 0x2e && (i === 0 || !(codes[i - 1] >= 0x30 && codes[i - 1] <= 0x39))) {
            i++;
        } else {
            break;
        }
    }

    return i;
}

/**
 * false if two values cannot be rendered the same: their code units differ once the whitespace, the comments and the
 * leading zeros are skipped. the values that may be the same are compared trimmed, see {@link sameValue}
 * @param codes
 * @param a
 * @param aEnd
 * @param b
 * @param bEnd
 */
function sameSignificantCodes(codes: CodeUnits, a: number, aEnd: number, b: number, bEnd: number): boolean {
    // the code units that are the same, like the names of the declarations: they are not read one by one. a comment
    // that the prefix ends in is compared as text, the values are not the same
    while (a < aEnd && b < bEnd && codes[a] === codes[b]) {
        a++;
        b++;
    }

    for (;;) {
        a = nextSignificant(codes, a, aEnd);
        b = nextSignificant(codes, b, bEnd);

        if (a === aEnd || b === bEnd) {
            return a === aEnd && b === bEnd;
        }

        if (codes[a] !== codes[b]) {
            return false;
        }

        a++;
        b++;
    }
}

/**
 * true if two values are rendered the same: the same code units, or the same text once trimmed (see {@link trimRange}):
 * the whitespace is collapsed, the comments are ignored. `color: red` and `color:red` are the same
 * @param codes
 * @param a the offset of the first value
 * @param aEnd
 * @param b the offset of the second value
 * @param bEnd
 */
function sameValue(codes: CodeUnits, a: number, aEnd: number, b: number, bEnd: number): boolean {
    // the same code units: most of the identical values
    if (aEnd - a === bEnd - b) {
        let i: number = 0;

        while (b + i < bEnd && codes[a + i] === codes[b + i]) {
            i++;
        }

        if (b + i === bEnd) {
            return true;
        }
    }

    // most of the values differ at their first significant code unit: they are not trimmed
    if (!sameSignificantCodes(codes, a, aEnd, b, bEnd)) {
        return false;
    }

    if (previousValue.length < aEnd - a) {
        previousValue = new Uint16Array(Math.max(aEnd - a, previousValue.length * 2));
    }

    if (currentValue.length < bEnd - b) {
        currentValue = new Uint16Array(Math.max(bEnd - b, currentValue.length * 2));
    }

    // the comments are not compared
    const length: number = trimRange(codes, a, aEnd, false, true, previousValue, 0, false, RAW_VALUE);

    if (length !== trimRange(codes, b, bEnd, false, true, currentValue, 0, false, RAW_VALUE)) {
        return false;
    }

    for (let i: number = 0; i < length; i++) {
        if (previousValue[i] !== currentValue[i]) {
            return false;
        }
    }

    return true;
}

/**
 * the white space modes do not validate the css: a declaration is dropped when the declaration that follows it in the
 * rule is rendered the same, see {@link sameValue}: `color:red;color: red` is `color:red`. the declaration that
 * follows wins: `margin:0;margin-top:1px;margin:0` is `margin-top:1px;margin:0`. a declaration is compared with the
 * last declaration of its name (the lowercase name id, the name of a custom property as it is written), the names are
 * tracked again after a nested rule. the source text of the declarations is compared: their name, their value and
 * `!important`
 * @param arena
 * @param rule the rule of the declaration
 * @param declaration the declaration appended to the rule
 * @internal
 */
export function dropIdenticalDeclaration(arena: AstArena, rule: AstNode, declaration: AstNode): void {
    const name: number = arena.name[declaration];
    const previousSibling: AstNode = arena.previousSibling[declaration];

    // another arena, the first declaration of the rule, a declaration after a nested rule: a new run
    if (
        arena !== trackedArena ||
        previousSibling === 0 ||
        (arena.dataTypes[previousSibling] !== EnumToken.DeclarationNodeType &&
            arena.dataTypes[previousSibling] !== EnumToken.CommentNodeType)
    ) {
        trackedArena = arena;
        runNumber++;
    }

    if (name >= lastDeclaration.length) {
        const size: number = Math.max(name + 1, lastDeclaration.length * 2);
        const grow = (array: Int32Array): Int32Array => {
            const grown: Int32Array = new Int32Array(size);

            grown.set(array);
            return grown;
        };

        lastDeclaration = grow(lastDeclaration);
        lastRule = grow(lastRule);
        lastRun = grow(lastRun);
    }

    if (lastRun[name] === runNumber && lastRule[name] === rule) {
        const previous: AstNode = lastDeclaration[name];
        const codes: CodeUnits | undefined = arena.sourceCodes(arena.getSourceId(declaration));

        if (
            codes !== undefined &&
            arena.parents[previous] === rule &&
            arena.getSourceId(previous) === arena.getSourceId(declaration) &&
            sameValue(
                codes,
                arena.getSpanStart(previous),
                arena.getSpanEnd(previous),
                arena.getSpanStart(declaration),
                arena.getSpanEnd(declaration),
            )
        ) {
            arena.detach(previous);
        }
    }

    lastDeclaration[name] = declaration;
    lastRule[name] = rule;
    lastRun[name] = runNumber;
}

/**
 * the node type of an at-rule: {@link EnumToken.KeyframesAtRuleNodeType} for `@keyframes` and its vendor prefixed forms
 * (`@-webkit-keyframes`), their rules are keyframe rules (see `parseSelector()`). {@link EnumToken.AtRuleNodeType}
 * otherwise
 * @param arena
 * @param name string id of the name, without `@`
 */
function atRuleNodeType(arena: AstArena, name: number): EnumToken {
    const length: number = arena.stringLength(name);

    // "keyframes" or "-" + vendor + "-keyframes", ignoring the case. no string is created
    if (
        length < 9 ||
        (length !== 9 &&
            (length < 12 || arena.stringCodeAt(name, 0) !== 0x2d || arena.stringCodeAt(name, length - 10) !== 0x2d))
    ) {
        return EnumToken.AtRuleNodeType;
    }

    for (let i: number = 0; i < 9; i++) {
        // ascii letters: | 0x20 is the lowercase letter
        if ((arena.stringCodeAt(name, length - 9 + i) | 0x20) !== KEYFRAMES.charCodeAt(i)) {
            return EnumToken.AtRuleNodeType;
        }
    }

    return EnumToken.KeyframesAtRuleNodeType;
}

/**
 * the name of `@keyframes`, see {@link atRuleNodeType}
 */
const KEYFRAMES: string = "keyframes";

/**
 * the string id of a range of a source: a raw string (see `AstArena.storeRaw()`), trimmed when it is rendered or read
 * @param arena
 * @param source the source index
 * @param start
 * @param end
 * @param kind the kind of range: `RAW_PRELUDE`, `RAW_VALUE` or `RAW_SELECTOR` (see `trimRange()`)
 * @internal
 */
export function rawString(arena: AstArena, source: number, start: number, end: number, kind: number): number {
    return arena.storeRaw(source, start, end, kind);
}

/**
 * true if a range has a code unit that is not whitespace or a comment: the trimmed range is not empty
 * @param codes
 * @param start
 * @param end
 */
function hasContent(codes: CodeUnits, start: number, end: number): boolean {
    while (start < end) {
        const code: number = codes[start];

        if (isWhiteSpace(code)) {
            start++;
        } else if (code === 0x2f && start + 1 < end && codes[start + 1] === 0x2a) {
            start = commentEnd(codes, start, end);
        } else {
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
function sourceRange(arena: AstArena, codes: CodeUnits, source: number, start: number, end: number): number {
    if (arena.sourceUtf8(source)?.hasNonAscii(start, end)) {
        const decoded: CodeUnits = stringCodeUnits(arena.sourceText(source, start, end)!);

        return arena.internRange(decoded, 0, decoded.length, StringSource.Pool);
    }

    return arena.internRange(codes, start, end, source);
}

/**
 * the skip flag of the values of the declarations, the custom properties excepted (see {@link SKIP_CUSTOM_PROPERTIES}):
 * a value is the text of its source, see {@link skipFlags}
 * @internal
 */
export const SKIP_VALUES: number = 0x1;

/**
 * the skip flag of the at-rule preludes, see {@link skipFlags}. `@import` and `@charset` are not parsed either: only
 * the whitespace and the balanced tokens are checked, `@charset` requires a single space and a double quoted string
 * @internal
 */
export const SKIP_AT_RULE_PRELUDES: number = 0x2;

/**
 * the skip flag of the selectors of the rules, see {@link skipFlags}
 * @internal
 */
export const SKIP_SELECTORS: number = 0x4;

/**
 * the skip flag of the values of the custom properties, see {@link skipFlags}
 * @internal
 */
export const SKIP_CUSTOM_PROPERTIES: number = 0x40;

/**
 * the skip flags of {@link ParseMode.WHITE_SPACE} without a parse feature: nothing is parsed
 * @internal
 */
export const SKIP_ALL: number = SKIP_VALUES | SKIP_AT_RULE_PRELUDES | SKIP_SELECTORS | SKIP_CUSTOM_PROPERTIES;

/**
 * the skip flags of the mode of the options, 0 when the css must be parsed: css modules rename the selectors,
 * `validation: true` validates the css. in {@link ParseMode.WHITE_SPACE}, the values, the selectors and the preludes
 * are raw nodes, whatever the visitor: its handlers receive the raw nodes and the raw tokens. the parse features
 * ({@link Features.PARSE_AT_RULE_PRELUDES}, {@link Features.PARSE_SELECTORS}, {@link Features.PARSE_VALUES},
 * {@link Features.PARSE_CUSTOM_PROPERTIES}) parse their part, without validation
 * @param mode the resolved mode, see `parseMode()`
 * @param options
 * @internal
 */
export function skipFlags(mode: ParseMode, options: { validation?: unknown; module?: unknown; features?: number }): number {
    if (mode !== ParseMode.WHITE_SPACE || options.module || options.validation === true) {
        return 0;
    }

    const features: number = options.features ?? 0;

    return (
        (features & Features.PARSE_AT_RULE_PRELUDES ? 0 : SKIP_AT_RULE_PRELUDES) |
        (features & Features.PARSE_SELECTORS ? 0 : SKIP_SELECTORS) |
        (features & Features.PARSE_VALUES ? 0 : SKIP_VALUES) |
        (features & Features.PARSE_CUSTOM_PROPERTIES ? 0 : SKIP_CUSTOM_PROPERTIES)
    );
}

/**
 * the status of a raw node: its selector, its prelude or its value is not parsed, the node is not validated
 */
const RAW_NODE_STATUS: number = EnumAstNodeStatus.Raw | EnumAstNodeStatus.Unvalidated;

/**
 * parse a statement of a skip mode whose selector, its prelude or its value is parsed, see {@link parseRawInput}: the
 * statement is tokenized and parsed like the statements of the parser, the node is appended to the context
 * @param start the offset of the first code unit of the statement
 * @param end the offset of its delimiter, the end of the input
 * @param delimiter the code unit of the delimiter (`;`, `{`, `}`), -1 at the end of the input
 * @param context the parent of the statement
 * @returns the node, null when the statement is dropped
 * @internal
 */
export type RawStatementParser = (start: number, end: number, delimiter: number, context: AstNode) => AstNode | null;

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
export function parseRawNode(
    arena: AstArena,
    tokens: Token[],
    contextType: EnumToken,
    block: boolean,
    skip: number,
    delimiter: number,
    delimiterStart: number,
    start: number = 0,
    end: number = tokens.length,
): AstNode {
    const first: Token = tokens[start];
    const last: Token = tokens[end - 1];

    if (arena.dataTypes[first] === EnumToken.AtRuleTokenType) {
        if (!(skip & SKIP_AT_RULE_PRELUDES)) {
            return 0;
        }

        const source: number = arena.getSourceId(first);
        const codes: CodeUnits | undefined = arena.sourceCodes(source);

        // `@charset` is followed by a single space and a double quoted string: it is dropped otherwise
        if (
            codes !== undefined &&
            charsetStatus(codes, arena.getSpanStart(first), arena.getSpanEnd(first), delimiterStart, delimiter) === -1
        ) {
            return -1;
        }

        const prelude: number =
            end - start === 1
                ? arena.internString("")
                : rawString(arena, arena.getSourceId(first), arena.getSpanEnd(first), arena.getSpanEnd(last), RAW_PRELUDE);

        const node: AstNode = arena.createAtRule(
            // the rules of `@keyframes` are keyframe rules: `from {}`, see parseSelector()
            atRuleNodeType(arena, arena.name[first]),
            arena.name[first],
            prelude,
            block,
            null,
            RAW_NODE_STATUS,
            null,
        );

        arena.spanLocation(node, first, last);
        return node;
    }

    if (block) {
        if (!(skip & SKIP_SELECTORS)) {
            return 0;
        }

        const node: AstNode = arena.createRule(
            EnumToken.RuleNodeType,
            rawString(arena, arena.getSourceId(first), arena.getSpanStart(first), arena.getSpanEnd(last), RAW_SELECTOR),
            null,
            RAW_NODE_STATUS,
            null,
        );

        arena.spanLocation(node, first, last);
        return node;
    }

    // a declaration: `name: value`. a declaration of the stylesheet is invalid: it is parsed and reported. the values
    // of the custom properties have their own flag, see SKIP_CUSTOM_PROPERTIES
    if (
        !(skip & (arena.dataTypes[first] === EnumToken.DashedIdenTokenType ? SKIP_CUSTOM_PROPERTIES : SKIP_VALUES)) ||
        contextType === EnumToken.StyleSheetNodeType ||
        (arena.dataTypes[first] !== EnumToken.IdenTokenType && arena.dataTypes[first] !== EnumToken.DashedIdenTokenType)
    ) {
        return 0;
    }

    let colon: number = start + 1;

    while (
        colon < end &&
        (arena.dataTypes[tokens[colon]] === EnumToken.WhitespaceTokenType ||
            arena.dataTypes[tokens[colon]] === EnumToken.CommentTokenType)
    ) {
        colon++;
    }

    if (colon >= end || arena.dataTypes[tokens[colon]] !== EnumToken.ColonTokenType) {
        return 0;
    }

    const custom: boolean = arena.dataTypes[first] === EnumToken.DashedIdenTokenType;
    // a declaration without a value is not valid, unless it is a custom property: `--a:;`. it is dropped
    if (colon === end - 1 && !custom) {
        return -1;
    }

    const valueStart: number = arena.getSpanEnd(tokens[colon]);
    const valueEnd: number = arena.getSpanEnd(last);
    const valueCodes: CodeUnits | undefined = arena.sourceCodes(arena.getSourceId(first));

    // a comment is not a value: `a: /* b */;` is not valid, it is dropped
    if (!custom && valueCodes !== undefined && !hasContent(valueCodes, valueStart, valueEnd)) {
        return -1;
    }

    const text: number = rawString(arena, arena.getSourceId(first), valueStart, valueEnd, custom ? RAW_CUSTOM_VALUE : RAW_VALUE);

    const value: Token = arena.createToken(EnumToken.LiteralTokenType);

    arena.stringValue[value] = text;
    arena.flags[value] |= EnumAstNodeStatus.Raw;

    const node: AstNode = arena.createDeclaration(
        EnumToken.DeclarationNodeType,
        // the name is in lowercase, the case of a custom property is kept: `COLOR` is `color`
        custom ? arena.stringValue[first] : arena.lowerStringId(arena.stringValue[first]),
        [value],
        RAW_NODE_STATUS,
        null,
    );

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
function charsetStatus(codes: CodeUnits, name: number, nameEnd: number, end: number, delimiter: number): number {
    if (nameEnd - name !== 7) {
        return 0;
    }

    const charset: string = "charset";
    let exact: boolean = true;

    for (let i = 0; i < 7; i++) {
        const code: number = codes[name + i];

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
function trimEnd(codes: CodeUnits, start: number, end: number): number {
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
 * @param skip the skip flags (see {@link skipFlags}): the preludes are parsed without {@link SKIP_AT_RULE_PRELUDES},
 * the selectors without {@link SKIP_SELECTORS}, the values without {@link SKIP_VALUES}, the values of the custom
 * properties without {@link SKIP_CUSTOM_PROPERTIES}
 * @param parse parses the statements whose selector, prelude or value is parsed, see {@link RawStatementParser}. with
 * no skip flag, every statement is parsed: the text is parsed by the sub-parsers, see `parseTextStatements()`
 * @param open the blocks that the end of the input leaves open are added to it
 * @returns the number of raw nodes created
 * @internal
 */
export function parseRawInput(
    arena: AstArena,
    source: number,
    start: number,
    end: number,
    root: AstNode,
    preserveLicense: boolean,
    removeComments: boolean,
    skip: number = SKIP_ALL,
    parse: RawStatementParser | null = null,
    open: AstNode[] | null = null,
): number {
    // the statements that are parsed: their prelude, their selector, their value. no skip flag: every statement
    const parsePreludes: boolean = parse !== null && (skip & SKIP_AT_RULE_PRELUDES) === 0;
    const parseSelectors: boolean = parse !== null && (skip & SKIP_SELECTORS) === 0;
    const parseValues: boolean = parse !== null && (skip & SKIP_VALUES) === 0;
    const parseCustomProperties: boolean = parse !== null && (skip & SKIP_CUSTOM_PROPERTIES) === 0;
    const parseAll: boolean = parse !== null && skip === 0;

    const codes: CodeUnits | undefined = arena.sourceCodes(source);

    if (codes === undefined) {
        return 0;
    }

    const bytes: boolean = codes instanceof Uint8Array;
    const stack: AstNode[] = [];
    let context: AstNode = root;
    let count: number = 0;
    let i: number = start;

    while (i < end) {
        let code: number = codes[i];

        // whitespace and comments between the statements
        if (isWhiteSpace(code)) {
            i++;
            continue;
        }

        if (code === 0x2f && i + 1 < end && codes[i + 1] === 0x2a) {
            const close: number = commentEnd(codes, i, end);

            if (!removeComments || (preserveLicense && i + 2 < end && codes[i + 2] === 0x21)) {
                const comment: AstNode = arena.createComment(
                    EnumToken.CommentTokenType,
                    sourceRange(arena, codes, source, i, close),
                );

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
        const statement: number = i;
        const custom: boolean = code === 0x2d && i + 1 < end && codes[i + 1] === 0x2d;
        let depth: number = 0;
        // the blocks of a value: `--a: {b: c}`, `@apply --m({a})`
        let blocks: number = 0;
        let colon: number = -1;
        let t: number = i;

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
            } else {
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
                    if (
                        t >= 3 &&
                        (codes[t - 1] | 0x20) === 0x6c &&
                        (codes[t - 2] | 0x20) === 0x72 &&
                        (codes[t - 3] | 0x20) === 0x75 &&
                        (t === 3 || !isNameCode(codes[t - 4]))
                    ) {
                        let j: number = t + 1;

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

        const delimiter: number = t < end ? codes[t] : -1;
        let node: AstNode = 0;
        // the statement is parsed: the node is appended by the parser, the block of a dropped statement is dropped
        let parsed: boolean = false;

        if (
            parseAll ||
            (codes[statement] === 0x40
                ? parsePreludes
                : delimiter === 0x7b
                  ? parseSelectors
                  : (custom ? parseCustomProperties : parseValues) && colon !== -1 && context !== root)
        ) {
            parsed = true;
            node = (parse as RawStatementParser)(statement, t, delimiter, context) ?? 0;
        } else if (codes[statement] === 0x40) {
            // an at-rule: its name, then its prelude
            let name: number = statement + 1;

            while (name < end && (isNameCode(codes[name]) || codes[name] === 0x5c)) {
                name += codes[name] === 0x5c ? 2 : 1;
            }

            const block: boolean = delimiter === 0x7b;
            const preludeEnd: number = trimEnd(codes, name, t);
            const nameId: number = arena.atRuleNameId(sourceRange(arena, codes, source, statement + 1, name));
            const prelude: number = rawString(arena, source, name, preludeEnd, RAW_PRELUDE);

            // `@charset` is followed by a single space and a double quoted string: it is dropped otherwise
            if (charsetStatus(codes, statement + 1, name, t, delimiter) !== -1) {
                node = arena.createAtRule(
                    // the rules of `@keyframes` are keyframe rules: `from {}`, see parseSelector()
                    atRuleNodeType(arena, nameId),
                    nameId,
                    prelude,
                    block,
                    null,
                    RAW_NODE_STATUS,
                    null,
                );
                // the location of an at-rule starts with its name
                arena.setTokenLocation(node, source, statement + 1, preludeEnd);
            } else if (block) {
                // the block of the dropped at-rule is dropped
                const dropped: AstNode = arena.createAtRule(EnumToken.AtRuleNodeType, nameId, prelude, true, null, RAW_NODE_STATUS, null);

                stack.push(dropped);
                context = dropped;
            }
        } else if (delimiter === 0x7b) {
            const selectorEnd: number = trimEnd(codes, statement, t);

            node = arena.createRule(
                EnumToken.RuleNodeType,
                rawString(arena, source, statement, selectorEnd, RAW_SELECTOR),
                null,
                RAW_NODE_STATUS,
                null,
            );

            arena.setTokenLocation(node, source, statement, selectorEnd);
        } else if (colon !== -1 && context !== root) {
            // a declaration: `name: value`. a declaration of the stylesheet is not valid
            const nameEnd: number = trimEnd(codes, statement, colon);
            const valueEnd: number = trimEnd(codes, colon + 1, t);
            let valueStart: number = colon + 1;

            while (valueStart < valueEnd && isWhiteSpace(codes[valueStart])) {
                valueStart++;
            }

            // a declaration without a value is not valid, unless it is a custom property: `--a:;`. a comment is not a
            // value: `a: /* b */;`
            if (nameEnd > statement && (custom || hasContent(codes, valueStart, valueEnd))) {
                const value: Token = arena.createToken(EnumToken.LiteralTokenType);

                arena.stringValue[value] = rawString(arena, source, valueStart, valueEnd, custom ? RAW_CUSTOM_VALUE : RAW_VALUE);
                arena.flags[value] |= EnumAstNodeStatus.Raw;
                arena.setTokenLocation(value, source, valueStart, valueEnd);

                const name: number = sourceRange(arena, codes, source, statement, nameEnd);

                node = arena.createDeclaration(
                    EnumToken.DeclarationNodeType,
                    // the name is in lowercase, the case of a custom property is kept: `COLOR` is `color`
                    custom ? name : arena.lowerStringId(name),
                    null,
                    RAW_NODE_STATUS,
                    null,
                );
                arena.appendNewToken(node, value);

                arena.setTokenLocation(node, source, statement, valueEnd);
                arena.appendNewChild(context, node);
                count++;

                if (arena.dataTypes[context] === EnumToken.RuleNodeType) {
                    dropIdenticalDeclaration(arena, context, node);
                }

                node = 0;
            }
        }

        if (parsed) {
            if (delimiter === 0x7b) {
                // the block of a statement that is dropped, or that has no children, is dropped
                const block: AstNode =
                    node !== 0 && arena.flags[node] & EnumAstNodeStatus.HasChildren
                        ? node
                        : arena.createRule(EnumToken.RuleNodeType, "", null, RAW_NODE_STATUS, null);

                stack.push(block);
                context = block;
            }
        } else if (node !== 0) {
            arena.appendNewChild(context, node);
            count++;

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
