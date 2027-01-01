/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { resolveTrace } from '../validation/trace.js';
import { EnumToken, EnumAstNodeStatus, ColorType, Features, ParseMode } from './types.js';
import { NodeWalker, ValueWalker } from './walk.js';
import { ARENAID, ARENA, isNodeObjectType, AstArenaNode } from './arena-node.js';
import { splitRule, expandSelector } from './minify.js';
import { parseString } from '../parser/parse.js';
import { renderValue } from '../printer/render.js';
import { stringCodeUnits } from '../parser/input.js';
import { SourceFile } from '../parser/source.js';
import { ErrorTable } from './errors.js';
import { StringTable } from './strings.js';

/**
 * position of the structured token fields in the children list
 */
var TokenField;
(function (TokenField) {
    /**
     * left hand side (`l`)
     */
    TokenField[TokenField["L"] = 0] = "L";
    /**
     * right hand side (`r`)
     */
    TokenField[TokenField["R"] = 1] = "R";
    /**
     * operator (`op`, `op1`)
     */
    TokenField[TokenField["Op"] = 2] = "Op";
    /**
     * second operator (`op2`)
     */
    TokenField[TokenField["Op2"] = 3] = "Op2";
    /**
     * value (`val`)
     */
    TokenField[TokenField["Val"] = 4] = "Val";
})(TokenField || (TokenField = {}));
/**
 * numeric token types: the value is stored in the `numericValue` column
 */
const numericTokenTypes = new Set([
    EnumToken.NumberTokenType,
    EnumToken.DimensionTokenType,
    EnumToken.LengthTokenType,
    EnumToken.AngleTokenType,
    EnumToken.TimeTokenType,
    EnumToken.FrequencyTokenType,
    EnumToken.ResolutionTokenType,
    EnumToken.PercentageTokenType,
    EnumToken.FlexTokenType,
    EnumToken.UserDefinedDimensionTokenType,
]);
/**
 * token types whose fields are stored as list children (see {@link TokenField})
 */
const structuredTokenTypes = new Set([
    EnumToken.BinaryExpressionTokenType,
    EnumToken.MatchExpressionTokenType,
    EnumToken.MediaQueryConditionTokenType,
    EnumToken.MediaQueryUnaryFeatureTokenType,
    EnumToken.SupportsQueryConditionTokenType,
    EnumToken.SupportsQueryUnaryConditionTokenType,
    EnumToken.WhenElseQueryConditionTokenType,
    EnumToken.WhenElseUnaryConditionTokenType,
    EnumToken.IfConditionTokenType,
    EnumToken.IfElseConditionTokenType,
    EnumToken.ContainerStyleRangeTokenType,
    EnumToken.MediaRangeQueryTokenType,
    EnumToken.ComposesSelectorNodeType,
    EnumToken.NameSpaceAttributeTokenType,
]);
// structuredFields() results, by token type
/**
 * the results of {@link structuredFields}, by token type
 */
const structuredFieldsCache = [];
/**
 * the fields of the token types that are not structured
 */
const noFields = [];
/**
 * fields of a structured token type: the plain object key (`l`, `r`, `op`, `op1`, `op2`, `val`), the field index and
 * whether the field holds a single token. empty for the other token types
 * @param typ
 * @internal
 */
function structuredFields(typ) {
    let fields = structuredFieldsCache[typ];
    if (fields != null) {
        return fields;
    }
    if (!structuredTokenTypes.has(typ)) {
        fields = noFields;
    }
    else {
        const single = typ === EnumToken.BinaryExpressionTokenType ||
            typ === EnumToken.IfElseConditionTokenType ||
            typ === EnumToken.MatchExpressionTokenType ||
            typ === EnumToken.NameSpaceAttributeTokenType;
        const singleLeft = single ||
            typ === EnumToken.MediaQueryConditionTokenType ||
            typ === EnumToken.MediaQueryUnaryFeatureTokenType ||
            typ === EnumToken.SupportsQueryUnaryConditionTokenType ||
            typ === EnumToken.WhenElseUnaryConditionTokenType;
        const singleRight = single || typ === EnumToken.ComposesSelectorNodeType;
        fields = [
            ["l", TokenField.L, singleLeft],
            ["r", TokenField.R, singleRight],
            [
                typ === EnumToken.MediaRangeQueryTokenType ? "op1" : "op",
                TokenField.Op,
                typ !== EnumToken.ContainerStyleRangeTokenType,
            ],
            ["op2", TokenField.Op2, true],
            ["val", TokenField.Val, false],
        ];
    }
    structuredFieldsCache[typ] = fields;
    return fields;
}
/**
 * little endian platform
 */
const littleEndian = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
/**
 * the buffers of the code units of the sources of a string table, without duplicates: the arena owns them, they are
 * transferred with its columns (see {@link Arena.toTransferableArenaObject}). the empty buffers are not transferred
 * @param strings
 */
function sourceBuffers(strings) {
    const buffers = new Set();
    for (const codes of strings.texts) {
        if (codes != null && codes.buffer.byteLength > 0) {
            buffers.add(codes.buffer);
        }
    }
    return [...buffers];
}
/**
 * arena columns stored as typed arrays, in the order of the transferable buffers
 */
const arenaColumns = [
    "dataTypes",
    "parents",
    "nextSibling",
    "previousSibling",
    "firstToken",
    "lastToken",
    "firstChild",
    "lastChild",
    "name",
    "stringValue",
    "numericValue",
    "unit",
    "flags",
    "colorType",
    "spans",
    "sourceIds",
];
/**
 * typed array constructor of each column
 */
const arenaColumnTypes = {
    dataTypes: Uint8Array,
    parents: Uint32Array,
    nextSibling: Uint32Array,
    previousSibling: Uint32Array,
    firstToken: Uint32Array,
    lastToken: Uint32Array,
    firstChild: Uint32Array,
    lastChild: Uint32Array,
    name: Uint32Array,
    stringValue: Uint32Array,
    numericValue: Float64Array,
    unit: Uint32Array,
    flags: Uint32Array,
    colorType: Uint8Array,
    spans: BigUint64Array,
    sourceIds: Uint32Array,
};
/**
 * bytes of a node in the columns
 */
const NODE_SIZE = 66;
/**
 * the columns of `capacity` nodes in one buffer (struct of arrays): one allocation instead of one per column. the
 * columns of 8 bytes come first, then the columns of 4 bytes and of 1 byte: every column is aligned
 * @param capacity
 * @param buffer the buffer to use, a new zeroed buffer when omitted. its length is `capacity * NODE_SIZE` bytes
 */
function createColumns(capacity, buffer = new ArrayBuffer(capacity * NODE_SIZE)) {
    const c4 = capacity << 2;
    let offset = capacity << 4;
    const numericValue = new Float64Array(buffer, 0, capacity);
    const spans = new BigUint64Array(buffer, capacity << 3, capacity);
    const spans32 = new Uint32Array(buffer, capacity << 3, capacity << 1);
    const parents = new Uint32Array(buffer, offset, capacity);
    const nextSibling = new Uint32Array(buffer, (offset += c4), capacity);
    const previousSibling = new Uint32Array(buffer, (offset += c4), capacity);
    const firstToken = new Uint32Array(buffer, (offset += c4), capacity);
    const lastToken = new Uint32Array(buffer, (offset += c4), capacity);
    const firstChild = new Uint32Array(buffer, (offset += c4), capacity);
    const lastChild = new Uint32Array(buffer, (offset += c4), capacity);
    const name = new Uint32Array(buffer, (offset += c4), capacity);
    const stringValue = new Uint32Array(buffer, (offset += c4), capacity);
    const unit = new Uint32Array(buffer, (offset += c4), capacity);
    const flags = new Uint32Array(buffer, (offset += c4), capacity);
    const sourceIds = new Uint32Array(buffer, (offset += c4), capacity);
    const dataTypes = new Uint8Array(buffer, (offset += c4), capacity);
    const colorType = new Uint8Array(buffer, offset + capacity, capacity);
    return {
        dataTypes,
        parents,
        nextSibling,
        previousSibling,
        firstToken,
        lastToken,
        firstChild,
        lastChild,
        name,
        stringValue,
        numericValue,
        unit,
        flags,
        colorType,
        spans,
        spans32,
        sourceIds,
    };
}
// the nesting rules of these nodes are not expanded
/**
 * the states of the nodes whose nesting rules are not expanded
 */
const skipStates = EnumAstNodeStatus.Invalid |
    EnumAstNodeStatus.Disallowed |
    EnumAstNodeStatus.Unknown |
    EnumAstNodeStatus.Unparsed |
    EnumAstNodeStatus.Malformed;
// stack of visitValues(), shared by the nested calls: each call uses the entries above its base. the entries are
// written by index and the array never shrinks
/**
 * the stack of {@link AstArena.visitValues}, shared by the nested calls
 */
const visitStack = [];
/**
 * the number of entries of {@link visitStack} in use
 */
let visitTop = 0;
/**
 * the settings of an arena that no parse allocated: the default mode
 */
const defaultParseSettings = Object.freeze({
    mode: ParseMode.DEFAULT,
    skip: 0,
    parseColor: true,
    features: Features.DEFAULT,
});
/**
 * Arena memory manager.
 *
 * The node data is stored column-wise in typed arrays allocated for the capacity of the arena ({@link getCapacity},
 * 62 bytes per node). The arena grows by doubling its capacity and never frees memory by itself: detached nodes keep
 * their memory and their ids stay valid. {@link release}, {@link compact}, {@link trim} and {@link compactStrings}
 * reclaim the memory, `compact()` and `trim()` renumber the nodes. See the Arena Memory guide (files/arena.md).
 */
