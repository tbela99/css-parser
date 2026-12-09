import type {
    AstNode,
    LoadResult,
    ParseInputFileOptions,
    ParseInputOptions,
    ParseInputStreamOptions,
    ParseResult,
    ParserOptions,
    ParserSyncOptions,
    RenderOptions,
    TransformOptions,
    TransformSyncOptions,
} from "./@types/index.d.ts";
import { Readable } from "node:stream";
import { createReadStream } from "node:fs";
import { lstat, readFile } from "node:fs/promises";
import { doParse, doParseSync } from "./parser/parse.ts";
import { doRender } from "./printer/render.ts";
import { RenderResult, TransformResult } from "./printer/result.ts";
import { useNativeBuffer } from "./printer/writer.ts";
import { Buffer } from "node:buffer";
import type { AstArena } from "./ast/arena.ts";
import { ModuleScopeEnumOptions } from "./ast/types.ts";
import { createParseInfo, Tokenizer } from "./parser/tokenize.ts";
import { type CssInput, isCssInput, responseSize, setStreamSize } from "./parser/input.ts";
import { dirname, matchUrl, resolve } from "./fs/resolve.ts";
import { ResponseType } from "./types.ts";
import { resolve as resolvePath } from "node:path";
import { SourceFile } from "./parser/source.ts";
import { cwd } from "node:process";
import { parseResult, validateSyncArguments } from "./utils/sync.ts";
import { renderFeatures } from "./parser/feature-options.ts";

// the rendered css is encoded with the node.js Buffer: faster than TextEncoder.encodeInto()
useNativeBuffer(Buffer);

export type * from "./@types/index.d.ts";
export type * from "./@types/ast.d.ts";
export type * from "./@types/token.d.ts";
export type * from "./@types/parse.d.ts";
export type * from "./@types/validation.d.ts";
export type * from "./@types/walker.d.ts";
export type { AstNode, ParseResult, ParserOptions, RenderOptions, TransformOptions } from "./@types/index.d.ts";
export { RenderResult, TransformResult } from "./printer/result.ts";

export { minify } from "./ast/minify.ts";
export { parseString } from "./parser/parse.ts";
export { renderValue } from "./printer/render.ts";
export { convertColor } from "./syntax/color/color.ts";
export { isOkLabClose, okLabDistance } from "./syntax/color/utils/distance.ts";
export { parseDeclarations } from "./parser/parse.ts";
export type { ParsedDeclarations } from "./parser/parse.ts";
export { Arena, AstArena, TokenField, arenaColumns } from "./ast/arena.ts";
export type { ArenaProperties, ArenaTransferables } from "./ast/arena.ts";
export { AstArenaNode, ARENAID, ARENA } from "./ast/arena-node.ts";
export type { AstArenaNodeInput } from "./ast/arena-node.ts";
export {
    EnumToken,
    ColorType,
    EnumAstNodeStatus,
    ModuleScopeEnumOptions,
    ModuleCaseTransformEnum,
    MergeRulesEnum,
    Features,
    WalkerEvent,
    WalkerOptionEnum,
} from "./ast/types.ts";
export { SourceMap } from "./printer/sourcemap.ts";
export type {
    ValidationToken,
    ValidationNumberToken,
    ValidationDimensionToken,
    ValidationValueRangeMatch,
    ValidationDimensionRangeMatch,
    Position,
} from "./validation/parser/types.d.ts";
export { MediaFeatureType, ValidationSyntaxGroupEnum, ValidationTokenEnum } from "./validation/parser/typedef.ts";
export { LOC, hdrColorTypes, hdrConversionColorType } from "./syntax/constants.ts";
export type { CodeUnits } from "./parser/utils/codes.ts";
export type { StringTableData } from "./ast/strings.ts";
export type { CssInput } from "./parser/input.ts";

export { FeatureWalkMode } from "./ast/features/type.ts";
export { dirname, resolve, ResponseType };
export { parseSyntax } from "./validation/parser/parse.ts";

/**
 * Version number
 */
