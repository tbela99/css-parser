/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
/**
 * Compute line and column of the offset
 */
class LineMap {
    /**
     * utf-8 css: the offsets are byte offsets, the columns are utf-16 columns
     */
    utf8 = null;
    /**
     * line starts
     */
    lineStarts;
    /**
     * the code units whose line starts are not recorded yet, see {@link defer}
     */
    deferred = null;
    /**
     * the offset of the first deferred code unit
     */
    deferredStart = 0;
    /**
     * the offset after the last deferred code unit
     */
    deferredEnd = 0;
    /**
     * the offset of the deferred code units in the source (a stream chunk)
     */
    deferredOffset = 0;
    /**
     * Constructor
     * @param lines
     */
    constructor(lines = []) {
        if (lines.length === 0) {
            lines.push(0);
        }
        this.lineStarts = lines;
    }
    /**
     * Compute line and column of the offset
     * @param offset
     * @returns
     */
    getOffsets(offset) {
        if (this.deferred !== null) {
            this.resolve();
        }
        const line = this.search(offset);
        const column = this.utf8 === null
            ? offset - this.lineStarts[line]
            : this.utf8.utf16(offset) - this.utf8.utf16(this.lineStarts[line]);
        // [line, column]
        return [line + 1, line === 0 ? column + 1 : column];
    }
    /**
     * search the greatest index of the value less than or equal to offset
     * @param offset
     * @returns
     */
    search(offset) {
        if (this.deferred !== null) {
            this.resolve();
        }
        // search lineStarts using binary search
        let start = 0;
        let end = this.lineStarts.length - 1;
        let mid = 0;
        let result = -1;
        while (start <= end) {
            mid = start + ((end - start) >>> 1);
            if (this.lineStarts[mid] <= offset) {
                result = mid;
                start = mid + 1;
            }
            else if (this.lineStarts[mid] > offset) {
                end = mid - 1;
            }
        }
        return result;
    }
    /**
     * the line starts of a range of code units are recorded when they are read: the code units were not read by the
     * tokenizer (see `ParseMode.WHITE_SPACE`). they must not change
     * @param codes
     * @param start
     * @param end
     * @param offset the offset of the code units in the source
     * @internal
     */
    defer(codes, start, end, offset) {
        this.resolve();
        this.deferred = codes;
        this.deferredStart = start;
        this.deferredEnd = end;
        this.deferredOffset = offset;
    }
    /**
     * record the line starts of the deferred code units, see {@link defer}. the line starts are read after it
     */
    resolve() {
        const codes = this.deferred;
        if (codes === null) {
            return;
        }
        const lineStarts = this.lineStarts;
        const end = this.deferredEnd;
        const offset = this.deferredOffset;
        this.deferred = null;
        // see Tokenizer.advance(): `\r\n` is a single line start, at the `\n`
        for (let i = this.deferredStart; i < end; i++) {
            const codepoint = codes[i];
            // not a new line: most of the code units
            if (codepoint > 0xd && codepoint < 0x2028) {
                continue;
            }
            if (codepoint === 0xa ||
                codepoint === 0xb ||
                codepoint === 0xc ||
                (codepoint === 0xd && codes[i + 1] !== 0xa) ||
                codepoint === 0x2028 ||
                codepoint === 0x2029) {
                lineStarts.push(i + offset);
            }
        }
    }
}

export { LineMap };
