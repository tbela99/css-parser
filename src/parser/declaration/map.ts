import { isWildCardType } from "../../syntax/constants.ts";
import { lowercase } from "../utils/text.ts";
import type {
    AstDeclaration,
    PropertyMapType,
    ShorthandMapType,
    ShorthandPropertyType,
    Token,
} from "../../@types/index.d.ts";
import type { PropertiesConfig } from "../../@types/config.d.ts";
import { eqToken } from "../utils/eq.ts";
import { getConfig } from "../utils/config.ts";
import { matchType } from "../utils/type.ts";
import { EnumToken } from "../../ast/types.ts";
import { renderValue } from "../../printer/render.ts";
import { parseString } from "../parse.ts";
import type { DeclarationMemo } from "./list.ts";
import { PropertySet } from "./set.ts";
import type { AstArena } from "../../ast/arena.ts";

const propertiesConfig: PropertiesConfig = getConfig();

/**
 * the properties of the pattern and the number of required properties, by configuration: computed once
 */
const mapSettings: WeakMap<ShorthandMapType, { pattern: string[]; requiredCount: number }> = new WeakMap();

interface TokenMap {
    t: Token[];
    value: string[];
}

/**
 * token description from the shorthand configuration
 */
interface TokenConfig {
    typ: string;
    val?: string;
}

/**
 * token type of a configuration token
 * @param config
 */
function configType(config: TokenConfig): EnumToken {
    return EnumToken[config.typ as keyof typeof EnumToken] as EnumToken;
}

/**
 * create a token from the shorthand configuration
 * @param arena
 * @param config
 */
function configToken(arena: AstArena, config: TokenConfig | null | undefined): Token {
    if (config == null) {
        return arena.createToken(EnumToken.WhitespaceTokenType);
    }

    return arena.createToken(configType(config), config.val);
}

/**
 * true if the token matches the configuration token
 * @param arena
 * @param token
 * @param config
 */
function matchConfigToken(arena: AstArena, token: Token, config: TokenConfig | null | undefined): boolean {
    return (
        config != null &&
        arena.dataTypes[token] === configType(config) &&
        (config.val == null || arena.resolveString(arena.stringValue[token]) === config.val)
    );
}

/**
 * map of declarations that can be merged into a single shorthand declaration.
 * declarations are arena node ids
 */
/**
 * true if a required property is missing, or if a property does not have a value for each of the `count` values of the
 * shorthand. the token groups that are a single comment do not count
 * @param arena
 * @param propertiesMapping
 * @param tokens the token groups of each property
 * @param count
 */
function isIncomplete(
    arena: AstArena,
    propertiesMapping: Record<string, PropertyMapType>,
    tokens: { [key: string]: Token[][] },
    count: number,
): boolean {
    for (const name in propertiesMapping) {
        if (propertiesMapping[name].required && !(name in tokens)) {
            return true;
        }
    }

    for (const name in tokens) {
        let values: number = 0;

        for (const group of tokens[name]) {
            if (group.length !== 1 || arena.dataTypes[group[0]] !== EnumToken.CommentTokenType) {
                values++;
            }
        }

        if (values !== count) {
            return true;
        }
    }

    return false;
}

export class PropertyMap {
    public declarations: Map<string, AstDeclaration | PropertySet | PropertyMap>;
    protected config: ShorthandMapType;
    protected arena: AstArena;
    protected requiredCount: any;
    protected pattern: string[];
    /**
     * longhand property name of the matched tokens
     */
    protected propertyNames: Map<Token, string> = new Map();

    /**
     * the last shorthand declaration, as it is written
     */
    protected shorthand: AstDeclaration = 0;

    /**
     * the properties set by the declarations that follow the shorthand
     */
    protected touched: Set<string> | null = null;

    /**
     * the declarations as they are written, since the last shorthand
     */
    protected originals: AstDeclaration[] = [];

    /**
     * a declaration is expanded into its longhands: the shorthand, or a side (`border-block-start`)
     */
    protected expanded: boolean = false;

    /**
     * another declaration sets the properties of the shorthand: a declaration that follows it, or an `!important`
     * declaration. the value of the shorthand is not `0` when every value is the initial value (`border: none` is not
     * `border: 0`, which sets `border-width: 0`)
     */
    public exact: boolean = false;

    /**
     * the shorthand is computed when every property is set: the omitted properties are set to their initial value,
     * another declaration sets them (the shorthand is `!important`, or a declaration that precedes it sets them)
     */
    public complete: boolean = false;

    /**
     * results shared by the lists of a minification: the default values are parsed once
     */
    protected memo: DeclarationMemo | null;

    /**
     * @param arena
     * @param config
     * @param memo results shared by the lists of a minification
     */
    constructor(arena: AstArena, config: ShorthandMapType, memo: DeclarationMemo | null = null) {
        this.memo = memo;

        let settings: { pattern: string[]; requiredCount: number } | undefined = mapSettings.get(config);

        if (settings === undefined) {
            const pattern: string[] = config.pattern.split(" ");
            // the properties of the pattern: the properties of the longhands of the sides are not values of the shorthand
            const values: PropertyMapType[] = pattern.map((property: string) => config.properties[property]);

            settings = {
                pattern,
                requiredCount:
                    values.reduce((acc: number, curr: PropertyMapType): number => (curr.required ? ++acc : acc), 0) ||
                    values.length,
            };

            mapSettings.set(config, settings);
        }

        // shared by the maps of the configuration: not modified
        this.pattern = settings.pattern;
        this.arena = arena;
        this.requiredCount = settings.requiredCount;
        this.config = config;
        this.declarations = new Map<string, AstDeclaration>();
    }

    /**
     * the shorthands of the properties that have the syntax of the shorthand, by configuration, see
     * {@link PropertyMap.sides}
     */
    protected static cache: WeakMap<ShorthandMapType, Map<string, string[]>> = new WeakMap();

