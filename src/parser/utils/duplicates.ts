// the declarations of the rule being parsed, tracked to drop the duplicate declarations while the rule is parsed: see
// `dropFastDuplicate()` (ParseMode.FAST) and dropIdenticalDeclaration() (the skip modes)
import { EnumToken } from "../../ast/types.ts";
import type { AstArena } from "../../ast/arena.ts";
import type { AstNode } from "../../@types/index.d.ts";
import type { CodeUnits } from "./codes.ts";
import { RAW_VALUE, trimRange } from "./trim.ts";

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

/**
 * the trimmed text of the two declarations compared by {@link dropIdenticalDeclaration}
 */
let leftText: Uint16Array = new Uint16Array(256);
let rightText: Uint16Array = new Uint16Array(256);

/**
 * the skip modes (see `ParseMode.WHITE_SPACE`) do not validate the css: a declaration is dropped only when the
 * declaration that follows it in the rule is identical, the same name and the same value once trimmed (`color: red`
 * is `color:red`). the declaration that follows wins: `margin: 0; margin-top: 1px; margin: 0` is
 * `margin-top: 1px; margin: 0`. a declaration is compared with the last declaration of its name, the names are tracked
 * again after a nested rule
 * @param arena
 * @param rule the rule of the declaration
 * @param declaration the declaration appended to the rule
 * @internal
 */
export function dropIdenticalDeclaration(arena: AstArena, rule: AstNode, declaration: AstNode): void {
    resetDeclarations(arena, rule, declaration);
    startDeclarations(arena, rule);

    const name: number = arena.name[declaration];
    const previous: AstNode = trackedDeclaration(name);

    if (previous !== 0 && arena.parents[previous] === rule && sameText(arena, previous, declaration)) {
        arena.detach(previous);
    }

    trackDeclaration(name, declaration);
}

/**
 * true if the source text of two nodes is the same once trimmed (see `trimRange()`)
 * @param arena
 * @param left
 * @param right
 */
function sameText(arena: AstArena, left: AstNode, right: AstNode): boolean {
    const leftCodes: CodeUnits | undefined = arena.sourceCodes(arena.getSourceId(left));
    const rightCodes: CodeUnits | undefined = arena.sourceCodes(arena.getSourceId(right));

    if (leftCodes === undefined || rightCodes === undefined) {
        return false;
    }

    const leftStart: number = arena.getSpanStart(left);
    const leftEnd: number = arena.getSpanEnd(left);
    const rightStart: number = arena.getSpanStart(right);
    const rightEnd: number = arena.getSpanEnd(right);

    if (leftText.length < leftEnd - leftStart) {
        leftText = new Uint16Array(Math.max(leftText.length * 2, leftEnd - leftStart));
    }

    if (rightText.length < rightEnd - rightStart) {
        rightText = new Uint16Array(Math.max(rightText.length * 2, rightEnd - rightStart));
    }

    const length: number = trimRange(leftCodes, leftStart, leftEnd, false, true, leftText, 0, false, RAW_VALUE);

    if (length !== trimRange(rightCodes, rightStart, rightEnd, false, true, rightText, 0, false, RAW_VALUE)) {
        return false;
    }

    for (let i: number = 0; i < length; i++) {
        if (leftText[i] !== rightText[i]) {
            return false;
        }
    }

    return true;
}