class Arena {
    /**
     * interned strings: ranges of the sources, of the canonical text, of the pool, or strings. see `StringTable`
     */
    stringTable = new StringTable();
    /**
     * a hash whose name starts with an escaped digit was parsed: the id `#\\31 23` is the color `#123` in a declaration
     * @internal
     */
    hasEscapedHash = false;
    /**
     * the settings of the last parse that allocated nodes in the arena: {@link parseDeclarations} parses the
     * declarations with the same mode, the values are not parsed in a skip mode (see {@link ParseMode.WHITE_SPACE})
     */
    parseSettings = defaultParseSettings;
    /**
     * identity of the node ids, see {@link nodeEpoch}
     */
    nodeIdentity = {};
    /**
     * root node
     */
    root = 1;
    /**
     * last allocated node id. the next node is allocated with the id current + 1 (unless a recycled id is available).
     * 0 is never allocated: it means "no node"
     */
    current = 1;
    /**
     * node EnumToken type array
     */
    dataTypes;
    /**
     * parent node id array
     */
    parents;
    /**
     * next sibling node id array
     */
    nextSibling;
    /**
     * previous sibling node id array
     */
    previousSibling;
    /**
     * first token node id array
     */
    firstToken;
    /**
     * last token node id array
     */
    lastToken;
    /**
     * first child node id array
     */
    firstChild;
    /**
     * last child node id array
     */
    lastChild;
    /**
     * node name string interner id array. used to store (node as AstRule | AstDeclaration | AstKeyframesAtRule).nam and (node as AstRule | AstKeyframesRule).sel
     */
    name;
    /**
     * node string value index array.
     */
    stringValue;
    /**
     * node numeric value array. previously used as (node as NumberToken | DimensionToken).val
     */
    numericValue;
    /**
     * node unit string interner id array. previously used as (node as DimensionToken).unit
     */
    unit;
    /**
     * node flags
     */
    flags;
    /**
     * color type. previously use as (node as ColorToken).kin
     */
    colorType;
    /**
     * token spans: 32 bits for the start position, 32 bits for the end position, in a single 64-bit integer. the source
     * is stored in {@link sourceIds}
     */
    spans;
    /**
     * the index of the source of each node, in {@link sources}: 32 bits, an arena holds any number of sources
     */
    sourceIds;
    /**
     * the validation errors of the nodes, see {@link getErrors} and {@link setErrors}
     *
     * @internal
     */
    errorTable = new ErrorTable();
    /**
     * the validation traces of the declarations, null when no declaration was traced (see `Features.TRACE_VALIDATION`).
     * the declarations that have the same value share their trace: its tokens are referenced by position, see
     * {@link getTrace}
     */
    traces = null;
    /**
     * head of the list of recycled node ids. the list is linked through the `nextSibling` column, see {@link recycle}
     */
    freeList = 0;
    /**
     * the fingerprints of the declarations while the visitors of a parse run, see `snapshotDeclarations()`: a
     * declaration that is recycled is removed from them
     *
     * @internal
     */
    declarationSnapshot = null;
    /**
     * number of nodes the columns can hold: the length of the columns. the length of a typed array is a getter,
     * allocate() reads the capacity of the arena for each node
     */
    capacity = 0;
    /**
     * 32 bits view of the spans: the low word holds the end position, the high word holds the start position
     */
    spans32;
    /**
     * create an empty arena
     * @param size initial number of nodes the columns can hold. the columns grow when they are full
     */
    constructor(size = 4096) {
        const columns = createColumns(size);
        this.dataTypes = columns.dataTypes;
        this.capacity = size;
        this.parents = columns.parents;
        this.nextSibling = columns.nextSibling;
        this.previousSibling = columns.previousSibling;
        this.lastToken = columns.lastToken;
        this.firstToken = columns.firstToken;
        this.firstChild = columns.firstChild;
        this.lastChild = columns.lastChild;
        this.name = columns.name;
        this.stringValue = columns.stringValue;
        this.numericValue = columns.numericValue;
        this.unit = columns.unit;
        this.flags = columns.flags;
        this.colorType = columns.colorType;
        this.spans = columns.spans;
        this.spans32 = columns.spans32;
        this.sourceIds = columns.sourceIds;
        this.dataTypes[this.root] = EnumToken.StyleSheetNodeType;
    }
    /**
     * use the columns of another buffer
     * @param columns
     */
    setColumns(columns) {
        this.dataTypes = columns.dataTypes;
        this.capacity = columns.dataTypes.length;
        this.parents = columns.parents;
        this.nextSibling = columns.nextSibling;
        this.previousSibling = columns.previousSibling;
        this.lastToken = columns.lastToken;
        this.firstToken = columns.firstToken;
        this.firstChild = columns.firstChild;
        this.lastChild = columns.lastChild;
        this.name = columns.name;
        this.stringValue = columns.stringValue;
        this.numericValue = columns.numericValue;
        this.unit = columns.unit;
        this.flags = columns.flags;
        this.colorType = columns.colorType;
        this.spans = columns.spans;
        this.spans32 = columns.spans32;
        this.sourceIds = columns.sourceIds;
    }
    /**
     * true when the column buffers have been transferred to another thread: the arena can no longer be used
     */
    get transferred() {
        return this.dataTypes.length === 0 && this.current > 0;
    }
    /**
     * Export the arena as a structured-cloneable object and the list of its column buffers, to send an arena
     * to a worker (or back to the main thread) without copying the node data.
     *
     * The properties (strings, errors, ...) are cloned by `postMessage()`, the column buffers and the buffers of the
     * code units of the sources are moved when they are passed as the transfer list: the source arena must not be used
     * afterwards (its columns are detached).
     * The buffers are copied instead when the transfer list is omitted.
     *
     * ```ts
     * // main thread
     * const [properties, transferables] = AstArena.toTransferableArenaObject(result.arena);
     *
     * worker.postMessage({ ast: result.ast, properties, transferables }, transferables);
     *
     * // worker
     * const { ast, properties, transferables } = event.data;
     * const arena = AstArena.fromTransferableArenaObjects(properties, transferables);
     * ```
     *
     * @param arena
     * @returns the arena properties and the column buffers, see {@link ArenaProperties} and {@link ArenaTransferables}
     */
    static toTransferableArenaObject(arena) {
        const properties = arena.exportProperties();
        // the buffers of the code units of the sources follow the buffer of the columns: they are transferred too
        return [properties, [...arena.exportTransferables(), ...sourceBuffers(properties.strings)]];
    }
    /**
     * Create an arena from the objects produced by {@link Arena.toTransferableArenaObject}. The column buffers are
     * used as is (zero copy): the typed arrays are views on the given buffers.
     *
     * @param properties arena properties
     * @param transferables column buffers
     * @returns an `Arena` or an `AstArena` depending on the class the method is called on
     */
    static fromTransferableArenaObjects(properties, transferables) {
        const arena = new this(0);
        arena.importProperties(properties, transferables);
        return arena;
    }
    /**
     * Allocate a node or a token: a released id is reused, the columns grow when the arena is full. Returns the new id
     */
    allocate() {
        let id = this.freeList;
        if (id !== 0) {
            // reuse a recycled node: its record is already zeroed, except the free list link
            this.freeList = this.nextSibling[id];
            this.nextSibling[id] = 0;
            return id;
        }
        id = ++this.current;
        if (id >= this.capacity) {
            this.resize(this.capacity * 2);
        }
        return id;
    }
    /**
     * recycle a detached leaf node (no parent, no children, no tokens) that is no longer referenced:
     * its id is reused by the next allocation. the record is zeroed, so a stale reference reads an empty node
     * @param id
     */
    recycle(id) {
        this.dataTypes[id] = 0;
        this.name[id] = 0;
        this.stringValue[id] = 0;
        this.numericValue[id] = 0;
        this.unit[id] = 0;
        this.flags[id] = 0;
        this.colorType[id] = 0;
        // the 32 bits view: no bigint
        this.spans32[id << 1] = 0;
        this.spans32[(id << 1) + 1] = 0;
        this.sourceIds[id] = 0;
        if (this.errorTable.size !== 0) {
            this.errorTable.delete(id);
        }
        if (this.traces !== null) {
            this.traces.delete(id);
        }
        // the node that reuses the id is a new node: it is not a declaration that a visitor altered
        for (let snapshot = this.declarationSnapshot; snapshot !== null; snapshot = snapshot.previous) {
            snapshot.fingerprints.delete(id);
        }
        this.nextSibling[id] = this.freeList;
        this.freeList = id;
    }
    /**
     * Interns a string and returns its unique ID. If the string has already been interned, it returns the existing ID.
     * The strings are looked up by the hash of their code units, see {@link internRange}
     * @param str
     * @returns
     */
    internString(str) {
        return this.stringTable.intern(str);
    }
    /**
     * Interns the string made of a range of code units and returns its unique ID. Same ID as {@link internString} for
     * the same content. The range is looked up by its hash and compared with the code units of the interned strings:
     * no string is created.
     *
     * - a range of a source (the code units read by the tokenizer): the source index and the offsets are stored, the
     *   text of the source is set with {@link setSourceText}
     * - `StringSource.Canonical`: a range of the canonical text (the spelling of the known units and function names)
     * - `StringSource.Pool`: the code units are copied (decoded escape sequences, ...)
     *
     * @param codes code units
     * @param start start offset of the range
     * @param end end offset of the range
     * @param source source index, `StringSource.Canonical` or `StringSource.Pool`
     */
    internRange(codes, start, end, source) {
        return this.stringTable.internRange(codes, start, end, source);
    }
    /**
     * store the range of a source as a raw string (see `ParseMode.WHITE_SPACE`): the range is trimmed when the string
     * is read, a render writes the trimmed range to its output. the string is not looked up: another id may have the
     * same text
     * @param source source index
     * @param start start offset of the range
     * @param end end offset of the range
     * @param kind the kind of range: `RAW_PRELUDE`, `RAW_VALUE` or `RAW_SELECTOR` (see `trimRange()`)
     * @internal
     */
    storeRaw(source, start, end, kind) {
        return this.stringTable.storeRaw(source, start, end, kind);
    }
    /**
     * true if a string is a raw string that is not read yet, see {@link storeRaw}
     * @param id
     * @internal
     */
    isRawString(id) {
        return this.stringTable.isRaw(id);
    }
    /**
     * write a raw string that is not read yet to a byte buffer: its range is trimmed to the buffer, the string is not
     * created. the buffer has room for {@link rawStringLength} bytes
     * @param id
     * @param target
     * @param offset
     * @param preserveLicense the license comments (`/*!`) are kept, the option of the parse by default
     * @param removeComments the comments are removed, the option of the parse by default
     * @returns the number of bytes, -1 when the string is not ascii
     * @internal
     */
    writeRawString(id, target, offset, preserveLicense, removeComments) {
        return this.stringTable.writeRaw(id, target, offset, preserveLicense, removeComments);
    }
    /**
     * the comments that the raw strings keep when they are read: the options of the parse (`preserveLicense`,
     * `removeComments`), see {@link storeRaw}
     * @param preserveLicense
     * @param removeComments
     * @internal
     */
    setRawComments(preserveLicense, removeComments) {
        this.stringTable.setRawComments(preserveLicense, removeComments);
    }
    /**
     * the length of the range of a raw string that is not read yet: the trimmed string is not longer
     * @param id
     * @internal
     */
    rawStringLength(id) {
        return this.stringTable.rawLength(id);
    }
    /**
     * intern a range of code units whose hash is known (`hashRange(codes, start, end)`), see {@link internRange}
     * @param codes code units
     * @param start start offset of the range
     * @param end end offset of the range
     * @param source source index, `StringSource.Canonical` or `StringSource.Pool`
     * @param hash the hash of the code units
     * @internal
     */
    internHashedRange(codes, start, end, source, hash) {
        return this.stringTable.internHashedRange(codes, start, end, source, hash);
    }
    /**
     * set the code units of a source: the strings interned from the source are ranges of the code units, see
     * {@link internRange}. the arena keeps them without a copy, they are the only copy of the css it keeps: they must not
     * change, the parser gives the arena a buffer that it owns
     * @param source source index
     * @param codes the bytes of an ascii or a utf-8 css, the utf-16 code units otherwise. a string is converted to code
     * units at the offsets of the string (its bytes when it is ascii, its utf-16 code units otherwise)
     * @param utf8 the positions of the non ascii characters of a utf-8 css, null otherwise
     */
    setSourceText(source, codes, utf8 = null) {
        if (typeof codes === "string") {
            this.stringTable.setText(source, stringCodeUnits(codes), null);
        }
        else {
            this.stringTable.setText(source, codes, utf8);
        }
    }
    /**
     * the utf-16 offset of an offset of a source: the offsets of the utf-8 sources are byte offsets
     * @param source source index (see {@link getSourceId})
     * @param offset
     */
    utf16Offset(source, offset) {
        return this.stringTable.utf16Offset(source, offset);
    }
    /**
     * the original text of a node or a token: the text of its source from the start to the end of its location, the
     * whitespace and the comments it contains included. null when the node has no location (a node created by a
     * visitor or by the minifier) or when the text of its source is not kept (an arena imported without its sources)
     *
     * ```ts
     * const { arena, ast } = parseSync(`.a { color : RED }`);
     *
     * arena.text(arena.getFirstChild(arena.getFirstChild(ast))); // 'color : RED'
     * ```
     *
     * the text of the stylesheet is its css. a stylesheet made of several inputs (a list of files) is located in the
     * first one: its text is the first input
     *
     * the text of a node is not its rendering: `render()` writes the node as it is now, normalized and minified
     * @param id node or token id
     */
    text(id) {
        if (id <= 0 || id >= this.dataTypes.length || !(this.flags[id] & EnumAstNodeStatus.HasLocation)) {
            return null;
        }
        const source = this.getSourceId(id);
        const typ = this.dataTypes[id];
        let start = this.getSpanStart(id);
        // the location of an at-rule starts with its name: the text starts with the `@`
        if ((typ === EnumToken.AtRuleNodeType ||
            typ === EnumToken.KeyframesAtRuleNodeType ||
            typ === EnumToken.AtRuleTokenType) &&
            start > 0 &&
            this.stringTable.sourceSlice(source, start - 1, start) === "@") {
            start--;
        }
        return this.stringTable.sourceSlice(source, start, this.getSpanEnd(id));
    }
    /**
     * code unit of the text of a source, NaN after its end. no string is created
     * @param source source index (see {@link getSourceId})
     * @param offset
     */
    sourceCodeAt(source, offset) {
        return this.stringTable.sourceCodeAt(source, offset);
    }
    /**
     * the code units of a source (the bytes of an ascii or a utf-8 css, the utf-16 code units otherwise), undefined
     * when the text of the source is not kept. they must not be changed
     * @param source source index (see {@link getSourceId})
     * @internal
     */
    sourceCodes(source) {
        return this.stringTable.sourceCodes(source);
    }
    /**
     * the positions of the non ascii characters of a utf-8 source, null when the source is not utf-8
     * @param source source index (see {@link getSourceId})
     * @internal
     */
    sourceUtf8(source) {
        return this.stringTable.sourceUtf8(source);
    }
    /**
     * the text of a range of a source, null when the text of the source is not kept
     * @param source source index (see {@link getSourceId})
     * @param start offset of the first character (a byte offset in a utf-8 source)
     * @param end offset after the last character
     * @internal
     */
    sourceText(source, start, end) {
        return this.stringTable.sourceSlice(source, start, end);
    }
    /**
     * does nothing: the code units of a source are its text, they are kept, see {@link setSourceText}
     * @param source source index
     * @deprecated the code units are no longer released after the parse
     */
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    releaseSourceCodes(source) { }
    /**
     * id of an interned string, -1 when the string is not interned
     * @param str
     */
    stringId(str) {
        return this.stringTable.lookup(str);
    }
    /**
     * length of an interned string. the string is not created
     * @param id
     */
    stringLength(id) {
        return this.stringTable.length(id);
    }
    /**
     * code unit of an interned string. the string is not created
     * @param id
     * @param index
     */
    stringCodeAt(id, index) {
        return this.stringTable.codeAt(id, index);
    }
    /**
     * index of the first occurrence of a code unit in an interned string, -1 when it is not found. the string is not
     * created
     * @param id
     * @param code
     */
    stringIndexOf(id, code) {
        return this.stringTable.indexOfCode(id, code);
    }
    /**
     * true if an interned string equals a string. the interned string is not created: compare a name or a value with
     * this method instead of reading it (`arena.getName(node) == str` creates the string). with the N-API and
     * WebAssembly builds, the comparison reads views of the Rust memory and does not call Rust
     *
     * ```ts
     * // the name of a declaration is `arena.name[node]`, its value `arena.stringValue[node]`
     * const isColor = arena.stringEquals(arena.name[node], 'color');
     * ```
     *
     * @param id string id
     * @param str string to compare
     */
    stringEquals(id, str) {
        return this.stringTable.equals(id, str);
    }
    /**
     * true if an interned string equals a string, ignoring the case of the ascii letters. the interned string is not
     * created
     * @param id
     * @param str
     */
    stringEqualsIgnoreCase(id, str) {
        return this.stringTable.equalsIgnoreCase(id, str);
    }
    /**
     * true if an interned string starts with a string. the interned string is not created
     * @param id
     * @param str
     */
    stringStartsWith(id, str) {
        return this.stringTable.startsWith(id, str);
    }
    /**
     * id of the lowercase version of an interned string (like `toLowerCase()`). no string is created when the string
     * is ascii. the result is cached
     * @param id
     */
    lowerStringId(id) {
        return this.stringTable.lower(id);
    }
    /**
     * Id of a property or at-rule name whose escape sequences are decoded: `c\\6flor` is `color`. The case is kept. The
     * id itself when the name has no escape sequence
     * @param id string id
     */
    normalizeNameId(id) {
        return this.stringTable.normalizeName(id);
    }
    /**
     * Id of the canonical spelling of an at-rule name, without `@`: the escape sequences are decoded, and a known
     * at-rule is matched ignoring the case: `MEDIA` and `m\\65 dia` are `media`. The case of an unknown at-rule is kept
     * @param id string id
     */
    atRuleNameId(id) {
        return this.stringTable.atRuleName(id);
    }
    /**
     * copy an interned string to a byte buffer when it is ascii (UTF-8 encoding). the string is not created
     * @param id
     * @param target
     * @param offset offset in the target. the target has room for the string ({@link stringLength})
     * @returns the number of bytes, -1 when the string is not ascii
     */
    copyStringAscii(id, target, offset) {
        return this.stringTable.copyAscii(id, target, offset);
    }
    /**
     * a boolean property of an interned string, computed once per string id: the string is read once
     * @param id
     * @param flag
     * @param compute computes the property from the string
     * @ignore
     */
    stringFlag(id, flag, compute) {
        return this.stringTable.flag(id, flag, compute);
    }
    /**
     * a boolean property of an interned string, computed once per string id from the id (see {@link stringCodeAt})
     * @param id
     * @param flag
     * @param compute computes the property from the string id
     * @ignore
     */
    stringFlagId(id, flag, compute) {
        return this.stringTable.flagId(id, flag, compute);
    }
    /**
     * a value derived from an interned string, computed once per string id
     * @param id
     * @param slot
     * @param compute computes the value from the string id
     * @ignore
     */
    stringDerived(id, slot, compute) {
        return this.stringTable.derived(id, slot, compute);
    }
    /**
     * copy the code units of an interned string to a buffer. the string is not created
     * @param id
     * @param target the target has room for the string ({@link stringLength})
     * @param offset
     * @returns the number of code units
     */
    copyString(id, target, offset) {
        return this.stringTable.copy(id, target, offset);
    }
    /**
     * append an interned string to a builder. the string is not created
     * @param builder
     * @param id
     */
    appendString(builder, id) {
        return builder.appendId(this.stringTable, id);
    }
    /**
     * intern the string built by a builder: no string is created
     * @param builder
     */
    internBuilder(builder) {
        return builder.intern(this.stringTable);
    }
    /**
     * identity of the string ids: a new object when the strings are renumbered ({@link compact},
     * {@link compactStrings}). the caches keyed by string ids use it as a key
     */
    get stringEpoch() {
        return this.stringTable.epoch;
    }
    /**
     * identity of the node ids: a new object when the nodes are renumbered ({@link compact}, an import of exported
     * columns). the caches that hold node ids (detached template tokens) use it as a key
     */
    get nodeEpoch() {
        return this.nodeIdentity;
    }
    /**
     * Type of a node or a token, see {@link EnumToken}
     *
     * @param id
     */
    getType(id) {
        return this.dataTypes[id];
    }
    /**
     * type of node or a token. null when the id is null
     * @param id
     */
    typeOf(id) {
        return id == null ? null : this.dataTypes[id];
    }
    /**
     * Set the type of a node or a token, see {@link EnumToken}
     *
     * @param id
     * @param type
     */
    setType(id, type) {
        this.dataTypes[id] = type;
        // the token is rendered from its value, see EnumAstNodeStatus.SourceText
        this.flags[id] &= ~EnumAstNodeStatus.SourceText;
    }
    /**
     * Set the name of a node or a token: `nameId` is a string table id, see {@link AstArena.internString}
     *
     * @param id
     * @param nameId
     */
    setName(id, nameId) {
        this.name[id] = nameId;
        // the token is rendered from its value, see EnumAstNodeStatus.SourceText
        this.flags[id] &= ~EnumAstNodeStatus.SourceText;
    }
    /**
     * Name of a node or a token: the name of an at-rule, a declaration, a function, ...
     *
     * @param id
     */
    getName(id) {
        return this.resolveString(this.name[id]) ?? null;
    }
    /**
     * Set the value of a node or a token: `valueId` is a string table id, see {@link AstArena.internString}
     *
     * @param id
     * @param valueId
     */
    setValue(id, valueId) {
        this.stringValue[id] = valueId;
        // the token is rendered from its value, see EnumAstNodeStatus.SourceText
        this.flags[id] &= ~EnumAstNodeStatus.SourceText;
    }
    /**
     * Value of a node or a token: the value of an identifier, a string, a hash, ...
     *
     * @param id
     */
    getValue(id) {
        return this.resolveString(this.stringValue[id]) ?? null;
    }
    /**
     * Set the numeric value of a token
     *
     * @param id
     * @param numericValue
     */
    setNumericValue(id, numericValue) {
        this.numericValue[id] = numericValue;
        // the token is rendered from its value, see EnumAstNodeStatus.SourceText
        this.flags[id] &= ~EnumAstNodeStatus.SourceText;
    }
    /**
     * Set the unit of a dimension token: `unit` is a string table id
     *
     * @param id
     * @param unit
     */
    setUnit(id, unit) {
        this.unit[id] = unit;
        // the token is rendered from its value, see EnumAstNodeStatus.SourceText
        this.flags[id] &= ~EnumAstNodeStatus.SourceText;
    }
    /**
     * Unit of a dimension token
     *
     * @param id
     */
    getUnit(id) {
        return this.resolveString(this.unit[id]) ?? null;
    }
    /**
     * Numeric value of a token: number, dimension, percentage, ...
     *
     * @param id
     */
    getNumericValue(id) {
        return this.numericValue[id];
    }
    /**
     * Set the parent id of a node. The node is not moved: use {@link AstArena.appendChild} or {@link
     * AstArena.insertBefore} to move it
     *
     * @param id
     * @param parentId
     */
    setParent(id, parentId) {
        this.parents[id] = parentId;
    }
    /**
     * first child of a node. 0 when the node has no children
     * @param id
     */
    getFirstChild(id) {
        return this.firstChild[id];
    }
    /**
     * next sibling of a node or of a token. 0 for the last node / token of the list
     * @param id
     */
    getNextSibling(id) {
        return this.nextSibling[id];
    }
    /**
     * previous sibling of a node or of a token. 0 for the first node / token of the list
     * @param id
     */
    getPreviousSibling(id) {
        return this.previousSibling[id];
    }
    /**
     * first token of the token list of a node or of a token (declaration value, selector / prelude tokens, function
     * arguments). 0 when the list is empty
     * @param id
     */
    getFirstToken(id) {
        return this.firstToken[id];
    }
    /**
     * last token of the token list of a node or of a token. 0 when the list is empty
     * @param id
     */
    getLastToken(id) {
        return this.lastToken[id];
    }
    /**
     * number of nodes the columns can hold before the arena grows. see {@link getLastId} for the last allocated id
     */
    getCapacity() {
        return this.dataTypes.length;
    }
    /**
     * last allocated node id. the ids of the arena are in the range 1 ... getLastId(), the detached nodes included
     */
    getLastId() {
        return this.current;
    }
    /**
     * number of interned strings
     */
    getStringCount() {
        return this.stringTable.count;
    }
    /**
     * replace the first child
     * @param id
     * @param firstChildId
     */
    setFirstChild(id, firstChildId) {
        const firstChild = this.firstChild[id];
        if (firstChild === firstChildId) {
            return;
        }
        this.detach(firstChildId);
        if (firstChild !== 0) {
            this.#insertBefore(id, firstChild, firstChildId);
            this.detach(firstChild);
        }
        else {
            // inlined: this.appendChildren(id, firstChildId)
            this.appendChildList(id, [firstChildId]);
        }
    }
    /**
     * Last child of a node. 0 when the node has no children
     *
     * @param id
     */
    getLastChild(id) {
        return this.lastChild[id];
    }
    /**
     * replace the last child
     * @param id
     * @param lastChildId
     */
    setLastChild(id, lastChildId) {
        const lastChild = this.lastChild[id];
        if (lastChild === lastChildId) {
            return;
        }
        this.detach(lastChildId);
        if (lastChild !== 0) {
            this.detach(lastChild);
        }
        // inlined: this.appendChildren(id, lastChildId)
        this.appendChildList(id, [lastChildId]);
    }
    /**
     * insert a node after another one
     * @param id
     * @param nextSiblingId
     */
    setNextSibling(id, nextSiblingId) {
        if (id === nextSiblingId) {
            return;
        }
        this.detach(nextSiblingId);
        const parent = this.parents[id];
        const next = this.nextSibling[id];
        this.nextSibling[nextSiblingId] = next;
        this.previousSibling[nextSiblingId] = id;
        this.nextSibling[id] = nextSiblingId;
        this.parents[nextSiblingId] = parent;
        if (next !== 0) {
            this.previousSibling[next] = nextSiblingId;
        }
        else if (this.lastChild[parent] === id) {
            this.lastChild[parent] = nextSiblingId;
        }
        else if (this.lastToken[parent] === id) {
            this.lastToken[parent] = nextSiblingId;
        }
    }
    /**
     * insert a node before another one
     * @param id
     * @param previousSiblingId
     */
    setPreviousSibling(id, previousSiblingId) {
        if (id === previousSiblingId) {
            return;
        }
        this.detach(previousSiblingId);
        this.#insertBefore(this.parents[id], id, previousSiblingId);
    }
    /**
     * replace the first token
     * @param id
     * @param firstTokenId
     */
    setFirstToken(id, firstTokenId) {
        const firstToken = this.firstToken[id];
        if (firstToken === firstTokenId) {
            return;
        }
        this.detach(firstTokenId);
        if (firstToken !== 0) {
            this.#insertBefore(id, firstToken, firstTokenId);
            this.detach(firstToken);
        }
        else {
            // inlined: this.appendTokens(id, firstTokenId)
            this.appendTokenList(id, [firstTokenId]);
        }
    }
    /**
     * Set the color type of a color token, see {@link ColorType}
     *
     * @param id
     * @param colorType
     */
    setColorType(id, colorType) {
        this.colorType[id] = colorType;
        // the token is rendered from its value, see EnumAstNodeStatus.SourceText
        this.flags[id] &= ~EnumAstNodeStatus.SourceText;
    }
    /**
     * Color type of a color token, see {@link ColorType}
     *
     * @param id
     */
    getColorType(id) {
        return this.colorType[id];
    }
    /**
     * Replace the flags of a node, see {@link EnumAstNodeStatus}
     *
     * @param id
     * @param flags
     */
    setFlags(id, flags) {
        this.flags[id] = flags;
    }
    /**
     * Flags of a node, see {@link EnumAstNodeStatus}
     *
     * @param id
     */
    getFlags(id) {
        return this.flags[id];
    }
    /**
     * `true` when a node has all the given flags, see {@link EnumAstNodeStatus}
     *
     * @param id
     * @param flag
     */
    hasFlags(id, flag) {
        return (this.flags[id] & flag) === flag;
    }
    /**
     * The child of a node at a position (0 based). null when the position is out of range
     *
     * @param id
     * @param index
     */
    getChildAt(id, index) {
        let child = this.firstChild[id];
        while (index > 0 && child !== 0) {
            child = this.nextSibling[child];
            index--;
        }
        return child === 0 ? null : child;
    }
    /**
     * token at the given position of the token list
     * @param id
     * @param index
     */
    getTokenAt(id, index) {
        let token = this.firstToken[id];
        while (index > 0 && token !== 0) {
            token = this.nextSibling[token];
            index--;
        }
        return token === 0 ? null : token;
    }
    /**
     * replace the child at the given index. the node is appended when the index is out of range
     * @param id
     * @param index
     * @param child
     */
    setChildAt(id, index, child) {
        const current = this.getChildAt(id, index);
        if (current === child) {
            return;
        }
        this.detach(child);
        if (current == null) {
            // inlined: this.appendChildren(id, child)
            this.appendChildList(id, [child]);
            return;
        }
        this.#insertBefore(id, current, child);
        this.detach(current);
    }
    /**
     * list node holding the tokens of a structured token field. created when missing
     * @param id
     * @param field
     */
    fieldList(id, field) {
        let child = this.firstChild[id];
        let index = 0;
        while (index < field) {
            if (child === 0) {
                break;
            }
            child = this.nextSibling[child];
            index++;
        }
        if (child !== 0) {
            return child;
        }
        // create the missing slots
        let count = this.childCount(id);
        while (count <= field) {
            child = this.allocate();
            this.dataTypes[child] = EnumToken.ListTokenType;
            // inlined: this.appendChildren(id, child)
            this.appendChildList(id, [child]);
            count++;
        }
        return child;
    }
    /**
     * true if the field exists and is not empty
     * @param id
     * @param field
     */
    hasField(id, field) {
        const list = this.getChildAt(id, field);
        return list != null && this.firstToken[list] !== 0;
    }
    /**
     * first token of a structured token field (single token fields: `l` and `r` of binary expressions, `op`, ...)
     * @param id
     * @param field
     */
    field(id, field) {
        const list = this.getChildAt(id, field);
        return list == null ? 0 : this.firstToken[list];
    }
    /**
     * tokens of a structured token field
     * @param id
     * @param field
     */
    fieldTokens(id, field) {
        const list = this.getChildAt(id, field);
        return list == null ? [] : this.tokens(list);
    }
    // ---- structured token fields ---------------------------------------------------------
    /**
     * set the tokens of a structured token field
     * @param id
     * @param field
     * @param tokens
     */
    setField(id, field, ...tokens) {
        this.setTokenList(this.fieldList(id, field), tokens);
    }
    /**
     * append tokens to a structured token field
     * @param id
     * @param field
     * @param tokens
     */
    appendField(id, field, ...tokens) {
        this.appendTokenList(this.fieldList(id, field), tokens);
    }
    /**
     * Replace the tokens of the left hand side of a structured token
     *
     * @param id
     * @param children
     */
    setLeft(id, ...children) {
        // inlined: this.setField(id, TokenField.L, ...children)
        this.setTokenList(this.fieldList(id, TokenField.L), children);
    }
    /**
     * Tokens of the left hand side of a structured token (numerator of a fraction, ...). null when it is not set
     *
     * @param id
     */
    getLeft(id) {
        return this.getChildAt(id, TokenField.L) == null ? null : this.fieldTokens(id, TokenField.L);
    }
    /**
     * Replace the tokens of the right hand side of a structured token. null removes them
     *
     * @param id the structured token
     * @param rightId the tokens, or null
     */
    setRight(id, ...rightId) {
        // inlined: this.setField(id, TokenField.R, ...(rightId == null || rightId[0] == null ? [] : (rightId as number[])))
        this.setTokenList(this.fieldList(id, TokenField.R), rightId == null || rightId[0] == null ? [] : rightId);
    }
    /**
     * Tokens of the right hand side of a structured token (denominator of a fraction, ...). null when it is not set
     *
     * @param id
     */
    getRight(id) {
        return this.getChildAt(id, TokenField.R) == null ? null : this.fieldTokens(id, TokenField.R);
    }
    /**
     * Set the operator token of a structured token
     *
     * @param id
     * @param opId
     */
    setOp(id, opId) {
        // inlined: this.setField(id, TokenField.Op, opId)
        this.setTokenList(this.fieldList(id, TokenField.Op), [opId]);
    }
    /**
     * Operator token of a structured token: the operator of a binary expression, ...
     *
     * @param id
     */
    getOp(id) {
        return this.field(id, TokenField.Op);
    }
    /**
     * Set the second operator token of a structured token: the second operator of a media range query
     *
     * @param id
     * @param op2Id
     */
    setOp2(id, op2Id) {
        // inlined: this.setField(id, TokenField.Op2, op2Id)
        this.setTokenList(this.fieldList(id, TokenField.Op2), [op2Id]);
    }
    /**
     * Second operator token of a structured token: the second operator of a media range query
     *
     * @param id
     */
    getOp2(id) {
        return this.field(id, TokenField.Op2);
    }
    /**
     * Set the location of a node or a token: the id of its source file and its start and end offsets
     *
     * @param id
     * @param sourceId
     * @param start
     * @param end
     */
    setSpan(id, sourceId, start, end) {
        this.sourceIds[id] = sourceId >>> 0;
        if (littleEndian) {
            const index = id << 1;
            this.spans32[index] = end >>> 0;
            this.spans32[index + 1] = start >>> 0;
            return;
        }
        this.spans[id] = (BigInt(start >>> 0) << 32n) | BigInt(end >>> 0);
    }
    /**
     * copy the packed location of a node
     * @param target
     * @param source
     */
    copySpan(target, source) {
        const t = target << 1;
        const s = source << 1;
        this.spans32[t] = this.spans32[s];
        this.spans32[t + 1] = this.spans32[s + 1];
        this.sourceIds[target] = this.sourceIds[source];
    }
    /**
     * Id of the source file of a node or a token, see {@link getSpanStart} and {@link getSpanEnd}
     *
     * @param id
     */
    getSourceId(id) {
        return this.sourceIds[id];
    }
    /**
     * Start offset of a node or a token in its source file
     *
     * @param id
     */
    getSpanStart(id) {
        if (littleEndian) {
            return this.spans32[(id << 1) + 1];
        }
        return Number(this.spans[id] >> 32n);
    }
    // ---- spans ---------------------------------------------------------------------
    /**
     * Set the start offset of a node or a token in its source file
     *
     * @param id
     * @param start
     */
    setSpandStart(id, start) {
        this.setSpan(id, this.getSourceId(id), start, this.getSpanEnd(id));
    }
    /**
     * End offset of a node or a token in its source file
     *
     * @param id
     */
    getSpanEnd(id) {
        if (littleEndian) {
            return this.spans32[id << 1];
        }
        return Number(this.spans[id] & 0xffffffffn);
    }
    /**
     * Set the end offset of a node or a token in its source file
     *
     * @param id
     * @param end
     */
    setSpanEnd(id, end) {
        this.setSpan(id, this.getSourceId(id), this.getSpanStart(id), end);
    }
    /**
     * Parent of a node. 0 when the node has no parent
     *
     * @param id
     */
    getParent(id) {
        return this.parents[id];
    }
    /**
     * The string of a string table id. The string is created the first time it is read
     *
     * @param id
     */
    resolveString(id) {
        const str = this.stringTable.cache[id];
        // the string is created the first time it is read
        return str !== undefined ? str : this.stringTable.get(id);
    }
    /**
     * detach a node from its parent
     * @param id
     */
    detach(id) {
        if (id === 0 || this.parents[id] === 0) {
            return;
        }
        const parent = this.parents[id];
        const next = this.nextSibling[id];
        const previous = this.previousSibling[id];
        if (previous !== 0) {
            this.nextSibling[previous] = next;
        }
        else if (this.firstChild[parent] === id) {
            this.firstChild[parent] = next;
        }
        else if (this.firstToken[parent] === id) {
            this.firstToken[parent] = next;
        }
        if (next !== 0) {
            this.previousSibling[next] = previous;
        }
        else if (this.lastChild[parent] === id) {
            this.lastChild[parent] = previous;
        }
        else if (this.lastToken[parent] === id) {
            this.lastToken[parent] = previous;
        }
        this.nextSibling[id] = 0;
        this.previousSibling[id] = 0;
        this.parents[id] = 0;
    }
    /**
     * Walk the ast nodes: the node and its descendants, in document order. The iterator returns node ids (and value
     * tokens when `attributes` is set). The children of a node are read when the next node is requested: the current
     * node can be modified or detached by the caller.
     *
     * ```ts
     * import {EnumToken, transform, WalkerOptionEnum} from '@tbela99/css-parser';
     * import type {AstArena} from '@tbela99/css-parser';
     *
     * const css = `html { margin: 0 } .a { color: red }`;
     *
     * const result = await transform(css);
     * const arena = result.arena;
     *
     * for (const node of arena.walk(result.ast)) {
     *
     *     console.log(EnumToken[arena.getType(node)], arena.getParent(node));
     * }
     *
     * // the filter controls the walk, see WalkerOptionEnum
     * function filter(arena: AstArena, node: number) {
     *
     *     if (arena.getType(node) == EnumToken.RuleNodeType && arena.getSelector(node).includes('html')) {
     *
     *         // skip the children of the current node
     *         return WalkerOptionEnum.IgnoreChildren;
     *     }
     * }
     *
     * for (const node of arena.walk(result.ast, filter)) {
     *
     *     console.log(EnumToken[arena.getType(node)]);
     * }
     * ```
     *
     * @param node initial node id (or value token)
     * @param filter filter function or walker options
     * @param reverse walk in reverse order
     */
    walk(node, filter, reverse) {
        return new NodeWalker(this, node, filter, reverse);
    }
    /**
     * Walk value tokens and their descendants (function arguments, structured token fields, ...), in document
     * order. The iterator returns token ids. The children of a token are read when the next token is requested: the
     * current token can be modified or replaced by the caller.
     *
     * ```ts
     * import {EnumToken, transform} from '@tbela99/css-parser';
     *
     * const css = `
     * body { color:    color(from var(--base-color) display-p3 r calc(g + 0.24) calc(b + 0.15)); }
     * `;
     *
     * const result = await transform(css);
     * const arena = result.arena;
     * const declaration = arena.getFirstChild(arena.getFirstChild(result.ast));
     *
     * // walk the value tokens of the declaration in reverse order
     * for (const value of arena.walkValues(declaration, null, true)) {
     *
     *     console.log([EnumToken[arena.getType(value)], arena.getValue(value)]);
     * }
     * ```
     *
     * @param tokens token ids, or a node / token id: its value tokens are walked
     * @param filter filter function, called with the arena, the token id and the event, or filter options
     * @param reverse walk in reverse order
     */
    walkValues(tokens, filter, reverse) {
        return new ValueWalker(this, tokens, filter, reverse);
    }
    /**
     * call the visitor for the tokens and their children, in the order of {@link walkValues} (the children of a
     * token are read after the visitor returns). no iterator or stack is created: use it when the visitor is not a
     * closure
     * @param tokens
     * @param visitor
     * @internal
     */
    visitValues(tokens, visitor) {
        const stack = visitStack;
        const base = visitTop;
        let top = base;
        for (let i = tokens.length - 1; i >= 0; i--) {
            stack[top++] = tokens[i];
        }
        try {
            while (top > base) {
                const value = stack[--top];
                // nested calls use the entries above top
                visitTop = top;
                visitor(this, value);
                // the children, in reverse order
                const first = top;
                let token = this.firstToken[value];
                while (token !== 0) {
                    stack[top++] = token;
                    token = this.nextSibling[token];
                }
                if ((this.flags[value] & EnumAstNodeStatus.HasChildren) === 0) {
                    let child = this.firstChild[value];
                    while (child !== 0) {
                        if (this.dataTypes[child] === EnumToken.ListTokenType) {
                            token = this.firstToken[child];
                            while (token !== 0) {
                                stack[top++] = token;
                                token = this.nextSibling[token];
                            }
                        }
                        else {
                            stack[top++] = child;
                        }
                        child = this.nextSibling[child];
                    }
                }
                for (let i = first, j = top - 1; i < j; i++, j--) {
                    const swap = stack[i];
                    stack[i] = stack[j];
                    stack[j] = swap;
                }
            }
        }
        finally {
            visitTop = base;
        }
    }
    /**
     * parent of a value token: the node or the token that owns the token list, or the structured token that owns the
     * field (the field list token is skipped). 0 when the token is detached
     * @param id
     */
    getValueParent(id) {
        const parent = this.parents[id];
        return parent !== 0 && this.dataTypes[parent] === EnumToken.ListTokenType ? this.parents[parent] : parent;
    }
    /**
     * node that owns a value token: the declaration, the rule or the at-rule. 0 when the token is detached
     * @param id
     */
    getValueOwner(id) {
        let parent = this.parents[id];
        while (parent !== 0 &&
            (this.flags[parent] & (EnumAstNodeStatus.HasChildren | EnumAstNodeStatus.HasValues)) === 0) {
            parent = this.parents[parent];
        }
        return parent;
    }
    /**
     * Search the ast subtree and return the first match, in document order
     *
     * ```ts
     * // find the first declaration which name is 'aspect-ratio'
     * import { EnumToken, transform } from "@tbela99/css-parser";
     *
     * const css = `.a { aspect-ratio: 1; width: 30px }`;
     *
     * const result = await transform(css);
     * const arena = result.arena;
     *
     * // stringEquals() compares the code units of the name: no string is created
 * const node = arena.find(result.ast, (arena, node) =>
     *     arena.getType(node) == EnumToken.DeclarationNodeType && arena.stringEquals(arena.name[node], 'aspect-ratio'));
     *
     * console.log(node == null ? null : arena.toObject(node));
     * ```
     *
     * @param node node id
     * @param matcher called with the arena and the node id
     * @returns the node id or null
     */
    find(node, matcher) {
        const walker = new NodeWalker(this, node);
        for (let r = walker.next(); !r.done; r = walker.next()) {
            if (matcher(this, r.value)) {
                walker.return();
                return r.value;
            }
        }
        return null;
    }
    /**
     * Search the ast subtree and return all matches, in document order
     *
     * @param node node id
     * @param matcher called with the arena and the node id
     */
    findAll(node, matcher) {
        const result = [];
        const walker = new NodeWalker(this, node);
        for (let r = walker.next(); !r.done; r = walker.next()) {
            if (matcher(this, r.value)) {
                result.push(r.value);
            }
        }
        return result;
    }
    /**
     * Search the ast subtree in reverse order and return the first match (the last node in document order)
     *
     * @param node node id
     * @param matcher called with the arena and the node id
     */
    findLast(node, matcher) {
        const walker = new NodeWalker(this, node, null, true);
        for (let r = walker.next(); !r.done; r = walker.next()) {
            if (matcher(this, r.value)) {
                walker.return();
                return r.value;
            }
        }
        return null;
    }
    /**
     * Search the value tokens of the ast subtree and return the first match: the node that owns the token and the
     * token
     *
     * ```ts
     * // find the first node which contains the length token '30px'
     * import { EnumToken, transform } from "@tbela99/css-parser";
     *
     * const css = `.a { aspect-ratio: 1; width: 30px }`;
     *
     * const result = await transform(css);
     * const {node, value} = result.arena.findByValue(result.ast, (arena, value) =>
     *     arena.getType(value) == EnumToken.LengthTokenType && arena.getNumericValue(value) == 30 && arena.getUnit(value) == 'px') ?? {};
     *
     * console.log(node, value); // the node id and the token id, or undefined
     * ```
     *
     * @param node node id
     * @param matcher called with the arena and the token id
     */
    findByValue(node, matcher) {
        const walker = new NodeWalker(this, node);
        for (let r = walker.next(); !r.done; r = walker.next()) {
            const current = r.value;
            if (this.firstToken[current] === 0) {
                continue;
            }
            const values = new ValueWalker(this, this.tokens(current));
            for (let v = values.next(); !v.done; v = values.next()) {
                if (matcher(this, v.value)) {
                    walker.return();
                    return { node: current, value: v.value };
                }
            }
        }
        return null;
    }
    /**
     * Search a token and its descendants, or the value tokens of a node and their descendants, and return the first
     * match
     *
     * @param node node or token id
     * @param matcher called with the arena and the token id
     * @returns the token id or null
     */
    findValue(node, matcher) {
        if (node == null || node === 0) {
            return null;
        }
        if ((this.flags[node] & (EnumAstNodeStatus.HasChildren | EnumAstNodeStatus.HasValues)) === 0) {
            // token: the token itself is tested first
            if (matcher(this, node)) {
                return node;
            }
        }
        // prelude tokens, declaration values or token children
        const values = new ValueWalker(this, node);
        for (let v = values.next(); !v.done; v = values.next()) {
            if (matcher(this, v.value)) {
                values.return();
                return v.value;
            }
        }
        return null;
    }
    /**
     * direct value tokens of a node or a token: the token list, then the tokens of the structured fields
     * and the child tokens (fractions, unary expressions)
     * @param id
     */
    subTokens(id) {
        const result = [];
        let token = this.firstToken[id];
        while (token !== 0) {
            result.push(token);
            token = this.nextSibling[token];
        }
        if (this.flags[id] & EnumAstNodeStatus.HasChildren) {
            // ast node: the children are nodes
            return result;
        }
        let child = this.firstChild[id];
        while (child !== 0) {
            if (this.dataTypes[child] === EnumToken.ListTokenType) {
                token = this.firstToken[child];
                while (token !== 0) {
                    result.push(token);
                    token = this.nextSibling[token];
                }
            }
            else {
                result.push(child);
            }
            child = this.nextSibling[child];
        }
        return result;
    }
    /**
     * The first child of a node for which the predicate returns `true`. null when there is none
     *
     * @param id
     * @param predicate
     */
    findChild(id, predicate) {
        let child = this.firstChild[id];
        while (child !== 0) {
            if (predicate(child)) {
                return child;
            }
            child = this.nextSibling[child];
        }
        return null;
    }
    /**
     * find a token in the token list
     * @param id
     * @param predicate called with the arena and the token id
     */
    findToken(id, predicate) {
        let token = this.firstToken[id];
        while (token !== 0) {
            if (predicate(this, token)) {
                return token;
            }
            token = this.nextSibling[token];
        }
        return null;
    }
    /**
     * the children of the parent of a node, the node included
     * @param id
     * @param filter called with the arena and the node id
     */
    siblings(id, filter) {
        let siblings = [];
        let child = this.firstChild[this.parents[id]];
        while (child !== 0) {
            if (filter == null || filter(this, child)) {
                siblings.push(child);
            }
            child = this.nextSibling[child];
        }
        return siblings;
    }
    /**
     * child node ids
     * @param id
     * @param filter called with the arena and the node id
     */
    children(id, filter) {
        let children = [];
        let child = this.firstChild[id];
        while (child !== 0) {
            if (filter != null && !filter(this, child)) {
                child = this.nextSibling[child];
                continue;
            }
            children.push(child);
            child = this.nextSibling[child];
        }
        return children;
    }
    /**
     * token ids of the token list: the declaration values, the selector / prelude tokens, the function arguments
     * @param id
     * @param filter called with the arena and the token id
     */
    tokens(id, filter) {
        let tokens = [];
        let token = this.firstToken[id];
        while (token !== 0) {
            if (filter != null && !filter(this, token)) {
                token = this.nextSibling[token];
                continue;
            }
            tokens.push(token);
            token = this.nextSibling[token];
        }
        return tokens;
    }
    /**
     * number of tokens in the token list
     * @param id
     */
    tokenCount(id) {
        let count = 0;
        let token = this.firstToken[id];
        while (token !== 0) {
            count++;
            token = this.nextSibling[token];
        }
        return count;
    }
    /**
     * Replace the children of a node
     *
     * @param id
     * @param children
     */
    setChildren(id, ...children) {
        this.setChildList(id, children);
    }
    /**
     * replace the children. same as {@link setChildren} with an array
     * @param id
     * @param children
     */
    setChildList(id, children) {
        let child = this.firstChild[id];
        while (child !== 0) {
            const next = this.nextSibling[child];
            this.nextSibling[child] = 0;
            this.previousSibling[child] = 0;
            this.parents[child] = 0;
            child = next;
        }
        this.firstChild[id] = 0;
        this.lastChild[id] = 0;
        this.appendChildList(id, children);
    }
    /**
     * Replace the tokens of a node or a token
     *
     * @param id
     * @param children
     */
    setTokens(id, ...children) {
        this.setTokenList(id, children);
    }
    /**
     * replace the token list. same as {@link setTokens} with an array
     * @param id
     * @param tokens
     */
    setTokenList(id, tokens) {
        let token = this.firstToken[id];
        while (token !== 0) {
            const next = this.nextSibling[token];
            this.nextSibling[token] = 0;
            this.previousSibling[token] = 0;
            this.parents[token] = 0;
            token = next;
        }
        this.firstToken[id] = 0;
        this.lastToken[id] = 0;
        this.appendTokenList(id, tokens);
    }
    /**
     * move the children of a node into another node, in order
     * @param from
     * @param to
     * @param before the children are inserted before this child of `to`. they are appended when 0
     */
    moveChildren(from, to, before = 0) {
        if (from === to) {
            return;
        }
        let child = this.firstChild[from];
        while (child !== 0) {
            const next = this.nextSibling[child];
            this.detach(child);
            if (before === 0) {
                this.appendChild(to, child);
            }
            else {
                this.#insertBefore(to, before, child);
            }
            child = next;
        }
    }
    /**
     * Append children to a node
     *
     * @param id
     * @param children
     */
    appendChildren(id, ...children) {
        this.appendChildList(id, children);
    }
    /**
     * append children. same as {@link appendChildren} with an array
     * @param id
     * @param children
     */
    appendChildList(id, children) {
        if (children.length === 0) {
            return;
        }
        let lastChild;
        for (let i = 0; i < children.length; i++) {
            const child = children[i];
            if (child === id || child === 0) {
                continue;
            }
            // the child may already be the last child: detach before reading the last child
            this.detach(child);
            lastChild = this.lastChild[id];
            if (lastChild === 0) {
                this.firstChild[id] = child;
            }
            else {
                this.nextSibling[lastChild] = child;
            }
            this.previousSibling[child] = lastChild;
            this.nextSibling[child] = 0;
            this.parents[child] = id;
            this.lastChild[id] = child;
        }
    }
    /**
     * Append tokens to a node or a token
     *
     * @param id
     * @param children
     */
    appendTokens(id, ...children) {
        this.appendTokenList(id, children);
    }
    /**
     * append a node that was just created (it has no parent and no siblings) to the children of a node: it is not
     * detached first, see {@link appendChildList}
     * @param id
     * @param child
     * @internal
     */
    appendNewChild(id, child) {
        const lastChild = this.lastChild[id];
        if (lastChild === 0) {
            this.firstChild[id] = child;
        }
        else {
            this.nextSibling[lastChild] = child;
        }
        this.previousSibling[child] = lastChild;
        // a recycled id may keep a sibling
        this.nextSibling[child] = 0;
        this.parents[child] = id;
        this.lastChild[id] = child;
    }
    /**
     * append a token that was just created (it has no parent and no siblings) to the tokens of a node: it is not
     * detached first, see {@link appendTokenList}
     * @param id
     * @param token
     * @internal
     */
    appendNewToken(id, token) {
        const lastToken = this.lastToken[id];
        if (lastToken === 0) {
            this.firstToken[id] = token;
        }
        else {
            this.nextSibling[lastToken] = token;
        }
        this.previousSibling[token] = lastToken;
        // a recycled id may keep a sibling
        this.nextSibling[token] = 0;
        this.parents[token] = id;
        this.lastToken[id] = token;
    }
    /**
     * append tokens. same as {@link appendTokens} with an array
     * @param id
     * @param children
     */
    appendTokenList(id, children) {
        if (children.length === 0) {
            return;
        }
        let lastToken;
        for (let i = 0; i < children.length; i++) {
            const token = children[i];
            if (token === id || token === 0) {
                continue;
            }
            // the token may already be the last token: detach before reading the last token
            this.detach(token);
            lastToken = this.lastToken[id];
            if (lastToken === 0) {
                this.firstToken[id] = token;
            }
            else {
                this.nextSibling[lastToken] = token;
            }
            this.previousSibling[token] = lastToken;
            this.nextSibling[token] = 0;
            this.parents[token] = id;
            this.lastToken[id] = token;
        }
    }
    /**
     * append a single child node. faster than appendChildren()
     * @param id
     * @param child
     */
    appendChild(id, child) {
        if (child === id || child === 0) {
            return;
        }
        if (this.parents[child] !== 0) {
            this.detach(child);
        }
        const lastChild = this.lastChild[id];
        if (lastChild === 0) {
            this.firstChild[id] = child;
        }
        else {
            this.nextSibling[lastChild] = child;
        }
        this.previousSibling[child] = lastChild;
        this.nextSibling[child] = 0;
        this.parents[child] = id;
        this.lastChild[id] = child;
    }
    /**
     * append a single token. faster than appendTokens()
     * @param id
     * @param token
     */
    appendToken(id, token) {
        if (token === id || token === 0) {
            return;
        }
        if (this.parents[token] !== 0) {
            this.detach(token);
        }
        const lastToken = this.lastToken[id];
        if (lastToken === 0) {
            this.firstToken[id] = token;
        }
        else {
            this.nextSibling[lastToken] = token;
        }
        this.previousSibling[token] = lastToken;
        this.nextSibling[token] = 0;
        this.parents[token] = id;
        this.lastToken[id] = token;
    }
    /**
     * prepend tokens to the token list
     * @param id
     * @param tokens
     */
    prependTokens(id, ...tokens) {
        const first = this.firstToken[id];
        if (first === 0) {
            this.appendTokenList(id, tokens);
            return;
        }
        for (const token of tokens) {
            if (token === id || token === 0) {
                continue;
            }
            this.setPreviousSibling(first, token);
        }
    }
    /**
     * Compare the name (`"nam"`) or the value (`"val"`) of a node with a string, ignoring the case. The string of the
     * node is not created
     *
     * @param node
     * @param key
     * @param string
     */
    equalsIgnoreCase(node, key, string) {
        // the string of the node is not created
        return this.stringTable.equalsIgnoreCase(key === "nam" ? this.name[node] : this.stringValue[node], string);
    }
    /**
     * `true` when the name (`"nam"`) or the value (`"val"`) of a node starts with a string. The string of the node is
     * not created
     *
     * @param node
     * @param key
     * @param string
     */
    startsWith(node, key, string) {
        // the string of the node is not created
        return this.stringTable.startsWith(key === "nam" ? this.name[node] : this.stringValue[node], string);
    }
    /**
     * Grow the columns of the arena so they hold `newSize` ids. The columns are never shrunk
     *
     * @param newSize
     */
    resize(newSize) {
        if (newSize <= this.dataTypes.length) {
            return;
        }
        const columns = createColumns(newSize);
        columns.dataTypes.set(this.dataTypes);
        columns.parents.set(this.parents);
        columns.nextSibling.set(this.nextSibling);
        columns.previousSibling.set(this.previousSibling);
        columns.firstToken.set(this.firstToken);
        columns.lastToken.set(this.lastToken);
        columns.firstChild.set(this.firstChild);
        columns.lastChild.set(this.lastChild);
        columns.name.set(this.name);
        columns.stringValue.set(this.stringValue);
        columns.numericValue.set(this.numericValue);
        columns.unit.set(this.unit);
        columns.flags.set(this.flags);
        columns.colorType.set(this.colorType);
        columns.spans.set(this.spans);
        columns.sourceIds.set(this.sourceIds);
        this.setColumns(columns);
    }
    /**
     * drop the interned strings that are no longer referenced by any node
     */
    compactStrings() {
        const used = new Uint8Array(this.stringTable.count);
        const size = this.current + 1;
        let count = 0;
        // the empty string is always kept
        used[0] = 1;
        for (let id = 1; id < size; id++) {
            used[this.name[id]] = 1;
            used[this.stringValue[id]] = 1;
            used[this.unit[id]] = 1;
        }
        for (let i = 0; i < used.length; i++) {
            count += used[i];
        }
        if (count === this.stringTable.count) {
            return;
        }
        // remap the string ids
        const mapping = this.stringTable.compact(used);
        for (let id = 1; id < size; id++) {
            this.name[id] = mapping[this.name[id]];
            this.stringValue[id] = mapping[this.stringValue[id]];
            this.unit[id] = mapping[this.unit[id]];
        }
    }
    /**
     * drop the nodes that are not reachable from the root and renumber the remaining nodes in document order.
     * the node ids change: ids obtained before the call (from visitors for instance) are no longer valid.
     * the unused strings are dropped too
     * @param errors error descriptions whose `node` is remapped
     * @returns mapping of the old ids to the new ids (0 when the node was dropped)
     */
    compact(errors) {
        const size = this.current + 1;
        const mapping = new Uint32Array(size);
        const order = new Uint32Array(size);
        const stack = [this.root];
        let next = 1;
        // document order: a node, its tokens then its children
        while (stack.length > 0) {
            const id = stack.pop();
            order[next] = id;
            mapping[id] = next++;
            for (let child = this.lastChild[id]; child !== 0; child = this.previousSibling[child]) {
                stack.push(child);
            }
            for (let token = this.lastToken[id]; token !== 0; token = this.previousSibling[token]) {
                stack.push(token);
            }
        }
        const capacity = next + Math.max(64, next >> 5);
        const columns = createColumns(capacity);
        const { dataTypes, parents, nextSibling, previousSibling, firstToken, lastToken, firstChild, lastChild } = columns;
        const { name, stringValue, numericValue, unit, flags, colorType, spans32, sourceIds } = columns;
        const used = new Uint8Array(this.stringTable.count);
        // the empty string is always kept
        used[0] = 1;
        for (let target = 1; target < next; target++) {
            const id = order[target];
            dataTypes[target] = this.dataTypes[id];
            parents[target] = mapping[this.parents[id]];
            nextSibling[target] = mapping[this.nextSibling[id]];
            previousSibling[target] = mapping[this.previousSibling[id]];
            firstToken[target] = mapping[this.firstToken[id]];
            lastToken[target] = mapping[this.lastToken[id]];
            firstChild[target] = mapping[this.firstChild[id]];
            lastChild[target] = mapping[this.lastChild[id]];
            name[target] = this.name[id];
            stringValue[target] = this.stringValue[id];
            numericValue[target] = this.numericValue[id];
            unit[target] = this.unit[id];
            flags[target] = this.flags[id];
            colorType[target] = this.colorType[id];
            spans32[target << 1] = this.spans32[id << 1];
            spans32[(target << 1) + 1] = this.spans32[(id << 1) + 1];
            sourceIds[target] = this.sourceIds[id];
            used[name[target]] = 1;
            used[stringValue[target]] = 1;
            used[unit[target]] = 1;
        }
        // the errors of the dropped nodes are removed, the nodes of the errors are renumbered
        this.errorTable.remap(mapping);
        this.errorTable.markStrings(used);
        // drop the unused strings
        let count = 0;
        for (let i = 0; i < used.length; i++) {
            count += used[i];
        }
        if (count < this.stringTable.count) {
            const stringMapping = this.stringTable.compact(used);
            for (let id = 1; id < next; id++) {
                name[id] = stringMapping[name[id]];
                stringValue[id] = stringMapping[stringValue[id]];
                unit[id] = stringMapping[unit[id]];
            }
            this.errorTable.remapStrings(stringMapping);
        }
        if (errors != null) {
            for (const error of errors) {
                if (typeof error.node === "number") {
                    error.node = mapping[error.node] || null;
                }
            }
        }
        if (this.traces !== null) {
            const traces = new Map();
            // the tokens are referenced by position: only the declaration is renumbered
            for (const [id, trace] of this.traces) {
                if (mapping[id] !== 0) {
                    traces.set(mapping[id], trace);
                }
            }
            this.traces = traces;
        }
        this.setColumns(columns);
        this.current = next - 1;
        this.freeList = 0;
        this.nodeIdentity = {};
        return mapping;
    }
    /**
     * mark nodes to be released or trimmed later, see {@link release} and {@link trim}.
     * the library never releases nor trims the arena by itself
     * @param ids
     */
    mark(...ids) {
        for (const id of ids) {
            if (id !== 0 && id !== this.root) {
                this.flags[id] |= EnumAstNodeStatus.Marked;
            }
        }
    }
    /**
     * true if the node is marked, see {@link mark}
     * @param id
     */
    isMarked(id) {
        return (this.flags[id] & EnumAstNodeStatus.Marked) !== 0;
    }
    /**
     * release nodes: detach them and drop their data (interned strings, errors). node ids are never reused:
     * the memory is reclaimed by {@link trim}
     * @param id the node to release. every marked node (and its descendants) is released when omitted
     * @param deep release the children and the tokens too
     */
    release(id, deep = false) {
        if (id == null) {
            for (let node = 1; node <= this.current; node++) {
                if (this.flags[node] & EnumAstNodeStatus.Marked) {
                    this.flags[node] &= ~EnumAstNodeStatus.Marked;
                    this.release(node, true);
                }
            }
            return;
        }
        if (id === 0 || id === this.root) {
            return;
        }
        if (deep) {
            let child = this.firstChild[id];
            while (child !== 0) {
                const next = this.nextSibling[child];
                this.release(child, true);
                child = next;
            }
            let token = this.firstToken[id];
            while (token !== 0) {
                const next = this.nextSibling[token];
                this.release(token, true);
                token = next;
            }
        }
        this.detach(id);
        this.name[id] = 0;
        this.stringValue[id] = 0;
        this.unit[id] = 0;
        this.errorTable.delete(id);
    }
    /**
     * reclaim the memory: release the marked nodes, then drop the nodes that are not reachable from the root and
     * renumber the remaining ones, see {@link compact}. the ids obtained before the call are no longer valid
     * @param errors error descriptions whose `node` is remapped
     * @returns mapping of the old ids to the new ids (0 when the node was dropped)
     */
    trim(errors) {
        this.release();
        return this.compact(errors);
    }
    /**
     * store the errors of an id, see {@link errorTable}
     * @param id
     * @param errors
     */
    setErrorList(id, errors) {
        this.errorTable.set(this, id, errors);
    }
    /**
     * the validation errors of the nodes, by node id, in ascending order of the ids. the map is a copy: the errors
     * of a node are changed with {@link setErrors}
     */
    get errors() {
        return new Map(this.errorTable.entries(this));
    }
    /**
     * Set the validation errors of a node. null or an empty list removes them. the errors are copied: changing the
     * list or its error descriptions after the call does not change the errors of the node
     *
     * @param id
     * @param errors
     */
    setErrors(id, errors) {
        // empty error lists are not stored
        this.errorTable.set(this, id, errors);
    }
    /**
     * Validation errors of a node. null when the node has no errors. the error descriptions are new objects: changing
     * them does not change the errors of the node, see {@link setErrors}
     *
     * @param id
     */
    getErrors(id) {
        return this.errorTable.get(this, id);
    }
    /**
     * the source index and the offset of the location of an error, see {@link ErrorHost.locateError}. the arena has
     * no source: the location is kept as it is
     *
     * @internal
     * @param location
     * @param node
     * @param out
     */
    locateError(location, node, out) {
        return false;
    }
    /**
     * the location of an offset of a source, see {@link ErrorHost.errorLocation}
     *
     * @internal
     * @param source
     * @param offset
     */
    errorLocation(source, offset) {
        return [null, 0, offset];
    }
    /**
     * Set the validation trace of a declaration, see {@link getTrace}. null removes it
     *
     * @param id the declaration
     * @param trace the syntaxes that matched the tokens of its value, shared with the declarations that have the same
     * value
     *
     * @internal
     */
    setTrace(id, trace) {
        if (trace == null) {
            this.traces?.delete(id);
        }
        else {
            (this.traces ??= new Map()).set(id, trace);
        }
    }
    /**
     * The validation trace of a declaration or of a token of a declaration value: the syntaxes that matched its tokens,
     * from the syntax of the declaration to the innermost syntax, in the order they were matched.
     *
     * the trace is captured when the css is parsed with `validation` and `Features.TRACE_VALIDATION`. a substitution
     * function (`var()`, `env()`, `attr()`, `--name()`) is an entry: `<var()>`, under the syntax it stands for when it
     * stands for one value (`border: 1px solid var(--c)`: `<color>`), under the syntax of the declaration otherwise. the
     * arguments of a function that no syntax matched (`calc()`, ...) are not traced: a token of the arguments has the
     * entries of the function.
     *
     * it is null when the css was parsed without the trace, for a node that is not a declaration or a token of a
     * declaration value, for a custom property, for a declaration whose value is invalid, and when the tokens of the
     * value were changed after the parse. a visitor that changes a declaration removes its trace: `validateSyntax()`
     * validates it and traces it again
     *
     * ```ts
     * import {parse, Features} from '@tbela99/css-parser';
     *
     * const css = `
     * .a {
     *     border: 1px solid red;
     * }`;
     *
     * const {arena, ast} = await parse(css, {
     *     validation: true,
     *     minify: false,
     *     features: Features.DEFAULT | Features.TRACE_VALIDATION,
     * });
     * const declaration = arena.firstChild[arena.firstChild[ast]];
     *
     * // every syntax: [{syntax: "<'border'>", depth: 0, ...}, {syntax: '<line-width>', depth: 1, ...}, ...]
     * console.log(arena.getTrace(declaration));
     *
     * // the syntaxes that matched `red`: <'border'>, <color>
     * const red = arena.lastToken[declaration];
     * console.log(arena.getTrace(red)?.map((entry) => entry.syntax));
     * ```
     *
     * @param id a declaration, or a token of its value
     */
    getTrace(id) {
        if (this.traces === null || id <= 0 || id > this.current) {
            return null;
        }
        // the declaration of a token
        let declaration = id;
        while (declaration !== 0 && this.dataTypes[declaration] !== EnumToken.DeclarationNodeType) {
            declaration = this.parents[declaration];
        }
        const trace = this.traces.get(declaration);
        // the trace is resolved with the tokens of the declaration: null if they changed after the parse
        return trace === undefined
            ? null
            : resolveTrace(this, this.tokens(declaration), trace, declaration === id ? null : id);
    }
    /**
     * number of children
     * @param id
     */
    childCount(id) {
        let count = 0;
        let child = this.firstChild[id];
        while (child !== 0) {
            count++;
            child = this.nextSibling[child];
        }
        return count;
    }
    /**
     * structured-cloneable properties of the arena
     */
    exportProperties() {
        const strings = this.stringTable.export();
        return {
            kind: "Arena",
            current: this.current,
            strings,
            sourceBuffers: sourceBuffers(strings).length,
            errors: this.errorTable.entries(this),
            ...(this.traces === null ? {} : { traces: [...this.traces.entries()] }),
        };
    }
    /**
     * the buffer of the columns: the columns are views of one buffer, see `createColumns()`
     */
    exportTransferables() {
        return [this.dataTypes.buffer];
    }
    /**
     * initialize the arena from exported properties and column buffers
     * @param properties
     * @param transferables
     */
    importProperties(properties, transferables) {
        // the buffers of the sources follow the buffers of the columns (see toTransferableArenaObject()): the code units
        // of the sources are views of them in the properties. a list of column buffers made by the caller has none
        const sources = properties.sourceBuffers ?? 0;
        if (sources > 0 && (transferables.length === 1 + sources || transferables.length === arenaColumns.length + sources)) {
            transferables = transferables.slice(0, transferables.length - sources);
        }
        if (transferables.length === 1) {
            // the buffer of the columns (see exportTransferables)
            this.setColumns(createColumns(transferables[0].byteLength / NODE_SIZE, transferables[0]));
        }
        else if (transferables.length === arenaColumns.length) {
            // one buffer per column, in the order of arenaColumns: copied into one buffer
            const capacity = transferables[0].byteLength;
            const columns = createColumns(capacity);
            for (let i = 0; i < arenaColumns.length; i++) {
                const column = arenaColumns[i];
                // @ts-ignore
                columns[column].set(new arenaColumnTypes[column](transferables[i]));
            }
            this.setColumns(columns);
        }
        else {
            throw new TypeError(`expected 1 or ${arenaColumns.length} column buffers, got ${transferables.length}`);
        }
        this.current = properties.current;
        this.nodeIdentity = {};
        this.stringTable.import(properties.strings);
        this.errorTable.clear();
        for (const [id, errors] of properties.errors ?? []) {
            this.errorTable.set(this, id, errors);
        }
        this.traces = properties.traces == null ? null : new Map(properties.traces);
    }
    /**
     * link a node before a reference node of the given parent
     * @param parent
     * @param reference
     * @param node
     */
    #insertBefore(parent, reference, node) {
        const previous = this.previousSibling[reference];
        this.previousSibling[node] = previous;
        this.nextSibling[node] = reference;
        this.previousSibling[reference] = node;
        this.parents[node] = parent;
        if (previous !== 0) {
            this.nextSibling[previous] = node;
        }
        else if (this.firstChild[parent] === reference) {
            this.firstChild[parent] = node;
        }
        else if (this.firstToken[parent] === reference) {
            this.firstToken[parent] = node;
        }
    }
}
/**
 * constructor of the plain nodes: the engine reserves the space of the properties added later in the objects created by
 * a constructor, not in the object literals. the prototype is `Object.prototype`: they are plain objects
 */