    /**
     * the shorthands of the properties of the shorthand that have no definition, with their longhands: they have the
     * syntax of the shorthand. `border-block-start` is `border-block-start-color`, `border-block-start-style` and
     * `border-block-start-width` in `border-block`. a shorthand with its own definition (`grid-row` in `grid-area`)
     * is merged by its definition
     */
    protected sides(): Map<string, string[]> {
        let sides: Map<string, string[]> | undefined = PropertyMap.cache.get(this.config);

        if (sides === undefined) {
            sides = new Map();

            for (const [property, definition] of Object.entries(this.config.properties)) {
                const shorthand: string | undefined = (definition as { shorthand?: string }).shorthand;

                // @ts-ignore
                if (shorthand != null && propertiesConfig.map[shorthand]?.pattern == null) {
                    sides.set(shorthand, [...(sides.get(shorthand) ?? []), property]);
                }
            }

            PropertyMap.cache.set(this.config, sides);
        }

        return sides;
    }

    /**
     *
     * @param declaration
     */
    add(declaration: AstDeclaration): this {
        const arena: AstArena = this.arena;
        const nam: string = arena.resolveString(arena.name[declaration]);
        // a shorthand of the properties of this shorthand, with the syntax of this shorthand: border-block-start and
        // border-block-end in border-block, see PropertyMap.sides()
        const longhands: string[] | undefined = this.sides().get(nam);

        if (longhands !== undefined) {
            const count: number = this.originals.length;

            // the values of the expanded shorthand are the values of its longhands, the omitted values are the
            // initial values. `border-block-start: 1px` is `border-block-start-width: 1px; border-block-start-style:
            // none; border-block-start-color: currentcolor`
            this.matchTypes(declaration);

            for (const longhand of longhands) {
                // the property of this shorthand that sets the longhand: `border-block-color`
                // @ts-ignore
                const property: string = propertiesConfig.properties[longhand]?.shorthand ?? longhand;
                const values: Token[] = [];

                for (const token of arena.tokens(declaration)) {
                    if (this.propertyNames.get(token) === property) {
                        if (values.length > 0) {
                            values.push(arena.createToken(EnumToken.WhitespaceTokenType));
                        }

                        values.push(arena.clone(token, true));
                    }
                }

                this.add(
                    arena.createDeclaration(
                        EnumToken.DeclarationNodeType,
                        longhand,
                        values.length > 0
                            ? values
                            : this.memo == null
                              ? parseString(arena, this.config.properties[property].default[0])
                              : this.memo.parse(arena, this.config.properties[property].default[0]),
                        null,
                        null,
                    ),
                );
            }

            this.originals.length = count;
            this.originals.push(declaration);
            this.expanded = true;
            return this;
        }

        // a shorthand merged into this shorthand, and its longhands: `grid-row` and `grid-row-start` in `grid-area`
        // @ts-ignore
        const parent: { map?: string; shorthand: string } | undefined = propertiesConfig.map[nam];

        if (parent != null && parent.map === this.config.shorthand && parent.shorthand !== this.config.shorthand) {
            if (!this.declarations.has(parent.shorthand)) {
                this.declarations.set(
                    parent.shorthand,
                    // @ts-ignore
                    new PropertyMap(arena, <ShorthandMapType>propertiesConfig.map[parent.shorthand], this.memo),
                );
            }

            (this.declarations.get(parent.shorthand) as PropertyMap).add(declaration);
            this.originals.push(declaration);
            return this;
        }

        if (nam === this.config.shorthand) {
            this.shorthand = declaration;
            this.originals = [declaration];
            this.expanded = true;
            this.touched = null;
            this.declarations.clear();
            this.declarations.set(nam, declaration);

            this.matchTypes(declaration);
        } else {
            if (this.shorthand !== 0) {
                // @ts-ignore
                (this.touched ??= new Set()).add(<string>propertiesConfig.properties[nam]?.shorthand ?? nam);
            }
            this.originals.push(declaration);

            const separator: TokenConfig | null = (this.config.separator as TokenConfig | undefined) ?? null;

            // expand shorthand
            if (this.declarations.has(this.config.shorthand)) {
                const tokens: { [key: string]: Token[][] } = {};
                const values: Token[] = [];
                const val: Token[][] = [[]];

                for (const curr of arena.tokens(this.declarations.get(this.config.shorthand) as AstDeclaration)) {
                    if (matchConfigToken(arena, curr, separator)) {
                        val.push([]);
                        continue;
                    }

                    val[val.length - 1].push(curr);
                }

                for (let current = 0; current < val.length; current++) {
                    values.push(
                        ...this.pattern.reduce((acc: Token[], property: string): Token[] => {
                            // let current: number = 0;
                            const props: PropertyMapType = this.config.properties[property];

                            for (let i = 0; i < acc.length; i++) {
                                if (
                                    arena.dataTypes[acc[i]] === EnumToken.CommentTokenType ||
                                    arena.dataTypes[acc[i]] === EnumToken.WhitespaceTokenType
                                ) {
                                    acc.splice(i, 1);
                                    i--;

                                    continue;
                                }

                                if (this.propertyNames.get(acc[i]) === property || matchType(arena, acc[i], props)) {
                                    if ("prefix" in props && props.previous != null && !(props.previous in tokens)) {
                                        return acc;
                                    }

                                    if (!(property in tokens)) {
                                        tokens[property] = [[acc[i]]];
                                    } else {
                                        if (current === tokens[property].length) {
                                            tokens[property].push([acc[i]]);
                                        } else {
                                            tokens[property][current].push(
                                                arena.createToken(EnumToken.WhitespaceTokenType),
                                                acc[i],
                                            );
                                        }
                                    }

                                    acc.splice(i, 1);
                                    i--;

                                    if (
                                        "prefix" in props &&
                                        i >= 0 &&
                                        matchConfigToken(arena, acc[i], props.prefix as TokenConfig)
                                    ) {
                                        acc.splice(i, 1);
                                        i--;
                                    }

                                    if ((<PropertyMapType>props).multiple) {
                                        continue;
                                    }

                                    return acc;
                                } else {
                                    if (property in tokens && tokens[property].length > current) {
                                        return acc;
                                    }
                                }
                            }

                            if (property in tokens && tokens[property].length > current) {
                                return acc;
                            }

                            // default
                            if (props.default.length > 0) {
                                // inlined: this.parse(props.default[0])
                                const defaults: Token[] =
                                    this.memo == null
                                        ? parseString(this.arena, props.default[0])
                                        : this.memo.parse(this.arena, props.default[0]);

                                if (!(property in tokens)) {
                                    tokens[property] = [[...defaults]];
                                } else {
                                    if (current === tokens[property].length) {
                                        tokens[property].push([]);

                                        for (let i = 0; i < defaults.length; i++) {
                                            tokens[property][current].push(defaults[i]);
                                        }
                                    } else {
                                        tokens[property][current].push(
                                            arena.createToken(EnumToken.WhitespaceTokenType),
                                        );
                                        for (let i = 0; i < defaults.length; i++) {
                                            tokens[property][current].push(defaults[i]);
                                        }
                                    }
                                }
                            }

                            return acc;
                        }, val[current]),
                    );
                }

                if (values.length === 0) {
                    this.declarations = Object.entries(tokens).reduce(
                        (acc: Map<string, AstDeclaration>, curr: [string, Token[][]]) => {
                            acc.set(
                                curr[0],
                                arena.createDeclaration(
                                    EnumToken.DeclarationNodeType,
                                    curr[0],
                                    curr[1].reduce((acc, curr) => {
                                        if (acc.length > 0) {
                                            acc.push(configToken(arena, separator));
                                        }

                                        for (let i = 0; i < curr.length; i++) {
                                            acc.push(this.take(curr[i]));
                                        }

                                        return acc;
                                    }, [] as Token[]),
                                    null,
                                    null,
                                ),
                            );

                            return acc;
                        },
                        new Map<string, AstDeclaration>(),
                    );
                }
            }

            // @ts-ignore
            const config: ShorthandPropertyType = <ShorthandPropertyType>propertiesConfig.properties[nam];

            let property: string = nam;

            if (config != null) {
                property = config.shorthand;

                let value: AstDeclaration | PropertySet = <AstDeclaration | PropertySet>this.declarations.get(property);

                if (!(value instanceof PropertySet)) {
                    this.declarations.set(
                        property,
                        // @ts-ignore
                        new PropertySet(arena, propertiesConfig.properties[config.shorthand]),
                    );

                    // Token[]
                    if (value != null) {
                        // @ts-ignore
                        (<PropertySet>this.declarations.get(property)).add(value);
                    }
                }

                (<PropertySet>this.declarations.get(property)).add(declaration);
            } else {
                this.declarations.set(nam, declaration);
            }
        }

        return this;
    }

