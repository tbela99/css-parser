import { type NativeBufferClass, nativeBufferClass } from "../printer/writer.ts";

/**
 * css input: the utf-8 encoded css in an ArrayBuffer or in a view of an ArrayBuffer (Uint8Array, Buffer), the preferred
 * input, or a string
 */
export type CssInput = string | ArrayBuffer | ArrayBufferView;

/**
 * the css read by the tokenizer: its code units. they are owned by the arena: they are the text of the source after
 * the parse, no other copy of the css is kept
 */
export interface CssCodeUnits {
    /**
     * the code units read by the tokenizer, in a buffer that the arena owns (see {@link adoptBuffer}):
     *
     * - ascii css: the bytes of the input
     * - utf-8 css ({@link utf8} is not null): the utf-8 bytes of the input. the offsets of the tokens are byte offsets
     * - otherwise: the utf-16 code units of the css
     */
    codes: Uint8Array | Uint16Array;
    /**
     * the positions of the non ascii characters of a utf-8 css, null when the code units are ascii or utf-16
     */
    utf8: Utf8Text | null;
}

/**
 * the buffers created by the library for the css it reads (the files, the responses, the streams): the arena keeps
 * them without a copy. the other buffers belong to the caller: they are copied, a change of the caller's buffer does
 * not change the arena
 */
const adoptedBuffers: WeakSet<ArrayBufferLike> = new WeakSet();

/**
 * mark a buffer created by the library for the css it reads: it is not copied by the parser, see {@link toCodeUnits}
 * @param buffer
 * @internal
 */
export function adoptBuffer<T extends ArrayBufferLike>(buffer: T): T {
    adoptedBuffers.add(buffer);
    return buffer;
}

/**
 * the bytes of a binary input in a buffer that the arena owns: the bytes are copied unless the library created the
 * buffer
 * @param bytes
 */
function ownBytes(bytes: Uint8Array): Uint8Array {
    return adoptedBuffers.has(bytes.buffer) ? bytes : bytes.slice();
}

/**
 * encodes the strings to utf-8
 */
const encoder: TextEncoder = new TextEncoder();
/**
 * the code units of a Uint16Array are stored in the platform byte order
 */
const littleEndian: boolean = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
/**
 * decodes the utf-8 bytes
 */
const decoder: TextDecoder = new TextDecoder();
/**
 * the bytes of an empty input
 */
const empty: Uint8Array = new Uint8Array(0);

/**
 * true if the input is an ArrayBuffer or a view of an ArrayBuffer
 * @param input
 */
export function isBinaryInput(input: unknown): input is ArrayBuffer | ArrayBufferView {
    return input instanceof ArrayBuffer || ArrayBuffer.isView(input);
}

/**
 * true if the input is css: a string, an ArrayBuffer or a view of an ArrayBuffer
 * @param input
 */
export function isCssInput(input: unknown): input is CssInput {
    return typeof input === "string" || isBinaryInput(input);
}

/**
 * the bytes of a binary input
 * @param input
 */
function bytesOf(input: ArrayBuffer | ArrayBufferView): Uint8Array {
    return input instanceof Uint8Array
        ? input
        : input instanceof ArrayBuffer
          ? new Uint8Array(input)
          : new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
}

/**
 * the code units of a text, at the offsets of the text: its bytes when it is ascii, its utf-16 code units otherwise
 * @param text
 */
export function stringCodeUnits(text: string): Uint8Array | Uint16Array {
    const bytes: Uint8Array = encoder.encode(text);

    return bytes.length === text.length ? bytes : codeUnitsOf(text);
}

/**
 * the utf-16 code units of a text
 * @param text
 */
function codeUnitsOf(text: string): Uint16Array {
    const native: NativeBufferClass | null = nativeBufferClass();

    // node.js: the code units are written by the native encoder (little endian platforms)
    if (native !== null && littleEndian) {
        const buffer = native.allocUnsafeSlow(text.length * 2);

        buffer.write(text, 0, text.length * 2, "utf16le");
        return new Uint16Array(buffer.buffer, buffer.byteOffset, text.length);
    }

    const codes: Uint16Array = new Uint16Array(text.length);

    for (let i: number = 0; i < text.length; i++) {
        codes[i] = text.charCodeAt(i);
    }

    return codes;
}

