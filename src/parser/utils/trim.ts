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
            i++;
        } else if (code === quote || code === 0x0a) {
            return i + 1;
        }
    }

    return end;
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
 * the last {@link trimRange} changed its input: the output is not a copy of the input
 */
export let trimChanged: boolean = false;

/**
 * trim a range of code units into a buffer: the comments are removed with `removeComments` (a `/*!` comment is kept
 * with `preserveLicense`), the whitespace is collapsed to a single space, the leading and trailing whitespace is removed.
 * the tokens are not optimized: the strings and the escape sequences are copied as they are, the unquoted urls without
 * their leading and trailing whitespace. {@link trimChanged} is set when the output differs from the input
 * @param codes
 * @param start
 * @param end
 * @param preserveLicense the license comments (`/*!`) are kept
 * @param removeComments the comments are removed
 * @param target the buffer, it has room for `end - start` code units from `offset`
 * @param offset
 * @param ascii the target holds bytes: a code unit that is not ascii stops the copy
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
): number {
    let length: number = offset;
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
                if (length > offset) {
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

                target[length++] = code;

                if (++i === end) {
                    break;
                }

                code = codes[i];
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

        // a string: copied up to its closing quote
        if (code === 0x22 || code === 0x27) {
            const close: number = stringEnd(codes, i, end);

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
