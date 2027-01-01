import { isGenericLightDark, isImageConstant, isWildCardType } from "../../syntax/constants.ts";
import type {
    AstDeclaration,
    AstNode,
    ParserOptions,
    PropertyListOptions,
    ShorthandMapType,
    ShorthandPropertyType,
    SinglePropertyTypeMapping,
    Token,
} from "../../@types/index.d.ts";
import type { PropertiesConfig } from "../../@types/config.d.ts";
import { PropertySet } from "./set.ts";
import { getConfig } from "../utils/config.ts";
import { PropertyMap } from "./map.ts";
import { EnumAstNodeStatus, EnumToken, Features } from "../../ast/types.ts";
import { getParsedSyntax } from "../../validation/config.ts";
import { ValidationSyntaxGroupEnum } from "../../validation/parser/typedef.ts";
import { isValidDeclarationValue } from "../../validation/match.ts";
import type { ValidationToken } from "../../validation/parser/types.d.ts";
import { equalsIgnoreCase, lowercase } from "../utils/text.ts";
import type { AstArena } from "../../ast/arena.ts";
import { ArenaMemos, StructuralMemo } from "../../ast/cache.ts";
import { StringFlag } from "../../ast/strings.ts";
import { parseString } from "../parse.ts";

/**
 * the configuration of the shorthands
 */
const config: PropertiesConfig = getConfig();

/**
 * the groups of declarations closed by a property, by property name: the property sets or resets a longhand of the
 * group, see {@link PropertyList.close}
 */
const closedBy: Map<string, string[]> = new Map();

for (const [group, properties] of Object.entries(config.overrides)) {
    for (const property of properties) {
        closedBy.set(property, [...(closedBy.get(property) ?? []), group]);
    }
}

/**
 * the keys of the groups of `!important` declarations, by group: `!` followed by the group. the groups are the names
 * of the configuration: the keys are created once
 */
const importantKeys: Map<string, string> = new Map();

/**
 * validate a declaration that the parser did not validate (see {@link EnumAstNodeStatus.Unvalidated}), with the syntax
 * of the property or of the descriptor: the result replaces `Unvalidated` (`Validated` or `ValidationFailed`), the
 * declaration is not validated again. called when a decision needs it: a duplicate is dropped, a shorthand is
 * computed. true if the declaration is valid
 * @param arena
 * @param declaration
 * @param name the name of the declaration, read when its name is not a string id
 * @param options
 * @param descriptors the syntaxes of the descriptors of the at-rule that contains the declaration
 * @internal
 */
export function validateOnDemand(
    arena: AstArena,
    declaration: AstNode,
    name: string,
    options: ParserOptions,
    descriptors: Record<string, ValidationToken[]> | null = null,
): boolean {
    if (arena.flags[declaration] & EnumAstNodeStatus.Unvalidated) {
        // the lowercase name of the declaration: the cached lowercase id, the name is not read
        const lower: string =
            arena.name[declaration] !== 0 ? arena.resolveString(arena.lowerStringId(arena.name[declaration])) : lowercase(name);
        const syntaxRules: ValidationToken[] | null =
            descriptors?.[lower] ?? getParsedSyntax(ValidationSyntaxGroupEnum.Declarations, lower);

        if (syntaxRules != null) {
            // the state replaces `Unvalidated`: `ValidationFailed`, not `Unvalidated | ValidationFailed`
            arena.flags[declaration] =
                (arena.flags[declaration] & ~EnumAstNodeStatus.Unvalidated) |
                (isValidDeclarationValue(arena, syntaxRules, declaration, options)
                    ? EnumAstNodeStatus.Validated
                    : EnumAstNodeStatus.ValidationFailed);
        }
    }

    return (arena.flags[declaration] & EnumAstNodeStatus.Validated) !== 0;
}

/**
 * the key of the group of the `!important` declarations of a group
 * @param group
 */
function importantKey(group: string): string {
    let key: string | undefined = importantKeys.get(group);

    if (key === undefined) {
        key = "!" + group;
        importantKeys.set(group, key);
    }

    return key;
}

/**
 * CSS-wide keywords
 */
const cssWideKeywords: Set<string> = new Set(["inherit", "initial", "unset", "revert", "revert-layer"]);

/**
 * true if the value of a declaration is a CSS-wide keyword
 * @param arena
 * @param declaration
 */
function isCssWideKeyword(arena: AstArena, declaration: AstNode): boolean {
    let token: Token = arena.firstToken[declaration];

    while (token !== 0 && arena.dataTypes[token] === EnumToken.WhitespaceTokenType) {
        token = arena.nextSibling[token];
    }

    if (
        token === 0 ||
        arena.dataTypes[token] !== EnumToken.IdenTokenType ||
        !arena.stringFlag(arena.stringValue[token], StringFlag.CssWideKeyword, (value: string): boolean =>
            cssWideKeywords.has(lowercase(value)),
        )
    ) {
        return false;
    }

    // a well known value of a shorthand with an equivalent value (`mapping`): `flex: initial` is `flex: 0 auto`
    // @ts-ignore
    const mapping: Record<string, string> | undefined = (config.map as Record<string, ShorthandMapType | undefined>)[
        arena.resolveString(arena.lowerStringId(arena.name[declaration]))
    ]?.mapping;

    return mapping?.[arena.resolveString(arena.lowerStringId(arena.stringValue[token]))] === undefined;
}

/**
 * Results shared by the property lists of a minification, valid for the arena they were computed for:
 * - the keys of the declarations that are not merged by name (invalid declarations, custom properties, comments, ...):
 *   identical declarations have the same key
 * - the tokens of the default values of the shorthand properties: each value is parsed once, the tokens are cloned
 *
 * @internal
 */
export class DeclarationMemo {
    /**
     * An instance is kept alive: the hidden class of the instances would otherwise be collected by a full garbage
     * collection when no instance is alive, and the optimized code that depends on it discarded (deoptimized)
     */
    static readonly shape: DeclarationMemo = new DeclarationMemo();

