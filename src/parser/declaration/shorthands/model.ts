import { isWildCardType } from "../../../syntax/constants.ts";
import type { AstDeclaration, ShorthandMapType, Token } from "../../../@types/index.d.ts";
import { EnumToken } from "../../../ast/types.ts";
import { renderValue } from "../../../printer/render.ts";
import { lowercase } from "../../utils/text.ts";
import { parseString } from "../../parse.ts";
import { PropertyMap } from "../map.ts";
import { PropertySet } from "../set.ts";
import { getConfig } from "../../utils/config.ts";
import type { PropertiesConfig } from "../../../@types/config.d.ts";
import type { ShorthandPropertyType } from "../../../@types/index.d.ts";
import type { DeclarationMemo } from "../list.ts";
import type { AstArena } from "../../../ast/arena.ts";

const propertiesConfig: PropertiesConfig = getConfig();

/**
 * the values of the longhands of an item of a shorthand: the tokens of each longhand, without the whitespace and the
 * comments
 */
export type Item = Record<string, Token[]>;

/**
 * the values set by a value of a shorthand, or by an item of a list
 */
export interface Parsed {
    /**
     * the values of the longhands that are set, the omitted longhands are not set
     */
    values: Item;
    /**
     * the parts of the value, in the order they are written: the value is minified in this order, see
     * {@link ShorthandModel.serialize}
     */
    order: string[];
}

/**
 * the grammar of a shorthand: the values of the shorthand are parsed into the values of its longhands, and the
 * longhands are serialized into the shortest value of the shorthand
 *
 * @internal
 */
export interface ShorthandModel {
    /**
     * the name of the shorthand
     */
    readonly shorthand: string;
    /**
     * the longhands set by the shorthand
     */
    readonly longhands: readonly string[];
    /**
     * the value is a comma separated list: the longhand whose number of items is the number of items of the shorthand
     * (coordinated value lists)
     */
    readonly coordinator?: string;
    /**
     * the longhands of a list that are not lists: they are a value of the last item (`background-color`)
     */
    readonly last?: readonly string[];
    /**
     * the shorthands of some longhands (`grid-row` and `grid-column` in `grid-area`)
     */
    readonly sides?: Readonly<Record<string, readonly string[]>>;
    /**
     * the keywords of the shorthand: a value that is a single keyword is kept as it is written (`animation: none`)
     */
    readonly keywords?: readonly string[];
    /**
     * the initial values of the longhands
     */
    readonly initial: Readonly<Record<string, string>>;
    /**
     * the value of an item whose values are the initial values
     */
    readonly empty: string;
    /**
     * the keywords that a value of a longhand declaration contains to be merged into the shorthand, by longhand: the
     * browsers add `fill` to the slice of `-webkit-mask-box-image` (`-webkit-mask-box-image: url(a.png) 30` is
     * `-webkit-mask-box-image-slice: 30 fill`), the browsers that do not implement `font-synthesis-position` ignore a
     * value of `font-synthesis` that contains `position`
     */
    readonly requires?: Readonly<Record<string, readonly string[]>>;

    /**
     * the values set by a value of the shorthand or by an item of a list
     * @param context
     * @param tokens the tokens of the value, with the whitespace
     * @param last the item is the last item of the list
     * @returns null if the value is not parsed: the declarations are kept as they are written
     */
    parse(context: ModelContext, tokens: Token[], last: boolean): Parsed | null;

    /**
     * the minified value of an item of the shorthand
     * @param context
     * @param item the values of every longhand
     * @param order the order of the parts of the value as it is written, null for the canonical order
     * @param last the item is the last item of the list
     * @returns the tokens, an empty array when every value is omitted, null if the values are not a value of the
     * shorthand
     */
    serialize(context: ModelContext, item: Item, order: string[] | null, last: boolean): Token[] | null;

    /**
     * the values set by a side (`grid-row`)
     * @param context
     * @param side
     * @param tokens
     */
    parseSide?(context: ModelContext, side: string, tokens: Token[]): Item | null;

    /**
     * the minified value of a side
     * @param context
     * @param side
     * @param item the values of the longhands of the side
     */
    serializeSide?(context: ModelContext, side: string, item: Item): Token[] | null;