export { version } from "./version.ts";

/**
 * Load file or url
 * @param url
 * @param currentDirectory
 * @param responseType
 * @throws Error file not found
 *
 * ```ts
 * import {load, ResponseType} from '@tbela99/css-parser';
 *
 * const file = 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css';
 * const result = await load(file, '.', ResponseType.ArrayBuffer) as ArrayBuffer;
 * ```
 */
export async function load(
    url: string | { absolute: string; relative: string },
    currentDirectory: string = ".",
    responseType: boolean | ResponseType = false,
): Promise<string | ArrayBuffer | ReadableStream<Uint8Array<ArrayBufferLike>>> {
    const resolved = typeof url === "string" ? resolve(url, currentDirectory) : url;

    if (typeof responseType === "boolean") {
        responseType = responseType ? ResponseType.ReadableStream : ResponseType.Text;
    }

    if (matchUrl.test(resolved.absolute)) {
        return fetch(resolved.absolute).then(
            async (response: Response): Promise<string | ArrayBuffer | ReadableStream<Uint8Array<ArrayBufferLike>>> => {
                if (!response.ok) {
                    throw new Error(`${response.status} ${response.statusText} ${response.url}`);
                }

                if (responseType === ResponseType.ArrayBuffer) {
                    return response.arrayBuffer();
                }

                if (responseType === ResponseType.JSON) {
                    return response.json();
                }

                return responseType === ResponseType.ReadableStream
                    ? // the size of the body: the parser allocates its buffers once
                      setStreamSize(response.body as ReadableStream<Uint8Array<ArrayBuffer>>, responseSize(response))
                    : response.text();
            },
        );
    }

    try {
        const stats = await lstat(resolved.absolute);

        if (stats.isFile()) {
            if (responseType === ResponseType.Text || responseType === ResponseType.JSON) {
                return readFile(resolved.absolute, "utf-8").then((buffer) =>
                    responseType === ResponseType.JSON ? JSON.parse(buffer) : buffer,
                );
            }

            if (responseType === ResponseType.ArrayBuffer) {
                // the buffer of the file, without copy. a buffer that is a part of a larger buffer is copied
                return readFile(resolved.absolute).then((buffer) =>
                    buffer.byteOffset === 0 && buffer.byteLength === buffer.buffer.byteLength
                        ? (buffer.buffer as ArrayBuffer)
                        : (buffer.buffer.slice(
                              buffer.byteOffset,
                              buffer.byteOffset + buffer.byteLength,
                          ) as ArrayBuffer),
                );
            }

            // the size of the file: the parser allocates its buffers once
            return setStreamSize(
                Readable.toWeb(
                    createReadStream(resolved.absolute, {
                        encoding: "utf-8",
                        highWaterMark: 64 * 1024,
                    }),
                ) as ReadableStream<Uint8Array>,
                stats.size,
            );
        }
    } catch (error) {}

    throw new Error(`File not found: '${resolved.absolute || url}'`);
}

/**
 * Render the ast tree
 * @param arena
 * @param data
 * @param options
 * @param mapping
 *
 * Example:
 *
 * ```ts
 * import {parse, render, ColorType} from '@tbela99/css-parser';
 *
 * const css = 'body { color: color(from hsl(0 100% 50%) xyz x y z); }';
 * const parseResult = await parse(css);
 *
 * let renderResult = render(parseResult.arena, parseResult.ast);
 * console.log(renderResult.code);
 *
 * // body{color:red}
 *
 * renderResult = render(parseResult.arena, parseResult.ast, {beautify: true, convertColor: ColorType.SRGB});
 * console.log(renderResult.code);
 *
 * // body {
 * //  color: color(srgb 1 0 0)
 * // }
 * ```
 */
export function render(
    arena: AstArena,
    data: AstNode,
    options: RenderOptions = {},
    mapping?: {
        mapping: Record<string, string>;
        importMapping: Record<string, Record<string, string>> | null;
    } | null,
): RenderResult {
    return doRender(
        arena,
        data,
        // the options of the caller are not modified
        { ...options, resolve, dirname, cwd: options.cwd ?? resolvePath() } as RenderOptions,
        mapping,
    );
}