    /**
     * key by structure. same equality as the structural signature: 0 and -0 are equal
     */
    private readonly keys: StructuralMemo<string> = new StructuralMemo(true);

    /**
     * exact structural slots (0 and -0 are distinct), see {@link DeclarationMemo.shape}
     */
    private readonly shapes: StructuralMemo<true> = new StructuralMemo();

    /**
     * the declarations computed by the shorthands, by shorthand and structure of the declarations, see
     * {@link DeclarationMemo.computed}
     */
    private readonly results: Map<string, ComputedDeclarations> = new Map();

    /**
     * the exact structural slot of a node (type, name, values, tokens and children): identical nodes have the same
     * slot. unlike {@link DeclarationMemo.key}, 0 and -0 are distinct
     * @param arena
     * @param node
     */
    shape(arena: AstArena, node: AstNode): number {
        const slot: number = this.shapes.token(arena, node);
        // inlined: this.shapes.set(slot, true)
        this.shapes.values[slot] = true;
        return slot;
    }

    /**
     * the declarations computed from declarations with the same structure, see {@link PropertyMap}
     * @param key the shorthand, its state and the shapes of the declarations
     */
    computed(key: string): ComputedDeclarations | undefined {
        return this.results.get(key);
    }

    /**
     * store the declarations computed by a shorthand, see {@link DeclarationMemo.computed}
     * @param key
     * @param result
     */
    store(key: string, result: ComputedDeclarations): void {
        this.results.set(key, result);
    }

    /**
     * parsed values: detached tokens that are cloned, never attached to the tree
     */
    private readonly parsed: Map<string, Token[]> = new Map();

    /**
     * the groups closed by a property, by string id of the property name, see {@link DeclarationMemo.closedBy}
     */
    private readonly groups: Map<number, string[] | null> = new Map();

    /**
     * the groups of declarations closed by the property of a declaration, see {@link PropertyList.close}. the name is
     * lowercased once by string: the lookup of the next declarations with the same name is a lookup by id
     * @param arena
     * @param declaration
     */
    closedBy(arena: AstArena, declaration: AstNode): string[] | undefined {
        const id: number = arena.name[declaration];
        let groups: string[] | null | undefined = this.groups.get(id);

        if (groups === undefined) {
            groups = closedBy.get(arena.resolveString(arena.lowerStringId(id))) ?? null;
            this.groups.set(id, groups);
        }

        return groups ?? undefined;
    }

    /**
     * the groups whose shorthand is closed by a property, by string id of the property name, see
     * {@link DeclarationMemo.closes}
     */
    private readonly closings: Map<number, string[] | null> = new Map();

    /**
     * the groups whose shorthand is closed by the property of a declaration: the shorthand resets the property
     * without setting it, see {@link PropertyMap.close}
     * @param arena
     * @param declaration
     */
    closes(arena: AstArena, declaration: AstNode): string[] | undefined {
        const id: number = arena.name[declaration];
        let groups: string[] | null | undefined = this.closings.get(id);

        if (groups === undefined) {
            groups = config.resets[arena.resolveString(arena.lowerStringId(id))] ?? null;
            this.closings.set(id, groups);
        }

        return groups ?? undefined;
    }

    /**
     * the parsed tokens of a value, shared: they are compared, never attached to the tree or modified, see
     * {@link DeclarationMemo.parse}
     * @param arena
     * @param value
     */
    template(arena: AstArena, value: string): Token[] {
        let template: Token[] | undefined = this.parsed.get(value);

        if (template === undefined) {
            template = parseString(arena, value).tokens;
            this.parsed.set(value, template);
        }

        return template;
    }

    /**
     * tokens of a value, see {@link parseString}. the value is parsed once, the tokens are cloned
     * @param arena
     * @param value
     */
    parse(arena: AstArena, value: string): Token[] {
        const template: Token[] = this.template(arena, value);
        const tokens: Token[] = new Array(template.length);

        for (let i = 0; i < template.length; i++) {
            tokens[i] = arena.clone(template[i], true);
        }

        return tokens;
    }

    /**
     * unique key of the structure of a node (type, name, values, tokens and children). identical nodes have the same key
     * @param arena
     * @param node
     */
    key(arena: AstArena, node: AstNode): string {
        const slot: number = this.keys.token(arena, node);
        // inlined: this.keys.get(slot)
        let key: string | undefined = this.keys.values[slot];

        if (key === undefined) {
            // not a property name
            key = "\0" + slot;
            // inlined: this.keys.set(slot, key)
            this.keys.values[slot] = key;
        }

        return key;
    }
}

/**
 * the declarations computed by a shorthand from declarations with the same structure: null when the declarations are
 * kept as they are written. otherwise, for each declaration of the result: `-(index + 1)` for a declaration that is
 * kept (its index in the declarations), the id of a detached template for a new declaration (cloned for each use). the
 * node ids are positive
 *
 * @internal
 */
export type ComputedDeclarations = number[] | null;

/**
 * true if the value of a declaration contains var(), env(), if() or attr()
 * @param arena
 * @param declaration
 */
function hasWildCardFunction(arena: AstArena, declaration: AstNode): boolean {
    for (const token of arena.tokens(declaration)) {
        // `light-dark()` of generic arguments is matched like var(): `light-dark(var(--a), var(--b))`
        if (isWildCardType(arena.dataTypes[token]) || isGenericLightDark(arena, token)) {
            return true;
        }
    }

    return false;
}

/**
 * the properties that are not reset by `all`: the custom properties, `direction` and `unicode-bidi`.
 * `composes` is not a property, it is used by CSS modules
 *
 * https://drafts.csswg.org/css-cascade/#all-shorthand
 */
const notResetByAll: Set<string> = new Set(["direction", "unicode-bidi", "composes"]);

