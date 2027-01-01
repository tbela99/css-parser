/**
 * The validation errors of the nodes of an arena, stored as fixed size records in one typed array.
 *
 * The numbers and the interned string ids of an error are stored in its record: its action, its message, its syntax
 * when it is a string, the node it refers to and its location (a source index and an offset in the source, converted
 * to a line and a column when the error is read). The values that are not numbers or strings of the arena are kept in
 * a side table: a syntax that is an object (a validation token), an `Error`, the raw tokens, a location that is not
 * in a source of the arena and the properties that an error description does not define.
 *
 * Layout of the array (32 bits values):
 *
 * - header ({@link HEADER} values): see {@link Header}
 * - index: open addressing hash table of the nodes that have errors, 2 values per slot: node id (0 when the slot is
 *   empty) and first record of the node
 * - records ({@link RECORD} values each): see {@link Field}. record 0 is not used: 0 ends a list
 *
 * The errors are rare: the index has a slot per node that has errors, not a slot per node. The Rust port keeps the
 * same layout, the javascript bindings read it from the Rust memory without a call.
 *
 * @module
 * @internal
 */
import type { ErrorDescription } from "../@types/index.d.ts";

/**
 * the values of the header
 */
export const enum Header {
    /**
     * number of records used: the next record that is allocated when the free list is empty
     */
    Used = 0,
    /**
     * number of records the array can hold
     */
    Capacity = 1,
    /**
     * first free record, 0 when there is none. the free records are linked by {@link Field.Next}
     */
    Free = 2,
    /**
     * changed when the array is replaced (it grew): the views of the array must be created again
     */
    Generation = 3,
    /**
     * number of slots of the index, a power of 2
     */
    Slots = 4,
    /**
     * number of nodes that have errors
     */
    Count = 5,
}

/**
 * the fields of a record
 */
export const enum Field {
    /**
     * {@link ErrorFlag} values
     */
    Flags = 0,
    /**
     * interned id of the message
     */
    Message = 1,
    /**
     * interned id of the syntax, when it is a string
     */
    Syntax = 2,
    /**
     * id of the node the error refers to, 0 when there is none
     */
    Node = 3,
    /**
     * source index of the location
     */
    Source = 4,
    /**
     * offset of the location in its source
     */
    Offset = 5,
    /**
     * index + 1 of the side data of the error in {@link ErrorTable.extras}, 0 when there is none
     */
    Extra = 6,
    /**
     * next record of the node, 0 at the end of the list. the next free record of a free record
     */
    Next = 7,
}

/**
 * flags of a record
 */
export const enum ErrorFlag {
    /**
     * the action is `ignore`, `drop` otherwise
     */
    Ignore = 1,
    /**
     * the syntax is a string: its interned id is {@link Field.Syntax}
     */
    SyntaxText = 1 << 1,
    /**
     * the syntax is null
     */
    SyntaxNull = 1 << 2,
    /**
     * the error refers to a node: {@link Field.Node}. a null node is a node of 0 without the flag
     */
    HasNode = 1 << 3,
    /**
     * the node of the error is null
     */
    NodeNull = 1 << 4,
    /**
     * the location is a source index and an offset: {@link Field.Source} and {@link Field.Offset}
     */
    HasLocation = 1 << 5,
    /**
     * the message is not a string: it is in the side data
     */
    MessageExtra = 1 << 6,
}

/**
 * number of values of the header
 */
export const HEADER: number = 8;

/**
 * number of values of a record
 */
export const RECORD: number = 8;

/**
 * the side data of an error: the values that are not stored in its record
 */
export interface ErrorExtra {
    /**
     * a syntax that is not a string: a validation token
     */
    syntax?: unknown;
    /**
     * a location that is not an offset of a source of the arena
     */
    location?: unknown;
    /**
     * a message that is not a string
     */
    message?: unknown;
    /**
     * the other properties of the error, `error` and `rawTokens` included
     */
    rest?: Record<string, unknown>;
}