/**
 * the utf-8 css is read as utf-16 code units when more than 1 byte in 16 is not ascii: the positions of the non
 * ascii characters are recorded, see {@link scanUtf8}
 */
const DENSE_SHIFT: number = 4;

/**
 * read the bytes of a css that is not ascii, 4 bytes at a time when they are ascii: the positions of the non ascii
 * characters are recorded, they are validated. the text is null when the bytes are read as utf-16 code units:
 *
 * - the bytes are not valid utf-8 (the invalid sequences are replaced by U+FFFD when they are decoded)
 * - they contain characters that are new lines (U+2028, U+2029) or that are lowercased to an ascii letter (KELVIN
 *   SIGN, U+212A)
 * - more than 1 byte in 16 is not ascii
 * @param bytes
 * @param content the decoded text, when it is known
 */
function scanUtf8(bytes: Uint8Array): Utf8Text | null {
    const length: number = bytes.length;
    // the bytes before the first word aligned on 4 bytes are read one at a time
    const base: number = (4 - (bytes.byteOffset & 3)) & 3;
    const words: Uint32Array =
        base < length
            ? new Uint32Array(bytes.buffer, bytes.byteOffset + base, (length - base) >>> 2)
            : new Uint32Array(0);
    const wordsEnd: number = base + (words.length << 2);
    const limit: number = length >>> DENSE_SHIFT;
    const positions: number[] = [];
    const deltas: number[] = [];
    let delta: number = 0;
    let i: number = 0;

    while (i < length) {
        // the ascii words are skipped
        if (i >= base && i < wordsEnd && ((i - base) & 3) === 0) {
            let k: number = (i - base) >>> 2;

            while (k < words.length && (words[k] & 0x80808080) === 0) {
                k++;
            }

            i = base + (k << 2);

            if (i >= length) {
                break;
            }
        }

        const code: number = bytes[i];

        if (code < 0x80) {
            i++;
            continue;
        }

        let size: number;

        if (code >= 0xc2 && code <= 0xdf) {
            if ((bytes[i + 1] & 0xc0) !== 0x80) {
                return null;
            }

            size = 2;
        } else if (code >= 0xe0 && code <= 0xef) {
            const next: number = bytes[i + 1];
            const last: number = bytes[i + 2];

            if (
                (next & 0xc0) !== 0x80 ||
                (last & 0xc0) !== 0x80 ||
                (code === 0xe0 && next < 0xa0) ||
                (code === 0xed && next > 0x9f) ||
                // U+2028, U+2029, U+212A
                (code === 0xe2 && ((next === 0x80 && (last === 0xa8 || last === 0xa9)) || (next === 0x84 && last === 0xaa)))
            ) {
                return null;
            }

            size = 3;
        } else if (code >= 0xf0 && code <= 0xf4) {
            const next: number = bytes[i + 1];

            if (
                (next & 0xc0) !== 0x80 ||
                (bytes[i + 2] & 0xc0) !== 0x80 ||
                (bytes[i + 3] & 0xc0) !== 0x80 ||
                (code === 0xf0 && next < 0x90) ||
                (code === 0xf4 && next > 0x8f)
            ) {
                return null;
            }

            size = 4;
        } else {
            return null;
        }

        if (positions.length >= limit) {
            return null;
        }

        // a 4 bytes character is a surrogate pair: 2 code units
        delta += size === 4 ? 2 : size - 1;
        positions.push(i);
        deltas.push(delta);
        i += size;
    }

    return new Utf8Text(bytes, new Int32Array(positions), new Int32Array(deltas));
}

