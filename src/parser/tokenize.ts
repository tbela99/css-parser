import type { ParseInfo } from "../@types/index.d.ts";
import { ColorType, EnumToken } from "../ast/types.ts";
import {
    colorsFunc,
    containerFunc,
    gridTemplateFunc,
    imageFunc,
    mathFuncs,
    pseudoElements,
    supportFunc,
    timelineFunc,
    timingFunc,
    transformFunctions,
    urlFunc,
    validationUnits,
    whenElseFunc,
    wildCardFuncs,
    attrFuncs,
    pseudoAliasMap,
    webkitExtensions,
    mozExtensions,
} from "../syntax/constants.ts";
import {
    angleUnits,
    dimensionUnits,
    flexUnits,
    frequencyUnits,
    isDigit,
    escapeEndInCodes,
    isIdentCodepoint,
    isIdentStart,
    isLetter,
    isEscapeKept,
    isUrlDelimiter,
    isNewLine,
    isNonPrintable,
    isWhiteSpace,
    resolutionUnits,
    timeUnits,
    normalizeName,
} from "../syntax/syntax.ts";
import { SourceFile } from "./source.ts";
import { checkInputLength, type CssInput, getStreamSize, isCssInput, toCodeUnits, type Utf8Text } from "./input.ts";
import { type CodeUnits, fromCodes, hashRangeLower, lowerAscii } from "./utils/codes.ts";
import { canonicalCodes, canonicalEnd, canonicalStart, registerCanonical } from "./utils/canonical.ts";
import type { AstArena } from "../ast/arena.ts";
import { StringSource } from "../ast/strings.ts";

/**
 * decoded code units of the last value decoded by {@link decodeEscapes}
 */
let decoded: Uint16Array = new Uint16Array(256);

/**
 * decode the escape sequences of a range of code units into {@link decoded}: a backslash followed by a new line, by 1 to 6
 * hexadecimal digits and an optional whitespace, or by a character. a new line is removed, the digits are replaced by
 * the character (U+FFFD for the surrogates and the values larger than U+10FFFF). the value is a string: its quote,
 * the backslashes and the characters that are not printable stay escaped. no string is created
 * @param codes
 * @param start
 * @param end
 * @returns the number of decoded code units
 */
function decodeEscapes(codes: CodeUnits, start: number, end: number, utf8: boolean): number {
    // an escaped character may be longer than its source: `\\a` is followed by a space when a digit follows it
    if (decoded.length < 1.5 * (end - start)) {
        decoded = new Uint16Array(Math.ceil(1.5 * (end - start)));
    }

    const output: Uint16Array = decoded;
    const quote: number = codes[start];
    let length: number = 0;
    let i: number = start;
    // the end of the hexadecimal digits of an escape, 0 when the next character is known
    let hexadecimal: number = 0;

    while (i < end) {
        // the space after the digits is required when a digit or a whitespace follows them
        if (hexadecimal !== 0 && length > hexadecimal) {
            if (isHexDigit(output[hexadecimal]) || isWhiteSpace(output[hexadecimal])) {
                output.copyWithin(hexadecimal + 1, hexadecimal, length++);
                output[hexadecimal] = 0x20;
            }

            hexadecimal = 0;
        }

        const code: number = codes[i];

        if (code >= 0x80 && utf8) {
            const next: number = decodeUtf8Char(codes, i, output, length);

            length = decodedLength;
            i = next;
            continue;
        }

        if (code !== 0x5c || i + 1 >= end) {
            output[length++] = code;
            i++;
            continue;
        }

        let codepoint: number = codes[i + 1];

        // \n \r \f \v U+2028 U+2029: removed, with the space that follows
        if (isNewLine(codepoint)) {
            i += codepoint === 0xd && codes[i + 2] === 0xa ? 3 : 2;

            if (i < end && codes[i] === 0x20) {
                i++;
            }

            continue;
        }

        if (!isHexDigit(codepoint)) {
            // an escaped character
            if (codepoint === quote || codepoint === 0x5c) {
                output[length++] = code;
            }

            if (codepoint >= 0x80 && utf8) {
                i = decodeUtf8Char(codes, i + 1, output, length);
                length = decodedLength;
            } else {
                output[length++] = codepoint;
                i += 2;
            }

            continue;
        }

        const next: number = escapeEndInCodes(codes, i) + 1;

        codepoint = 0;

        for (let k: number = i + 1; k < next && isHexDigit(codes[k]); k++) {
            codepoint = codepoint * 16 + (codes[k] <= 0x39 ? codes[k] - 0x30 : (codes[k] | 0x20) - 0x57);
        }

        i = next;

        if (
            // surrogates
            (codepoint >= 0xd800 && codepoint <= 0xdfff) ||
            codepoint > 0x10ffff
        ) {
            output[length++] = 0xfffd;
        } else if (codepoint > 0xffff) {
            // surrogate pair
            codepoint -= 0x10000;
            output[length++] = 0xd800 + (codepoint >> 10);
            output[length++] = 0xdc00 + (codepoint & 0x3ff);
        } else if (isEscapeKept(codepoint)) {
            output[length++] = code;

            // the hexadecimal digits, without the leading zeros
            for (let shift: number = codepoint > 0xff ? 12 : codepoint > 0xf ? 4 : 0; shift >= 0; shift -= 4) {
                const digit: number = (codepoint >> shift) & 0xf;

                output[length++] = digit < 10 ? 0x30 + digit : 0x57 + digit;
            }

            hexadecimal = length;
        } else {
            if (codepoint === quote || codepoint === 0x5c) {
                output[length++] = code;
            }

            output[length++] = codepoint;
        }
    }

    return length;
}

/**
 * the number of code units written by the last call of {@link decodeUtf8Char}
 */
let decodedLength: number = 0;

/**
 * decode the utf-8 character at an offset of the bytes (valid utf-8, see {@link toCodeUnits}) into utf-16 code units:
 * the code units are written at an index of the output, the new length of the output is {@link decodedLength}
 * @param codes
 * @param offset
 * @param output
 * @param index
 * @returns the offset of the next character
 */
function decodeUtf8Char(codes: CodeUnits, offset: number, output: Uint16Array, index: number): number {
    const code: number = codes[offset];
    let codepoint: number;

    if (code < 0xe0) {
        codepoint = ((code & 0x1f) << 6) | (codes[offset + 1] & 0x3f);
        offset += 2;
    } else if (code < 0xf0) {
        codepoint = ((code & 0x0f) << 12) | ((codes[offset + 1] & 0x3f) << 6) | (codes[offset + 2] & 0x3f);
        offset += 3;
    } else {
        codepoint =
            ((code & 0x07) << 18) |
            ((codes[offset + 1] & 0x3f) << 12) |
            ((codes[offset + 2] & 0x3f) << 6) |
            (codes[offset + 3] & 0x3f);
        offset += 4;
    }

    if (codepoint > 0xffff) {
        codepoint -= 0x10000;
        output[index++] = 0xd800 + (codepoint >> 10);
        output[index++] = 0xdc00 + (codepoint & 0x3ff);
    } else {
        output[index++] = codepoint;
    }

    decodedLength = index;
    return offset;
}

/**
 * decode a range of utf-8 bytes into {@link decoded}
 * @param codes
 * @param start
 * @param end
 * @returns the number of decoded code units
 */
function decodeUtf8(codes: CodeUnits, start: number, end: number): number {
    // the decoded value is not longer than the bytes
    if (decoded.length < end - start) {
        decoded = new Uint16Array(end - start);
    }

    const output: Uint16Array = decoded;
    let length: number = 0;
    let i: number = start;

    while (i < end) {
        const code: number = codes[i];

        if (code < 0x80) {
            output[length++] = code;
            i++;
        } else {
            i = decodeUtf8Char(codes, i, output, length);
            length = decodedLength;
        }
    }

    return length;
}

/**
 * the lowercase code units of an ascii string
 * @param str
 */
function lowerCodesOf(str: string): Uint16Array {
    const codes: Uint16Array = new Uint16Array(str.length);

    for (let i: number = 0; i < str.length; i++) {
        codes[i] = lowerAscii(str.charCodeAt(i));
    }

    return codes;
}

/**
 * code units of the last decoded name looked up in the tables, see {@link lookupCodesOf}. the buffer is reused
 */
let lookupCodes: Uint16Array = new Uint16Array(64);

/**
 * the lowercase code units of a decoded name, in {@link lookupCodes}
 * @param name
 * @param parens append `(`: the key of a function
 */
function lookupCodesOf(name: string, parens: boolean): Uint16Array {
    if (lookupCodes.length <= name.length) {
        lookupCodes = new Uint16Array(name.length * 2);
    }

    for (let i: number = 0; i < name.length; i++) {
        lookupCodes[i] = lowerAscii(name.charCodeAt(i));
    }

    if (parens) {
        lookupCodes[name.length] = TokenMap.LEFT_PARENTHESIS;
    }

    return lookupCodes;
}

/**
 * hash table of ascii strings keyed by their hash. a range of the code units of the css source is looked up by its
 * hash, without creating a string: the keys are lowercase, the lookups ignore the case (see {@link hashRangeLower}).
 * when the hashes are equal, the code units are compared
 */
class HashTable<T> {
    /**
     * lowercase code units of the keys, by entry
     */
    private keys: Uint16Array[] = [];
    /**
     * values, by entry
     */
    private values: T[] = [];
    /**
     * hash of the keys, by entry
     */
    private hashes: number[] = [];
    /**
     * entry + 1 by slot, 0 when the slot is empty
     */
    private slots: Int32Array = new Int32Array(2048);

    /**
     * the value of a range of code units, ignoring the case
     * @param codes
     * @param start
     * @param end
     */
    get(codes: ArrayLike<number>, start: number, end: number): T | undefined {
        const hash: number = hashRangeLower(codes, start, end);

        if (hash === -1) {
            return undefined;
        }

        const entry: number = this.slots[this.find(codes, start, end, hash)];

        return entry === 0 ? undefined : this.values[entry - 1];
    }

    /**
     * the value of a key, ignoring the case
     * @param key
     */
    getKey(key: string): T | undefined {
        return this.get(lowerCodesOf(key), 0, key.length);
    }

    /**
     * set the value of a key. the key is lowercased
     * @param key
     * @param value
     */
    set(key: string, value: T): void {
        const codes: Uint16Array = lowerCodesOf(key);
        const hash: number = hashRangeLower(codes, 0, codes.length);
        const slot: number = this.find(codes, 0, codes.length, hash);

        if (this.slots[slot] === 0) {
            this.keys.push(codes);
            this.values.push(value);
            this.hashes.push(hash);
            this.slots[slot] = this.keys.length;
        } else {
            this.values[this.slots[slot] - 1] = value;
        }
    }

    /**
     * slot of a key: the slot of the entry, or the empty slot where it is inserted. the table is never full: it is
     * sized for the static tables of the tokenizer
     * @param codes
     * @param start
     * @param end
     * @param hash hash of the key
     */
    private find(codes: ArrayLike<number>, start: number, end: number, hash: number): number {
        const mask: number = this.slots.length - 1;
        const length: number = end - start;
        let slot: number = hash & mask;

        for (;;) {
            const entry: number = this.slots[slot];

            if (entry === 0) {
                return slot;
            }

            // the hashes are compared first: the code units are compared when they are equal
            if (this.hashes[entry - 1] === hash) {
                const key: Uint16Array = this.keys[entry - 1];

                if (key.length === length) {
                    let k: number = 0;

                    while (k < length && lowerAscii(codes[start + k]) === key[k]) {
                        k++;
                    }

                    if (k === length) {
                        return slot;
                    }
                }
            }

            slot = (slot + 1) & mask;
        }
    }
}

/**
 * value of a number: the digits are read from the code units of the source, no string is created. the result is the
 * same as parseFloat() (the longest prefix that is a number): the value is exact when it has at most 15 significant
 * digits and a power of 10 between -22 and 22, it is computed with BigInt otherwise (see {@link exactNumber})
 * @param codes the code units of the source
 * @param start
 * @param end
 */
