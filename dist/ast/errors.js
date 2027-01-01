/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
/**
 * the values of the header
 */
var Header;
(function (Header) {
    /**
     * number of records used: the next record that is allocated when the free list is empty
     */
    Header[Header["Used"] = 0] = "Used";
    /**
     * number of records the array can hold
     */
    Header[Header["Capacity"] = 1] = "Capacity";
    /**
     * first free record, 0 when there is none. the free records are linked by {@link Field.Next}
     */
    Header[Header["Free"] = 2] = "Free";
    /**
     * changed when the array is replaced (it grew): the views of the array must be created again
     */
    Header[Header["Generation"] = 3] = "Generation";
    /**
     * number of slots of the index, a power of 2
     */
    Header[Header["Slots"] = 4] = "Slots";
    /**
     * number of nodes that have errors
     */
    Header[Header["Count"] = 5] = "Count";
})(Header || (Header = {}));
/**
 * the fields of a record
 */
var Field;
(function (Field) {
    /**
     * {@link ErrorFlag} values
     */
    Field[Field["Flags"] = 0] = "Flags";
    /**
     * interned id of the message
     */
    Field[Field["Message"] = 1] = "Message";
    /**
     * interned id of the syntax, when it is a string
     */
    Field[Field["Syntax"] = 2] = "Syntax";
    /**
     * id of the node the error refers to, 0 when there is none
     */
    Field[Field["Node"] = 3] = "Node";
    /**
     * source index of the location
     */
    Field[Field["Source"] = 4] = "Source";
    /**
     * offset of the location in its source
     */
    Field[Field["Offset"] = 5] = "Offset";
    /**
     * index + 1 of the side data of the error in {@link ErrorTable.extras}, 0 when there is none
     */
    Field[Field["Extra"] = 6] = "Extra";
    /**
     * next record of the node, 0 at the end of the list. the next free record of a free record
     */
    Field[Field["Next"] = 7] = "Next";
})(Field || (Field = {}));
/**
 * flags of a record
 */
var ErrorFlag;
(function (ErrorFlag) {
    /**
     * the action is `ignore`, `drop` otherwise
     */
    ErrorFlag[ErrorFlag["Ignore"] = 1] = "Ignore";
    /**
     * the syntax is a string: its interned id is {@link Field.Syntax}
     */
    ErrorFlag[ErrorFlag["SyntaxText"] = 2] = "SyntaxText";
    /**
     * the syntax is null
     */
    ErrorFlag[ErrorFlag["SyntaxNull"] = 4] = "SyntaxNull";
    /**
     * the error refers to a node: {@link Field.Node}. a null node is a node of 0 without the flag
     */
    ErrorFlag[ErrorFlag["HasNode"] = 8] = "HasNode";
    /**
     * the node of the error is null
     */
    ErrorFlag[ErrorFlag["NodeNull"] = 16] = "NodeNull";
    /**
     * the location is a source index and an offset: {@link Field.Source} and {@link Field.Offset}
     */
    ErrorFlag[ErrorFlag["HasLocation"] = 32] = "HasLocation";
    /**
     * the message is not a string: it is in the side data
     */
    ErrorFlag[ErrorFlag["MessageExtra"] = 64] = "MessageExtra";
})(ErrorFlag || (ErrorFlag = {}));
/**
 * number of values of the header
 */
const HEADER = 8;
/**
 * number of values of a record
 */
const RECORD = 8;
/**
 * the properties of an error description that are stored in its record
 */
const recordKeys = new Set(["action", "message", "syntax", "node", "location"]);
/**
 * the source index and the offset of a location, see {@link ErrorHost.locateError}
 */
const located = new Uint32Array(2);
/**
 * the hash of a node id: its slot in an index of `mask + 1` slots
 * @param id
 * @param mask
 */