/**
 * the longhands set by a property: the longhands of a standard shorthand (see `longhands` in properties.json), or the
 * property. the names are lowercased, except the names of the custom properties
 * @param name
 */
function longhandsOf(name: string): string[] {
    if (name.startsWith("--")) {
        return [name];
    }

    const property: string = lowercase(name);

    return config.longhands[property] ?? [property];
}

/**
 * the group of declarations of a property: the shorthand of a set (`margin` for `margin-top`), the shorthand of a map
 * (`outline` for `outline-color`), or the parent shorthand of a shorthand that is merged into another one (`grid-area`
 * for `grid-row`). undefined when the property is not merged with other properties
 * @param name the lowercase name of the property
 */
function groupOf(name: string): string | undefined {
    // @ts-ignore
    const definition: ShorthandPropertyType | undefined = (config.properties as Record<string, ShorthandPropertyType>)[
        name
    ];

    if (definition !== undefined) {
        return "map" in definition ? (definition.map as string) : definition.shorthand;
    }

    const mapping: { map?: string; shorthand: string } | undefined = (
        config.map as unknown as Record<string, { map?: string; shorthand: string } | undefined>
    )[name];

    return mapping === undefined ? undefined : (mapping.map ?? mapping.shorthand);
}

/**
 * Represents a list of property declarations, compute shorthand and remove duplicate declarations.
 */
/**
 * the properties whose last valid declaration is found by {@link PropertyList.removeOverridden}, by lowercase name id:
 * 1 if it is not `!important`, 2 if it is `!important`. a state is set for the call whose generation is stored in
 * {@link overriddenGenerations}: the arrays are not cleared between the calls
 */
let overriddenStates: Uint8Array = new Uint8Array(1024);

/**
 * the generation of the call of {@link PropertyList.removeOverridden} that set the state of a property, by lowercase
 * name id
 */
let overriddenGenerations: Uint32Array = new Uint32Array(1024);

/**
 * the generation of the current call of {@link PropertyList.removeOverridden}
 */
let overriddenGeneration: number = 0;

/**
 * the declarations of a rule: the duplicates are removed, the longhands are merged into shorthands
 */
export class PropertyList {
    /**
     * options
     */
    protected options: PropertyListOptions = {
        features: Features.DEFAULT,
    };

    /**
     * the number of closed groups, by group key, see {@link PropertyList.close}
     */
    protected generations: Map<string, number> | null = null;

    /**
     * a group of `!important` declarations is created
     */
    protected hasImportant: boolean = false;

    /**
     * the groups whose shorthand is closed by a declaration: the shorthand resets the property of the declaration
     * without setting it, the groups that follow it are closed, see {@link PropertyMap.close}
     */
    protected closed: Set<string> | null = null;

    /**
     * the positions of the closed groups and of the declarations that are not merged, by group key: they are
     * overridden by the declarations of the group that follow them
     */
    protected previous: Map<string, string[]> | null = null;

    /**
     * the declarations are the properties of a style rule: `all` resets the properties of the declarations that
     * precede it (see {@link PropertyList.resetAll}), an `!important` declaration overrides the declarations that
     * follow it and set the same properties (see {@link PropertyList.isOverriddenByImportant})
     */
    protected styleDeclarations: boolean;

    /**
     * an `!important` `all` declaration is added: it overrides the declarations that follow it and are not
     * `!important`, see {@link PropertyList.isResetByAll}
     */
    protected importantAll: boolean = false;

    /**
     * the longhands set by the `!important` declarations, see {@link PropertyList.isOverriddenByImportant}
     */
    protected importantLonghands: Set<string> | null = null;

    /**
     * declarations, by property name
     * @ignore
     */
    protected declarations: Map<string, AstNode | PropertySet | PropertyMap>;

    /**
     * arena the declarations are stored in
     */
    protected arena: AstArena;

    /**
     * keys shared by the lists that use the same arena
     */
    protected memo: DeclarationMemo;

    /**
     * syntaxes of the descriptors of the at-rule that contains the declarations: `result` in `@function`. the
     * declarations that are not validated are validated with them
     */
    protected descriptors: Record<string, ValidationToken[]> | null;

    /**
     * create an empty declaration list
     * @param arena the arena the declarations are stored in
     * @param options
     * @param memo keys shared by the lists that use the same arena, the memo of the arena by default (see {@link ArenaMemos})
     * @param descriptors syntaxes of the descriptors of the at-rule that contains the declarations
     * @param styleDeclarations the declarations are the properties of a style rule: `all` discards the declarations
     * that precede it, an `!important` declaration discards the declarations that follow it and set the same
     * properties. false for the descriptors of an at-rule (`@font-face`, `@page`) and the keyframes
     */
    constructor(
        arena: AstArena,
        options: PropertyListOptions = {},
        memo: DeclarationMemo | null = null,
        descriptors: Record<string, ValidationToken[]> | null = null,
        styleDeclarations: boolean = true,
    ) {
        this.arena = arena;
        this.options = options;
        this.declarations = new Map<string, AstNode | PropertySet | PropertyMap>();
        this.memo = memo ?? (ArenaMemos.of(arena).declarations ??= new DeclarationMemo());
        this.descriptors = descriptors;
        this.styleDeclarations = styleDeclarations;
    }

    /**
     * the duplicate declarations are removed: {@link Features.REMOVE_DUPLICATE_DECLARATIONS}, the deprecated boolean value
     * of the option `removeDuplicateDeclarations` is read when it is set
     */
    protected removesDuplicates(): boolean {
        const option: boolean | string | string[] | undefined = this.options.removeDuplicateDeclarations;

        return option == null || typeof option === "string" || Array.isArray(option)
            ? ((this.options.features ?? Features.DEFAULT) & Features.REMOVE_DUPLICATE_DECLARATIONS) !== 0
            : Boolean(option);
    }