function parseNumber(codes: CodeUnits, start: number, end: number): number {
    let i: number = start;
    let code: number = codes[i];
    let negative: boolean = false;

    if (code === 0x2d || code === 0x2b) {
        negative = code === 0x2d;
        code = codes[++i];
    }

    const digitsStart: number = i;
    let mantissa: number = 0;
    let count: number = 0;
    let digits: number = 0;
    let decimals: number = -1;

    for (; i < end; code = codes[++i]) {
        if (code >= 0x30 && code <= 0x39) {
            mantissa = mantissa * 10 + (code - 0x30);
            count++;

            if (mantissa > 0) {
                digits++;
            }

            if (decimals >= 0) {
                decimals++;
            }
        } else if (code === 0x2e && decimals === -1) {
            decimals = 0;
        } else {
            break;
        }
    }

    if (count === 0) {
        return NaN;
    }

    const digitsEnd: number = i;
    // power of 10 of the value: minus the number of decimals, plus the exponent
    let exponent: number = decimals > 0 ? -decimals : 0;

    // exponent: `1e3`, `1.5E-2`. ignored when it has no digit (the prefix before `e` is the number)
    if (i < end && (code === 0x65 || code === 0x45)) {
        let k: number = i + 1;
        let sign: number = 1;
        let value: number = 0;

        if (k < end && (codes[k] === 0x2d || codes[k] === 0x2b)) {
            sign = codes[k] === 0x2d ? -1 : 1;
            k++;
        }

        if (k < end && codes[k] >= 0x30 && codes[k] <= 0x39) {
            for (; k < end && (code = codes[k]) >= 0x30 && code <= 0x39; k++) {
                // larger exponents are Infinity or 0
                if (value < 100000) {
                    value = value * 10 + (code - 0x30);
                }
            }

            exponent += sign * value;
        }
    }

    if (mantissa === 0) {
        return negative ? -0 : 0;
    }

    if (digits > 15 || exponent > 22 || exponent < -22) {
        const value: number = exactNumber(codes, digitsStart, digitsEnd, exponent);

        return negative ? -value : value;
    }

    // the mantissa (less than 2^53) and 10^exponent are exact: the product or the division is correctly rounded like
    // parseFloat()
    const value: number =
        exponent > 0 ? mantissa * powersOf10[exponent] : exponent < 0 ? mantissa / powersOf10[-exponent] : mantissa;

    return negative ? -value : value;
}

/**
 * correctly rounded value of `digits * 10^exponent`, computed with BigInt. the digits may contain a dot, it is ignored
 * (the exponent takes the decimals into account)
 * @param codes
 * @param start start of the digits
 * @param end end of the digits
 * @param exponent power of 10
 */
function exactNumber(codes: CodeUnits, start: number, end: number, exponent: number): number {
    let mantissa: bigint = 0n;
    let chunk: number = 0;
    let chunkDigits: number = 0;
    let digits: number = 0;

    for (let i: number = start; i < end; i++) {
        const code: number = codes[i];

        if (code === 0x2e) {
            continue;
        }

        chunk = chunk * 10 + (code - 0x30);
        chunkDigits++;

        if (digits > 0 || code !== 0x30) {
            digits++;
        }

        if (chunkDigits === 15) {
            mantissa = mantissa * 1000000000000000n + BigInt(chunk);
            chunk = 0;
            chunkDigits = 0;
        }
    }

    if (chunkDigits > 0) {
        mantissa = mantissa * 10n ** BigInt(chunkDigits) + BigInt(chunk);
    }

    if (exponent >= 0) {
        return digits + exponent > 310 ? Infinity : Number(mantissa * 10n ** BigInt(exponent));
    }

    if (digits + exponent < -330) {
        return 0;
    }

    // the quotient has at least 64 bits: the lowest bit marks an inexact division, the rounding of Number() is correct
    let shift: number = Math.max(0, Math.ceil((1 - exponent - digits) * 3.321928094887362) + 66);
    const divisor: bigint = 10n ** BigInt(-exponent);
    const scaled: bigint = mantissa << BigInt(shift);
    let quotient: bigint = scaled / divisor;

    if (quotient * divisor !== scaled) {
        quotient |= 1n;
    }

    // subnormal result: rounded to a multiple of 2^-1074 (rounding the quotient then scaling would round twice)
    if (shift > 1074) {
        const drop: bigint = BigInt(shift - 1074);
        let units: bigint = quotient >> drop;
        const remainder: bigint = quotient - (units << drop);
        const half: bigint = 1n << (drop - 1n);

        // round half to even
        if (remainder > half || (remainder === half && (units & 1n) === 1n)) {
            units++;
        }

        // the result is exact: less than 2^53 units of 2^-1074
        if (units < 9007199254740992n) {
            return Number(units) * 2 ** -1074;
        }
    }

    let value: number = Number(quotient);

    // value * 2^-shift: exact, the powers of 2 are exact
    while (shift > 1000) {
        value *= 2 ** -1000;
        shift -= 1000;
    }

    return value * 2 ** -shift;
}

/**
 * the powers of 10 that are exact numbers, see {@link parseNumber}
 */
const powersOf10: number[] = [
    1, 1e1, 1e2, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12, 1e13, 1e14, 1e15, 1e16, 1e17, 1e18, 1e19, 1e20,
    1e21, 1e22,
];

/**
 * token type of a symbol, unit or function name (the name followed by `(`), ignoring the case
 */
const symbolTable: HashTable<EnumToken> = new HashTable();

/**
 * units and function names of each token type, by lowercase name: the spelling of the first matching item
 */
const itemTable: HashTable<Map<EnumToken, number>> = new HashTable();

/**
 * symbols, units and function names: the definitions of {@link symbolTable}. only used to build the table
 */
const symbolDefinitions: Map<string, EnumToken> = new Map();

/**
 * register the token type and the canonical spelling of names. the suffix is the `(` of a function
 */
function assignTokenMap(entries: string[], tokenType: EnumToken, suffix: string = "", lowercase: boolean = false) {
    for (const entry of entries) {
        const key = (lowercase ? entry.toLowerCase() : entry) + suffix;
        symbolDefinitions.set(key, tokenType);

        let items: Map<EnumToken, number> | undefined = itemTable.getKey(entry);

        if (items == null) {
            items = new Map();
            itemTable.set(entry.toLowerCase(), items);
        }

        // the first item wins, like a search of the array. the spelling is a range of the canonical text
        if (!items.has(tokenType)) {
            items.set(tokenType, registerCanonical(entry));
        }
    }
}

symbolDefinitions.set("+", EnumToken.Plus);
symbolDefinitions.set("=", EnumToken.DelimTokenType);
symbolDefinitions.set("|", EnumToken.PipeTokenType);
symbolDefinitions.set("||", EnumToken.ColumnCombinatorTokenType);
symbolDefinitions.set("|=", EnumToken.DashMatchTokenType);
symbolDefinitions.set("&", EnumToken.NestingSelectorTokenType);
symbolDefinitions.set("*", EnumToken.Star);
symbolDefinitions.set("*=", EnumToken.ContainMatchTokenType);
symbolDefinitions.set("~", EnumToken.Tilda);
symbolDefinitions.set("~=", EnumToken.IncludeMatchTokenType);
symbolDefinitions.set("^=", EnumToken.StartMatchTokenType);
symbolDefinitions.set("$=", EnumToken.EndMatchTokenType);
symbolDefinitions.set(",", EnumToken.Comma);
symbolDefinitions.set(":", EnumToken.ColonTokenType);
symbolDefinitions.set("::", EnumToken.DoubleColonTokenType);
symbolDefinitions.set(";", EnumToken.SemiColonTokenType);
symbolDefinitions.set("(", EnumToken.StartParensTokenType);
symbolDefinitions.set(")", EnumToken.EndParensTokenType);
symbolDefinitions.set("[", EnumToken.AttrStartTokenType);
symbolDefinitions.set("]", EnumToken.AttrEndTokenType);
symbolDefinitions.set("{", EnumToken.BlockStartTokenType);
symbolDefinitions.set("}", EnumToken.BlockEndTokenType);
symbolDefinitions.set("<=", EnumToken.LteTokenType);
symbolDefinitions.set(">", EnumToken.GtTokenType);
symbolDefinitions.set(">=", EnumToken.GteTokenType);
symbolDefinitions.set(" ", EnumToken.Whitespace);
symbolDefinitions.set("\t", EnumToken.Whitespace);
symbolDefinitions.set("\r", EnumToken.Whitespace);
symbolDefinitions.set("\n", EnumToken.Whitespace);
symbolDefinitions.set("\f", EnumToken.Whitespace);

assignTokenMap(flexUnits, EnumToken.FlexTokenType);
assignTokenMap(dimensionUnits, EnumToken.LengthTokenType);
assignTokenMap(resolutionUnits, EnumToken.ResolutionTokenType);
assignTokenMap(angleUnits, EnumToken.AngleTokenType);
assignTokenMap(timeUnits, EnumToken.TimeTokenType);
assignTokenMap(frequencyUnits, EnumToken.FrequencyTokenType);
// known vendor prefixed pseudo selectors
assignTokenMap(
    [...new Set(Object.keys(pseudoAliasMap).concat(...webkitExtensions, ...mozExtensions))],
    EnumToken.PseudoClassTokenType,
);

// the units of the other dimensions are rendered in their canonical spelling: `6DB` is rendered `6dB`
for (const unit of validationUnits) {
    let items: Map<EnumToken, number> | undefined = itemTable.getKey(unit);

    if (items == null) {
        items = new Map();
        itemTable.set(unit.toLowerCase(), items);
    }

    if (!items.has(EnumToken.DimensionTokenType)) {
        items.set(EnumToken.DimensionTokenType, registerCanonical(unit));
    }
}
assignTokenMap(pseudoElements, EnumToken.PseudoElementTokenType);
assignTokenMap(containerFunc, EnumToken.ContainerFunctionTokenDefType, "(");
assignTokenMap(urlFunc, EnumToken.UrlFunctionTokenDefType, "(");
assignTokenMap(gridTemplateFunc, EnumToken.GridTemplateFuncTokenDefType, "(");
assignTokenMap(imageFunc, EnumToken.ImageFunctionTokenDefType, "(");
assignTokenMap(timelineFunc, EnumToken.TimelineFunctionTokenDefType, "(");
assignTokenMap(supportFunc, EnumToken.SupportsFunctionTokenDefType, "(");
assignTokenMap(timingFunc, EnumToken.TimingFunctionTokenDefType, "(");
assignTokenMap(colorsFunc, EnumToken.ColorFunctionTokenDefType, "(");
assignTokenMap(mathFuncs, EnumToken.MathFunctionTokenDefType, "(");
assignTokenMap(transformFunctions, EnumToken.TransformFunctionTokenDefType, "(", true);
assignTokenMap(whenElseFunc, EnumToken.WhenElseFunctionTokenDefType, "(");
assignTokenMap(wildCardFuncs, EnumToken.WildCardFunctionTokenDefType, "(");
assignTokenMap(attrFuncs, EnumToken.AttrFunctionTokenDefType, "(");

// the table is keyed by the hash of the lowercase symbols
for (const [key, type] of symbolDefinitions) {
    symbolTable.set(key, type);
}

symbolDefinitions.clear();

// do not capture the value
/**
 * the token types that have no value
 */
export const hintsEnum = new Set([
    EnumToken.CommaTokenType,
    EnumToken.ImportantTokenType,
    EnumToken.SemiColonTokenType,
    EnumToken.BlockStartTokenType,
    EnumToken.BlockEndTokenType,
    EnumToken.StartParensTokenType,
    EnumToken.EndParensTokenType,
    EnumToken.ColonTokenType,
    EnumToken.EOFTokenType,
]) as Set<EnumToken>;

/**
 * field of the token the value of a token is stored in
 */
export const enum TokenValueField {
    /**
     * no value
     */
    None = 0,
    /**
     * numeric value
     */
    Number = 1,
    /**
     * name: at-rule
     */
    Name = 2,
    /**
     * string value
     */
    Value = 3,
    /**
     * unit of a dimension, with the numeric value
     */
    Unit = 4,
}

/**
 * where the string value of a token is read from
 */
export const enum TokenValueKind {
    /**
     * a range of the source
     */
    Source = 0,
    /**
     * a range of the canonical text
     */
    Canonical = 1,
    /**
     * a range of the source that contains escape sequences
     */
    Escaped = 2,
}

/**
 * the code units of the delimiters
 */
export const enum TokenMap {
    /**
     * `!`
     */
    EXCLAMATION = 33, // '!', EXCLAMATION
    /**
     * `?`
     */
    QUESTION = 63, // '?', QUESTION MARK
    /**
     * `/`
     */
    SLASH = 47, // '/'
    /**
     * `<`
     */
    LOWERTHAN = 60, // '<', LESS THAN
    /**
     * `#`
     */
    HASH = 35, // '#', HASH
    /**
     * the backslash
     */
    REVERSE_SOLIDUS = 92, // '\', REVERSE SOLIDUS
    /**
     * `"`
     */
    DOUBLE_QUOTE = 34, // '"', DOUBLEQ
    /**
     * `'`
     */
    SINGLE_QUOTE = 39, // "'", SINGLEQ
    /**
     * `.`
     */
    DOT = 46, // '.', DOT
    /**
     * `@`
     */
    AT = 64, // '@', AT
    /**
     * `|`
     */
    PIPE = 124, // '|', PIPE
    /**
     * `=`
     */
    EQUALS = 61, // '=', EQUALS
    /**
     * `&`
     */
    AMPERSAND = 38, // '&', AMPERSAND
    /**
     * `*`
     */
    STAR = 42, // '*', STAR
    /**
     * `~`
     */
    TILDA = 126, // '~', TILDA
    /**
     * `^`
     */
    CARET = 94, // '^', CARET
    /**
     * `$`
     */
    DOLLAR = 36, // '$', DOLLAR
    /**
     * `,`
     */
    COMMA = 44, // ',', COMMA
    /**
     * `:`
     */
    COLON = 58, // ':', COLON
    /**
     * `;`
     */
    SEMICOLON = 59, // ';', SEMICOLON
    /**
     * `(`
     */
    LEFT_PARENTHESIS = 40, // '(', LEFT PARENTHESIS
    /**
     * `)`
     */
    RIGHT_PARENTHESIS = 41,
    /**
     * `[`
     */
    LEFT_BRACKETS = 91, // '[', LEFT_BRACKETS
    /**
     * `]`
     */
    RIGHT_BRACKETS = 93, // ']', RIGHT_BRACKETS
    /**
     * `{`
     */
    LEFT_BRACE = 123, // '{', LEFT_BRACE
    /**
     * `}`
     */
    RIGHT_BRACE = 125,
    /**
     * `+`
     */
    PLUS = 43, // '+', PLUS
    /**
     * `-`
     */
    MINUS = 45,
    /**
     * `>`
     */
    GREATERTHAN = 62, // '>', GREATER THAN
    /**
     * `%`
     */
    PERCENTAGE = 37, // '%', PERCENTAGE
}

