/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { toBase64 } from '../parser/utils/base64.js';
import { decode, encode } from './lib/codec.js';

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
class SourceMap {
    /**
     * the mappings already added
     *
     * @private
     */
    keys = new Set();
    /**
     * Version
     * @private
     */
    version = 3;
    /**
     * Sources map
     * @private
     */
    sourcesMap = [];
    /**
     * Sources content
     * @private
     */
    sourcesContent = [];
    /**
     * Sources
     * @private
     */
    sources = [];
    /**
     * the segments of the generated lines: `[column]` or `[column, source, line, column]`. the positions are absolute and
     * start at 0, they are encoded as deltas by {@link toJSON}
     * @private
     */
    map = new Map();
    /**
     * the segments sorted by generated column, see {@link computePositions}
     * @private
     */
    reverseMap = new Map();
    /**
     * Line
     * @private
     */
    line = -1;
    /**
     *
     * @param sourcemaps input sourcemap
     */
    constructor(sourcemaps) {
        if (typeof sourcemaps === "string") {
            if (sourcemaps.startsWith("data:")) {
                const offset = sourcemaps.indexOf(",") + 1;
                const data = sourcemaps.slice(offset);
                sourcemaps = sourcemaps.slice(0, offset).endsWith(";base64,")
                    ? // atob() returns the bytes of the utf-8 text
                        new TextDecoder().decode(Uint8Array.from(atob(data), (chr) => chr.charCodeAt(0)))
                    : decodeURIComponent(data);
            }
            sourcemaps = JSON.parse(sourcemaps);
        }
        if (sourcemaps != null) {
            this.sources = sourcemaps.sources?.slice() ?? [];
            this.sourcesContent = sourcemaps.sourcesContent?.slice() ?? [];
            // the ids of the sources added later follow the sources of the input source map
            this.sourcesMap = this.sources.map(() => -1);
            const lines = sourcemaps.mappings.split(";");
            // the fields are relative to the previous segment, across the lines
            let source = 0;
            let ln = 0;
            let col = 0;
            this.line = lines.length - 1;
            for (let index = 0; index < lines.length; index++) {
                // the generated column is relative to the previous segment of the line
                let column = 0;
                const segments = [];
                for (const mapping of lines[index].split(",")) {
                    const segment = decode(mapping);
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
    addSourceContent(id, fileName, content) {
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
    add(maps) {
        let srcIndex;
        // the positions are computed again by find()
        this.reverseMap.clear();
        for (const [newLine, newColumn, srcId, ln, col] of maps) {
            const key = `${srcId}:${ln}:${col}:${newLine}:${newColumn}`;
            if (this.keys.has(key)) {
                continue;
            }
            this.keys.add(key);
            const line = newLine - 1;
            if (line > this.line) {
                this.line = line;
            }
            srcIndex = this.sourcesMap.indexOf(srcId);
            if (srcIndex === -1) {
                throw new Error(`Source file ${srcId} not added to sourcemap`);
            }
            const record = [Math.max(0, newColumn - 1), srcIndex, ln - 1, col - 1];
            const records = this.map.get(line);
            if (records === undefined) {
                this.map.set(line, [record]);
            }
            else {
                records.push(record);
            }
        }
    }
    /**
     * compute original positions
     */
    computePositions() {
        this.reverseMap.clear();
        for (const [line, segments] of this.map.entries()) {
            this.reverseMap.set(line, segments.slice().sort((a, b) => a[0] - b[0]));
        }
    }
    /**
     * retrieve original sources, lines and columns
     * @param line generated line
     * @param column generated column
     */
    find(line, column) {
        if (this.reverseMap.size === 0) {
            this.computePositions();
        }
        if (!this.reverseMap.has(--line)) {
            return null;
        }
        column--;
        const result = [];
        for (const record of this.reverseMap.get(line)) {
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
    toUrl() {
        // /*# sourceMappingURL = ${url} */
        return `data:application/json;charset=utf-8;base64,${toBase64(JSON.stringify(this.toJSON()))}`;
    }
    /**
     * Convert to JSON object
     */
    toJSON() {
        const mappings = [];
        // the fields are relative to the previous segment, across the lines
        let source = 0;
        let ln = 0;
        let col = 0;
        if (this.reverseMap.size === 0) {
            this.computePositions();
        }
        for (let i = 0; i <= this.line; i++) {
            // the generated column is relative to the previous segment of the line
            let column = 0;
            let line = "";
            for (const segment of this.reverseMap.get(i) ?? []) {
                const fields = [segment[0] - column];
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

export { SourceMap };
