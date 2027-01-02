/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { TokenField } from '../../ast/arena.js';
import { ParseMode, EnumToken, EnumAstNodeStatus } from '../../ast/types.js';
import { parseMode } from '../feature-options.js';
import { isFunctionType } from '../../syntax/constants.js';
import { getMFInfo } from '../../validation/match.js';
import { MediaFeatureType } from '../../validation/parser/typedef.js';
import { eqToken } from './eq.js';

/**
 * the conditions of the at-rules are minified once they are parsed. the functions are shared by `@media`, `@container`,
 * `@supports`, `@when`, `@else` and `@import`. the conditions that contain a comment are kept as they are written.
 */
/**
 * the operator of the negated comparison: `not (width <= 1024px)` is `(width > 1024px)`
 */
const negatedOperators = new Map([
    [EnumToken.LtTokenType, EnumToken.GteTokenType],
    [EnumToken.LteTokenType, EnumToken.GtTokenType],
    [EnumToken.GtTokenType, EnumToken.LteTokenType],
    [EnumToken.GteTokenType, EnumToken.LtTokenType],
]);
/**
 * the types of the media features that are compared with `<`, `<=`, `>` and `>=`
 */
const rangeTypes = new Set([
    MediaFeatureType.LengthType,
    MediaFeatureType.RatioType,
    MediaFeatureType.ResolutionType,
    MediaFeatureType.IntergerType,
    MediaFeatureType.NumberType,
]);
/**
 * the features that are false when they have this value: `not (hover: none)` is `(hover)`
 */
const falseValues = new Map([
    ["hover", "none"],
    ["any-hover", "none"],
    ["pointer", "none"],
    ["any-pointer", "none"],
    ["prefers-reduced-motion", "no-preference"],
]);
/**
 * minify the list of conditions of an at-rule, in fast mode too:
 * - `not (width <= 1024px)` is `(width > 1024px)`, `not (orientation: portrait)` is `(orientation: landscape)`
 * - `not (not (color))`, `((color))`, `(color) and (color)` are `(color)`
 * - `(width >= 400px) and (width <= 700px)` is `(400px <= width <= 700px)`
 * - `all and (color)` is `(color)`
 * @param arena
 * @param atRuleName lowercase name of the at-rule
 * @param stream the parsed tokens of the prelude, updated in place
 * @param options
 */
function minifyConditionList(arena, atRuleName, stream, options) {
    if (!options.minify && parseMode(options) !== ParseMode.FAST) {
        return;
    }
    const result = [];
    let comma = 0;
    let never = null;
    let start = 0;
    for (let i = 0; i <= stream.length; i++) {
        if (i < stream.length && arena.dataTypes[stream[i]] !== EnumToken.CommaTokenType) {
            continue;
        }
        let part = start === 0 && i === stream.length ? stream.slice() : stream.slice(start, i);
        part =
            atRuleName === "media"
                ? minifyMediaQuery(arena, part)
                : atRuleName === "container"
                    ? minifyContainerCondition(arena, part)
                    : unwrapCondition(arena, minifyCondition(arena, part));
        // `not all` does not match: `not all, (color)` is `(color)`
        if (atRuleName === "media" && isNotAll(arena, part)) {
            never = part;
        }
        else {
            if (result.length > 0) {
                result.push(comma);
            }
            for (const token of part) {
                result.push(token);
            }
        }
        comma = stream[i];
        start = i + 1;
    }
    stream.length = 0;
    for (const token of result.length === 0 && never != null ? never : result) {
        stream.push(token);
    }
}
/**
 * minify the arguments of `media()` and `supports()`: a feature, a declaration or a condition.
 * `supports((display: grid))` is `supports(display: grid)`
 * @param arena
 * @param token
 */
function minifyConditionFunction(arena, token) {
    const children = arena.tokens(token);
    let result = minifyCondition(arena, children);
    if (result.length === 1 && arena.dataTypes[result[0]] === EnumToken.ParensTokenType) {
        result = arena.tokens(result[0]);
    }
    if (result !== children) {
        arena.setTokenList(token, result);
    }
}
/**
 * the tokens without the whitespace, null when there is a comment
 * @param arena
 * @param tokens
 */