/**
 * what the table needs from its arena: the string table and the sources
 *
 * @internal
 */
export interface ErrorHost {
    /**
     * intern a string
     * @param value
     */
    internString(value: string): number;

    /**
     * the string of an interned id
     * @param id
     */
    resolveString(id: number): string;

    /**
     * the source index and the offset of a location, written to `out`. false when the location is not in a source of
     * the arena
     * @param location
     * @param node the node the error refers to: its offset is tried first
     * @param out
     */
    locateError(location: [string | null, number, number], node: number, out: Uint32Array): boolean;

    /**
     * the location of an offset of a source
     * @param source source index
     * @param offset
     */
    errorLocation(source: number, offset: number): [string | null, number, number];
}

/**
 * the properties of an error description that are stored in its record
 */
const recordKeys: ReadonlySet<string> = new Set(["action", "message", "syntax", "node", "location"]);

/**
 * the source index and the offset of a location, see {@link ErrorHost.locateError}
 */
const located: Uint32Array = new Uint32Array(2);

/**
 * the hash of a node id: its slot in an index of `mask + 1` slots
 * @param id
 * @param mask
 */
function slotOf(id: number, mask: number): number {
    return (Math.imul(id, 0x9e3779b1) >>> 0) & mask;
}

/**
 * The validation errors of the nodes of an arena, see the module description
 *
 * ```ts
 * table.set(arena, id, [{ action: "drop", message: "invalid value" }]);
 * table.get(arena, id); // [{ action: "drop", message: "invalid value" }]
 * ```
 *
 * @internal
 */
export class ErrorTable {
    /**
     * the header, the index and the records
     */
    data: Uint32Array;
    /**
     * the side data of the errors, see {@link Field.Extra}
     */
    extras: Array<ErrorExtra | undefined> = [];
    /**
     * free entries of {@link extras}
     */
    private freeExtras: number[] = [];
    /**
     * 1 bit per node id: the node may have errors. the index is not read for the other ids (the nodes that are recycled
     * or copied). a bit may be kept after the errors of the node are removed. not part of {@link data}: the bindings
     * read the index
     */
    private marks: Uint32Array = new Uint32Array(0);

    /**
     * the node may have errors, see {@link marks}
     * @param id
     */
    private marked(id: number): boolean {
        return id >>> 5 < this.marks.length && (this.marks[id >>> 5] & (1 << (id & 31))) !== 0;
    }

    /**
     * mark a node, see {@link marks}
     * @param id
     */
    private mark(id: number): void {
        if (id >>> 5 >= this.marks.length) {
            const marks: Uint32Array = new Uint32Array(Math.max((id >>> 5) + 1, this.marks.length * 2, 64));

            marks.set(this.marks);
            this.marks = marks;
        }

        this.marks[id >>> 5] |= 1 << (id & 31);
    }

    /**
     * @param slots initial number of slots of the index, a power of 2
     * @param capacity initial number of records
     */
    constructor(slots: number = 16, capacity: number = 16) {
        this.data = new Uint32Array(HEADER + slots * 2 + capacity * RECORD);
        this.data[Header.Used] = 1;
        this.data[Header.Capacity] = capacity;
        this.data[Header.Slots] = slots;
    }

    /**
     * number of nodes that have errors
     */
    get size(): number {
        return this.data[Header.Count];
    }

    /**
     * the node has errors
     * @param id
     */
    has(id: number): boolean {
        return this.marked(id) && this.data[Header.Count] !== 0 && this.head(id) !== 0;
    }

    /**
     * first record of the errors of a node, 0 when it has none
     * @param id
     */
    head(id: number): number {
        const data: Uint32Array = this.data;
        const mask: number = data[Header.Slots] - 1;
        let slot: number = slotOf(id, mask);

        while (true) {
            const key: number = data[HEADER + slot * 2];

            if (key === id) {
                return data[HEADER + slot * 2 + 1];
            }

            if (key === 0) {
                return 0;
            }

            slot = (slot + 1) & mask;
        }
    }

