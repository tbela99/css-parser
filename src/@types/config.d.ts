// generated from config.json at https://app.quicktype.io/?l=ts
import type { SinglePropertyTypeMapping } from "./index.d.ts";
/**
 * the configuration of the shorthands (`config.json`)
 * @private
 */
export declare interface PropertiesConfig {
    /**
     * shorthand property minification rules
     */
    properties: PropertiesConfigProperties;
    /**
     * shorthand property minification rules
     */
    map: Map;
    /**
     * single property minification rules
     */
    property: Record<string, SinglePropertyTypeMapping>;
    /**
     * the properties that set or reset a longhand of a group of declarations, by group
     */
    overrides: Record<string, string[]>;
    /**
     * the shorthands closed by a property, by property: the shorthand resets the property without setting it
     * (`border-image` closes `border`). a closed shorthand is not constructed from the longhands that follow the
     * property
     */
    resets: Record<string, string[]>;
    /**
     * the longhands set by a standard shorthand, expanded recursively, by shorthand. the longhands that are only reset,
     * the legacy aliases and the vendor prefixed properties are not included
     */
    longhands: Record<string, string[]>;
    /**
     * the shorthands of a width, a style and a color (`border-top`, `outline`), with the properties that set their
     * style: `none` is minified into `0`
     */
    zero: Record<string, string[]>;
}

/**
 * the shorthands whose longhands have different types, and their longhands, by property name
 * @private
 */
export interface Map {
    /**
     * configuration of `border`
     */
    border: Border;
    /**
     * configuration of `border-color`
     */
    "border-color": BackgroundPositionClass;
    /**
     * configuration of `border-style`
     */
    "border-style": BackgroundPositionClass;
    /**
     * configuration of `border-width`
     */
    "border-width": BackgroundPositionClass;
    /**
     * configuration of `outline`
     */
    outline: Outline;
    /**
     * configuration of `outline-color`
     */
    "outline-color": BackgroundPositionClass;
    /**
     * configuration of `outline-style`
     */
    "outline-style": BackgroundPositionClass;
    /**
     * configuration of `outline-width`
     */
    "outline-width": BackgroundPositionClass;
    /**
     * configuration of `font`
     */
    font: Font;
    /**
     * configuration of `font-weight`
     */
    "font-weight": BackgroundPositionClass;
    /**
     * configuration of `font-style`
     */
    "font-style": BackgroundPositionClass;
    /**
     * configuration of `font-size`
     */
    "font-size": BackgroundPositionClass;
    /**
     * configuration of `line-height`
     */
    "line-height": BackgroundPositionClass;
    /**
     * configuration of `font-stretch`
     */
    "font-stretch": BackgroundPositionClass;
    /**
     * configuration of `font-variant`
     */
    "font-variant": BackgroundPositionClass;
    /**
     * configuration of `font-family`
     */
    "font-family": BackgroundPositionClass;
    /**
     * configuration of `background`
     */
    background: Background;
    /**
     * configuration of `background-repeat`
     */
    "background-repeat": BackgroundPositionClass;
    /**
     * configuration of `background-color`
     */
    "background-color": BackgroundPositionClass;
    /**
     * configuration of `background-image`
     */
    "background-image": BackgroundPositionClass;
    /**
     * configuration of `background-attachment`
     */
    "background-attachment": BackgroundPositionClass;
    /**
     * configuration of `background-clip`
     */
    "background-clip": BackgroundPositionClass;
    /**
     * configuration of `background-origin`
     */
    "background-origin": BackgroundPositionClass;
    /**
     * configuration of `background-position`
     */
    "background-position": BackgroundPositionClass;
    /**
     * configuration of `background-size`
     */
    "background-size": BackgroundPositionClass;
}

/**
 * configuration of `background`
 * @private
 */
export interface Background {
    /**
     * name of the shorthand
     */
    shorthand: string;
    /**
     * the longhands, in the order of their values, separated by a space
     */
    pattern: string;
    /**
     * the keywords accepted in addition to the types
     */
    keywords: string[];
    /**
     * the initial values
     */
    default: any[];
    /**
     * the value is a list
     */
    multiple: boolean;
    /**
     * the separator of the list
     */
    separator: Separator;
    /**
     * the longhands
     */
    properties: BackgroundProperties;
}

