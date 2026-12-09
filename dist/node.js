/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.5.0
	License: MIT
 */
import { Readable } from 'node:stream';
import { createReadStream } from 'node:fs';
import { lstat, readFile } from 'node:fs/promises';
import { doParse, doParseSync } from './parser/parse.js';
export { parseDeclarations, parseString } from './parser/parse.js';
import { doRender } from './printer/render.js';
export { renderValue } from './printer/render.js';
import { TransformResult, RenderResult } from './printer/result.js';
import { useNativeBuffer } from './printer/writer.js';
import { Buffer } from 'node:buffer';
import { ModuleScopeEnumOptions } from './ast/types.js';
export { ColorType, EnumAstNodeStatus, EnumToken, Features, MergeRulesEnum, ModuleCaseTransformEnum, WalkerEvent, WalkerOptionEnum } from './ast/types.js';
import { createParseInfo, Tokenizer } from './parser/tokenize.js';
import { setStreamSize, responseSize, isCssInput } from './parser/input.js';
import { resolve, matchUrl, dirname } from './fs/resolve.js';
import { ResponseType } from './types.js';
import { resolve as resolve$1 } from 'node:path';
import { SourceFile } from './parser/source.js';
import { cwd } from 'node:process';
import { validateSyncArguments, parseResult } from './utils/sync.js';
import { renderFeatures } from './parser/feature-options.js';
export { minify } from './ast/minify.js';
export { convertColor } from './syntax/color/color.js';
export { isOkLabClose, okLabDistance } from './syntax/color/utils/distance.js';
export { Arena, AstArena, TokenField, arenaColumns } from './ast/arena.js';
export { ARENA, ARENAID, AstArenaNode } from './ast/arena-node.js';
export { SourceMap } from './printer/sourcemap.js';
export { MediaFeatureType, ValidationSyntaxGroupEnum, ValidationTokenEnum } from './validation/parser/typedef.js';
export { LOC, hdrColorTypes, hdrConversionColorType } from './syntax/constants.js';
export { FeatureWalkMode } from './ast/features/type.js';
export { parseSyntax } from './validation/parser/parse.js';
export { version } from './version.js';