    /**
     * the duplicate declarations of the property are kept: the duplicates are not removed, or the property is listed in
     * the option `preserveDeclarations` or `removeDuplicateDeclarations` (a string or an array of strings)
     * @param name the property
     */
    protected preservesDuplicates(name: string): boolean {
        const option: boolean | string | string[] | undefined = this.options.removeDuplicateDeclarations;
        const preservedDeclarations: string | string[] | undefined = this.options.preserveDeclarations;

        if (!this.removesDuplicates()) {
            return true;
        }

        const includes = (list: string | string[] | undefined): boolean =>
            typeof list === "string" ? list === name : Array.isArray(list) && list.includes(name);

        return (
            includes(preservedDeclarations) ||
            (typeof option === "string" ? option === name : Array.isArray(option) && option.includes(name))
        );
    }

    /**
     * add a declaration
     * @param declaration node id
     */
    addDeclaration(declaration: AstNode): this {
        let name: string | null;
        const arena: AstArena = this.arena;

        name =
            arena.dataTypes[declaration] !== EnumToken.DeclarationNodeType
                ? null
                : arena.resolveString(arena.name[declaration]);

        // do not compute shorthand for invalid declarations
        if (name == null) {
            this.declarations.set(this.memo.key(arena, declaration), declaration);
            return this;
        }

        const important: boolean = (arena.flags[declaration] & EnumAstNodeStatus.ImportantDeclaration) !== 0;
        // the overridden declarations are removed: without Features.REMOVE_DUPLICATE_DECLARATIONS every declaration is
        // preserved
        const removesOverridden: boolean = this.styleDeclarations && this.removesDuplicates();

        // an `!important` `all` overrides the declarations that follow it and are not `!important`, including the
        // declarations preserved by the duplicate declaration options: `all: unset !important; color: red` is
        // `all: unset!important`
        if (removesOverridden && this.importantAll && !important && this.isResetByAll(declaration, name, true)) {
            return this;
        }

        // the declaration sets or resets the longhands of groups: the declarations that follow it are not merged with
        // the declarations that precede it. `border-block-end-color: red; border: 0; border-block-end-width: 1px`
        const groups: string[] | undefined = this.memo.closedBy(arena, declaration);

        if (groups !== undefined) {
            for (const group of groups) {
                this.close(group);

                if (this.hasImportant) {
                    this.close(importantKey(group));
                }
            }

            // the declaration closes the shorthand of groups: the shorthand is not constructed from the longhands that
            // follow it, it would reset the declaration. `border-image: url(a.png); border-width: 1px; border-style:
            // solid; border-color: red` is not `border-image: url(a.png); border: 1px solid red`. the properties that
            // close a shorthand set or reset a longhand of its group: they are looked up when the declaration closes
            // groups, the other declarations are not looked up
            const closes: string[] | undefined = this.memo.closes(arena, declaration);

            if (closes !== undefined) {
                for (const group of closes) {
                    (this.closed ??= new Set()).add(group);
                }
            }
        }

        // @functiom / result
        if (arena.flags[declaration] & EnumAstNodeStatus.Unknown && equalsIgnoreCase("result", name as string)) {
            this.declarations.set(name, declaration);
            return this;
        }

        // `all` resets every property, except the custom properties, `direction` and `unicode-bidi`: the declarations
        // that precede it are discarded, including those preserved by the duplicate declaration options.
        if (
            removesOverridden &&
            equalsIgnoreCase("all", name) &&
            !(
                arena.flags[declaration] &
                (EnumAstNodeStatus.Invalid | EnumAstNodeStatus.Unknown | EnumAstNodeStatus.ValidationFailed)
            ) &&
            this.validate(declaration, name)
        ) {
            this.resetAll(declaration);
        }

        if (
            arena.flags[declaration] &
                (EnumAstNodeStatus.Invalid | EnumAstNodeStatus.Unknown | EnumAstNodeStatus.ValidationFailed) ||
            equalsIgnoreCase("composes", name as string) ||
            // a preserved declaration is not removed: the declarations inserted by the syntax lowering
            arena.flags[declaration] & EnumAstNodeStatus.Preserve ||
            this.preservesDuplicates(name)
        ) {
            const key: string = this.memo.key(arena, declaration);

            if (this.declarations.has(key)) {
                this.declarations.delete(key);
            }

            this.closeGroupOf(arena.resolveString(arena.lowerStringId(arena.name[declaration])));
            this.declarations.set(key, declaration);
            return this;
        }

        // the deprecated option computeShorthand is read when the flags are not set
        if (
            this.options.features == null
                ? this.options.computeShorthand === false
                : (this.options.features & Features.COMPUTE_SHORTHAND) === 0
        ) {
            this.declarations.delete(name);
            this.declarations.set(name, declaration);
            return this;
        }

        // do not compute shorthand for invalid declarations
        if (!this.validate(declaration, name)) {
            this.closeGroupOf(arena.resolveString(arena.lowerStringId(arena.name[declaration])));
            this.declarations.set(this.memo.key(arena, declaration), declaration);
            return this;
        }

        // a declaration is overridden by the `!important` declarations that precede it when they set every property
        // it sets: `margin: 0 !important; margin-top: 1px` is `margin: 0!important`
        if (removesOverridden) {
            if (important) {
                for (const longhand of longhandsOf(name)) {
                    (this.importantLonghands ??= new Set()).add(longhand);
                }
            } else if (this.isOverriddenByImportant(name)) {
                return this;
            }
        }

        let propertyName: string = name;
        let shortHandType: "map" | "set" | "single";
        let shorthand: any = null;

        // the definition of the property in a set (`margin-top`, `border-top-width`), or in a map (`outline-color`)
        const definition: ShorthandPropertyType | undefined = // @ts-ignore
            (config.properties as Record<string, ShorthandPropertyType | undefined>)[propertyName];
        const mapping: { map?: string; shorthand: string } | undefined =
            definition === undefined
                ? // @ts-ignore
                  (config.map as Record<string, { map?: string; shorthand: string } | undefined>)[propertyName]
                : undefined;

        if (definition !== undefined) {
            if ("map" in definition) {
                shortHandType = "map";
                shorthand = <string>definition.map;
            } else {
                shortHandType = "set";
                shorthand = definition.shorthand;
            }
        } else if (mapping !== undefined) {
            shortHandType = "map";
            shorthand = mapping.shorthand;
        } else if (propertyName in config.property) {
            shortHandType = "single";
            // @ts-ignore
            shorthand = <string>config.property[propertyName];
        }

        // the parent shorthand of a shorthand that is merged into another one: `grid-row` is merged into `grid-area`
        const mapName: string | undefined = mapping?.map !== shorthand ? mapping?.map : undefined;
        // the group of the declaration. the !important declarations are merged together
        const group: string = typeof mapName === "string" ? mapName : shorthand;
        const base: string = important ? importantKey(group) : group;
        // the position of the open group
        const key: string = this.position(base);

        // a declaration that is not !important is overridden by an !important declaration with the same name
        const importantGroup: AstNode | PropertySet | PropertyMap | undefined =
            important || !this.hasImportant ? undefined : this.declarations.get(this.position(importantKey(group)));

        if (importantGroup !== undefined && typeof importantGroup !== "number") {
            if (typeof importantGroup.declarations.get(name) === "number") {
                return this;
            }
        }

        // the declarations of the closed groups and the declarations that are not merged are overridden
        this.override(base, name, name === group);

        // a shorthand of the properties of the group, with the syntax of the shorthand of the group:
        // `border-block-start` in `border-block`
        const side: boolean =
            name !== group &&
            mapping?.shorthand === group &&
            // @ts-ignore
            !(name in ((config.map as Record<string, ShorthandMapType | undefined>)[group]?.properties ?? {}));

        // a CSS-wide keyword, or a shorthand that contains var(), env() or if(), is not merged: the declarations that
        // follow it are not merged with the declarations that precede it.
        // `background: var(--bg); background-clip: text`
        if (
            (shortHandType! === "map" || shortHandType! === "set") &&
            (((shorthand === name || side) && hasWildCardFunction(arena, declaration)) ||
                isCssWideKeyword(arena, declaration))
        ) {
            if (name === group) {
                // the shorthand overrides the declarations of the group
                this.declarations.delete(key);
            } else {
                this.close(base);
            }

            const memoKey: string = this.memo.key(arena, declaration);

            this.declarations.delete(memoKey);
            this.declarations.set(memoKey, declaration);
            this.setPrevious(base, memoKey);
            return this;
        }

        if (important && (shortHandType! === "map" || shortHandType! === "set")) {
            this.hasImportant = true;

            // merged without !important, see [Symbol.iterator]()
            const tokens: Token[] = arena
                .tokens(declaration)
                .filter((token: Token): boolean => arena.dataTypes[token] !== EnumToken.ImportantTokenType);

            while (tokens.length > 0 && arena.dataTypes[tokens[tokens.length - 1]] === EnumToken.WhitespaceTokenType) {
                tokens.pop();
            }

            arena.setTokenList(declaration, tokens);
            arena.flags[declaration] &= ~EnumAstNodeStatus.ImportantDeclaration;
        }

        // @ts-ignore
        if (shortHandType === "map") {
            if (!this.declarations.has(key)) {
                // @ts-ignore
                const definition: ShorthandMapType = <ShorthandMapType>config.map[group];

                // the shorthand is computed with the grammar of its definition, see PropertyMap
                const map: PropertyMap = new PropertyMap(arena, definition, this.memo);

                map.minify = Boolean(this.options.minify);

                // a declaration that precedes the group sets a property that the shorthand resets without setting it:
                // `font-kerning: none; font-size: 12px; font-family: serif` is not `font-kerning: none; font: 12px serif`
                if (this.closed?.has(group)) {
                    map.close();
                }

                this.declarations.set(key, map);
            }

            // the shorthands merged into the group are added by the group: `grid-row` in `grid-area`
            (this.declarations.get(key) as PropertyMap).add(<AstDeclaration>declaration);
        }

        // @ts-ignore
        else if (shortHandType === "set") {
            if (!this.declarations.has(key)) {
                // @ts-ignore
                const set: PropertySet = new PropertySet(arena, <ShorthandPropertyType>config.properties[shorthand]);

                set.minify = Boolean(this.options.minify);

                // a declaration that precedes the group sets a property that the shorthand resets without setting it
                if (this.closed?.has(group)) {
                    set.close();
                }

                this.declarations.set(key, set);
            }

            // @ts-ignore
            (<PropertySet>this.declarations.get(key)).add(<AstDeclaration>declaration);
        } else {
            if (shorthand != null) {
                this.mapValues(declaration as AstDeclaration, shorthand as SinglePropertyTypeMapping);
            }

            const existing: AstNode | PropertySet | PropertyMap | undefined = this.declarations.get(propertyName);

            // a previous declaration with the same name takes precedence when it is !important and the new one is not
            if (
                existing != null &&
                typeof existing === "number" &&
                arena.flags[existing] & EnumAstNodeStatus.ImportantDeclaration &&
                (arena.flags[declaration] & EnumAstNodeStatus.ImportantDeclaration) == 0
            ) {
                return this;
            }

            // the declaration that overrides a declaration with the same name takes its place:
            // `color: red; all: unset; color: blue` the last `color` is not moved before `all`
            this.declarations.delete(propertyName);
            this.declarations.set(propertyName, declaration);
        }

        return this;
    }