/**
 * the token type of a symbol, a unit or a function (`(` included), null when it is not known
 */
function getSymbolHint(parseInfo: ParseInfo, start: number, end: number): EnumToken | null {
    const codes: Uint8Array | Uint16Array = parseInfo.codes;

    if (end > parseInfo.length) {
        end = parseInfo.length;
    }

    if (end - start <= 0) {
        return null;
    }

    // the range is looked up by its hash: no string is created
    return symbolTable.get(codes, start, end) ?? null;
}

/**
 * spelling of a unit or a function name of the given token type, ignoring the case: a range of the canonical text
 * (see {@link registerCanonical}), -1 when the name is not known
 * @param type
 * @param parseInfo
 * @param start
 * @param end
 */
function findItem(type: EnumToken, parseInfo: ParseInfo, start: number, end: number): number {
    if (end - start <= 0) {
        return -1;
    }

    return itemTable.get(parseInfo.codes, start, end)?.get(type) ?? -1;
}

/**
 * true if the character is a hexadecimal digit
 * @param codepoint
 */
function isHexDigit(codepoint: number): boolean {
    return (
        (codepoint >= 0x30 && codepoint <= 0x39) ||
        (codepoint >= 0x41 && codepoint <= 0x46) ||
        (codepoint >= 0x61 && codepoint <= 0x66)
    );
}

/**
 * true if the escape at the start of a name is a digit in its shortest form: `\\3` and the digit, followed by a space only
 * when a hexadecimal digit follows it
 * @param codes
 * @param position the index of the backslash
 */
function isEscapedDigit(codes: CodeUnits, position: number): boolean {
    if (codes[position + 1] !== 0x33 || !isDigit(codes[position + 2])) {
        return false;
    }

    const next: number = codes[position + 3];

    return next === 0x20 ? isHexDigit(codes[position + 4]) : !isHexDigit(next) && !isWhiteSpace(next);
}

/**
 * 1 for the ascii code units of a name that is not escaped: the letters, the digits, `-` and `_`. the names are read with
 * a single lookup for each code unit
 */
const nameCodes: Uint8Array = Uint8Array.from({ length: 0x80 }, (_: unknown, code: number): number =>
    code === TokenMap.MINUS || (code !== TokenMap.REVERSE_SOLIDUS && isIdentCodepoint(code)) ? 1 : 0,
);

/**
 * true if the character may follow a numeric token: the end of the stream, a whitespace, `)`, `;`, `!`
 * (`0!important`), `}`, `/`, `*`, `,`, `+` (`2n+1`), `[` and `]` (`100px[a]`), `<`, `>` and `=` (`400px>width`), and
 * the other delimiters that follow a name
 * @param codepoint
 */
function isNumericTokenEnd(codepoint: number): boolean {
    return (
        // eof
        codepoint === undefined ||
        isWhiteSpace(codepoint) ||
        codepoint === TokenMap.LEFT_BRACE ||
        codepoint === TokenMap.RIGHT_PARENTHESIS ||
        codepoint === TokenMap.SEMICOLON ||
        codepoint === TokenMap.EXCLAMATION ||
        codepoint === TokenMap.RIGHT_BRACE ||
        codepoint === TokenMap.SLASH ||
        codepoint === TokenMap.STAR ||
        codepoint === TokenMap.COMMA ||
        codepoint === TokenMap.PLUS ||
        codepoint === TokenMap.LEFT_BRACKETS ||
        codepoint === TokenMap.RIGHT_BRACKETS ||
        codepoint === TokenMap.LOWERTHAN ||
        codepoint === TokenMap.GREATERTHAN ||
        codepoint === TokenMap.EQUALS ||
        codepoint === TokenMap.COLON ||
        codepoint === TokenMap.PIPE ||
        codepoint === TokenMap.TILDA ||
        codepoint === TokenMap.CARET ||
        codepoint === TokenMap.DOLLAR
    );
}

/**
 * the parse info of a css input: the input is converted to code units, see {@link Tokenizer.load}. a stream is read
 * by {@link Tokenizer.tokenizeStream}
 * @param input the css: a string, an ArrayBuffer, a view of an ArrayBuffer or a stream
 * @param source the source file of the css
 */
export function createParseInfo(
    input: CssInput | ReadableStream<Uint8Array> | null | undefined,
    source: SourceFile,
): ParseInfo {
    const parseInfo: ParseInfo = {
        codes: new Uint8Array(0),
        length: 0,
        utf8: null,
        source,
        offset: 0,
        time: 0,
        position: 0,
        currentPosition: 0,
    };

    if (!(input instanceof ReadableStream)) {
        Tokenizer.load(parseInfo, input);
    }

    return parseInfo;
}

/**
 * tokenizer class
 */
export class Tokenizer {
    /**
     * token type
     */
    typ: EnumToken | null = null;
    /**
     * token kind
     */
    public kin: ColorType | null = null;
    /**
     * numeric value of the number, dimension and percentage tokens
     */
    public num: number = 0;
    /**
     * field of the token the value is stored in: the numeric value ({@link num}), the name of an at-rule, the string
     * value, the unit of a dimension (with the numeric value)
     */
    public field: TokenValueField = TokenValueField.None;
    /**
     * where the string value is read from: a range of the source, a range of the canonical text (the spelling of a
     * known unit or function name) or a range of the source that contains escape sequences
     */
    public valueKind: TokenValueKind = TokenValueKind.Source;
    /**
     * start of the string value: in the code units of the source, or in the canonical text
     */
    public valueStart: number = 0;
    /**
     * end of the string value: in the code units of the source, or in the canonical text
     */
    public valueEnd: number = 0;
    /**
     * source id
     */
    public srcId: number | null = null;
    /**
     * token start
     */
    public sta: number | null = null;
    /**
     * token end
     */
    public end: number | null = null;
    /**
     * bytes in
     */
    public bytesIn: number | null = null;
    /**
     * token slice
     */
    public slice: number | null = null;
    /**
     * source file
     */
    public source: SourceFile | null = null;
    /**
     * the identifier read by the last call of consumeIdentToken() has non ascii characters: they may be new lines
     * (U+2028, U+2029)
     */
    private identNonAscii: boolean = false;
    /**
     * the name of the current token (an identifier, a function, an at-rule) has escape sequences
     */
    public escaped: boolean = false;
    /**
     * token hint
     */
    private hint: EnumToken | null = null;
    /**
     * the function being read: the content of `url(` is not tokenized as usual
     */
    private state: EnumToken | null = null;

    /**
     * the code units and the position of the tokenizer
     */
    private readonly parseInfo: ParseInfo;

    /**
     * true when the whole css is in {@link ParseInfo.codes}: the input is not a stream, or the stream is read to its end
     */
    private streamDone: boolean = true;

    /**
     * the code units read by a range tokenizer, see {@link Tokenizer.rangeTokenizer}
     */
    private rangeCodes: CodeUnits | null = null;

    /**
     * true while the input is a stream that is not read to its end
     */
    get isStreaming(): boolean {
        return !this.streamDone;
    }
    /**
     * the last call of {@link next} reached the end of the code units read from the stream: the token may continue in
     * the next chunk. no token is returned, the stream must be read ({@link read}) before {@link next} is called again
     */
    public waiting: boolean = false;
    /**
     * reader of the stream
     */
    private reader: ReadableStreamDefaultReader<Uint8Array | string> | null = null;
    /**
     * decoder of the chunks of the stream: a character can be split between two chunks
     */
    private decoder: TextDecoder | null = null;
    /**
     * the code units read from the stream: {@link ParseInfo.codes} is a view of its first {@link ParseInfo.length}
     * code units. the buffer doubles when it is full, the code units are copied once per doubling
     */
    private buffer: Uint8Array | Uint16Array = new Uint8Array(0);
    /**
     * the size of the css of the stream, in bytes, when it is known (see {@link setStreamSize}). 0: not known
     */
    public expectedLength: number = 0;

    /**
     * @param parseInfo the parse info, or the css: a string, an ArrayBuffer or a view of an ArrayBuffer
     * @param input a stream of css
     */
    constructor(
        parseInfo: ParseInfo | CssInput,
        private input: ReadableStream<Uint8Array> | null = null,
    ) {
        if (input != null) {
            this.streamDone = false;
            this.expectedLength = getStreamSize(input);

            // the size of the stream is known: the code units are allocated once. the size in bytes is not less than
            // the number of utf-16 code units
            if (this.expectedLength > 0) {
                this.buffer = new Uint8Array(this.expectedLength);
            }
        }

        if (isCssInput(parseInfo)) {
            this.parseInfo = createParseInfo(parseInfo, new SourceFile("", [], ""));
        } else {
            // the code units of a stream are appended chunk by chunk, see read()
            if (parseInfo.codes == null && input == null) {
                Tokenizer.load(parseInfo, parseInfo.source.content);
            }

            this.parseInfo = parseInfo;
        }
    }

    /**
     * set the css read by the tokenizer: its code units, in a buffer that the arena owns (see `toCodeUnits()`). they
     * are the text of the source file: the offsets of the tokens are offsets of the code units
     * @param parseInfo
     * @param input
     */
    static load(parseInfo: ParseInfo, input: CssInput | null | undefined): void {
        const { codes, utf8 } = toCodeUnits(input);

        parseInfo.codes = codes;
        parseInfo.length = codes.length;
        parseInfo.utf8 = utf8;
        parseInfo.source.setCodes(codes, utf8);
    }

    /**
     * id of the source file being tokenized
     */
    get sourceId(): number {
        return (this.parseInfo as ParseInfo).source.id;
    }

    /**
     * the source file being tokenized
     */
    get sourceFile(): SourceFile {
        return (this.parseInfo as ParseInfo).source;
    }

    /**
     * the offset of the next token in the code units
     * @internal
     */
    get position(): number {
        return this.parseInfo.position - this.parseInfo.offset;
    }

    /**
     * move the tokenizer to the end of its input: the input is read without it (see `ParseMode.WHITE_SPACE`), the next
     * token is the end of the input. the line starts of the input are recorded when they are read
     * @internal
     */
    finish(): void {
        const parseInfo: ParseInfo = this.parseInfo;
        // the line starts are recorded when they are read
        parseInfo.source.lineStarts.defer(
            parseInfo.codes,
            parseInfo.position - parseInfo.offset,
            parseInfo.length,
            parseInfo.offset,
        );

        parseInfo.position = parseInfo.currentPosition = parseInfo.offset + parseInfo.length;
        this.bytesIn = parseInfo.currentPosition;
        this.typ = EnumToken.EOF;
    }

    /**
     * length of the css input, in code units. 0 when the input is a stream
     */
    get streamLength(): number {
        return (this.parseInfo as ParseInfo).length;
    }

    /**
     * read a string. the current position is the position of the opening quote
     *
     * @param parseInfo
     * @returns
     */
    consumeString(parseInfo: ParseInfo): this {
        const quote: number = this.advanceCode(parseInfo);
        let charCode: number;
        let decodeSegments: boolean = false;

        while ((charCode = parseInfo.codes[parseInfo.currentPosition - parseInfo.offset]) !== undefined) {
            if (charCode === TokenMap.REVERSE_SOLIDUS) {
                decodeSegments = this.consumeStringEscape(parseInfo, quote) || decodeSegments;
                continue;
            }

            if (charCode === quote) {
                this.advanceCode(parseInfo);

                return this.makeToken(
                    parseInfo,
                    /* hasNewLine ? EnumToken.BadStringTokenType : */ EnumToken.StringTokenType,
                    null,
                    decodeSegments,
                    //),
                );
            }

            if (isNewLine(charCode)) {
                this.advanceCode(parseInfo);
                return this.makeToken(parseInfo, EnumToken.BadStringTokenType);
            }

            this.advanceCode(parseInfo);
        }

        // EOF - 'Unclosed-string' fixed
        return this.makeToken(parseInfo, EnumToken.StringTokenType, null, decodeSegments);
        // return result;
    }