    /**
     * the minified value of an item of a longhand declaration
     * @param context
     * @param longhand
     * @param tokens the tokens of the item, without the whitespace and the comments
     * @returns the tokens, null to keep the value
     */
    minify?(context: ModelContext, longhand: string, tokens: Token[]): Token[] | null;
}

const renderOptions = { minify: true };

/**
 * the helpers of the models
 *
 * @internal
 */
export class ModelContext {
    constructor(
        readonly arena: AstArena,
        readonly memo: DeclarationMemo | null,
    ) {}

    /**
     * the minified value of a token, lowercase
     * @param token
     */
    render(token: Token): string {
        return lowercase(renderValue(this.arena, token, renderOptions));
    }

    /**
     * the minified value of tokens, lowercase, separated by a space
     * @param tokens
     */
    renderAll(tokens: Token[]): string {
        let result: string = "";

        for (let i = 0; i < tokens.length; i++) {
            result += (i > 0 ? " " : "") + this.render(tokens[i]);
        }

        return result;
    }

    /**
     * the keyword of an identifier, lowercase. null if the token is not an identifier
     * @param token
     */
    keyword(token: Token | undefined): string | null {
        return token !== undefined && this.arena.dataTypes[token] === EnumToken.IdenTokenType
            ? this.arena.resolveString(this.arena.lowerStringId(this.arena.stringValue[token]))
            : null;
    }

    /**
     * true if a token is the literal `/`
     * @param token
     */
    isSlash(token: Token | undefined): boolean {
        return (
            token !== undefined &&
            (this.arena.dataTypes[token] === EnumToken.LiteralTokenType ||
                this.arena.dataTypes[token] === EnumToken.Div) &&
            (this.arena.dataTypes[token] === EnumToken.Div ||
                this.arena.resolveString(this.arena.stringValue[token]) === "/")
        );
    }

    /**
     * the tokens of a value, without the whitespace. the tokens are shared: they are cloned when they are attached,
     * see {@link ModelMap.declaration}
     * @param value
     */
    template(value: string): Token[] {
        return this.significant(
            this.memo == null ? parseString(this.arena, value) : this.memo.template(this.arena, value),
        );
    }

    /**
     * the tokens without the whitespace and the comments
     * @param tokens
     */
    significant(tokens: Token[]): Token[] {
        return tokens.filter(
            (token: Token): boolean =>
                this.arena.dataTypes[token] !== EnumToken.WhitespaceTokenType &&
                this.arena.dataTypes[token] !== EnumToken.CommentTokenType,
        );
    }

    /**
     * the items of a comma separated list, with their whitespace
     * @param tokens
     */
    items(tokens: Token[]): Token[][] {
        const result: Token[][] = [[]];

        for (const token of tokens) {
            if (this.arena.dataTypes[token] === EnumToken.CommaTokenType) {
                result.push([]);
            } else {
                result[result.length - 1].push(token);
            }
        }

        return result;
    }

    /**
     * a detached token
     * @param type
     * @param value
     */
    token(type: EnumToken, value?: string | number): Token {
        return this.arena.createToken(type, value);
    }

    /**
     * a new number, percentage or dimension token
     * @param value `0`, `50%`, `10px`
     */
    numeric(value: string): Token {
        return this.template(value)[0];
    }

    /**
     * join parts: the tokens are separated by a space, except around the commas and the `/`. the whitespace of the
     * parts is replaced
     * @param parts
     */
    join(parts: Token[][]): Token[] {
        const arena: AstArena = this.arena;
        const result: Token[] = [];
        const tight = (token: Token): boolean =>
            arena.dataTypes[token] === EnumToken.CommaTokenType || this.isSlash(token);

        for (const part of parts) {
            for (const token of part) {
                if (arena.dataTypes[token] === EnumToken.WhitespaceTokenType) {
                    continue;
                }

                if (result.length > 0 && !tight(token) && !tight(result[result.length - 1])) {
                    result.push(arena.createToken(EnumToken.WhitespaceTokenType));
                }

                result.push(token);
            }
        }

        return result;
    }

    /**
     * a slash token
     */
    slash(): Token {
        return this.arena.createToken(EnumToken.LiteralTokenType, "/");
    }

    /**
     * a comma token
     */
    comma(): Token {
        return this.arena.createToken(EnumToken.CommaTokenType);
    }
}

