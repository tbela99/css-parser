// the text of the raw nodes (see ParseMode.WHITE_SPACE): a range of a source without its comments, with its whitespace
// collapsed. the range is trimmed when it is rendered or read, see `StringTable.storeRaw()`
import type { CodeUnits } from "./codes.ts";

/**
 * true if a code unit is whitespace
 * @param code
 * @internal
 */
export function isWhiteSpace(code: number): boolean {
    return code === 0x20 || code === 0x09 || code === 0x0a || code === 0x0c || code === 0x0d;
}

/**
 * true if a code unit is part of a name: a letter, a digit, `-`, `_` or a non ascii character
 * @param code
 * @internal
 */
export function isNameCode(code: number): boolean {
    return (
        (code >= 0x61 && code <= 0x7a) ||
        (code >= 0x41 && code <= 0x5a) ||
        (code >= 0x30 && code <= 0x39) ||
        code === 0x2d ||
        code === 0x5f ||
        code >= 0x80
    );
}

/**
 * the end of a comment that starts at an offset: the offset after its `*\/`, the end of the input when it is not closed
 * @param codes
 * @param i the offset of the `/`
 * @param end
 * @internal
 */
export function commentEnd(codes: CodeUnits, i: number, end: number): number {
    for (i += 2; i + 1 < end; i++) {
        if (codes[i] === 0x2a && codes[i + 1] === 0x2f) {
            return i + 2;
        }
    }

    return end;
}

/**
 * true if a range of code units is an identifier without escape sequences: `a`, `-a`, `--a`, `_a`, not `1a`, `-1`
 * or `-`
 * @param codes
 * @param start
 * @param end
 * @internal
 */
export function isIdentifier(codes: CodeUnits, start: number, end: number): boolean {
    if (start >= end) {
        return false;
    }

    let i: number = start;

    if (codes[i] === 0x2d) {
        i++;

        if (i === end) {
            return false;
        }

        if (codes[i] === 0x2d) {
            i++;
        } else if (codes[i] >= 0x30 && codes[i] <= 0x39) {
            return false;
        }
    } else if (codes[i] >= 0x30 && codes[i] <= 0x39) {
        return false;
    }

    for (; i < end; i++) {
        if (!isNameCode(codes[i])) {
            return false;
        }
    }

    return true;
}

/**
 * the end of a string that starts at an offset: the offset after its closing quote, or after the new line or the end
 * of the input that ends it
 * @param codes
 * @param i the offset of the quote
 * @param end
 * @internal
 */
export function stringEnd(codes: CodeUnits, i: number, end: number): number {
    const quote: number = codes[i];

    for (i++; i < end; i++) {
        const code: number = codes[i];

        if (code === 0x5c) {
            i = escapeEnd(codes, i, end) - 1;
        } else if (code === quote || code === 0x0a) {
            return i + 1;
        }
    }

    return end;
}

/**
 * true if a code unit is a hexadecimal digit
 * @param code
 */
function isHexDigit(code: number): boolean {
    return (code >= 0x30 && code <= 0x39) || ((code | 0x20) >= 0x61 && (code | 0x20) <= 0x66);
}

/**
 * the offset after an escape sequence, like the tokenizer reads it: up to 6 hexadecimal digits and the whitespace that
 * follows them (`\r\n` is one whitespace), a new line (`\r\n` is one new line), or one code unit
 * @param codes
 * @param i the offset of the `\`
 * @param end
 */
function escapeEnd(codes: CodeUnits, i: number, end: number): number {
    let j: number = i + 1;

    if (j < end && isHexDigit(codes[j])) {
        const last: number = Math.min(end, j + 6);

        while (j < last && isHexDigit(codes[j])) {
            j++;
        }

        if (j < end && (codes[j] === 0x20 || codes[j] === 0x09 || codes[j] === 0x0a || codes[j] === 0x0c || codes[j] === 0x0d)) {
            j += codes[j] === 0x0d && j + 1 < end && codes[j + 1] === 0x0a ? 2 : 1;
        }

        return j;
    }

    // `\r\n` is one new line
    return j < end && codes[j] === 0x0d && j + 1 < end && codes[j + 1] === 0x0a ? j + 2 : Math.min(end, j + 1);
}

/**
 * the ascii code units that {@link trimRange} reads: whitespace, quotes, `\\`, `/` and `(`. the other code units are
 * copied
 */