    /**
     * consume an escape in a string
     * @param parseInfo the current position is the position of the backslash
     * @param quote the quote of the string
     * @returns true if the escape is decoded: the escaped quote and the escaped backslash stay escaped
     */
    private consumeStringEscape(parseInfo: ParseInfo, quote: number): boolean {
        const position: number = parseInfo.currentPosition - parseInfo.offset;
        const charCode: number = parseInfo.codes[position + 1];

        // \r\n is a single new line
        this.advance(
            parseInfo,
            charCode === 0xd && parseInfo.codes[position + 2] === 0xa
                ? 3
                : escapeEndInCodes(parseInfo.codes, position) - position + 1,
        );

        return charCode !== undefined && charCode !== quote && charCode !== TokenMap.REVERSE_SOLIDUS;
    }

    /**
     * read the string of `url("...")`. it is a bad url when the string is not followed by `)`
     *
     * @param parseInfo
     * @returns
     */
    consumeStringAsURLToken(parseInfo: ParseInfo): this {
        const quote: number = this.advanceCode(parseInfo);
        let charCode: number;
        let decodeSegments: boolean = false;

        while ((charCode = parseInfo.codes[parseInfo.currentPosition - parseInfo.offset]) !== undefined) {
            if (charCode === TokenMap.REVERSE_SOLIDUS) {
                decodeSegments = this.consumeStringEscape(parseInfo, quote) || decodeSegments;
                continue;
            }

            if (charCode === quote) {
                this.advanceCode(parseInfo);

                let k: number = 1;
                let end: number = parseInfo.length - parseInfo.offset;
                let position: number = parseInfo.currentPosition - parseInfo.offset;

                while (position + k < end) {
                    charCode = parseInfo.codes[position];

                    // the end of the stream
                    if (charCode === undefined) {
                        this.advance(parseInfo, k);
                        return this.makeToken(parseInfo, EnumToken.BadUrlTokenType);
                    }

                    if (isWhiteSpace(charCode)) {
                        // this.advance(parseInfo, k);
                        k++;
                        continue;
                    }

                    if (charCode !== TokenMap.RIGHT_PARENTHESIS) {
                        this.advance(parseInfo, k);
                        return this.makeToken(parseInfo, EnumToken.BadUrlTokenType);
                    }
                    break;
                }

                // consume until the ')'
                return this.makeToken(
                    parseInfo,
                    /* hasNewLine ? EnumToken.BadStringTokenType : */ EnumToken.StringTokenType,
                    null,
                    decodeSegments,
                );
                // return result;
            }

            if (isNewLine(charCode)) {
                // bad string
                this.advanceCode(parseInfo);

                while ((charCode = parseInfo.codes[parseInfo.currentPosition - parseInfo.offset]) !== undefined) {
                    if (charCode === TokenMap.REVERSE_SOLIDUS) {
                        this.advance(parseInfo, 2);
                        continue;
                    }

                    if (charCode === TokenMap.RIGHT_PARENTHESIS) {
                        return this.makeToken(parseInfo, EnumToken.BadUrlTokenType);
                    }

                    this.advanceCode(parseInfo);
                }

                return this.makeToken(parseInfo, EnumToken.BadStringTokenType);
            }

            this.advanceCode(parseInfo);
        }

        // EOF - bad url token
        return this.makeToken(parseInfo, EnumToken.BadUrlTokenType);
        // return result;
    }

    /**
     * consume a unicode range: `U+` followed by one to six hexadecimal digits or `?` (the `?` are the last
     * characters), optionally followed by `-` and one to six hexadecimal digits: `U+0025-00FF`, `U+4??`.
     * the range is followed by the end of the stream, a whitespace, `,`, `;`, `}`, `)` or `!`: `u+a{` is a selector
     * @param parseInfo
     * @returns the length of the token, 0 if it is not a unicode range
     */
    consumeUnicodeRangeToken(parseInfo: ParseInfo): number {
        const codes: Uint8Array | Uint16Array = parseInfo.codes;
        const start: number = parseInfo.currentPosition - parseInfo.offset;
        let position: number = start + 2;
        let count: number = 0;
        let wildcards: number = 0;
        let codepoint: number;

        if (codes[start + 1] !== TokenMap.PLUS) {
            return 0;
        }

        while (count < 6) {
            codepoint = codes[position];

            if (wildcards === 0 && isHexDigit(codepoint)) {
                count++;
                position++;
            } else if (codepoint === TokenMap.QUESTION) {
                wildcards++;
                count++;
                position++;
            } else {
                break;
            }
        }

        if (count === 0) {
            return 0;
        }

        // the end of the range
        if (wildcards === 0 && codes[position] === TokenMap.MINUS && isHexDigit(codes[position + 1])) {
            position++;
            count = 0;

            while (count < 6 && isHexDigit(codes[position])) {
                count++;
                position++;
            }
        }

        codepoint = codes[position];

        if (
            // eof
            codepoint === undefined ||
            isWhiteSpace(codepoint) ||
            codepoint === TokenMap.COMMA ||
            codepoint === TokenMap.SEMICOLON ||
            codepoint === TokenMap.RIGHT_BRACE ||
            codepoint === TokenMap.RIGHT_PARENTHESIS ||
            codepoint === TokenMap.EXCLAMATION
        ) {
            return position - start;
        }

        return 0;
    }

    /**
     * consume number, dimension, or percentage. the number is `[+-]? digits? [. digits]? [(e|E) [+-]? digits]?`:
     * `1.5e2`, `1e-3`, `.5e1`. the exponent requires a digit: `2em` is the number `2` and the unit `em`.
     * the token is followed by the end of the stream, a whitespace or a delimiter, see {@link isNumericTokenEnd}:
     * otherwise it is not a numeric token
     * @param parseInfo
     * @returns the length of the token, 0 if it is not a numeric token
     */
    consumeNumericToken(parseInfo: ParseInfo): number {
        const codes: Uint8Array | Uint16Array = parseInfo.codes;
        const offset: number = parseInfo.currentPosition - parseInfo.offset;
        let position: number = offset;
        let hasDigits: boolean = false;
        let codepoint: number = codes[position];

        this.slice = null;
        this.hint = null;

        // '+' '-'
        if (codepoint === TokenMap.PLUS || codepoint === TokenMap.MINUS) {
            position++;
        }

        // integer part
        while (isDigit(codes[position])) {
            position++;
            hasDigits = true;
        }

        // decimal part
        if (codes[position] === TokenMap.DOT && isDigit(codes[position + 1])) {
            position++;

            while (isDigit(codes[position])) {
                position++;
            }

            hasDigits = true;
        }

        if (!hasDigits) {
            return 0;
        }

        // exponent: 'E' 'e', followed by a digit or a sign and a digit
        codepoint = codes[position];

        if (codepoint === 0x45 || codepoint === 0x65) {
            let k: number = position + 1;

            if (codes[k] === TokenMap.PLUS || codes[k] === TokenMap.MINUS) {
                k++;
            }

            if (isDigit(codes[k])) {
                position = k;

                while (isDigit(codes[position])) {
                    position++;
                }
            }
        }

        codepoint = codes[position];

        // percentage
        if (codepoint === TokenMap.PERCENTAGE) {
            const slice: number = position;

            if (!isNumericTokenEnd(codes[++position])) {
                return 0;
            }
            this.slice = slice;
            this.hint = EnumToken.PercentageTokenType;
            return position - offset;
        }

        // dimension: a unit, or a dashed ident (user defined unit)
        if (
            isLetter(codepoint) ||
            codepoint === TokenMap.REVERSE_SOLIDUS ||
            (codepoint === TokenMap.MINUS && codes[position + 1] === TokenMap.MINUS)
        ) {
            const slice: number = position;

            while (position < parseInfo.length && (isLetter(codepoint) || codepoint === TokenMap.MINUS)) {
                codepoint = codes[++position];
            }

            // the unit contains an escape: `1p\\78`, see makeEscapedDimension()
            if (codepoint === TokenMap.REVERSE_SOLIDUS) {
                const length: number = this.consumeName(parseInfo, position, slice);

                this.escaped = true;
                this.slice = slice;
                return length > 0 ? slice + length - offset : 0;
            }

            if (!isNumericTokenEnd(codes[position])) {
                return 0;
            }

            this.slice = slice;
            this.hint = getSymbolHint(parseInfo, slice, position) ?? EnumToken.DimensionTokenType;
            return position - offset;
        }

        // number
        return isNumericTokenEnd(codepoint) ? position - offset : 0;
    }

    /**
     * the length of the identifier at the current position, 0 if it is not an identifier
     *
     * @param parseInfo
     * @returns
     */
    consumeIdentToken(parseInfo: ParseInfo): number {
        let position: number = parseInfo.currentPosition - parseInfo.offset;
        let offset: number = position;

        this.identNonAscii = false;

        let codepoint: number = parseInfo.codes[position];

        if (!isIdentStart(codepoint) && codepoint !== TokenMap.MINUS) {
            return 0;
        }

        if (codepoint === TokenMap.MINUS) {
            position++;
            codepoint = parseInfo.codes[position];

            if (!isIdentStart(codepoint) && codepoint !== TokenMap.MINUS) {
                return 0;
            }
        }

        return this.consumeName(parseInfo, position, offset);
    }

    /**
     * consume the name of a hash token that is not an identifier, it starts with a digit: `#00fz`, `#1abc`. the hash
     * is not a color, it is kept as it is written (it was tokenized as `#` and the dimension `00fz`, rendered `#0`)
     * @param parseInfo the current position is the position of the name, after `#`
     * @returns the length of the name, 0 if it is not a name
     */
    consumeHashName(parseInfo: ParseInfo): number {
        const position: number = parseInfo.currentPosition - parseInfo.offset;

        this.identNonAscii = false;

        return isDigit(parseInfo.codes[position]) ? this.consumeName(parseInfo, position, position) : 0;
    }

    /**
     * consume the code points of a name: the ident code points and the escapes. the name ends with the end of the
     * stream, a whitespace, or a delimiter (`:`, `{`, `}`, `(`, `)`, `[`, `]`, `;`, `!`, `/`, `#`, `*`, `=`, `~`,
     * `|`, `^`, `$`, `,`, `<`, `>`, `.`, `+`)
     * @param parseInfo
     * @param position the position of the first code point to consume
     * @param offset the position of the start of the token
     * @returns the length of the token, 0 if the name is not followed by a delimiter
     */
    private consumeName(parseInfo: ParseInfo, position: number, offset: number): number {
        const codes: CodeUnits = parseInfo.codes;
        let codepoint: number;

        while ((codepoint = codes[position]) !== undefined) {
            if (codepoint < 0x80 && nameCodes[codepoint] === 1) {
                position++;
                continue;
            }

            if (codepoint === TokenMap.REVERSE_SOLIDUS) {
                // eof
                if ((codepoint = parseInfo.codes[position + 1]) === undefined) {
                    return 0;
                }

                // an escaped delimiter is already in its decoded form: `sm\\:a`. so is the digit that starts a name:
                // `\\32xl`
                if (
                    !this.escaped &&
                    (codepoint === 0x2d || isIdentCodepoint(codepoint)) &&
                    !(position === offset && isEscapedDigit(parseInfo.codes, position))
                ) {
                    this.escaped = true;
                }

                // \n \r \f \v
                if (
                    codepoint === 0xa ||
                    codepoint === 0xb ||
                    codepoint === 0xc ||
                    codepoint === 0xd ||
                    codepoint === 0x2028 ||
                    codepoint === 0x2029
                ) {
                    return 0;
                }

                // `\\31 0`: the whitespace that follows the hexadecimal digits is a part of the escape
                if (isHexDigit(codepoint)) {
                    position = escapeEndInCodes(parseInfo.codes, position) + 1;
                    // the whitespace may be a new line
                    this.identNonAscii = true;
                    continue;
                }

                position += 2;
                continue;
            }

            // a non ascii character
            if (codepoint > 0x7f) {
                this.identNonAscii = true;
                position++;
            } else {
                switch (codepoint) {
                    case TokenMap.COLON:
                    case TokenMap.LEFT_BRACE:
                    case TokenMap.RIGHT_BRACE:
                    case TokenMap.LEFT_PARENTHESIS:
                    case TokenMap.RIGHT_PARENTHESIS:
                    case TokenMap.LEFT_BRACKETS:
                    case TokenMap.RIGHT_BRACKETS:
                    case TokenMap.SEMICOLON:
                    case TokenMap.EXCLAMATION:
                    case TokenMap.SLASH:
                    case TokenMap.HASH:
                    case TokenMap.STAR:
                    case TokenMap.EQUALS:
                    case TokenMap.TILDA:
                    case TokenMap.PIPE:
                    case TokenMap.CARET:
                    case TokenMap.DOLLAR:
                    case TokenMap.COMMA:
                    case TokenMap.LOWERTHAN:
                    case TokenMap.GREATERTHAN:
                    case TokenMap.DOT:
                    case TokenMap.PLUS:
                    // `b&`, `.b&`
                    case TokenMap.AMPERSAND:
                        return position - offset;
                }

                return isWhiteSpace(codepoint) ? position - offset : 0;
            }
        }

        return position - offset;
    }