/**
 * true if a declaration contains var(), env(), if() or attr(): its value is computed when it is used
 * @param arena
 * @param declaration
 */
function isComputedLater(arena: AstArena, declaration: AstDeclaration): boolean {
    for (const token of arena.tokens(declaration)) {
        const type: EnumToken = arena.dataTypes[token];

        if (isWildCardType(type) || type === EnumToken.ImportantTokenType) {
            return true;
        }
    }

    return false;
}

/**
 * The declarations of a shorthand and of its longhands, merged into the shortest declarations with the grammar of the
 * shorthand, see {@link ShorthandModel}:
 *
 * - the shorthand overrides the declarations that precede it, a longhand overrides the longhand with the same name
 * - the longhands are merged into the shorthand when every longhand is set: the default values are applied when the
 *   shorthand is expanded, never when there are only longhands. they are not merged when a declaration that precedes
 *   them sets a property that the shorthand resets ({@link ModelMap.reset})
 * - the items of the lists are repeated or truncated to the number of items of the coordinating longhand. the lists
 *   that have another number of items are not merged
 * - the shorthand is minified, in the order it is written, or in the canonical order when it is merged with longhands
 * - the declarations are kept as they are written when a value contains `var()`, `env()` or `if()`, when a value is not
 *   parsed, or when they are not longer
 *
 * @internal
 */
export class ModelMap extends PropertyMap {
    /**
     * a declaration that precedes the declarations sets a property that the shorthand resets (`font-kerning: none;
     * font-size: 12px; font-family: serif`): the longhands are not merged into the shorthand
     */
    public reset: boolean = false;

    protected model: ShorthandModel;

    protected context: ModelContext;

    /**
     * @param arena
     * @param config
     * @param memo
     * @param model
     */
    constructor(arena: AstArena, config: ShorthandMapType, memo: DeclarationMemo | null, model: ShorthandModel) {
        super(arena, config, memo);

        this.model = model;
        this.context = new ModelContext(arena, memo);
    }

    /**
     * add a declaration: the shorthand overrides the declarations that precede it, a side overrides the declarations of
     * its longhands, a longhand overrides the declaration with the same name
     * @param declaration
     */
    override add(declaration: AstDeclaration): this {
        const name: string = this.arena.resolveString(this.arena.lowerStringId(this.arena.name[declaration]));

        if (name === this.model.shorthand) {
            this.declarations.clear();
        } else {
            // a side overrides its longhands
            for (const longhand of this.model.sides?.[name] ?? []) {
                this.declarations.delete(longhand);
            }

            // the declaration takes the place of the declaration it overrides
            this.declarations.delete(name);
        }

        // a longhand defined by a set and its longhands are wrapped into the set, like border-width in border: the set
        // expands, reduces and reconstructs the values, `view-timeline-inset: 10px 10px` is `view-timeline-inset: 10px`
        const sets = propertiesConfig.properties as unknown as Record<string, ShorthandPropertyType | undefined>;
        const definition: ShorthandPropertyType | undefined = sets[name];

        if (definition?.map === this.config.shorthand) {
            const value = this.declarations.get(definition.shorthand);

            if (value instanceof PropertySet) {
                value.add(declaration);
            } else {
                this.declarations.set(
                    definition.shorthand,
                    new PropertySet(this.arena, sets[definition.shorthand]!).add(declaration),
                );
            }
        } else {
            this.declarations.set(name, declaration);
        }

        return this;
    }

    override [Symbol.iterator](): IterableIterator<AstDeclaration> {
        // the values of a longhand defined by a set are reduced by the set
        const declarations: AstDeclaration[] = [...this.declarations.values()].flatMap(
            (value: AstDeclaration | PropertySet | PropertyMap): AstDeclaration[] =>
                value instanceof PropertySet ? [...value] : [value as AstDeclaration],
        );

        const result: AstDeclaration[] | null = this.compute(declarations);

        if (result !== null && this.length(result) < this.length(declarations)) {
            return result[Symbol.iterator]();
        }

        return declarations[Symbol.iterator]();
    }

    /**
     * the length of the minified declarations
     * @param declarations
     */
    protected length(declarations: AstDeclaration[]): number {
        let length: number = 0;

        for (const declaration of declarations) {
            length += renderValue(this.arena, declaration, renderOptions).length + 1;
        }

        return length;
    }