    /**
     * Normalize the values of a declaration with the mapping of its property: the values are reordered by the patterns
     * of the mapping, the keywords are replaced by their mapped value
     *
     * @param declaration
     * @param mapping
     */
    mapValues(declaration: AstDeclaration, mapping: SinglePropertyTypeMapping): void {
        let name: string | null;
        const arena: AstArena = this.arena;
        const declarationValues: Token[] = arena.tokens(declaration);
        let values: Token[] = declarationValues;

        if (mapping.pattern != null) {
            // match pattern
            for (const patterns of mapping.pattern) {
                const set: Set<Token> = new Set(
                    values.filter(
                        (v: Token) =>
                            arena.dataTypes[v] !== EnumToken.CommentTokenType &&
                            arena.dataTypes[v] !== EnumToken.WhitespaceTokenType,
                    ),
                );
                const val: Token[] = [];

                for (const pattern of patterns) {
                    switch (pattern) {
                        case "<length>":
                            for (const v of set) {
                                if (
                                    arena.dataTypes[v] === EnumToken.LengthTokenType ||
                                    (arena.dataTypes[v] === EnumToken.NumberTokenType && arena.numericValue[v] === 0)
                                ) {
                                    val.push(v);
                                    set.delete(v);
                                }
                            }

                        default: {
                            for (const v of set) {
                                if (arena.dataTypes[v] === EnumToken.IdenTokenType) {
                                    const value: string = arena.resolveString(
                                        arena.lowerStringId(arena.stringValue[v]),
                                    );

                                    if (value === pattern || new RegExp(`(^|\|)${pattern}(\||$)`).test(value)) {
                                        val.push(v);
                                        set.delete(v);
                                    }
                                }
                            }
                        }
                    }
                }

                if (set.size === 0) {
                    values = val.reduce((acc: Token[], curr: Token): Token[] => {
                        if (acc.length > 0) {
                            acc.push(arena.createToken(EnumToken.WhitespaceTokenType));
                        }

                        acc.push(curr);

                        return acc;
                    }, [] as Token[]);

                    break;
                }
            }
        }

        for (const val of declarationValues) {
            if (arena.dataTypes[val] === EnumToken.IdenTokenType) {
                name = arena.resolveString(arena.lowerStringId(arena.stringValue[val]));

                if (mapping.mapping?.[name] != null) {
                    const typ: EnumToken = EnumToken[mapping.mapping[name].typ as keyof typeof EnumToken] as EnumToken;

                    arena.resetToken(val, typ, mapping.mapping[name].val);
                }
            } else if (arena.dataTypes[val] === EnumToken.LengthTokenType && mapping.units != null) {
                // a length whose unit has the meaning of another type: `stroke-width: 2px` is `stroke-width: 2`
                const unit: string = arena.resolveString(arena.lowerStringId(arena.unit[val]));

                if (mapping.units[unit] != null) {
                    arena.resetToken(
                        val,
                        EnumToken[mapping.units[unit].typ as keyof typeof EnumToken] as EnumToken,
                        arena.numericValue[val],
                    );
                }
            }
        }

        if (values !== declarationValues) {
            arena.setTokenList(declaration, values);
        }
    }