    /**
     * the length of the hex color at the current position, 0 if it is not a color
     *
     * @param parseInfo
     * @returns
     */
    consumeColor(parseInfo: ParseInfo) {
        let position: number = parseInfo.currentPosition - parseInfo.offset;
        let offset: number = position;

        let codepoint: number = parseInfo.codes[position];

        if (codepoint !== TokenMap.HASH) {
            return 0;
        }

        position++;

        let count: number = 0;

        while (true) {
            codepoint = parseInfo.codes[position];

            // 'a-f0-9' 'A-F0-9'
            if (
                (codepoint >= 0x30 && codepoint <= 0x39) ||
                (codepoint >= 0x61 && codepoint <= 0x66) ||
                (codepoint >= 0x41 && codepoint <= 0x46)
            ) {
                position++;
                count++;
                continue;
            }

            break;
        }

        if (count !== 3 && count !== 4 && count !== 6 && count !== 8) {
            return 0;
        }

        codepoint = parseInfo.codes[position];

        // `!` and `/`: a color followed by `!important` or by a comment, `#00f!important`, `#00f/**/`. a color that
        // starts with a digit is not an identifier, it was tokenized as `#` and the dimension `00f`
        if (
            codepoint === undefined ||
            isWhiteSpace(codepoint) ||
            codepoint === TokenMap.RIGHT_PARENTHESIS ||
            codepoint === TokenMap.SEMICOLON ||
            codepoint === TokenMap.RIGHT_BRACE ||
            codepoint === TokenMap.COMMA ||
            codepoint === TokenMap.EXCLAMATION ||
            codepoint === TokenMap.SLASH
        ) {
            return position - offset;
        }

        return 0;
    }

    /**
     * read the content of `url(`, up to the `)`
     */
    consumeURLToken(parseInfo: ParseInfo, endPosition: number): this {
        let charCode: number;

        // consume an <url>
        // inlined: this.peekCharCode(parseInfo)
        while (isWhiteSpace(parseInfo.codes[parseInfo.currentPosition - parseInfo.offset])) {
            this.advanceCode(parseInfo);
        }

        // the token starts after the whitespace: the value of `url( a.png )` is `a.png`
        parseInfo.position = parseInfo.currentPosition;

        // inlined: this.peekCharCode(parseInfo)
        charCode = parseInfo.codes[parseInfo.currentPosition - parseInfo.offset];

        if (charCode === TokenMap.DOUBLE_QUOTE || charCode === TokenMap.SINGLE_QUOTE) {
            return this.consumeStringAsURLToken(parseInfo);
        }

        while (
            // !(value === "/" && this.match(parseInfo, "/*") &&
            charCode !== TokenMap.RIGHT_PARENTHESIS &&
            !isWhiteSpace(charCode) &&
            parseInfo.currentPosition < endPosition
        ) {
            // an escaped character: `url(a\\)b.png)`
            if (charCode === TokenMap.REVERSE_SOLIDUS) {
                const position: number = parseInfo.currentPosition - parseInfo.offset;

                // an escaped delimiter is already in its decoded form: `a\\)b.png`
                if (!isUrlDelimiter(parseInfo.codes[position + 1])) {
                    this.escaped = true;
                }

                this.advance(parseInfo, escapeEndInCodes(parseInfo.codes, position) - position + 1);
            } else {
                this.advance(parseInfo, 1);
            }

            // inlined: this.peekCharCode(parseInfo)
            charCode = parseInfo.codes[parseInfo.currentPosition - parseInfo.offset];
        }

        if (charCode !== TokenMap.RIGHT_PARENTHESIS) {
            let k: number = 1;

            while (k < endPosition) {
                charCode = parseInfo.codes[parseInfo.currentPosition - parseInfo.offset + k];
                if (isWhiteSpace(charCode)) {
                    k++;
                    continue;
                }
                break;
            }

            if (charCode === undefined || (charCode !== TokenMap.RIGHT_PARENTHESIS && !isIdentStart(charCode))) {
                this.advance(parseInfo, k);
                return this.makeToken(parseInfo, EnumToken.BadUrlTokenType);
            }
        }

        return this.makeToken(
            parseInfo,
            // parseInfo.position < parseInfo.currentPosition
            // inlined: this.peekCharCode(parseInfo)
            (charCode = parseInfo.codes[parseInfo.currentPosition - parseInfo.offset]) === undefined ||
                !this.isURLToken(parseInfo)
                ? EnumToken.BadUrlTokenType
                : EnumToken.UrlTokenTokenType,
        );
    }
    /**
     * set the current token: its type, its numeric value and the range of its string value (see {@link field} and
     * {@link valueKind}). no string is created
     * @param parseInfo
     * @param hint token type
     * @param slice start of the unit of a dimension, or of the value
     * @param decodeSegments the value contains escape sequences
     * @returns
     */
    makeToken(parseInfo: ParseInfo, hint?: EnumToken | null, slice?: number | null, decodeSegments?: boolean): this {
        const start: number = parseInfo.position - parseInfo.offset;
        const end: number = parseInfo.currentPosition - parseInfo.offset;
        // the spelling of a known unit or function: a range of the canonical text, -1 otherwise
        let canonical: number = -1;
        let valueStart: number = start;
        let hasValue: boolean = false;
        let typ: EnumToken | null = null;
        let kin: ColorType | null = null;
        let num: number = 0;
        let field: TokenValueField = TokenValueField.None;

        this.slice = null;
        this.hint = null;

        if (slice) {
            this.slice = slice;
        }

        if (hint != null) {
            // the spelling of units and function names is looked up in the tables
            let isList: boolean = false;
            let hasUnit: boolean = false;

            switch (hint) {
                case EnumToken.TransformFunctionTokenDefType:
                case EnumToken.ColorFunctionTokenDefType:
                case EnumToken.ContainerFunctionTokenDefType:
                case EnumToken.UrlFunctionTokenDefType:
                case EnumToken.GridTemplateFuncTokenDefType:
                case EnumToken.ImageFunctionTokenDefType:
                case EnumToken.TimelineFunctionTokenDefType:
                case EnumToken.SupportsFunctionTokenDefType:
                case EnumToken.TimingFunctionTokenDefType:
                case EnumToken.MathFunctionTokenDefType:
                case EnumToken.WhenElseFunctionTokenDefType:
                case EnumToken.WildCardFunctionTokenDefType:
                case EnumToken.AttrFunctionTokenDefType:
                    isList = true;
                    break;
                case EnumToken.FrequencyTokenType:
                case EnumToken.ResolutionTokenType:
                case EnumToken.LengthTokenType:
                case EnumToken.FlexTokenType:
                case EnumToken.AngleTokenType:
                case EnumToken.TimeTokenType:
                    isList = true;
                    hasUnit = true;
                    break;
                case EnumToken.DimensionTokenType:
                    hasUnit = true;
                    break;
            }

            const isHint: boolean = hintsEnum.has(hint);

            if (isList) {
                valueStart = hasUnit ? (slice as number) : start;
                canonical = findItem(hint, parseInfo, valueStart, end);
                hasValue = canonical !== -1;
            } else if (hint === EnumToken.NumberTokenType || hint === EnumToken.WhitespaceTokenType) {
                // the number is read from the source below. the whitespace is rendered as a single space: the text
                // is not kept
            } else if (!isHint) {
                valueStart = (slice as number) ?? start;
                // the canonical spelling of a known unit: `6DB` is rendered `6dB`
                // or vendor prefixed pseudo selector
                canonical =
                    hint === EnumToken.DimensionTokenType
                        ? findItem(EnumToken.DimensionTokenType, parseInfo, valueStart, end)
                        : hint === EnumToken.IdenTokenType &&
                            end > valueStart &&
                            parseInfo.codes[valueStart] === TokenMap.MINUS &&
                            parseInfo.codes[valueStart + 1] !== TokenMap.MINUS
                          ? findItem(EnumToken.PseudoClassTokenType, parseInfo, valueStart, end)
                          : -1;
                hasValue = true;
            }

            typ = hint;

            if (!isHint) {
                if (hasUnit || hint === EnumToken.PercentageTokenType || hint === EnumToken.DimensionTokenType) {
                    num = parseNumber(parseInfo.codes, start, slice as number);

                    if (hint !== EnumToken.PercentageTokenType) {
                        field = hasValue ? TokenValueField.Unit : TokenValueField.Number;

                        // a dashed ident: a user defined unit. the canonical units are not dashed idents
                        if (
                            canonical === -1 &&
                            parseInfo.codes[valueStart] === 0x2d &&
                            parseInfo.codes[valueStart + 1] === 0x2d
                        ) {
                            typ = EnumToken.UserDefinedDimensionTokenType;
                        }
                    } else {
                        field = TokenValueField.Number;
                    }
                } else if (hint === EnumToken.NumberTokenType) {
                    num = parseNumber(parseInfo.codes, (slice as number) ?? start, end);
                    field = TokenValueField.Number;
                } else if (hint === EnumToken.AtRuleTokenType) {
                    field = hasValue ? TokenValueField.Name : TokenValueField.None;
                } else {
                    field = hasValue ? TokenValueField.Value : TokenValueField.None;

                    if (hint === EnumToken.ColorTokenType) {
                        kin = ColorType.HEX;
                    }
                }
            }
        } else if (this.equalsIgnoreCase(parseInfo, "!important")) {
            typ = EnumToken.ImportantTokenType;
        }

        if (typ == null) {
            valueStart = start;
            hasValue = true;
            typ = EnumToken.LiteralTokenType;
            field = TokenValueField.Value;
        }

        this.typ = typ;
        this.kin = kin;
        this.num = num;
        this.field = field;

        if (hasValue) {
            if (canonical !== -1) {
                this.valueKind = TokenValueKind.Canonical;
                this.valueStart = canonicalStart(canonical);
                this.valueEnd = canonicalEnd(canonical);
            } else {
                // the escape sequences are decoded when the value is interned
                this.valueKind = decodeSegments ? TokenValueKind.Escaped : TokenValueKind.Source;
                this.valueStart = valueStart;
                this.valueEnd = end;
            }
        }

        this.srcId = parseInfo.source.id as number;
        this.sta = parseInfo.position;
        this.end = parseInfo.currentPosition;
        this.bytesIn = parseInfo.currentPosition;

        parseInfo.position = parseInfo.currentPosition;
        return this;
    }

    /**
     * the decoded text of a name that has escape sequences, see `normalizeName()` in `syntax.ts`
     * @param parseInfo
     * @param start
     * @param end
     */
    private decodeName(parseInfo: ParseInfo, start: number, end: number): string {
        if (parseInfo.utf8 === null) {
            return normalizeName(fromCodes(parseInfo.codes, start, end));
        }

        // the buffer may be reallocated by the decoder: it is read after the decoding
        const length: number = decodeUtf8(parseInfo.codes, start, end);

        return normalizeName(fromCodes(decoded, 0, length));
    }

    /**
     * a dimension whose unit has escape sequences: `1p\\78` is `1px`. the type and the canonical spelling of the unit are
     * found with the decoded unit. a unit that cannot be written without an escape is not decoded: `1px\\9`, and `1\\65 3`
     * is not the number `1e3`
     * @param parseInfo the current position is the end of the unit
     * @param slice the start of the unit
     */
    private makeEscapedDimension(parseInfo: ParseInfo, slice: number): this {
        const unit: string = this.decodeName(parseInfo, slice, parseInfo.currentPosition - parseInfo.offset);

        if (unit.includes("\\") || /^e[+-]?\d/i.test(unit)) {
            return this.makeToken(parseInfo, EnumToken.LiteralTokenType);
        }

        const codes: Uint16Array = lookupCodesOf(unit, false);
        const hint: EnumToken = symbolTable.get(codes, 0, unit.length) ?? EnumToken.DimensionTokenType;
        const canonical: number | undefined = itemTable.get(codes, 0, unit.length)?.get(hint);

        this.makeToken(parseInfo, hint, slice);
        this.field = TokenValueField.Unit;

        if (canonical !== undefined) {
            this.valueKind = TokenValueKind.Canonical;
            this.valueStart = canonicalStart(canonical);
            this.valueEnd = canonicalEnd(canonical);
        } else if (unit.startsWith("--")) {
            this.typ = EnumToken.UserDefinedDimensionTokenType;
        }

        return this;
    }

    /**
     * the start of a function whose name has escape sequences: `u\\72l(` is `url(`. the type and the canonical spelling
     * of the function are found with the decoded name
     * @param parseInfo the current position is the position of `(`
     */
    private makeEscapedFunction(parseInfo: ParseInfo): this {
        const start: number = parseInfo.position - parseInfo.offset;
        const end: number = parseInfo.currentPosition - parseInfo.offset;
        const name: string = this.decodeName(parseInfo, start, end);
        const codes: Uint16Array = lookupCodesOf(name, true);
        const hint: EnumToken = name.startsWith("--")
            ? EnumToken.CustomFunctionTokenDefType
            : (symbolTable.get(codes, 0, name.length + 1) ?? EnumToken.FunctionTokenDefType);

        this.makeToken(parseInfo, hint);

        const canonical: number | undefined = itemTable.get(codes, 0, name.length)?.get(hint);

        if (canonical !== undefined) {
            this.field = TokenValueField.Value;
            this.valueKind = TokenValueKind.Canonical;
            this.valueStart = canonicalStart(canonical);
            this.valueEnd = canonicalEnd(canonical);
        }

        // consume '('
        this.skip(parseInfo, 1);
        parseInfo.position = parseInfo.currentPosition;

        if (hint === EnumToken.UrlFunctionTokenDefType) {
            this.state = hint;
        }

        return this;
    }