    /**
     * the ids of the nodes that have errors, in ascending order
     */
    ids(): number[] {
        const data: Uint32Array = this.data;
        const slots: number = data[Header.Slots];
        const ids: number[] = [];

        for (let slot = 0; slot < slots; slot++) {
            const key: number = data[HEADER + slot * 2];

            if (key !== 0) {
                ids.push(key);
            }
        }

        return ids.sort((a: number, b: number): number => a - b);
    }

    /**
     * the errors of a node: new error descriptions, null when the node has none
     * @param host
     * @param id
     */
    get(host: ErrorHost, id: number): ErrorDescription[] | null {
        if (this.data[Header.Count] === 0 || !this.marked(id)) {
            return null;
        }

        let record: number = this.head(id);

        if (record === 0) {
            return null;
        }

        const errors: ErrorDescription[] = [];

        while (record !== 0) {
            errors.push(this.read(host, record));
            record = this.data[this.offsetOf(record) + Field.Next];
        }

        return errors;
    }

    /**
     * replace the errors of a node. null or an empty list removes them
     * @param host
     * @param id
     * @param errors
     */
    set(host: ErrorHost, id: number, errors: readonly ErrorDescription[] | null | undefined): void {
        this.delete(id);

        if (errors == null || errors.length === 0) {
            return;
        }

        let first: number = 0;
        let last: number = 0;

        for (const error of errors) {
            // the error lists of some at-rules have undefined entries
            if (error == null) {
                continue;
            }

            const record: number = this.write(host, error);

            if (first === 0) {
                first = record;
            } else {
                this.data[this.offsetOf(last) + Field.Next] = record;
            }

            last = record;
        }

        if (first !== 0) {
            this.insert(id, first);
        }
    }

    /**
     * copy the errors of a node to another node of the same arena: the records are copied, no error description is
     * created
     * @param id
     * @param target
     */
    copy(id: number, target: number): void {
        if (this.data[Header.Count] === 0 || !this.marked(id)) {
            return;
        }

        let record: number = this.head(id);

        if (record === 0) {
            return;
        }

        this.delete(target);

        let first: number = 0;
        let last: number = 0;

        while (record !== 0) {
            const copy: number = this.allocate();
            // allocate() may replace the array
            const data: Uint32Array = this.data;
            const from: number = this.offsetOf(record);
            const to: number = this.offsetOf(copy);

            data.copyWithin(to, from, from + RECORD);
            data[to + Field.Next] = 0;

            if (data[from + Field.Extra] !== 0) {
                const extra: ErrorExtra = this.extras[data[from + Field.Extra] - 1]!;

                data[to + Field.Extra] = this.addExtra({ ...extra, rest: extra.rest == null ? undefined : { ...extra.rest } });
            }

            if (first === 0) {
                first = copy;
            } else {
                data[this.offsetOf(last) + Field.Next] = copy;
            }

            last = copy;
            record = data[from + Field.Next];
        }

        this.insert(target, first);
    }

    /**
     * remove the errors of a node
     * @param id
     * @returns the node had errors
     */
    delete(id: number): boolean {
        const data: Uint32Array = this.data;

        if (data[Header.Count] === 0 || !this.marked(id)) {
            return false;
        }

        this.marks[id >>> 5] &= ~(1 << (id & 31));

        const mask: number = data[Header.Slots] - 1;
        let slot: number = slotOf(id, mask);

        while (true) {
            const key: number = data[HEADER + slot * 2];

            if (key === 0) {
                return false;
            }

            if (key === id) {
                break;
            }

            slot = (slot + 1) & mask;
        }

        this.free(data[HEADER + slot * 2 + 1]);

        // backward shift deletion: no tombstone, the probe sequences stay contiguous
        let hole: number = slot;
        let next: number = (slot + 1) & mask;

        while (data[HEADER + next * 2] !== 0) {
            const home: number = slotOf(data[HEADER + next * 2], mask);

            // the entry at `next` may move to the hole when its home slot is not in (hole, next]
            if (((next - home) & mask) >= ((next - hole) & mask)) {
                data[HEADER + hole * 2] = data[HEADER + next * 2];
                data[HEADER + hole * 2 + 1] = data[HEADER + next * 2 + 1];
                hole = next;
            }

            next = (next + 1) & mask;
        }

        data[HEADER + hole * 2] = 0;
        data[HEADER + hole * 2 + 1] = 0;
        data[Header.Count]--;

        return true;
    }