    /**
     * iterate over the declarations, the shorthands are expanded into their declarations. `none` is minified into
     * `0` in the declarations of a style rule, see {@link PropertyList.minifyNone}
     * @returns
     */
    [Symbol.iterator](): IterableIterator<AstNode> {
        if (!this.styleDeclarations) {
            return this.values();
        }

        const iterator: IterableIterator<AstNode> = this.values();
        const nodes: AstNode[] = [];

        for (let result = iterator.next(); !result.done; result = iterator.next()) {
            nodes.push(result.value);
        }

        this.minifyNone(nodes);
        return nodes[Symbol.iterator]();
    }

    /**
     * minify `none` into `0` in the shorthands of a width, a style and a color (`border-top: none` is
     * `border-top: 0`): the shorthand accepts `none` and its width accepts `0`, a border, an outline or a column rule
     * whose style is `none` is not drawn. `none` is kept when a declaration that sets the style overrides it: a
     * declaration that follows it, or an `!important` declaration that precedes it when it is not `!important`. the
     * width would be used: `border-style: solid !important; border: none` has a medium border, `border: 0` has none
     * @param nodes the declarations, in their order
     */
    protected minifyNone(nodes: AstNode[]): void {
        const arena: AstArena = this.arena;

        for (let i = 0; i < nodes.length; i++) {
            const node: AstNode = nodes[i];

            if (arena.dataTypes[node] !== EnumToken.DeclarationNodeType) {
                continue;
            }

            const setters: string[] | undefined =
                config.zero[arena.resolveString(arena.lowerStringId(arena.name[node]))];

            if (setters === undefined) {
                continue;
            }

            // the value is `none`
            let none: Token = 0;

            for (const token of arena.tokens(node)) {
                const type: EnumToken = arena.dataTypes[token];

                if (type === EnumToken.WhitespaceTokenType || type === EnumToken.ImportantTokenType) {
                    continue;
                }

                // `none` is an identifier, or a constant that matches `<image>`: `background: none`
                if (
                    none !== 0 ||
                    (type !== EnumToken.IdenTokenType && !isImageConstant(arena, token)) ||
                    !equalsIgnoreCase("none", arena.resolveString(arena.stringValue[token]))
                ) {
                    none = 0;
                    break;
                }

                none = token;
            }

            if (none === 0) {
                continue;
            }

            const important: boolean = (arena.flags[node] & EnumAstNodeStatus.ImportantDeclaration) !== 0;
            let overridden: boolean = false;

            for (let j = 0; j < nodes.length && !overridden; j++) {
                const other: AstNode = nodes[j];

                overridden =
                    j !== i &&
                    arena.dataTypes[other] === EnumToken.DeclarationNodeType &&
                    // a declaration that follows it, an !important declaration that precedes it
                    (arena.flags[other] & EnumAstNodeStatus.ImportantDeclaration
                        ? !important || j > i
                        : !important && j > i) &&
                    setters.includes(arena.resolveString(arena.lowerStringId(arena.name[other])));
            }

            if (!overridden) {
                arena.replaceToken(none, ...this.memo.parse(arena, "0"));
            }
        }
    }

