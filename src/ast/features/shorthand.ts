import { DeclarationMemo, PropertyList } from "../../parser/declaration/list.ts";
import { ArenaMemos } from "../cache.ts";
import { EnumAstNodeStatus, EnumToken, Features } from "../types.ts";
import type { AstAtRule, AstNode, AstRule, ParserOptions, PropertyListOptions } from "../../@types/index.d.ts";
import { FeatureWalkMode } from "./type.ts";
import type { AstArena } from "../arena.ts";
import { moveResult } from "../mixins/utils.ts";
import { getSyntaxRule } from "../../validation/config.ts";
import { ValidationSyntaxGroupEnum } from "../../validation/parser/typedef.ts";
import type { ValidationToken } from "../../validation/parser/types.d.ts";
import { lowercase } from "../../parser/utils/text.ts";

/**
 * the at-rules whose declarations are the properties of the style rule that contains them: `a { @media print { ... } }`
 */
const styleAtRules: Set<string> = new Set([
    "media",
    "supports",
    "container",
    "layer",
    "scope",
    "starting-style",
    "when",
    "else",
]);

/**
 * merge the longhand declarations into shorthands, see {@link Features.COMPUTE_SHORTHAND}
 */
export class ComputeShorthandFeature {
    /**
     * the node types the feature is applied to
     */
    public accept: Set<EnumToken> = new Set([
        EnumToken.RuleNodeType,
        EnumToken.AtRuleNodeType,
        EnumToken.KeyframesRuleNodeType,
    ]);

    /**
     * the features run in ascending order
     */
    get ordering() {
        return 5;
    }

    /**
     * when the feature runs: before or after the children of the node are minified
     */
    get processMode(): FeatureWalkMode {
        return FeatureWalkMode.Post;
    }

    /**
     * add the feature to the list when it is enabled by the options
     */
    static register(options: ParserOptions): void {
        if ((options.features ?? Features.DEFAULT) & Features.COMPUTE_SHORTHAND) {
            // @ts-ignore
            options.featureList.push(new ComputeShorthandFeature(options));
        }
    }

    /**
     *
     * @param arena
     * @param ast
     * @param options
     * @param _parent
     * @param _context minification context. the memos are shared by the arena, see {@link ArenaMemos}
     */
    run(
        arena: AstArena,
        ast: AstRule | AstAtRule,
        options: PropertyListOptions,
        _parent?: AstNode,
        _context?: {
            [key: string]: any;
        },
    ): AstNode | null {
        if (!(arena.flags[ast] & EnumAstNodeStatus.HasChildren) || arena.firstChild[ast] === 0) {
            return null;
        }

        // the keys, the templates and the computed shorthands of the declarations are shared by the arena, see
        // ArenaMemos
        const memo: DeclarationMemo = (ArenaMemos.of(arena).declarations ??= new DeclarationMemo());
        let doNotSort: boolean = false;
        // the descriptors of a custom function: the `result` descriptors are deduplicated when the declarations are
        // not validated by the parser
        let descriptors: Record<string, ValidationToken[]> | null = null;
        let isFunction: boolean = false;
        // the declarations of a style rule: `all` discards the declarations that precede it, an `!important`
        // declaration discards the declarations that follow it and set the same properties. the declarations of the
        // other at-rules are descriptors (`@font-face`, `@page`). the keyframes are not changed: the `!important`
        // declarations are ignored, `animation-timing-function` has a special meaning in a keyframe
        const styleDeclarations: boolean =
            arena.dataTypes[ast] === EnumToken.RuleNodeType ||
            (arena.dataTypes[ast] === EnumToken.AtRuleNodeType &&
                styleAtRules.has(arena.resolveString(arena.lowerStringId(arena.name[ast]))));

        if (arena.dataTypes[ast] === EnumToken.AtRuleNodeType) {
            switch (arena.resolveString(arena.name[ast])) {
                case "function":
                    doNotSort = true;
                    isFunction = true;
                    descriptors =
                        getSyntaxRule(ValidationSyntaxGroupEnum.AtRules, "@function")?.getPropertyDescriptors() ?? null;
                    break;

                case "mixin":
                    doNotSort = true;
                    break;
            }
        }

        // the children are processed by segments: an at-rule without a block or an `@apply` rule inserts declarations
        // at its position, the declarations are not moved across it
        let child: AstNode = arena.firstChild[ast];

        while (child !== 0) {
            const list: PropertyList = new PropertyList(arena, options, memo, descriptors, styleDeclarations);
            let hasDeclarations: boolean = false;
            // first node of the segment that is not moved into the property list
            let first: AstNode = 0;
            // at-rule without a block that ends the segment
            let boundary: AstNode = 0;
            // the declarations of the segment and their leading comments, in order
            const nodes: AstNode[] = [];

            // the declarations (with their leading comments) are moved into the property list,
            // the rules (with their leading comments) stay in place
            while (child !== 0) {
                let last: AstNode = child;

                if (!doNotSort) {
                    // capture comments with the next node
                    while (arena.nextSibling[last] !== 0 && arena.dataTypes[last] === EnumToken.CommentNodeType) {
                        last = arena.nextSibling[last];
                    }
                }

                const next: AstNode = arena.nextSibling[last];

                // a statement that is not parsed (kept by a visitor or an `invalid` event handler) keeps its position
                if (
                    (arena.dataTypes[last] === EnumToken.AtRuleNodeType &&
                        (!(arena.flags[last] & EnumAstNodeStatus.HasChildren) ||
                            arena.stringEquals(arena.name[last], "apply"))) ||
                    arena.dataTypes[last] === EnumToken.RawNodeTokenType
                ) {
                    boundary = child;
                    child = next;
                    break;
                }

                // https://drafts.csswg.org/css-mixins/#:~:text=The%20value%20of%20the%20result%20descriptor%20is%20always%2016px%20in%20the%20above%20example
                if (doNotSort || arena.dataTypes[last] === EnumToken.DeclarationNodeType) {
                    hasDeclarations = true;

                    for (let node: AstNode = child; node !== next; ) {
                        const nextNode: AstNode = arena.nextSibling[node];

                        arena.detach(node);
                        nodes.push(node);
                        node = nextNode;
                    }
                } else if (first === 0) {
                    first = child;
                }

                child = next;
            }

            if (hasDeclarations) {
                // the declarations overridden by a valid declaration that follows them are removed, from the last to
                // the first: the overridden declarations are not validated
                if (!doNotSort) {
                    list.removeOverridden(nodes);
                }

                for (const node of nodes) {
                    if (node !== 0) {
                        list.addDeclaration(node);
                    }
                }

                // the declarations are inserted before the rules of the segment
                const reference: AstNode = first !== 0 ? first : boundary;

                for (const node of list) {
                    if (reference === 0) {
                        arena.appendChild(ast, node);
                    } else {
                        arena.insertBefore(reference, node);
                    }
                }
            }
        }

        // the deduplicated result keeps the position of the first result: it is moved after the conditional rules
        if (isFunction) {
            moveResult(arena, ast);
        }

        return ast;
    }
}
