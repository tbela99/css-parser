// the declarations of the rule being parsed, tracked to drop the duplicate declarations while the rule is parsed: see
// `dropFastDuplicate()` (ParseMode.FAST)
import { EnumToken } from "../../ast/types.ts";
import type { AstArena } from "../../ast/arena.ts";
import type { AstNode } from "../../@types/index.d.ts";

/**
 * the tracked declarations, by key (a string id of their name). an entry is set when its generation is the current
 * one: the declarations are forgotten without clearing the arrays
 */
let declarationNodes: Int32Array = new Int32Array(1024);
/**
 * the generation of the rule that declared each key
 */
let declarationGenerations: Uint32Array = new Uint32Array(1024);
/**
 * the generation of the rule being parsed: the tracked declarations are forgotten when it is incremented
 */
let generation: number = 1;
/**
 * the arena of the rule that has tracked declarations, null when no declaration is tracked
 */
let trackedArena: AstArena | null = null;
/**
 * the rule that has tracked declarations, 0 when no declaration is tracked
 */
let trackedRule: AstNode = 0;

/**
 * the `-ms-` aliases of the rule being parsed that are not renamed, by lowercase id of the standard property
 * @internal
 */
export const msAliases: Map<number, AstNode[]> = new Map();

/**
 * the standard properties of the rule being parsed that have `-ms-` aliases, by lowercase id
 * @internal
 */
export const msStandards: Set<number> = new Set();

/**
 * the invalid declarations of the rule being parsed that follow the tracked declaration of their key: they are kept
 * until a valid declaration of the key follows, see `dropFastDuplicate()`
 * @internal
 */
export const keptDeclarations: Map<number, AstNode[]> = new Map();

/**
 * forget the tracked declarations
 * @internal
 */
export function clearDeclarations(): void {
    if (++generation === 0xffffffff) {
        declarationGenerations.fill(0);
        generation = 1;
    }

    // clearing a map that has entries allocates its table again
    if (msAliases.size > 0) {
        msAliases.clear();
    }

    if (msStandards.size > 0) {
        msStandards.clear();
    }

    if (keptDeclarations.size > 0) {
        keptDeclarations.clear();
    }

    trackedArena = null;
}

/**
 * forget the tracked declarations when a declaration is not in the tracked rule: another rule, the first child of the
 * rule, or a nested rule precedes it
 * @param arena
 * @param rule
 * @param declaration
 * @internal
 */
export function resetDeclarations(arena: AstArena, rule: AstNode, declaration: AstNode): void {
    if (
        trackedArena !== null &&
        (trackedArena !== arena ||
            trackedRule !== rule ||
            arena.previousSibling[declaration] === 0 ||
            (arena.dataTypes[arena.previousSibling[declaration]] !== EnumToken.DeclarationNodeType &&
                arena.dataTypes[arena.previousSibling[declaration]] !== EnumToken.CommentNodeType))
    ) {
        clearDeclarations();
    }
}

/**
 * the declarations of a rule are tracked, see {@link trackDeclaration}
 * @param arena
 * @param rule
 * @internal
 */
export function startDeclarations(arena: AstArena, rule: AstNode): void {
    trackedArena = arena;
    trackedRule = rule;
}

/**
 * the tracked declaration of a key, 0 when the key is not tracked
 * @param key
 * @internal
 */
export function trackedDeclaration(key: number): AstNode {
    return key < declarationGenerations.length && declarationGenerations[key] === generation ? declarationNodes[key] : 0;
}

/**
 * track the declaration of a key
 * @param key
 * @param declaration
 * @internal
 */
export function trackDeclaration(key: number, declaration: AstNode): void {
    if (key >= declarationNodes.length) {
        const length: number = Math.max(key + 1, declarationNodes.length * 2);
        const nodes: Int32Array = new Int32Array(length);
        const generations: Uint32Array = new Uint32Array(length);

        nodes.set(declarationNodes);
        generations.set(declarationGenerations);
        declarationNodes = nodes;
        declarationGenerations = generations;
    }

    declarationNodes[key] = declaration;
    declarationGenerations[key] = generation;
}