/**
 * Parse CSS string
 * @param stream
 * @param options
 *
 * Example:
 *
 * ```ts
 * import {parseSync} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = parseSync(css);
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 */

export function parseSync(stream: CssInput, options?: ParserSyncOptions): ParseResult;

/**
 * Parse CSS string
 * @param options
 *
 * Parsing a string
 *
 * ```ts
 * import {parseSync} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = parseSync({input: css});
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 */

export function parseSync(options: ParseInputOptions & ParserSyncOptions): ParseResult;

/**
 * Parse CSS
 * @param args
 *
 * Parsing a string
 *
 * ```ts
 * import {parseSync} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = parseSync(css);
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 */

export function parseSync(
    ...args: [CssInput, ParserSyncOptions?] | [options: ParseInputOptions & ParserSyncOptions]
): ParseResult {
    let options: (ParseInputOptions & ParserSyncOptions) | ParserSyncOptions;
    let stream: CssInput;

    if (isCssInput(args[0])) {
        stream = args[0];
        options = args[1] as ParserSyncOptions;
    } else {
        const { input, ...opt } = args[0] as ParseInputOptions & ParserSyncOptions;

        options = opt;
        stream = input;
    }

    if (options != null) {
        validateSyncArguments(options);
    }

    // the options of the caller are not modified: they may be reused
    return parseSyncInput(stream, { ...options });
}

/**
 * parse a css input. the options belong to the call: they are modified (source, parse info, ...)
 * @param stream
 * @param options
 */
function parseSyncInput(stream: CssInput, options: ParserSyncOptions): ParseResult {
    options.src ??= "";
    options.sourcesMap ??= new Map();

    Object.assign(options, {
        resolve,
        dirname,
        cwd: options.cwd ?? cwd(),
    });

    options.src = resolve(options.src!, options.cwd).relative;

    if (options.source == null) {
        const source = new SourceFile(typeof stream === "string" ? stream : "", [], options.src);
        options.sourcesMap.set(source.id, source);
        options.source = source;
    }

    options.parseInfo = createParseInfo(stream, options.source);

    const result = doParseSync(new Tokenizer(options.parseInfo), options) as ParseResult;
    return options.module == null && options.inputSourceMap == null && !options.sourcemap
        ? result
        : parseResult(result, options);
}

/**
 * Transform CSS
 * @param css
 * @param options
 *
 *
 * ```ts
 * import {transformSync} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = transformSync(css, {beautify: true});
 * console.log(result.code);
 * ```
 *
 */
export function transformSync(css: CssInput, options?: TransformSyncOptions): TransformResult;

/**
 * Transform CSS
 * @param options
 *
 * ```ts
 * import {transformSync} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = transformSync({input: css, beautify: true});
 * console.log(result.code);
 * ```
 *
 */
export function transformSync(options: ParseInputOptions & TransformSyncOptions): TransformResult;

/**
 * Transform CSS
 *
 * ```ts
 * import {transformSync} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = transformSync(css);
 * console.log(result.code);
 * ```
 *
 * @param args
 */