const trimmed: Uint8Array = new Uint8Array(128);

for (const code of [0x20, 0x09, 0x0a, 0x0c, 0x0d, 0x22, 0x27, 0x5c, 0x2f, 0x28]) {
    trimmed[code] = 1;
}

/**
 * the ascii code units that {@link trimRange} copies as they are, without a check: the code units that are not trimmed,
 * except `0` (a leading zero may be dropped)
 */
const copied: Uint8Array = new Uint8Array(128);

for (let code = 0; code < 128; code++) {
    copied[code] = trimmed[code] === 0 && code !== 0x30 ? 1 : 0;
}

/**
 * the kind of a raw string (see `StringTable.storeRaw()`): a value. {@link trimRange} removes the whitespace that
 * separates no tokens in it
 */
export const RAW_VALUE: number = 1;

/**
 * the kind of a raw string: a selector, see {@link RAW_VALUE}
 */
export const RAW_SELECTOR: number = 2;

/**
 * the kind of a raw string: an at-rule prelude, see {@link RAW_VALUE}
 */
export const RAW_PRELUDE: number = 0;

/**
 * the kind of a raw string: the value of a custom property, see {@link RAW_VALUE}. the space after `)` is kept:
 * `--a: foo(a) b`
 */
export const RAW_CUSTOM_VALUE: number = 3;

/**
 * the ascii code units before which {@link trimRange} removes a space, by kind of raw string (`RAW_PRELUDE`,
 * `RAW_VALUE`, `RAW_SELECTOR`)
 */
const dropBefore: Uint8Array[] = [new Uint8Array(128), new Uint8Array(128), new Uint8Array(128), new Uint8Array(128)];

/**
 * the ascii code units after which {@link trimRange} removes a space, by kind of raw string
 */
const dropAfter: Uint8Array[] = [new Uint8Array(128), new Uint8Array(128), new Uint8Array(128), new Uint8Array(128)];

for (const kind of [RAW_PRELUDE, RAW_VALUE, RAW_SELECTOR, RAW_CUSTOM_VALUE]) {
    // `a , b`, `( a )`, `[ a ]`
    for (const char of ",)]{};") {
        dropBefore[kind][char.charCodeAt(0)] = 1;
    }

    for (const char of ",([{};") {
        dropAfter[kind][char.charCodeAt(0)] = 1;
    }
}

// the combinators: `a > b`, `a ~ b`, `a + b`, the attributes: `[a = b]`. a space after `)` is a descendant
// combinator: `:not(a) b`
for (const char of ">~+=") {
    dropBefore[RAW_SELECTOR][char.charCodeAt(0)] = 1;
    dropAfter[RAW_SELECTOR][char.charCodeAt(0)] = 1;
}

// `(min-width: 1px)`, `(400px <= width < 700px)`, `selector(a > b)`. a space after `)` separates the keywords:
// `(a) and (b)`
dropAfter[RAW_PRELUDE][0x3a] = 1;

for (const char of "<>=") {
    dropBefore[RAW_PRELUDE][char.charCodeAt(0)] = 1;
    dropAfter[RAW_PRELUDE][char.charCodeAt(0)] = 1;
}

// `a : b`, `red !important`, `1px * 2`, `12px / 1.5`, `translate(1px) rotate(1deg)`. `+` and `-` are not:
// `calc(1px + 2px)`
for (const char of ":!*/") {
    dropBefore[RAW_VALUE][char.charCodeAt(0)] = 1;
    dropBefore[RAW_CUSTOM_VALUE][char.charCodeAt(0)] = 1;
    dropAfter[RAW_VALUE][char.charCodeAt(0)] = 1;
    dropAfter[RAW_CUSTOM_VALUE][char.charCodeAt(0)] = 1;
}

// a custom property keeps the space after `)`: `--a: foo(a) b`
dropAfter[RAW_VALUE][0x29] = 1;

/**
 * true if a space that separates the last code unit of the output and the next code unit is removed, see
 * {@link dropBefore}: not after an escape sequence (`\, a`), a comment that is kept, or before `*` after `/`. in a prelude, a space
 * before `:` is removed when whitespace follows it: `(min-width : 1px)`, not `selector(a :hover)`
 * @param target
 * @param length the length of the output
 * @param kept the length of the output after the last escape sequence or comment
 * @param next
 * @param following the code unit after `next`, -1 at the end of the range
 * @param kind
 */