// the rendered css is encoded with the node.js Buffer: faster than TextEncoder.encodeInto()
useNativeBuffer(Buffer);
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
async function load(url, currentDirectory = ".", responseType = false) {
    const resolved = typeof url === "string" ? resolve(url, currentDirectory) : url;
    if (typeof responseType === "boolean") {
        responseType = responseType ? ResponseType.ReadableStream : ResponseType.Text;
    }
    if (matchUrl.test(resolved.absolute)) {
        return fetch(resolved.absolute).then(async (response) => {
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
                    setStreamSize(response.body, responseSize(response))
                : response.text();
        });
    }
    try {
        const stats = await lstat(resolved.absolute);
        if (stats.isFile()) {
            if (responseType === ResponseType.Text || responseType === ResponseType.JSON) {
                return readFile(resolved.absolute, "utf-8").then((buffer) => responseType === ResponseType.JSON ? JSON.parse(buffer) : buffer);
            }
            if (responseType === ResponseType.ArrayBuffer) {
                // the buffer of the file, without copy. a buffer that is a part of a larger buffer is copied
                return readFile(resolved.absolute).then((buffer) => buffer.byteOffset === 0 && buffer.byteLength === buffer.buffer.byteLength
                    ? buffer.buffer
                    : buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
            }
            // the size of the file: the parser allocates its buffers once
            return setStreamSize(Readable.toWeb(createReadStream(resolved.absolute, {
                encoding: "utf-8",
                highWaterMark: 64 * 1024,
            })), stats.size);
        }
    }
    catch (error) { }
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
function render(arena, data, options = {}, mapping) {
    return doRender(arena, data, 
    // the options of the caller are not modified
    { ...options, resolve, dirname, cwd: options.cwd ?? resolve$1() }, mapping);
}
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
function parseSync(...args) {
    let options;
    let stream;
    if (isCssInput(args[0])) {
        stream = args[0];
        options = args[1];
    }
    else {
        const { input, ...opt } = args[0];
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
function parseSyncInput(stream, options) {
    options.src ??= "";
    options.sourcesMap ??= new Map();
    Object.assign(options, {
        resolve,
        dirname,
        cwd: options.cwd ?? cwd(),
    });
    options.src = resolve(options.src, options.cwd).relative;
    if (options.source == null) {
        const source = new SourceFile(typeof stream === "string" ? stream : "", [], options.src);
        options.sourcesMap.set(source.id, source);
        options.source = source;
    }
    options.parseInfo = createParseInfo(stream, options.source);
    const result = doParseSync(new Tokenizer(options.parseInfo), options);
    return options.module == null && options.inputSourceMap == null && !options.sourcemap
        ? result
        : parseResult(result, options);
}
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
function transformSync(...args) {
    let options;
    let stream;
    if (isCssInput(args[0])) {
        stream = args[0];
        options = args[1];
    }
    else {
        const { input, ...opt } = args[0];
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
    const startTime = performance.now();
    const parseResult = parseSyncInput(stream, options);
    let mapping = null;
    let importMapping = null;
    if ((typeof options.module === "number" && options.module & ModuleScopeEnumOptions.ICSS) ||
        (typeof options.module === "object" &&
            typeof options.module.scoped === "number" &&
            options.module.scoped & ModuleScopeEnumOptions.ICSS)) {
        mapping = parseResult.mapping;
        importMapping = parseResult.importMapping;
    }
    // ast already expanded by parse
    const rendered = render(parseResult.arena, parseResult.ast, renderFeatures(options), mapping != null ? { mapping, importMapping } : null);
    return new TransformResult(parseResult, rendered, {
        bytesOut: RenderResult.codeLength(rendered),
        ...parseResult.stats,
        render: rendered.stats.total,
        total: `${(performance.now() - startTime).toFixed(2)}ms`,
    });
}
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
async function parse(...args) {
    let options;
    let stream;
    if (isCssInput(args[0]) || args[0] instanceof ReadableStream) {
        stream = args[0];
        options = args[1];
    }
    else {
        // @ts-expect-error
        const { file, input, ...opt } = args[0];
        options = opt;
        if (file != null) {
            return Promise.resolve(options.load != null
                ? options.load(file, "", options.asStream ?? false)
                : // the default loader loads the file as an ArrayBuffer: the preferred input of the tokenizer
                    load(file, "", options.asStream
                        ? ResponseType.ReadableStream
                        : ResponseType.ArrayBuffer)).then((stream) => parse(stream, { src: file, ...options }));
        }
        else {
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
async function parseInput(stream, options) {
    options.src ??= "";
    options.sourcesMap ??= new Map();
    Object.assign(options, {
        // a custom loader is used to load the imported files
        load: options.load ?? load,
        resolve,
        dirname,
        cwd: options.cwd ?? cwd(),
    });
    options.src = resolve(options.src, options.cwd).relative;
    if (options.source == null) {
        const source = new SourceFile(typeof stream === "string" ? stream : "", [], options.src);
        options.sourcesMap.set(source.id, source);
        options.source = source;
    }
    options.parseInfo = createParseInfo(stream, options.source);
    return doParse(stream instanceof ReadableStream
        ? new Tokenizer(options.parseInfo, stream).tokenizeStream()
        : new Tokenizer(options.parseInfo), options).then((result) => options.module == null && options.inputSourceMap == null && !options.sourcemap
        ? result
        : parseResult(result, options));
}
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
async function transform(...args) {
    let options;
    let stream;
    if (isCssInput(args[0]) || args[0] instanceof ReadableStream) {
        stream = args[0];
        options = args[1];
    }
    else {
        // @ts-expect-error
        const { file, input, ...opt } = args[0];
        options = opt;
        if (file != null) {
            return Promise.resolve(options.load != null
                ? options.load(file, "", options.asStream ?? false)
                : // the default loader loads the file as an ArrayBuffer: the preferred input of the tokenizer
                    load(file, "", options.asStream
                        ? ResponseType.ReadableStream
                        : ResponseType.ArrayBuffer)).then((stream) => transform(stream, { src: file, ...options }));
        }
        else {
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
    const startTime = performance.now();
    return parseInput(stream, options).then((parseResult) => {
        let mapping = null;
        let importMapping = null;
        if ((typeof options.module === "number" && options.module & ModuleScopeEnumOptions.ICSS) ||
            (typeof options.module === "object" &&
                typeof options.module.scoped === "number" &&
                options.module.scoped & ModuleScopeEnumOptions.ICSS)) {
            mapping = parseResult.mapping;
            importMapping = parseResult.importMapping;
        }
        // ast already expanded by parse
        const rendered = render(parseResult.arena, parseResult.ast, renderFeatures(options), mapping != null ? { mapping, importMapping } : null);
        return new TransformResult(parseResult, rendered, {
            bytesOut: RenderResult.codeLength(rendered),
            ...parseResult.stats,
            render: rendered.stats.total,
            total: `${(performance.now() - startTime).toFixed(2)}ms`,
        });
    });
}

export { ModuleScopeEnumOptions, RenderResult, ResponseType, TransformResult, dirname, load, parse, parseSync, render, resolve, transform, transformSync };