/**
 * the text of a utf-8 css that is not ascii, read from its bytes: the tokenizer reads the bytes, the offsets of the
 * tokens are byte offsets. the values of the tokens that are interned as ranges of the source are ascii (see
 * `Tokenizer.internValue()`): they are read from the bytes. the
 * locations of the nodes and the columns of the source maps are utf-16 offsets, see {@link utf16}
 */
export class Utf8Text {
    /**
     * @param bytes the valid utf-8 bytes of the css
     * @param positions the offsets of the non ascii characters, in increasing order
     * @param deltas the number of bytes minus the number of utf-16 code units of the non ascii characters, up to the
     * character at the same index in the positions (included)
     */
    constructor(
        readonly bytes: Uint8Array,
        private readonly positions: Int32Array = new Int32Array(0),
        private readonly deltas: Int32Array = new Int32Array(0),
    ) {}

    /**
     * the text of the bytes of a utf-8 css (see `StringTable.import()`): the positions of the non ascii characters are
     * computed again
     * @param bytes
     */
    static from(bytes: Uint8Array): Utf8Text | null {
        const text: Utf8Text | null = scanUtf8(bytes);

        return text === null || text.isAscii ? null : text;
    }

    /**
     * the same positions over a copy of the bytes
     * @param bytes
     */
    rebase(bytes: Uint8Array): Utf8Text {
        return new Utf8Text(bytes, this.positions, this.deltas);
    }

    /**
     * true if the bytes are ascii
     */
    get isAscii(): boolean {
        return this.positions.length === 0;
    }

    /**
     * the text of the css, decoded on each read: it is not kept
     */
    get content(): string {
        return decoder.decode(this.bytes);
    }

    /**
     * index of the first non ascii character at or after an offset (the number of non ascii characters before it)
     * @param offset
     */
    private search(offset: number): number {
        const positions: Int32Array = this.positions;
        let low: number = 0;
        let high: number = positions.length;

        while (low < high) {
            const middle: number = (low + high) >>> 1;

            if (positions[middle] < offset) {
                low = middle + 1;
            } else {
                high = middle;
            }
        }

        return low;
    }

    /**
     * true if a range of the bytes has non ascii characters
     * @param start
     * @param end
     */
    hasNonAscii(start: number, end: number): boolean {
        const index: number = this.search(start);

        return index < this.positions.length && this.positions[index] < end;
    }

    /**
     * the text of a range of the bytes
     * @param start byte offset of the first character
     * @param end byte offset after the last character
     */
    slice(start: number, end: number): string {
        return decoder.decode(this.bytes.subarray(start, end));
    }

    /**
     * the utf-16 offset of a byte offset (the offset of a character)
     * @param offset
     */
    utf16(offset: number): number {
        const index: number = this.search(offset);

        return index === 0 ? offset : offset - this.deltas[index - 1];
    }
}

/**
 * convert the css input to code units: the tokenizer reads the code units.
 *
 * - an ascii input is read from its bytes: the code units are the bytes
 * - a utf-8 input is read from its bytes (the text is a {@link Utf8Text}): the input is not decoded, the offsets of
 *   the tokens are byte offsets. a string is encoded
 * - the inputs that are not valid utf-8, or that contain U+2028, U+2029 or U+212A, are decoded to utf-16 code units:
 *   the positions of the tokens are utf-16 positions, like the positions in a string
 * @param input
 */
/**
 * the largest number of code units of a css: the offsets of the locations and of the interned strings are 32 bits
 * integers (signed in the string table). a longer css is rejected, the offsets would wrap silently
 */
export const MAX_INPUT_LENGTH: number = 0x7fffffff;

/**
 * reject a css whose length does not fit in the offsets, see {@link MAX_INPUT_LENGTH}
 * @param length the number of code units of the css
 * @throws RangeError when the css is longer than {@link MAX_INPUT_LENGTH}
 */
export function checkInputLength(length: number): void {
    if (length > MAX_INPUT_LENGTH) {
        throw new RangeError(`the css is too large: ${length} code units, the limit is ${MAX_INPUT_LENGTH}`);
    }
}

/**
 * see {@link convertToCodeUnits}: the length of the result is checked, see {@link checkInputLength}
 * @param input
 */