function significantTokens(arena, tokens) {
    const result = [];
    for (const token of tokens) {
        if (arena.dataTypes[token] === EnumToken.CommentTokenType) {
            return null;
        }
        if (arena.dataTypes[token] !== EnumToken.WhitespaceTokenType) {
            result.push(token);
        }
    }
    return result;
}
/**
 * true if the token is an identifier, ignoring the case
 */
function isIdent(arena, token, name) {
    return (arena.dataTypes[token] === EnumToken.IdenTokenType && arena.stringEqualsIgnoreCase(arena.stringValue[token], name));
}
/**
 * true if the tokens are `not` and its operand: `not (color)`, `not media(color)`
 * @param arena
 * @param tokens tokens without whitespace
 */
function isNegation(arena, tokens) {
    return (tokens.length === 2 &&
        (arena.dataTypes[tokens[0]] === EnumToken.NotTokenType || isIdent(arena, tokens[0], "not")) &&
        (arena.dataTypes[tokens[1]] === EnumToken.ParensTokenType || isFunctionType(arena.dataTypes[tokens[1]])));
}
/**
 * true if the tokens are `not all`
 */
function isNotAll(arena, tokens) {
    const list = tokens.length === 3 ? significantTokens(arena, tokens) : null;
    return list?.length === 2 && isIdent(arena, list[0], "not") && isIdent(arena, list[1], "all");
}
/**
 * the operator of a condition: {@link EnumToken.AndTokenType}, {@link EnumToken.OrTokenType}. 0 for the other tokens
 * @param arena
 * @param token
 */
function logicalOperator(arena, token) {
    const type = arena.dataTypes[token];
    if (type !== EnumToken.MediaQueryConditionTokenType &&
        type !== EnumToken.SupportsQueryConditionTokenType &&
        type !== EnumToken.WhenElseQueryConditionTokenType) {
        return 0;
    }
    const operator = arena.dataTypes[arena.field(token, TokenField.Op)];
    return operator === EnumToken.AndTokenType || operator === EnumToken.OrTokenType ? operator : 0;
}
/**
 * the feature in parentheses with a value: `(width >= 400px)`, `(hover: none)`. 0 for the other tokens
 * @param arena
 * @param token
 */
function featureOf(arena, token) {
    if (arena.dataTypes[token] !== EnumToken.ParensTokenType || arena.tokenCount(token) !== 1) {
        return 0;
    }
    const feature = arena.firstToken[token];
    return arena.dataTypes[feature] === EnumToken.MediaQueryConditionTokenType &&
        logicalOperator(arena, feature) === 0 &&
        featureName(arena, feature) !== 0
        ? feature
        : 0;
}
/**
 * the name of a feature, 0 when it is not an identifier
 * @param arena
 * @param feature
 */
function featureName(arena, feature) {
    const name = arena.field(feature, TokenField.L);
    return arena.dataTypes[name] === EnumToken.IdenTokenType && arena.nextSibling[name] === 0 ? name : 0;
}
/**
 * true if the values of a feature are ordered, the custom, prefixed and unknown features are not
 * @param name
 */
function isRangeFeature(name) {
    if (name === "inline-size" || name === "block-size") {
        return true;
    }
    const type = name.startsWith("-") || name.startsWith("min-") || name.startsWith("max-") ? undefined : getMFInfo(name)?.type;
    return type != null && rangeTypes.has(type);
}
/**
 * minify a condition
 * @param arena
 * @param tokens
 * @returns the tokens of the condition, the same array when it is not changed
 */
function minifyCondition(arena, tokens) {
    const list = significantTokens(arena, tokens);
    if (list == null) {
        return tokens;
    }
    if (list.length === 1) {
        const result = minifyOperand(arena, list[0]);
        return result === list[0] ? tokens : [result];
    }
    if (isNegation(arena, list)) {
        const operand = minifyOperand(arena, list[1]);
        const negated = negate(arena, operand);
        if (negated !== 0) {
            return [negated];
        }
        if (operand !== list[1]) {
            return [list[0], arena.createToken(EnumToken.WhitespaceTokenType), operand];
        }
    }
    return tokens;
}
/**
 * minify an operand of a condition, or a condition made of two operands
 * @param arena
 * @param token
 * @returns the token that replaces it
 */