export function transformSync(
    ...args: [CssInput, TransformSyncOptions?] | [ParseInputOptions & TransformSyncOptions]
): TransformResult {
    let options: (ParseInputStreamOptions & TransformSyncOptions) | TransformSyncOptions;
    let stream: CssInput;

    if (isCssInput(args[0])) {
        stream = args[0];
        options = args[1] as ParserSyncOptions;
    } else {
        const { input, ...opt } = args[0] as ParseInputOptions & TransformOptions;

        // @ts-ignore
        options = opt;
        stream = input;
    }

    if (options != null) {
        validateSyncArguments(options);
    }

    // the options of the caller are not modified: they may be reused
    options = { ...options };

    // the fast mode sets the default value of minify (see fastModeOptions)
    if (options.minify == null && !options.fastMode) {
        options.minify = true;
    }

    if (options.removeEmpty == null) {
        options.removeEmpty = true;
    }

    if (options.removeCharset == null) {
        options.removeCharset = true;
    }

    const startTime: number = performance.now();
    const parseResult: ParseResult = parseSyncInput(stream, options);

    let mapping: Record<string, string> | null = null;
    let importMapping: Record<string, Record<string, string>> | null = null;

    if (
        (typeof options.module === "number" && options.module & ModuleScopeEnumOptions.ICSS) ||
        (typeof options.module === "object" &&
            typeof options.module.scoped === "number" &&
            options.module.scoped & ModuleScopeEnumOptions.ICSS)
    ) {
        mapping = parseResult.mapping as Record<string, string>;
        importMapping = parseResult.importMapping as Record<string, Record<string, string>>;
    }

    // ast already expanded by parse
    const rendered: RenderResult = render(
        parseResult.arena,
        parseResult.ast,
        renderFeatures(options),
        mapping != null ? { mapping, importMapping } : null,
    );

    return new TransformResult(parseResult, rendered, {
        bytesOut: RenderResult.codeLength(rendered),
        ...parseResult.stats,
        render: rendered.stats.total,
        total: `${(performance.now() - startTime).toFixed(2)}ms`,
    });
}

/**
 * Parse CSS
 * @param stream
 * @param options
 *
 * Example:
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = await parse(css);
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * parsing a ReadableStream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 * import {Readable} from "node:stream";
 *
 * // usage: node index.ts < styles.css or cat styles.css | node index.ts
 *
 * const readableStream = Readable.toWeb(process.stdin);
 * const result = await parse(readableStream);
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * Parsing a file as a ReadableStream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const response = await fetch('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css');
 * const result = await parse(response.body);
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 */

export async function parse(
    stream: CssInput | ReadableStream<Uint8Array>,
    options?: ParserOptions,
): Promise<ParseResult>;

/**
 * Parse CSS
 * @param options
 *
 * @throws Error file not found
 *
 * Parsing a file
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const file = 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css';
 * // css file or url
 * const result = await parse({file});
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * Parsing a file as stream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const file = 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css';
 * const result = await parse({file, asStream: true});
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 */

export async function parse(options: ParseInputFileOptions & ParserOptions): Promise<ParseResult>;

/**
 * Parse CSS
 * @param options
 *
 * Parsing a string
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = await parse({input:css});
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * Parsing a Readable stream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 * import {Readable} from "node:stream";
 *
 * const readableStream = Readable.toWeb(process.stdin);
 * const result = await parse({input: readableStream});
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * Parsing a file as a ReadableStream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const response = await fetch('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css');
 * const result = await parse({input: response.body});
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 */

export async function parse(options: ParseInputStreamOptions & ParserOptions): Promise<ParseResult>;

/**
 * Parse CSS
 * @param args
 *
 * @throws Error file not found
 *
 * Parsing a string
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = await parse(css);
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * Parsing a Readable stream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 * import {Readable} from "node:stream";
 *
 * // usage: node index.ts < styles.css or cat styles.css | node index.ts
 *
 * const readableStream = Readable.toWeb(process.stdin);
 * const result = await parse(readableStream);
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 *
 * Parsing a file as a ReadableStream
 *
 * ```ts
 * import {parse} from '@tbela99/css-parser';
 *
 * const response = await fetch('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css');
 * const result = await parse(response.body);
 *
 * console.log(result.arena.toObject(result.ast));
 * ```
 */