    /**
     * free a list of records and their side data
     * @param record first record of the list
     */
    private free(record: number): void {
        const data: Uint32Array = this.data;

        while (record !== 0) {
            const offset: number = this.offsetOf(record);
            const next: number = data[offset + Field.Next];

            if (data[offset + Field.Extra] !== 0) {
                this.extras[data[offset + Field.Extra] - 1] = undefined;
                this.freeExtras.push(data[offset + Field.Extra] - 1);
            }

            data.fill(0, offset, offset + RECORD);
            data[offset + Field.Next] = data[Header.Free];
            data[Header.Free] = record;
            record = next;
        }
    }

    /**
     * remove every error
     */
    clear(): void {
        const generation: number = this.data[Header.Generation];

        this.data = new Uint32Array(HEADER + 16 * 2 + 16 * RECORD);
        this.data[Header.Used] = 1;
        this.data[Header.Capacity] = 16;
        this.data[Header.Slots] = 16;
        this.data[Header.Generation] = generation + 1;
        this.extras = [];
        this.freeExtras = [];
        this.marks = new Uint32Array(0);
    }

    /**
     * the errors of every node, see {@link ids}
     * @param host
     */
    entries(host: ErrorHost): Array<[number, ErrorDescription[]]> {
        return this.ids().map((id: number): [number, ErrorDescription[]] => [id, this.get(host, id)!]);
    }

    /**
     * offset of a record in {@link data}
     * @param record
     */
    private offsetOf(record: number): number {
        return HEADER + this.data[Header.Slots] * 2 + record * RECORD;
    }

    /**
     * add the first record of a node to the index
     * @param id
     * @param record
     */
    private insert(id: number, record: number): void {
        // the load factor is kept under 1/2
        if ((this.data[Header.Count] + 1) * 2 > this.data[Header.Slots]) {
            this.resize(this.data[Header.Slots] * 2, this.data[Header.Capacity]);
        }

        const data: Uint32Array = this.data;
        const mask: number = data[Header.Slots] - 1;
        let slot: number = slotOf(id, mask);

        while (data[HEADER + slot * 2] !== 0) {
            slot = (slot + 1) & mask;
        }

        data[HEADER + slot * 2] = id;
        data[HEADER + slot * 2 + 1] = record;
        data[Header.Count]++;
        this.mark(id);
    }

    /**
     * a free record
     */
    private allocate(): number {
        let data: Uint32Array = this.data;
        const free: number = data[Header.Free];

        if (free !== 0) {
            data[Header.Free] = data[this.offsetOf(free) + Field.Next];
            data[this.offsetOf(free) + Field.Next] = 0;
            return free;
        }

        if (data[Header.Used] === data[Header.Capacity]) {
            this.resize(data[Header.Slots], data[Header.Capacity] * 2);
            data = this.data;
        }

        return data[Header.Used]++;
    }