    /**
     * id of the string value of the current token in the arena (see {@link AstArena.internRange}). no string is
     * created:
     *
     * - a range of the source: the arena stores the source index and the offsets. without a source index (the tokens
     *   have no location, see `parseString()`), the code units are copied to the string pool of the arena
     * - a range of the canonical text: the arena stores the offsets
     * - a value with escape sequences: the decoded code units are copied to the string pool of the arena
     *
     * @param arena
     * @param sourceIndex index of the source in the arena, -1 when the tokens have no location
     */
    internValue(arena: AstArena, sourceIndex: number): number {
        return this.intern(arena, sourceIndex, this.valueKind, this.valueStart, this.valueEnd);
    }

    /**
     * id of a string value of a token in the arena, see {@link internValue}
     * @param arena
     * @param sourceIndex index of the source in the arena, -1 when the tokens have no location
     * @param valueKind
     * @param valueStart
     * @param valueEnd
     */
    intern(
        arena: AstArena,
        sourceIndex: number,
        valueKind: TokenValueKind,
        valueStart: number,
        valueEnd: number,
    ): number {
        switch (valueKind) {
            case TokenValueKind.Canonical:
                return arena.internRange(canonicalCodes(), valueStart, valueEnd, StringSource.Canonical);

            case TokenValueKind.Escaped: {
                // the buffer may be reallocated by the decoder: it is read after the decoding
                const length: number = decodeEscapes(
                    this.parseInfo.codes,
                    valueStart,
                    valueEnd,
                    this.parseInfo.utf8 !== null,
                );

                return arena.internRange(decoded, 0, length, StringSource.Pool);
            }

            default:
                // utf-8 css: the ranges of a source are ascii, the other values are decoded
                if (this.parseInfo.utf8 !== null && this.parseInfo.utf8.hasNonAscii(valueStart, valueEnd)) {
                    const length: number = decodeUtf8(this.parseInfo.codes, valueStart, valueEnd);

                    return arena.internRange(decoded, 0, length, StringSource.Pool);
                }

                return arena.internRange(
                    this.parseInfo.codes,
                    valueStart,
                    valueEnd,
                    sourceIndex < 0 ? StringSource.Pool : sourceIndex,
                );
        }
    }

    /**
     * text of the source being tokenized: the offsets of the tokens are offsets of the text (utf-8 css: the bytes, see
     * {@link Utf8Text})
     */
    get utf8(): Utf8Text | null {
        return this.parseInfo.utf8;
    }

    /**
     * code units of the source being tokenized
     */
    get codes(): CodeUnits {
        return this.parseInfo.codes;
    }

    /**
     * a tokenizer of the code units of this tokenizer, that reads the ranges given to {@link Tokenizer.range}: the
     * offsets of its tokens are the offsets of the source. the line starts of the source are not recorded by it
     * @internal
     */
    rangeTokenizer(): Tokenizer {
        const parseInfo: ParseInfo = this.parseInfo;
        const reader: Tokenizer = new Tokenizer({
            codes: parseInfo.codes,
            length: 0,
            utf8: parseInfo.utf8,
            source: new SourceFile("", [], ""),
            offset: 0,
            time: 0,
            position: 0,
            currentPosition: 0,
        });

        reader.rangeCodes = parseInfo.codes;
        return reader;
    }

    /**
     * read the code units from `start` to `end`: the next token is the first token of the range, the end of the range
     * is the end of the input. see {@link Tokenizer.rangeTokenizer}
     * @param start
     * @param end
     * @param state the state of the tokenizer before the range: `EnumToken.UrlFunctionTokenDefType` after `url(`
     * @internal
     */
    range(start: number, end: number, state: EnumToken | null = null): this {
        const parseInfo: ParseInfo = this.parseInfo;

        // the tokenizer reads the code units up to the end of the array: a view of the code units ends the range
        // the view is kept when the range ends at the same offset
        if (parseInfo.length !== end || parseInfo.codes.length !== end) {
            parseInfo.codes = (this.rangeCodes as CodeUnits).subarray(0, end);
        }

        parseInfo.position = parseInfo.currentPosition = start;
        parseInfo.length = end;
        parseInfo.source.lineStarts.lineStarts.length = 1;
        this.typ = this.hint = null;
        this.state = state;
        this.waiting = false;

        return this;
    }

    /**
     * true if the text of the token being read equals the input, ignoring the case. the token text starts at
     * parseInfo.position: `0!important` is the number `0` followed by `!important`
     * @param parseInfo
     * @param input
     * @returns
     */
    equalsIgnoreCase(parseInfo: ParseInfo, input: string): boolean {
        let position: number = parseInfo.position - parseInfo.offset;

        if (parseInfo.currentPosition - parseInfo.position !== input.length) {
            return false;
        }

        let ca: number;
        let cb: number;

        for (let i: number = 0; i < input.length; i++) {
            ca = parseInfo.codes[position + i];
            cb = input.charCodeAt(i);

            // Normalize A-Z to a-z
            if (ca >= 65 && ca <= 90) ca += 32;
            if (cb >= 65 && cb <= 90) cb += 32;

            if (ca !== cb) {
                return false;
            }
        }

        return true;
    }

    /**
     * true if the input follows the current position, ignoring the case
     *
     * @param parseInfo
     * @param input
     * @returns
     */
    match(parseInfo: ParseInfo, input: string): boolean {
        let position: number = parseInfo.currentPosition - parseInfo.offset;

        // compare the character codes: no single character strings
        for (let i: number = 0; i < input.length; i++) {
            if (parseInfo.codes[position + i] !== input.charCodeAt(i)) {
                return false;
            }
        }

        return true;
    }

    /**
     * move forward by count characters (at most to the end of the stream) and record the new lines. the code units are
     * read: no string is created
     * @param parseInfo
     * @param count
     */
    advance(parseInfo: ParseInfo, count: number = 1): void {
        const codes: Uint8Array | Uint16Array = parseInfo.codes;
        const position: number = parseInfo.currentPosition - parseInfo.offset;
        const remaining: number = parseInfo.length - position;
        const length: number = count < remaining ? (count > 0 ? count : 0) : remaining > 0 ? remaining : 0;
        const lineStarts = parseInfo.source.lineStarts.lineStarts;
        let codepoint: number;

        for (let i: number = 0; i < length; i++) {
            codepoint = codes[position + i];

            if (
                codepoint === 0xa || // \n
                codepoint === 0xb || // \v
                codepoint === 0xc || // \f
                codepoint === 0xd || // \r
                codepoint === 0x2028 || // \u2028
                codepoint === 0x2029 // \u2029
            ) {
                // \r\n: a single line start, at the \n
                if (codepoint !== 0xd || codes[position + i + 1] !== 0xa) {
                    lineStarts.push(position + parseInfo.offset + i);
                }
            }
        }

        parseInfo.currentPosition += length;
    }

    /**
     * move forward over characters that are not new lines (ascii identifiers, numbers, colors, punctuation):
     * no string is created and the characters are not read again. see {@link advance}
     * @param parseInfo
     * @param count
     */
    skip(parseInfo: ParseInfo, count: number): void {
        const remaining: number = parseInfo.length - (parseInfo.currentPosition - parseInfo.offset);

        parseInfo.currentPosition += count < remaining ? count : remaining > 0 ? remaining : 0;
    }

    /**
     * move forward over the identifier read by consumeIdentToken(): the new lines are recorded when it has non ascii
     * characters, see {@link advance}
     * @param parseInfo
     * @param count
     */
    skipIdent(parseInfo: ParseInfo, count: number): void {
        if (this.identNonAscii) {
            this.advance(parseInfo, count);
        } else {
            this.skip(parseInfo, count);
        }
    }

    /**
     * move forward by one character and return its code (NaN at the end of the stream). new lines are recorded
     * like {@link advance}
     * @param parseInfo
     */
    advanceCode(parseInfo: ParseInfo): number {
        const position: number = parseInfo.currentPosition - parseInfo.offset;
        const codepoint: number = parseInfo.codes[position];

        // the end of the stream: NaN
        if (codepoint === undefined) {
            return NaN;
        }

        if (
            codepoint === 0xa || // \n
            codepoint === 0xb || // \v
            codepoint === 0xc || // \f
            // \r\n: a single line start, at the \n
            (codepoint === 0xd && parseInfo.codes[position + 1] !== 0xa) ||
            codepoint === 0x2028 ||
            codepoint === 0x2029
        ) {
            parseInfo.source.lineStarts.lineStarts.push(position + parseInfo.offset);
        }

        parseInfo.currentPosition++;
        return codepoint;
    }

    /**
     * true if the text of the current token is an identifier
     *
     * @param parseInfo
     * @returns
     */
    isIdentToken(parseInfo: ParseInfo /* , start?: number, end?: number */): boolean {
        let j: number = parseInfo.currentPosition - parseInfo.offset;
        let i: number = parseInfo.position - parseInfo.offset;

        // if (start != null) {
        //     if (end == null) {
        //         if (start < 0) {
        //             j += start;
        //         } else {
        //             i += start;
        //         }
        //     } else {
        //         if (end < 0) {
        //             j += end;
        //         } else {
        //             j = parseInfo.position + end;
        //         }
        //     }
        // }

        j--;

        let codepoint: number = parseInfo.codes[i] as number;

        // -
        if (codepoint === 0x2d) {
            let nextCodepoint: number;

            // the end of the stream
            if ((nextCodepoint = parseInfo.codes[i + 1]) === undefined) {
                return false;
            }

            if (!isIdentStart(nextCodepoint) && nextCodepoint !== 0x2d) {
                return false;
            }

            codepoint = nextCodepoint;
            i++;
        }

        if (codepoint !== 0x2d && !isIdentStart(codepoint)) {
            return false;
        }

        if (codepoint === TokenMap.REVERSE_SOLIDUS) {
            codepoint = parseInfo.codes[i + 1] as number;

            // a code unit
            i++;
        }

        while (i < j) {
            i++;
            codepoint = parseInfo.codes[i] as number;

            if (codepoint === TokenMap.REVERSE_SOLIDUS) {
                i++;
                codepoint = parseInfo.codes[i] as number;
                i++;

                continue;
            }

            if (codepoint !== 0x2d && !isIdentCodepoint(codepoint)) {
                return false;
            }
        }

        return true;
    }

    /**
     * true if the current token starts with the input
     *
     * @param parseInfo
     * @param input
     * @returns
     */
    startsWith(parseInfo: ParseInfo, input: string): boolean {
        let i: number = 0;
        let j: number = input.length;

        // compare the character codes: no single character strings
        while (i < j) {
            if (parseInfo.codes[parseInfo.position - parseInfo.offset + i] !== input.charCodeAt(i)) {
                return false;
            }
            i++;
        }

        return true;
    }

    /**
     * true if the text of the current token is a valid unquoted url
     *
     * @param parseInfo
     * @returns
     */
    isURLToken(parseInfo: ParseInfo): boolean {
        let i: number = parseInfo.position - parseInfo.offset;
        const end: number = parseInfo.currentPosition - parseInfo.offset;
        let c: number;

        // the whitespace before the url
        while (i < end && isWhiteSpace(parseInfo.codes[i])) {
            i++;
        }

        for (; i < end; i++) {
            c = parseInfo.codes[i] as number;

            // single quote or double quote or start parenthesis or close parenthesis
            if (isNonPrintable(c) || c === 0x27 || c === 0x22 || c === 0x28 || c === 0x29) {
                return false;
            }

            // valid escape
            if (c === TokenMap.REVERSE_SOLIDUS) {
                i++;

                if (i >= end) {
                    return false;
                }

                c = parseInfo.codes[i] as number;

                // c is not '\n' or '\r' or '\f'
                if (c === 0x0a || c === 0x0d || c === 0x0c) {
                    return false;
                }

                // the whitespace that ends the escape is a part of it
                i = escapeEndInCodes(parseInfo.codes, i - 1);
                continue;
            }

            // is white space
            if (c === 0x20 || c === 0x09) {
                break;
            }
        }

        return i === end;
    }

    /**
     * true if the end of the input is reached
     */
    done(): boolean {
        return this.typ === EnumToken.EOF;
    }

    /**
     * read the next token. when the input is a stream that is not read to its end, a token that ends near the end of
     * the code units read so far may continue in the next chunk (an identifier, a number, a string, a comment, ...): the
     * token is not returned, {@link waiting} is true and the stream must be read ({@link read}) before the next call
     */
    next(): this {
        if (this.streamDone) {
            return this.nextToken();
        }

        const parseInfo: ParseInfo = this.parseInfo;
        const position: number = parseInfo.position;
        const currentPosition: number = parseInfo.currentPosition;
        const state: EnumToken | null = this.state;
        const lineStarts: number[] = parseInfo.source.lineStarts.lineStarts;
        const lineCount: number = lineStarts.length;

        this.nextToken();

        // the tokenizer reads at most a few code units after the end of a token: the token is complete when the
        // stream has more code units after it
        if (parseInfo.currentPosition + STREAM_LOOKAHEAD > parseInfo.length) {
            parseInfo.position = position;
            parseInfo.currentPosition = currentPosition;
            this.state = state;
            lineStarts.length = lineCount;
            this.typ = null;
            this.waiting = true;
        }

        return this;
    }

