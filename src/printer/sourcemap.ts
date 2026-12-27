import type { SourceMapObject } from "../@types/index.d.ts";
import { toBase64 } from "../parser/utils/base64.ts";
import { decode, encode } from "./lib/codec.ts";

/**
 * Generate and parse source map
 *
 * ```ts
 * const sourcemap = new SourceMap();
 *
 * // you can also pass an input sourcemap
 * // const sourcemap = new SourceMap(sourcemapObjectOrJSONString);
 *
 * sourcemap.addSourceContent(0, '/css/styles.css', null);
 * sourcemap.addSourceContent(1, '/css/typography.css', null);
 *
 * const maps = [];
 *
 * maps.add([
     1, 1, 0, 1, 1]);
 * maps.add([
     2, 1, 1, 1, 1
 ]);

    sourcemap.add(maps);

    // convert to inline sourcemap
    sourcemap.toUrl();

    // convert to JSON
    sourcemap.toJSON();

    // find the original file, line and column
    sourcemap.find(2, 1);
    ```
 */
export class SourceMap {
    /**
     * the mappings already added
     *
     * @private
     */
    private keys: Set<string> = new Set();

    /**
     * Version
     * @private
     */
    private version: number = 3;

    /**
     * Sources map
     * @private
     */
    private sourcesMap: number[] = [];

    /**
     * Sources content
     * @private
     */
    private readonly sourcesContent: Array<string | null> = [];

    /**
     * Sources
     * @private
     */
    private readonly sources: Array<string | null> = [];

    /**
     * the segments of the generated lines: `[column]` or `[column, source, line, column]`. the positions are absolute and
     * start at 0, they are encoded as deltas by {@link toJSON}
     * @private
     */
    private map: Map<number, number[][]> = new Map();

    /**
     * the segments sorted by generated column, see {@link computePositions}
     * @private
     */
    private reverseMap: Map<number, number[][]> = new Map();

    /**
     * Line
     * @private
     */
    private line: number = -1;

    /**
     * Constructor
     */
    constructor();
    /**
     * Constructor
     * @param sourcemaps
     */
    constructor(sourcemaps: string | SourceMapObject);
    /**
     *
     * @param sourcemaps input sourcemap
     */
    constructor(sourcemaps?: SourceMapObject | string) {
        if (typeof sourcemaps === "string") {
            if (sourcemaps.startsWith("data:")) {
                const offset: number = sourcemaps.indexOf(",") + 1;
                const data: string = sourcemaps.slice(offset);

                sourcemaps = sourcemaps.slice(0, offset).endsWith(";base64,")
                    ? // atob() returns the bytes of the utf-8 text
                      new TextDecoder().decode(Uint8Array.from(atob(data), (chr: string): number => chr.charCodeAt(0)))
                    : decodeURIComponent(data);
            }

            sourcemaps = JSON.parse(sourcemaps) as SourceMapObject;
        }

        if (sourcemaps != null) {
            this.sources = sourcemaps.sources?.slice() ?? [];
            this.sourcesContent = sourcemaps.sourcesContent?.slice() ?? [];
            // the ids of the sources added later follow the sources of the input source map
            this.sourcesMap = this.sources.map((): number => -1);

            const lines: string[] = sourcemaps.mappings.split(";");
            // the fields are relative to the previous segment, across the lines
            let source: number = 0;
            let ln: number = 0;
            let col: number = 0;

            this.line = lines.length - 1;

            for (let index: number = 0; index < lines.length; index++) {
                // the generated column is relative to the previous segment of the line
                let column: number = 0;
                const segments: number[][] = [];

                for (const mapping of lines[index].split(",")) {
                    const segment: number[] = decode(mapping);

                    if (segment.length === 0) {
                        continue;
                    }

                    column += segment[0];

                    if (segment.length < 4) {
                        segments.push([column]);
                        continue;
                    }

                    source += segment[1];
                    ln += segment[2];
                    col += segment[3];
                    // the names (fifth field) are not used
                    segments.push([column, source, ln, col]);
                }

                if (segments.length > 0) {
                    this.map.set(index, segments);
                }
            }

            this.computePositions();
        }
    }