    [Symbol.iterator](): IterableIterator<AstDeclaration> {
        // the shorthands merged into this shorthand (`grid-row` in `grid-area`) follow the shorthand that sets their
        // properties
        for (const value of this.declarations.values()) {
            if (value instanceof PropertyMap) {
                value.exact ||= this.exact;
                value.complete ||= this.complete || this.shorthand !== 0;
            }
        }

        if (!this.expanded) {
            return this.computed();
        }

        const arena: AstArena = this.arena;
        const iterator: IterableIterator<AstDeclaration> = this.computed();
        let declarations: AstDeclaration[] = [];

        for (let value = iterator.next(); !value.done; value = iterator.next()) {
            declarations.push(value.value);
        }

        // the shorthand
        if (
            declarations.length === 1 &&
            typeof declarations[0] === "number" &&
            arena.resolveString(arena.name[declarations[0]]) === this.config.shorthand
        ) {
            return declarations[Symbol.iterator]();
        }

        // a shorthand that is not computed from its expanded values is rendered as it is written, followed by the
        // properties set after it: the omitted values of the shorthand are kept (`flex: 1` sets `flex-basis: 0%`,
        // `border` resets `border-image`)
        if (this.shorthand !== 0) {
            declarations = [this.shorthand];

            for (const [property, value] of this.declarations) {
                if (value instanceof PropertyMap) {
                    // @ts-ignore
                    declarations.push(...value);
                } else if (this.touched?.has(property)) {
                    // @ts-ignore
                    declarations.push(...(value instanceof PropertySet ? value : [value]));
                }
            }
        }

        const length = (declarations: AstDeclaration[]): number =>
            declarations.reduce(
                (acc: number, curr: AstDeclaration): number =>
                    acc + renderValue(arena, curr, { minify: true }).length + 1,
                0,
            );

        // the shorthands of the sides, when they are shorter: `border-block-start: blue solid 2px;
        // border-block-end: solid 2px`
        const sides: AstDeclaration[] | null = this.sides().size === 0 ? null : this.bySide(declarations);

        if (sides !== null && length(sides) < length(declarations)) {
            declarations = sides;
        }

        // the declarations as they are written, when they are not longer
        return (length(this.originals) <= length(declarations) ? this.originals : declarations)[Symbol.iterator]();
    }

    /**
     * the declarations of the properties of the shorthand rendered with the shorthands of the sides, see
     * {@link PropertyMap.sides}: a side is rendered with its shorthand when every longhand is set, with its longhands
     * otherwise
     * @param declarations the declarations of the properties of the shorthand (`border-block-width: 1px 2px`) or of the
     * longhands of the sides
     * @returns null if a declaration is not a property of the shorthand
     */
    protected bySide(declarations: AstDeclaration[]): AstDeclaration[] | null {
        const arena: AstArena = this.arena;
        const values: Map<string, Token[]> = new Map();

        for (const declaration of declarations) {
            const name: string = arena.resolveString(arena.name[declaration]);
            const tokens: Token[] = arena
                .tokens(declaration)
                .filter(
                    (token: Token): boolean =>
                        arena.dataTypes[token] !== EnumToken.WhitespaceTokenType &&
                        arena.dataTypes[token] !== EnumToken.CommentTokenType,
                );
            // @ts-ignore
            const longhands: string[] | undefined = propertiesConfig.properties[name]?.properties;

            if (this.pattern.includes(name) && longhands != null && tokens.length <= longhands.length) {
                // a value by longhand, the first value sets the longhands that are omitted: `border-block-width: 1px`
                longhands.forEach((longhand: string, index: number) => {
                    values.set(longhand, [tokens[index] ?? tokens[0]]);
                });
            } else if (name in this.config.properties && !this.pattern.includes(name)) {
                values.set(name, tokens);
            } else {
                return null;
            }
        }

        const result: AstDeclaration[] = [];

        for (const [side, longhands] of this.sides()) {
            // a value that contains var(), env(), if() or attr() is not a value of the shorthand of the side
            if (
                !longhands.every(
                    (longhand: string) =>
                        values.has(longhand) &&
                        (values.get(longhand) as Token[]).every(
                            (token: Token) => !isWildCardType(arena.dataTypes[token]),
                        ),
                )
            ) {
                for (const longhand of longhands) {
                    if (values.has(longhand)) {
                        result.push(
                            arena.createDeclaration(
                                EnumToken.DeclarationNodeType,
                                longhand,
                                (values.get(longhand) as Token[]).map((token: Token) => arena.take(token)),
                                null,
                                null,
                            ),
                        );
                    }
                }

                continue;
            }

            // the values that are not the initial value
            const tokens: Token[] = [];

            for (const longhand of longhands) {
                const value: Token[] = values.get(longhand) as Token[];

                if (
                    value.length === 1 &&
                    this.config.properties[longhand].default.includes(
                        lowercase(renderValue(arena, value[0], { minify: true })),
                    )
                ) {
                    continue;
                }

                for (const token of value) {
                    if (tokens.length > 0) {
                        tokens.push(arena.createToken(EnumToken.WhitespaceTokenType));
                    }

                    tokens.push(arena.take(token));
                }
            }

            result.push(
                arena.createDeclaration(
                    EnumToken.DeclarationNodeType,
                    side,
                    // every value is the initial value: the exact initial values (`none`)
                    tokens.length > 0
                        ? tokens
                        : parseString(arena, this.config.default.find((value: string) => value !== "0") ?? "none"),
                    null,
                    null,
                ),
            );
        }

        return result;
    }