/**
 * the longhands of `background`
 * @private
 */
export interface BackgroundProperties {
    /**
     * configuration of `background-repeat`
     */
    "background-repeat": BackgroundRepeat;
    /**
     * configuration of `background-color`
     */
    "background-color": PurpleBackgroundAttachment;
    /**
     * configuration of `background-image`
     */
    "background-image": PurpleBackgroundAttachment;
    /**
     * configuration of `background-attachment`
     */
    "background-attachment": PurpleBackgroundAttachment;
    /**
     * configuration of `background-clip`
     */
    "background-clip": PurpleBackgroundAttachment;
    /**
     * configuration of `background-origin`
     */
    "background-origin": PurpleBackgroundAttachment;
    /**
     * configuration of `background-position`
     */
    "background-position": BackgroundPosition;
    /**
     * configuration of `background-size`
     */
    "background-size": BackgroundSize;
}

/**
 * configuration of a longhand
 * @private
 */
export interface PurpleBackgroundAttachment {
    /**
     * the types of the values, the token types without the `TokenType` suffix
     */
    types: string[];
    /**
     * the initial values
     */
    default: string[];
    /**
     * the keywords accepted in addition to the types
     */
    keywords: string[];
    /**
     * the value is required in the shorthand
     */
    required?: boolean;
    /**
     * the values replaced by a shorter one
     */
    mapping?: BackgroundAttachmentMapping;
}

/**
 * the percentages of the keywords of `font-stretch`
 * @private
 */
export interface BackgroundAttachmentMapping {
    /**
     * value of `ultra-condensed`
     */
    "ultra-condensed": string;
    /**
     * value of `extra-condensed`
     */
    "extra-condensed": string;
    /**
     * value of `condensed`
     */
    condensed: string;
    /**
     * value of `semi-condensed`
     */
    "semi-condensed": string;
    /**
     * value of `normal`
     */
    normal: string;
    /**
     * value of `semi-expanded`
     */
    "semi-expanded": string;
    /**
     * value of `expanded`
     */
    expanded: string;
    /**
     * value of `extra-expanded`
     */
    "extra-expanded": string;
    /**
     * value of `ultra-expanded`
     */
    "ultra-expanded": string;
}

/**
 * configuration of `background-position`
 * @private
 */
export interface BackgroundPosition {
    /**
     * the value is a list
     */
    multiple: boolean;
    /**
     * the types of the values, the token types without the `TokenType` suffix
     */
    types: string[];
    /**
     * the initial values
     */
    default: string[];
    /**
     * the keywords accepted in addition to the types
     */
    keywords: string[];
    /**
     * the values replaced by a shorter one
     */
    mapping: BackgroundPositionMapping;
    /**
     * the constraints of the values
     */
    constraints: BackgroundPositionConstraints;
}

/**
 * constraints of the values of `background-position`
 * @private
 */
export interface BackgroundPositionConstraints {
    /**
     * constraints of the replaced values
     */
    mapping: ConstraintsMapping;
}

/**
 * constraints of the replaced values
 * @private
 */
export interface ConstraintsMapping {
    /**
     * largest number of values replaced one by one
     */
    max: number;
}

/**
 * the percentages of the keywords of `background-position`
 * @private
 */
export interface BackgroundPositionMapping {
    /**
     * value of `left`
     */
    left: string;
    /**
     * value of `top`
     */
    top: string;
    /**
     * value of `center`
     */
    center: string;
    /**
     * value of `bottom`
     */
    bottom: string;
    /**
     * value of `right`
     */
    right: string;
}

/**
 * configuration of `background-repeat`
 * @private
 */
export interface BackgroundRepeat {
    /**
     * the types of the values, the token types without the `TokenType` suffix
     */
    types: any[];
    /**
     * the initial values
     */
    default: string[];
    /**
     * the value is a list
     */
    multiple: boolean;
    /**
     * the keywords accepted in addition to the types
     */
    keywords: string[];
    /**
     * the values replaced by a shorter one
     */
    mapping: BackgroundRepeatMapping;
}

