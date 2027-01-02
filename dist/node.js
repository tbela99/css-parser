/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { Readable } from 'node:stream';
import { createReadStream } from 'node:fs';
import { lstat, readFile } from 'node:fs/promises';
import { doParse, doParseSync, dropMergedImports } from './parser/parse.js';
export { CircularImportError, parseDeclarations, parseString } from './parser/parse.js';
import { doRender } from './printer/render.js';
export { renderValue } from './printer/render.js';
import { TransformResult, RenderResult } from './printer/result.js';
import { useNativeBuffer } from './printer/writer.js';
import { Buffer } from 'node:buffer';
import { ParseMode, ModuleScopeEnumOptions } from './ast/types.js';
export { ColorType, EnumAstNodeStatus, EnumToken, Features, MergeRulesEnum, ModuleCaseTransformEnum, WalkerEvent, WalkerOptionEnum } from './ast/types.js';
import { createParseInfo, Tokenizer } from './parser/tokenize.js';
import { DEFAULT_USER_AGENT, checkContentType, adoptBuffer, setStreamSize, responseSize, isCssInput } from './parser/input.js';
import { resolve, matchUrl, dirname } from './fs/resolve.js';
import { ResponseType } from './types.js';
import { resolve as resolve$1 } from 'node:path';
import { SourceFile } from './parser/source.js';
import { cwd } from 'node:process';
import { validateSyncArguments, loadInputSourceMap, parseResult } from './utils/sync.js';
import { parseMode, renderFeatures, resolveFeatures } from './parser/feature-options.js';
export { minify } from './ast/minify.js';
export { convertColor } from './syntax/color/color.js';
export { hdr1ColorDistance, isHDR1ColorClose, isOkLabClose, okLabDistance } from './syntax/color/utils/distance.js';
export { Arena, AstArena, TokenField, arenaColumns } from './ast/arena.js';
export { ARENA, ARENAID, AstArenaNode } from './ast/arena-node.js';
export { SourceMap } from './printer/sourcemap.js';
export { MediaFeatureType, ValidationSyntaxGroupEnum, ValidationTokenEnum } from './validation/parser/typedef.js';
export { LOC, hdrColorTypes, hdrConversionColorType } from './syntax/constants.js';
export { FeatureWalkMode } from './ast/features/type.js';
export { parseSyntax } from './validation/parser/parse.js';
export { isType, matchSyntax } from './matcher/match.js';
export { matchDeclaration } from './matcher/declaration.js';
export { matchAtRule, matchSelector } from './matcher/rule.js';
export { validateSyntax } from './matcher/validate.js';
export { addUserSyntax, clearUserSyntax, removeUserSyntax, setUserSyntax } from './matcher/user.js';
export { defineMediaFeature, removeMediaFeature } from './matcher/media.js';
export { version } from './version.js';

// the rendered css is encoded with the node.js Buffer: faster than TextEncoder.encodeInto()
useNativeBuffer(Buffer);
/**
 * Load file or url
 * @param url
 * @param currentDirectory
 * @param responseType
 * @param userAgent the user agent of the request of a url, the user agent of the latest release of Firefox by
 * default (`DEFAULT_USER_AGENT`)
 * @throws Error file not found, or a url whose content type is not `text/css` or `text/plain` (`application/json` for
 * `ResponseType.JSON`)
 *
 * ```ts
 * import {load, ResponseType} from '@tbela99/css-parser';
 *
 * const file = 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css';
 * const result = await load(file, '.', ResponseType.ArrayBuffer) as ArrayBuffer;
 * ```
 */