    /**
     * iterate over the declarations, the shorthands are expanded into their declarations
     * @returns
     */
    protected values(): IterableIterator<AstNode> {
        const arena: AstArena = this.arena;
        const entries: IterableIterator<[string, AstNode | PropertySet | PropertyMap]> = this.declarations.entries();
        const iterators: Array<Iterator<AstNode | PropertySet | PropertyMap>> = [];
        let iterator: Iterator<AstNode | PropertySet | PropertyMap> | null = null;
        // the group of !important declarations: the declarations are rendered with !important
        let important: boolean = false;

        // @ts-ignore
        return {
            next(): IteratorResult<AstNode> {
                while (true) {
                    if (iterator === null) {
                        const entry: IteratorResult<[string, AstNode | PropertySet | PropertyMap]> = entries.next();

                        if (entry.done) {
                            return { value: undefined, done: true };
                        }

                        if (typeof entry.value[1] === "number") {
                            return { value: entry.value[1], done: false };
                        }

                        important = entry.value[0].includes("!");
                        iterator = entry.value[1][Symbol.iterator]() as Iterator<AstNode | PropertySet | PropertyMap>;
                    }

                    const value: IteratorResult<AstNode | PropertySet | PropertyMap> = iterator.next();

                    if (value.done) {
                        iterator = iterators.pop() ?? null;
                    } else if (value.value instanceof PropertySet || value.value instanceof PropertyMap) {
                        // stack of the parent iterators
                        iterators.push(iterator);
                        iterator = value.value[Symbol.iterator]() as Iterator<AstNode | PropertySet | PropertyMap>;
                    } else {
                        if (important && !(arena.flags[value.value] & EnumAstNodeStatus.ImportantDeclaration)) {
                            arena.appendToken(value.value, arena.createToken(EnumToken.ImportantTokenType));
                            arena.flags[value.value] |= EnumAstNodeStatus.ImportantDeclaration;
                        }

                        return value as IteratorResult<AstNode>;
                    }
                }
            },
        };
    }

    /**
     * true if a declaration is overridden by an `all` declaration: every declaration, except the custom properties,
     * `direction`, `unicode-bidi`, and the `!important` declarations when `all` is not `!important`. the declarations
     * preserved by the duplicate declaration options are overridden
     * @param declaration
     * @param name the name of the declaration
     * @param important the `all` declaration is `!important`
     */
    protected isResetByAll(declaration: AstNode, name: string, important: boolean): boolean {
        if (!important && this.arena.flags[declaration] & EnumAstNodeStatus.ImportantDeclaration) {
            return false;
        }

        const property: string = lowercase(name);

        return !property.startsWith("--") && !notResetByAll.has(property);
    }

    /**
     * true if the `!important` declarations that precede a declaration set every property it sets, see
     * {@link longhandsOf}: `margin: 0 !important; margin-top: 1px`, `border-block: 1px solid !important;
     * border-block-color: red`
     * @param name the name of the declaration
     */
    protected isOverriddenByImportant(name: string): boolean {
        const importantLonghands: Set<string> | null = this.importantLonghands;

        if (importantLonghands === null) {
            return false;
        }

        for (const longhand of longhandsOf(name)) {
            if (!importantLonghands.has(longhand)) {
                return false;
            }
        }

        return true;
    }

    /**
     * remove the declarations that are overridden by a valid declaration of the same property that follows them: a
     * declaration that fails the validation never replaces a valid declaration, a valid declaration replaces every
     * declaration that precedes it.
     *
     * the declarations are visited from the last to the first: the last valid declaration of a property is found
     * lazily, the declarations that precede it are removed without being validated. the declarations that follow it
     * are kept, they failed the validation:
     *
     * ```css
     * width: 2px; width: foo(1); width: 1vh; width: bar
     * ```
     *
     * is
     *
     * ```css
     * width: 1vh; width: bar
     * ```
     *
     * an `!important` declaration is removed by a valid `!important` declaration only. an unknown declaration (an unknown
     * property, an unknown unit) is removed by a valid declaration that follows it, it does not replace the declarations
     * that precede it. the custom properties (any value is valid) and the properties preserved by the duplicate
     * declaration options are not removed
     * @param nodes the nodes of a segment of the declarations, in order. the removed declarations are replaced by 0
     */
    public removeOverridden(nodes: AstNode[]): void {
        const arena: AstArena = this.arena;
        if (!this.styleDeclarations || !this.removesDuplicates() || nodes.length < 2) {
            return;
        }

        // the properties whose last valid declaration is found, by lowercase name id, see overriddenStates. the states
        // of the previous calls are ignored
        if (overriddenGeneration === 0xffffffff) {
            // the generations are stored in a Uint32Array: they start again
            overriddenGenerations.fill(0);
            overriddenGeneration = 0;
        }

        const generation: number = ++overriddenGeneration;

        for (let i = nodes.length - 1; i >= 0; i--) {
            const node: AstNode = nodes[i];

            // the converted copy of a declaration that contains an hdr color is not removed, it does not override the
            // declarations that precede it, see Features.LOWER_HDR_COLORS
            if (
                arena.dataTypes[node] !== EnumToken.DeclarationNodeType ||
                arena.flags[node] & (EnumAstNodeStatus.Invalid | EnumAstNodeStatus.Preserve)
            ) {
                continue;
            }

            // the name is not created: the lowercase name id is cached
            const id: number = arena.lowerStringId(arena.name[node]);

            // a custom property: any value is valid
            if (arena.stringCodeAt(id, 0) === 0x2d && arena.stringCodeAt(id, 1) === 0x2d) {
                continue;
            }

            if (id >= overriddenStates.length) {
                const size: number = Math.max(id + 1, overriddenStates.length * 2);
                const states: Uint8Array = new Uint8Array(size);
                const generations: Uint32Array = new Uint32Array(size);

                states.set(overriddenStates);
                generations.set(overriddenGenerations);
                overriddenStates = states;
                overriddenGenerations = generations;
            }

            const important: boolean = (arena.flags[node] & EnumAstNodeStatus.ImportantDeclaration) !== 0;
            const state: number = overriddenGenerations[id] === generation ? overriddenStates[id] : 0;

            // overridden: the declaration is not validated
            if (state === 2 || (state === 1 && !important)) {
                nodes[i] = 0;
                continue;
            }

            // an unknown declaration (an unknown property, an unknown unit: `width: 10foo`) is removed by a valid
            // declaration that follows it, it does not replace the declarations that precede it. `composes` (CSS
            // modules) is not validated
            if (arena.flags[node] & EnumAstNodeStatus.Unknown || arena.stringEquals(id, "composes")) {
                continue;
            }

            // the properties preserved by the option are not removed
            if (this.preservesDuplicates(arena.resolveString(id))) {
                continue;
            }

            // the declarations validated by the parser or by a previous list are not validated again: the name is not
            // created. the result of the validation is kept by the declaration: the list does not validate it again
            if (
                arena.flags[node] & EnumAstNodeStatus.Validated ||
                (!(arena.flags[node] & EnumAstNodeStatus.ValidationFailed) &&
                    this.validate(node, arena.resolveString(id)))
            ) {
                overriddenStates[id] = important ? 2 : 1;
                overriddenGenerations[id] = generation;
            }
        }
    }