/**
 * the short form of the values of `background-repeat`
 * @private
 */
export interface BackgroundRepeatMapping {
    /**
     * value of `repeat no-repeat`
     */
    "repeat no-repeat": string;
    /**
     * value of `no-repeat repeat`
     */
    "no-repeat repeat": string;
    /**
     * value of `repeat repeat`
     */
    "repeat repeat": string;
    /**
     * value of `space space`
     */
    "space space": string;
    /**
     * value of `round round`
     */
    "round round": string;
    /**
     * value of `no-repeat no-repeat`
     */
    "no-repeat no-repeat": string;
}

/**
 * configuration of `background-size`
 * @private
 */
export interface BackgroundSize {
    /**
     * the value is a list
     */
    multiple: boolean;
    /**
     * the longhand that precedes the value in the shorthand
     */
    previous: string;
    /**
     * the token that precedes the value in the shorthand
     */
    prefix: Prefix;
    /**
     * the types of the values, the token types without the `TokenType` suffix
     */
    types: string[];
    /**
     * the initial values
     */
    default: string[];
    /**
     * the keywords accepted in addition to the types
     */
    keywords: string[];
    /**
     * the values replaced by a shorter one
     */
    mapping: BackgroundSizeMapping;
}

/**
 * the short form of the values of `background-size`
 * @private
 */
export interface BackgroundSizeMapping {
    /**
     * value of `auto auto`
     */
    "auto auto": string;
}

/**
 * the token that precedes a value in the shorthand: `/`
 * @private
 */
export interface Prefix {
    /**
     * token type
     */
    typ: string;
    /**
     * token value
     */
    val: string;
}

/**
 * the token that separates the values of a list: `,`
 * @private
 */
export interface Separator {
    /**
     * token type
     */
    typ: string;
}

/**
 * a longhand
 * @private
 */
export interface BackgroundPositionClass {
    /**
     * name of the shorthand
     */
    shorthand: string;
}

/**
 * configuration of `border`
 * @private
 */
export interface Border {
    /**
     * name of the shorthand
     */
    shorthand: string;
    /**
     * the longhands, in the order of their values, separated by a space
     */
    pattern: string;
    /**
     * the keywords accepted in addition to the types
     */
    keywords: string[];
    /**
     * the initial values
     */
    default: string[];
    /**
     * the longhands
     */
    properties: BorderProperties;
}

/**
 * the properties set by `border`
 * @private
 */
export interface BorderProperties {
    /**
     * configuration of `border-color`
     */
    "border-color": BorderColorClass;
    /**
     * configuration of `border-style`
     */
    "border-style": BorderColorClass;
    /**
     * configuration of `border-width`
     */
    "border-width": BorderColorClass;
}

/**
 * a property that has no configuration
 * @private
 */
export interface BorderColorClass {}

/**
 * configuration of `font`
 * @private
 */
export interface Font {
    /**
     * name of the shorthand
     */
    shorthand: string;
    /**
     * the longhands, in the order of their values, separated by a space
     */
    pattern: string;
    /**
     * the keywords accepted in addition to the types
     */
    keywords: string[];
    /**
     * the initial values
     */
    default: any[];
    /**
     * the longhands
     */
    properties: FontProperties;
}

/**
 * the longhands of `font`
 * @private
 */
export interface FontProperties {
    /**
     * configuration of `font-weight`
     */
    "font-weight": FontWeight;
    /**
     * configuration of `font-style`
     */
    "font-style": PurpleBackgroundAttachment;
    /**
     * configuration of `font-size`
     */
    "font-size": PurpleBackgroundAttachment;
    /**
     * configuration of `line-height`
     */
    "line-height": LineHeight;
    /**
     * configuration of `font-stretch`
     */
    "font-stretch": PurpleBackgroundAttachment;
    /**
     * configuration of `font-variant`
     */
    "font-variant": PurpleBackgroundAttachment;
    /**
     * configuration of `font-family`
     */
    "font-family": FontFamily;
}

/**
 * configuration of `font-family`
 * @private
 */
