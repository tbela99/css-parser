import { isGenericLightDark, isImageConstant, isWildCardType } from "../../syntax/constants.ts";
import type {
    AstDeclaration,
    PropertyMapType,
    ShorthandMapType,
    ShorthandPropertyType,
    Token,
} from "../../@types/index.d.ts";
import type { PropertiesConfig } from "../../@types/config.d.ts";
import { EnumToken } from "../../ast/types.ts";
import type { AstArena } from "../../ast/arena.ts";
import { renderValue } from "../../printer/render.ts";
import { matchesCalcType } from "../../validation/calc-type.ts";
import { lowercase } from "../utils/text.ts";
import { getConfig } from "../utils/config.ts";
import { matchType } from "../utils/type.ts";
import { parseString } from "../parse.ts";
import type { ComputedDeclarations, DeclarationMemo } from "./list.ts";
import { PropertySet } from "./set.ts";
import { remapUnits } from "./remap.ts";

/**
 * the configuration of the shorthands
 */
const propertiesConfig: PropertiesConfig = getConfig();

/**
 * the values of the longhands of an item of a shorthand, by longhand name: the tokens matched by each longhand of the
 * pattern, without the whitespace and the comments (`font-weight` => [700], `font-size` => [12px]). a longhand that is
 * not matched has no entry, a longhand whose prefix is not followed by a value has no tokens
 */
export type Item = Map<string, Token[]>;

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
     * the values of the shorthand that set the initial values of every longhand, the shortest first (`default`)
     */
    readonly defaults?: readonly string[];
    /**
     * the well known values of the shorthand and their equivalent values (`mapping`)
     */
    readonly mapping?: Readonly<Record<string, string>>;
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

/**
 * the render options used to compare the values
 */
const renderOptions = { minify: true };

/**
 * the helpers of the models
 *
 * @internal
 */
export class ModelContext {
    /**
     * the tokens that are not separated from the tokens that surround them: the interleaved values (`'a'10px'b'`)
     */
    readonly tight: Set<Token> = new Set();