    /**
     * replace the array: the index is rebuilt with `slots` slots, the records are copied
     * @param slots
     * @param capacity
     */
    private resize(slots: number, capacity: number): void {
        const old: Uint32Array = this.data;
        const oldSlots: number = old[Header.Slots];
        const data: Uint32Array = new Uint32Array(HEADER + slots * 2 + capacity * RECORD);
        const mask: number = slots - 1;

        data.set(old.subarray(0, HEADER));
        data[Header.Slots] = slots;
        data[Header.Capacity] = capacity;
        data[Header.Generation] = old[Header.Generation] + 1;
        data.set(old.subarray(HEADER + oldSlots * 2), HEADER + slots * 2);

        for (let i = 0; i < oldSlots; i++) {
            const key: number = old[HEADER + i * 2];

            if (key !== 0) {
                let slot: number = slotOf(key, mask);

                while (data[HEADER + slot * 2] !== 0) {
                    slot = (slot + 1) & mask;
                }

                data[HEADER + slot * 2] = key;
                data[HEADER + slot * 2 + 1] = old[HEADER + i * 2 + 1];
            }
        }

        this.data = data;
    }

    /**
     * store side data
     * @param extra
     * @returns its index + 1
     */
    private addExtra(extra: ErrorExtra): number {
        const index: number = this.freeExtras.length > 0 ? this.freeExtras.pop()! : this.extras.length;

        this.extras[index] = extra;
        return index + 1;
    }

    /**
     * store an error description in a new record
     * @param host
     * @param error
     */
    private write(host: ErrorHost, error: ErrorDescription): number {
        const record: number = this.allocate();
        let extra: ErrorExtra | null = null;
        let flags: number = error.action === "ignore" ? ErrorFlag.Ignore : 0;
        let message: number = 0;
        let syntax: number = 0;
        let node: number = 0;
        let source: number = 0;
        let offset: number = 0;

        if (typeof error.message === "string") {
            message = host.internString(error.message);
        } else {
            flags |= ErrorFlag.MessageExtra;
            (extra ??= {}).message = error.message;
        }

        if (typeof error.syntax === "string") {
            flags |= ErrorFlag.SyntaxText;
            syntax = host.internString(error.syntax);
        } else if (error.syntax === null) {
            flags |= ErrorFlag.SyntaxNull;
        } else if (error.syntax !== undefined) {
            (extra ??= {}).syntax = error.syntax;
        }

        if (typeof error.node === "number") {
            flags |= ErrorFlag.HasNode;
            node = error.node;
        } else if (error.node === null) {
            flags |= ErrorFlag.NodeNull;
        } else if (error.node !== undefined) {
            (extra ??= {}).rest = { node: error.node };
        }

        if (error.location !== undefined) {
            const location = error.location;

            if (
                Array.isArray(location) &&
                location.length === 3 &&
                host.locateError(location as [string | null, number, number], node, located)
            ) {
                flags |= ErrorFlag.HasLocation;
                source = located[0];
                offset = located[1];
            } else {
                (extra ??= {}).location = location;
            }
        }

        for (const key in error) {
            if (!recordKeys.has(key) && (error as unknown as Record<string, unknown>)[key] !== undefined) {
                ((extra ??= {}).rest ??= {})[key] = (error as unknown as Record<string, unknown>)[key];
            }
        }

        const data: Uint32Array = this.data;
        const at: number = this.offsetOf(record);

        data[at + Field.Flags] = flags;
        data[at + Field.Message] = message;
        data[at + Field.Syntax] = syntax;
        data[at + Field.Node] = node;
        data[at + Field.Source] = source;
        data[at + Field.Offset] = offset;
        data[at + Field.Extra] = extra === null ? 0 : this.addExtra(extra);
        data[at + Field.Next] = 0;

        return record;
    }

