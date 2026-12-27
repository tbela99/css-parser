/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { EnumToken, Features, EnumAstNodeStatus } from '../types.js';
import { transformKind, compute } from '../transform/compute.js';
import { filterValues, renderValue } from '../../printer/render.js';
import { minifyTransformFunctions, eqMatrix } from '../transform/minify.js';
import { FeatureWalkMode } from './type.js';
import { ArenaMemos, StructuralMemo } from '../cache.js';

/**
 * outcome of the minification of a transform value that is not a list of new tokens, see {@link TransformMemo}
 */
var Outcome;
(function (Outcome) {
    /**
     * the matrix cannot be computed: the transform functions are minified one by one
     */
    Outcome[Outcome["Failed"] = 0] = "Failed";
    /**
     * the transform functions minified one by one are the shortest form
     */
    Outcome[Outcome["Functions"] = 1] = "Functions";
    /**
     * the shortest form reuses tokens of the value: it is computed for every declaration
     */
    Outcome[Outcome["Uncached"] = 2] = "Uncached";
})(Outcome || (Outcome = {}));
/**
 * Results of the minification of the transform values, shared by the rules of a minification and valid for the arena
 * they were computed for. Identical values are common (`transform: translate3d(0, 0, 0)`, the keyframes of the
 * animation libraries, ...): the matrix of a value is computed once per distinct value. A value whose shortest form
 * only contains new tokens (`none`, `matrix()`, the minified functions) is stored as detached tokens that are cloned.
 *
 * @internal
 */
class TransformMemo {
    /**
     * An instance is kept alive: the hidden class of the instances would otherwise be collected by a full garbage
     * collection when no instance is alive, and the optimized code that depends on it discarded (deoptimized)
     */
    static shape = new TransformMemo();
    /**
     * the outcome or the detached tokens of the shortest form, by value structure
     */
    values = new StructuralMemo();
}
/**
 * compute the shortest form of the transform functions, see {@link Features.COMPUTE_TRANSFORM}
 */
class TransformCssFeature {
    /**
     * the node types the feature is applied to
     */
    accept = new Set([
        EnumToken.RuleNodeType,
        EnumToken.AtRuleNodeType,
        EnumToken.KeyframesRuleNodeType,
    ]);
    /**
     * the features run in ascending order
     */
    get ordering() {
        return 4;
    }
    /**
     * when the feature runs: before or after the children of the node are minified
     */
    get processMode() {
        return FeatureWalkMode.Post;
    }
    /**
     * add the feature to the list when it is enabled by the options
     */
    static register(options) {
        // @ts-ignore
        if ((options.features ?? Features.DEFAULT) & Features.COMPUTE_TRANSFORM) {
            // @ts-ignore
            options.featureList.push(new TransformCssFeature());
        }
    }
    /**
     *
     * @param arena
     * @param ast
     * @param _options
     * @param _parent
     * @param _context minification context. the results are shared by the arena, see {@link ArenaMemos}
     */
    run(arena, ast, _options, _parent, _context) {
        if (!(arena.flags[ast] & EnumAstNodeStatus.HasChildren)) {
            return null;
        }
        let memo = null;
        let node;
        for (node = arena.firstChild[ast]; node !== 0; node = arena.nextSibling[node]) {
            if (arena.flags[node] & (EnumAstNodeStatus.Invalid | EnumAstNodeStatus.ValidationFailed)) {
                continue;
            }
            if (arena.dataTypes[node] !== EnumToken.DeclarationNodeType ||
                (transformKind(arena, arena.name[node]) & 255 /* TransformKind.KindMask */) !== 22 /* TransformKind.Property */) {
                continue;
            }
            // the memo of the arena (see ArenaMemos), looked up with the first transform declaration
            if (memo === null) {
                memo = (ArenaMemos.of(arena).transforms ??= new TransformMemo()).values;
            }
            const slot = memo.list(arena, arena.firstToken[node]);
            // inlined: memo.get(slot)
            const outcome = memo.values[slot];
            if (Array.isArray(outcome)) {
                const tokens = new Array(outcome.length);
                for (let i = 0; i < outcome.length; i++) {
                    tokens[i] = arena.clone(outcome[i], true);
                }
                arena.setTokenList(node, tokens);
                continue;
            }
            const children = [];
            for (let child = arena.firstToken[node]; child !== 0; child = arena.nextSibling[child]) {
                children.push(arena.dataTypes[child] === EnumToken.TransformFunctionTokenType
                    ? minifyTransformFunctions(arena, child)
                    : child);
            }
            if (outcome === 0 /* Outcome.Failed */) {
                arena.setTokenList(node, children);
                continue;
            }
            if (outcome === 1 /* Outcome.Functions */) {
                arena.setTokenList(node, filterValues(arena, children));
                continue;
            }
            const computed = compute(arena, children);
            if (computed == null) {
                memo.values[slot] = 0 /* Outcome.Failed */;
                arena.setTokenList(node, children);
                continue;
            }
            // the shortest form: the functions minified one by one, the cumulative list, the minified matrix. a
            // candidate replaces the matrix if its rendered value is shorter
            const length = renderValue(arena, computed.matrix).length;
            let result = null;
            if (renderedLength(arena, filterValues(arena, children)) < length) {
                result = children;
            }
            if (eqMatrix(arena, computed.values, computed.cumulative) &&
                renderedLength(arena, computed.cumulative) < length) {
                result = computed.cumulative;
            }
            if (eqMatrix(arena, computed.values, computed.minified) &&
                renderedLength(arena, computed.minified) < length) {
                result = computed.minified;
            }
            if (result === children) {
                memo.values[slot] = 1 /* Outcome.Functions */;
            }
            else if (result === computed.cumulative && !computed.created) {
                memo.values[slot] = 2 /* Outcome.Uncached */;
            }
            else {
                // detached copies: the tokens of the declaration may be modified by the next features
                const template = result === null ? [arena.clone(computed.matrix, true)] : new Array(result.length);
                for (let i = 0; result !== null && i < result.length; i++) {
                    template[i] = arena.clone(result[i], true);
                }
                memo.values[slot] = template;
            }
            if (result === null) {
                arena.setTokenList(node, [computed.matrix]);
            }
            else {
                arena.setTokenList(node, result);
            }
        }
        return null;
    }
}
/**
 * length of the rendered tokens
 * @param arena
 * @param tokens
 */
function renderedLength(arena, tokens) {
    let length = 0;
    for (let i = 0; i < tokens.length; i++) {
        length += renderValue(arena, tokens[i]).length;
    }
    return length;
}

export { TransformCssFeature };