const PlainNode = function (typ) {
    this.typ = typ;
};
PlainNode.prototype = Object.prototype;
/**
 * Css ast arena: ast nodes and value tokens.
 *
 * The node data is read and written with the methods of the arena ({@link getType}, {@link getName},
 * {@link getFirstChild}, {@link tokens}, ...). See {@link Arena} and the Arena Memory guide for the memory usage.
 */
class AstArena extends Arena {
    /**
     * raw selector (minification cache), by rule id
     */
    raw = new Map();
    /**
     * optimized selector (minification cache), by rule id
     */
    optimized = new Map();
    /**
     * source ids. `sourceIds` store the index in this table (32 bits)
     */
    sources = [];
    /**
     * the index of each id of {@link sources}, see {@link sourceIndex}
     */
    sourceIndexes = new Map();
    /**
     * the table {@link sourceIndexes} indexes
     */
    sourceIndexesOf = null;
    /**
     * the length of {@link sources} that {@link sourceIndexes} indexes
     */
    sourceIndexedLength = 0;
    /**
     * the source files of the nodes, by source id: the source maps are rendered from them when the render options do
     * not hold the sources (`render(arena, ast, {sourcemap: true})` after `parse()`)
     */
    sourceFiles = new Map();
    /**
     * the source index and the offset of the location of an error: the location is a line and a column of a source of
     * the arena. the offset of the node of the error is tried first, it is the offset of the locations the parser
     * reports
     *
     * @internal
     * @param location
     * @param node
     * @param out
     */
    locateError(location, node, out) {
        const [file, line, column] = location;
        if (typeof line !== "number" || typeof column !== "number" || !(line >= 1)) {
            return false;
        }
        if (node > 0 && node < this.dataTypes.length && this.flags[node] & EnumAstNodeStatus.HasLocation) {
            const index = this.getSourceId(node);
            const source = this.sourceFiles.get(this.sources[index]);
            if (source !== undefined && source.file === file) {
                const offset = this.getSpanStart(node);
                const [l, c] = source.lineStarts.getOffsets(offset);
                if (l === line && c === column) {
                    out[0] = index;
                    out[1] = offset;
                    return true;
                }
            }
        }
        for (let index = 0; index < this.sources.length; index++) {
            const source = this.sourceFiles.get(this.sources[index]);
            // the columns of a utf-8 source are utf-16 columns: only the offset of the node is used
            if (source === undefined || source.file !== file || source.lineStarts.utf8 !== null) {
                continue;
            }
            source.lineStarts.resolve();
            const starts = source.lineStarts.lineStarts;
            if (line > starts.length) {
                continue;
            }
            // the inverse of LineMap.getOffsets(): the column of the first line is 1 based
            const offset = line === 1 ? starts[0] + column - 1 : starts[line - 1] + column;
            if (offset >= 0) {
                const [l, c] = source.lineStarts.getOffsets(offset);
                if (l === line && c === column) {
                    out[0] = index;
                    out[1] = offset;
                    return true;
                }
            }
        }
        return false;
    }
    /**
     * the location of an offset of a source: its file, its line and its column
     *
     * @internal
     * @param source source index
     * @param offset
     */
    errorLocation(source, offset) {
        const file = this.sourceFiles.get(this.sources[source]);
        return file === undefined ? [null, 0, offset] : [file.file, ...file.lineStarts.getOffsets(offset)];
    }
    /**
     * length of the css parsed into a stylesheet, imported files included. sparse: only the stylesheets created by
     * the parser have an entry. the render buffer is allocated from this length
     */
    inputLengths = [];
    /**
     * the parser of {@link appendText} and {@link appendFile}: registered by `parse()`, `parseSync()`,
     * `transform()` and `transformSync()` with the options of the stylesheet
     * @internal
     */
    appender = null;
    /**
     * create an arena that holds an empty stylesheet
     * @param size initial number of nodes the columns can hold. the columns grow when they are full
     */
    constructor(size = 4096) {
        super(size);
        // string id 0 is the null / empty string
        this.internString("");
        this.flags[this.root] = EnumAstNodeStatus.HasChildren;
    }
    /**
     * parse css with the options of the stylesheet of the arena, and append its nodes to the stylesheet: it acts as
     * calling `parse()` with the css. the options cannot be changed. the stylesheet is the stylesheet of the last
     * `parse()`, `parseSync()`, `transform()` or `transformSync()` call that created or used the arena
     *
     * ```ts
     * import {parse, render} from '@tbela99/css-parser';
     *
     * const result = await parse('.a { color: red }', {beautify: true});
     *
     * await result.arena.appendText('.b { color: blue }');
     * console.debug(render(result.arena, result.ast).code);
     * ```
     *
     * @param input the css: a string, an ArrayBuffer or a view of an ArrayBuffer (utf-8), or a stream
     * @returns the stylesheet (`ast`) with the errors and the stats of the css
     * @throws Error the arena was not created by the parser: the promise is rejected
     */
    appendText(input) {
        return this.appender == null
            ? Promise.reject(new Error("appendText(): the arena was not created by the parser"))
            : this.appender.text(input);
    }
    /**
     * load a file with the loader of the stylesheet, parse it with the options of the stylesheet and append its nodes
     * to the stylesheet: it acts as calling `parse()` with the file. the urls and the imports of the file are resolved
     * against the file
     *
     * ```ts
     * import {parse, render} from '@tbela99/css-parser';
     *
     * const result = await parse({file: 'a.css'});
     *
     * await result.arena.appendFile('b.css');
     * console.debug(render(result.arena, result.ast).code);
     * ```
     *
     * @param file the path or the url of the file
     * @returns the stylesheet (`ast`) with the errors and the stats of the file
     * @throws Error the arena was not created by the parser: the promise is rejected
     */
    appendFile(file) {
        return this.appender == null
            ? Promise.reject(new Error("appendFile(): the arena was not created by the parser"))
            : this.appender.file(file);
    }
    /**
     * release nodes: detach them and drop their data (interned strings, errors) and their minification caches. node
     * ids are never reused: the memory is reclaimed by {@link trim}
     * @param id the node to release. every marked node (and its descendants) is released when omitted
     * @param deep release the children and the tokens too
     */
    release(id, deep = false) {
        super.release(id, deep);
        if (id != null) {
            // drop the minification caches
            if (this.raw.get(id) != null) {
                this.raw.delete(id);
            }
            if (this.optimized.get(id) != null) {
                this.optimized.delete(id);
            }
            if (this.inputLengths[id] != null) {
                this.inputLengths[id] = undefined;
            }
        }
    }
    /**
     * drop the nodes that are not reachable from the root and renumber the remaining nodes in document order.
     * the node ids change: ids obtained before the call (from visitors for instance) are no longer valid.
     * the unused strings and the minification caches are dropped too
     * @param errors error descriptions whose `node` is remapped
     * @returns mapping of the old ids to the new ids (0 when the node was dropped)
     */
    compact(errors) {
        const mapping = super.compact(errors);
        // the minification caches are dropped
        this.raw = new Map();
        this.optimized = new Map();
        // the input lengths of the stylesheets that are kept
        const inputLengths = [];
        for (let id = 0; id < this.inputLengths.length; id++) {
            if (this.inputLengths[id] != null && id < mapping.length && mapping[id] !== 0) {
                inputLengths[mapping[id]] = this.inputLengths[id];
            }
        }
        this.inputLengths = inputLengths;
        return mapping;
    }
    /**
     * validation state bits
     * @param id
     */
    getState(id) {
        return this.flags[id] & EnumAstNodeStatus.StateMask;
    }
    /**
     * set the validation state bits
     * @param id
     * @param state
     */
    setState(id, state) {
        this.flags[id] = (this.flags[id] & ~EnumAstNodeStatus.StateMask) | ((state ?? 0) & EnumAstNodeStatus.StateMask);
    }
    // ---- state ---------------------------------------------------------------------
    /**
     * true if the node is invalid
     * @param id
     */
    isInvalid(id) {
        return (this.flags[id] & EnumAstNodeStatus.Invalid) !== 0;
    }
    /**
     * index of a source id in the sources table
     * @param srcId
     */
    sourceIndex(srcId) {
        // the index of the ids: rebuilt when the table is replaced or changed elsewhere. a parse of a string in the arena
        // (parseDeclarations()) adds a source, the search is not linear
        let index = this.sourceIndexes.get(srcId);
        if (this.sourceIndexesOf !== this.sources ||
            this.sourceIndexedLength !== this.sources.length ||
            (index !== undefined && this.sources[index] !== srcId)) {
            this.sourceIndexes.clear();
            this.sourceIndexesOf = this.sources;
            for (let i = 0; i < this.sources.length; i++) {
                if (!this.sourceIndexes.has(this.sources[i])) {
                    this.sourceIndexes.set(this.sources[i], i);
                }
            }
            index = this.sourceIndexes.get(srcId);
        }
        if (index === undefined) {
            index = this.sources.length;
            this.sources.push(srcId);
            this.sourceIndexes.set(srcId, index);
        }
        this.sourceIndexedLength = this.sources.length;
        return index;
    }
    /**
     * set the source location
     * @param id
     * @param srcId source id
     * @param sta start offset
     * @param end end offset
     */
    setLocation(id, srcId, sta, end) {
        if (srcId == null && sta == null) {
            this.flags[id] &= ~EnumAstNodeStatus.HasLocation;
            this.spans32[id << 1] = 0;
            this.spans32[(id << 1) + 1] = 0;
            this.sourceIds[id] = 0;
            return;
        }
        this.flags[id] |= EnumAstNodeStatus.HasLocation;
        this.setSpan(id, this.sourceIndex(srcId ?? 0), sta ?? 0, end ?? 0);
    }
    // ---- location ------------------------------------------------------------------
    /**
     * set the location of a token from the tokenizer values. the source index is the index of the source id in the sources table
     * @param id
     * @param sourceIndex
     * @param sta
     * @param end
     */
    setTokenLocation(id, sourceIndex, sta, end) {
        this.flags[id] |= EnumAstNodeStatus.HasLocation;
        this.setSpan(id, sourceIndex, sta, end);
    }
    /**
     * copy the source location of another node
     * @param id
     * @param source node id
     */
    copyLocation(id, source) {
        this.copySpan(id, source);
        this.flags[id] =
            (this.flags[id] & ~EnumAstNodeStatus.HasLocation) | (this.flags[source] & EnumAstNodeStatus.HasLocation);
    }
    /**
     * set the location from the start of a node to the end of another one
     * @param id
     * @param start
     * @param end
     */
    spanLocation(id, start, end) {
        if ((this.flags[start] & EnumAstNodeStatus.HasLocation) === 0) {
            this.copyLocation(id, end);
            return;
        }
        this.flags[id] |= EnumAstNodeStatus.HasLocation;
        this.setSpan(id, this.getSourceId(start), this.getSpanStart(start), this.flags[end] & EnumAstNodeStatus.HasLocation ? this.getSpanEnd(end) : this.getSpanEnd(start));
    }
    /**
     * true if the node has a source location
     * @param id
     */
    hasLocation(id) {
        return (this.flags[id] & EnumAstNodeStatus.HasLocation) !== 0;
    }
    /**
     * source location
     * @param id
     */
    getLocation(id) {
        if ((this.flags[id] & EnumAstNodeStatus.HasLocation) === 0) {
            return null;
        }
        const source = this.getSourceId(id);
        // utf-8 css: the spans are byte offsets, the locations are utf-16 offsets
        return {
            sta: this.stringTable.utf16Offset(source, this.getSpanStart(id)),
            end: this.stringTable.utf16Offset(source, this.getSpanEnd(id)),
            srcId: this.sources[source] ?? 0,
        };
    }
    /**
     * source id of the node location
     * @param id
     */
    getSource(id) {
        return this.sources[this.getSourceId(id)] ?? 0;
    }
    /**
     * the sources of the arena, in the order they were added: the css of the parse, the inputs, the imported files and
     * the texts appended with {@link appendText}. `id` is the `srcId` of the locations ({@link getSource}). `content`
     * is decoded the first time it is read: reading `id` and `src` creates no string from the css
     *
     * ```ts
     * const {arena, ast} = await parse({file: ['reset.css', 'app.css']});
     * const files = new Map(arena.getSources().map((source) => [source.id, source]));
     *
     * files.get(arena.getSource(arena.getLastChild(ast)))?.src; // 'app.css'
     * ```
     */
    getSources() {
        const strings = this.stringTable;
        return this.sources.map((id, index) => {
            let content;
            return {
                id,
                src: this.sourceFiles.get(id)?.file || null,
                get content() {
                    return content === undefined ? (content = strings.sourceContent(index)) : content;
                },
            };
        });
    }
    /**
     * allocate a stylesheet node
     */
    createStyleSheet() {
        const id = this.allocate();
        this.dataTypes[id] = EnumToken.StyleSheetNodeType;
        this.flags[id] = EnumAstNodeStatus.HasChildren;
        return id;
    }
    /**
     * allocate a rule node
     * @param typ
     * @param sel
     * @param tokens prelude tokens
     * @param state
     * @param errors
     */
    createRule(typ, sel, tokens, state, errors) {
        const id = this.allocate();
        this.dataTypes[id] = typ;
        // a string or an interned string id
        this.name[id] = typeof sel === "number" ? sel : this.internString(sel);
        this.flags[id] = EnumAstNodeStatus.HasChildren | ((state ?? 0) & EnumAstNodeStatus.StateMask);
        if (tokens != null) {
            this.appendTokenList(id, tokens);
        }
        if (errors != null && errors.length > 0) {
            this.setErrorList(id, errors);
        }
        return id;
    }
    // ---- ast nodes -------------------------------------------------------------------
    /**
     * allocate an at-rule node
     * @param typ
     * @param nam
     * @param val
     * @param block true if the at-rule has a block
     * @param tokens prelude tokens
     * @param state
     * @param errors
     */
    createAtRule(typ, nam, val, block, tokens, state, errors) {
        const id = this.allocate();
        this.dataTypes[id] = typ;
        // strings or interned string ids
        this.name[id] = typeof nam === "number" ? nam : this.atRuleNameId(this.internString(nam));
        this.stringValue[id] = typeof val === "number" ? val : this.internString(val);
        this.flags[id] = (block ? EnumAstNodeStatus.HasChildren : 0) | ((state ?? 0) & EnumAstNodeStatus.StateMask);
        if (tokens != null) {
            this.appendTokenList(id, tokens);
        }
        if (errors != null && errors.length > 0) {
            this.setErrorList(id, errors);
        }
        return id;
    }
    /**
     * allocate a declaration node
     * @param typ
     * @param nam
     * @param val value tokens
     * @param state
     * @param errors
     */
    createDeclaration(typ, nam, val, state, errors) {
        const id = this.allocate();
        this.dataTypes[id] = typ;
        // a string or an interned string id
        this.name[id] = typeof nam === "number" ? nam : this.normalizeNameId(this.internString(nam));
        this.flags[id] = EnumAstNodeStatus.HasValues | ((state ?? 0) & EnumAstNodeStatus.StateMask);
        if (val != null) {
            this.appendTokenList(id, val);
        }
        if (errors != null && errors.length > 0) {
            this.setErrorList(id, errors);
        }
        return id;
    }
    /**
     * allocate a comment node
     * @param typ
     * @param val
     */
    createComment(typ, val) {
        const id = this.allocate();
        this.dataTypes[id] = typ;
        // a string or an interned string id
        this.stringValue[id] = typeof val === "number" ? val : this.internString(val);
        this.flags[id] = 0;
        return id;
    }
    /**
     * allocate a token. string values are interned, numeric values are stored in the `numericValue` column
     * @param typ
     * @param val
     * @param unit
     */
    createToken(typ, val, unit) {
        const id = this.allocate();
        this.dataTypes[id] = typ;
        if (typeof val === "string") {
            this.stringValue[id] = this.internString(val);
        }
        else if (typeof val === "number") {
            this.numericValue[id] = val;
        }
        if (unit != null) {
            this.unit[id] = this.internString(unit);
        }
        return id;
    }
    /**
     * allocate a color token
     * @param val color name, hex value or color function name
     * @param kin
     * @param tokens color function arguments
     */
    createColor(val, kin, tokens) {
        const id = this.allocate();
        this.dataTypes[id] = EnumToken.ColorTokenType;
        this.stringValue[id] = this.internString(val);
        // inlined: this.setColorType(id, kin)
        this.colorType[id] = kin;
        if (tokens != null) {
            this.appendTokenList(id, tokens);
        }
        return id;
    }
    // ---- tokens ----------------------------------------------------------------------
    /**
     * allocate a function token
     * @param typ function token type
     * @param name function name
     * @param tokens arguments
     */
    createFunction(typ, name, tokens) {
        const id = this.allocate();
        this.dataTypes[id] = typ;
        this.stringValue[id] = this.internString(name);
        if (tokens != null) {
            this.appendTokenList(id, tokens);
        }
        return id;
    }
    /**
     * allocate a list token (parens, attribute, wrapped values, ...)
     * @param typ
     * @param tokens
     */
    createList(typ, tokens) {
        const id = this.allocate();
        this.dataTypes[id] = typ;
        if (tokens != null) {
            this.appendTokenList(id, tokens);
        }
        return id;
    }
    /**
     * allocate a binary expression token. the operator is stored in the `numericValue` column
     * @param op
     * @param l
     * @param r
     */
    createBinaryExpression(op, l, r) {
        const id = this.allocate();
        this.dataTypes[id] = EnumToken.BinaryExpressionTokenType;
        this.numericValue[id] = op;
        // inlined: this.setField(id, TokenField.L, l)
        this.setTokenList(this.fieldList(id, TokenField.L), [l]);
        // inlined: this.setField(id, TokenField.R, r)
        this.setTokenList(this.fieldList(id, TokenField.R), [r]);
        return id;
    }
    /**
     * allocate a fraction token
     * @param l numerator
     * @param r denominator
     */
    createFraction(l, r) {
        const id = this.allocate();
        this.dataTypes[id] = EnumToken.FractionTokenType;
        // inlined: this.appendChildren(id, l, r)
        this.appendChildList(id, [l, r]);
        return id;
    }
    /**
     * true if the numeric token value is a fraction
     * @param id
     */
    hasFraction(id) {
        const child = this.firstChild[id];
        return child !== 0 && this.dataTypes[child] === EnumToken.FractionTokenType;
    }
    /**
     * fraction token of a numeric token
     * @param id
     */
    getFraction(id) {
        const child = this.firstChild[id];
        return child !== 0 && this.dataTypes[child] === EnumToken.FractionTokenType ? child : 0;
    }
    /**
     * set the fraction value of a numeric token. the numeric value is set to the fraction value
     * @param id
     * @param fraction fraction token id or null
     */
    setFraction(id, fraction) {
        const child = this.getFraction(id);
        if (child !== 0) {
            this.detach(child);
        }
        if (fraction != null && fraction !== 0) {
            // inlined: this.appendChildren(id, fraction)
            this.appendChildList(id, [fraction]);
            this.numericValue[id] =
                this.numericValue[this.firstChild[fraction]] / this.numericValue[this.lastChild[fraction]];
        }
    }
    /**
     * numerator of a fraction token
     * @param id
     */
    numerator(id) {
        return this.firstChild[id];
    }
    /**
     * denominator of a fraction token
     * @param id
     */
    denominator(id) {
        return this.lastChild[id];
    }
    /**
     * string value of a token (`val`)
     * @param id
     */
    str(id) {
        return this.resolveString(this.stringValue[id]);
    }
    /**
     * set the string value of a token (`val`)
     * @param id
     * @param value
     */
    setStr(id, value) {
        this.stringValue[id] = this.internString(value);
        // the token is rendered from its value, see EnumAstNodeStatus.SourceText
        this.flags[id] &= ~EnumAstNodeStatus.SourceText;
    }
    /**
     * set the unit of a token
     * @param id
     * @param unit
     */
    setUnitString(id, unit) {
        this.unit[id] = unit == null ? 0 : this.internString(unit);
        // the token is rendered from its value, see EnumAstNodeStatus.SourceText
        this.flags[id] &= ~EnumAstNodeStatus.SourceText;
    }
    /**
     * true if the token is a numeric token (number, dimension, percentage, ...)
     * @param id
     */
    isNumeric(id) {
        return numericTokenTypes.has(this.dataTypes[id]);
    }
    /**
     * replace a token by other tokens in its parent token list
     * @param id
     * @param tokens
     */
    replaceToken(id, ...tokens) {
        if (this.parents[id] === 0) {
            return;
        }
        const index = tokens.indexOf(id);
        if (index === -1) {
            this.insertBefore(id, ...tokens);
            this.detach(id);
            return;
        }
        this.insertBefore(id, ...tokens.slice(0, index));
        this.insertAfter(id, ...tokens.slice(index + 1));
    }
    /**
     * get a token that can be attached to a new parent: the token itself when it is detached, a deep clone otherwise.
     * a token can only belong to one token list
     * @param token
     */
    take(token) {
        return this.parents[token] === 0 ? token : this.clone(token, true);
    }
    /**
     * copy the data columns of a token (type, values, unit, color type, location)
     * @param target
     * @param source
     */
    copyToken(target, source) {
        this.dataTypes[target] = this.dataTypes[source];
        this.name[target] = this.name[source];
        this.stringValue[target] = this.stringValue[source];
        this.numericValue[target] = this.numericValue[source];
        this.unit[target] = this.unit[source];
        this.colorType[target] = this.colorType[source];
        this.copySpan(target, source);
        this.flags[target] = this.flags[source] & ~(EnumAstNodeStatus.HasChildren | EnumAstNodeStatus.HasValues);
    }
    /**
     * reset a token to a new type. the values, the token list and the fields are dropped
     * @param id
     * @param typ
     * @param val
     * @param unit
     */
    resetToken(id, typ, val, unit) {
        this.dataTypes[id] = typ;
        // the token is rendered from its value, see EnumAstNodeStatus.SourceText
        this.flags[id] &= ~EnumAstNodeStatus.SourceText;
        this.stringValue[id] = 0;
        this.numericValue[id] = 0;
        this.unit[id] = 0;
        this.colorType[id] = 0;
        this.name[id] = 0;
        if (typeof val === "string") {
            this.stringValue[id] = this.internString(val);
        }
        else if (typeof val === "number") {
            this.numericValue[id] = val;
        }
        if (unit != null) {
            this.unit[id] = this.internString(unit);
        }
        // inlined: this.setTokens(id)
        this.setTokenList(id, []);
        // inlined: this.setChildren(id)
        this.setChildList(id, []);
    }
    /**
     * Import an object: an {@link AstArenaNode} or a plain object ({@link PlainAstNode}, {@link PlainToken}).
     *
     * - importing a view of this arena is a noop: its node id is returned, the node is not copied,
     * - a view of another arena is copied with its descendants (see {@link import}),
     * - a plain object is allocated in the arena. `chi`, `val`, `l`, `r`, ... are created recursively, they can be
     *   node ids, views or plain objects.
     *
     * @param node
     * @returns the node id
     */
    fromObject(node) {
        const id = node[ARENAID];
        if (id !== undefined) {
            // no copy for the nodes of this arena
            return this.import(node[ARENA], id);
        }
        return isNodeObjectType(node.typ)
            ? this.nodeFromObject(node)
            : this.tokenFromObject(node);
    }
    /**
     * Object view of a node or a token: an {@link AstArenaNode}. The view does not copy the node: its properties read
     * and write the arena. Importing the view in this arena ({@link fromObject}, visitor results, setters of the
     * views) is a noop
     *
     * ```ts
     * function visitor(arena: AstArena, id: number) {
     *
     *     const node = arena.toObject(id);
     *
     *     console.log(node.typ, node.nam, node.val);
     * }
     * ```
     *
     * @param id node or token id
     */
    toObject(id) {
        return new AstArenaNode(this, id);
    }
    // ---- plain objects -----------------------------------------------------------------
    /**
     * export a node or a token as a plain object (deep copy). `JSON.stringify()` of an {@link AstArenaNode} returns
     * the plain object
     * @param id
     */
    toPlainObject(id) {
        const typ = this.dataTypes[id];
        const flags = this.flags[id];
        if (!isNodeObjectType(typ)) {
            return this.tokenToObject(id);
        }
        const node = new PlainNode(typ);
        switch (typ) {
            case EnumToken.StyleSheetNodeType:
                break;
            case EnumToken.RuleNodeType:
            case EnumToken.KeyframesRuleNodeType:
                node.sel = this.resolveString(this.name[id]);
                break;
            case EnumToken.AtRuleNodeType:
            case EnumToken.KeyframesAtRuleNodeType:
                node.nam = this.resolveString(this.name[id]);
                node.val = this.resolveString(this.stringValue[id]);
                break;
            case EnumToken.CommentNodeType:
            case EnumToken.CDOCOMMNodeType:
                node.val = this.resolveString(this.stringValue[id]);
                break;
            default:
                node.nam = this.resolveString(this.name[id]);
                node.val = [];
                for (let token = this.firstToken[id]; token !== 0; token = this.nextSibling[token]) {
                    node.val.push(this.tokenToObject(token));
                }
                break;
        }
        if (flags & EnumAstNodeStatus.HasChildren) {
            node.chi = [];
            for (let child = this.firstChild[id]; child !== 0; child = this.nextSibling[child]) {
                node.chi.push(this.toPlainObject(child));
            }
        }
        if (flags & EnumAstNodeStatus.HasLocation) {
            node.loc = this.getLocation(id);
        }
        if (flags & EnumAstNodeStatus.StateMask) {
            node.state = flags & EnumAstNodeStatus.StateMask;
        }
        if ((flags & EnumAstNodeStatus.HasValues) === 0 && this.firstToken[id] !== 0) {
            node.tokens = [];
            for (let token = this.firstToken[id]; token !== 0; token = this.nextSibling[token]) {
                node.tokens.push(this.tokenToObject(token));
            }
        }
        if (this.errorTable.has(id)) {
            node.errors = this.errorTable.get(this, id);
        }
        // the selectors of the minifier (`raw`, `optimized`) are internal caches: they are not exported
        return node;
    }
    /**
     * export a token as a plain object (deep copy)
     * @param id
     */
    tokenToObject(id) {
        const typ = this.dataTypes[id];
        const token = new PlainNode(typ);
        if (this.name[id] !== 0) {
            token.nam = this.resolveString(this.name[id]);
        }
        if (typ === EnumToken.BinaryExpressionTokenType) {
            token.op = this.numericValue[id];
        }
        else if (typ === EnumToken.UnaryExpressionTokenType) {
            token.sign = this.numericValue[id];
            token.val = this.firstChild[id] === 0 ? null : this.tokenToObject(this.firstChild[id]);
        }
        else if (typ === EnumToken.FractionTokenType) {
            token.l = this.tokenToObject(this.firstChild[id]);
            token.r = this.tokenToObject(this.lastChild[id]);
        }
        else if (numericTokenTypes.has(typ)) {
            const fraction = this.getFraction(id);
            token.val = fraction === 0 ? this.numericValue[id] : this.tokenToObject(fraction);
        }
        else if (this.stringValue[id] !== 0 || typ === EnumToken.IdenTokenType || typ === EnumToken.StringTokenType) {
            token.val = this.resolveString(this.stringValue[id]);
        }
        if (this.unit[id] !== 0) {
            if (typ === EnumToken.ColorTokenType) {
                token.cal = this.resolveString(this.unit[id]);
            }
            else if (typ === EnumToken.MatchExpressionTokenType) {
                token.attr = this.resolveString(this.unit[id]);
            }
            else {
                token.unit = this.resolveString(this.unit[id]);
            }
        }
        if (typ === EnumToken.ColorTokenType && this.colorType[id] !== ColorType.NONE) {
            token.kin = this.colorType[id];
        }
        if (this.firstToken[id] !== 0) {
            const tokens = [];
            for (let child = this.firstToken[id]; child !== 0; child = this.nextSibling[child]) {
                tokens.push(this.tokenToObject(child));
            }
            if (typ === EnumToken.DeclarationNodeType ||
                typ === EnumToken.CssVariableTokenType ||
                typ === EnumToken.CssVariableImportTokenType) {
                token.val = tokens;
            }
            else {
                token.chi = tokens;
            }
        }
        if (structuredTokenTypes.has(typ)) {
            for (const [key, field, isSingle] of structuredFields(typ)) {
                const list = this.getChildAt(id, field);
                if (list == null) {
                    continue;
                }
                const values = [];
                for (let child = this.firstToken[list]; child !== 0; child = this.nextSibling[child]) {
                    values.push(this.tokenToObject(child));
                }
                token[key] = isSingle ? (values[0] ?? null) : values;
            }
        }
        if (this.flags[id] & EnumAstNodeStatus.HasLocation) {
            token.loc = this.getLocation(id);
        }
        return token;
    }
    /**
     * copy the data of a node (type, strings, values, flags, location, errors): its tokens, its children and the
     * minifier caches (`raw`, `optimized`) are not copied
     * @param id
     */
    cloneNode(id) {
        const target = this.allocate();
        this.dataTypes[target] = this.dataTypes[id];
        this.name[target] = this.name[id];
        this.stringValue[target] = this.stringValue[id];
        this.numericValue[target] = this.numericValue[id];
        this.unit[target] = this.unit[id];
        this.colorType[target] = this.colorType[id];
        this.flags[target] = this.flags[id];
        this.copySpan(target, id);
        this.errorTable.copy(id, target);
        return target;
    }
    /**
     * copy a node or a token. the tokens of a node are copied, its children are copied with `deep`. the values of a
     * declaration are copied with `deep`
     * @param id
     * @param deep copy the children and the values of the declarations
     * @param cloneMap records the copies: id of the copy by original id
     */
    clone(id, deep = false, cloneMap = null) {
        const target = this.allocate();
        const flags = this.flags[id];
        cloneMap?.set(id, target);
        this.dataTypes[target] = this.dataTypes[id];
        this.name[target] = this.name[id];
        this.stringValue[target] = this.stringValue[id];
        this.numericValue[target] = this.numericValue[id];
        this.unit[target] = this.unit[id];
        this.colorType[target] = this.colorType[id];
        this.flags[target] = flags;
        this.copySpan(target, id);
        if (this.raw.get(id) != null) {
            this.raw.set(target, this.raw.get(id));
        }
        if (this.optimized.get(id) != null) {
            this.optimized.set(target, this.optimized.get(id));
        }
        this.errorTable.copy(id, target);
        const isNode = (flags & (EnumAstNodeStatus.HasChildren | EnumAstNodeStatus.HasValues)) !== 0;
        // declaration values are cloned only when requested
        if (!isNode || deep || (flags & EnumAstNodeStatus.HasValues) === 0) {
            let token = this.firstToken[id];
            while (token !== 0) {
                this.appendToken(target, this.clone(token, true, cloneMap));
                token = this.nextSibling[token];
            }
        }
        if (!isNode || deep) {
            let child = this.firstChild[id];
            while (child !== 0) {
                this.appendChild(target, this.clone(child, true, cloneMap));
                child = this.nextSibling[child];
            }
        }
        return target;
    }
    /**
     * copy a node or a token of another arena into this arena
     * @param source
     * @param id
     * @param deep copy the children. defaults to true
     */
    import(source, id, deep = true) {
        if (source === this) {
            return id;
        }
        const target = this.allocate();
        const flags = source.flags[id];
        this.dataTypes[target] = source.dataTypes[id];
        this.name[target] = this.internString(source.resolveString(source.name[id]) ?? "");
        this.stringValue[target] = this.internString(source.resolveString(source.stringValue[id]) ?? "");
        this.numericValue[target] = source.numericValue[id];
        this.unit[target] = this.internString(source.resolveString(source.unit[id]) ?? "");
        this.colorType[target] = source.colorType[id];
        this.flags[target] = flags & ~EnumAstNodeStatus.HasLocation;
        if (source.raw.get(id) != null) {
            this.raw.set(target, source.raw.get(id));
        }
        if (source.optimized.get(id) != null) {
            this.optimized.set(target, source.optimized.get(id));
        }
        if (flags & EnumAstNodeStatus.HasLocation) {
            // inlined: source.getSource(id)
            this.setLocation(target, source.sources[source.getSourceId(id)] ?? 0, source.getSpanStart(id), source.getSpanEnd(id));
        }
        if (source.errorTable.has(id)) {
            this.setErrorList(target, source.errorTable.get(source, id));
        }
        let token = source.firstToken[id];
        while (token !== 0) {
            this.appendToken(target, this.import(source, token));
            token = source.nextSibling[token];
        }
        if (deep || (flags & EnumAstNodeStatus.HasChildren) === 0) {
            let child = source.firstChild[id];
            while (child !== 0) {
                this.appendChild(target, this.import(source, child));
                child = source.nextSibling[child];
            }
        }
        return target;
    }
    /**
     * index of a child in its parent's children (or tokens) list
     * @param id
     */
    indexOf(id) {
        let index = 0;
        let child = this.previousSibling[id];
        if (this.parents[id] === 0) {
            return -1;
        }
        while (child !== 0) {
            index++;
            child = this.previousSibling[child];
        }
        return index;
    }
    /**
     * insert nodes before a child
     * @param reference
     * @param nodes
     */
    insertBefore(reference, ...nodes) {
        for (const node of nodes) {
            if (node === reference || node === 0) {
                continue;
            }
            this.setPreviousSibling(reference, node);
        }
    }
    // ---- clone / import ----------------------------------------------------------------
    /**
     * insert nodes after a child
     * @param reference
     * @param nodes
     */
    insertAfter(reference, ...nodes) {
        for (const node of nodes) {
            if (node === reference || node === 0) {
                continue;
            }
            this.setNextSibling(reference, node);
            reference = node;
        }
    }
    /**
     * prepend children
     * @param id
     * @param nodes
     */
    prependChildren(id, ...nodes) {
        const first = this.firstChild[id];
        if (first === 0) {
            this.appendChildList(id, nodes);
        }
        else {
            this.insertBefore(first, ...nodes);
        }
    }
    // ---- tree helpers --------------------------------------------------------------
    /**
     * replace a child with other nodes. the node itself may be part of the replacement
     * @param id
     * @param nodes
     */
    replaceChild(id, ...nodes) {
        if (this.parents[id] === 0) {
            return;
        }
        const index = nodes.indexOf(id);
        if (index === -1) {
            this.insertBefore(id, ...nodes);
            this.detach(id);
            return;
        }
        this.insertBefore(id, ...nodes.slice(0, index));
        this.insertAfter(id, ...nodes.slice(index + 1));
    }
    /**
     * true if the node has a block (at-rules) or a children list
     * @param id
     */
    hasChildren(id) {
        return (this.flags[id] & EnumAstNodeStatus.HasChildren) !== 0;
    }
    /**
     * rule selector
     * @param id
     */
    getSelector(id) {
        return this.resolveString(this.name[id]);
    }
    /**
     * set the rule selector
     * @param id
     * @param sel
     */
    setSelector(id, sel) {
        this.name[id] = this.internString(sel);
    }
    /**
     * set the at-rule / declaration name
     * @param id
     * @param nam
     */
    setNameString(id, nam) {
        this.name[id] = this.internString(nam);
        // the token is rendered from its value, see EnumAstNodeStatus.SourceText
        this.flags[id] &= ~EnumAstNodeStatus.SourceText;
    }
    /**
     * set the at-rule prelude / comment string value
     * @param id
     * @param val
     */
    setValueString(id, val) {
        this.stringValue[id] = this.internString(val);
        // the token is rendered from its value, see EnumAstNodeStatus.SourceText
        this.flags[id] &= ~EnumAstNodeStatus.SourceText;
    }
    /**
     * Expand the css nesting rules of a stylesheet, a rule or an at-rule. The tree is expanded in place: the nested rules
     * are moved into the parent of their rule and their selectors are resolved
     *
     * ```ts
     * const result = await parse(`.foo { color: red; .bar & { color: blue } }`);
     *
     * result.arena.expand(result.ast);
     * console.log(render(result.arena, result.ast).code);
     * ```
     *
     * @param ast node id
     * @returns the node id
     */
    expand(ast) {
        if (this.flags[ast] & skipStates) {
            return ast;
        }
        let node = this.firstChild[ast];
        while (node !== 0) {
            const next = this.nextSibling[node];
            const typ = this.dataTypes[node];
            if (typ === EnumToken.RuleNodeType) {
                // the expanded rules are inserted after the rule
                this.expandRule(node, ast, next);
            }
            else if (typ === EnumToken.AtRuleNodeType &&
                this.flags[node] & EnumAstNodeStatus.HasChildren &&
                // the mixin body is nested in the rule the mixin is applied to
                !this.stringEquals(this.name[node], "mixin")) {
                let j = this.lastChild[node];
                while (j !== 0) {
                    if (this.dataTypes[j] === EnumToken.RuleNodeType ||
                        this.dataTypes[j] === EnumToken.AtRuleNodeType) {
                        this.expand(node);
                        break;
                    }
                    j = this.previousSibling[j];
                }
            }
            node = next;
        }
        return ast;
    }
    /**
     * replace the nesting selector '&' of a selector
     * @internal
     * @param input
     * @param replace
     */
    replaceCompound(input, replace) {
        const tokens = parseString(this, input).tokens;
        // inlined: this.walkValues(tokens)
        for (const t of new ValueWalker(this, tokens)) {
            if (this.dataTypes[t] === EnumToken.NestingSelectorTokenType) {
                if (tokens.length === 2) {
                    this.resetToken(t, EnumToken.LiteralTokenType, this.replaceCompoundLiteral(this.resolveString(this.stringValue[t]), replace));
                    continue;
                }
                const rule = splitRule(replace);
                this.resetToken(t, EnumToken.LiteralTokenType, rule.length > 1 ? ":is(" + replace + ")" : replace);
            }
        }
        return tokens.reduce((acc, curr) => acc + renderValue(this, curr), "");
    }
    /**
     * structured-cloneable properties of the arena, the sources included. the minification caches are not exported
     */
    exportProperties() {
        return {
            ...super.exportProperties(),
            kind: "AstArena",
            sources: this.sources,
            sourceFiles: [...this.sourceFiles.values()]
                .filter((source) => this.sources.includes(source.id))
                .map((source) => ({
                id: source.id,
                file: source.file,
                lines: (source.lineStarts.resolve(), source.lineStarts.lineStarts),
                map: source.getInputSourceMap()?.toJSON() ?? null,
            })),
            inputLengths: this.inputLengths,
        };
    }
    /**
     * initialize the arena from exported properties and column buffers, the sources included
     * @param properties
     * @param transferables
     */
    importProperties(properties, transferables) {
        super.importProperties(properties, transferables);
        this.sources = properties.sources?.slice() ?? [];
        this.sourceFiles = new Map();
        // the source files keep their id: the ids allocated by this thread follow them
        for (const exported of properties.sourceFiles ?? []) {
            const index = this.sources.indexOf(exported.id);
            if (index === -1) {
                continue;
            }
            const source = new SourceFile("", exported.lines.slice(), exported.file, exported.id);
            const codes = this.stringTable.sourceCodes(index);
            // the source file shares the code units of the arena
            if (codes !== undefined) {
                source.setCodes(codes, this.stringTable.sourceUtf8(index));
            }
            if (exported.map != null) {
                source.setInputSourceMap(exported.map);
            }
            this.sourceFiles.set(source.id, source);
        }
        // the selectors of the minifier are internal caches: they are built again when needed
        this.raw = new Map();
        this.optimized = new Map();
        this.inputLengths = properties.inputLengths?.slice() ?? [];
    }
    // ---- nesting rules expansion ---------------------------------------------------------------
    /**
     * create an ast node from a plain object
     * @param node
     */
    nodeFromObject(node) {
        const id = this.allocate();
        const typ = node.typ;
        this.dataTypes[id] = typ;
        switch (typ) {
            case EnumToken.StyleSheetNodeType:
                this.flags[id] = EnumAstNodeStatus.HasChildren;
                break;
            case EnumToken.RuleNodeType:
            case EnumToken.KeyframesRuleNodeType:
                this.name[id] = this.internString((node.sel ?? node.nam ?? ""));
                this.flags[id] = EnumAstNodeStatus.HasChildren;
                if (typeof node.val === "string") {
                    this.stringValue[id] = this.internString(node.val);
                }
                break;
            case EnumToken.AtRuleNodeType:
            case EnumToken.KeyframesAtRuleNodeType:
                this.name[id] = this.internString(node.nam ?? "");
                this.stringValue[id] = this.internString(node.val ?? "");
                this.flags[id] = node.chi != null ? EnumAstNodeStatus.HasChildren : 0;
                break;
            case EnumToken.CommentNodeType:
            case EnumToken.CDOCOMMNodeType:
                this.stringValue[id] = this.internString(node.val ?? "");
                this.flags[id] = 0;
                break;
            default:
                // declaration like nodes
                this.name[id] = this.internString(node.nam ?? "");
                this.flags[id] = EnumAstNodeStatus.HasValues;
                if (Array.isArray(node.val)) {
                    for (const token of node.val) {
                        this.appendToken(id, typeof token === "number" ? token : this.fromObject(token));
                    }
                }
                break;
        }
        if (Array.isArray(node.tokens)) {
            for (const token of node.tokens) {
                this.appendToken(id, typeof token === "number" ? token : this.fromObject(token));
            }
        }
        // inlined: this.setState(id, node.state)
        this.flags[id] =
            (this.flags[id] & ~EnumAstNodeStatus.StateMask) | ((node.state ?? 0) & EnumAstNodeStatus.StateMask);
        const loc = node.loc;
        if (loc != null) {
            this.setLocation(id, loc.srcId, loc.sta, loc.end);
        }
        const errors = node.errors;
        if (errors != null && errors.length > 0) {
            this.setErrorList(id, errors);
        }
        if (Array.isArray(node.chi) && this.flags[id] & EnumAstNodeStatus.HasChildren) {
            for (const child of node.chi) {
                // inlined: this.appendChildren(id, typeof child == "number" ? child : this.fromObject(child))
                this.appendChildList(id, [typeof child === "number" ? child : this.fromObject(child)]);
            }
        }
        return id;
    }
    /**
     * create a token from a plain object
     * @param token
     */
    tokenFromObject(token) {
        const id = this.allocate();
        const typ = token.typ;
        const plain = token;
        this.dataTypes[id] = typ;
        if (typeof plain.nam === "string") {
            this.name[id] = this.internString(plain.nam);
        }
        if (typeof plain.unit === "string") {
            this.unit[id] = this.internString(plain.unit);
        }
        if (typeof plain.kin === "number") {
            // inlined: this.setColorType(id, plain.kin)
            this.colorType[id] = plain.kin;
        }
        if (typeof plain.cal === "string") {
            this.unit[id] = this.internString(plain.cal);
        }
        if (typeof plain.attr === "string") {
            this.unit[id] = this.internString(plain.attr);
        }
        if (typ === EnumToken.BinaryExpressionTokenType) {
            this.numericValue[id] = plain.op;
        }
        else if (typ === EnumToken.UnaryExpressionTokenType) {
            this.numericValue[id] = plain.sign;
            // inlined: this.appendChildren(id, typeof plain.val == "number" ? plain.val : this.fromObject(plain.val))
            this.appendChildList(id, [typeof plain.val === "number" ? plain.val : this.fromObject(plain.val)]);
        }
        else if (typ === EnumToken.FractionTokenType) {
            // inlined: this.appendChildren(id, typeof plain.l == "number" ? plain.l : this.fromObject(plain.l), typeof plain.r == "number" ? plain.r : this.fromObject(plain.r))
            this.appendChildList(id, [
                typeof plain.l === "number" ? plain.l : this.fromObject(plain.l),
                typeof plain.r === "number" ? plain.r : this.fromObject(plain.r),
            ]);
        }
        else if (typeof plain.val === "string") {
            if (numericTokenTypes.has(typ)) {
                // numeric value as a string
                this.numericValue[id] = +plain.val;
            }
            else {
                this.stringValue[id] = this.internString(plain.val);
            }
        }
        else if (typeof plain.val === "number") {
            this.numericValue[id] = plain.val;
        }
        else if (plain.val != null && typeof plain.val === "object" && !Array.isArray(plain.val)) {
            // fraction value
            this.setFraction(id, this.fromObject(plain.val));
        }
        else if (Array.isArray(plain.val) && typ !== EnumToken.MediaRangeQueryTokenType) {
            // declaration like tokens
            for (const child of plain.val) {
                this.appendToken(id, typeof child === "number" ? child : this.fromObject(child));
            }
        }
        if (Array.isArray(plain.chi)) {
            for (const child of plain.chi) {
                this.appendToken(id, typeof child === "number" ? child : this.fromObject(child));
            }
        }
        if (structuredTokenTypes.has(typ)) {
            const fields = [
                ["l", TokenField.L],
                ["r", TokenField.R],
                ["op", TokenField.Op],
                ["op1", TokenField.Op],
                ["op2", TokenField.Op2],
                ["val", TokenField.Val],
            ];
            for (const [key, field] of fields) {
                if (plain[key] == null) {
                    continue;
                }
                const values = Array.isArray(plain[key]) ? plain[key] : [plain[key]];
                const fieldTokens = [];
                for (const value of values) {
                    fieldTokens.push(typeof value === "number" ? value : this.fromObject(value));
                }
                // inlined: this.setField(id, field, ...fieldTokens)
                this.setTokenList(this.fieldList(id, field), fieldTokens);
            }
        }
        const loc = plain.loc;
        if (loc != null) {
            this.setLocation(id, loc.srcId, loc.sta, loc.end);
        }
        return id;
    }
    /**
     * expand a rule: the nested rules and at-rules are moved out of the rule, into `parent` before `before`.
     * the rule is detached when it has no children left
     * @param node
     * @param parent
     * @param before the expanded nodes are inserted before this child of parent. they are appended when 0
     */
    expandRule(node, parent, before) {
        if (this.flags[node] & skipStates) {
            return;
        }
        const ast = node;
        const sel = this.resolveString(this.name[ast]);
        const place = (child) => {
            if (before === 0) {
                this.appendChild(parent, child);
            }
            else {
                this.insertBefore(before, child);
            }
        };
        if (this.dataTypes[ast] === EnumToken.RuleNodeType) {
            let child = this.firstChild[ast];
            while (child !== 0) {
                const next = this.nextSibling[child];
                const typ = this.dataTypes[child];
                if (typ === EnumToken.RuleNodeType) {
                    const rule = child;
                    const ruleSel = this.resolveString(this.name[rule]);
                    // pseudo elements cannot be used with '&'
                    // https://www.w3.org/TR/css-nesting-1/#example-7145ff1e
                    const rules = splitRule(sel).filter((r) => r.every((t) => t !== ":before" && t !== ":after" && !t.startsWith("::")));
                    if (rules.length === 0) {
                        this.detach(rule);
                        child = next;
                        continue;
                    }
                    this.name[rule] = this.internString(expandSelector(rules, splitRule(ruleSel)));
                    // the selector was replaced
                    this.raw.delete(rule);
                    this.optimized.delete(rule);
                    place(rule);
                    this.expandRule(rule, parent, before);
                }
                else if (typ === EnumToken.AtRuleNodeType &&
                    (!(this.flags[child] & EnumAstNodeStatus.HasChildren) ||
                        this.stringEquals(this.name[child], "apply"))) ;
                else if (typ === EnumToken.AtRuleNodeType) {
                    const astAtRule = child;
                    const atRuleName = this.resolveString(this.name[astAtRule]);
                    if (atRuleName === "scope") {
                        const atRuleValue = this.resolveString(this.stringValue[astAtRule]);
                        if (atRuleValue.includes("&")) {
                            // inlined: this.setValueString(astAtRule, this.replaceCompound(atRuleValue, sel))
                            this.stringValue[astAtRule] = this.internString(this.replaceCompound(atRuleValue, sel));
                        }
                        let hasNesting = false;
                        for (let t = this.firstChild[astAtRule]; t !== 0; t = this.nextSibling[t]) {
                            if (this.dataTypes[t] === EnumToken.RuleNodeType &&
                                this.resolveString(this.name[t]).includes("&")) {
                                hasNesting = true;
                                break;
                            }
                        }
                        if (hasNesting) {
                            // expand the nested rules against the parent selector
                            const clone = this.clone(node);
                            this.moveChildren(astAtRule, clone);
                            this.expandRule(clone, astAtRule, 0);
                            // declarations stay in the at-rule, before the expanded rules
                            this.moveChildren(clone, astAtRule, this.firstChild[astAtRule]);
                        }
                        place(astAtRule);
                    }
                    else {
                        const clone = this.clone(ast);
                        // the rules are expanded inside the at-rule: [clone, ...expanded nodes]
                        this.moveChildren(astAtRule, clone);
                        this.expandRule(clone, astAtRule, 0);
                        if (this.firstChild[clone] !== 0) {
                            // the rule declarations are wrapped in the clone, before the expanded nodes
                            if (this.firstChild[astAtRule] === 0) {
                                this.appendChild(astAtRule, clone);
                            }
                            else {
                                this.insertBefore(this.firstChild[astAtRule], clone);
                            }
                        }
                        place(astAtRule);
                        // the expanded at-rules are moved after the at-rule
                        let r = this.firstChild[astAtRule];
                        while (r !== 0) {
                            const nextRule = this.nextSibling[r];
                            if (this.dataTypes[r] === EnumToken.AtRuleNodeType) {
                                if (this.flags[r] & EnumAstNodeStatus.HasChildren) {
                                    const val = this.resolveString(this.stringValue[astAtRule]);
                                    const rVal = this.resolveString(this.stringValue[r]);
                                    if (val !== "" && rVal !== "") {
                                        const rName = this.resolveString(this.name[r]);
                                        if (atRuleName === "media" && rName === "media") {
                                            // inlined: this.setValueString(r, val + " and " + rVal)
                                            this.stringValue[r] = this.internString(val + " and " + rVal);
                                        }
                                        else if (atRuleName === "layer" && rName === "layer") {
                                            // inlined: this.setValueString(r, val + "." + rVal)
                                            this.stringValue[r] = this.internString(val + "." + rVal);
                                        }
                                    }
                                    place(r);
                                }
                                else {
                                    this.detach(r);
                                }
                            }
                            r = nextRule;
                        }
                    }
                    if (this.firstChild[astAtRule] === 0) {
                        this.detach(astAtRule);
                    }
                }
                child = next;
            }
        }
        if (this.firstChild[ast] === 0) {
            this.detach(ast);
        }
    }
    /**
     * Replace the nesting selectors (`&`) of a compound selector with a selector
     *
     * @param selector
     * @param replace
     * @protected
     */
    replaceCompoundLiteral(selector, replace) {
        const tokens = [""];
        let i = 0;
        for (; i < selector.length; i++) {
            if (selector.charAt(i) === "&") {
                tokens.push("&", "");
            }
        }
        return tokens
            .sort((a, b) => {
            if (a === "&") {
                return 1;
            }
            return b === "&" ? -1 : 0;
        })
            .reduce((acc, curr) => acc + (curr === "&" ? replace : curr), "");
    }
}

export { Arena, AstArena, TokenField, arenaColumns, numericTokenTypes, structuredFields, structuredTokenTypes };