function minifyOperand(arena, token) {
    const type = arena.dataTypes[token];
    if (type === EnumToken.ParensTokenType) {
        const children = arena.tokens(token);
        const result = minifyCondition(arena, children);
        // `((color))` is `(color)`
        if (result.length === 1 && arena.dataTypes[result[0]] === EnumToken.ParensTokenType) {
            return result[0];
        }
        if (result !== children) {
            arena.setTokenList(token, result);
        }
        minifyFeature(arena, token);
        return token;
    }
    if (type === EnumToken.WhenElseFunctionTokenType || type === EnumToken.SupportsFunctionTokenType) {
        if (arena.stringEqualsIgnoreCase(arena.stringValue[token], "media") ||
            arena.stringEqualsIgnoreCase(arena.stringValue[token], "supports")) {
            minifyConditionFunction(arena, token);
        }
        return token;
    }
    // `@supports not (display: grid)`
    if (type === EnumToken.SupportsQueryUnaryConditionTokenType) {
        const operand = arena.fieldTokens(token, TokenField.R);
        const result = minifyCondition(arena, operand);
        if (result.length === 1) {
            const negated = negate(arena, result[0]);
            if (negated !== 0) {
                return negated;
            }
        }
        if (result !== operand) {
            arena.setField(token, TokenField.R, ...result);
        }
        return token;
    }
    const operator = logicalOperator(arena, token);
    return operator === 0 ? token : minifyOperands(arena, token, operator);
}
/**
 * minify `left and right`, `left or right`. the conditions are left associative: `(a) and (b) and (c)` is
 * `((a) and (b)) and (c)`
 * @param arena
 * @param token
 * @param operator
 */
function minifyOperands(arena, token, operator) {
    const leftTokens = arena.fieldTokens(token, TokenField.L);
    const rightTokens = arena.fieldTokens(token, TokenField.R);
    const left = minifyCondition(arena, leftTokens);
    const right = minifyCondition(arena, rightTokens);
    if (left.length === 1 && right.length === 1) {
        // `(color) and (color)` is `(color)`
        for (let operand = left[0]; operand !== 0;) {
            const isCondition = logicalOperator(arena, operand) === operator;
            if (eqToken(arena, isCondition ? arena.field(operand, TokenField.R) : operand, right[0])) {
                return left[0];
            }
            operand = isCondition ? arena.field(operand, TokenField.L) : 0;
        }
        if (operator === EnumToken.AndTokenType) {
            const isCondition = logicalOperator(arena, left[0]) === operator;
            const range = mergeRange(arena, isCondition ? arena.field(left[0], TokenField.R) : left[0], right[0]);
            if (range !== 0) {
                if (!isCondition) {
                    return range;
                }
                arena.setField(left[0], TokenField.R, range);
                return left[0];
            }
        }
    }
    if (left !== leftTokens) {
        arena.setField(token, TokenField.L, ...left);
    }
    if (right !== rightTokens) {
        arena.setField(token, TokenField.R, ...right);
    }
    return token;
}
/**
 * merge a lower bound and an upper bound of the same feature: `(width >= 400px) and (width < 700px)` is
 * `(400px <= width < 700px)`. the operators of a range have the same direction: two lower bounds, or two upper bounds
 * are not merged
 * @param arena
 * @param left
 * @param right
 * @returns 0 when the features are not merged
 */
function mergeRange(arena, left, right) {
    let lower = featureOf(arena, left);
    let upper = lower === 0 ? 0 : featureOf(arena, right);
    if (upper === 0 ||
        arena.lowerStringId(arena.stringValue[featureName(arena, lower)]) !==
            arena.lowerStringId(arena.stringValue[featureName(arena, upper)])) {
        return 0;
    }
    if (isUpperBound(arena, lower)) {
        [lower, upper] = [upper, lower];
    }
    if (!isLowerBound(arena, lower) || !isUpperBound(arena, upper)) {
        return 0;
    }
    const range = arena.createToken(EnumToken.MediaRangeQueryTokenType);
    const parens = arena.createToken(EnumToken.ParensTokenType);
    const operator = arena.field(lower, TokenField.Op);
    // the value is written before the name: `width >= 400px` is `400px <= width`
    arena.dataTypes[operator] =
        arena.dataTypes[operator] === EnumToken.GteTokenType ? EnumToken.LteTokenType : EnumToken.LtTokenType;
    arena.setTokenList(arena.fieldList(range, TokenField.L), arena.fieldTokens(lower, TokenField.R));
    arena.setTokenList(arena.fieldList(range, TokenField.Val), arena.fieldTokens(lower, TokenField.L));
    arena.setTokenList(arena.fieldList(range, TokenField.Op), [operator]);
    arena.setTokenList(arena.fieldList(range, TokenField.Op2), [arena.field(upper, TokenField.Op)]);
    arena.setTokenList(arena.fieldList(range, TokenField.R), arena.fieldTokens(upper, TokenField.R));
    arena.spanLocation(range, left, right);
    arena.setTokenList(parens, [range]);
    arena.copyLocation(parens, range);
    return parens;
}
/**
 * true if the operator of the feature is `>` or `>=`
 */
