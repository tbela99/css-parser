import type { AstNode } from "./ast.d.ts";
import type { Token } from "./token.d.ts";
import type { ValidationOptions } from "./index.d.ts";
import { MediaFeatureType, ValidationSyntaxGroupEnum } from "../validation/parser/typedef.ts";
import type { ValidationToken } from "../validation/parser/types.d.ts";
import type { ValidationContext } from "../validation/types.d.ts";

/**
 * Validation syntax
 * @internal
 */
export declare interface ValidationSyntaxNode {
    /**
     * webref syntax
     */
    syntax: string;
    /**
     * name of the standard property whose syntax is used: the vendor prefixed legacy name aliases of webref
     * (`-webkit-align-content` is an alias of `align-content`). an alias has no other key
     */
    alias?: string;
    /**
     * validation tokens
     */
    ast?: ValidationToken[];
    /**
     * descriptors
     */
    descriptors?: Record<string, string>;
}

/**
 * Validation selector options
 * @internal
 */
export interface ValidationSelectorOptions extends ValidationOptions {
    /**
     * nested selector
     */
    nestedSelector?: boolean;
}

/**
 * Validation media feature
 * @internal
 */
export declare interface ValidationMediaFeature {
    /**
     * media feature type
     */
    type: MediaFeatureType;
    /**
     * media feature status
     */
    status?: string;
    /**
     * media feature category
     */
    category: string;
    /**
     * media feature values
     */
    values?: Array<string> | Array<number>;
    /**
     * the range of the value of a numeric media feature, the bounds are included. `max` is optional: there is no upper
     * bound. the bounds of a length are in `px`, the bounds of a resolution are in `dppx`.
     *
     * the range applies to a value the feature is equal to: `(horizontal-viewport-segments: 0)` is invalid with
     * `{"min": 1}`. the value a feature is compared to is not restricted: `(horizontal-viewport-segments > 0)` is valid
     */
    range?: MediaFeatureRange;
}

/**
 * the range of the value of a numeric media feature, see {@link ValidationMediaFeature.range}
 * @internal
 */
export declare interface MediaFeatureRange {
    /**
     * the minimum value, included
     */
    min: number;
    /**
     * the maximum value, included
     */
    max?: number;
}

/**
 * Validation configuration
 * @internal
 */
export declare type ValidationConfiguration = Record<
    ValidationSyntaxGroupEnum,
    ValidationSyntaxNode | Record<string, string[]> | Record<string, ValidationMediaFeature>
>;

/**
 * an entry of the trace of a validation, see `Features.TRACE_VALIDATION` and `arena.getTrace()`: a syntax that matched
 * tokens of a declaration value
 */
export interface ValidationTraceEntry {
    /**
     * the syntax: `<'border'>` for a property, `<color>` or `<line-width>` for a type, `<rgb()>` for a function
     */
    syntax: string;
    /**
     * the depth of the syntax: 0 for the syntax of the declaration, 1 for the syntaxes it contains, ...
     */
    depth: number;
    /**
     * the first token matched by the syntax
     */
    start: Token;
    /**
     * the last token matched by the syntax: the arguments of a function token are matched with it
     */
    end: Token;
}

/**
 * Validation result
 * @internal
 */
export interface ValidationResult {
    /**
     * validation result
     */
    valid: boolean;
    /**
     * node
     */
    node: AstNode | Token | null;
    /**
     * syntax
     */
    syntax: ValidationToken | string | null;
    /**
     * error
     */
    error: string;
    /**
     * cycle
     */
    cycle?: boolean;
}

/**
 * Validation syntax result
 * @internal
 */
export interface ValidationSyntaxResult extends ValidationResult {
    /**
     * syntax
     */
    syntax: ValidationToken | string | null;
    /**
     * context
     */
    context: ValidationContext | Token[];
}