    /**
     * the minified declarations
     * @param declarations
     * @returns null when the declarations are kept as they are written
     */
    protected compute(declarations: AstDeclaration[]): AstDeclaration[] | null {
        const arena: AstArena = this.arena;
        const context: ModelContext = this.context;
        const model: ShorthandModel = this.model;
        // the items of the values of the longhands
        const state: Map<string, Token[][]> = new Map();
        // the longhands set by a longhand declaration, or by a side, in their order
        const set: string[] = [];
        let shorthand: Parsed[] | null = null;

        for (const declaration of declarations) {
            if (isComputedLater(arena, declaration)) {
                return null;
            }

            const name: string = arena.resolveString(arena.lowerStringId(arena.name[declaration]));
            const tokens: Token[] = arena.tokens(declaration);

            if (name === model.shorthand) {
                const significant: Token[] = context.significant(tokens);

                // a single keyword of the shorthand is kept as it is written: `animation: none`. the values of a
                // longhand that follows it are matched with the longhands
                if (
                    declarations.length === 1 &&
                    significant.length === 1 &&
                    model.keywords?.includes(context.keyword(significant[0]) ?? "")
                ) {
                    return null;
                }

                const items: Token[][] = model.coordinator == null ? [tokens] : context.items(tokens);
                const parsed: Parsed[] = [];

                for (let i = 0; i < items.length; i++) {
                    const value: Parsed | null = model.parse(context, items[i], i === items.length - 1);

                    if (value === null) {
                        return null;
                    }

                    parsed.push(value);
                }

                for (const longhand of model.longhands) {
                    state.set(
                        longhand,
                        model.last?.includes(longhand)
                            ? [parsed[parsed.length - 1].values[longhand] ?? context.template(model.initial[longhand])]
                            : parsed.map(
                                  (value: Parsed): Token[] =>
                                      value.values[longhand] ?? context.template(model.initial[longhand]),
                              ),
                    );
                }

                shorthand = parsed;
                continue;
            }

            if (model.sides?.[name] != null) {
                const values: Item | null = model.parseSide?.(context, name, tokens) ?? null;

                if (values === null) {
                    return null;
                }

                for (const longhand of model.sides[name]) {
                    state.set(longhand, [values[longhand]]);
                    set.push(longhand);
                }

                continue;
            }

            const items: Token[][] =
                model.coordinator == null || model.last?.includes(name) ? [tokens] : context.items(tokens);

            state.set(
                name,
                items.map((item: Token[]): Token[] => context.significant(item)),
            );
            set.push(name);
        }

        const merged: AstDeclaration | null = this.implies(state, set)
            ? this.merge(state, shorthand, declarations.length === 1 && shorthand !== null)
            : null;

        if (merged !== null) {
            return [merged];
        }

        // the shorthand is not merged: the shorthand is written as it is
        if (shorthand !== null) {
            return null;
        }

        return this.split(declarations, state);
    }

    /**
     * true if the values of the longhand declarations contain the keywords they require to be merged into the
     * shorthand (`requires`): `-webkit-mask-box-image-slice: 30` is not merged into `-webkit-mask-box-image: 30`,
     * which is `30 fill`, `font-synthesis-position: auto` is not merged into `font-synthesis: position`, which is
     * ignored by the browsers that do not implement `font-synthesis-position`
     * @param state the items of the values of the longhands
     * @param set the longhands set by a longhand declaration
     */
    protected implies(state: Map<string, Token[][]>, set: string[]): boolean {
        const context: ModelContext = this.context;

        for (const longhand of set) {
            const keywords: readonly string[] | undefined = this.model.requires?.[longhand];

            if (
                keywords !== undefined &&
                !(state.get(longhand) ?? []).every((item: Token[]): boolean =>
                    keywords.every((keyword: string): boolean =>
                        item.some((token: Token): boolean => context.keyword(token) === keyword),
                    ),
                )
            ) {
                return false;
            }
        }

        return true;
    }