function isLowerBound(arena, feature) {
    const operator = arena.dataTypes[arena.field(feature, TokenField.Op)];
    return operator === EnumToken.GtTokenType || operator === EnumToken.GteTokenType;
}
/**
 * true if the operator of the feature is `<` or `<=`
 */
function isUpperBound(arena, feature) {
    const operator = arena.dataTypes[arena.field(feature, TokenField.Op)];
    return operator === EnumToken.LtTokenType || operator === EnumToken.LteTokenType;
}
/**
 * `(color > 0)` and `(color >= 1)` are `(color)`
 * @param arena
 * @param token
 */
function minifyFeature(arena, token) {
    const feature = featureOf(arena, token);
    if (feature === 0) {
        return;
    }
    const name = featureName(arena, feature);
    if (!isIdent(arena, name, "color")) {
        return;
    }
    const value = arena.field(feature, TokenField.R);
    const operator = arena.dataTypes[arena.field(feature, TokenField.Op)];
    if (arena.dataTypes[value] === EnumToken.NumberTokenType &&
        arena.nextSibling[value] === 0 &&
        !arena.hasFraction(value) &&
        ((operator === EnumToken.GtTokenType && arena.numericValue[value] === 0) ||
            (operator === EnumToken.GteTokenType && arena.numericValue[value] === 1))) {
        arena.setTokenList(token, [name]);
    }
}
/**
 * the negation of a condition in parentheses that is written without `not`. the token is updated in place
 * @param arena
 * @param token
 * @returns 0 when there is no such condition
 */
function negate(arena, token) {
    if (arena.dataTypes[token] !== EnumToken.ParensTokenType) {
        return 0;
    }
    const feature = featureOf(arena, token);
    if (feature === 0) {
        // `not (not (color))` is `(color)`
        const list = significantTokens(arena, arena.tokens(token));
        if (list == null) {
            return 0;
        }
        if (isNegation(arena, list)) {
            return list[1];
        }
        if (list.length === 1 && arena.dataTypes[list[0]] === EnumToken.SupportsQueryUnaryConditionTokenType) {
            const operand = arena.fieldTokens(list[0], TokenField.R);
            return operand.length === 1 ? operand[0] : 0;
        }
        return 0;
    }
    const nameToken = featureName(arena, feature);
    const name = arena.resolveString(arena.lowerStringId(arena.stringValue[nameToken]));
    const operator = arena.field(feature, TokenField.Op);
    if (arena.dataTypes[operator] !== EnumToken.ColonTokenType) {
        const negated = negatedOperators.get(arena.dataTypes[operator]);
        if (negated == null || !isRangeFeature(name)) {
            return 0;
        }
        arena.dataTypes[operator] = negated;
        return token;
    }
    const value = arena.field(feature, TokenField.R);
    if (arena.nextSibling[value] !== 0) {
        return 0;
    }
    if (name === "orientation") {
        const negated = isIdent(arena, value, "portrait")
            ? "landscape"
            : isIdent(arena, value, "landscape")
                ? "portrait"
                : null;
        if (negated != null) {
            arena.stringValue[value] = arena.internString(negated);
            return token;
        }
        return 0;
    }
    const falseValue = falseValues.get(name);
    if (falseValue != null && isIdent(arena, value, falseValue)) {
        arena.setTokenList(token, [nameToken]);
        return token;
    }
    return 0;
}
/**
 * the parentheses around a whole condition are removed: `(not (color))` is `not (color)`
 * @param arena
 * @param tokens
 */