    /**
     * the value of the shorthand when every value is the initial value
     */
    protected initial(): string {
        return this.exact
            ? (this.config.default.find((value: string): boolean => value !== "0") ?? "")
            : this.config.default[0];
    }

    /**
     * the declarations: the shorthand when the declarations are merged
     */
    protected computed(): IterableIterator<AstDeclaration> {
        const arena: AstArena = this.arena;
        // not modified
        const propertiesMapping = this.config.properties;
        const patterns: string[] = this.pattern;

        let hasMapping: boolean = false;

        let iterable: IterableIterator<AstDeclaration>;
        let requiredCount: number = 0;
        let property: string;
        let isShorthand: boolean = true;
        let declarations: Map<string, AstDeclaration | PropertySet | PropertyMap> = this.declarations;

        for (const key of declarations.keys()) {
            if (declarations.has(key) && declarations.get(key) instanceof PropertyMap) {
                hasMapping = true;
                break;
            }
        }

        if (hasMapping) {
            const mapped: { [key: string]: AstDeclaration } = {};
            let key: string;

            for (const value of declarations.values()) {
                if (value instanceof PropertyMap) {
                    for (const [k, v] of (value as PropertyMap).declarations) {
                        if (k === (value as PropertyMap).config.shorthand) {
                            const values: Token[] = arena.tokens(v as AstDeclaration);

                            for (const [key] of Object.entries((value as PropertyMap).config.properties)) {
                                mapped[key] = arena.clone(v as AstDeclaration);

                                const mappedValues: Token[] = [];

                                for (let i = 0; i < values.length; i++) {
                                    if (key === (value as PropertyMap).propertyNames.get(values[i])) {
                                        if (mappedValues.length > 0) {
                                            mappedValues.push(arena.createToken(EnumToken.WhitespaceTokenType));
                                        }

                                        mappedValues.push((value as PropertyMap).take(values[i]));
                                    }
                                }

                                if (mappedValues.length === 0) {
                                    mappedValues.push(
                                        // inlined: this.parse((value as PropertyMap).config.properties[key].default[0])
                                        ...(this.memo == null
                                            ? parseString(
                                                  this.arena,
                                                  (value as PropertyMap).config.properties[key].default[0],
                                              )
                                            : this.memo.parse(
                                                  this.arena,
                                                  (value as PropertyMap).config.properties[key].default[0],
                                              )),
                                    );
                                }

                                arena.setTokenList(mapped[key], mappedValues);
                            }
                        } else {
                            mapped[k] = v as AstDeclaration;
                        }
                    }
                } else {
                    // a property set has no name
                    key =
                        value instanceof PropertySet ? "undefined" : arena.resolveString(arena.name[value as AstDeclaration]);
                    mapped[key] = value as AstDeclaration;
                }
            }

            // console.error(mapped);

            if (patterns.length === Object.keys(mapped).length) {
                declarations = new Map<string, AstDeclaration | PropertySet | PropertyMap>();

                for (const key of patterns) {
                    if (mapped[key] != null) {
                        declarations.set(key, mapped[key]);
                    }
                }
            }
        }

        for (property of Object.keys(propertiesMapping)) {
            const val: AstDeclaration | PropertySet | undefined = <AstDeclaration | PropertySet | undefined>(
                declarations.get(property)
            );

            // a set that does not set every property is not a value of the shorthand: `border-top-width: 1px` is not
            // merged into `border`
            if (val instanceof PropertySet && !val.isShortHand()) {
                isShorthand = false;
                break;
            }

            if (propertiesMapping[property].required) {
                if (val === undefined) {
                    isShorthand = false;
                    break;
                }

                requiredCount++;
            }
        }

        if (requiredCount === 0) {
            requiredCount = declarations.size;
        }

        // the omitted properties of a shorthand are set to their initial value: the shorthand is not computed when
        // another declaration sets them (an `!important` shorthand overrides the declarations that are not important)
        if (this.complete && this.shorthand === 0 && !patterns.every((pattern: string) => declarations.has(pattern))) {
            isShorthand = false;
        }

        if (!isShorthand || requiredCount < this.requiredCount) {
            if (isShorthand && declarations.has(this.config.shorthand)) {
                const cache: Map<Token, string> = new Map();

                const removeDefaults = (declaration: AstDeclaration): AstDeclaration => {
                    let i: number;
                    let t: Token;
                    let map: Map<string, TokenMap> = new Map();

                    let value: Token[] = [];
                    let values: Token[][] = [];

                    const sep: TokenConfig | null = (this.config.separator as TokenConfig | undefined) ?? null;
                    const typ: EnumToken = sep == null ? EnumToken.CommaTokenType : configType(sep);
                    const separator: string = sep == null ? "," : (sep.val ?? "");

                    this.matchTypes(declaration);

                    values.push(value);

                    const declarationValues: Token[] = arena.tokens(declaration);

                    for (i = 0; i < declarationValues.length; i++) {
                        t = declarationValues[i];

                        if (!cache.has(t)) {
                            cache.set(t, renderValue(arena, t, { minify: true }));
                        }

                        if (arena.dataTypes[t] === typ && separator === <string>cache.get(t)) {
                            this.removeDefaults(map, value);

                            value = [];
                            values.push(value);
                            map.clear();

                            continue;
                        }

                        value.push(t);

                        const propertyName: string | undefined = this.propertyNames.get(t);

                        if (propertyName != null) {
                            if (!map.has(propertyName)) {
                                map.set(propertyName, { t: [t], value: [<string>cache.get(t)] });
                            } else {
                                const v: TokenMap = <TokenMap>map.get(propertyName);

                                v.t.push(t);
                                v.value.push(<string>cache.get(t));
                            }
                        }
                    }

                    this.removeDefaults(map, value);

                    const result: Token[] = values.reduce(
                        (acc: Token[], curr: Token[]) => {
                            if (sep != null && acc.length > 0) {
                                acc.push(configToken(arena, sep));
                            }

                            for (const cr of curr) {
                                if (
                                    arena.dataTypes[cr] === EnumToken.WhitespaceTokenType &&
                                    acc.length > 0 &&
                                    arena.dataTypes[acc[acc.length - 1]] === EnumToken.WhitespaceTokenType
                                ) {
                                    continue;
                                }

                                acc.push(cr);
                            }

                            return acc;
                        },
                        <Token[]>[],
                    );

                    while (
                        result.length > 0 &&
                        arena.dataTypes[result[result.length - 1]] === EnumToken.WhitespaceTokenType
                    ) {
                        result.pop();
                    }

                    while (result.length > 0 && arena.dataTypes[result[0]] === EnumToken.WhitespaceTokenType) {
                        result.shift();
                    }

                    arena.setTokenList(declaration, result);

                    // the values separated by a whitespace are the key of the mapping, whatever whitespace is written:
                    // `grid-template: none/none` is `none / none`, mapped to `none`
                    if (this.config.mapping != null) {
                        const key: string = arena
                            .tokens(declaration)
                            .filter(
                                (t: Token): boolean =>
                                    arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
                                    arena.dataTypes[t] !== EnumToken.CommentTokenType,
                            )
                            .map((t: Token): string => renderValue(arena, t, { minify: true, removeComments: true }))
                            .join(" ");

                        if (key in this.config.mapping) {
                            arena.setTokenList(
                                declaration,
                                this.memo == null
                                    ? parseString(this.arena, <string>this.config.mapping[key])
                                    : this.memo.parse(this.arena, <string>this.config.mapping[key]),
                            );
                        }
                    }

                    return declaration;
                };

                const values: AstDeclaration[] = [...declarations.values()].reduce(
                    (acc: AstDeclaration[], curr: AstDeclaration | PropertySet | PropertyMap) => {
                        if (curr instanceof PropertySet || curr instanceof PropertyMap) {
                            for (const declaration of curr) {
                                acc.push(declaration);
                            }
                        } else {
                            acc.push(curr);
                        }

                        return acc;
                    },
                    <AstDeclaration[]>[],
                );

                let isImportant: boolean = false;
                let dec: AstDeclaration;

                const filtered: AstDeclaration[] = [];

                for (const declaration of values) {
                    // the initial values of the shorthand are removed, not the values of the declarations that follow
                    // it. the initial values are kept when they are set exactly: `0` is not the initial value of
                    // `border-width`
                    dec =
                        this.exact || arena.resolveString(arena.name[declaration]) !== this.config.shorthand
                            ? declaration
                            : // the declaration as it is written is kept when other declarations follow it, see
                              // [Symbol.iterator]()
                              removeDefaults(values.length === 1 ? declaration : arena.clone(declaration, true));

                    let empty: boolean = true;

                    for (const t of arena.tokens(dec)) {
                        if (arena.dataTypes[t] === EnumToken.ImportantTokenType) {
                            isImportant = true;
                        } else if (arena.dataTypes[t] !== EnumToken.WhitespaceTokenType) {
                            empty = false;
                        }
                    }

                    // every declaration that has a value: `grid-area: 1/2/3/4; grid-row-start: 5`
                    if (!empty) {
                        filtered.push(dec);
                    }
                }

                if (filtered.length === 0 && this.config.default.length > 0) {
                    filtered.push(
                        arena.createDeclaration(
                            EnumToken.DeclarationNodeType,
                            this.config.shorthand,
                            // inlined: this.parse(this.initial())
                            this.memo == null
                                ? parseString(this.arena, this.initial())
                                : this.memo.parse(this.arena, this.initial()),
                            null,
                            null,
                        ),
                    );

                    if (isImportant) {
                        arena.appendToken(filtered[0], arena.createToken(EnumToken.ImportantTokenType));
                    }
                }

                return (filtered.length > 0 ? filtered : values)[Symbol.iterator]();
            }

            for (const declaration of declarations.values()) {
                if (declaration instanceof PropertySet || declaration instanceof PropertyMap) {
                    continue;
                }

                const nam: string = arena.resolveString(arena.name[declaration]);
                const config = nam === this.config.shorthand ? this.config : (propertiesMapping[nam] ?? this.config);

                if (!("mapping" in config)) {
                    continue;
                }

                const declarationValues: Token[] = arena.tokens(declaration);

                // @ts-ignore
                for (const [key, val] of Object.entries(config.mapping)) {
                    // compared, not attached: the tokens are not cloned
                    const keys: Token[] =
                        this.memo == null ? parseString(this.arena, key) : this.memo.template(this.arena, key);

                    if (keys.length !== declarationValues.length) {
                        continue;
                    }

                    if (keys.every((k: Token, index: number) => eqToken(arena, k, declarationValues[index]))) {
                        // inlined: this.parse(val as string)
                        arena.setTokenList(
                            declaration,
                            this.memo == null
                                ? parseString(this.arena, val as string)
                                : this.memo.parse(this.arena, val as string),
                        );
                        break;
                    }
                }
            }

            // @ts-ignore
            iterable = declarations.values();
        } else {
            let count: number = 0;
            let match: boolean;
            const separator: TokenConfig | null = (this.config.separator as TokenConfig | undefined) ?? null;
            const tokens: { [key: string]: Token[][] } = <{ [key: string]: Token[][] }>{};

            // @ts-ignore
            Object.entries(propertiesMapping).reduce(
                (acc: string[], curr: [string, PropertyMapType]): string[] => {
                    if (!declarations.has(curr[0])) {
                        if (curr[1].required) {
                            acc.push(<string>curr[0]);
                        }

                        return acc;
                    }

                    let current: number = 0;

                    const props: PropertyMapType = propertiesMapping[curr[0]];
                    const properties: AstDeclaration | PropertySet = <AstDeclaration | PropertySet>(
                        declarations.get(curr[0])
                    );

                    for (const declaration of properties instanceof PropertySet ||
                    (properties as unknown) instanceof PropertyMap
                        ? [...(properties as PropertySet)].flat()
                        : [properties]) {
                        for (const val of arena.tokens(declaration)) {
                            if (matchConfigToken(arena, val, separator)) {
                                current++;

                                if (tokens[curr[0]].length === current) {
                                    tokens[curr[0]].push([]);
                                }

                                continue;
                            }

                            const valType: EnumToken = arena.dataTypes[val];

                            if (valType === EnumToken.WhitespaceTokenType || valType === EnumToken.CommentTokenType) {
                                continue;
                            }

                            if (
                                props.multiple &&
                                props.separator != null &&
                                configType(props.separator as TokenConfig) === valType &&
                                (valType === EnumToken.CommaTokenType ||
                                    (props.separator as TokenConfig).val === arena.resolveString(arena.stringValue[val]))
                            ) {
                                continue;
                            }

                            match = matchType(arena, val, curr[1]);

                            if (isShorthand) {
                                // a property that is not multiple has a single value: the values by side of a set
                                // (`border-width: 1px 2px`) are not a value of `border`
                                isShorthand =
                                    match &&
                                    (props.multiple ||
                                        !(properties instanceof PropertySet) ||
                                        !(tokens[curr[0]]?.[current]?.length > 0));
                            }

                            if (this.propertyNames.get(val) === property || match) {
                                if (!(curr[0] in tokens)) {
                                    tokens[curr[0]] = [[]];
                                }

                                // is default value
                                tokens[curr[0]][current].push(val);
                            } else {
                                acc.push(<string>curr[0]);
                                break;
                            }
                        }
                    }

                    if (count === 0) {
                        count = current;
                    }

                    return acc;
                },
                <string[]>[],
            );

            // grid-template: `<rows> / <columns>` when there are no areas, the track size of each row follows its string
            // otherwise (`'a' 10px 'b' 20px / 1fr`), the line names are kept where they are. the declarations are kept
            // when the rows are not a track size by string
            if (this.config.shorthand === "grid-template" && patterns.length === Object.keys(tokens).length) {
                const areas: Token[] = tokens[patterns[0]][0];
                const rows: Token[] = tokens[patterns[1]][0];
                const columns: Token[] = tokens[patterns[2]][0];
                const keyword = (values: Token[], value: string): boolean =>
                    values.length === 1 &&
                    arena.dataTypes[values[0]] === EnumToken.IdenTokenType &&
                    arena.stringEqualsIgnoreCase(arena.stringValue[values[0]], value);
                // the values of a track list separated by a whitespace, like the shorthands computed from their
                // properties: `1fr 2fr`
                const spaced = (values: Token[]): Token[] =>
                    values.reduce((acc: Token[], curr: Token): Token[] => {
                        if (acc.length > 0) {
                            acc.push(arena.createToken(EnumToken.WhitespaceTokenType));
                        }

                        acc.push(curr);

                        return acc;
                    }, [] as Token[]);
                const separator: TokenConfig = this.config.properties[patterns[2]]?.prefix as TokenConfig;
                let result: Token[] | null = null;

                if (keyword(areas, "none")) {
                    result =
                        keyword(rows, "none") && keyword(columns, "none")
                            ? [areas[0]]
                            : [...spaced(rows), configToken(arena, separator), ...spaced(columns)];
                } else if (
                    areas.every((token: Token): boolean => arena.dataTypes[token] === EnumToken.StringTokenType) &&
                    !keyword(rows, "none")
                ) {
                    const sizes: Token[] = rows.filter(
                        (token: Token): boolean => arena.dataTypes[token] !== EnumToken.LineNamesTokenType,
                    );

                    // a track size by string, without repeat(). the strings without a track size are `auto`
                    if (
                        sizes.length <= areas.length &&
                        !sizes.some((token: Token): boolean =>
                            lowercase(renderValue(arena, token, { minify: true })).startsWith("repeat("),
                        )
                    ) {
                        const values: Token[] = [];
                        let index: number = 0;

                        for (const token of rows) {
                            if (arena.dataTypes[token] !== EnumToken.LineNamesTokenType) {
                                values.push(areas[index++]);
                            }

                            values.push(token);
                        }

                        // a string and the values that surround it are not separated: `'a'10px[b]'c'`
                        values.push(...areas.slice(index));
                        result = values;

                        if (!keyword(columns, "none")) {
                            result.push(configToken(arena, separator), ...spaced(columns));
                        }
                    }
                }

                if (result !== null) {
                    const declaration: AstDeclaration = arena.clone(declarations.get(patterns[0]) as AstDeclaration);

                    arena.name[declaration] = arena.internString(this.config.shorthand);
                    arena.setTokenList(
                        declaration,
                        result.map((t: Token): Token => this.take(t)),
                    );

                    return [declaration][Symbol.iterator]();
                }

                isShorthand = false;
            }

            count++;

            if (
                !isShorthand ||
                isIncomplete(arena, propertiesMapping, tokens, count)
            ) {
                // @ts-ignore
                iterable = declarations.values();
            } else if (hasMapping) {
                if (patterns.length === Object.keys(tokens).length) {
                    const declaration: AstDeclaration = arena.clone(declarations.get(patterns[0]) as AstDeclaration);
                    const declarationValues: Token[] = arena.tokens(declaration);

                    arena.name[declaration] = arena.internString(this.config.shorthand);

                    for (let i = 0; i < patterns.length; i++) {
                        if (declarationValues.length > 0) {
                            declarationValues.push(configToken(arena, separator));
                        }

                        declarationValues.push(
                            ...tokens[patterns[i]].reduce((acc: Token[], curr: Token[]) => {
                                if (acc.length > 0) {
                                    acc.push(arena.createToken(EnumToken.WhitespaceTokenType));
                                }

                                acc.push(
                                    ...curr.reduce((acc: Token[], curr: Token) => {
                                        if (acc.length > 0) {
                                            acc.push(arena.createToken(EnumToken.WhitespaceTokenType));
                                        }

                                        acc.push(this.take(curr));

                                        return acc;
                                    }, [] as Token[]),
                                );

                                return acc;
                            }, [] as Token[]),
                        );
                    }

                    arena.setTokenList(declaration, declarationValues);

                    return [declaration][Symbol.iterator]();
                }

                iterable = declarations.values() as IterableIterator<AstDeclaration>;
            } else {
                let values: Token[] = Object.entries(tokens)
                    .reduce(
                        (acc: Token[][], curr: [string, Token[][]]) => {
                            const props: PropertyMapType = propertiesMapping[curr[0]];

                            for (let i = 0; i < curr[1].length; i++) {
                                if (acc.length === i) {
                                    acc.push([]);
                                }

                                // if (acc[acc.length - 1].length > 0) {

                                //     acc[acc.length - 1].push(
                                //         // @ts-ignore
                                //         this.config.separator != null  ?
                                //         {
                                //             ...this.config.separator,
                                //             typ: EnumToken[this.config.separator.typ as keyof typeof EnumToken],
                                //         } : <Token>{ typ: EnumToken.WhitespaceTokenType },
                                //     )
                                // }

                                let values: Token[] = curr[1][i];
                                // .reduce(
                                //     (acc, curr) => {
                                //         // if (acc.length > 0) {
                                //         //     acc.push(<Token>{ typ: EnumToken.WhitespaceTokenType });
                                //         // }

                                //         acc.push(curr);

                                //         return acc;
                                //     },
                                //     <Token[]>[],
                                //);

                                if (
                                    props.default.includes(
                                        curr[1][i]
                                            .reduce(
                                                (acc: string, curr: Token): string =>
                                                    acc + renderValue(arena, curr) + " ",
                                                "",
                                            )
                                            .trimEnd(),
                                    )
                                ) {
                                    if (!propertiesMapping[curr[0]].required) {
                                        continue;
                                    }
                                }

                                // remove default values
                                let doFilterDefault: boolean = true;

                                if (curr[0] in propertiesConfig.properties) {
                                    for (let v of values) {
                                        if (
                                            (arena.dataTypes[v] !== EnumToken.WhitespaceTokenType &&
                                                arena.dataTypes[v] !== EnumToken.CommentTokenType &&
                                                arena.dataTypes[v] !== EnumToken.IdenTokenType) ||
                                            (arena.dataTypes[v] === EnumToken.IdenTokenType &&
                                                !propertiesMapping[curr[0]].default.includes(
                                                    arena.resolveString(arena.stringValue[v]),
                                                ))
                                        ) {
                                            doFilterDefault = false;
                                            break;
                                        }
                                    }
                                }

                                // remove default values
                                const filtered: Token[] = values.filter((val: Token): boolean => {
                                    if (
                                        arena.dataTypes[val] === EnumToken.WhitespaceTokenType ||
                                        arena.dataTypes[val] === EnumToken.CommentTokenType
                                    ) {
                                        return false;
                                    }

                                    return (
                                        !doFilterDefault ||
                                        !(
                                            arena.dataTypes[val] === EnumToken.IdenTokenType &&
                                            props.default.includes(arena.resolveString(arena.stringValue[val]))
                                        )
                                    );
                                });

                                if (
                                    filtered.length > 0 ||
                                    !(this.requiredCount == requiredCount && propertiesMapping[curr[0]].required)
                                ) {
                                    values = filtered;
                                }

                                if (values.length > 0) {
                                    if ("mapping" in props) {
                                        if (
                                            !("constraints" in props) ||
                                            // @ts-ignore
                                            !("max" in props.constraints) ||
                                            values.length <= props.constraints.mapping.max
                                        ) {
                                            let i: number = values.length;
                                            while (i--) {
                                                if (
                                                    arena.dataTypes[values[i]] === EnumToken.IdenTokenType &&
                                                    // @ts-expect-error
                                                    arena.resolveString(arena.stringValue[values[i]]) in props.mapping
                                                ) {
                                                    // inlined: this.parse(props.mapping[arena.resolveString(arena.stringValue[values[i]])])
                                                    values.splice(
                                                        i,
                                                        1,
                                                        ...(this.memo == null
                                                            ? parseString(
                                                                  this.arena,
                                                                  // @ts-ignore
                                                                  props.mapping[
                                                                      arena.resolveString(arena.stringValue[values[i]])
                                                                  ],
                                                              )
                                                            : this.memo.parse(
                                                                  this.arena,
                                                                  // @ts-ignore
                                                                  props.mapping[
                                                                      arena.resolveString(arena.stringValue[values[i]])
                                                                  ],
                                                              )),
                                                    );
                                                }
                                            }
                                        }
                                    }

                                    if ("prefix" in props) {
                                        acc[i].push(configToken(arena, props.prefix as TokenConfig));
                                    } else if (acc[i].length > 0) {
                                        acc[i].push(arena.createToken(EnumToken.WhitespaceTokenType));
                                    }

                                    for (const v of values.reduce((acc: Token[], curr: Token) => {
                                        if (acc.length > 0) {
                                            acc.push(configToken(arena, props.separator as TokenConfig | undefined));
                                        }

                                        acc.push(this.take(curr));
                                        return acc;
                                    }, [])) {
                                        acc[i].push(v);
                                    }
                                }
                            }

                            return acc;
                        },
                        <Token[][]>[],
                    )
                    .reduce((acc: Token[], curr: Token[]) => {
                        if (acc.length > 0) {
                            acc.push(configToken(arena, separator));
                        }

                        if (curr.length === 0 && this.config.default.length > 0) {
                            curr.push(
                                // inlined: this.parse(this.initial())
                                ...(this.memo == null
                                    ? parseString(this.arena, this.initial())
                                    : this.memo.parse(this.arena, this.initial())
                                ).reduce(
                                    (acc: Token[], curr: Token) => {
                                        if (acc.length > 0) {
                                            acc.push(arena.createToken(EnumToken.WhitespaceTokenType));
                                        }

                                        acc.push(curr);
                                        return acc;
                                    },
                                    <Token[]>[],
                                ),
                            );
                        }

                        for (const c of curr) {
                            acc.push(c);
                        }

                        return acc;
                    }, []);

                if (this.config.mapping != null) {
                    const val: string = values.reduce(
                        (acc: string, curr: Token): string =>
                            acc +
                            renderValue(arena, curr, {
                                removeComments: true,
                                minify: true,
                            }),
                        "",
                    );

                    if (val in this.config.mapping) {
                        values.length = 0;
                        values.push(
                            arena.createToken(
                                val.charCodeAt(0) === 0x22 || val.charCodeAt(0) === 0x27
                                    ? EnumToken.StringTokenType
                                    : EnumToken.IdenTokenType,
                                // @ts-ignore
                                <string>this.config.mapping[val],
                            ),
                        );
                    }
                }

                if (
                    !this.exact &&
                    values.length === 1 &&
                    arena.stringValue[values[0]] !== 0 &&
                    this.config.default.includes(arena.resolveString(arena.lowerStringId(arena.stringValue[values[0]]))) &&
                    !arena.stringEqualsIgnoreCase(arena.stringValue[values[0]], this.initial())
                ) {
                    // inlined: this.parse(this.initial())
                    values =
                        this.memo == null
                            ? parseString(this.arena, this.initial())
                            : this.memo.parse(this.arena, this.initial());
                }

                iterable = [
                    arena.createDeclaration(EnumToken.DeclarationNodeType, this.config.shorthand, values, null, null),
                ][Symbol.iterator]();
            }
        }

        const iterators = <IterableIterator<AstDeclaration | PropertySet>[]>[];

        // @ts-ignore
        return {
            // @ts-ignore
            next(): IteratorResult<AstDeclaration> {
                let v: IteratorResult<AstDeclaration | PropertySet | PropertyMap> = iterable.next();

                // @ts-ignore
                while (v.done || v.value instanceof PropertySet) {
                    if (v.value instanceof PropertySet) {
                        // @ts-ignore
                        iterators.push(iterable);

                        iterable = (<PropertySet>v.value)[Symbol.iterator]();

                        v = iterable.next();
                    }

                    if (v.done) {
                        if (iterators.length > 0) {
                            // @ts-ignore
                            iterable = iterators.pop();

                            v = iterable.next();
                        }

                        if (v.done && iterators.length === 0) {
                            break;
                        }
                    }
                }

                return v as IteratorResult<AstDeclaration>;
            },
        };
    }