    /**
     * the shorthand that sets the values of the longhands
     * @param state the items of the values of the longhands
     * @param shorthand the values of the shorthand, null when the declarations are longhands
     * @param alone the shorthand is the only declaration: it is minified in the order it is written
     */
    protected merge(state: Map<string, Token[][]>, shorthand: Parsed[] | null, alone: boolean): AstDeclaration | null {
        const context: ModelContext = this.context;
        const model: ShorthandModel = this.model;

        if (shorthand === null) {
            // a declaration that precedes the longhands sets a property that the shorthand resets
            if (this.reset) {
                return null;
            }

            // the default values are applied when the shorthand is expanded, never when there are only longhands:
            // every longhand is set. `font-size: 12px; font-family: serif` is kept
            for (const longhand of model.longhands) {
                if (!state.has(longhand)) {
                    return null;
                }
            }
        }

        // the number of items
        const count: number = model.coordinator == null ? 1 : (state.get(model.coordinator)?.length ?? 1);
        const items: Item[] = Array.from({ length: count }, (): Item => ({}));

        for (const longhand of model.longhands) {
            const values: Token[][] = state.get(longhand) ?? [context.template(model.initial[longhand])];

            if (model.last?.includes(longhand)) {
                items[count - 1][longhand] = values[0];
                continue;
            }

            // a list with another number of items is not merged: the extra items would be dropped
            if (values.length !== 1 && values.length !== count) {
                return null;
            }

            for (let i = 0; i < count; i++) {
                items[i][longhand] = values[i % values.length];
            }
        }

        const parts: Token[][] = [];

        for (let i = 0; i < count; i++) {
            const tokens: Token[] | null = model.serialize(
                context,
                items[i],
                alone && shorthand !== null ? shorthand[i].order : null,
                i === count - 1,
            );

            if (tokens === null) {
                return null;
            }

            if (i > 0) {
                parts.push([context.comma()]);
            }

            parts.push(tokens.length > 0 ? tokens : context.template(model.empty));
        }

        return this.declaration(model.shorthand, context.join(parts));
    }

    /**
     * the declarations of the longhands that are not merged into the shorthand: the sides whose longhands are set, the
     * minified longhands
     * @param declarations
     * @param state
     */
    protected split(declarations: AstDeclaration[], state: Map<string, Token[][]>): AstDeclaration[] | null {
        const arena: AstArena = this.arena;
        const context: ModelContext = this.context;
        const model: ShorthandModel = this.model;
        const result: AstDeclaration[] = [];
        const done: Set<string> = new Set();

        for (const declaration of declarations) {
            const name: string = arena.resolveString(arena.lowerStringId(arena.name[declaration]));
            let side: string | undefined;

            for (const key in model.sides) {
                if (key === name || model.sides[key].includes(name)) {
                    side = key;
                    break;
                }
            }

            if (side !== undefined) {
                if (done.has(side)) {
                    continue;
                }

                const longhands: readonly string[] = model.sides![side];

                // the longhands of the side are set: the side
                if (longhands.every((longhand: string): boolean => state.has(longhand))) {
                    const item: Item = {};

                    for (const longhand of longhands) {
                        item[longhand] = (state.get(longhand) as Token[][])[0];
                    }

                    const tokens: Token[] | null = model.serializeSide?.(context, side, item) ?? null;

                    if (tokens !== null) {
                        done.add(side);
                        result.push(this.declaration(side, tokens));
                        continue;
                    }
                }
            }

            const items: Token[][] = state.get(name) ?? [];
            const minified: Token[][] = [];

            for (const item of items) {
                minified.push(model.minify?.(context, name, item) ?? item);
            }

            if (items.length === 0) {
                result.push(declaration);
                continue;
            }

            const parts: Token[][] = [];

            for (let i = 0; i < minified.length; i++) {
                if (i > 0) {
                    parts.push([context.comma()]);
                }

                parts.push(minified[i]);
            }

            result.push(this.declaration(name, context.join(parts)));
        }

        return result;
    }

    /**
     * a declaration. the tokens are cloned: they are the tokens of the declarations, which are kept when they are not
     * longer, or shared templates
     * @param name
     * @param tokens
     */
    protected declaration(name: string, tokens: Token[]): AstDeclaration {
        const arena: AstArena = this.arena;

        return arena.createDeclaration(
            EnumToken.DeclarationNodeType,
            name,
            tokens.map((token: Token): Token => arena.clone(token, true)),
            null,
            null,
        );
    }
}