export interface FontFamily {
    /**
     * the types of the values, the token types without the `TokenType` suffix
     */
    types: string[];
    /**
     * the initial values
     */
    default: any[];
    /**
     * the keywords accepted in addition to the types
     */
    keywords: string[];
    /**
     * the value is required in the shorthand
     */
    required: boolean;
    /**
     * the value is a list
     */
    multiple: boolean;
    /**
     * the separator of the list
     */
    separator: Separator;
}

/**
 * configuration of `font-weight`
 * @private
 */
export interface FontWeight {
    /**
     * the types of the values, the token types without the `TokenType` suffix
     */
    types: string[];
    /**
     * the initial values
     */
    default: string[];
    /**
     * the keywords accepted in addition to the types
     */
    keywords: string[];
    /**
     * the constraints of the values
     */
    constraints: FontWeightConstraints;
    /**
     * the values replaced by a shorter one
     */
    mapping: FontWeightMapping;
}

/**
 * constraints of the values of `font-weight`
 * @private
 */
export interface FontWeightConstraints {
    /**
     * range of the numbers
     */
    value: Value;
}

/**
 * range of a value
 * @private
 */
export interface Value {
    /**
     * smallest value
     */
    min: string;
    /**
     * largest value
     */
    max: string;
}

/**
 * the numbers of the keywords of `font-weight`
 * @private
 */
export interface FontWeightMapping {
    /**
     * value of `thin`
     */
    thin: string;
    /**
     * value of `hairline`
     */
    hairline: string;
    /**
     * value of `extra light`
     */
    "extra light": string;
    /**
     * value of `ultra light`
     */
    "ultra light": string;
    /**
     * value of `light`
     */
    light: string;
    /**
     * value of `normal`
     */
    normal: string;
    /**
     * value of `regular`
     */
    regular: string;
    /**
     * value of `medium`
     */
    medium: string;
    /**
     * value of `semi bold`
     */
    "semi bold": string;
    /**
     * value of `demi bold`
     */
    "demi bold": string;
    /**
     * value of `bold`
     */
    bold: string;
    /**
     * value of `extra bold`
     */
    "extra bold": string;
    /**
     * value of `ultra bold`
     */
    "ultra bold": string;
    /**
     * value of `black`
     */
    black: string;
    /**
     * value of `heavy`
     */
    heavy: string;
    /**
     * value of `extra black`
     */
    "extra black": string;
    /**
     * value of `ultra black`
     */
    "ultra black": string;
}

/**
 * configuration of `line-height`
 * @private
 */
export interface LineHeight {
    /**
     * the types of the values, the token types without the `TokenType` suffix
     */
    types: string[];
    /**
     * the initial values
     */
    default: string[];
    /**
     * the keywords accepted in addition to the types
     */
    keywords: string[];
    /**
     * the longhand that precedes the value in the shorthand
     */
    previous: string;
    /**
     * the token that precedes the value in the shorthand
     */
    prefix: Prefix;
}

/**
 * configuration of `outline`
 * @private
 */
export interface Outline {
    /**
     * name of the shorthand
     */
    shorthand: string;
    /**
     * the longhands, in the order of their values, separated by a space
     */
    pattern: string;
    /**
     * the keywords accepted in addition to the types
     */
    keywords: string[];
    /**
     * the initial values
     */
    default: string[];
    /**
     * the longhands
     */
    properties: OutlineProperties;
}

/**
 * the longhands of `outline`
 * @private
 */
export interface OutlineProperties {
    /**
     * configuration of `outline-color`
     */
    "outline-color": PurpleBackgroundAttachment;
    /**
     * configuration of `outline-style`
     */
    "outline-style": PurpleBackgroundAttachment;
    /**
     * configuration of `outline-width`
     */
    "outline-width": PurpleBackgroundAttachment;
}

/**
 * the shorthands whose longhands have the same type, and their longhands, by property name
 * @private
 */
