import { config } from "./json.ts";
import type { ValidationConfiguration, ValidationMediaFeature, ValidationSyntaxNode } from "../@types/validation.d.ts";
import type { ValidationBracketToken, ValidationToken } from "./parser/types.d.ts";
import { parseSyntax, trimSyntaxArray } from "./parser/parse.ts";
import { ValidationSyntaxGroupEnum, ValidationTokenEnum } from "./parser/typedef.ts";
import { memoize } from "../parser/utils/cache.ts";
import { builtinTypes } from "./compiled/builtins.ts";
import { equalsIgnoreCase } from "../parser/utils/text.ts";
import type { AstArena } from "../ast/arena.ts";
import { StringDerived } from "../ast/strings.ts";

/**
 * the syntax of an at-rule
 */
export interface ValidationSyntaxRule {
    /**
     * the block is optional
     */
    optionalBody: boolean;
    /**
     * the block accepts any declaration
     */
    acceptAnyDeclaration: boolean;
    /**
     * the block accepts any rule
     */
    acceptAnyRule: boolean;
    /**
     * the syntax of the block, null when there is none
     */
    getBlockRules: () => ValidationToken[] | null;
    /**
     * the syntax of the prelude, null when there is none
     */
    getPreludeRules: () => ValidationToken[] | null;
    /**
     * the syntaxes of the descriptors, by name. null when there is none
     */
    getPropertyDescriptors: () => Record<string, ValidationToken[]> | null;
}

/**
 * parsed syntaxes, by syntax node: the names that share a definition (`-webkit-transform` and `transform`, the aliases)
 * share the parsed syntax, and the validations cached by syntax (see `matchDeclarationSyntax()`)
 */
let parsedSyntaxes = new WeakMap<object, ValidationToken[]>();

/**
 * the user syntaxes of the names that are not defined, by group and by name (see {@link addUserSyntaxes}): they are
 * found like the definitions. an at-rule that is defined and gets user descriptors has a user node too: the definition
 * with the user descriptors that are not defined
 */
const userNodes: Map<ValidationSyntaxGroupEnum, Map<string, ValidationSyntaxNode>> = new Map();

/**
 * the user syntaxes of the definitions, by definition node: a definition is matched first, its user syntaxes are
 * matched when it does not match (see {@link userSyntax})
 */
const userExtensions: Map<object, string[]> = new Map();

/**
 * the parsed user syntaxes of the definitions, by definition node, see {@link userSyntax}
 */
let parsedExtensions: WeakMap<object, ValidationToken[]> = new WeakMap();

/**
 * the user nodes, see {@link userNodes}
 */
let userNodeSet: WeakSet<object> = new WeakSet();

/**
 * the number of user syntaxes: 0 unless `addUserSyntax()` was called. the code that matches the user syntaxes reads it
 * first, the validation does not change otherwise
 *
 * @internal
 */
export let userSyntaxCount: number = 0;

Object.freeze(config);

/**
 * the css syntaxes (`validation.json`)
 */
export function getSyntaxConfig(): ValidationConfiguration {

    // @ts-ignore
    return config as ValidationConfiguration;
}

/**
 * the languages of the configuration, by lowercase name
 */
let languages: Map<string, string> | null = null;

/**
 * the language of the configuration that a language range starts with, ignoring the ascii case: `en` for `EN-us`,
 * `null` when the language is not in the `languages` list. see the `<lang-ident>` type
 * @param value a language range: `en`, `fr-CA`
 */
export function matchLanguage(value: string): string | null {
    if (languages === null) {
        languages = new Map();

        // @ts-ignore
        for (const language of (config.languages ?? []) as string[]) {
            languages.set(language.toLowerCase(), language);
        }
    }

    const index: number = value.indexOf("-");

    return languages.get((index === -1 ? value : value.slice(0, index)).toLowerCase()) ?? null;
}

/**
 * validate and normalize a language tag, see the
 * [lang](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/lang) attribute: a language of
 * the `languages` list of the configuration, ignoring the ascii case, followed by subtags separated by `-`, each made
 * of letters and digits: `en`, `en-US`, `en-Latn-US`, `es-419`. the language takes the case of the configuration
 * (`EN-US` is `en-US`), the rest of the tag is not changed
 *
 * `null` when the tag is not valid: `xx`, `xx-US`, `en-`, `en--US`
 * @param value the language tag
 */
export function normalizeLanguageTag(value: string): string | null {
    const language: string | null = matchLanguage(value);

    if (language === null) {
        return null;
    }

    // the subtags: letters and digits, not empty
    for (let i = language.length; i < value.length; i++) {
        const code: number = value.charCodeAt(i);

        if (code === 0x2d) {
            if (i + 1 === value.length || value.charCodeAt(i + 1) === 0x2d) {
                return null;
            }
        } else if (!((code >= 0x30 && code <= 0x39) || ((code | 0x20) >= 0x61 && (code | 0x20) <= 0x7a))) {
            return null;
        }
    }

    // matchLanguage() reads the tag up to its first `-`: the tag is the language, or the language and `-`
    return value.startsWith(language) ? value : language + value.slice(language.length);
}