async function load(url, currentDirectory = ".", responseType = false, userAgent = DEFAULT_USER_AGENT) {
    const resolved = typeof url === "string" ? resolve(url, currentDirectory) : url;
    if (typeof responseType === "boolean") {
        responseType = responseType ? ResponseType.ReadableStream : ResponseType.Text;
    }
    if (matchUrl.test(resolved.absolute)) {
        return fetch(resolved.absolute, { headers: { "user-agent": userAgent } }).then(async (response) => {
            if (!response.ok) {
                throw new Error(`${response.status} ${response.statusText} ${response.url}`);
            }
            checkContentType(response, responseType === ResponseType.JSON);
            if (responseType === ResponseType.ArrayBuffer) {
                // the buffer belongs to the library: the arena keeps it without a copy
                return response.arrayBuffer().then(adoptBuffer);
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
                // the buffer of the file, without copy. a buffer that is a part of a larger buffer is copied. it belongs to
                // the library: the arena keeps it without a copy
                return readFile(resolved.absolute).then((buffer) => adoptBuffer(buffer.byteOffset === 0 && buffer.byteLength === buffer.buffer.byteLength
                    ? buffer.buffer
                    : buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)));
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
        // a promise is not a css input
        validateSyncArguments(args[0] instanceof Promise ? { input: args[0] } : args[0]);
        const { input, ...opt } = args[0];
        options = opt;
        // the inputs of an array are merged into the stylesheet of the first input
        [stream, options.inputs] = splitInputs(input, opt.src);
    }
    if (options != null) {
        validateSyncArguments(options);
    }
    // the options of the caller are not modified: they may be reused
    return parseSyncInput(stream, { ...options });
}
/**
 * the first input of an array, and the inputs merged into its stylesheet
 * @param input
 * @param src the file of the inputs
 */
function splitInputs(input, src) {
    if (!Array.isArray(input)) {
        return [input, undefined];
    }
    return [input[0] ?? "", input.slice(1).map((stream) => ({ stream, src: src ?? "" }))];
}
/**
 * the default loader of the imported files: {@link load} with the user agent of the options
 * @param userAgent
 */
function defaultLoader(userAgent) {
    return userAgent == null
        ? load
        : (url, currentDirectory, responseType) => load(url, currentDirectory, responseType, userAgent);
}
/**
 * load a file with the loader of the options
 * @param file
 * @param options
 */
function loadFile(file, options) {
    return Promise.resolve(options.load != null
        ? options.load(file, "", options.asStream ?? false)
        : // the default loader loads the file as an ArrayBuffer: the preferred input of the tokenizer
            load(file, "", options.asStream ? ResponseType.ReadableStream : ResponseType.ArrayBuffer, options.userAgent ?? DEFAULT_USER_AGENT));
}
/**
 * register the parser of {@link AstArena.appendText} and {@link AstArena.appendFile}: the css is parsed with the
 * options of the stylesheet, and its nodes are appended to the stylesheet
 * @param result the stylesheet
 * @param options the options of the stylesheet
 */
function registerAppender(result, options) {
    // the arena keeps a copy of the options. the source of the stylesheet is not kept: each css has its own source
    const stored = {
        ...options,
        source: null,
        parseInfo: undefined,
        inputs: undefined,
    };
    // the deprecated options are resolved once: their warnings are not reported again
    resolveFeatures(stored);
    const append = (stream, src) => {
        const appendOptions = { ...stored, src: src ?? stored.src, arena: result.arena };
        return parseStream(stream, appendOptions).then((appended) => {
            const arena = result.arena;
            // the css follows the rules of the stylesheet: its imports that are not resolved are dropped
            dropMergedImports(arena, appended.ast, appendOptions.source, appended.errors);
            // the parsed nodes are appended to the stylesheet
            arena.moveChildren(appended.ast, result.ast);
            arena.release(appended.ast);
            return Object.assign(appended, { ast: result.ast });
        });
    };
    result.arena.appender = {
        text: (input) => append(input, undefined),
        file: (file) => loadFile(file, stored).then((stream) => append(stream, file)),
    };
}
/**
 * parse a css input. the options belong to the call: they are modified (source, parse info, ...)
 * @param stream
 * @param options
 */
function parseSyncInput(stream, options) {
    const result = parseSyncStream(stream, options);
    // arena.appendText() and arena.appendFile() parse with the same options
    registerAppender(result, options);
    return result;
}
/**
 * parse a css input, see {@link parseSyncInput}
 * @param stream
 * @param options
 */
function parseSyncStream(stream, options) {
    options.src ??= "";
    options.sourcesMap ??= new Map();
    Object.assign(options, {
        resolve,
        dirname,
        cwd: options.cwd ?? cwd(),
    });
    options.src = resolve(options.src, options.cwd).relative;
    // the inputs merged into the stylesheet
    options.inputs = options.inputs?.map((input) => ({
        stream: input.stream,
        src: resolve(input.src, options.cwd).relative,
    }));
    if (options.source == null) {
        const source = new SourceFile(typeof stream === "string" ? stream : "", [], options.src);
        options.sourcesMap.set(source.id, source);
        options.source = source;
    }
    options.parseInfo = createParseInfo(stream, options.source);
    const result = doParseSync(new Tokenizer(options.parseInfo), options);
    return options.module == null ? result : parseResult(result, options);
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
        // a promise is not a css input
        validateSyncArguments(args[0] instanceof Promise ? { input: args[0] } : args[0]);
        const { input, ...opt } = args[0];
        // @ts-ignore
        options = opt;
        // the inputs of an array are merged into the stylesheet of the first input
        [stream, options.inputs] = splitInputs(input, opt.src);
    }
    if (options != null) {
        validateSyncArguments(options);
    }
    // the options of the caller are not modified: they may be reused
    options = { ...options };
    // the fast mode and the white space mode set the default value of minify (see fastModeOptions, skipModeOptions)
    if (options.minify == null && parseMode(options) === ParseMode.DEFAULT) {
        options.minify = true;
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
 * @throws Error file not found, or a url whose content type is not `text/css` or `text/plain` (`application/json` for
 * `ResponseType.JSON`)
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
            const files = Array.isArray(file) ? file : [file];
            // the files of an array are loaded concurrently, they are merged into the stylesheet of the first file
            return Promise.all(files.map((file) => loadFile(file, options))).then((streams) => parse(streams[0] ?? "", {
                src: files[0],
                ...options,
                inputs: streams.slice(1).map((stream, index) => ({ stream, src: files[index + 1] })),
            }));
        }
        else {
            // the inputs of an array are merged into the stylesheet of the first input
            [stream, options.inputs] = splitInputs(input, options.src);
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
    return parseStream(stream, options).then((result) => {
        // arena.appendText() and arena.appendFile() parse with the same options
        registerAppender(result, options);
        return result;
    });
}
/**
 * parse a css input, see {@link parseInput}
 * @param stream
 * @param options
 */
async function parseStream(stream, options) {
    options.src ??= "";
    options.sourcesMap ??= new Map();
    Object.assign(options, {
        // a custom loader is used to load the imported files
        load: options.load ?? defaultLoader(options.userAgent),
        resolve,
        dirname,
        cwd: options.cwd ?? cwd(),
    });
    options.src = resolve(options.src, options.cwd).relative;
    // the inputs merged into the stylesheet
    options.inputs = options.inputs?.map((input) => ({
        stream: input.stream,
        src: resolve(input.src, options.cwd).relative,
    }));
    if (options.source == null) {
        const source = new SourceFile(typeof stream === "string" ? stream : "", [], options.src);
        options.sourcesMap.set(source.id, source);
        options.source = source;
    }
    options.parseInfo = createParseInfo(stream, options.source);
    return doParse(stream instanceof ReadableStream
        ? new Tokenizer(options.parseInfo, stream).tokenizeStream()
        : new Tokenizer(options.parseInfo), options).then((result) => (options.module == null ? result : parseResult(result, options)));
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
            const files = Array.isArray(file) ? file : [file];
            // the files of an array are loaded concurrently, they are merged into the stylesheet of the first file
            return Promise.all(files.map((file) => loadFile(file, options))).then((streams) => transform(streams[0] ?? "", {
                src: files[0],
                ...options,
                inputs: streams.slice(1).map((stream, index) => ({ stream, src: files[index + 1] })),
            }));
        }
        else {
            // the inputs of an array are merged into the stylesheet of the first input
            [stream, options.inputs] = splitInputs(input, options.src);
        }
    }
    // the options of the caller are not modified: they may be reused
    options = { ...options };
    // the fast mode and the white space mode set the default value of minify (see fastModeOptions, skipModeOptions)
    if (options.minify == null && parseMode(options) === ParseMode.DEFAULT) {
        options.minify = true;
    }
    const startTime = performance.now();
    return parseInput(stream, options).then(async (parseResult) => {
        // the file of the input source map is loaded here, the other input source maps are read by render()
        const inputSourceMap = await loadInputSourceMap(parseResult, options);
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
        const rendered = render(parseResult.arena, parseResult.ast, renderFeatures(inputSourceMap != null ? { ...options, inputSourceMap } : options), mapping != null ? { mapping, importMapping } : null);
        return new TransformResult(parseResult, rendered, {
            bytesOut: RenderResult.codeLength(rendered),
            ...parseResult.stats,
            render: rendered.stats.total,
            total: `${(performance.now() - startTime).toFixed(2)}ms`,
        });
    });
}
/**
 * Bundle css files: the files are merged into one stylesheet, in order, and the imports are resolved
 * (`options.resolveImport ?? true`). it is {@link transform} with `resolveImport` enabled by default
 * @param input a file, an array of files, or the options of {@link transform} (`{file}` or `{input}`). a string or an
 * array is a list of files, never css: css text is passed with `{input}`
 * @param options the options of {@link transform}
 *
 * ```ts
 * import {bundle} from '@tbela99/css-parser';
 *
 * // files
 * const result = await bundle(['reset.css', 'theme.css', 'app.css'], {beautify: true});
 * console.log(result.code);
 *
 * // css text
 * const fromCss = await bundle({input: ['@import "reset.css";', '.app { color: red }']});
 * console.log(fromCss.code);
 * ```
 */
async function bundle(input, options = {}) {
    const args = (typeof input === "string" || Array.isArray(input) ? { file: input, ...options } : { ...input, ...options });
    const resolveImport = args.resolveImport ?? true;
    // the overload of the files or the overload of the inputs
    return "file" in args && args.file != null
        ? transform({ ...args, resolveImport })
        : transform({ ...args, resolveImport });
}

export { DEFAULT_USER_AGENT, ModuleScopeEnumOptions, ParseMode, RenderResult, ResponseType, TransformResult, bundle, dirname, load, parse, parseSync, render, resolve, transform, transformSync };
