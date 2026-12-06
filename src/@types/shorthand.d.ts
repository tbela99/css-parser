import { EnumToken } from "../ast/types.ts";

/**
 * shorthand property type
 */
export interface PropertyType {
    /**
     * shorthand name
     */
    shorthand: string;
}

/**
 * single property
 */
export interface SinglePropertyType {
    /**
     * keyof shorthand property type
     */
    typ: keyof EnumToken;
    /**
     * value
     */
    val: string | number;
}

/**
 * shorthand property map
 */
export interface SinglePropertyTypeMapping {
    /**
     * shorthand pattern
     */
    pattern?: string[][];
    /**
     * shorthand mappings
     */
    mapping?: Record<string, SinglePropertyType>;
    /**
     * the lengths whose unit is a key are converted to the token type of the value: `{"px": {"typ": "Number"}}`,
     * `stroke-width: 2px` is `stroke-width: 2`
     */
    units?: Record<
        string,
        {
            /**
             * the token type the length is converted to, by name (see {@link EnumToken}): `Number`
             */
            typ: keyof typeof EnumToken;
        }
    >;
}
/**
 * shorthand configuration
 */
export interface ShorthandPropertyType {
    /**
     * shorthand name
     */
    shorthand: string;
    /**
     * mapped shorthand property
     */
    map?: string;
    /**
     * property names
     */
    properties: string[];
    /**
     * property types
     */
    types: string[];
    /**
     * allow multiple values
     */
    multiple: boolean;
    /**
     * values separator
     */
    separator: {
        /**
         * token type
         */
        typ: keyof EnumToken;
        /**
         * token value
         */
        val: string;
    };
    /**
     * value separator
     */
    valueSeparator?: {
        /**
         * token type
         */
        typ: keyof EnumToken;
        /**
         * token value
         */
        val: string;
    };
    /**
     * keywords
     */
    keywords: string[];
    /**
     * the keywords that precede a value and are a part of it: the value of a property is the keyword and the value
     * that follows it. `auto` in `contain-intrinsic-size: auto 100px none` (`contain-intrinsic-width: auto 100px;
     * contain-intrinsic-height: none`)
     */
    modifiers?: string[];
}

/**
 * shorthand property set. a set of identical properties such as `margin`
 */
export interface PropertySetType {
    /**
     * shorthand property definition
     */
    [key: string]: PropertyType | ShorthandPropertyType;
}

/**
 * mapped shorthand property. a set of different properties such as `font`
 */
export interface PropertyMapType {
    /**
     * default values
     */
    default: string[];
    /**
     * property types
     */
    types: string[];
    /**
     * keywords
     */
    keywords: string[];
    /**
     * required
     */
    required?: boolean;
    /**
     * the value is rendered when it is the initial value: the syntax of the shorthand requires it
     * (`scroll-timeline: none x` is not `scroll-timeline: x`)
     */
    keepDefault?: boolean;
    /**
     * the value of an omitted value is the value of this longhand when it is a custom identifier, the initial value
     * otherwise (`grid-area: a / b` is `grid-area: a / b / a / b`)
     */
    implied?: string;
    /**
     * the value of an omitted value is the modifier of the `implied` longhand followed by this value when the value of
     * the `implied` longhand starts with a modifier (`animation-range: entry 10%` is `animation-range: entry 10% entry
     * 100%`), the initial value otherwise
     */
    impliedValue?: string;
    /**
     * the keywords that precede a value and are a part of it: the value is a modifier followed by an optional value of
     * the types of the property (`entry 10%` in `animation-range: entry 10% exit`)
     */
    modifiers?: string[];
    /**
     * the keywords that a value of a longhand declaration contains to be merged into the shorthand: the browsers add
     * `fill` to the slice of `-webkit-mask-box-image` (`-webkit-mask-box-image: url(a.png) 30` is
     * `-webkit-mask-box-image-slice: 30 fill`), the browsers that do not implement `font-synthesis-position` ignore a
     * value of `font-synthesis` that contains `position`
     */
    requires?: string[];
    /**
     * the longhand is reset by the shorthand, its values are not values of the shorthand: the longhands are merged when
     * it is its initial value (`font` resets `font-variant-ligatures`)
     */
    reset?: boolean;
    /**
     * the keywords that are the whole value of the shorthand: `none` in `font-variant: none`
     */
    exclusive?: string[];
    /**
     * the keyword of the value in the shorthand: the keyword sets the first keyword of the longhand, the longhand is
     * its default value when the keyword is omitted (`font-synthesis: weight` is `font-synthesis-weight: auto;
     * font-synthesis-style: none`)
     */
    flag?: string;
    /**
     * the value precedes the value of this longhand: it is not matched once the value of this longhand is matched
     * (`offset-position` precedes `offset-path`, `font-weight` precedes `font-size`)
     */
    before?: string;
    /**
     * the value follows the value of this longhand: it is matched once the value of this longhand is matched, and the
     * value of this longhand is written when it is written (`offset-distance` follows `offset-path`)
     */
    after?: string;
    /**
     * the value is a value of the last item of a list (`background-color`)
     */
    final?: boolean;
    /**
     * the values are the values of the sides: the values that repeat the other sides are omitted (`30 30 30 30` is
     * `30`). the keywords of the list are not sides (`fill`)
     */
    box?: boolean | string[];
    /**
     * allow multiple values
     */
    multiple?: boolean;
    /**
     * property has a prefix
     */
    prefix?: {
        /**
         * token type
         */
        typ: keyof EnumToken;
        /**
         * token value
         */
        val: string;
    };
    /**
     * previous property
     */
    previous?: string;
    /**
     * separator
     */
    separator?: {
        /**
         * token type
         */
        typ: keyof EnumToken;
    };
    /**
     * property constraints
     */
    constraints?: {
        /**
         * property constraints
         */
        [key: string]: {
            /**
             * property constraints
             */
            [key: string]: any;
        };
    };
    /**
     * values mapping
     */
    mapping?: Record<string, string>;
}