/**
 * find a syntax definition in a group.
 *
 * the syntaxes are generated from webref (see scripts/webref.ts): the functions and the patched syntaxes are stored in
 * the {@link ValidationSyntaxGroupEnum.Syntaxes} group, the value types are stored in the
 * {@link ValidationSyntaxGroupEnum.Types} group with their name without the angle brackets (`color`).
 * a {@link ValidationSyntaxGroupEnum.Syntaxes} lookup falls back to the {@link ValidationSyntaxGroupEnum.Types} group
 * @param group
 * @param key
 */
function lookupNode(group: ValidationSyntaxGroupEnum, key: string): ValidationSyntaxNode | null {
    if (userSyntaxCount > 0) {
        const node: ValidationSyntaxNode | undefined = userNodes.get(group)?.get(key);

        if (node !== undefined) {
            return node;
        }
    }

    const definition: ValidationSyntaxNode | null = lookupDefinition(group, key);

    if (definition !== null || userSyntaxCount === 0) {
        return definition;
    }

    // a user type is found like a type: in the syntaxes group, then in the types group
    return group === ValidationSyntaxGroupEnum.Syntaxes
        ? (userNodes.get(ValidationSyntaxGroupEnum.Types)?.get(key) ?? null)
        : null;
}

/**
 * find a syntax definition of validation.json in a group, see {@link lookupNode}
 * @param group
 * @param key
 */
function lookupDefinition(group: ValidationSyntaxGroupEnum, key: string): ValidationSyntaxNode | null {
    const groups = config as unknown as Record<string, Record<string, ValidationSyntaxNode> | undefined>;

    if (groups[group]?.[key] != null) {
        let node: ValidationSyntaxNode = groups[group][key];

        // an alias uses the syntax of the standard property: `-webkit-align-content` is an alias of `align-content`.
        // the name of the declaration is not changed
        for (let i = 0; node.alias != null && i < 4; i++) {
            const target: ValidationSyntaxNode | undefined = groups[group][node.alias];

            if (target == null) {
                return null;
            }

            node = target;
        }

        return node.alias != null ? null : node;
    }

    if (group === ValidationSyntaxGroupEnum.Syntaxes) {
        return groups[ValidationSyntaxGroupEnum.Types]?.[key] ?? null;
    }

    return null;
}

/**
 * true if a type or a function syntax is defined: in the validation data, by a user syntax, or in the code of the
 * validation (see `builtinTypes`, compiled/builtins.ts)
 * @param key the type name without the angle brackets, or the function name followed by `()`
 */
export function hasSyntax(key: string): boolean {
    let defined: boolean | undefined = definedSyntaxes.get(key);

    if (defined === undefined) {
        defined = builtinTypes.has(key) || lookupNode(ValidationSyntaxGroupEnum.Syntaxes, key) != null;
        definedSyntaxes.set(key, defined);
    }

    return defined;
}

/**
 * the types and the functions that are defined, by name, see {@link hasSyntax}
 */
const definedSyntaxes: Map<string, boolean> = new Map();

/**
 * return the raw syntax of a type or a function
 * @param key the type name without the angle brackets, or the function name followed by `()`
 */
export function getSyntax(key: string): string | null {
    return (lookupNode(ValidationSyntaxGroupEnum.Syntaxes, key)?.syntax as string | undefined) ?? null;
}

/**
 * find a syntax definition, the vendor prefix of the name is ignored when the prefixed name is not known
 */
function findNode(
    group: ValidationSyntaxGroupEnum,
    key: string,
): Record<ValidationSyntaxGroupEnum, ValidationSyntaxNode> | ValidationSyntaxNode | null {
    let obj: ValidationSyntaxNode | null = lookupNode(group, key);

    if (obj == null) {
        if (key.charAt(0) === "@" || key.charAt(0) === "-") {
            const matches: RegExpMatchArray = key.match(/^(@?)(-[a-zA-Z]+)-(.*?)$/) as RegExpMatchArray;

            if (matches != null) {
                key = matches[1] + matches[3];
            }
        }

        obj = lookupNode(group, key);

        if (obj == null) {
            return null;
        }
    }

    return obj;
}

/**
 * the parsed syntax of a property, a function, a selector or a type. null when it is not known
 */
export const getParsedSyntax = memoize((group: ValidationSyntaxGroupEnum, key: string): null | ValidationToken[] => {

    // @ts-ignore
    const obj: Record<ValidationSyntaxGroupEnum, ValidationSyntaxNode> | ValidationSyntaxNode = findNode(group, key);

    if (obj == null) {
        return null;
    }

    let syntax: ValidationToken[] | undefined = parsedSyntaxes.get(obj);

    if (syntax === undefined) {
        syntax = Object.freeze(
            trimSyntaxArray(parseSyntax((obj as ValidationSyntaxNode).syntax as string)),
        ) as ValidationToken[];
        parsedSyntaxes.set(obj, syntax);
        syntaxNodes.set(syntax, obj);
    }

    return syntax;
}) as (group: ValidationSyntaxGroupEnum, key: string) => null | ValidationToken[];