export interface PropertiesConfigProperties {
    /**
     * configuration of `inset`
     */
    inset: BorderRadius;
    /**
     * configuration of `top`
     */
    top: BackgroundPositionClass;
    /**
     * configuration of `right`
     */
    right: BackgroundPositionClass;
    /**
     * configuration of `bottom`
     */
    bottom: BackgroundPositionClass;
    /**
     * configuration of `left`
     */
    left: BackgroundPositionClass;
    /**
     * configuration of `margin`
     */
    margin: BorderRadius;
    /**
     * configuration of `margin-top`
     */
    "margin-top": BackgroundPositionClass;
    /**
     * configuration of `margin-right`
     */
    "margin-right": BackgroundPositionClass;
    /**
     * configuration of `margin-bottom`
     */
    "margin-bottom": BackgroundPositionClass;
    /**
     * configuration of `margin-left`
     */
    "margin-left": BackgroundPositionClass;
    /**
     * configuration of `padding`
     */
    padding: BorderColor;
    /**
     * configuration of `padding-top`
     */
    "padding-top": BackgroundPositionClass;
    /**
     * configuration of `padding-right`
     */
    "padding-right": BackgroundPositionClass;
    /**
     * configuration of `padding-bottom`
     */
    "padding-bottom": BackgroundPositionClass;
    /**
     * configuration of `padding-left`
     */
    "padding-left": BackgroundPositionClass;
    /**
     * configuration of `border-radius`
     */
    "border-radius": BorderRadius;
    /**
     * configuration of `border-top-left-radius`
     */
    "border-top-left-radius": BackgroundPositionClass;
    /**
     * configuration of `border-top-right-radius`
     */
    "border-top-right-radius": BackgroundPositionClass;
    /**
     * configuration of `border-bottom-right-radius`
     */
    "border-bottom-right-radius": BackgroundPositionClass;
    /**
     * configuration of `border-bottom-left-radius`
     */
    "border-bottom-left-radius": BackgroundPositionClass;
    /**
     * configuration of `border-width`
     */
    "border-width": BorderColor;
    /**
     * configuration of `border-top-width`
     */
    "border-top-width": BackgroundPositionClass;
    /**
     * configuration of `border-right-width`
     */
    "border-right-width": BackgroundPositionClass;
    /**
     * configuration of `border-bottom-width`
     */
    "border-bottom-width": BackgroundPositionClass;
    /**
     * configuration of `border-left-width`
     */
    "border-left-width": BackgroundPositionClass;
    /**
     * configuration of `border-style`
     */
    "border-style": BorderColor;
    /**
     * configuration of `border-top-style`
     */
    "border-top-style": BackgroundPositionClass;
    /**
     * configuration of `border-right-style`
     */
    "border-right-style": BackgroundPositionClass;
    /**
     * configuration of `border-bottom-style`
     */
    "border-bottom-style": BackgroundPositionClass;
    /**
     * configuration of `border-left-style`
     */
    "border-left-style": BackgroundPositionClass;
    /**
     * configuration of `border-color`
     */
    "border-color": BorderColor;
    /**
     * configuration of `border-top-color`
     */
    "border-top-color": BackgroundPositionClass;
    /**
     * configuration of `border-right-color`
     */
    "border-right-color": BackgroundPositionClass;
    /**
     * configuration of `border-bottom-color`
     */
    "border-bottom-color": BackgroundPositionClass;
    /**
     * configuration of `border-left-color`
     */
    "border-left-color": BackgroundPositionClass;
}

/**
 * configuration of a shorthand of the four sides
 * @private
 */
export interface BorderColor {
    /**
     * name of the shorthand
     */
    shorthand: string;
    /**
     * the shorthand that contains this shorthand
     */
    map?: string;
    /**
     * the longhands
     */
    properties: string[];
    /**
     * the types of the values, the token types without the `TokenType` suffix
     */
    types: string[];
    /**
     * the keywords accepted in addition to the types
     */
    keywords: string[];
}

/**
 * configuration of a shorthand of the four sides or the four corners
 * @private
 */
export interface BorderRadius {
    /**
     * name of the shorthand
     */
    shorthand: string;
    /**
     * the longhands
     */
    properties: string[];
    /**
     * the types of the values, the token types without the `TokenType` suffix
     */
    types: string[];
    /**
     * the value is a list
     */
    multiple: boolean;
    /**
     * the separator of the list
     */
    separator: null | string;
    /**
     * the keywords accepted in addition to the types
     */
    keywords: string[];
}
