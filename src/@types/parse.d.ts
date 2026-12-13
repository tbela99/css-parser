import { SourceFile } from "../parser/source.ts";
import type { Utf8Text } from "../parser/input.ts";
import type { Features } from "../ast/types.ts";

/**
 * property list options
 */
export declare interface PropertyListOptions {
    /**
     * the declarations whose duplicates are kept when {@link Features.REMOVE_DUPLICATE_DECLARATIONS} is enabled
     */
    preserveDeclarations?: string | string[];
    /**
     * the properties whose duplicate declarations are kept (a string or an array of strings). the duplicate declarations
     * are removed with {@link Features.REMOVE_DUPLICATE_DECLARATIONS}
     *
     * @deprecated `true` and `false` are deprecated: use {@link features} with
     * {@link Features.REMOVE_DUPLICATE_DECLARATIONS}. a string or an array of strings is not deprecated
     */
    removeDuplicateDeclarations?: boolean | string | string[];
    /**
     * the features, see {@link Features}: the shorthands are computed with
     * {@link Features.COMPUTE_SHORTHAND}
     */
    features?: Features;
    /**
     * compute shorthand
     * @deprecated use {@link Features.COMPUTE_SHORTHAND}
     */
    computeShorthand?: boolean;
    /**
     * the declarations are minified: the values that are the equivalent values of another token type are replaced
     * when they are not longer (`opacity: 50%` is `opacity: .5`)
     */
    minify?: boolean;
}

/**
 * parse info
 */
export declare interface ParseInfo {
    /**
     * the code units of the css, read by the tokenizer: the bytes of an ascii or utf-8 css (see {@link utf8}), the
     * utf-16 code units otherwise
     */
    codes: Uint8Array | Uint16Array;

    /**
     * the number of code units: the length of a typed array is a getter
     */
    length: number;

    /**
     * the code units are the utf-8 bytes of a css that is not ascii (the text of the css), null otherwise: the
     * offsets of the tokens are byte offsets
     */
    utf8: Utf8Text | null;

    /**
     * Source file
     * @ignore
     */
    source: SourceFile;

    /**
     * last token position
     */
    position: number;

    /**
     * current parsing position
     */
    currentPosition: number;

    /**
     * offset
     */
    offset: number;

    /**
     * tokenizing time
     */
    time: number;
}