/**
 * the definition node of a parsed syntax, see {@link syntaxKey}
 */
let syntaxNodes = new WeakMap<ValidationToken[], object>();

/**
 * the key of the definitions that are compiled (`group/name`, see scripts/compile-syntax.ts), by definition node
 */
let nodeKeys: Map<object, string> | null = null;

/**
 * the key of the compiled descriptors (`descriptors/@font-face/font-display`, see scripts/compile-syntax.ts), by parsed
 * descriptor syntax, see {@link getSyntaxRule}
 */
let descriptorKeys = new WeakMap<ValidationToken[], string>();

/**
 * the name of the at-rules of the syntax file, by definition node, see {@link descriptorKey}
 */
let atRuleKeys: Map<object, string> | null = null;

/**
 * the key of the compiled syntax of a descriptor (`descriptors/@font-face/font-display`). null when the descriptor is
 * not the descriptor of the syntax file: a user descriptor, a descriptor whose syntax is not the syntax of the file
 * @param nodes the definition nodes of the at-rule: the node found, and the definition of the syntax file
 * @param name the name of the descriptor
 * @param syntax the syntax of the descriptor
 */
function descriptorKey(nodes: Array<object | null>, name: string, syntax: string): string | null {
    if (atRuleKeys === null) {
        atRuleKeys = new Map();

        for (const [key, value] of Object.entries(config.atRules ?? {})) {
            atRuleKeys.set(value as object, key);
        }
    }

    for (const node of nodes) {
        const key: string | undefined = node === null ? undefined : atRuleKeys.get(node);
        const descriptor: unknown =
            key === undefined
                ? undefined
                : (
                      (config.atRules as Record<string, object>)[key] as ValidationSyntaxNode & {
                          descriptors?: Record<string, unknown>;
                      }
                  ).descriptors?.[
                      name
                  ];

        if (descriptor !== undefined) {
            return (typeof descriptor === "string" ? descriptor : (descriptor as { syntax: string }).syntax) === syntax
                ? "descriptors/" + key + "/" + name
                : null;
        }
    }

    return null;
}

/**
 * the key of the definition of a parsed syntax (`declarations/width`, `types/color`, `descriptors/@property/inherits`),
 * see scripts/compile-syntax.ts. null if the syntax is not the syntax of a declaration, a type, a function or a
 * descriptor of the syntax file
 * @param syntaxes a syntax returned by {@link getParsedSyntax}, or the syntax of a descriptor (see {@link getSyntaxRule})
 */
export function syntaxKey(syntaxes: ValidationToken[]): string | null {
    const node: object | undefined = syntaxNodes.get(syntaxes);

    if (node === undefined) {
        return descriptorKeys.get(syntaxes) ?? null;
    }

    if (nodeKeys === null) {
        nodeKeys = new Map();

        const groups = config as unknown as Record<string, Record<string, object> | undefined>;

        for (const group of [
            ValidationSyntaxGroupEnum.Declarations,
            ValidationSyntaxGroupEnum.Syntaxes,
            ValidationSyntaxGroupEnum.Types,
        ]) {
            for (const [key, value] of Object.entries(groups[group] ?? {})) {
                nodeKeys.set(value, group + "/" + key);
            }
        }
    }

    return nodeKeys.get(node) ?? null;
}

/**
 * a user syntax of a group, see {@link addUserSyntaxes}
 *
 * @internal
 */
export interface UserDefinition {
    /**
     * the group of the syntax
     */
    group: ValidationSyntaxGroupEnum;
    /**
     * the name of the syntax in the group: `width`, `color`, `brand()`, `@theme`
     */
    key: string;
    /**
     * the syntax, and the descriptors of an at-rule
     */
    node: ValidationSyntaxNode;
}

/**
 * true if a name is defined in a group, without the user syntaxes: the vendor prefix of the name is not ignored
 * @param group
 * @param key
 *
 * @internal
 */
export function isDefined(group: ValidationSyntaxGroupEnum, key: string): boolean {
    return (
        lookupDefinition(group, key) != null ||
        (group === ValidationSyntaxGroupEnum.Syntaxes && lookupDefinition(ValidationSyntaxGroupEnum.Types, key) != null) ||
        (group === ValidationSyntaxGroupEnum.Types && lookupDefinition(ValidationSyntaxGroupEnum.Syntaxes, key) != null)
    );
}

/**
 * the user syntaxes, in the order they were added: the user nodes, the extensions, the preludes and the descriptors are
 * built from them (see {@link applyUserSyntaxes}). a user syntax is removed or replaced by building them again
 */
