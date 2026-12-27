import type { SourceMapObject } from "../@types/index.d.ts";
import { SourceMap } from "../printer/sourcemap.ts";
import { LineMap } from "./linesmap.ts";
import type { SourceText } from "./input.ts";

/**
 * Source file ID
 */
let sourceId: number = 0;

/**
 * Source file helper class
 */
export class SourceFile {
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
     * the text the tokens are read from: the offsets of the tokens are offsets of the text. utf-8 css: the bytes of the
     * css (a {@link Utf8Text}), the offsets are byte offsets
     */
    text: SourceText;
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
            this.id = sourceId++;
        } else {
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
    get content(): string {
        // the sources of an input source map without content (`sourcesContent` null) have no text
        return typeof this.text === "string" || this.text == null ? (this.text as string) : this.text.content;
    }

    /**
     * replace the text: a chunk of the stream was appended
     */
    set content(content: string) {
        this.setText(content);
    }

    /**
     * set the text the tokens are read from, see {@link text}
     * @param text
     */
    setText(text: SourceText): void {
        this.text = text;
        this.lineStarts.utf8 = typeof text === "string" ? null : text;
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