function slotOf(id, mask) {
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
class ErrorTable {
    /**
     * the header, the index and the records
     */
    data;
    /**
     * the side data of the errors, see {@link Field.Extra}
     */
    extras = [];
    /**
     * free entries of {@link extras}
     */
    freeExtras = [];
    /**
     * 1 bit per node id: the node may have errors. the index is not read for the other ids (the nodes that are recycled
     * or copied). a bit may be kept after the errors of the node are removed. not part of {@link data}: the bindings
     * read the index
     */
    marks = new Uint32Array(0);
    /**
     * the node may have errors, see {@link marks}
     * @param id
     */
    marked(id) {
        return id >>> 5 < this.marks.length && (this.marks[id >>> 5] & (1 << (id & 31))) !== 0;
    }
    /**
     * mark a node, see {@link marks}
     * @param id
     */
    mark(id) {
        if (id >>> 5 >= this.marks.length) {
            const marks = new Uint32Array(Math.max((id >>> 5) + 1, this.marks.length * 2, 64));
            marks.set(this.marks);
            this.marks = marks;
        }
        this.marks[id >>> 5] |= 1 << (id & 31);
    }
    /**
     * @param slots initial number of slots of the index, a power of 2
     * @param capacity initial number of records
     */
    constructor(slots = 16, capacity = 16) {
        this.data = new Uint32Array(HEADER + slots * 2 + capacity * RECORD);
        this.data[0 /* Header.Used */] = 1;
        this.data[1 /* Header.Capacity */] = capacity;
        this.data[4 /* Header.Slots */] = slots;
    }
    /**
     * number of nodes that have errors
     */
    get size() {
        return this.data[5 /* Header.Count */];
    }
    /**
     * the node has errors
     * @param id
     */
    has(id) {
        return this.marked(id) && this.data[5 /* Header.Count */] !== 0 && this.head(id) !== 0;
    }
    /**
     * first record of the errors of a node, 0 when it has none
     * @param id
     */
    head(id) {
        const data = this.data;
        const mask = data[4 /* Header.Slots */] - 1;
        let slot = slotOf(id, mask);
        while (true) {
            const key = data[HEADER + slot * 2];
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
    ids() {
        const data = this.data;
        const slots = data[4 /* Header.Slots */];
        const ids = [];
        for (let slot = 0; slot < slots; slot++) {
            const key = data[HEADER + slot * 2];
            if (key !== 0) {
                ids.push(key);
            }
        }
        return ids.sort((a, b) => a - b);
    }
    /**
     * the errors of a node: new error descriptions, null when the node has none
     * @param host
     * @param id
     */
    get(host, id) {
        if (this.data[5 /* Header.Count */] === 0 || !this.marked(id)) {
            return null;
        }
        let record = this.head(id);
        if (record === 0) {
            return null;
        }
        const errors = [];
        while (record !== 0) {
            errors.push(this.read(host, record));
            record = this.data[this.offsetOf(record) + 7 /* Field.Next */];
        }
        return errors;
    }
    /**
     * replace the errors of a node. null or an empty list removes them
     * @param host
     * @param id
     * @param errors
     */
    set(host, id, errors) {
        this.delete(id);
        if (errors == null || errors.length === 0) {
            return;
        }
        let first = 0;
        let last = 0;
        for (const error of errors) {
            // the error lists of some at-rules have undefined entries
            if (error == null) {
                continue;
            }
            const record = this.write(host, error);
            if (first === 0) {
                first = record;
            }
            else {
                this.data[this.offsetOf(last) + 7 /* Field.Next */] = record;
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
    copy(id, target) {
        if (this.data[5 /* Header.Count */] === 0 || !this.marked(id)) {
            return;
        }
        let record = this.head(id);
        if (record === 0) {
            return;
        }
        this.delete(target);
        let first = 0;
        let last = 0;
        while (record !== 0) {
            const copy = this.allocate();
            // allocate() may replace the array
            const data = this.data;
            const from = this.offsetOf(record);
            const to = this.offsetOf(copy);
            data.copyWithin(to, from, from + RECORD);
            data[to + 7 /* Field.Next */] = 0;
            if (data[from + 6 /* Field.Extra */] !== 0) {
                const extra = this.extras[data[from + 6 /* Field.Extra */] - 1];
                data[to + 6 /* Field.Extra */] = this.addExtra({ ...extra, rest: extra.rest == null ? undefined : { ...extra.rest } });
            }
            if (first === 0) {
                first = copy;
            }
            else {
                data[this.offsetOf(last) + 7 /* Field.Next */] = copy;
            }
            last = copy;
            record = data[from + 7 /* Field.Next */];
        }
        this.insert(target, first);
    }
    /**
     * remove the errors of a node
     * @param id
     * @returns the node had errors
     */
    delete(id) {
        const data = this.data;
        if (data[5 /* Header.Count */] === 0 || !this.marked(id)) {
            return false;
        }
        this.marks[id >>> 5] &= ~(1 << (id & 31));
        const mask = data[4 /* Header.Slots */] - 1;
        let slot = slotOf(id, mask);
        while (true) {
            const key = data[HEADER + slot * 2];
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
        let hole = slot;
        let next = (slot + 1) & mask;
        while (data[HEADER + next * 2] !== 0) {
            const home = slotOf(data[HEADER + next * 2], mask);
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
        data[5 /* Header.Count */]--;
        return true;
    }
    /**
     * free a list of records and their side data
     * @param record first record of the list
     */
    free(record) {
        const data = this.data;
        while (record !== 0) {
            const offset = this.offsetOf(record);
            const next = data[offset + 7 /* Field.Next */];
            if (data[offset + 6 /* Field.Extra */] !== 0) {
                this.extras[data[offset + 6 /* Field.Extra */] - 1] = undefined;
                this.freeExtras.push(data[offset + 6 /* Field.Extra */] - 1);
            }
            data.fill(0, offset, offset + RECORD);
            data[offset + 7 /* Field.Next */] = data[2 /* Header.Free */];
            data[2 /* Header.Free */] = record;
            record = next;
        }
    }
    /**
     * remove every error
     */
    clear() {
        const generation = this.data[3 /* Header.Generation */];
        this.data = new Uint32Array(HEADER + 16 * 2 + 16 * RECORD);
        this.data[0 /* Header.Used */] = 1;
        this.data[1 /* Header.Capacity */] = 16;
        this.data[4 /* Header.Slots */] = 16;
        this.data[3 /* Header.Generation */] = generation + 1;
        this.extras = [];
        this.freeExtras = [];
        this.marks = new Uint32Array(0);
    }
    /**
     * the errors of every node, see {@link ids}
     * @param host
     */
    entries(host) {
        return this.ids().map((id) => [id, this.get(host, id)]);
    }
    /**
     * offset of a record in {@link data}
     * @param record
     */
    offsetOf(record) {
        return HEADER + this.data[4 /* Header.Slots */] * 2 + record * RECORD;
    }
    /**
     * add the first record of a node to the index
     * @param id
     * @param record
     */
    insert(id, record) {
        // the load factor is kept under 1/2
        if ((this.data[5 /* Header.Count */] + 1) * 2 > this.data[4 /* Header.Slots */]) {
            this.resize(this.data[4 /* Header.Slots */] * 2, this.data[1 /* Header.Capacity */]);
        }
        const data = this.data;
        const mask = data[4 /* Header.Slots */] - 1;
        let slot = slotOf(id, mask);
        while (data[HEADER + slot * 2] !== 0) {
            slot = (slot + 1) & mask;
        }
        data[HEADER + slot * 2] = id;
        data[HEADER + slot * 2 + 1] = record;
        data[5 /* Header.Count */]++;
        this.mark(id);
    }
    /**
     * a free record
     */
    allocate() {
        let data = this.data;
        const free = data[2 /* Header.Free */];
        if (free !== 0) {
            data[2 /* Header.Free */] = data[this.offsetOf(free) + 7 /* Field.Next */];
            data[this.offsetOf(free) + 7 /* Field.Next */] = 0;
            return free;
        }
        if (data[0 /* Header.Used */] === data[1 /* Header.Capacity */]) {
            this.resize(data[4 /* Header.Slots */], data[1 /* Header.Capacity */] * 2);
            data = this.data;
        }
        return data[0 /* Header.Used */]++;
    }
    /**
     * replace the array: the index is rebuilt with `slots` slots, the records are copied
     * @param slots
     * @param capacity
     */
    resize(slots, capacity) {
        const old = this.data;
        const oldSlots = old[4 /* Header.Slots */];
        const data = new Uint32Array(HEADER + slots * 2 + capacity * RECORD);
        const mask = slots - 1;
        data.set(old.subarray(0, HEADER));
        data[4 /* Header.Slots */] = slots;
        data[1 /* Header.Capacity */] = capacity;
        data[3 /* Header.Generation */] = old[3 /* Header.Generation */] + 1;
        data.set(old.subarray(HEADER + oldSlots * 2), HEADER + slots * 2);
        for (let i = 0; i < oldSlots; i++) {
            const key = old[HEADER + i * 2];
            if (key !== 0) {
                let slot = slotOf(key, mask);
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
    addExtra(extra) {
        const index = this.freeExtras.length > 0 ? this.freeExtras.pop() : this.extras.length;
        this.extras[index] = extra;
        return index + 1;
    }
    /**
     * store an error description in a new record
     * @param host
     * @param error
     */
    write(host, error) {
        const record = this.allocate();
        let extra = null;
        let flags = error.action === "ignore" ? 1 /* ErrorFlag.Ignore */ : 0;
        let message = 0;
        let syntax = 0;
        let node = 0;
        let source = 0;
        let offset = 0;
        if (typeof error.message === "string") {
            message = host.internString(error.message);
        }
        else {
            flags |= 64 /* ErrorFlag.MessageExtra */;
            (extra ??= {}).message = error.message;
        }
        if (typeof error.syntax === "string") {
            flags |= 2 /* ErrorFlag.SyntaxText */;
            syntax = host.internString(error.syntax);
        }
        else if (error.syntax === null) {
            flags |= 4 /* ErrorFlag.SyntaxNull */;
        }
        else if (error.syntax !== undefined) {
            (extra ??= {}).syntax = error.syntax;
        }
        if (typeof error.node === "number") {
            flags |= 8 /* ErrorFlag.HasNode */;
            node = error.node;
        }
        else if (error.node === null) {
            flags |= 16 /* ErrorFlag.NodeNull */;
        }
        else if (error.node !== undefined) {
            (extra ??= {}).rest = { node: error.node };
        }
        if (error.location !== undefined) {
            const location = error.location;
            if (Array.isArray(location) &&
                location.length === 3 &&
                host.locateError(location, node, located)) {
                flags |= 32 /* ErrorFlag.HasLocation */;
                source = located[0];
                offset = located[1];
            }
            else {
                (extra ??= {}).location = location;
            }
        }
        for (const key in error) {
            if (!recordKeys.has(key) && error[key] !== undefined) {
                ((extra ??= {}).rest ??= {})[key] = error[key];
            }
        }
        const data = this.data;
        const at = this.offsetOf(record);
        data[at + 0 /* Field.Flags */] = flags;
        data[at + 1 /* Field.Message */] = message;
        data[at + 2 /* Field.Syntax */] = syntax;
        data[at + 3 /* Field.Node */] = node;
        data[at + 4 /* Field.Source */] = source;
        data[at + 5 /* Field.Offset */] = offset;
        data[at + 6 /* Field.Extra */] = extra === null ? 0 : this.addExtra(extra);
        data[at + 7 /* Field.Next */] = 0;
        return record;
    }
    /**
     * the error description of a record
     * @param host
     * @param record
     */
    read(host, record) {
        const data = this.data;
        const at = this.offsetOf(record);
        const flags = data[at + 0 /* Field.Flags */];
        const extra = data[at + 6 /* Field.Extra */] === 0 ? undefined : this.extras[data[at + 6 /* Field.Extra */] - 1];
        const error = {
            action: flags & 1 /* ErrorFlag.Ignore */ ? "ignore" : "drop",
            message: flags & 64 /* ErrorFlag.MessageExtra */ ? extra.message : host.resolveString(data[at + 1 /* Field.Message */]),
        };
        if (flags & 2 /* ErrorFlag.SyntaxText */) {
            error.syntax = host.resolveString(data[at + 2 /* Field.Syntax */]);
        }
        else if (flags & 4 /* ErrorFlag.SyntaxNull */) {
            error.syntax = null;
        }
        else if (extra?.syntax !== undefined) {
            error.syntax = extra.syntax;
        }
        if (flags & 8 /* ErrorFlag.HasNode */) {
            error.node = data[at + 3 /* Field.Node */];
        }
        else if (flags & 16 /* ErrorFlag.NodeNull */) {
            error.node = null;
        }
        if (flags & 32 /* ErrorFlag.HasLocation */) {
            error.location = host.errorLocation(data[at + 4 /* Field.Source */], data[at + 5 /* Field.Offset */]);
        }
        else if (extra?.location !== undefined) {
            error.location = extra.location;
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
    remap(mapping) {
        let data = this.data;
        const slots = data[4 /* Header.Slots */];
        const entries = [];
        for (let slot = 0; slot < slots; slot++) {
            const key = data[HEADER + slot * 2];
            if (key !== 0) {
                entries.push([key, data[HEADER + slot * 2 + 1]]);
            }
        }
        // the index is rebuilt with the new ids
        data.fill(0, HEADER, HEADER + slots * 2);
        data[5 /* Header.Count */] = 0;
        this.marks = new Uint32Array(0);
        for (const [key, first] of entries) {
            const target = key < mapping.length ? mapping[key] : 0;
            let record = first;
            // insert() replaces the array when it grows
            data = this.data;
            if (target === 0) {
                // the node is dropped: its errors are removed
                this.free(first);
                continue;
            }
            while (record !== 0) {
                const at = this.offsetOf(record);
                if (data[at + 0 /* Field.Flags */] & 8 /* ErrorFlag.HasNode */) {
                    const node = data[at + 3 /* Field.Node */];
                    const mapped = node < mapping.length ? mapping[node] : 0;
                    if (mapped === 0) {
                        data[at + 0 /* Field.Flags */] = (data[at + 0 /* Field.Flags */] & -9 /* ErrorFlag.HasNode */) | 16 /* ErrorFlag.NodeNull */;
                        data[at + 3 /* Field.Node */] = 0;
                    }
                    else {
                        data[at + 3 /* Field.Node */] = mapped;
                    }
                }
                record = data[at + 7 /* Field.Next */];
            }
            this.insert(target, first);
        }
    }
    /**
     * replace the interned string ids of the records after the string table is compacted
     * @param mapping old string id to new string id
     */
    remapStrings(mapping) {
        const data = this.data;
        const used = data[0 /* Header.Used */];
        for (let record = 1; record < used; record++) {
            const at = this.offsetOf(record);
            data[at + 1 /* Field.Message */] = mapping[data[at + 1 /* Field.Message */]];
            if (data[at + 0 /* Field.Flags */] & 2 /* ErrorFlag.SyntaxText */) {
                data[at + 2 /* Field.Syntax */] = mapping[data[at + 2 /* Field.Syntax */]];
            }
        }
    }
    /**
     * mark the interned string ids the records use, see {@link AstArena.compact}
     * @param used 1 for the ids that are kept
     */
    markStrings(used) {
        const data = this.data;
        const count = data[0 /* Header.Used */];
        for (let record = 1; record < count; record++) {
            const at = this.offsetOf(record);
            // free records have no flags and a message of 0: the empty string is always kept
            used[data[at + 1 /* Field.Message */]] = 1;
            if (data[at + 0 /* Field.Flags */] & 2 /* ErrorFlag.SyntaxText */) {
                used[data[at + 2 /* Field.Syntax */]] = 1;
            }
        }
    }
}

export { ErrorFlag, ErrorTable, Field, HEADER, Header, RECORD };