    /**
     * read the next token from the code units of the input
     */
    private nextToken(): this {
        const parseInfo: ParseInfo = this.parseInfo as ParseInfo;

        this.source = parseInfo.source;
        this.escaped = false;

        let charCode: number;
        let nextCharCode: number;

        // const result: TokenizeResult[] = [];
        // allow 10 characters buffer for the streaming parser to avoid incomplete tokens
        const endPosition: number = parseInfo.length - 1;
        let tokensCount: number;

        // the code units are undefined after the end of the stream
        while ((charCode = parseInfo.codes[parseInfo.currentPosition - parseInfo.offset]) !== undefined) {
            if (this.state === EnumToken.UrlFunctionTokenDefType) {
                this.state = null;
                return this.consumeURLToken(parseInfo, endPosition);
            }

            if (parseInfo.position === parseInfo.currentPosition) {
                // `U+0025-00FF`
                if (charCode === 0x55 || charCode === 0x75) {
                    tokensCount = this.consumeUnicodeRangeToken(parseInfo);

                    if (tokensCount > 0) {
                        this.skip(parseInfo, tokensCount);
                        return this.makeToken(parseInfo, EnumToken.UniCodeRange);
                    }
                }

                if (
                    charCode === TokenMap.MINUS ||
                    charCode === TokenMap.PLUS ||
                    charCode === TokenMap.DOT ||
                    // inlined: isDigit(charCode)
                    (charCode >= 0x30 && charCode <= 0x39)
                ) {
                    tokensCount = this.consumeNumericToken(parseInfo);

                    if (tokensCount > 0) {
                        // the range of an invalid exponent may contain new lines
                        this.advance(parseInfo, tokensCount);

                        if (this.escaped) {
                            return this.makeEscapedDimension(parseInfo, this.slice as number);
                        }

                        return this.makeToken(parseInfo, this.hint ?? EnumToken.NumberTokenType, this.slice);
                    }
                }

                // inlined: isIdentStart(charCode)
                if (
                    (charCode >= 0x61 && charCode <= 0x7a) ||
                    charCode === TokenMap.MINUS ||
                    (charCode >= 0x41 && charCode <= 0x5a) ||
                    charCode === 0x5f ||
                    charCode >= 0x80 ||
                    charCode === TokenMap.REVERSE_SOLIDUS
                ) {
                    tokensCount = this.consumeIdentToken(parseInfo);

                    if (tokensCount > 0) {
                        this.skipIdent(parseInfo, tokensCount);

                        // inlined: this.peekCharCode(parseInfo)
                        charCode = parseInfo.codes[parseInfo.currentPosition - parseInfo.offset];

                        // do not match function
                        if (TokenMap.LEFT_PARENTHESIS !== charCode) {
                            return this.makeToken(
                                parseInfo,
                                this.startsWith(parseInfo, "--")
                                    ? EnumToken.DashedIdenTokenType
                                    : EnumToken.IdenTokenType,
                            );
                        }

                        if (this.escaped) {
                            return this.makeEscapedFunction(parseInfo);
                        }
                    }
                }

                if (charCode === TokenMap.AT) {
                    this.skip(parseInfo, 1);

                    // inlined: this.peekCharCode(parseInfo)
                    charCode = parseInfo.codes[parseInfo.currentPosition - parseInfo.offset];

                    // match at-rule
                    // inlined: this.peekCharCode(parseInfo)
                    if (
                        charCode === TokenMap.MINUS ||
                        isIdentStart(parseInfo.codes[parseInfo.currentPosition - parseInfo.offset])
                    ) {
                        // consume '@'
                        parseInfo.position = parseInfo.currentPosition;
                        tokensCount = this.consumeIdentToken(parseInfo);

                        if (tokensCount > 0) {
                            this.skipIdent(parseInfo, tokensCount);

                            return this.makeToken(parseInfo, EnumToken.AtRuleTokenType);
                        }
                    }
                }

                if (charCode === TokenMap.HASH) {
                    tokensCount = this.consumeColor(parseInfo);

                    if (tokensCount > 0) {
                        this.skip(parseInfo, tokensCount);
                        return this.makeToken(parseInfo, EnumToken.ColorTokenType);
                    }

                    this.skip(parseInfo, 1);

                    tokensCount = this.consumeIdentToken(parseInfo);

                    // a name that is not an identifier: `#00fz` is an invalid color, kept as it is written
                    if (tokensCount === 0) {
                        tokensCount = this.consumeHashName(parseInfo);
                    }

                    if (tokensCount > 0) {
                        // `#\\31 23` may be the color `#123`
                        if (
                            parseInfo.codes[parseInfo.currentPosition - parseInfo.offset] === TokenMap.REVERSE_SOLIDUS
                        ) {
                            this.escaped = true;
                        }

                        this.skipIdent(parseInfo, tokensCount);
                        return this.makeToken(parseInfo, EnumToken.HashTokenType);
                    }
                }
            }
            // EOF
            switch (charCode) {
                case TokenMap.EQUALS:
                    // if (parseInfo.position < parseInfo.currentPosition) {
                    //     return this.makeToken(parseInfo);
                    // }

                    this.skip(parseInfo, 1);
                    return this.makeToken(parseInfo, EnumToken.DelimTokenType);

                // '+' or '-'
                case TokenMap.PLUS:
                    // if (parseInfo.position < parseInfo.currentPosition) {
                    //     return this.makeToken(parseInfo);
                    // }

                    this.skip(parseInfo, 1);

                    charCode = parseInfo.codes[parseInfo.currentPosition - parseInfo.offset];

                    // if (isDigit(charCode)) {
                    //     tokensCount = this.consumeNumericToken(parseInfo);

                    //     if (tokensCount > 0) {
                    //         this.skip(parseInfo, tokensCount);
                    //         return this.makeToken(parseInfo, this.hint ?? EnumToken.NumberTokenType, {
                    //             slice: this.slice,
                    //             sign: "+",
                    //         });
                    //     }
                    // }

                    return this.makeToken(parseInfo, EnumToken.Plus);

                case TokenMap.MINUS:
                    if (parseInfo.position === parseInfo.currentPosition) {
                        nextCharCode = parseInfo.codes[parseInfo.currentPosition - parseInfo.offset + 1];

                        // not a number
                        if (isWhiteSpace(nextCharCode)) {
                            this.skip(parseInfo, 1);

                            return this.makeToken(parseInfo, EnumToken.Sub);
                        }

                        // if (
                        //     charCode == TokenMap.MINUS &&
                        //     (nextCharCode == TokenMap.MINUS || isIdentStart(nextCharCode))
                        //) {
                        //     this.skip(parseInfo, 1);

                        //     tokensCount = this.consumeIdentToken(parseInfo);

                        //     if (tokensCount > 0) {
                        //         this.skip(parseInfo, tokensCount);
                        //         return this.makeToken(parseInfo, EnumToken.IdenTokenType);
                        //     }
                        // }
                    }

                    this.skip(parseInfo, 1);
                    break;

                // '{'
                case TokenMap.LEFT_BRACE:
                    if (parseInfo.position < parseInfo.currentPosition) {
                        return this.makeToken(parseInfo);
                    }

                    this.skip(parseInfo, 1);
                    return this.makeToken(parseInfo, EnumToken.BlockStartTokenType);

                // '}'
                case TokenMap.RIGHT_BRACE:
                    if (parseInfo.position < parseInfo.currentPosition) {
                        return this.makeToken(parseInfo);
                    }

                    this.skip(parseInfo, 1);
                    return this.makeToken(parseInfo, EnumToken.BlockEndTokenType);

                // '('
                case TokenMap.LEFT_PARENTHESIS:
                    if (parseInfo.position < parseInfo.currentPosition) {
                        if (this.isIdentToken(parseInfo)) {
                            const hint: EnumToken = this.startsWith(parseInfo, "--")
                                ? EnumToken.CustomFunctionTokenDefType
                                : (getSymbolHint(
                                      parseInfo,
                                      parseInfo.position - parseInfo.offset,
                                      parseInfo.currentPosition - parseInfo.offset + 1,
                                  ) ?? EnumToken.FunctionTokenDefType);

                            this.makeToken(parseInfo, hint);
                            this.skip(parseInfo, 1);

                            // consume '('
                            parseInfo.position = parseInfo.currentPosition;

                            if (hint === EnumToken.UrlFunctionTokenDefType) {
                                this.state = hint;
                            }

                            return this;
                        }
                    }

                    this.skip(parseInfo, 1);
                    return this.makeToken(parseInfo, EnumToken.StartParensTokenType);

                // ')'
                case TokenMap.RIGHT_PARENTHESIS:
                    if (parseInfo.position < parseInfo.currentPosition) {
                        return this.makeToken(parseInfo);
                    }

                    this.skip(parseInfo, 1);
                    return this.makeToken(parseInfo, EnumToken.EndParensTokenType);

                // '['
                case TokenMap.LEFT_BRACKETS:
                    if (parseInfo.position < parseInfo.currentPosition) {
                        return this.makeToken(parseInfo);
                    }

                    this.skip(parseInfo, 1);
                    return this.makeToken(parseInfo, EnumToken.AttrStartTokenType);

                // ']'
                case TokenMap.RIGHT_BRACKETS:
                    if (parseInfo.position < parseInfo.currentPosition) {
                        return this.makeToken(parseInfo);
                    }

                    this.skip(parseInfo, 1);
                    return this.makeToken(parseInfo, EnumToken.AttrEndTokenType);

                case TokenMap.SEMICOLON:
                    // the characters that precede it are a token: `color: red !imp;`
                    if (parseInfo.position < parseInfo.currentPosition) {
                        return this.makeToken(parseInfo);
                    }

                    this.skip(parseInfo, 1);
                    return this.makeToken(parseInfo, EnumToken.SemiColonTokenType);

                case TokenMap.COLON:
                    // the characters that precede it are a token: `--x: !a:b`
                    if (parseInfo.position < parseInfo.currentPosition) {
                        return this.makeToken(parseInfo);
                    }

                    this.skip(parseInfo, 1);

                    // inlined: this.peekCharCode(parseInfo)
                    if (parseInfo.codes[parseInfo.currentPosition - parseInfo.offset] === TokenMap.COLON) {
                        this.skip(parseInfo, 1);

                        return this.makeToken(parseInfo, EnumToken.DoubleColonTokenType);
                    }

                    return this.makeToken(parseInfo, EnumToken.ColonTokenType);

                // \n \r \f \v \t space
                case 0x9:
                case 0x20:
                case 0xa:
                case 0xb:
                case 0xc:
                case 0xd:
                case 0x2028:
                case 0x2029:
                    if (parseInfo.position < parseInfo.currentPosition) {
                        return this.makeToken(parseInfo);
                    }

                    // a space is not a new line
                    if (charCode === 0x20) {
                        parseInfo.currentPosition++;
                    } else {
                        this.advanceCode(parseInfo);
                    }

                    // inlined: this.peekCharCode(parseInfo)
                    nextCharCode = parseInfo.codes[parseInfo.currentPosition - parseInfo.offset];

                    while (
                        nextCharCode === 0x20 ||
                        (nextCharCode >= 0x9 && nextCharCode <= 0xd) ||
                        nextCharCode === 0x2028 ||
                        nextCharCode === 0x2029
                    ) {
                        if (nextCharCode === 0x20) {
                            parseInfo.currentPosition++;
                        } else {
                            this.advanceCode(parseInfo);
                        }

                        // inlined: this.peekCharCode(parseInfo)
                        nextCharCode = parseInfo.codes[parseInfo.currentPosition - parseInfo.offset];
                    }

                    return this.makeToken(parseInfo, EnumToken.WhitespaceTokenType);

                case TokenMap.COMMA:
                    // if (parseInfo.position < parseInfo.currentPosition) {
                    //     return this.makeToken(parseInfo);
                    // }

                    this.skip(parseInfo, 1);
                    return this.makeToken(parseInfo, EnumToken.CommaTokenType);

                case TokenMap.DOLLAR:
                    // if (parseInfo.position < parseInfo.currentPosition) {
                    //     return this.makeToken(parseInfo);
                    // }

                    if (this.match(parseInfo, "$=")) {
                        this.skip(parseInfo, 2);
                        return this.makeToken(parseInfo, EnumToken.EndMatchTokenType);
                    }

                    this.skip(parseInfo, 1);
                    break;

                case TokenMap.TILDA:
                    // if (parseInfo.position < parseInfo.currentPosition) {
                    //     return this.makeToken(parseInfo);
                    // }

                    if (this.match(parseInfo, "~=")) {
                        this.skip(parseInfo, 2);
                        return this.makeToken(parseInfo, EnumToken.IncludeMatchTokenType);
                    }

                    this.skip(parseInfo, 1);
                    return this.makeToken(parseInfo, EnumToken.Tilda);

                // case '^':
                case TokenMap.CARET:
                    // if (parseInfo.position < parseInfo.currentPosition) {
                    //     return this.makeToken(parseInfo);
                    // }

                    if (this.match(parseInfo, "^=")) {
                        this.skip(parseInfo, 2);
                        return this.makeToken(parseInfo, EnumToken.StartMatchTokenType);
                    }

                    this.skip(parseInfo, 1);
                    break;

                case TokenMap.STAR:
                    // if (parseInfo.position < parseInfo.currentPosition) {
                    //     return this.makeToken(parseInfo);
                    // }

                    if (this.match(parseInfo, "*=")) {
                        this.skip(parseInfo, 2);
                        return this.makeToken(parseInfo, EnumToken.ContainMatchTokenType);
                    }

                    this.skip(parseInfo, 1);
                    return this.makeToken(parseInfo, EnumToken.Star);

                case TokenMap.AMPERSAND:
                    if (parseInfo.position < parseInfo.currentPosition) {
                        return this.makeToken(parseInfo);
                    }

                    this.skip(parseInfo, 1);
                    return this.makeToken(parseInfo, EnumToken.NestingSelectorTokenType);

                case TokenMap.PIPE:
                    // if (parseInfo.position < parseInfo.currentPosition) {
                    //     return this.makeToken(parseInfo);
                    // }

                    // '||'
                    if (this.match(parseInfo, "||")) {
                        this.skip(parseInfo, 2);
                        return this.makeToken(parseInfo, EnumToken.ColumnCombinatorTokenType);
                    } else if (this.match(parseInfo, "|=")) {
                        this.skip(parseInfo, 2);
                        return this.makeToken(parseInfo, EnumToken.DashMatchTokenType);
                    }

                    this.skip(parseInfo, 1);
                    return this.makeToken(parseInfo, EnumToken.PipeTokenType);

                case TokenMap.EXCLAMATION:
                    if (parseInfo.position < parseInfo.currentPosition) {
                        return this.makeToken(parseInfo);
                    }

                    if (this.match(parseInfo, "!important")) {
                        this.skip(parseInfo, 10);
                        return this.makeToken(parseInfo, EnumToken.ImportantTokenType);
                    }

                    this.skip(parseInfo, 1);

                    // `!\\69mportant`
                    tokensCount = this.consumeIdentToken(parseInfo);

                    if (tokensCount > 0 && this.escaped) {
                        const start: number = parseInfo.currentPosition - parseInfo.offset;

                        if (this.decodeName(parseInfo, start, start + tokensCount).toLowerCase() === "important") {
                            this.skipIdent(parseInfo, tokensCount);
                            return this.makeToken(parseInfo, EnumToken.ImportantTokenType);
                        }
                    }

                    break;

                case TokenMap.SLASH:
                    // if (parseInfo.position < parseInfo.currentPosition) {
                    //     return this.makeToken(parseInfo);
                    // }

                    if (!this.match(parseInfo, "/*")) {
                        this.skip(parseInfo, 1);
                        return this.makeToken(
                            parseInfo,

                            getSymbolHint(
                                parseInfo,
                                parseInfo.position - parseInfo.offset,
                                parseInfo.currentPosition - parseInfo.offset,
                            ),
                        );
                    }

                    // the characters that precede the comment are a token: `!/**/important`
                    if (parseInfo.position < parseInfo.currentPosition) {
                        return this.makeToken(parseInfo);
                    }

                    this.skip(parseInfo, 2);

                    while ((charCode = this.advanceCode(parseInfo)) === charCode) {
                        if (charCode === TokenMap.STAR) {
                            if (this.match(parseInfo, "/")) {
                                this.skip(parseInfo, 1);
                                return this.makeToken(parseInfo, EnumToken.CommentTokenType);
                            }
                        }
                    }

                    if (parseInfo.position < parseInfo.currentPosition) {
                        return this.makeToken(parseInfo, EnumToken.BadCommentTokenType);
                    }

                    break;

                case TokenMap.GREATERTHAN:
                    // if (parseInfo.position < parseInfo.currentPosition) {
                    //     return this.makeToken(parseInfo);
                    // }

                    if (this.match(parseInfo, ">=")) {
                        this.skip(parseInfo, 2);
                        return this.makeToken(parseInfo, EnumToken.GteTokenType);
                    }

                    this.skip(parseInfo, 1);
                    return this.makeToken(parseInfo, EnumToken.GtTokenType);

                case TokenMap.LOWERTHAN:
                    if (parseInfo.position < parseInfo.currentPosition) {
                        return this.makeToken(parseInfo);
                    }

                    if (this.match(parseInfo, "<=")) {
                        this.skip(parseInfo, 2);
                        return this.makeToken(parseInfo, EnumToken.LteTokenType);
                    }

                    this.skip(parseInfo, 1);

                    if (this.match(parseInfo, "!--")) {
                        this.skip(parseInfo, 3);

                        while ((charCode = this.advanceCode(parseInfo)) === charCode) {
                            if (charCode === TokenMap.MINUS && this.match(parseInfo, "->")) {
                                break;
                            }
                        }

                        if (parseInfo.currentPosition >= endPosition) {
                            return this.makeToken(parseInfo, EnumToken.BadCdoTokenType);
                        } else {
                            this.skip(parseInfo, 2);
                            return this.makeToken(parseInfo, EnumToken.CDOCOMMTokenType);
                        }
                    }

                    {
                        const startPosition: number = parseInfo.position - parseInfo.offset;
                        let offset: number = 1;
                        let charCode: number = parseInfo.codes[startPosition + offset];

                        if (isLetter(charCode)) {
                            charCode = parseInfo.codes[++offset + startPosition];

                            while (offset < endPosition && (charCode === TokenMap.MINUS || isLetter(charCode))) {
                                charCode = parseInfo.codes[++offset + startPosition];
                            }

                            if (offset > 1 && charCode === TokenMap.GREATERTHAN) {
                                this.skip(parseInfo, offset);
                                return this.makeToken(parseInfo, EnumToken.CssTypeTokenType);
                            }
                        }
                    }

                    // `<` is an operator, like `>`: `(width < 400px)`
                    return this.makeToken(parseInfo, EnumToken.LtTokenType);

                case TokenMap.HASH:
                    if (parseInfo.position < parseInfo.currentPosition) {
                        return this.makeToken(parseInfo);
                    }

                    this.skip(parseInfo, 1);
                    break;

                case TokenMap.REVERSE_SOLIDUS:
                    // a new line may follow the backslash
                    this.advance(parseInfo);

                    // EOF
                    // end of stream ignore \\
                    if (
                        parseInfo.codes[parseInfo.currentPosition - parseInfo.offset] === undefined &&
                        parseInfo.position < parseInfo.currentPosition
                    ) {
                        return this.makeToken(parseInfo);
                    }

                    this.advance(parseInfo);
                    break;

                case TokenMap.SINGLE_QUOTE:
                case TokenMap.DOUBLE_QUOTE:
                    if (parseInfo.position < parseInfo.currentPosition) {
                        return this.makeToken(parseInfo);
                    }

                    return this.consumeString(parseInfo);

                case TokenMap.DOT:
                    const codepoint = parseInfo.codes[parseInfo.currentPosition - parseInfo.offset + 1];

                    if (isIdentStart(codepoint) || codepoint === TokenMap.MINUS) {
                        // the pending text is a token: `..b` is `.` and `.b`, `a.b` is `a` and `.b`
                        if (parseInfo.position < parseInfo.currentPosition) {
                            return this.makeToken(parseInfo);
                        }

                        this.skip(parseInfo, 1);
                        let tokensCount: number = this.consumeIdentToken(parseInfo);

                        if (tokensCount > 0) {
                            this.skipIdent(parseInfo, tokensCount);
                            return this.makeToken(parseInfo, EnumToken.ClassSelectorTokenType);
                        }
                    }

                    // if (!isDigit(codepoint) && parseInfo.position !== parseInfo.currentPosition) {
                    //     this.makeToken(parseInfo);
                    //     this.skip(parseInfo, 2);
                    //     return this;
                    // }

                    // the dot, or the character that follows it (U+2028 / U+2029 are identifier characters)
                    this.advanceCode(parseInfo);
                    break;
                default:
                    this.skip(parseInfo, 1);
                    break;
            }
        }

        if (parseInfo.position < parseInfo.currentPosition) {
            return this.makeToken(parseInfo);
        }

        return this.makeToken(parseInfo, EnumToken.EOFTokenType);
    }