function dropSpace(
    target: Uint8Array | Uint16Array,
    length: number,
    kept: number,
    next: number,
    following: number,
    kind: number,
): boolean {
    const prev: number = target[length - 1];

    if (length === kept || (prev === 0x2f && next === 0x2a)) {
        return false;
    }

    return (
        (next < 0x80 && dropBefore[kind][next] === 1) ||
        (prev < 0x80 && dropAfter[kind][prev] === 1) ||
        (kind === RAW_PRELUDE && next === 0x3a && following !== -1 && isWhiteSpace(following))
    );
}

/**
 * true if the `0` at an offset is the leading zero of a number that is dropped: `0.5` is `.5`, `-0.5em` is `-.5em`.
 * the zero is kept in a name or a number (`a0.5`, `10.5`), after `.`, `#` or an escape sequence, and in a selector
 * @param codes
 * @param i the offset of the `0`
 * @param end
 * @param target the output
 * @param length the length of the output
 * @param offset the start of the output
 * @param kept the length of the output after the last escape sequence or comment
 * @param kind
 * @internal
 */
export function isLeadingZero(
    codes: CodeUnits,
    i: number,
    end: number,
    target: Uint8Array | Uint16Array,
    length: number,
    offset: number,
    kept: number,
    kind: number,
): boolean {
    if (
        kind === RAW_SELECTOR ||
        i + 2 >= end ||
        codes[i + 1] !== 0x2e ||
        codes[i + 2] < 0x30 ||
        codes[i + 2] > 0x39 ||
        length === kept
    ) {
        return false;
    }

    if (length === offset) {
        return true;
    }

    const prev: number = target[length - 1];

    // a sign: `-0.5`, not `a-0.5`
    if (prev === 0x2d || prev === 0x2b) {
        return length - 1 === offset || length - 1 === kept || !isNameCode(target[length - 2]);
    }

    return prev !== 0x2e && prev !== 0x23 && !isNameCode(prev);
}

/**
 * the last {@link trimRange} changed its input: the output is not a copy of the input
 */
export let trimChanged: boolean = false;

/**
 * trim a range of code units into a buffer: the comments are removed with `removeComments` (a `/*!` comment is kept
 * with `preserveLicense`), the whitespace is collapsed to a single space, the leading and trailing whitespace is removed.
 * the whitespace that separates no tokens is removed, by kind of range (see {@link dropBefore}): `a , b` is `a,b`. the
 * leading zero of the numbers is removed, see {@link isLeadingZero}. the other tokens are not optimized: the strings and the escape sequences are copied as they are, the unquoted urls without
 * their leading and trailing whitespace. {@link trimChanged} is set when the output differs from the input
 * @param codes
 * @param start
 * @param end
 * @param preserveLicense the license comments (`/*!`) are kept
 * @param removeComments the comments are removed
 * @param target the buffer, it has room for `end - start` code units from `offset`
 * @param offset
 * @param ascii the target holds bytes: a code unit that is not ascii stops the copy
 * @param kind {@link RAW_PRELUDE}, {@link RAW_VALUE}, {@link RAW_CUSTOM_VALUE} or {@link RAW_SELECTOR}
 * @returns the length of the output, -1 when `ascii` is set and a code unit is not ascii
 * @internal
 */