    /**
     * @param arena the arena of the tokens
     */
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
     * the keyword of an identifier or of a constant that matches `<image>` (`none`), lowercase. null if the token is
     * not an identifier
     * @param token
     */
    keyword(token: Token | undefined): string | null {
        // `none` is a constant that matches `<image>`: `background: none`
        return token !== undefined &&
            (this.arena.dataTypes[token] === EnumToken.IdenTokenType || isImageConstant(this.arena, token))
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
     * see {@link PropertyMap.declaration}
     * @param value
     */
    template(value: string): Token[] {
        return this.significant(
            this.memo == null ? parseString(this.arena, value).tokens : this.memo.template(this.arena, value),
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
     * join parts: the tokens are separated by a space, except around the commas and the `/`. the whitespace of the
     * parts is replaced
     * @param parts
     */
    join(parts: Token[][]): Token[] {
        const arena: AstArena = this.arena;
        const result: Token[] = [];
        // the interleaved values are not separated: `'a'10px[b]'c'`, see {@link ModelContext.tight}
        const tight = (token: Token): boolean =>
            arena.dataTypes[token] === EnumToken.CommaTokenType || this.isSlash(token) || this.tight.has(token);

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
     * a comma token
     */
    comma(): Token {
        return this.arena.createToken(EnumToken.CommaTokenType);
    }
}

/**
 * true if a declaration contains var(), env(), if() or attr(), or `light-dark()` of generic arguments (see
 * {@link isGenericLightDark}): its value is computed when it is used
 * @param arena
 * @param declaration
 */
function isComputedLater(arena: AstArena, declaration: AstDeclaration): boolean {
    for (const token of arena.tokens(declaration)) {
        const type: EnumToken = arena.dataTypes[token];

        if (isWildCardType(type) || type === EnumToken.ImportantTokenType || isGenericLightDark(arena, token)) {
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
 *   them sets a property that the shorthand resets ({@link PropertyMap.close})
 * - the items of the lists are repeated or truncated to the number of items of the coordinating longhand. the lists
 *   that have another number of items are not merged
 * - the shorthand is minified, in the order it is written, or in the canonical order when it is merged with longhands
 * - the declarations are kept as they are written when a value contains `var()`, `env()` or `if()`, when a value is not
 *   parsed, or when they are not longer
 *
 * @internal
 */
export class PropertyMap {
    /**
     * the declarations of the group, by name: the longhands defined by a set are wrapped into the set
     */
    public declarations: Map<string, AstDeclaration | PropertySet> = new Map();

    /**
     * the definition of the shorthand (`map` in properties.json)
     */
    protected config: ShorthandMapType;

    /**
     * the arena of the declarations
     */
    protected arena: AstArena;

    /**
     * results shared by the lists of a minification: the default values are parsed once
     */
    protected memo: DeclarationMemo | null;

    /**
     * a declaration that precedes the group sets a property that the shorthand resets without setting it, see
     * {@link close}
     */
    protected closed: boolean = false;

    /**
     * the declarations are minified: the values are replaced by their equivalent values of another token type when
     * they are not longer, see {@link remapUnits}
     */
    public minify: boolean = false;

    /**
     * the grammar of the shorthand, from its definition
     */
    protected model: ShorthandModel;

    /**
     * the context of the grammar of the shorthand
     */
    protected context: ModelContext;

    /**
     * @param arena
     * @param config the definition of the shorthand
     * @param memo
     */
    constructor(arena: AstArena, config: ShorthandMapType, memo: DeclarationMemo | null = null) {
        this.arena = arena;
        this.config = config;
        this.memo = memo;
        this.model = modelOf(config.shorthand);
        this.context = new ModelContext(arena, memo);
    }

    /**
     * a declaration that precedes the group sets a property that the shorthand resets without setting it: the shorthand
     * is not constructed from the longhands, it would reset the property. `font-kerning: none; font-size: 12px;
     * font-family: serif` is not `font-kerning: none; font: 12px serif`. a shorthand that is written is kept
     */
    close(): this {
        this.closed = true;
        return this;
    }

    /**
     * true if the shorthand is not constructed from the longhands, see {@link close}
     */
    isClosed(): boolean {
        return this.closed;
    }

    /**
     * add a declaration: the shorthand overrides the declarations that precede it, a side overrides the declarations of
     * its longhands, a longhand overrides the declaration with the same name
     * @param declaration
     */
    add(declaration: AstDeclaration): this {
        const name: string = this.arena.resolveString(this.arena.lowerStringId(this.arena.name[declaration]));

        // the values of a longhand are remapped by its definition. the values of the shorthand are matched by the grammar
        if (this.minify) {
            remapUnits(this.arena, this.arena.tokens(declaration), this.config.properties[name]?.remapUnits);
        }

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
                    Object.assign(new PropertySet(this.arena, sets[definition.shorthand]!), {
                        minify: this.minify,
                    }).add(declaration),
                );
            }
        } else {
            this.declarations.set(name, declaration);
        }

        return this;
    }

    /**
     * iterate over the declarations
     */
    [Symbol.iterator](): IterableIterator<AstDeclaration> {
        // the values of a longhand defined by a set are reduced by the set
        const declarations: AstDeclaration[] = [...this.declarations.values()].flatMap(
            (value: AstDeclaration | PropertySet | PropertyMap): AstDeclaration[] =>
                value instanceof PropertySet ? [...value] : [value as AstDeclaration],
        );

        return this.computed(declarations)[Symbol.iterator]();
    }

    /**
     * the minified declarations, or the declarations as they are written. the declarations computed from declarations
     * with the same structure are reused (see {@link DeclarationMemo.computed}): the kept declarations are taken by
     * position, the new declarations are cloned. the result is not stored when the computation changed the tokens of
     * the declarations (a remapped value): the reused result would not change them
     * @param declarations
     */
    protected computed(declarations: AstDeclaration[]): AstDeclaration[] {
        const arena: AstArena = this.arena;
        const memo: DeclarationMemo | null = this.memo;
        let key: string | null = null;
        let shapes: number[] | null = null;

        if (memo !== null) {
            shapes = declarations.map((declaration: AstDeclaration): number => memo.shape(arena, declaration));
            key = `${this.model.shorthand}\0${this.closed ? 1 : 0}${this.minify ? 1 : 0}\0${shapes.join(",")}`;

            const cached: ComputedDeclarations | undefined = memo.computed(key);

            if (cached !== undefined) {
                return cached === null
                    ? declarations
                    : cached.map(
                          (entry: number): AstDeclaration =>
                              entry < 0 ? declarations[-entry - 1] : arena.clone(entry, true),
                      );
            }
        }

        let result: AstDeclaration[] | null = this.compute(declarations);

        if (result !== null && this.length(result) >= this.length(declarations)) {
            result = null;
        }

        if (memo !== null && shapes !== null && declarations.every((declaration: AstDeclaration, i: number): boolean => memo.shape(arena, declaration) === shapes![i])) {
            memo.store(
                key!,
                result === null
                    ? null
                    : result.map((declaration: AstDeclaration): number => {
                          const index: number = declarations.indexOf(declaration);

                          return index !== -1 ? -index - 1 : arena.clone(declaration, true);
                      }),
            );
        }

        return result ?? declarations;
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
                    model.keywords?.includes(context.keyword(significant[0]) ?? "") &&
                    // a well known value with a shorter equivalent value: `flex: initial` is `flex: 0 auto`, a value
                    // that sets the initial values: `background: none` is `background: 0 0`
                    model.mapping?.[context.keyword(significant[0]) as string] === undefined &&
                    !(model.defaults ?? []).includes(context.keyword(significant[0]) as string)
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

                    // the values of the shorthand are remapped by the longhand that matched them
                    if (this.minify) {
                        for (const [longhand, tokens] of value.values) {
                            remapUnits(arena, tokens, this.config.properties[longhand]?.remapUnits);
                        }
                    }

                    parsed.push(value);
                }

                for (const longhand of model.longhands) {
                    // the value of an omitted value is not known (no `default`): the longhands that follow the
                    // shorthand are not merged into it, `flex: 1; flex-grow: 2`
                    if (
                        model.initial[longhand] === "" &&
                        parsed.some((value: Parsed): boolean => !value.values.has(longhand)) &&
                        declarations.length > 1
                    ) {
                        return null;
                    }

                    state.set(
                        longhand,
                        model.last?.includes(longhand)
                            ? [
                                  parsed[parsed.length - 1].values.get(longhand) ??
                                      context.template(model.initial[longhand]),
                              ]
                            : parsed.map(
                                  (value: Parsed): Token[] =>
                                      value.values.get(longhand) ?? context.template(model.initial[longhand]),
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
                    state.set(longhand, [values.get(longhand)!]);
                    set.push(longhand);
                }

                continue;
            }

            // a set whose longhands are set by the sides: the set overrides the values of its longhands,
            // `border-block-start: 1px solid; border-block-width: 2px` sets `border-block-start-width: 2px`
            const members: Item | null = this.members(name, tokens, state);

            if (members !== null) {
                for (const [member, value] of members) {
                    state.set(member, [value]);
                    set.push(member);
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

        // the longhands of the sets are combined into the values of the sets to be merged into the shorthand. the
        // declarations that are not merged are written with the values of the longhands
        const combined: Map<string, Token[][]> = new Map(state);
        const longhands: string[] = [...set];

        this.combine(combined, longhands);

        const merged: AstDeclaration | null = this.implies(combined, longhands)
            ? this.merge(combined, shorthand, declarations.length === 1 && shorthand !== null)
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
     * the values of the longhands of a set (`border-block-width`) whose longhands are set by a side
     * (`border-block-start-width`): the values of the sides, `2px` is `2px 2px`, `1px 2px 3px` is `1px 2px 3px 2px`
     * @param name
     * @param tokens
     * @param state the items of the values of the longhands
     * @returns null when the declaration is not a set, or its longhands are not set
     */
    protected members(name: string, tokens: Token[], state: Map<string, Token[][]>): Item | null {
        // @ts-ignore
        const definition: ShorthandPropertyType | undefined = propertiesConfig.properties[name];

        if (
            definition?.properties == null ||
            definition.shorthand !== name ||
            definition.separator != null ||
            !definition.properties.some((member: string): boolean => state.has(member))
        ) {
            return null;
        }

        const values: Token[] = this.context.significant(tokens);
        const count: number = definition.properties.length;

        if (values.length === 0 || values.length > count) {
            return null;
        }

        const result: Item = new Map();

        definition.properties.forEach((member: string, index: number): void => {
            // the opposite side repeats the side: top and bottom, right and left
            let position: number = index;

            while (position >= values.length) {
                position -= position >= 2 ? 2 : 1;
            }

            result.set(member, [values[position]]);
        });

        return result;
    }

    /**
     * the longhands of a set are combined into the value of the set: `border: 1px solid red; border-top-color: blue`
     * sets `border-color: blue red red red`, `border-top-color: red; border-right-color: red; ...` sets `border-color:
     * red`. the values are not combined when the set does not reduce them into the value of the set
     * @param state the items of the values of the longhands
     * @param set the longhands set by a longhand declaration, in their order
     */
    protected combine(state: Map<string, Token[][]>, set: string[]): void {
        const sets = propertiesConfig.properties as unknown as Record<string, ShorthandPropertyType | undefined>;

        for (const longhand of this.model.longhands) {
            const definition: ShorthandPropertyType | undefined = sets[longhand];

            if (definition?.properties == null) {
                continue;
            }

            const members: string[] = definition.properties.filter((name: string): boolean => state.has(name));

            if (members.length === 0 || (!state.has(longhand) && members.length < definition.properties.length)) {
                continue;
            }

            const property: PropertySet = Object.assign(new PropertySet(this.arena, definition), {
                minify: this.minify,
            });

            for (const name of [longhand, ...members]) {
                const items: Token[][] | undefined = state.get(name);

                if (items === undefined) {
                    continue;
                }

                if (items.length !== 1) {
                    return;
                }

                property.add(this.declaration(name, this.context.join([items[0]])));
            }

            const result: AstDeclaration[] = [...property];

            if (
                result.length !== 1 ||
                this.arena.resolveString(this.arena.lowerStringId(this.arena.name[result[0]])) !== longhand
            ) {
                continue;
            }

            state.set(longhand, [this.context.significant(this.arena.tokens(result[0]))]);

            for (const name of members) {
                state.delete(name);
            }

            if (!set.includes(longhand)) {
                set.push(longhand);
            }
        }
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

        // a value of a property that is not a longhand of the shorthand: the longhands of a set that are not combined
        for (const name of state.keys()) {
            if (!model.longhands.includes(name)) {
                return null;
            }
        }

        if (shorthand === null) {
            // a declaration that precedes the longhands sets a property that the shorthand resets without setting it
            // (`font-kerning: none; font-size: 12px; font-family: serif`), see PropertyMap.close()
            if (this.isClosed()) {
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
        const items: Item[] = Array.from({ length: count }, (): Item => new Map());

        for (const longhand of model.longhands) {
            const values: Token[][] = state.get(longhand) ?? [context.template(model.initial[longhand])];

            if (model.last?.includes(longhand)) {
                items[count - 1].set(longhand, values[0]);
                continue;
            }

            // a list with another number of items is not merged: the extra items would be dropped
            if (values.length !== 1 && values.length !== count) {
                return null;
            }

            for (let i = 0; i < count; i++) {
                items[i].set(longhand, values[i % values.length]);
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
        // the longhands written by the sides
        const consumed: Set<string> = new Set();
        // @ts-ignore
        const sets = propertiesConfig.properties as unknown as Record<string, ShorthandPropertyType | undefined>;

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
                    const item: Item = new Map();

                    for (const longhand of longhands) {
                        item.set(longhand, (state.get(longhand) as Token[][])[0]);
                    }

                    const tokens: Token[] | null = model.serializeSide?.(context, side, item) ?? null;

                    if (tokens !== null) {
                        done.add(side);

                        for (const longhand of longhands) {
                            consumed.add(longhand);
                        }

                        result.push(this.declaration(side, tokens));
                        continue;
                    }
                }
            }

            // a set whose longhands are written by the sides
            const members: string[] | undefined = sets[name]?.shorthand === name ? sets[name]!.properties : undefined;

            if (
                members != null &&
                !state.has(name) &&
                members.every((member: string): boolean => consumed.has(member))
            ) {
                continue;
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

/**
 * the options of a value whose zero keeps its unit
 */
const keepUnit = { minify: true, minifyValues: false };

/**
 * the types of the configuration that a math function has, by type of its result
 */
const calcTypes: Record<string, string> = {
    Length: "length",
    Perc: "percentage",
    Angle: "angle",
    Time: "time",
    Frequency: "frequency",
    Resolution: "resolution",
    Number: "number",
    Flex: "flex",
};

/**
 * token description from the shorthand configuration
 */
interface TokenConfig {
    /**
     * token type, without the `TokenType` suffix
     */
    typ: string;
    /**
     * token value
     */
    val?: string;
}

/**
 * the grammar of a shorthand, from its configuration in properties.json (see scripts/shorthand.ts):
 *
 * - `pattern`: the longhands, in the order the values are matched
 * - the order of `properties`: the order of the values when the longhands are merged
 * - `separator`: a comma separates the items of a list, `coordinator` (the first longhand of the pattern by default)
 *   sets the number of items
 * - `keywords`: a value that is a single keyword of the shorthand is kept as it is written
 * - `default`: the value of an item whose values are the initial values, the shortest first
 * - `set`: the longhands set by another longhand when they are omitted (`background-origin` sets `background-clip`)
 * - `spans`: the start and the end lines of a grid placement, see {@link Grammar.spans}
 * - the properties: `types` and `keywords` match the values, `default` are the initial values (the shortest first),
 *   `mapping` folds the values (`repeat no-repeat` is `repeat-x`), `prefix` and `previous` (the value follows `/`),
 *   `multiple` (several values), `separator` (a comma separated list of values), `required` and `keepDefault` (the
 *   value is written when it is the initial value), `implied` (the value of an omitted value is the value of another
 *   longhand when it is a custom identifier), `impliedValue` (the value of an omitted value is the modifier of the
 *   `implied` longhand followed by this value), `modifiers` (the keywords that precede a value and are a part of it),
 *   `requires` (the keywords a value of a longhand declaration contains to be merged, see {@link PropertyMap}), `reset`
 *   (the longhand is reset by the shorthand, its values are not values of the shorthand), `exclusive` (the keywords
 *   that are the whole value), `flag` (a keyword that sets the first keyword of the longhand), `before` and `after`
 *   (the order of the values), `final` (a value of the last item), `box` (the values of the sides)
 */
class Grammar {
    /**
     * the configuration of the shorthand
     */
    readonly config: ShorthandMapType;
    /**
     * the longhands, in the order of their values
     */
    readonly pattern: string[];
    /**
     * the order of the values when the longhands are merged
     */
    readonly order: string[];
    /**
     * the value is a comma separated list
     */
    readonly list: boolean;

    /**
     * the properties that match the values by type only
     */
    private readonly typed: Map<string, PropertyMapType> = new Map();

    /**
     * the minified initial values, by longhand
     */
    private readonly defaults: Map<string, string[]> = new Map();

    /**
     * the longhands that match a keyword, in the order of the pattern: the keywords of the longhands, the keyword of
     * a `flag`, see {@link matches}
     */
    private readonly keywords: Map<string, string[]> = new Map();

    /**
     * the longhands whose value follows a prefix, by token type of the prefix, in the order of the pattern
     */
    private readonly prefixes: Map<EnumToken, string[]> = new Map();

    /**
     * the longhands that match a value by its type, in the order of the pattern: the longhands without a prefix and
     * without a flag. the type of a value depends on the value (a zero is a length), it is not indexed
     */
    private readonly typedLonghands: string[] = [];

    /**
     * @param config the configuration of the shorthand
     */
    constructor(config: ShorthandMapType) {
        this.config = config;
        this.pattern = config.pattern.split(" ");
        this.order = this.pattern;
        this.list = (config.separator as TokenConfig | undefined)?.typ === "Comma";

        for (const name of this.pattern) {
            const property: PropertyMapType | undefined = config.properties[name];
            const prefix: TokenConfig | undefined = property?.prefix as TokenConfig | undefined;

            if (prefix != null) {
                const type: EnumToken = EnumToken[prefix.typ as keyof typeof EnumToken] as EnumToken;

                this.prefixes.set(type, [...(this.prefixes.get(type) ?? []), name]);
                continue;
            }

            for (const keyword of new Set(
                property?.flag === undefined ? (property?.keywords ?? []) : [property.flag],
            )) {
                this.keywords.set(keyword, [...(this.keywords.get(keyword) ?? []), name]);
            }

            if (property?.flag === undefined) {
                this.typedLonghands.push(name);
            }
        }
    }

    /**
     * the longhands without a prefix that match a keyword, in the order of the pattern, see {@link matches}
     * @param context
     * @param token
     */
    private matching(context: ModelContext, token: Token): string[] {
        const keyword: string | null = context.keyword(token);

        return keyword === null ? [] : (this.keywords.get(keyword) ?? []);
    }

    /**
     * the configuration of a longhand
     */
    property(name: string): PropertyMapType {
        return this.config.properties[name];
    }

    /**
     * the token that precedes the value of a longhand: the `/` of `line-height`. null when there is none
     */
    prefix(name: string): TokenConfig | null {
        return (this.property(name).prefix as TokenConfig | undefined) ?? null;
    }

    /**
     * the longhand that precedes a value that follows a prefix: `previous`, or the longhand that precedes it in the
     * pattern (`grid-area: 1 / 2`)
     * @param name
     */
    previous(name: string): string | null {
        if (this.prefix(name) === null) {
            return null;
        }

        return this.property(name).previous ?? this.pattern[this.pattern.indexOf(name) - 1] ?? null;
    }

    /**
     * the minified value of a longhand, lowercase: the zero of the token types of `keepZeroUnit` keeps its unit
     * (`flex-basis: 0%` is not `0`). the tokens of the templates have no declaration that tells their property
     * @param context
     * @param name
     * @param tokens
     */
    text(context: ModelContext, name: string, tokens: Token[]): string {
        const keep: string[] | undefined = this.property(name)?.keepZeroUnit;

        if (keep === undefined) {
            return context.renderAll(tokens);
        }

        let result: string = "";

        for (let i = 0; i < tokens.length; i++) {
            const token: Token = tokens[i];
            const kept: boolean =
                context.arena.numericValue[token] === 0 &&
                keep.some(
                    (type: string): boolean =>
                        context.arena.dataTypes[token] === EnumToken[type as keyof typeof EnumToken],
                );

            result +=
                (i > 0 ? " " : "") +
                (kept ? lowercase(renderValue(context.arena, token, keepUnit)) : context.render(token));
        }

        return result;
    }

    /**
     * true if a token is a keyword of a longhand
     */
    keyword(context: ModelContext, name: string, token: Token): boolean {
        const keyword: string | null = context.keyword(token);

        return keyword !== null && (this.property(name).keywords ?? []).includes(keyword);
    }

    /**
     * true if a token has a type of a longhand. the type of a math function is the type of its result:
     * `clamp(12px, 1vw, 20px)` is a length, it is not a value of `font-weight`
     */
    type(context: ModelContext, name: string, token: Token): boolean {
        if (context.arena.dataTypes[token] === EnumToken.MathFunctionTokenType) {
            const types: string[] = (this.property(name).types ?? []) as string[];

            return types.some(
                (type: string): boolean =>
                    type in calcTypes &&
                    (matchesCalcType(context.arena, token, calcTypes[type]) ||
                        (types.includes("Perc") &&
                            matchesCalcType(context.arena, token, calcTypes[type] + "-percentage"))),
            );
        }

        let typed: PropertyMapType | undefined = this.typed.get(name);

        if (typed === undefined) {
            typed = { ...this.property(name), keywords: [] };
            this.typed.set(name, typed);
        }

        return matchType(context.arena, token, typed);
    }

    /**
     * true if a token is a value of a longhand
     */
    accepts(context: ModelContext, name: string, token: Token): boolean {
        return this.keyword(context, name, token) || this.type(context, name, token);
    }

    /**
     * true if a token is a modifier of a longhand: a keyword that precedes a value and is a part of it (`entry` in
     * `animation-range: entry 10%`)
     */
    modifier(context: ModelContext, name: string, token: Token): boolean {
        const modifiers: string[] | undefined = this.property(name).modifiers;

        return modifiers !== undefined && modifiers.includes(context.keyword(token) ?? "");
    }

    /**
     * true if a token is the value that follows the modifiers of a value: `10%` in `animation-range: entry 10%`. the
     * value is a value of the types of the longhand
     * @param context
     * @param name
     * @param tokens the tokens of the value
     * @param token
     */
    follows(context: ModelContext, name: string, tokens: Token[], token: Token): boolean {
        return (
            tokens.length > 0 &&
            tokens.every((value: Token): boolean => this.modifier(context, name, value)) &&
            !this.keyword(context, name, token) &&
            this.type(context, name, token)
        );
    }

    /**
     * true if a token of the shorthand is a keyword of a longhand: the keyword of a `flag` (`weight` in
     * `font-synthesis: weight`), or a keyword of the longhand
     */
    matches(context: ModelContext, name: string, token: Token): boolean {
        const flag: string | undefined = this.property(name).flag;

        return flag === undefined ? this.keyword(context, name, token) : context.keyword(token) === flag;
    }

    /**
     * true if a longhand may match a value once the values of an item are matched: the values of a `reset` longhand
     * are not values of the shorthand, a value precedes the value of `before` and follows the value of `after`
     * @param name
     * @param values the values that are matched
     */
    available(name: string, values: Item): boolean {
        const property: PropertyMapType = this.property(name);

        return (
            !property.reset &&
            (property.before === undefined || !values.has(property.before)) &&
            (property.after === undefined || values.has(property.after))
        );
    }

    /**
     * true if a value contains a keyword that is the whole value of the shorthand (`none` in `font-variant: none`)
     */
    exclusive(context: ModelContext, name: string, tokens: Token[]): boolean {
        const exclusive: string[] | undefined = this.property(name).exclusive;

        return (
            exclusive !== undefined &&
            tokens.some((token: Token): boolean => exclusive.includes(context.keyword(token) ?? ""))
        );
    }

    /**
     * true if a token is the prefix of a longhand
     */
    isPrefix(context: ModelContext, name: string, token: Token | undefined): boolean {
        const prefix: TokenConfig | null = this.prefix(name);

        return (
            prefix !== null &&
            token !== undefined &&
            context.arena.dataTypes[token] === EnumToken[prefix.typ as keyof typeof EnumToken] &&
            (prefix.val == null || context.render(token) === prefix.val)
        );
    }

    /**
     * the folded value: the `mapping` of the whole value, then of each value. the values of the sides of a `box` that
     * repeat the other sides are omitted
     * @param context
     * @param name
     * @param tokens
     */
    minify(context: ModelContext, name: string, tokens: Token[]): Token[] {
        const property: PropertyMapType = this.property(name);
        const mapping: Record<string, string> | undefined = property.mapping;
        let result: Token[] = tokens;

        if (mapping != null) {
            const whole = (tokens: Token[]): Token[] | null => {
                const key: string = context.renderAll(tokens);

                return key in mapping ? context.template(mapping[key]) : null;
            };

            result = whole(tokens) ?? tokens;

            // the values are mapped one by one when there are not more values than `constraints.mapping.max`
            if (result === tokens && tokens.length <= (property.constraints?.mapping?.max ?? Infinity)) {
                result = tokens.map((token: Token): Token => {
                    const value: string | undefined = mapping[context.render(token)];
                    const mapped: Token[] | null = value === undefined ? null : context.template(value);

                    return mapped?.length === 1 ? mapped[0] : token;
                });

                result = whole(result) ?? result;
            }
        }

        return property.box != null && property.box !== false ? this.box(context, name, result) : result;
    }

    /**
     * the values of the sides that repeat the other sides are omitted: `30 30 30 30` is `30`, `1 2 1 2` is `1 2`. the
     * keywords listed by `box` are not sides (`fill`)
     */
    private box(context: ModelContext, name: string, tokens: Token[]): Token[] {
        const box: boolean | string[] | undefined = this.property(name).box;
        const flag = (token: Token): boolean => Array.isArray(box) && box.includes(context.keyword(token) ?? "");
        const sides: Token[] = tokens.filter((token: Token): boolean => !flag(token));
        const keywords: Token[] = tokens.filter(flag);
        const same = (a: number, b: number): boolean => context.render(sides[a]) === context.render(sides[b]);

        if (sides.length === 4 && same(3, 1)) {
            sides.pop();
        }

        if (sides.length === 3 && same(2, 0)) {
            sides.pop();
        }

        if (sides.length === 2 && same(1, 0)) {
            sides.pop();
        }

        return [...sides, ...keywords];
    }

    /**
     * true if a value is an initial value
     */
    isDefault(context: ModelContext, name: string, tokens: Token[]): boolean {
        let defaults: string[] | undefined = this.defaults.get(name);

        if (defaults === undefined) {
            defaults = (this.property(name).default ?? []).map((value: string): string =>
                this.text(context, name, this.minify(context, name, context.template(value))),
            );
            this.defaults.set(name, defaults);
        }

        return defaults.includes(this.text(context, name, this.minify(context, name, tokens)));
    }

    /**
     * the values of a longhand written after the values of another longhand, one after each value (`interleave`):
     * `'a' 'b'` and `10px [x] 20px` are `'a' 10px [x] 'b' 20px`. the line names are written where they are, the values
     * without a value follow
     * @param context
     * @param items the values of the other longhand
     * @param name the longhand
     * @param values the values of the longhands
     * @returns null when a value is not a value of an item: there are more values than items, or an excluded function
     */
    private interleave(context: ModelContext, items: Token[], name: string, values: Item): Token[] | null {
        const exclude: string[] = this.property(name).interleave?.exclude ?? [];
        const result: Token[] = [];
        let index: number = 0;

        for (const token of values.get(name)!) {
            if (context.arena.dataTypes[token] === EnumToken.LineNamesTokenType) {
                result.push(token);
                continue;
            }

            if (
                index >= items.length ||
                exclude.some((fn: string): boolean => context.render(token).startsWith(fn + "("))
            ) {
                return null;
            }

            result.push(items[index++], token);
        }

        result.push(...items.slice(index));

        for (const token of result) {
            context.tight.add(token);
        }

        return result;
    }

    /**
     * true if the values of a longhand are interleaved with the values of another longhand, see {@link interleave}
     * @param name
     */
    private interleaves(name: string): boolean {
        return (
            this.property(name).interleave !== undefined ||
            this.pattern.some((other: string): boolean => this.property(other).interleave?.with === name)
        );
    }

    /**
     * the value of an omitted value: the value of the `implied` longhand when it is a custom identifier, or the
     * modifier of the `implied` longhand followed by `impliedValue` (`animation-range: entry` is `animation-range:
     * entry entry 100%`), the initial value otherwise
     */
    omitted(context: ModelContext, name: string, values: Item): Token[] {
        const property: PropertyMapType = this.property(name);
        const implied: string | undefined = property.implied;
        const source: Token[] | undefined = implied === undefined ? undefined : values.get(implied)!;

        if (property.impliedValue !== undefined) {
            if (source !== undefined && source.length > 0 && this.modifier(context, implied as string, source[0])) {
                return [source[0], ...context.template(property.impliedValue)];
            }
        } else if (
            source !== undefined &&
            source.length === 1 &&
            context.keyword(source[0]) !== null &&
            !this.keyword(context, implied as string, source[0])
        ) {
            return source;
        }

        return context.template(this.property(name).default?.[0] ?? "");
    }

    /**
     * true if a value is the value of the omitted value
     */
    isOmitted(context: ModelContext, name: string, tokens: Token[], values: Item): boolean {
        if (this.property(name).implied !== undefined) {
            return (
                this.text(context, name, this.minify(context, name, tokens)) ===
                this.text(context, name, this.minify(context, name, this.omitted(context, name, values)))
            );
        }

        return this.isDefault(context, name, tokens);
    }

    /**
     * the lines of a grid placement, for each pair of start and end lines of `spans` (CSS Grid, grid placement
     * conflict handling): an end line `span 1` is `auto`, whatever the start line is (`2 / span 1` is `2`, `span 2 /
     * span 1` is `span 2`, the end span is ignored). the other spans are kept: another declaration may set the other
     * line, `grid-column: span 6 / span 6` is combined with `grid-column-start: 2`
     * @param context
     * @param item
     */
    private spans(context: ModelContext, item: Item): Item {
        let result: Item = item;

        for (const [, end] of this.config.spans ?? []) {
            const tokens: Token[] | undefined = result.get(end);

            if (
                tokens !== undefined &&
                tokens.length === 2 &&
                tokens.some((token: Token): boolean => context.keyword(token) === "span") &&
                tokens.some((token: Token): boolean => context.render(token) === "1")
            ) {
                result = new Map(result).set(end, context.template("auto"));
            }
        }

        return result;
    }

    /**
     * the values of the longhands set by a value of the shorthand, or by an item of a list: a value follows a prefix
     * (`/`), or is matched with the first longhand of the pattern that is not set and accepts it as a keyword, or by
     * its type. a longhand of several values accepts the values that follow it. the value of an item whose values are
     * the initial values (`default`) sets the initial values
     * @param context
     * @param tokens
     * @returns null if a value is not matched
     */
    parse(context: ModelContext, tokens: Token[]): Parsed | null {
        const significant: Token[] = context.significant(tokens);
        const values: Item = new Map();
        const order: string[] = [];

        let parsed: Parsed | null = this.match(context, significant, values, order);

        // a well known value of the shorthand (`mapping`) that is not a value of the longhands: the values of its
        // equivalent value (`flex: initial` is `flex: 0 auto`), or the values it folds (`flex: none` is `flex: 0 0 auto`)
        if (parsed === null && this.config.mapping != null) {
            const key: string = context.renderAll(significant);
            const equivalent: string | undefined =
                this.config.mapping[key] ??
                Object.entries(this.config.mapping).find(([, value]: [string, string]): boolean => value === key)?.[0];

            if (equivalent !== undefined && equivalent !== key) {
                values.clear();

                order.length = 0;
                parsed = this.match(context, context.template(equivalent), values, order);
            }
        }

        // the value of an item whose values are the initial values, when it is not a value of a longhand:
        // `font-synthesis: none`
        if (parsed === null && (this.config.default ?? []).includes(context.renderAll(significant))) {
            values.clear();

            order.length = 0;
            return this.complete(context, values, order);
        }

        return parsed;
    }

    /**
     * the values of the longhands matched by the values of an item, see {@link parse}
     * @param context
     * @param significant the tokens without the whitespace and the comments
     * @param values
     * @param order
     */
    private match(context: ModelContext, significant: Token[], values: Item, order: string[]): Parsed | null {
        const arena = context.arena;
        // the longhands that are omitted between two prefixes: `30 // 1px`
        const skipped: Set<string> = new Set();
        const unset = (name: string): boolean => !values.has(name) && !skipped.has(name);
        // the longhand may match the value
        const free = (name: string): boolean => unset(name) && this.available(name, values);
        // the longhand that accepts the values that follow
        let open: string | null = null;

        for (let i = 0; i < significant.length; i++) {
            const token: Token = significant[i];
            let prefixed: string | undefined = this.prefixes
                .get(arena.dataTypes[token])
                ?.find(
                    (name: string): boolean =>
                        free(name) &&
                        this.isPrefix(context, name, token) &&
                        (this.previous(name) === null || !unset(this.previous(name) as string)),
                );

            // the value that precedes the prefix is the value of `previous` when it is matched by a longhand that
            // precedes it: `none` is the areas of `grid-template: none`, the rows of `grid-template: none / 1fr`
            if (prefixed === undefined && order.length > 0) {
                const last: string = order[order.length - 1];
                const tokens: Token[] | undefined = values.get(last);

                prefixed = this.prefixes.get(arena.dataTypes[token])?.find((name: string): boolean => {
                    const previous: string | null = this.previous(name);

                    return (
                        previous !== null &&
                        previous !== last &&
                        free(name) &&
                        free(previous) &&
                        this.isPrefix(context, name, token) &&
                        tokens?.length === 1 &&
                        this.accepts(context, previous, tokens[0])
                    );
                });

                if (prefixed !== undefined) {
                    const previous: string = this.previous(prefixed) as string;

                    values.delete(last);
                    values.set(previous, tokens as Token[]);
                    order[order.length - 1] = previous;
                }
            }

            if (prefixed !== undefined) {
                order.push(prefixed);
                open = null;

                if (this.isPrefix(context, prefixed, significant[i + 1])) {
                    skipped.add(prefixed);
                } else {
                    values.set(prefixed, []);
                    open = prefixed;
                }

                continue;
            }

            if (arena.dataTypes[token] === EnumToken.CommaTokenType) {
                // a list of values: `font-family`
                if (open === null || (this.property(open).separator as TokenConfig | undefined)?.typ !== "Comma") {
                    return null;
                }

                values.get(open)!.push(token);
                continue;
            }

            // the value that follows a modifier: `entry 10%`
            if (open !== null && this.follows(context, open, values.get(open)!, token)) {
                values.get(open)!.push(token);
                continue;
            }

            // a keyword of another longhand is a value of this longhand: `font: italic normal`
            if (
                open !== null &&
                (values.get(open)!.length === 0 ||
                    (this.property(open).multiple &&
                        !this.matching(context, token).some((name: string): boolean => name !== open && free(name)))) &&
                this.accepts(context, open, token)
            ) {
                values.get(open)!.push(token);
                continue;
            }

            open = null;

            const name: string | undefined =
                this.matching(context, token).find(free) ??
                this.typedLonghands.find((name: string): boolean => free(name) && this.type(context, name, token));

            if (name === undefined) {
                // a value of a longhand whose values are interleaved: `'a' 10px 'b'`
                const other: string | undefined = this.pattern.find(
                    (other: string): boolean =>
                        values.has(other) && this.interleaves(other) && this.accepts(context, other, token),
                );

                if (other === undefined) {
                    return null;
                }

                values.get(other)!.push(token);
                open = other;
                continue;
            }

            // the keyword of a flag sets the first keyword of the longhand: `weight` is `auto`
            values.set(
                name,
                this.property(name).flag === undefined
                    ? [token]
                    : context.template((this.property(name).keywords as string[])[0]),
            );
            order.push(name);

            if (this.property(name).flag !== undefined) {
                continue;
            }

            if (
                this.property(name).multiple ||
                this.property(name).separator != null ||
                this.modifier(context, name, token)
            ) {
                open = name;
            }
        }

        for (const name of order) {
            // a keyword that is the whole value is followed by another value: `font-variant: none small-caps`
            if (
                values.get(name)?.length === 0 ||
                (significant.length > 1 && this.exclusive(context, name, values.get(name) ?? []))
            ) {
                return null;
            }
        }

        return this.complete(context, values, order);
    }

    /**
     * the values of the omitted longhands that are set by the values of the item: `implied` and `set`
     * @param context
     * @param values
     * @param order
     */
    private complete(context: ModelContext, values: Item, order: string[]): Parsed {
        for (const name of this.pattern) {
            if (!values.has(name) && this.property(name).implied !== undefined) {
                values.set(name, this.omitted(context, name, values));
            }
        }

        for (const [name, others] of Object.entries(this.config.set ?? {})) {
            for (const other of others) {
                if (values.has(name) && !values.has(other)) {
                    values.set(other, values.get(name)!);
                }
            }
        }

        return { values, order };
    }

    /**
     * removeDefaults(): the values of an item without the initial values. the value of a longhand is written when it
     * is required, when the value that follows a prefix is written (the value of `previous`), when another longhand
     * would match the value that follows it (the duration of `transition` precedes a delay), when a longhand of `set`
     * is not its value, or when it is the value of `after` of a value that is written (`offset: none 10px`). the
     * values of the `reset` longhands are the initial values, a flag is written with its keyword
     * @param context
     * @param item the values of every longhand
     * @param order the order of the values as they are written, null for the order of the properties
     * @param last the item is the last item of the list
     * @returns the tokens, an empty array when every value is omitted, null if the values are not a value of the
     * shorthand
     */
    serialize(context: ModelContext, item: Item, order: string[] | null, last: boolean): Token[] | null {
        const values: Item = new Map();
        const written: Set<string> = new Set();

        // every value is the initial value: the value is the default value of the shorthand, the values that the
        // syntax requires (`keepDefault`) are not written. a required value is written, a shorthand without a default
        // value is written with its values
        if (
            (this.config.default?.length ?? 0) > 0 &&
            !this.pattern.some((name: string): boolean => this.property(name).required === true) &&
            this.pattern.every(
                (name: string): boolean =>
                    (this.property(name).final === true && !last) ||
                    (item.has(name) &&
                        this.property(name).flag === undefined &&
                        this.isDefault(context, name, item.get(name)!)),
            )
        ) {
            return [];
        }

        item = this.spans(context, item);

        for (const name of this.pattern) {
            const property: PropertyMapType = this.property(name);

            if (property.final && !last) {
                if (item.has(name)) {
                    return null;
                }

                continue;
            }

            const value: Token[] = this.minify(context, name, item.get(name)!);

            // a value of the longhand that is not a value of the shorthand: `font-width: 80%`, several values of a
            // longhand of a single value (`border-width: 1px 2px`). the initial value of a longhand is omitted, it is
            // not matched: `grid-auto-rows: auto` in `grid: 1fr / 2fr` (`auto` is a track size of the template)
            if (
                !(
                    !property.required &&
                    !property.keepDefault &&
                    item.has(name) &&
                    this.isDefault(context, name, item.get(name)!) &&
                    this.isOmitted(context, name, value, item)
                ) &&
                ((value.length > 1 &&
                    !property.multiple &&
                    property.separator == null &&
                    property.modifiers == null &&
                    (property.box == null || property.box === false)) ||
                    !value.every(
                        (token: Token): boolean =>
                            this.accepts(context, name, token) ||
                            (context.arena.dataTypes[token] === EnumToken.CommaTokenType && property.separator != null),
                    ))
            ) {
                return null;
            }

            values.set(name, value);

            if (property.required || property.keepDefault || !this.isOmitted(context, name, value, item)) {
                // the value of a reset longhand is not a value of the shorthand. a flag is the first keyword of the
                // longhand: `font-synthesis-style: oblique-only` is not a value of `font-synthesis`
                if (
                    property.reset ||
                    (property.flag !== undefined && context.renderAll(value) !== (property.keywords as string[])[0])
                ) {
                    return null;
                }

                written.add(name);
            }
        }

        // the value of `set` is written when it is not the value of the longhand that sets it
        for (const [name, others] of Object.entries(this.config.set ?? {})) {
            for (const other of others) {
                if (written.has(name) || written.has(other)) {
                    written.add(name);

                    if (context.renderAll(values.get(name)!) === context.renderAll(values.get(other)!)) {
                        written.delete(other);
                    } else {
                        written.add(other);
                    }
                }
            }
        }

        for (let changed: boolean = true; changed;) {
            changed = false;

            for (const name of written) {
                const previous: string | null = this.previous(name);
                const after: string | undefined = this.property(name).after;
                // a longhand that is not matched once the value of `before` is matched does not match the value
                const preceded = (other: string): boolean => {
                    const before: string | undefined = this.property(other).before;

                    return before !== undefined && (written.has(before) || before === after);
                };
                const others: string[] =
                    this.property(name).flag !== undefined
                        ? // the keyword of a flag is matched with its longhand
                          []
                        : previous === null
                          ? // the longhands that precede it in the pattern and would match its value: they have its
                            // keyword (`animation-range: normal exit`), or its type
                            this.pattern
                                .slice(0, this.pattern.indexOf(name))
                                .filter(
                                    (other: string): boolean =>
                                        this.prefix(other) === null &&
                                        values.has(other) &&
                                        values.get(name)!.length > 0 &&
                                        !preceded(other) &&
                                        (this.matches(context, other, values.get(name)![0]) ||
                                            (!this.matches(context, name, values.get(name)![0]) &&
                                                this.property(other).flag === undefined &&
                                                this.type(context, other, values.get(name)![0]))),
                                )
                          : [previous];

                // the value follows the value of `after`: `offset: none 10px`
                if (after !== undefined) {
                    others.push(after);
                }

                for (const other of others) {
                    if (!written.has(other)) {
                        written.add(other);
                        changed = true;
                    }
                }
            }
        }

        // a keyword that is the whole value is written with another value: `font-variant: none small-caps`
        if (written.size > 1) {
            for (const name of written) {
                if (this.exclusive(context, name, values.get(name)!)) {
                    return null;
                }
            }
        }

        // the values written after the values of another longhand (`interleave`), by the other longhand: the size of
        // a row follows its string. the other longhand is omitted when it is its initial value: `none 10px / 1fr` is
        // `10px / 1fr`
        const interleaved: Map<string, string> = new Map();

        for (const name of this.pattern) {
            const interleave: PropertyMapType["interleave"] = this.property(name).interleave;

            if (interleave === undefined || !values.has(name) || !values.has(interleave.with)) {
                continue;
            }

            if (this.isDefault(context, interleave.with, values.get(interleave.with)!)) {
                written.delete(interleave.with);
                continue;
            }

            if (written.has(interleave.with)) {
                // the initial value is not a value of an item: the items without a value are `auto`
                if (this.isDefault(context, name, values.get(name)!)) {
                    return null;
                }

                written.add(name);
                interleaved.set(interleave.with, name);
            }
        }

        let sequence: string[] = order ?? this.order;

        if (order !== null) {
            for (const name of written) {
                if (!order.includes(name)) {
                    sequence = this.order;
                    break;
                }
            }
        }
        const parts: Token[][] = [];

        for (const name of sequence) {
            if ([...interleaved.values()].includes(name)) {
                continue;
            }

            if (interleaved.has(name)) {
                const tokens: Token[] | null = this.interleave(
                    context,
                    values.get(name)!,
                    interleaved.get(name)!,
                    values,
                );

                if (tokens === null) {
                    return null;
                }

                parts.push(tokens);
                continue;
            }

            if (written.has(name)) {
                const prefix: TokenConfig | null = this.prefix(name);
                const flag: string | undefined = this.property(name).flag;
                // the keyword of a flag: `weight`
                const value: Token[] =
                    flag === undefined ? values.get(name)! : [context.token(EnumToken.IdenTokenType, flag)];

                parts.push(
                    prefix === null
                        ? value
                        : [context.token(EnumToken[prefix.typ as keyof typeof EnumToken], prefix.val), ...value],
                );
            }
        }

        let tokens: Token[] = context.join(parts);

        // a value of the shorthand whose values are the initial values (`default`) is the first value, the shortest:
        // `columns: auto auto` is `columns: auto`
        if (tokens.length > 0 && (this.config.default ?? []).includes(context.renderAll(context.significant(tokens)))) {
            return [];
        }

        // the values folded by the shorthand (`mapping`): `flex: 1 1 auto` is `flex: auto`
        if (this.config.mapping != null) {
            const mapped: string | undefined =
                this.config.mapping[
                    this.pattern
                        .map((name: string): string => this.text(context, name, values.get(name) ?? []))
                        .join(" ")
                ];

            if (mapped !== undefined && mapped.length < context.renderAll(context.significant(tokens)).length) {
                tokens = context.template(mapped);
            }
        }

        // the minified value sets the same values
        if (tokens.length > 0) {
            const parsed: Parsed | null = this.parse(context, tokens);

            if (parsed === null) {
                return null;
            }

            for (const name of values.keys()) {
                const value: Token[] = parsed.values.get(name) ?? this.omitted(context, name, parsed.values);

                if (
                    this.text(context, name, this.minify(context, name, value)) !==
                        this.text(context, name, values.get(name)!) &&
                    !(this.isDefault(context, name, value) && this.isDefault(context, name, values.get(name)!))
                ) {
                    return null;
                }
            }
        }

        return tokens;
    }
}

/**
 * the models of the shorthands, by name
 */
const cache: Map<string, ShorthandModel> = new Map();

/**
 * the grammar of a shorthand and of its sides (`grid-row` in `grid-area`), from the configuration
 * @param shorthand
 *
 * @internal
 */
export function modelOf(shorthand: string): ShorthandModel {
    let model: ShorthandModel | undefined = cache.get(shorthand);

    if (model !== undefined) {
        return model;
    }

    const map = propertiesConfig.map as unknown as Record<string, ShorthandMapType & { map?: string }>;
    const grammar: Grammar = new Grammar(map[shorthand]);
    const sides: Record<string, Grammar> = {};

    for (const [name, definition] of Object.entries(map)) {
        if (name !== shorthand && definition.map === shorthand && definition.pattern != null) {
            sides[name] = new Grammar(definition);
        }
    }

    // the shorthands of the properties of the shorthand that have no definition have the syntax of the shorthand:
    // `border-top` is `border-top-width`, `border-top-style` and `border-top-color`, each of them a longhand of a
    // property of the pattern (`border-top-width` is a longhand of the set `border-width`)
    const sets = propertiesConfig.properties as unknown as Record<string, { shorthand: string } | undefined>;
    const derived: Record<string, Record<string, string>> = {};

    for (const [property, definition] of Object.entries(grammar.config.properties)) {
        const side: string | undefined = (definition as { shorthand?: string }).shorthand;
        const longhand: string | undefined = sets[property]?.shorthand;

        if (
            side != null &&
            map[side]?.pattern == null &&
            longhand !== undefined &&
            grammar.pattern.includes(longhand)
        ) {
            (derived[side] ??= {})[property] = longhand;
        }
    }

    const longhands: string[] = grammar.pattern;

    model = {
        shorthand,
        longhands,
        coordinator: grammar.list ? (grammar.config.coordinator ?? longhands[0]) : undefined,
        last: longhands.filter((name: string): boolean => grammar.property(name).final === true),
        sides: {
            ...Object.fromEntries(Object.entries(sides).map(([name, side]) => [name, side.pattern])),
            ...Object.fromEntries(Object.entries(derived).map(([name, side]) => [name, Object.keys(side)])),
        },
        keywords: grammar.config.keywords ?? [],
        mapping: grammar.config.mapping,
        defaults: grammar.config.default ?? [],
        initial: Object.fromEntries(
            longhands.map((name: string): [string, string] => [name, grammar.property(name).default?.[0] ?? ""]),
        ),
        requires: Object.fromEntries(
            longhands
                .filter((name: string): boolean => grammar.property(name).requires !== undefined)
                .map((name: string): [string, string[]] => [name, grammar.property(name).requires as string[]]),
        ),
        empty: grammar.config.default?.[0] ?? "",

        parse: (context: ModelContext, tokens: Token[]): Parsed | null => grammar.parse(context, tokens),
        serialize: (context: ModelContext, item: Item, order: string[] | null, last: boolean): Token[] | null =>
            grammar.serialize(context, item, order, last),
        parseSide: (context: ModelContext, side: string, tokens: Token[]): Item | null => {
            if (derived[side] !== undefined) {
                const parsed: Item | undefined = grammar.parse(context, tokens)?.values;

                if (parsed === undefined) {
                    return null;
                }

                const result: Item = new Map();

                for (const [property, longhand] of Object.entries(derived[side])) {
                    result.set(
                        property,
                        parsed.get(longhand) ?? context.template(grammar.property(longhand).default?.[0] ?? ""),
                    );
                }

                return result;
            }

            const values: Item | undefined = sides[side].parse(context, tokens)?.values;

            if (values === undefined) {
                return null;
            }

            for (const name of sides[side].pattern) {
                if (!values.has(name)) {
                    values.set(name, context.template(sides[side].property(name).default?.[0] ?? ""));
                }
            }

            return values;
        },
        serializeSide: (context: ModelContext, side: string, item: Item): Token[] | null => {
            if (derived[side] !== undefined) {
                const values: Item = new Map();

                for (const [property, longhand] of Object.entries(derived[side])) {
                    values.set(longhand, item.get(property)!);
                }

                const tokens: Token[] | null = grammar.serialize(context, values, null, true);

                return tokens?.length === 0 ? context.template(grammar.config.default?.[0] ?? "") : tokens;
            }

            const tokens: Token[] | null = sides[side].serialize(context, item, null, true);

            // every value is the initial value
            return tokens?.length === 0 ? context.template(sides[side].config.default?.[0] ?? "") : tokens;
        },
        minify: (context: ModelContext, longhand: string, tokens: Token[]): Token[] | null => {
            // the longhands of the sets are minified by their sets
            if (grammar.config.properties[longhand] === undefined) {
                return null;
            }

            const result: Token[] = grammar.minify(context, longhand, tokens);

            return context.renderAll(result).length < context.renderAll(tokens).length ? result : null;
        },
    };

    cache.set(shorthand, model);
    return model;
}