let userDefinitions: UserDefinition[] = [];

/**
 * add user syntaxes. the definitions are never replaced:
 *
 * - a name that is not defined gets the user syntax: it is found like a definition
 * - a declaration, a type, a function or a pseudo function that is defined keeps its definition. the user syntax is
 *   matched when the definition does not match (see {@link userSyntax})
 * - the prelude and the descriptors of an at-rule that is defined are augmented, the other descriptors are added
 *
 * a definition that is already added (the same group, the same name and the same syntax) is not added again. the
 * parsed syntaxes are forgotten: the syntaxes that reference the names find the user syntaxes
 * @param definitions checked by the caller (see `addUserSyntax()`)
 * @returns the number of definitions that are added
 *
 * @internal
 */
export function addUserSyntaxes(definitions: UserDefinition[]): number {
    const added: UserDefinition[] = [];

    for (const definition of definitions) {
        const key: string = definitionKey(definition);

        if (!userDefinitions.some((user) => definitionKey(user) === key) && !added.some((user) => definitionKey(user) === key)) {
            added.push(definition);
        }
    }

    if (added.length > 0) {
        userDefinitions = [...userDefinitions, ...added];
        applyUserSyntaxes();
    }

    return added.length;
}

/**
 * the identity of a user definition: its group, its name and its node, the keys of the objects in order. the types
 * are found in the syntaxes group, see {@link sameGroup}
 * @param definition
 */
function definitionKey(definition: UserDefinition): string {
    const group: string =
        definition.group === ValidationSyntaxGroupEnum.Types && !definition.key.endsWith("()")
            ? ValidationSyntaxGroupEnum.Syntaxes
            : definition.group;

    return JSON.stringify([group, definition.key, canonical(definition.node)]);
}

/**
 * a value with the keys of its objects sorted, the null and undefined values dropped
 * @param value
 */
function canonical(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map(canonical);
    }

    if (value != null && typeof value === "object") {
        return Object.fromEntries(
            Object.entries(value)
                .filter(([, entry]) => entry != null)
                .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
                .map(([key, entry]) => [key, canonical(entry)]),
        );
    }

    return value;
}

/**
 * remove user syntaxes: the definitions are not changed
 * @param names the user syntaxes that are removed, by group and by name. for an at-rule, `descriptors`: these user
 * descriptors are removed, `prelude`: its user syntax is removed. all its user syntaxes are removed otherwise
 * @returns the number of user syntaxes that were removed
 *
 * @internal
 */
export function removeUserSyntaxes(
    names: Array<{ group: ValidationSyntaxGroupEnum; key: string; descriptors?: string[]; prelude?: boolean }>,
): number {
    let removed: number = 0;
    const definitions: UserDefinition[] = [];

    for (const definition of userDefinitions) {
        const name = names.find(({ group, key }) => key === definition.key && sameGroup(group, definition.group, key));

        if (name === undefined) {
            definitions.push(definition);
            continue;
        }

        if (name.descriptors === undefined && name.prelude !== true) {
            removed++;
            continue;
        }

        // a part of an at-rule
        const descriptors: Record<string, string> = { ...definition.node.descriptors };
        let syntax: string | undefined = definition.node.syntax;

        for (const descriptor of name.descriptors ?? []) {
            if (descriptor in descriptors) {
                delete descriptors[descriptor];
                removed++;
            }
        }

        if (name.prelude === true && syntax != null) {
            syntax = undefined;
            removed++;
        }

        if (syntax != null || Object.keys(descriptors).length > 0) {
            definitions.push({ ...definition, node: { syntax, descriptors } as ValidationSyntaxNode });
        }
    }

    if (removed > 0) {
        userDefinitions = definitions;
        applyUserSyntaxes();
    }

    return removed;
}

/**
 * remove all the user syntaxes
 * @returns the number of user syntaxes that were removed
 *
 * @internal
 */
export function clearUserSyntaxes(): number {
    const count: number = userDefinitions.length;

    if (count > 0) {
        userDefinitions = [];
        applyUserSyntaxes();
    }

    return count;
}

/**
 * true if two groups find the same name: the types are found in the syntaxes group, see {@link lookupNode}
 * @param a
 * @param b
 * @param key
 */
function sameGroup(a: ValidationSyntaxGroupEnum, b: ValidationSyntaxGroupEnum, key: string): boolean {
    return (
        a === b ||
        (!key.endsWith("()") &&
            (a === ValidationSyntaxGroupEnum.Syntaxes || a === ValidationSyntaxGroupEnum.Types) &&
            (b === ValidationSyntaxGroupEnum.Syntaxes || b === ValidationSyntaxGroupEnum.Types))
    );
}

/**
 * the user syntaxes, in the order they were added
 *
 * @internal
 */
export function getUserSyntaxes(): UserDefinition[] {
    return userDefinitions.slice();
}