export function trimRange(
    codes: CodeUnits,
    start: number,
    end: number,
    preserveLicense: boolean,
    removeComments: boolean,
    target: Uint8Array | Uint16Array,
    offset: number,
    ascii: boolean,
    kind: number = RAW_PRELUDE,
): number {
    let length: number = offset;
    // the length of the output after the last escape sequence or comment: the space after it is kept
    let kept: number = -1;
    // whitespace or a comment was read: a space is written before the next code unit
    let space: boolean = false;
    // the whitespace that was read is a single space
    let single: boolean = false;
    let changed: boolean = false;
    let i: number = start;

    while (i < end) {
        let code: number = codes[i];

        // the code units that are copied as they are
        if (code >= 0x80 || trimmed[code] === 0) {
            if (space) {
                if (length > offset && !dropSpace(target, length, kept, code, i + 1 < end ? codes[i + 1] : -1, kind)) {
                    target[length++] = 0x20;
                    changed ||= !single;
                } else {
                    changed = true;
                }

                space = false;
            }

            do {
                if (ascii && code >= 0x80) {
                    return -1;
                }

                // the leading zero of a number: `0.5` is `.5`
                if (code === 0x30 && isLeadingZero(codes, i, end, target, length, offset, kept, kind)) {
                    changed = true;
                } else {
                    target[length++] = code;
                }

                // the code units that are copied without a check
                while (++i < end && (code = codes[i]) < 0x80 && copied[code] === 1) {
                    target[length++] = code;
                }

                if (i === end) {
                    break;
                }
            } while (code >= 0x80 || trimmed[code] === 0);

            continue;
        }

        if (isWhiteSpace(code)) {
            single = !space && code === 0x20;
            space = true;
            i++;
            continue;
        }

        if (code === 0x2f && i + 1 < end && codes[i + 1] === 0x2a) {
            const close: number = commentEnd(codes, i, end);

            // a comment separates two tokens: `a/**/b` is not `ab`
            if (removeComments && !(preserveLicense && i + 2 < end && codes[i + 2] === 0x21)) {
                changed = true;
                space = true;
                single = false;
                i = close;
                continue;
            }

            if (space) {
                if (length > offset) {
                    target[length++] = 0x20;
                    changed ||= !single;
                } else {
                    changed = true;
                }

                space = false;
            }

            for (; i < close; i++) {
                if (ascii && codes[i] >= 0x80) {
                    return -1;
                }

                target[length++] = codes[i];
            }

            kept = length;
            continue;
        }

        if (space) {
            if (length > offset && !dropSpace(target, length, kept, code, i + 1 < end ? codes[i + 1] : -1, kind)) {
                target[length++] = 0x20;
                changed ||= !single;
            } else {
                changed = true;
            }

            space = false;
        }

        // a string: copied up to its closing quote. the value of an attribute is not quoted when it is an identifier:
        // `[a="b"]` is `[a=b]`
        if (code === 0x22 || code === 0x27) {
            const close: number = stringEnd(codes, i, end);

            if (kind === RAW_SELECTOR && length > offset && target[length - 1] === 0x3d && isIdentifier(codes, i + 1, close - 1) && codes[close - 1] === code) {
                for (i++; i < close - 1; i++) {
                    if (ascii && codes[i] >= 0x80) {
                        return -1;
                    }

                    target[length++] = codes[i];
                }

                i = close;
                changed = true;
                continue;
            }

            for (; i < close; i++) {
                if (ascii && codes[i] >= 0x80) {
                    return -1;
                }

                target[length++] = codes[i];
            }

            continue;
        }

        // an escape sequence: `\ `, `\,`
        if (code === 0x5c) {
            const next: number = Math.min(i + 2, end);

            for (; i < next; i++) {
                if (ascii && codes[i] >= 0x80) {
                    return -1;
                }

                target[length++] = codes[i];
            }

            kept = length;
            continue;
        }

        target[length++] = code;

        // an unquoted url is copied up to `)`, without its leading and trailing whitespace: `url(a/*b*/c.png)` has no
        // comment
        if (
            code === 0x28 &&
            length - offset >= 4 &&
            (target[length - 2] | 0x20) === 0x6c &&
            (target[length - 3] | 0x20) === 0x72 &&
            (target[length - 4] | 0x20) === 0x75 &&
            (length - offset === 4 || !isNameCode(target[length - 5]))
        ) {
            let j: number = i + 1;

            while (j < end && isWhiteSpace(codes[j])) {
                j++;
            }

            if (j < end && codes[j] !== 0x22 && codes[j] !== 0x27) {
                let close: number = j;

                while (close < end && codes[close] !== 0x29) {
                    close += codes[close] === 0x5c ? 2 : 1;
                }

                close = Math.min(close, end);

                let last: number = close;

                while (last > j && isWhiteSpace(codes[last - 1])) {
                    last--;
                }

                if (j > i + 1 || last < close) {
                    changed = true;
                }

                for (; j < last; j++) {
                    if (ascii && codes[j] >= 0x80) {
                        return -1;
                    }

                    target[length++] = codes[j];
                }

                i = close;
                continue;
            }
        }

        i++;
    }

    if (space) {
        changed = true;
    }

    trimChanged = changed;
    return length - offset;
}