    /**
     * validate a declaration that is not validated by the parser, with the syntax of the property or of the
     * descriptor. true if the declaration is valid
     * @param declaration
     * @param name the name of the declaration
     */
    protected validate(declaration: AstNode, name: string): boolean {
        return validateOnDemand(this.arena, declaration, name, this.options, this.descriptors);
    }

    /**
     * discard the declarations that are overridden by an `all` declaration, see {@link PropertyList.isResetByAll}.
     * the comments are kept. the groups of declarations that are discarded keep their state: the declarations that
     * follow `all` are merged as they are when the groups are closed by `all`
     * @param declaration the `all` declaration
     */
    protected resetAll(declaration: AstNode): void {
        const arena: AstArena = this.arena;
        const important: boolean = (arena.flags[declaration] & EnumAstNodeStatus.ImportantDeclaration) !== 0;

        for (const [key, value] of this.declarations) {
            if (typeof value === "number") {
                if (
                    arena.dataTypes[value] === EnumToken.DeclarationNodeType &&
                    this.isResetByAll(value, arena.resolveString(arena.name[value]), important)
                ) {
                    this.declarations.delete(key);
                }
            }

            // the keys of the groups of `!important` declarations start with `!`, see importantKey()
            else if (important || !key.startsWith("!")) {
                this.declarations.delete(key);
            }
        }

        if (important) {
            this.importantAll = true;
        }
    }

    /**
     * close a group of declarations: the declarations that follow are not merged with the declarations that precede.
     * the declarations of the closed group are still merged together, at their position
     *
     * `border-block-end-color: red; border: 0; border-block-end-width: 1px`: `border-block-end-width` is not moved
     * before `border`, `border` would override it
     * @param key
     */
    protected close(key: string): void {
        const position: string = this.position(key);
        const group: AstNode | PropertySet | PropertyMap | undefined = this.declarations.get(position);

        if (group === undefined) {
            return;
        }

        // the group keeps its position, the declarations that follow are merged into a new group
        (this.generations ??= new Map()).set(key, (this.generations.get(key) ?? 0) + 1);
        this.setPrevious(key, position);
    }

    /**
     * close the group of a declaration that is not merged (a declaration that is not valid, or whose duplicates are
     * preserved): the declarations of the group that follow it are not merged with the declarations that precede it,
     * they are not moved before it. `transition: opacity 1s; transition: foo(1) 2s; transition: color 3s` was
     * `transition: color 3s; transition: foo(1) 2s`, the declaration that is not valid for the validator was last
     * @param name the lowercase name of the declaration
     */
    protected closeGroupOf(name: string): void {
        const group: string | undefined = groupOf(name);

        if (group === undefined) {
            return;
        }

        this.close(group);

        if (this.hasImportant) {
            this.close(importantKey(group));
        }
    }

    /**
     * the position of the open group with a key: the key, followed by the number of closed groups with the key
     * @param key
     */
    protected position(key: string): string {
        const generation: number | undefined = this.generations?.get(key);

        return generation === undefined ? key : key + "\x01" + generation;
    }

    /**
     * save the position of a closed group or of a declaration that is not merged
     * @param key the key of the group
     * @param position
     */
    protected setPrevious(key: string, position: string): void {
        this.previous ??= new Map();

        if (!this.previous.has(key)) {
            this.previous.set(key, []);
        }

        this.previous.get(key)!.push(position);
    }

    /**
     * remove the declarations that are overridden by a declaration of a group: the declarations with the same name, or
     * every declaration when the declaration is the shorthand of the group
     * @param key the key of the group
     * @param name the name of the declaration
     * @param shorthand the declaration is the shorthand of the group
     */
    protected override(key: string, name: string, shorthand: boolean): void {
        const positions: string[] | undefined = this.previous?.get(key);

        if (positions === undefined) {
            return;
        }

        for (const position of positions) {
            const value: AstNode | PropertySet | PropertyMap | undefined = this.declarations.get(position);

            if (value === undefined) {
                continue;
            }

            if (shorthand || (typeof value === "number" && this.arena.resolveString(this.arena.name[value]) === name)) {
                this.declarations.delete(position);
            } else if (typeof value !== "number" && typeof value.declarations.get(name) === "number") {
                value.declarations.delete(name);
            }
        }

        if (shorthand) {
            this.previous!.delete(key);
        }
    }
}