/**
 * build the user nodes, the extensions, the preludes and the descriptors from {@link userDefinitions}
 */
function applyUserSyntaxes(): void {
    userNodes.clear();
    userExtensions.clear();
    userPreludes.clear();
    userDescriptors.clear();
    userNodeSet = new WeakSet();
    userSyntaxCount = 0;

    const definitions: UserDefinition[] = userDefinitions;

    for (const { group, key, node } of definitions) {
        let nodes: Map<string, ValidationSyntaxNode> | undefined = userNodes.get(group);

        if (nodes === undefined) {
            nodes = new Map();
            userNodes.set(group, nodes);
        }

        const previous: ValidationSyntaxNode | undefined = nodes.get(key);
        const definition: ValidationSyntaxNode | null =
            lookupDefinition(group, key) ??
            (group === ValidationSyntaxGroupEnum.Syntaxes ? lookupDefinition(ValidationSyntaxGroupEnum.Types, key) : null) ??
            (group === ValidationSyntaxGroupEnum.Types ? lookupDefinition(ValidationSyntaxGroupEnum.Syntaxes, key) : null);

        if (group === ValidationSyntaxGroupEnum.AtRules) {
            addUserAtRule(nodes, key, node, previous, definition);
        } else if (definition !== null) {
            userExtensions.set(definition, [...(userExtensions.get(definition) ?? []), node.syntax]);
        } else {
            // a name added again gets another alternative
            const added: ValidationSyntaxNode = {
                ...node,
                syntax: previous === undefined ? node.syntax : `[ ${previous.syntax} ] | [ ${node.syntax} ]`,
            } as ValidationSyntaxNode;

            userNodeSet.add(added);
            nodes.set(key, added);
        }

        userSyntaxCount++;
    }

    resetParsedSyntaxes();
}

/**
 * add a user at-rule, see {@link addUserSyntaxes}. an at-rule that is not defined gets the user syntax and the user
 * descriptors. an at-rule that is defined keeps its syntax and its descriptors: the user prelude (see
 * {@link userAtRulePreludes}) and the user syntaxes of its descriptors are matched when they do not match, the
 * descriptors that it does not define are added
 * @param nodes the user at-rules
 * @param key
 * @param node the user syntax and descriptors
 * @param previous the user at-rule
 * @param definition the definition of the at-rule
 */
function addUserAtRule(
    nodes: Map<string, ValidationSyntaxNode>,
    key: string,
    node: ValidationSyntaxNode,
    previous: ValidationSyntaxNode | undefined,
    definition: ValidationSyntaxNode | null,
): void {
    const descriptors: Record<string, string> = { ...previous?.descriptors };
    let syntax: string | undefined = previous?.syntax ?? definition?.syntax;

    // the syntax of an at-rule that has one (a definition, or a user at-rule added again) is matched first: the user
    // prelude is matched when it does not match
    if (node.syntax != null) {
        if (syntax == null) {
            syntax = node.syntax;
        } else {
            userPreludes.set(key, [...(userPreludes.get(key) ?? []), node.syntax]);
        }
    }

    for (const [name, value] of Object.entries(node.descriptors ?? {})) {
        if (definition?.descriptors?.[name] != null || descriptors[name] != null) {
            let extensions: Map<string, string[]> | undefined = userDescriptors.get(key);

            if (extensions === undefined) {
                extensions = new Map();
                userDescriptors.set(key, extensions);
            }

            extensions.set(name, [...(extensions.get(name) ?? []), value]);
        } else {
            descriptors[name] = value;
        }
    }

    const merged: ValidationSyntaxNode = {
        ...definition,
        ...previous,
        syntax,
        descriptors: { ...descriptors, ...definition?.descriptors },
    } as ValidationSyntaxNode;

    userNodeSet.add(merged);
    nodes.set(key, merged);
}

/**
 * the user syntaxes of the preludes of the at-rules, by at-rule name (`@page`), see {@link userAtRulePreludes}
 */
const userPreludes: Map<string, string[]> = new Map();

/**
 * the parsed user preludes, by at-rule name, see {@link userAtRulePreludes}
 */
const parsedPreludes: Map<string, ValidationToken[][]> = new Map();

/**
 * the user syntaxes of the descriptors that are defined, by at-rule name and by descriptor name
 */
const userDescriptors: Map<string, Map<string, string[]>> = new Map();

/**
 * the parsed user syntaxes of the descriptors that are defined, by parsed descriptor syntax, see {@link userSyntax}
 */
let descriptorExtensions: WeakMap<ValidationToken[], ValidationToken[]> = new WeakMap();

/**
 * the user syntaxes of the prelude of an at-rule that is defined, without the name of the at-rule: matched in order when
 * the prelude does not match its syntax. null when the at-rule has none
 * @param key the name of the at-rule: `@page`
 *
 * @internal
 */
