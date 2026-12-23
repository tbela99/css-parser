import { config } from "./json.ts";
import type { ValidationConfiguration, ValidationSyntaxNode } from "../@types/validation.d.ts";
import type { ValidationBracketToken, ValidationToken } from "./parser/types.d.ts";
import { parseSyntax, trimSyntaxArray } from "./parser/parse.ts";
import { ValidationSyntaxGroupEnum, ValidationTokenEnum } from "./parser/typedef.ts";
import { memoize } from "../parser/utils/cache.ts";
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
const parsedSyntaxes = new WeakMap<object, ValidationToken[]>();

Object.freeze(config);

/**
 * the css syntaxes (`validation.json`)
 */
export function getSyntaxConfig(): ValidationConfiguration {

    // @ts-ignore
    return config as ValidationConfiguration;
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
 * true if a type or a function syntax is defined
 * @param key the type name without the angle brackets, or the function name followed by `()`
 */
export function hasSyntax(key: string): boolean {
    let defined: boolean | undefined = definedSyntaxes.get(key);

    if (defined === undefined) {
        defined = lookupNode(ValidationSyntaxGroupEnum.Syntaxes, key) != null;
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

export function defineUserSyntax(group: ValidationSyntaxGroupEnum.Declarations | ValidationSyntaxGroupEnum.AtRules | ValidationSyntaxGroupEnum.Selectors | ValidationSyntaxGroupEnum.Types, key: string) {


}

/**
 * the definition node of a parsed syntax, see {@link syntaxKey}
 */
const syntaxNodes = new WeakMap<ValidationToken[], object>();

/**
 * the definition node of a parsed syntax, see {@link syntaxKey}
 */
const userSyntaxNodes = new WeakMap<ValidationToken[], object>();

/**
 * the key of the definitions that are compiled (`group/name`, see scripts/compile-syntax.ts), by definition node
 */
let nodeKeys: Map<object, string> | null = null;

/**
 * the key of the definition of a parsed syntax (`declarations/width`, `types/color`), see scripts/compile-syntax.ts.
 * null if the syntax is not the syntax of a declaration, a type or a function (a descriptor, ...)
 * @param syntaxes a syntax returned by {@link getParsedSyntax}
 */
export function syntaxKey(syntaxes: ValidationToken[]): string | null {
    const node: object | undefined = syntaxNodes.get(syntaxes);

    if (node === undefined) {
        return null;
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

        // @ts-ignore
        for (const [key, value] of Object.entries(node.descriptors)) {
            // @ts-expect-error
            propertyDescriptors[key] = parseSyntax(typeof value === "string" ? value : value.syntax);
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
