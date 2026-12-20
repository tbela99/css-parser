/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { SourceMap } from '../printer/sourcemap.js';
import { LineMap } from './linesmap.js';

/**
 * Source file ID
 */
let sourceId = 0;
/**
 * Source file helper class
 */
class SourceFile {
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
     * the text the tokens are read from: the offsets of the tokens are offsets of the text. utf-8 css: the bytes of the
     * css (a {@link Utf8Text}), the offsets are byte offsets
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
            this.id = sourceId++;
        }
        else {
            this.id = id;
            if (id >= sourceId) {
                sourceId = id + 1;
            }
        }
        this.text = content;
        this.file = file;
        this.lineStarts = new LineMap(lines);
    }
    /**
     * Source file content
     */
    get content() {
        // the sources of an input source map without content (`sourcesContent` null) have no text
        return typeof this.text === "string" || this.text == null ? this.text : this.text.content;
    }
    /**
     * replace the text: a chunk of the stream was appended
     */
    set content(content) {
        this.setText(content);
    }
    /**
     * set the text the tokens are read from, see {@link text}
     * @param text
     */
    setText(text) {
        this.text = text;
        this.lineStarts.utf8 = typeof text === "string" ? null : text;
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
