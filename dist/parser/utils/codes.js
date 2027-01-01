/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
/**
 * Hashing and comparison of strings and of ranges of code units, without creating strings.
 *
 * The tokenizer reads the code units of the css source (see `toCodeUnits()`): the values of the tokens are ranges of
 * the code units. The tables of the tokenizer and the string table of the arena are keyed by the hash of the code units:
 * a string and a range of code units with the same content have the same hash. When the hashes are equal, the code
 * units are compared: the hash is 30 bits, different strings may have the same hash.
 *
 * @module
 * @internal
 */
/**
 * FNV-1a offset basis
 */
const FNV_OFFSET = 0x811c9dc5 | 0;
/**
 * FNV-1a prime
 */
const FNV_PRIME = 0x01000193;
/**
 * the hashes are 30 bits integers: small integers are not boxed
 */
const HASH_MASK = 0x3fffffff;
/**
 * KELVIN SIGN: the only code unit, other than the ascii uppercase letters, lowercased to an ascii letter by
 * `toLowerCase()` (`k`)
 */
const KELVIN_SIGN = 0x212a;
/**
 * hash of a string (case sensitive). same value as {@link hashRange} for the same code units
 * @param str
 */
function hashString(str) {
    let hash = FNV_OFFSET;
    for (let i = 0; i < str.length; i++) {
        hash = Math.imul(hash ^ str.charCodeAt(i), FNV_PRIME);
    }
    return hash & HASH_MASK;
}
/**
 * hash of a range of code units (case sensitive). same value as {@link hashString} for the same code units
 * @param codes
 * @param start
 * @param end
 */
function hashRange(codes, start, end) {
    let hash = FNV_OFFSET;
    for (let i = start; i < end; i++) {
        hash = Math.imul(hash ^ codes[i], FNV_PRIME);
    }
    return hash & HASH_MASK;
}
/**
 * lowercase ascii code of a code unit, like `toLowerCase()` for the keys of the tokenizer tables: the ascii uppercase
 * letters and the kelvin sign are lowercased. -1 for the other non ascii code units: they do not match an ascii key
 * @param code
 */
function lowerAscii(code) {
    if (code >= 0x41 && code <= 0x5a) {
        return code + 32;
    }
    if (code > 0x7f) {
        return code === KELVIN_SIGN ? 0x6b : -1;
    }
    return code;
}
/**
 * hash of a range of code units, ignoring the case (see {@link lowerAscii}). -1 when the range contains a non ascii
 * character that cannot match an ascii key
 * @param codes
 * @param start
 * @param end
 */
function hashRangeLower(codes, start, end) {
    let hash = FNV_OFFSET;
    for (let i = start; i < end; i++) {
        const code = lowerAscii(codes[i]);
        if (code === -1) {
            return -1;
        }
        hash = Math.imul(hash ^ code, FNV_PRIME);
    }
    return hash & HASH_MASK;
}
/**
 * decodes the long ascii ranges, see {@link fromCodes}
 */
const asciiDecoder = new TextDecoder();
/**
 * decodes the long utf-16 ranges, see {@link fromCodes}
 */
const utf16Decoder = new TextDecoder("utf-16le");
/**
 * the code units of a Uint16Array are stored in the platform byte order
 */
const littleEndian = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
/**
 * true if a range of bytes is ascii: a byte above 0x7f is not decoded as utf-8 by {@link fromCodes}
 * @param bytes
 * @param start
 * @param end
 */
function isAsciiRange(bytes, start, end) {
    for (let i = start; i < end; i++) {
        if (bytes[i] > 0x7f) {
            return false;
        }
    }
    return true;
}
/**
 * code units of a short string, see {@link fromCodes}
 */
const shortCodes = [];
/**
 * string of a range of code units
 * @param codes
 * @param start
 * @param end
 */
function fromCodes(codes, start, end) {
    const length = end - start;
    // a short string: the code units are copied to an array, a subarray is slower to create
    if (length <= 256) {
        shortCodes.length = length;
        for (let i = 0; i < length; i++) {
            shortCodes[i] = codes[start + i];
        }
        return String.fromCharCode.apply(null, shortCodes);
    }
    // a long range: decoded natively. the bytes of a source that is not utf-8 are ascii, the utf-16 code units are in
    // the platform byte order
    if (length > 4096 && (codes instanceof Uint8Array ? isAsciiRange(codes, start, end) : littleEndian)) {
        return (codes instanceof Uint8Array ? asciiDecoder : utf16Decoder).decode(codes.subarray(start, end));
    }
    let result = "";
    // String.fromCharCode() with a limited number of arguments
    while (start < end) {
        const next = end - start > 4096 ? start + 4096 : end;
        result += String.fromCharCode.apply(null, codes.subarray(start, next));
        start = next;
    }
    return result;
}

export { FNV_OFFSET, FNV_PRIME, HASH_MASK, fromCodes, hashRange, hashRangeLower, hashString, lowerAscii };