export function toCodeUnits(input: CssInput | null | undefined): CssCodeUnits {
    const result: CssCodeUnits = convertToCodeUnits(input);

    checkInputLength(result.codes.length);
    return result;
}

/**
 * the code units of a css, see {@link toCodeUnits}
 * @param input
 */
function convertToCodeUnits(input: CssInput | null | undefined): CssCodeUnits {
    if (input == null || input === "") {
        return { codes: empty, utf8: null };
    }

    if (typeof input === "string") {
        // the encoded string is a new buffer: the string is not kept
        const bytes: Uint8Array = encoder.encode(input);

        // an ascii string has a byte for each code unit: the encoded string is the code units
        if (bytes.length === input.length) {
            return { codes: bytes, utf8: null };
        }

        const utf8: Utf8Text | null = scanUtf8(bytes);

        return utf8 !== null ? { codes: bytes, utf8 } : { codes: codeUnitsOf(input), utf8: null };
    }

    let bytes: Uint8Array = bytesOf(input);

    // the byte order mark is removed, like the decoder does
    if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
        bytes = bytes.subarray(3);
    }

    const utf8: Utf8Text | null = scanUtf8(bytes);

    if (utf8 === null) {
        // not valid utf-8, or dense: the utf-16 code units are a new buffer
        return { codes: codeUnitsOf(decoder.decode(bytes)), utf8: null };
    }

    const codes: Uint8Array = ownBytes(bytes);

    return {
        codes,
        utf8: utf8.isAscii ? null : codes === bytes ? utf8 : utf8.rebase(codes),
    };
}


/**
 * the size of the css of the streams, in bytes, when it is known (a file, a response with a content length)
 */
const streamSizes: WeakMap<object, number> = new WeakMap();

/**
 * record the size of the css of a stream, in bytes: the parser allocates the code units and the arena once, like for
 * an ArrayBuffer, instead of growing them as the stream is read. 0: the size is not known
 * @param stream
 * @param size
 */
export function setStreamSize<T extends object>(stream: T, size: number): T {
    if (size > 0) {
        streamSizes.set(stream, size);
    }

    return stream;
}

/**
 * the size of the css of a stream, in bytes, see {@link setStreamSize}. 0: the size is not known
 * @param stream
 */
export function getStreamSize(stream: object | null | undefined): number {
    return stream == null ? 0 : (streamSizes.get(stream) ?? 0);
}

/**
 * the user agent of the requests of the loader of node (`load()`): the user agent of the latest release of Firefox. the
 * `userAgent` parser option replaces it
 */
export const DEFAULT_USER_AGENT: string = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:162.0) Gecko/20100101 Firefox/162.0";

/**
 * check the content type of a response of the loader: a stylesheet is `text/css` or `text/plain`, a json file (a source
 * map) is `application/json`, a `+json` type or `text/plain`. a response of another type (a html page that shows the
 * file, an image, ...) or without a content type is rejected
 * @param response
 * @param json the response is read as json
 * @throws Error the content type is not accepted
 */
export function checkContentType(response: Response, json: boolean): void {
    const header: string | null = response.headers.get("content-type");
    const type: string = (header ?? "").split(";", 1)[0].trim().toLowerCase();
    const accepted: boolean =
        type === "text/plain" ||
        (json ? type === "application/json" || type.endsWith("+json") : type === "text/css");

    if (!accepted) {
        throw new Error(
            `unsupported content type ${header == null ? "(none)" : `'${header}'`}: expected ${json ? "application/json or text/plain" : "text/css or text/plain"} ${response.url}`,
        );
    }
}

/**
 * the size of the body of a response: its content length, 0 when it is not known or when the body is compressed (the
 * content length is the size of the compressed body)
 * @param response
 */
export function responseSize(response: Response): number {
    if (response.headers.get("content-encoding") != null) {
        return 0;
    }

    const length: number = Number(response.headers.get("content-length"));

    return Number.isFinite(length) && length > 0 ? length : 0;
}