    /**
     * start reading the stream: the first chunk is read. the next chunks are read when the tokenizer reaches the end
     * of the code units read so far, see {@link next} and {@link read}
     */
    async tokenizeStream(): Promise<this> {
        if (!this.streamDone && this.reader == null) {
            await this.read();
        }

        return this;
    }

    /**
     * read the next chunk of the stream and append it to the css: the text of the source file and the code units.
     * the code units stay a view of the bytes while the css is ascii, they are utf-16 code units otherwise
     */
    async read(): Promise<void> {
        if (this.streamDone) {
            this.waiting = false;
            return;
        }

        if (this.reader == null) {
            this.reader = (this.input as ReadableStream<Uint8Array | string>).getReader();
            this.decoder = new TextDecoder("utf-8");
        }

        // the chunks are appended together: at least 64 KB, or half of the css read so far. the text of the css is copied
        // when it is read after a chunk is appended (a string is not appended in place): the batches grow with the css,
        // the text is copied a few times instead of once per chunk
        const batch: number = Math.max(STREAM_BATCH, this.parseInfo.length >> 1);
        const texts: string[] = [];
        let length: number = 0;

        while (length < batch) {
            const { done, value } = await this.reader.read();

            if (done) {
                // the end of a character split between the last chunks
                texts.push((this.decoder as TextDecoder).decode());
                this.streamDone = true;
                this.reader.releaseLock();
                break;
            }

            const text: string =
                typeof value === "string" ? value : (this.decoder as TextDecoder).decode(value, { stream: true });

            texts.push(text);
            length += text.length;
        }

        const text: string = texts.length === 1 ? texts[0] : texts.join("");

        if (text.length > 0) {
            this.append(text);
        }

        if (this.streamDone) {
            this.trimBuffer();
        }

        this.waiting = false;
    }

    /**
     * append the text of a chunk to the css
     * @param text
     */
    private append(text: string): void {
        const parseInfo: ParseInfo = this.parseInfo;
        const length: number = parseInfo.length;
        const required: number = length + text.length;

        // the offsets are 32 bits integers: a stream longer than the limit is rejected, see checkInputLength()
        checkInputLength(required);

        if (required > this.buffer.length) {
            let capacity: number = this.buffer.length > 0 ? this.buffer.length * 2 : 1 << 16;

            while (capacity < required) {
                capacity *= 2;
            }

            const buffer: Uint8Array | Uint16Array =
                this.buffer instanceof Uint8Array ? new Uint8Array(capacity) : new Uint16Array(capacity);

            buffer.set(this.buffer.subarray(0, length));
            this.buffer = buffer;
        }

        let ascii: boolean = false;

        if (this.buffer instanceof Uint8Array) {
            // an ascii text has a byte for each character
            const { read, written } = streamEncoder.encodeInto(text, this.buffer.subarray(length, required));

            ascii = read === text.length && written === text.length;

            if (!ascii) {
                // the css is not ascii: the code units are utf-16 code units from now on
                const buffer: Uint16Array = new Uint16Array(this.buffer.length);

                buffer.set(this.buffer.subarray(0, length));
                this.buffer = buffer;
            }
        }

        if (!ascii) {
            const buffer: Uint16Array = this.buffer as Uint16Array;

            for (let i: number = 0; i < text.length; i++) {
                buffer[length + i] = text.charCodeAt(i);
            }
        }

        parseInfo.length = required;
        parseInfo.codes = this.buffer.subarray(0, required);
        parseInfo.source.setCodes(parseInfo.codes, null);
    }

    /**
     * the end of the stream: the code units are the text of the source, the unused capacity of the buffer is released
     * when it is large
     */
    private trimBuffer(): void {
        const parseInfo: ParseInfo = this.parseInfo;
        const length: number = parseInfo.length;

        if (this.buffer.length - length > Math.max(STREAM_BATCH, length >>> 4)) {
            this.buffer = this.buffer.slice(0, length);
            parseInfo.codes = this.buffer;
            parseInfo.source.setCodes(parseInfo.codes, null);
        }
    }
}

/**
 * number of code units the tokenizer may read after the end of a token (escape sequences, unicode ranges, `<!--`,
 * ...): a token read from a stream is complete when the stream has more code units after it, see {@link Tokenizer.next}
 */
const STREAM_LOOKAHEAD: number = 32;

/**
 * minimum number of code units appended to the css when a stream is read, see {@link Tokenizer.read}
 */
const STREAM_BATCH: number = 1 << 16;

/**
 * encoder of the chunks of a stream, see {@link Tokenizer.append}
 */
const streamEncoder: TextEncoder = new TextEncoder();