function unwrapCondition(arena, tokens) {
    if (tokens.length !== 1 || arena.dataTypes[tokens[0]] !== EnumToken.ParensTokenType) {
        return tokens;
    }
    const children = arena.tokens(tokens[0]);
    const list = significantTokens(arena, children);
    return list != null &&
        (isNegation(arena, list) ||
            (list.length === 1 &&
                (logicalOperator(arena, list[0]) !== 0 ||
                    arena.dataTypes[list[0]] === EnumToken.SupportsQueryUnaryConditionTokenType)))
        ? children.filter((token) => arena.dataTypes[token] !== EnumToken.WhitespaceTokenType || list.length > 1)
        : tokens;
}
/**
 * minify a container condition, the name of the container is kept: `foo ((width > 1px))` is `foo (width > 1px)`
 * @param arena
 * @param tokens
 */
function minifyContainerCondition(arena, tokens) {
    const list = significantTokens(arena, tokens);
    if (list == null ||
        list.length < 2 ||
        arena.dataTypes[list[0]] !== EnumToken.IdenTokenType ||
        isIdent(arena, list[0], "not")) {
        return unwrapCondition(arena, minifyCondition(arena, tokens));
    }
    const condition = tokens.slice(tokens.indexOf(list[1]));
    const result = unwrapCondition(arena, minifyCondition(arena, condition));
    return result === condition
        ? tokens
        : [list[0], arena.createToken(EnumToken.WhitespaceTokenType)].concat(result);
}
/**
 * minify a media query: `[not | only]? <media-type> [and <condition>]*`, or a condition
 * @param arena
 * @param tokens
 */
function minifyMediaQuery(arena, tokens) {
    const list = significantTokens(arena, tokens);
    if (list == null || list.length === 0) {
        return tokens;
    }
    const query = list[list.length - 1];
    if (list.length > 2 || logicalOperator(arena, query) === 0) {
        return unwrapCondition(arena, minifyCondition(arena, tokens));
    }
    const result = minifyOperand(arena, query);
    // the condition that contains the media type, and the condition that contains it
    let first = result;
    let parent = 0;
    while (logicalOperator(arena, arena.field(first, TokenField.L)) !== 0) {
        parent = first;
        first = arena.field(first, TokenField.L);
    }
    const isAll = logicalOperator(arena, first) !== 0 && isIdent(arena, arena.field(first, TokenField.L), "all");
    if (list.length === 1) {
        if (!isAll) {
            return result === query ? tokens : [result];
        }
        // `all and (color)` is `(color)`
        const condition = arena.fieldTokens(first, TokenField.R);
        if (parent === 0) {
            return unwrapCondition(arena, condition);
        }
        arena.setField(parent, TokenField.L, ...condition);
        return [result];
    }
    // `not all and (width <= 1024px)` is `(width > 1024px)`. the query is kept when the negation requires `not`:
    // `not (color)` is not supported by the browsers that support `not all and (color)`
    if (isAll && parent === 0 && isIdent(arena, list[0], "not")) {
        const negated = negate(arena, arena.field(first, TokenField.R));
        if (negated !== 0) {
            return unwrapCondition(arena, [negated]);
        }
    }
    return result === query ? tokens : [list[0], arena.createToken(EnumToken.WhitespaceTokenType), result];
}
/**
 * the canonical spelling of the name of a media feature or a container feature: the names are case-insensitive,
 * `(MIN-WIDTH: 1px)` is `(min-width: 1px)`. a custom name (`--Name`) and a token that is not an identifier are kept. in
 * {@link ParseMode.WHITE_SPACE}, the name is rendered from its value, see {@link EnumAstNodeStatus.SourceText}
 * @param arena
 * @param token
 * @internal
 */
function canonicalFeatureName(arena, token) {
    if (arena.dataTypes[token] !== EnumToken.IdenTokenType) {
        return;
    }
    const id = arena.stringValue[token];
    const lower = arena.lowerStringId(id);
    if (lower !== id) {
        arena.stringValue[token] = lower;
        arena.flags[token] &= ~EnumAstNodeStatus.SourceText;
    }
}

export { canonicalFeatureName, minifyConditionFunction, minifyConditionList };
