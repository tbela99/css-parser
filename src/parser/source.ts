import type { SourceMapObject } from "../@types/index.d.ts";
import { SourceMap } from "../printer/sourcemap.ts";
import { LineMap } from "./linesmap.ts";
import type { Utf8Text } from "./input.ts";
import { type CodeUnits, fromCodes } from "./utils/codes.ts";

/**
 * Source file helper class
 */
export class SourceFile {
    /**
     * Source file ID
     */
    static #sourceId: number = 0;

    /**
     * Source file ID
     */
    readonly id: number;
    /**
     * Source file path
     */
    readonly file: string | null;
    /**
     * Line map
     */
    readonly lineStarts: LineMap;
    /**
     * the code units the tokens are read from, shared with the arena (no copy): the offsets of the tokens are offsets
     * of the code units. utf-8 css ({@link utf8} is not null): the bytes of the css, the offsets are byte offsets.
     * null when the text is the content given to the constructor
     */
    codes: CodeUnits | null = null;
    /**
     * the positions of the non ascii characters of a utf-8 css, see {@link codes}
     */
    utf8: Utf8Text | null = null;
    /**
     * the content given to the constructor, until the code units are set (see {@link setCodes}): the css of a string
     * input before it is tokenized, the content of a source of an input source map
     */
    private text: string;
    /**
     * the source map of the file, null when there is none
     */
    private inputSourceMap: SourceMap | null = null;

    /**
     * Constructor
     * @param content
     * @param lines
     * @param file
     * @param id the id of a source file of another thread (an arena transferred to a worker): the next ids follow it
     */
    constructor(content: string, lines: number[], file: string | null = null, id?: number) {
        if (id == null) {
            this.id = SourceFile.#sourceId++;
        } else {
            this.id = id;

            if (id >= SourceFile.#sourceId) {
                SourceFile.#sourceId = id + 1;
            }
        }

        this.text = content;
        this.file = file;
        this.lineStarts = new LineMap(lines);
    }

    /**
     * Source file content: decoded from the code units on each read, it is not kept
     */
    get content(): string {
        const codes: CodeUnits | null = this.codes;

        if (codes === null) {
            // the sources of an input source map without content (`sourcesContent` null) have no text
            return this.text;
        }

        return this.utf8 !== null ? this.utf8.content : fromCodes(codes, 0, codes.length);
    }

    /**
     * true if the text equals a string: the code units are compared, the text is not decoded (a utf-8 css of the same
     * length is decoded)
     * @param text
     */
    contentEquals(text: string | null | undefined): boolean {
        const codes: CodeUnits | null = this.codes;

        if (text == null || codes === null) {
            return text === (codes === null ? this.text : undefined);
        }

        if (this.utf8 !== null) {
            return this.utf8.utf16(codes.length) === text.length && this.utf8.content === text;
        }

        if (codes.length !== text.length) {
            return false;
        }

        for (let i: number = 0; i < codes.length; i++) {
            if (codes[i] !== text.charCodeAt(i)) {
                return false;
            }
        }

        return true;
    }

    /**
     * code unit of the text, NaN after its end. no string is created
     * @param offset an offset of the code units (a byte offset in a utf-8 css)
     */
    codeAt(offset: number): number {
        return (this.codes === null ? this.text?.charCodeAt(offset) : this.codes[offset]) ?? NaN;
    }

    /**
     * set the code units the tokens are read from, see {@link codes}: the content given to the constructor is dropped
     * @param codes
     * @param utf8
     */
    setCodes(codes: CodeUnits, utf8: Utf8Text | null): void {
        this.codes = codes;
        this.utf8 = utf8;
        this.text = "";
        this.lineStarts.utf8 = utf8;
    }

    /**
     * set input source map
     * @param inputSourceMap
     */
    setInputSourceMap(inputSourceMap: SourceMapObject | string | null): void {
        this.inputSourceMap = inputSourceMap == null ? null : new SourceMap(inputSourceMap as SourceMapObject | string);
    }

    /**
     * return input source map
     * @returns
     */
    getInputSourceMap(): SourceMap | null {
        return this.inputSourceMap;
    }
}