export function userAtRulePreludes(key: string): ValidationToken[][] | null {
    if (userSyntaxCount === 0) {
        return null;
    }

    let parsed: ValidationToken[][] | undefined = parsedPreludes.get(key);

    if (parsed === undefined) {
        const syntaxes: string[] | undefined = userPreludes.get(key);

        if (syntaxes === undefined) {
            return null;
        }

        parsed = syntaxes.map((syntax: string): ValidationToken[] => {
            const tokens: ValidationToken[] = trimSyntaxArray(parseSyntax(syntax));
            const end: number = tokens.findIndex(
                (token: ValidationToken) =>
                    token.typ === ValidationTokenEnum.OpenCurlyBrace || token.typ === ValidationTokenEnum.SemiColon,
            );

            return trimSyntaxArray((end === -1 ? tokens : tokens.slice(0, end)).slice(1));
        });

        parsedPreludes.set(key, parsed);
    }

    return parsed;
}

/**
 * the user syntaxes of a pseudo function that is defined (`:nth-child()`), each parsed: matched in order when the
 * arguments do not match its syntax. null when it has none
 * @param syntaxes the syntax of the pseudo function, see `selectorFunctionSyntax()`
 *
 * @internal
 */
export function userSelectorSyntaxes(syntaxes: ValidationToken[] | null): ValidationToken[][] | null {
    if (userSyntaxCount === 0 || syntaxes === null) {
        return null;
    }

    const node: object | undefined = syntaxNodes.get(syntaxes);
    const extensions: string[] | undefined = node === undefined ? undefined : userExtensions.get(node);

    if (extensions === undefined) {
        return null;
    }

    let parsed: ValidationToken[][] | undefined = parsedSelectors.get(node as object);

    if (parsed === undefined) {
        parsed = extensions.map((syntax: string) => trimSyntaxArray(parseSyntax(syntax)));
        parsedSelectors.set(node as object, parsed);
    }

    return parsed;
}

/**
 * the parsed user syntaxes of the pseudo functions, by definition node, see {@link userSelectorSyntaxes}
 */
let parsedSelectors: WeakMap<object, ValidationToken[][]> = new WeakMap();

/**
 * the user syntax of a definition: matched when the definition does not match. null when the definition has no user
 * syntax, or when the syntax is a user syntax
 * @param syntaxes a syntax returned by {@link getParsedSyntax}
 *
 * @internal
 */
export function userSyntax(syntaxes: ValidationToken[] | null): ValidationToken[] | null {
    if (userSyntaxCount === 0 || syntaxes === null) {
        return null;
    }

    const node: object | undefined = syntaxNodes.get(syntaxes);

    if (node === undefined) {
        // the syntax of a descriptor
        return descriptorExtensions.get(syntaxes) ?? null;
    }

    let parsed: ValidationToken[] | undefined = parsedExtensions.get(node);

    if (parsed === undefined) {
        const extensions: string[] | undefined = userExtensions.get(node);

        if (extensions === undefined) {
            return null;
        }

        parsed = Object.freeze(
            trimSyntaxArray(parseSyntax(extensions.map((syntax: string) => `[ ${syntax} ]`).join(" | "))),
        ) as ValidationToken[];
        parsedExtensions.set(node, parsed);
    }

    return parsed;
}

/**
 * the user syntax of a type or a function, see {@link userSyntax}. the built-in types (`<color>`, `<length>`) are
 * validated by code that does not read a syntax: their user syntax is the syntax of a name that is not defined too
 * @param name the type name without the angle brackets, or the function name followed by `()`
 *
 * @internal
 */
export function userTypeSyntax(name: string): ValidationToken[] | null {
    const syntaxes: ValidationToken[] | null = getParsedSyntax(ValidationSyntaxGroupEnum.Syntaxes, name);

    if (syntaxes === null) {
        return null;
    }

    const node: object | undefined = syntaxNodes.get(syntaxes);

    return node !== undefined && userNodeSet.has(node) ? syntaxes : userSyntax(syntaxes);
}

/**
 * true if a name has a user syntax that is not a definition (see {@link addUserSyntaxes})
 * @param group
 * @param key
 *
 * @internal
 */
export function isUserDefined(group: ValidationSyntaxGroupEnum, key: string): boolean {
    return userSyntaxCount > 0 && userNodes.get(group)?.has(key) === true;
}

/**
 * the names of the descriptors of the at-rules, the user at-rules included, see {@link isDescriptorName}
 */
let descriptorNames: Set<string> | null = null;

/**
 * true if a name is the name of a descriptor of an at-rule, a user at-rule included: `font-display`, `size`. a
 * descriptor is not a declaration of the declarations group
 * @param name
 */
export function isDescriptorName(name: string): boolean {
    if (descriptorNames === null) {
        descriptorNames = new Set();

        for (const node of [
            ...Object.values(config.atRules as unknown as Record<string, ValidationSyntaxNode>),
            ...(userNodes.get(ValidationSyntaxGroupEnum.AtRules)?.values() ?? []),
        ]) {
            for (const descriptor of Object.keys(
                (node as ValidationSyntaxNode & { descriptors?: Record<string, unknown> }).descriptors ?? {},
            )) {
                descriptorNames.add(descriptor);
            }
        }
    }

    return descriptorNames.has(name);
}