    /**
     * the error description of a record
     * @param host
     * @param record
     */
    private read(host: ErrorHost, record: number): ErrorDescription {
        const data: Uint32Array = this.data;
        const at: number = this.offsetOf(record);
        const flags: number = data[at + Field.Flags];
        const extra: ErrorExtra | undefined =
            data[at + Field.Extra] === 0 ? undefined : this.extras[data[at + Field.Extra] - 1];
        const error: ErrorDescription = {
            action: flags & ErrorFlag.Ignore ? "ignore" : "drop",
            message: flags & ErrorFlag.MessageExtra ? (extra!.message as string) : host.resolveString(data[at + Field.Message]),
        };

        if (flags & ErrorFlag.SyntaxText) {
            error.syntax = host.resolveString(data[at + Field.Syntax]);
        } else if (flags & ErrorFlag.SyntaxNull) {
            error.syntax = null;
        } else if (extra?.syntax !== undefined) {
            error.syntax = extra.syntax as ErrorDescription["syntax"];
        }

        if (flags & ErrorFlag.HasNode) {
            error.node = data[at + Field.Node];
        } else if (flags & ErrorFlag.NodeNull) {
            error.node = null;
        }

        if (flags & ErrorFlag.HasLocation) {
            error.location = host.errorLocation(data[at + Field.Source], data[at + Field.Offset]);
        } else if (extra?.location !== undefined) {
            error.location = extra.location as ErrorDescription["location"];
        }

        if (extra?.rest != null) {
            Object.assign(error, extra.rest);
        }

        return error;
    }

    /**
     * replace the node ids of the records, see {@link AstArena.compact}: the nodes that are dropped lose their errors,
     * the node an error refers to is replaced by its new id, or null when it is dropped
     * @param mapping old id to new id, 0 when the node is dropped
     */
    remap(mapping: Uint32Array): void {
        let data: Uint32Array = this.data;
        const slots: number = data[Header.Slots];
        const entries: Array<[number, number]> = [];

        for (let slot = 0; slot < slots; slot++) {
            const key: number = data[HEADER + slot * 2];

            if (key !== 0) {
                entries.push([key, data[HEADER + slot * 2 + 1]]);
            }
        }

        // the index is rebuilt with the new ids
        data.fill(0, HEADER, HEADER + slots * 2);
        data[Header.Count] = 0;
        this.marks = new Uint32Array(0);

        for (const [key, first] of entries) {
            const target: number = key < mapping.length ? mapping[key] : 0;
            let record: number = first;

            // insert() replaces the array when it grows
            data = this.data;

            if (target === 0) {
                // the node is dropped: its errors are removed
                this.free(first);
                continue;
            }

            while (record !== 0) {
                const at: number = this.offsetOf(record);

                if (data[at + Field.Flags] & ErrorFlag.HasNode) {
                    const node: number = data[at + Field.Node];
                    const mapped: number = node < mapping.length ? mapping[node] : 0;

                    if (mapped === 0) {
                        data[at + Field.Flags] = (data[at + Field.Flags] & ~ErrorFlag.HasNode) | ErrorFlag.NodeNull;
                        data[at + Field.Node] = 0;
                    } else {
                        data[at + Field.Node] = mapped;
                    }
                }

                record = data[at + Field.Next];
            }

            this.insert(target, first);
        }
    }

    /**
     * replace the interned string ids of the records after the string table is compacted
     * @param mapping old string id to new string id
     */
    remapStrings(mapping: Uint32Array): void {
        const data: Uint32Array = this.data;
        const used: number = data[Header.Used];

        for (let record = 1; record < used; record++) {
            const at: number = this.offsetOf(record);

            data[at + Field.Message] = mapping[data[at + Field.Message]];

            if (data[at + Field.Flags] & ErrorFlag.SyntaxText) {
                data[at + Field.Syntax] = mapping[data[at + Field.Syntax]];
            }
        }
    }

    /**
     * mark the interned string ids the records use, see {@link AstArena.compact}
     * @param used 1 for the ids that are kept
     */
    markStrings(used: Uint8Array): void {
        const data: Uint32Array = this.data;
        const count: number = data[Header.Used];

        for (let record = 1; record < count; record++) {
            const at: number = this.offsetOf(record);

            // free records have no flags and a message of 0: the empty string is always kept
            used[data[at + Field.Message]] = 1;

            if (data[at + Field.Flags] & ErrorFlag.SyntaxText) {
                used[data[at + Field.Syntax]] = 1;
            }
        }
    }
}
