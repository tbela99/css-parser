import type { Utf8Text } from "./input.ts";
import type { CodeUnits } from "./utils/codes.ts";

/**
 * Compute line and column of the offset
 */
export class LineMap {
    /**
     * utf-8 css: the offsets are byte offsets, the columns are utf-16 columns
     */
    utf8: Utf8Text | null = null;

    /**
     * line starts
     */
    readonly lineStarts: number[];

    /**
     * the code units whose line starts are not recorded yet, see {@link defer}
     */
    private deferred: CodeUnits | null = null;
    /**
     * the offset of the first deferred code unit
     */
    private deferredStart: number = 0;
    /**
     * the offset after the last deferred code unit
     */
    private deferredEnd: number = 0;
    /**
     * the offset of the deferred code units in the source (a stream chunk)
     */
    private deferredOffset: number = 0;

    /**
     * Constructor
     * @param lines
     */
    constructor(lines: number[] = []) {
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
    getOffsets(offset: number): [number, number] {
        if (this.deferred !== null) {
            this.resolve();
        }

        const line: number = this.search(offset);
        const column: number =
            this.utf8 === null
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
    search(offset: number): number {
        if (this.deferred !== null) {
            this.resolve();
        }

        // search lineStarts using binary search
        let start: number = 0;
        let end: number = this.lineStarts.length - 1;
        let mid: number = 0;
        let result: number = -1;

        while (start <= end) {
            mid = start + ((end - start) >>> 1);

            if (this.lineStarts[mid] <= offset) {
                result = mid;
                start = mid + 1;
            } else if (this.lineStarts[mid] > offset) {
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
    defer(codes: CodeUnits, start: number, end: number, offset: number): void {
        this.resolve();
        this.deferred = codes;
        this.deferredStart = start;
        this.deferredEnd = end;
        this.deferredOffset = offset;
    }

    /**
     * record the line starts of the deferred code units, see {@link defer}. the line starts are read after it
     */
    resolve(): void {
        const codes: CodeUnits | null = this.deferred;

        if (codes === null) {
            return;
        }

        const lineStarts: number[] = this.lineStarts;
        const end: number = this.deferredEnd;
        const offset: number = this.deferredOffset;

        this.deferred = null;

        // see Tokenizer.advance(): `\r\n` is a single line start, at the `\n`
        for (let i: number = this.deferredStart; i < end; i++) {
            const codepoint: number = codes[i];

            // not a new line: most of the code units
            if (codepoint > 0xd && codepoint < 0x2028) {
                continue;
            }

            if (
                codepoint === 0xa ||
                codepoint === 0xb ||
                codepoint === 0xc ||
                (codepoint === 0xd && codes[i + 1] !== 0xa) ||
                codepoint === 0x2028 ||
                codepoint === 0x2029
            ) {
                lineStarts.push(i + offset);
            }
        }
    }
}