export async function parse(
    ...args:
        | [stream: CssInput | ReadableStream<Uint8Array>, options?: ParserOptions]
        | [options: (ParseInputFileOptions | ParseInputStreamOptions) & ParserOptions]
): Promise<ParseResult> {
    let options: ((ParseInputFileOptions | ParseInputStreamOptions) & ParserOptions) | ParserOptions;
    let stream: CssInput | ReadableStream<Uint8Array>;

    if (isCssInput(args[0]) || args[0] instanceof ReadableStream) {
        stream = args[0];
        options = args[1] as ParserOptions;
    } else {
        // @ts-expect-error
        const { file, input, ...opt } = args[0] as (ParseInputFileOptions | ParseInputStreamOptions) & ParserOptions;

        options = opt;
        if (file != null) {
            return Promise.resolve(
                options.load != null
                    ? (options.load as (file: string, currentFile: string, asStream: boolean) => LoadResult)(
                          file,
                          "",
                          (options as ParseInputFileOptions).asStream ?? false,
                      )
                    : // the default loader loads the file as an ArrayBuffer: the preferred input of the tokenizer
                      load(
                          file,
                          "",
                          (options as ParseInputFileOptions).asStream
                              ? ResponseType.ReadableStream
                              : ResponseType.ArrayBuffer,
                      ),
                // @ts-expect-error
            ).then((stream: CssInput | ReadableStream<Uint8Array>) => parse(stream, { src: file, ...options }));
        } else {
            stream = input;
        }
    }

    // the options of the caller are not modified: they may be reused
    return parseInput(stream, { ...options });
}

/**
 * parse a css input. the options belong to the call: they are modified (source, parse info, ...)
 * @param stream
 * @param options
 */
async function parseInput(stream: CssInput | ReadableStream<Uint8Array>, options: ParserOptions): Promise<ParseResult> {
    options.src ??= "";
    options.sourcesMap ??= new Map();

    Object.assign(options, {
        // a custom loader is used to load the imported files
        load: options.load ?? load,
        resolve,
        dirname,
        cwd: options.cwd ?? cwd(),
    });

    options.src = resolve(options.src!, options.cwd).relative;

    if (options.source == null) {
        const source = new SourceFile(typeof stream === "string" ? stream : "", [], options.src);
        options.sourcesMap.set(source.id, source);
        options.source = source;
    }

    options.parseInfo = createParseInfo(stream, options.source);

    return doParse(
        stream instanceof ReadableStream
            ? new Tokenizer(options.parseInfo, stream).tokenizeStream()
            : new Tokenizer(options.parseInfo),
        options,
    ).then((result) =>
        options.module == null && options.inputSourceMap == null && !options.sourcemap
            ? result
            : parseResult(result, options),
    );
}

/**
 * Transform CSS
 * @param css
 * @param options
 *
 * Parsing a string
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = await transform(css);
 * console.log(result.code);
 * ```
 *
 * Parsing a Readable stream
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 * import {Readable} from "node:stream";
 *
 * // usage: node index.ts < styles.css or cat styles.css | node index.ts
 *
 * const readableStream = Readable.toWeb(process.stdin);
 * const result = await transform(readableStream, {beautify: true});
 *
 * console.log(result.code);
 * ```
 *
 * Example using fetch
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const response = await fetch('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css');
 * const result = await transform(response.body, {beautify: true});
 *
 * console.log(result.code);
 * ```
 */
export async function transform(
    css: CssInput | ReadableStream<Uint8Array>,
    options?: TransformOptions,
): Promise<TransformResult>;

/**
 * Transform CSS
 * @param options
 *
 * Parsing a string
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = await transform({input: css});
 * console.log(result.code);
 * ```
 *
 * Parsing a Readable stream
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 * import {Readable} from "node:stream";
 *
 * // usage: node index.ts < styles.css or cat styles.css | node index.ts
 *
 * const readableStream = Readable.toWeb(process.stdin);
 * const result = await transform( {input: readableStream, beautify: true});
 *
 * console.log(result.code);
 * ```
 *
 * Parse a file as a ReadableStream
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const response = await fetch('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css');
 * const result = await transform({input: response.body, beautify: true});
 *
 * console.log(result.code);
 * ```
 */

export async function transform(options: ParseInputStreamOptions & TransformOptions): Promise<TransformResult>;

/**
 * Transform CSS
 * @param options
 *
 * Parsing a file
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const result = await transform( {file: 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css', beautify: true});
 * console.log(result.code);
 * ```
 */