    /**
     * add source
     * @param id source id
     * @param fileName source file
     * @param content source content
     * @returns
     */
    addSourceContent(id: number, fileName: string | null, content: string | null): void {
        if (this.sourcesMap.includes(id)) {
            return;
        }

        this.sourcesMap[this.sourcesMap.length] = id;
        this.sources[this.sources.length] = fileName || null;
        this.sourcesContent[this.sourcesContent.length] = content || null;
    }

    /**
     * Add multiple sourcemaps
     * @param maps
     * @throws
     */
    add(maps: Array<[newLine: number, newColumn: number, srcId: number, ln: number, col: number]>): void {
        let srcIndex: number;

        // the positions are computed again by find()
        this.reverseMap.clear();

        for (const [newLine, newColumn, srcId, ln, col] of maps as Array<[number, number, number, number, number]>) {
            const key = `${srcId}:${ln}:${col}:${newLine}:${newColumn}`;

            if (this.keys.has(key)) {
                continue;
            }

            this.keys.add(key);

            const line: number = newLine - 1;

            if (line > this.line) {
                this.line = line;
            }

            srcIndex = this.sourcesMap.indexOf(srcId);

            if (srcIndex === -1) {
                throw new Error(`Source file ${srcId} not added to sourcemap`);
            }

            const record: number[] = [Math.max(0, newColumn - 1), srcIndex, ln - 1, col - 1];
            const records: number[][] | undefined = this.map.get(line);

            if (records === undefined) {
                this.map.set(line, [record]);
            } else {
                records.push(record);
            }
        }
    }

    /**
     * compute original positions
     */
    computePositions(): void {
        this.reverseMap.clear();

        for (const [line, segments] of this.map.entries()) {
            this.reverseMap.set(
                line,
                segments.slice().sort((a: number[], b: number[]): number => a[0] - b[0]),
            );
        }
    }

    /**
     * retrieve original sources, lines and columns
     * @param line generated line
     * @param column generated column
     */
    find(line: number, column: number): Array<[string | null, number, number, string | null]> | null {
        if (this.reverseMap.size === 0) {
            this.computePositions();
        }

        if (!this.reverseMap.has(--line)) {
            return null;
        }

        column--;
        const result: Array<[string | null, number, number, string | null]> = [];

        for (const record of this.reverseMap.get(line)!) {
            // a segment without source does not have an original position
            if (record.length === 1 || record[0] < column) {
                continue;
            }
            if (record[0] > column) {
                break;
            }

            result.push([
                this.sources?.[record[1]] ?? null,
                record[2] + 1,
                record[3] + 1,
                this.sourcesContent?.[record[1]] ?? null,
            ]);
        }

        return result.length === 0 ? null : result;
    }

    /**
     * Convert to URL encoded string
     */
    toUrl(): string {
        // /*# sourceMappingURL = ${url} */
        return `data:application/json;charset=utf-8;base64,${toBase64(JSON.stringify(this.toJSON()))}`;
    }

    /**
     * Convert to JSON object
     */
    toJSON(): SourceMapObject {
        const mappings: string[] = [];
        // the fields are relative to the previous segment, across the lines
        let source: number = 0;
        let ln: number = 0;
        let col: number = 0;

        if (this.reverseMap.size === 0) {
            this.computePositions();
        }

        for (let i: number = 0; i <= this.line; i++) {
            // the generated column is relative to the previous segment of the line
            let column: number = 0;
            let line: string = "";

            for (const segment of this.reverseMap.get(i) ?? []) {
                const fields: number[] = [segment[0] - column];

                column = segment[0];

                if (segment.length > 1) {
                    fields.push(segment[1] - source, segment[2] - ln, segment[3] - col);
                    source = segment[1];
                    ln = segment[2];
                    col = segment[3];
                }

                line += (line === "" ? "" : ",") + encode(fields);
            }

            mappings.push(line);
        }

        return {
            version: this.version,
            sources: this.sources.slice(),
            sourcesContent: this.sourcesContent?.slice(),
            mappings: mappings.join(";"),
        };
    }
}