/**
 * mapped shorthand definition
 */
export interface ShorthandMapType {
    /**
     * shorthand name
     */
    shorthand: string;
    /**
     * shorthand pattern
     */
    pattern: string;
    /**
     * shorthand keywords
     */
    keywords: string[];
    /**
     * default values
     */
    default: string[];
    /**
     * values mapping
     */
    mapping?: Record<string, string>;
    /**
     * allow multiple values
     */
    multiple?: boolean;
    /**
     * shorthand values separator
     */
    separator?: {
        /**
         * token type
         */
        typ: keyof EnumToken;
        /**
         * token value
         */
        val?: string;
    };
    /**
     * shorthand property sets
     */
    set?: Record<string, string[]>;

    /**
     * the longhand whose number of items is the number of items of a list: the first longhand of the pattern by
     * default
     */
    coordinator?: string;

    /**
     * the start and the end lines of a grid placement: an end line `span 1` is `auto`
     */
    spans?: [string, string][];

    /**
     * shorthand properties
     */
    properties: {
        /**
         * shorthand properties
         */
        [property: string]: PropertyMapType;
    };
}

/**
 * shorthand properties
 */
export interface ShorthandProperties {
    /**
     * parent shorthand: `grid-row-start` is merged into `grid-area`
     */
    map?: string;
    /**
     * property types
     */
    types: EnumToken[];
    /**
     * default values
     */
    default: string[];
    /**
     * keywords
     */
    keywords: string[];
    /**
     * required
     */
    required?: boolean;
    /**
     * the value is rendered when it is the initial value: the syntax of the shorthand requires it
     * (`scroll-timeline: none x` is not `scroll-timeline: x`)
     */
    keepDefault?: boolean;
    /**
     * the value of an omitted value is the value of this longhand when it is a custom identifier, the initial value
     * otherwise (`grid-area: a / b` is `grid-area: a / b / a / b`)
     */
    implied?: string;
    /**
     * the value of an omitted value is the modifier of the `implied` longhand followed by this value when the value of
     * the `implied` longhand starts with a modifier (`animation-range: entry 10%` is `animation-range: entry 10% entry
     * 100%`), the initial value otherwise
     */
    impliedValue?: string;
    /**
     * the keywords that precede a value and are a part of it: the value is a modifier followed by an optional value of
     * the types of the property (`entry 10%` in `animation-range: entry 10% exit`)
     */
    modifiers?: string[];
    /**
     * the keywords that a value of a longhand declaration contains to be merged into the shorthand: the browsers add
     * `fill` to the slice of `-webkit-mask-box-image` (`-webkit-mask-box-image: url(a.png) 30` is
     * `-webkit-mask-box-image-slice: 30 fill`), the browsers that do not implement `font-synthesis-position` ignore a
     * value of `font-synthesis` that contains `position`
     */
    requires?: string[];
    /**
     * the longhand is reset by the shorthand, its values are not values of the shorthand: the longhands are merged when
     * it is its initial value (`font` resets `font-variant-ligatures`)
     */
    reset?: boolean;
    /**
     * the keywords that are the whole value of the shorthand: `none` in `font-variant: none`
     */
    exclusive?: string[];
    /**
     * the keyword of the value in the shorthand: the keyword sets the first keyword of the longhand, the longhand is
     * its default value when the keyword is omitted (`font-synthesis: weight` is `font-synthesis-weight: auto;
     * font-synthesis-style: none`)
     */
    flag?: string;
    /**
     * the value precedes the value of this longhand: it is not matched once the value of this longhand is matched
     * (`offset-position` precedes `offset-path`, `font-weight` precedes `font-size`)
     */
    before?: string;
    /**
     * the value follows the value of this longhand: it is matched once the value of this longhand is matched, and the
     * value of this longhand is written when it is written (`offset-distance` follows `offset-path`)
     */
    after?: string;
    /**
     * the value is a value of the last item of a list (`background-color`)
     */
    final?: boolean;
    /**
     * the values are the values of the sides: the values that repeat the other sides are omitted (`30 30 30 30` is
     * `30`). the keywords of the list are not sides (`fill`)
     */
    box?: boolean | string[];
    /**
     * allow multiple values
     */
    multiple?: boolean;
    /**
     * propery constraints
     */
    constraints?: Array<any>;
    /**
     * values mapping
     */
    mapping?: {
        /**
         * values mapping
         */
        [key: string]: any;
    };
    /**
     * property validation
     */
    validation?: {
        /**
         * property validation
         */
        [key: string]: any;
    };
    /**
     * property has a prefix
     */
    prefix?: string;
}

/**
 * shorthand definition
 */
export interface ShorthandDef {
    /**
     * shorthand name
     */
    shorthand: string;
    /**
     * parent shorthand: `grid-row` is merged into `grid-area`
     */
    map?: string;
    /**
     * shorthand pattern
     */
    pattern: string;
    /**
     * shorthand keywords
     */
    keywords: string;
    /**
     * default values
     */
    defaults: string[];
    /**
     * allow multiple values
     */
    multiple?: boolean;
    /**
     * values separator
     */
    separator?: string;
}

/**
 * shorthand type
 */
export interface ShorthandType {
    /**
     * shorthand name
     */
    shorthand: string;
    /**
     * shorthand properties
     */
    properties: ShorthandProperties;
}