/**
 * forget the parsed syntaxes and the results computed from them
 */
function resetParsedSyntaxes(): void {
    descriptorNames = null;
    parsedSyntaxes = new WeakMap();
    syntaxNodes = new WeakMap();
    descriptorKeys = new WeakMap();
    parsedExtensions = new WeakMap();
    parsedSelectors = new WeakMap();
    descriptorExtensions = new WeakMap();
    parsedPreludes.clear();
    definedSyntaxes.clear();
    (getParsedSyntax as unknown as { clear: () => void }).clear();
    (getSyntaxRule as unknown as { clear: () => void }).clear();
}

/**
 * the syntax of an at-rule, null when it is not known
 */
export const getSyntaxRule = memoize((group: ValidationSyntaxGroupEnum, key: string): ValidationSyntaxRule | null => {
    const node = findNode(group, key);

    if (node == null) {
        return null;
    }

    let syntaxRules = getParsedSyntax(group, key) as ValidationToken[];

    if (syntaxRules == null) {
        return null;
    }

    let blockStart: number = -1;
    let blockEnd: number = -1;
    let i: number;

    for (i = 0; i < syntaxRules.length; i++) {
        if (
            syntaxRules[i].typ === ValidationTokenEnum.OpenCurlyBrace ||
            syntaxRules[i].typ === ValidationTokenEnum.SemiColon
        ) {
            blockStart = i;
            break;
        }
    }

    if (blockStart !== -1) {
        i = syntaxRules.length;

        while (i--) {
            if (syntaxRules[i].typ === ValidationTokenEnum.CloseCurlyBrace) {
                blockEnd = i;
                break;
            }
        }
    }

    let block = blockStart === -1 ? null : trimSyntaxArray(syntaxRules.slice(blockStart + 1, blockEnd));
    let prelude = trimSyntaxArray(blockStart === -1 ? syntaxRules.slice() : syntaxRules.slice(0, blockStart));

    let propertyDescriptors: Record<string, ValidationToken[]> | null = null;

    // @ts-ignore
    if (node.descriptors != null) {
        propertyDescriptors = {};

        const extensions: Map<string, string[]> | undefined = userDescriptors.get(key);

        // @ts-ignore
        for (const [name, value] of Object.entries(node.descriptors)) {
            // @ts-expect-error
            const text: string = typeof value === "string" ? value : value.syntax;

            propertyDescriptors[name] = parseSyntax(text);

            // the compiled syntax of the descriptor, see syntaxKey()
            const compiled: string | null = descriptorKey([node, lookupDefinition(group, key)], name, text);

            if (compiled !== null) {
                descriptorKeys.set(propertyDescriptors[name], compiled);
            }

            // the user syntaxes of the descriptor, see userSyntax()
            const user: string[] | undefined = extensions?.get(name);

            if (user !== undefined) {
                descriptorExtensions.set(
                    propertyDescriptors[name],
                    trimSyntaxArray(parseSyntax(user.map((syntax: string) => `[ ${syntax} ]`).join(" | "))),
                );
            }
        }
    }

    let optionalBody = false;

    if (block == null || block.length === 0) {
        let k = prelude.length - 1;

        if (ValidationTokenEnum.SemiColon === prelude[k].typ) {
            k--;
        }

        if (k >= 0 && ValidationTokenEnum.Bracket === prelude[k].typ) {
            if (
                ((prelude[k] as ValidationBracketToken).chi[0] as ValidationToken).typ ===
                    ValidationTokenEnum.OpenCurlyBrace &&
                ((prelude[k] as ValidationBracketToken).chi as ValidationToken[]).at(-1)!.typ ===
                    ValidationTokenEnum.CloseCurlyBrace
            ) {
                block = (prelude[k] as ValidationBracketToken).chi.slice(1, -1);
                optionalBody = prelude[k].isOptional ?? false;
            }
        }
    }

    return {
        optionalBody,
        acceptAnyDeclaration: (node as ValidationSyntaxNode).syntax.includes("<declaration-list>"),
        acceptAnyRule:
            (node as ValidationSyntaxNode).syntax.includes("<group-rule-body>") ||
            (node as ValidationSyntaxNode).syntax.includes("<stylesheet>"),
        getPreludeRules: () => prelude,
        getBlockRules: () => (block == null || block.length === 0 ? null : block),
        // getRules: () => syntaxRules,
        getPropertyDescriptors: () => propertyDescriptors,
    };
}) as (group: ValidationSyntaxGroupEnum, key: string) => ValidationSyntaxRule | null;

/**
 * the names of the at-rules that have a syntax, without `@`
 */
const atRuleNames: Set<string> = new Set(
    Object.keys(getSyntaxConfig().atRules).map((name: string): string => name.slice(1)),
);

