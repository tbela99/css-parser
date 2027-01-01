import { EnumToken } from "../ast/types.ts";
import type { AstArena } from "../ast/arena.ts";
import type { Token } from "../@types/index.d.ts";
import type { Tokenizer } from "./tokenize.ts";
import { allocateToken } from "./parse.ts";
import { isFunctionDefType } from "../syntax/constants.ts";

/**
 * the tokens of a source as two columns: their type and their end offset. the offsets are 32-bit, they are not packed
 * with the type: a source larger than 16 MiB keeps its offsets. a token starts where the previous token ends, the
 * first token at {@link TokenStream.start}. a token becomes a node of the arena when it is read, see
 * {@link TokenStream.materialize}
 * @internal prototype
 */
export class TokenStream {
    /**
     * the type of the tokens, see {@link EnumToken}
     */
    public kinds: Uint8Array;
    /**
     * the end offset of the tokens, in code units
     */
    public ends: Uint32Array;
    /**
     * the id of the node of the tokens in the arena, 0 when it is not created yet
     */
    public ids: Uint32Array;
    /**
     * the number of tokens
     */
    public count: number = 0;
    /**
     * the offset of the first token
     */
    public start: number = 0;
    /**
     * the length of the source, in code units
     */
    public length: number = 0;

    /**
     * @param capacity the number of tokens the columns have room for, they grow
     */
    constructor(capacity: number = 1024) {
        this.kinds = new Uint8Array(capacity);
        this.ends = new Uint32Array(capacity);
        this.ids = new Uint32Array(0);
    }

    /**
     * the start offset of a token
     * @param index
     */
    tokenStart(index: number): number {
        if (index === 0) {
            return this.start;
        }

        // the span of a function ends before its `(`: `var(` is `var`
        return this.ends[index - 1] + (isFunctionDefType(this.kinds[index - 1]) ? 1 : 0);
    }

    /**
     * append a token
     * @param kind
     * @param end
     */
    push(kind: EnumToken, end: number): void {
        if (this.count === this.kinds.length) {
            this.grow(this.count * 2);
        }

        this.kinds[this.count] = kind;
        this.ends[this.count++] = end;
    }

    /**
     * the node of a token in the arena: it is created the first time it is read, from the range of the token, the same
     * id is returned after. `reader`: a range tokenizer of the source (see `Tokenizer.rangeTokenizer()`)
     * @param arena
     * @param reader
     * @param sourceIndex the index of the source in the arena
     * @param index
     */
    materialize(arena: AstArena, reader: Tokenizer, sourceIndex: number, index: number): Token {
        if (this.ids.length < this.count) {
            const ids: Uint32Array = new Uint32Array(this.kinds.length);

            ids.set(this.ids);
            this.ids = ids;
        }

        let id: number = this.ids[index];

        if (id === 0) {
            // the range ends at the end of the source: a token can depend on the code units after it (`#404{`). a url
            // follows `url(`
            reader.range(
                this.tokenStart(index),
                this.length,
                index > 0 && this.kinds[index - 1] === EnumToken.UrlFunctionTokenDefType
                    ? EnumToken.UrlFunctionTokenDefType
                    : null,
            );
            reader.next();
            id = this.ids[index] = allocateToken(arena, reader, sourceIndex);
            // the type of a token can depend on the tokens before it (`-` in `calc(1px - 2px)`): the type of the stream
            arena.dataTypes[id] = this.kinds[index];
        }

        return id;
    }

    /**
     * grow the columns
     * @param capacity
     */
    private grow(capacity: number): void {
        const kinds: Uint8Array = new Uint8Array(capacity);
        const ends: Uint32Array = new Uint32Array(capacity);

        kinds.set(this.kinds);
        ends.set(this.ends);
        this.kinds = kinds;
        this.ends = ends;
    }
}

/**
 * tokenize a source into a {@link TokenStream}: no node is created, no string is interned
 * @param tokenizer
 * @internal prototype
 */
export function tokenizeStream(tokenizer: Tokenizer): TokenStream {
    const stream: TokenStream = new TokenStream(Math.max(1024, tokenizer.streamLength >> 2));

    // the offset before the first token: the span of a token may not include its first code unit (`@` of an at-rule)
    stream.start = tokenizer.position;
    stream.length = tokenizer.streamLength;

    // inlined: tokenizer.done()
    while (!(tokenizer.typ === EnumToken.EOF)) {
        tokenizer.next();

        if ((tokenizer.typ as EnumToken) === EnumToken.EOF) {
            break;
        }

        stream.push(tokenizer.typ as EnumToken, tokenizer.end as number);
    }

    return stream;
}