    /**
     * detach a token from its declaration: tokens are cloned when they are still attached to a declaration
     * @param token
     */
    protected take(token: Token): Token {
        if (this.arena.parents[token] === 0) {
            return token;
        }

        const clone: Token = this.arena.clone(token, true);
        const propertyName: string | undefined = this.propertyNames.get(token);

        if (propertyName != null) {
            this.propertyNames.set(clone, propertyName);
        }

        return clone;
    }

    private matchTypes(declaration: AstDeclaration) {
        const arena: AstArena = this.arena;
        const patterns: string[] = this.pattern.slice();
        const values: Token[] = [];
        const declarationValues: Token[] = arena.tokens(declaration);

        let i: number;
        let j: number;

        const map: Map<string, number> = new Map();

        for (i = 0; i < declarationValues.length; i++) {
            values.push(declarationValues[i]);
        }

        for (i = 0; i < patterns.length; i++) {
            for (j = 0; j < values.length; j++) {
                if (!map.has(patterns[i])) {
                    // @ts-ignore
                    map.set(patterns[i], <number>this.config.properties?.[patterns[i]]?.constraints?.mapping?.max ?? 1);
                }

                let count: number = <number>map.get(patterns[i]);

                if (count > 0 && matchType(arena, values[j], this.config.properties[patterns[i]])) {
                    this.propertyNames.set(values[j], patterns[i]);

                    map.set(patterns[i], --count);
                    values.splice(j--, 1);
                }
            }
        }

        if (this.config.set != null) {
            let modified: boolean = false;

            for (const [key, val] of Object.entries(this.config.set)) {
                if (map.has(key)) {
                    for (const v of val) {
                        // missing
                        if (map.get(v) === 1) {
                            let i: number = declarationValues.length;

                            while (i--) {
                                if (this.propertyNames.get(declarationValues[i]) === key) {
                                    const val: Token = arena.clone(declarationValues[i], true);

                                    this.propertyNames.set(val, v);
                                    declarationValues.splice(
                                        i,
                                        0,
                                        val,
                                        arena.createToken(EnumToken.WhitespaceTokenType),
                                    );
                                    modified = true;
                                }
                            }
                        }
                    }
                }
            }

            if (modified) {
                arena.setTokenList(declaration, declarationValues);
            }
        }
    }

    private removeDefaults(map: Map<string, TokenMap>, value: Token[]) {
        for (const [key, val] of map) {
            const config: PropertyMapType = this.config.properties[key];

            // a default value that the syntax requires is written: `grid-template: none / 1fr` is not `/ 1fr`
            if (config == null || config.keepDefault) {
                continue;
            }

            const v: string = val.value.join(" ");

            if (config.default.includes(v) || (value.length === 1 && this.config.default.includes(v))) {
                for (const token of value) {
                    if (val.t.includes(token)) {
                        let index: number = value.indexOf(token);

                        value.splice(index, 1);

                        if (config.prefix != null) {
                            while (index-- > 0) {
                                if (this.arena.dataTypes[value[index]] === EnumToken.WhitespaceTokenType) {
                                    continue;
                                }

                                if (matchConfigToken(this.arena, value[index], config.prefix as TokenConfig)) {
                                    value.splice(index, 1);
                                    break;
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
