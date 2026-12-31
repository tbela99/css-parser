/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { SourceMap } from '../printer/sourcemap.js';
import { LineMap } from './linesmap.js';
import { fromCodes } from './utils/codes.js';

/**
 * Source file helper class
 */
class SourceFile {
    /**
     * Source file ID
     */
    static #sourceId = 0;
    /**
     * Source file ID
     */
    id;
    /**
     * Source file path
     */
    file;
    /**
     * Line map
     */
    lineStarts;
    /**
     * the code units the tokens are read from, shared with the arena (no copy): the offsets of the tokens are offsets
     * of the code units. utf-8 css ({@link utf8} is not null): the bytes of the css, the offsets are byte offsets.
     * null when the text is the content given to the constructor
     */
    codes = null;
    /**
     * the positions of the non ascii characters of a utf-8 css, see {@link codes}
     */
    utf8 = null;
    /**
     * the content given to the constructor, until the code units are set (see {@link setCodes}): the css of a string
     * input before it is tokenized, the content of a source of an input source map
     */
    text;
    /**
     * the source map of the file, null when there is none
     */
    inputSourceMap = null;
    /**
     * Constructor
     * @param content
     * @param lines
     * @param file
     * @param id the id of a source file of another thread (an arena transferred to a worker): the next ids follow it
     */
    constructor(content, lines, file = null, id) {
        if (id == null) {
            this.id = SourceFile.#sourceId++;
        }
        else {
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
    get content() {
        const codes = this.codes;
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
    contentEquals(text) {
        const codes = this.codes;
        if (text == null || codes === null) {
            return text === (codes === null ? this.text : undefined);
        }
        if (this.utf8 !== null) {
            return this.utf8.utf16(codes.length) === text.length && this.utf8.content === text;
        }
        if (codes.length !== text.length) {
            return false;
        }
        for (let i = 0; i < codes.length; i++) {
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
    codeAt(offset) {
        return (this.codes === null ? this.text?.charCodeAt(offset) : this.codes[offset]) ?? NaN;
    }
    /**
     * set the code units the tokens are read from, see {@link codes}: the content given to the constructor is dropped
     * @param codes
     * @param utf8
     */
    setCodes(codes, utf8) {
        this.codes = codes;
        this.utf8 = utf8;
        this.text = "";
        this.lineStarts.utf8 = utf8;
    }
    /**
     * set input source map
     * @param inputSourceMap
     */
    setInputSourceMap(inputSourceMap) {
        this.inputSourceMap = inputSourceMap == null ? null : new SourceMap(inputSourceMap);
    }
    /**
     * return input source map
     * @returns
     */
    getInputSourceMap() {
        return this.inputSourceMap;
    }
}

export { SourceFile };