/**
 * the canonical spelling of the name of an at-rule: the name that has a syntax, found ignoring the case. a vendor prefix
 * is lowercase: `-WEBKIT-Keyframes` is `-webkit-keyframes`. the name of an unknown at-rule is not changed
 * @param name the name without `@`. the names are cached by the string table, see `AstArena.atRuleNameId()`
 */
export function canonicalAtRuleName(name: string): string {
    if (atRuleNames.has(name)) {
        return name;
    }

    const prefix: string = name.charCodeAt(0) === 0x2d ? (name.match(/^-[a-zA-Z]+-/)?.[0] ?? "") : "";
    const unprefixed: string = name.slice(prefix.length);

    for (const atRule of atRuleNames) {
        if (equalsIgnoreCase(atRule, unprefixed)) {
            return prefix.toLowerCase() + atRule;
        }
    }

    return name;
}

/**
 * the arena of the name read by {@link computeAtRuleSyntax}: the function passed to the string table is not a closure
 */
let atRuleArena: AstArena | null = null;

/**
 * the syntax of an at-rule of {@link atRuleArena}, see {@link getAtRuleSyntax}
 * @param id string id of the name, without `@`
 */
function computeAtRuleSyntax(id: number): ValidationSyntaxRule | null {
    return getSyntaxRule(ValidationSyntaxGroupEnum.AtRules, "@" + atRuleArena!.resolveString(id));
}

/**
 * the syntax of an at-rule, null when it is unknown. it is computed once per name: the key `@name` is not created for
 * each at-rule
 * @param arena
 * @param id string id of the name, without `@`
 */
export function getAtRuleSyntax(arena: AstArena, id: number): ValidationSyntaxRule | null {
    atRuleArena = arena;
    return arena.stringDerived(id, StringDerived.AtRuleSyntax, computeAtRuleSyntax);
}

/**
 * the user media features, by lowercase name, in the order they were defined (see `defineMediaFeature()`). a media
 * feature of the library is never changed: a user definition of its name is matched when its definition does not match
 */
const userMediaFeatures: Map<string, ValidationMediaFeature[]> = new Map();

/**
 * the media feature of the library, by lowercase name. null when the library does not define it
 * @param name
 *
 * @internal
 */
export function standardMediaFeature(name: string): ValidationMediaFeature | null {
    return (config.mediaFeatures as unknown as Record<string, ValidationMediaFeature>)[name] ?? null;
}

/**
 * the definitions of a media feature, by lowercase name: the definition of the library first, then the user
 * definitions. empty when the media feature is not defined
 * @param name
 *
 * @internal
 */
export function mediaFeatureDefinitions(name: string): ValidationMediaFeature[] {
    const standard: ValidationMediaFeature | null = standardMediaFeature(name);
    const user: ValidationMediaFeature[] | undefined = userMediaFeatures.get(name);

    if (user === undefined) {
        return standard === null ? [] : [standard];
    }

    return standard === null ? user : [standard, ...user];
}

/**
 * true if a media feature is defined, by the library or by the user
 * @param name the lowercase name
 *
 * @internal
 */
export function isMediaFeature(name: string): boolean {
    return standardMediaFeature(name) !== null || userMediaFeatures.has(name);
}

/**
 * add a user definition of a media feature, see `defineMediaFeature()`
 * @param name the lowercase name
 * @param feature checked by the caller
 *
 * @internal
 */
export function addUserMediaFeature(name: string, feature: ValidationMediaFeature): void {
    const definitions: ValidationMediaFeature[] | undefined = userMediaFeatures.get(name);

    if (definitions === undefined) {
        userMediaFeatures.set(name, [feature]);
    } else {
        definitions.push(feature);
    }
}

/**
 * remove all the user definitions of the media features
 * @returns the number of definitions that are removed
 *
 * @internal
 */
export function clearUserMediaFeatures(): number {
    let count: number = 0;

    for (const definitions of userMediaFeatures.values()) {
        count += definitions.length;
    }

    userMediaFeatures.clear();
    return count;
}

/**
 * remove user definitions of a media feature, see `removeMediaFeature()`. the media features of the library are not
 * removed
 * @param name the lowercase name
 * @param feature remove this definition only. all the user definitions of the name are removed when it is omitted
 * @returns the number of definitions that are removed
 *
 * @internal
 */
export function removeUserMediaFeature(name: string, feature?: ValidationMediaFeature): number {
    const definitions: ValidationMediaFeature[] | undefined = userMediaFeatures.get(name);

    if (definitions === undefined) {
        return 0;
    }

    const kept: ValidationMediaFeature[] =
        feature === undefined ? [] : definitions.filter((definition) => definition !== feature);

    if (kept.length === 0) {
        userMediaFeatures.delete(name);
    } else {
        userMediaFeatures.set(name, kept);
    }

    return definitions.length - kept.length;
}