export async function transform(options: ParseInputFileOptions & TransformOptions): Promise<TransformResult>;

/**
 * Transform CSS
 *
 * Parsing a string
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const css = `.a { color: #ff0000; margin: 0px 0px 0px 0px }`;
 *
 * // css string
 * const result = await transform(css);
 * console.log(result.code);
 * ```
 *
 * Parsing a Readable stream
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 * import {Readable} from "node:stream";
 *
 * // usage: node index.ts < styles.css or cat styles.css | node index.ts
 *
 * const readableStream = Readable.toWeb(process.stdin);
 * const result = await transform(readableStream, {beautify: true});
 *
 * console.log(result.code);
 * ```
 *
 * Example using fetch
 *
 * ```ts
 * import {transform} from '@tbela99/css-parser';
 *
 * const response = await fetch('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css');
 * const result = await transform(response.body, {beautify: true});
 *
 * console.log(result.code);
 * ```
 * @param args
 */
export async function transform(
    ...args:
        | [CssInput | ReadableStream<Uint8Array>, TransformOptions?]
        | [(ParseInputFileOptions | ParseInputStreamOptions) & TransformOptions]
): Promise<TransformResult> {
    let options: ((ParseInputFileOptions | ParseInputStreamOptions) & TransformOptions) | TransformOptions;
    let stream: CssInput | ReadableStream<Uint8Array>;

    if (isCssInput(args[0]) || args[0] instanceof ReadableStream) {
        stream = args[0];
        options = args[1] as ParserOptions;
    } else {
        // @ts-expect-error
        const { file, input, ...opt } = args[0] as (ParseInputFileOptions | ParseInputStreamOptions) & TransformOptions;

        options = opt;
        if (file != null) {
            return Promise.resolve(
                options.load != null
                    ? (options.load as (file: string, currentFile: string, asStream: boolean) => LoadResult)(
                          file,
                          "",
                          (options as ParseInputFileOptions).asStream ?? false,
                      )
                    : // the default loader loads the file as an ArrayBuffer: the preferred input of the tokenizer
                      load(
                          file,
                          "",
                          (options as ParseInputFileOptions).asStream
                              ? ResponseType.ReadableStream
                              : ResponseType.ArrayBuffer,
                      ),
                // @ts-expect-error
            ).then((stream: CssInput | ReadableStream<Uint8Array>) => transform(stream, { src: file, ...options }));
        } else {
            stream = input;
        }
    }

    // the options of the caller are not modified: they may be reused
    options = { ...options };

    // the fast mode sets the default value of minify (see fastModeOptions)
    if (options.minify == null && !options.fastMode) {
        options.minify = true;
    }

    if (options.removeEmpty == null) {
        options.removeEmpty = true;
    }

    if (options.removeCharset == null) {
        options.removeCharset = true;
    }

    const startTime: number = performance.now();
    return parseInput(stream, options).then((parseResult: ParseResult) => {
        let mapping: Record<string, string> | null = null;
        let importMapping: Record<string, Record<string, string>> | null = null;

        if (
            (typeof options.module === "number" && options.module & ModuleScopeEnumOptions.ICSS) ||
            (typeof options.module === "object" &&
                typeof options.module.scoped === "number" &&
                options.module.scoped & ModuleScopeEnumOptions.ICSS)
        ) {
            mapping = parseResult.mapping as Record<string, string>;
            importMapping = parseResult.importMapping as Record<string, Record<string, string>>;
        }

        // ast already expanded by parse
        const rendered: RenderResult = render(
            parseResult.arena,
            parseResult.ast,
            renderFeatures(options),
            mapping != null ? { mapping, importMapping } : null,
        );

        return new TransformResult(parseResult, rendered, {
            bytesOut: RenderResult.codeLength(rendered),
            ...parseResult.stats,
            render: rendered.stats.total,
            total: `${(performance.now() - startTime).toFixed(2)}ms`,
        });
    });
}
