/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { TokenField } from '../ast/arena.js';
import { matchesCalcType } from './calc-type.js';
import { canonicalValue } from '../ast/math/expression.js';
import { ArenaMemos } from '../ast/cache.js';
import { getParsedSyntax, userSyntaxCount, userSyntax, userTypeSyntax, syntaxKey, userSelectorSyntaxes, hasSyntax, normalizeLanguageTag, isMediaFeature, getSyntax, mediaFeatureDefinitions, getSyntaxConfig } from './config.js';
import { EnumToken, ColorType } from '../ast/types.js';
import { ValidationTokenEnum, ValidationSyntaxGroupEnum, MediaFeatureType } from './parser/typedef.js';
import { isWildCardType, isFunctionDefType, isFunctionType, funcLike, isImageConstant, tokensfuncDefMap, mFLT, mFGT } from '../syntax/constants.js';
import { isIdent, isValidColor, getColorStatus, findUnknownUnit } from '../syntax/syntax.js';
import { ColorStatus } from '../syntax/color/utils/validate.js';
import { parseNth } from '../parser/utils/nth.js';
import { equalsIgnoreCase, lowercase } from '../parser/utils/text.js';
import { parseTokens } from '../parser/parse.js';
import { matchingAlternatives, isNullable, mayStartWith } from './first.js';
import { compiledMatcher, matchCompiled, traceValid, traceCompiled } from './compiled/runtime.js';

/**
 * the css syntaxes
 */
const config = getSyntaxConfig();
/**
 * the css wide keywords: the values of `all`
 */
// @ts-expect-error
const allValues = config.declarations.all.syntax.split(/[\s|]+/g);
/**
 * true if the value is a css wide keyword (`inherit`, `initial`, ...), ignoring the case
 * @param value
 */
function isCssWideKeyword(value) {
    for (let i = 0; i < allValues.length; i++) {
        if (equalsIgnoreCase(allValues[i], value)) {
            return true;
        }
    }
    return false;
}
/**
 * the tokens whose surrounding whitespace is not significant in a selector
 */
const selectorNodeTypes = [
    EnumToken.CommaTokenType,
    EnumToken.ColumnCombinatorTokenType,
    EnumToken.ChildCombinatorTokenType,
    EnumToken.NextSiblingCombinatorTokenType,
    EnumToken.SubsequentSiblingCombinatorTokenType,
];
/**
 * the tokens whose preceding whitespace is not significant in a selector
 */
const trimWhitespaceBefore = selectorNodeTypes.concat(EnumToken.DelimTokenType, EnumToken.DashMatchTokenType, EnumToken.IncludeMatchTokenType, EnumToken.ContainMatchTokenType, EnumToken.StartMatchTokenType, EnumToken.EndMatchTokenType, EnumToken.AttrEndTokenType);
/**
 * the tokens whose following whitespace is not significant in a selector
 */
const trimWhitespaceAfter = selectorNodeTypes.concat(EnumToken.DelimTokenType, EnumToken.DashMatchTokenType, EnumToken.IncludeMatchTokenType, EnumToken.ContainMatchTokenType, EnumToken.StartMatchTokenType, EnumToken.EndMatchTokenType, EnumToken.AttrStartTokenType);
/**
 * the combinators of the tokens `~` and `>`
 */
const selectorEnumMap = new Map([
    [EnumToken.Tilda, EnumToken.SubsequentSiblingCombinatorTokenType],
    [EnumToken.GtTokenType, EnumToken.ChildCombinatorTokenType],
]);
/**
 * the keywords of the properties, by property name
 */
const propertyKeywordValues = new Map();
/**
 * forget the keywords of the properties: the syntaxes changed (see `addUserSyntax()`)
 *
 * @internal
 */
function resetKeywordValues() {
    propertyKeywordValues.clear();
}
/**
 * empty error list shared by the results
 */
const noErrors = Object.freeze([]);
/**
 * allocate a result. the results are passed to the matching functions that fill them (see {@link setMatch})
 */
function createMatch() {
    return {
        success: false,
        valid: true,
        token: null,
        context: null,
        syntaxToken: null,
        errors: noErrors,
    };
}
/**
 * fill a result
 * @param out
 * @param success
 * @param valid
 * @param token
 * @param context
 * @param syntaxToken
 * @param errors
 */
function setMatch(out, success, valid, token, context, syntaxToken, errors) {
    out.success = success;
    out.valid = valid;
    out.token = token;
    out.context = context;
    out.syntaxToken = syntaxToken;
    out.errors = errors;
    return out;
}
/**
 * the error list returned to the callers of {@link matchAllSyntaxes}: the callers may add errors to it
 * @param errors
 */
function ownErrors(errors) {
    return errors === noErrors ? [] : errors;
}
/**
 * copy a result
 * @param out
 * @param from
 */
function copyMatch(out, from) {
    return setMatch(out, from.success, from.valid, from.token, from.context, from.syntaxToken, from.errors);
}
/**
 * @type {Array.<EnumToken>}
 */
const funcTypes = Array.from(tokensfuncDefMap.values());
funcTypes.push(EnumToken.FunctionTokenType, EnumToken.PseudoClassFuncTokenType);
/**
 * the arguments of a function without the whitespace around the commas: `min(1px, 2px)` is `min(1px,2px)`
 * @param arena
 * @param tokens
 */
function withoutCommaWhitespace(arena, tokens) {
    return tokens.filter((token, index) => arena.dataTypes[token] !== EnumToken.WhitespaceTokenType ||
        (arena.dataTypes[tokens[index - 1]] !== EnumToken.CommaTokenType &&
            arena.dataTypes[tokens[index + 1]] !== EnumToken.CommaTokenType));
}
/**
 * trim leading and trailing whitespace
 * @param arena
 * @param tokens
 * @returns
 */
function trimArray(arena, tokens) {
    while (tokens.length > 0 && arena.dataTypes[tokens[0]] === EnumToken.WhitespaceTokenType) {
        tokens.shift();
    }
    while (tokens.length > 0 && arena.dataTypes[tokens[tokens.length - 1]] === EnumToken.WhitespaceTokenType) {
        tokens.pop();
    }
    return tokens;
}
/**
 * true if the token is a simple selector without arguments: a type (`a`), an id (`#a`), a class (`.a`), a
 * pseudo-class (`:hover`) or a pseudo-element (`::before`)
 * @param type
 */
function isSimpleSelectorToken(type) {
    return (type === EnumToken.ClassSelectorTokenType ||
        type === EnumToken.IdenTokenType ||
        type === EnumToken.PseudoElementTokenType ||
        type === EnumToken.PseudoClassTokenType ||
        type === EnumToken.HashTokenType);
}
/**
 * true if a token starts a compound selector: a type, a class, an id, an attribute or a pseudo selector, `*`, `&`, or
 * the namespace separator `|`. a combinator is followed by a compound selector
 * @param type
 */
function isCompoundSelectorStart(type) {
    return (isSimpleSelectorToken(type) ||
        type === EnumToken.AttrStartTokenType ||
        type === EnumToken.UniversalSelectorTokenType ||
        type === EnumToken.NestingSelectorTokenType ||
        type === EnumToken.PipeTokenType ||
        type === EnumToken.PseudoClassFuncTokenType ||
        isFunctionDefType(type));
}
/**
 * match a selector made of simple selectors (see {@link isSimpleSelectorToken}), separated by whitespace (the
 * descendant combinator) and by commas: `.a:hover`, `.a .b`, `.a, #b`. such a selector is valid: the whitespace
 * around the commas is removed, the tokens are the tokens produced by {@link matchSelectorSyntax}. the tokens of
 * another selector are not changed
 * @param arena
 * @param tokens
 * @returns true if the selector is made of simple selectors
 */
function matchSimpleSelector(arena, tokens) {
    const length = tokens.length;
    // a simple selector is expected: at the start of the selector and after a comma
    let expected = true;
    let commaWhitespace = false;
    for (let i = 0; i < length; i++) {
        const type = arena.dataTypes[tokens[i]];
        if (isSimpleSelectorToken(type)) {
            expected = false;
            continue;
        }
        if (type === EnumToken.WhitespaceTokenType) {
            // leading whitespace
            if (i === 0) {
                return false;
            }
            // whitespace after a comma or before a comma
            if (expected || arena.dataTypes[tokens[i + 1]] === EnumToken.CommaTokenType) {
                commaWhitespace = true;
            }
            continue;
        }
        if (type !== EnumToken.CommaTokenType || expected) {
            return false;
        }
        expected = true;
    }
    if (expected) {
        return false;
    }
    if (commaWhitespace) {
        let write = 0;
        for (let i = 0; i < length; i++) {
            if (arena.dataTypes[tokens[i]] === EnumToken.WhitespaceTokenType &&
                (arena.dataTypes[tokens[i - 1]] === EnumToken.CommaTokenType ||
                    arena.dataTypes[tokens[i + 1]] === EnumToken.CommaTokenType)) {
                continue;
            }
            tokens[write++] = tokens[i];
        }
        tokens.length = write;
    }
    return true;
}
/**
 * the definition of a media feature
 *
 * @param featureName
 * @returns
 */
function getMFInfo(featureName) {
    // the definition of the library, or the first user definition, see defineMediaFeature()
    return mediaFeatureDefinitions(lowercase(featureName))[0] ?? null;
}
/**
 * the type of the math functions that are the value of a media feature, by type of media feature
 */
const mediaFeatureCalcTypes = new Map([
    [MediaFeatureType.LengthType, "length"],
    [MediaFeatureType.IntergerType, "integer"],
    [MediaFeatureType.NumberType, "number"],
    [MediaFeatureType.ResolutionType, "resolution"],
    [MediaFeatureType.RatioType, "number"],
    [MediaFeatureType.BooleanType, "integer"],
]);
/**
 * the value of a number token
 * @param arena
 * @param token
 */
function mfNumber(arena, token) {
    const fraction = arena.getFraction(token);
    return fraction !== 0
        ? arena.numericValue[arena.firstChild[fraction]] / arena.numericValue[arena.lastChild[fraction]]
        : arena.numericValue[token];
}
/**
 * the numeric value of a media feature, compared with its range (see {@link ValidationMediaFeature.range}): a length in
 * `px`, a resolution in `dppx`, a ratio is the quotient of its terms. null when the value is not known: a math function
 * that is not computed, a length in a relative unit (`em`)
 * @param arena
 * @param type the type of the media feature
 * @param tokens the value, without whitespace and comments. it matches the type of the media feature
 */
function mfNumericValue(arena, type, tokens) {
    const token = tokens[0];
    switch (arena.dataTypes[token]) {
        case EnumToken.NumberTokenType:
            // a ratio: `16 / 9`
            if (tokens.length === 3) {
                return mfNumber(arena, token) / mfNumber(arena, tokens[2]);
            }
            return mfNumber(arena, token);
        case EnumToken.LengthTokenType:
        case EnumToken.ResolutionTokenType:
            return canonicalValue(arena.dataTypes[token], arena.resolveString(arena.lowerStringId(arena.unit[token])), mfNumber(arena, token));
    }
    return null;
}
/**
 * validate the value of a media feature
 * @param arena
 * @param featureName
 * @param tokens the value of the media feature
 * @param isMFRange the media feature is in a range context: `(width >= 600px)`, `(width = 600px)`
 * @param checkRange the value must be in the range of the media feature (see {@link ValidationMediaFeature.range}): the
 * media feature is equal to the value, `(horizontal-viewport-segments: 2)`, `(horizontal-viewport-segments = 2)`. the
 * value a media feature is compared to is not checked: `(horizontal-viewport-segments > 0)`
 * @returns object with:
 * - valid: boolean. true the media feaure is known or is a custom property. false otherwise
 * - success: boolean. validation result
 * - isValueAllowed: false when a value is not allowed: a custom media query or a min/max prefixed media feature in a
 * range context
 * - range: the range of the media feature, when the value is not in the range
 */
function isMFValue(arena, featureName, tokens, isMFRange, checkRange = true) {
    // mf-value: <number> | <dimension> | <ident> | <ratio>
    tokens = tokens.filter((token) => arena.dataTypes[token] !== EnumToken.WhitespaceTokenType &&
        arena.dataTypes[token] !== EnumToken.CommentTokenType);
    // if (tokens.length === 0) {
    //     return { valid: true, success: false };
    // }
    // https://www.w3.org/TR/mediaqueries-5/#:~:text=Attempting%20to%20evaluate%20a%20min%2Fmax%20prefixed
    // https://www.w3.org/TR/mediaqueries-5/#custom-mq
    if (featureName.startsWith("--") || (isMFRange && /^((min)|(max))-/g.test(featureName))) {
        return { valid: true, success: false, isValueAllowed: false };
    }
    featureName = lowercase(featureName);
    // the definition of the library is matched first, then the user definitions, see defineMediaFeature()
    const definitions = mediaFeatureDefinitions(featureName);
    if (definitions.length === 0) {
        return { valid: false, success: false };
    }
    let first = null;
    for (const mediaFeature of definitions) {
        const result = matchMFDefinition(arena, mediaFeature, tokens, checkRange);
        if (result.success) {
            return result;
        }
        first ??= result;
    }
    return first;
}
/**
 * validate the value of a media feature with one of its definitions, see {@link isMFValue}
 * @param arena
 * @param mediaFeature
 * @param tokens the value, without whitespace and comments
 * @param checkRange the value must be in the range of the media feature
 */
function matchMFDefinition(arena, mediaFeature, tokens, checkRange) {
    // a math function: its type is the type of the feature (`(width >= min(1px, 2px))`, `(aspect-ratio >= calc(1/2))`).
    // its value is not known, it is not compared with the range of the feature
    if (tokens.length === 1 && arena.dataTypes[tokens[0]] === EnumToken.MathFunctionTokenType) {
        const syntax = mediaFeatureCalcTypes.get(mediaFeature.type);
        return { valid: true, success: syntax !== undefined && matchesCalcType(arena, tokens[0], syntax) };
    }
    // a dimension whose unit is not known (`(width >= 10foo)`) is not matched: the prelude is kept, the at-rule is
    // unknown (see checkUnknownUnit() in src/parser/parse.ts). it is preserved in lenient mode, rejected otherwise
    if (findUnknownUnit(arena, tokens) !== 0) {
        return { valid: true, success: true };
    }
    let success;
    switch (mediaFeature.type) {
        case MediaFeatureType.BooleanType:
            success =
                tokens.length === 1 &&
                    arena.dataTypes[tokens[0]] === EnumToken.NumberTokenType &&
                    (arena.numericValue[tokens[0]] === 0 || arena.numericValue[tokens[0]] === 1);
            break;
        case MediaFeatureType.KeywordType:
            {
                const canonical = arena.lowerStringId(arena.stringValue[tokens[0]]);
                success =
                    tokens.length === 1 &&
                        arena.dataTypes[tokens[0]] === EnumToken.IdenTokenType &&
                        mediaFeature.values.includes(arena.resolveString(canonical));
                if (success && arena.stringValue[tokens[0]] !== canonical) {
                    arena.stringValue[tokens[0]] = canonical;
                }
            }
            break;
        case MediaFeatureType.LengthType:
            success =
                tokens.length === 1 &&
                    (arena.dataTypes[tokens[0]] === EnumToken.LengthTokenType ||
                        // a length may be the number 0: `(width > 0)`
                        (arena.dataTypes[tokens[0]] === EnumToken.NumberTokenType &&
                            arena.numericValue[tokens[0]] === 0 &&
                            !arena.hasFraction(tokens[0])));
            break;
        case MediaFeatureType.IntergerType:
            success =
                tokens.length === 1 &&
                    arena.dataTypes[tokens[0]] === EnumToken.NumberTokenType &&
                    !arena.numericValue[tokens[0]].toString().includes(".");
            break;
        case MediaFeatureType.NumberType:
            success =
                tokens.length === 1 &&
                    arena.dataTypes[tokens[0]] === EnumToken.NumberTokenType &&
                    !arena.hasFraction(tokens[0]);
            break;
        case MediaFeatureType.StringType:
            success = tokens.length === 1 && arena.dataTypes[tokens[0]] === EnumToken.StringTokenType;
            break;
        case MediaFeatureType.ResolutionType:
            success = tokens.length === 1 && arena.dataTypes[tokens[0]] === EnumToken.ResolutionTokenType;
            break;
        case MediaFeatureType.RatioType:
            success =
                (tokens.length === 1 && arena.dataTypes[tokens[0]] === EnumToken.NumberTokenType) ||
                    (tokens.length === 3 &&
                        arena.dataTypes[tokens[0]] === EnumToken.NumberTokenType &&
                        !arena.hasFraction(tokens[0]) &&
                        arena.dataTypes[tokens[1]] === EnumToken.LiteralTokenType &&
                        arena.resolveString(arena.stringValue[tokens[1]]) === "/" &&
                        arena.dataTypes[tokens[2]] === EnumToken.NumberTokenType &&
                        !arena.hasFraction(tokens[2]));
            break;
        default:
            console.debug("Unknown media feature type " + mediaFeature.type);
            return { valid: true, success: true };
    }
    if (success && checkRange && mediaFeature.range != null) {
        const value = mfNumericValue(arena, mediaFeature.type, tokens);
        if (value !== null &&
            ((mediaFeature.range.min != null && value < mediaFeature.range.min) ||
                (mediaFeature.range.max != null && value > mediaFeature.range.max))) {
            return { valid: true, success: false, range: mediaFeature.range };
        }
    }
    return { valid: true, success };
}
/**
 * validation context: a cursor over the tokens being validated. the methods are shared by all the contexts
 */
class ValidationTokenContext {
    /**
     * the arena of the tokens
     */
    arena;
    /**
     * the tokens to match
     */
    tokens;
    /**
     * the position of the current token
     */
    index;
    /**
     * @param tokens the tokens to match
     */
    constructor(arena, tokens, index) {
        this.arena = arena;
        this.tokens = tokens;
        this.index = index;
    }
    /**
     * the current token
     */
    current() {
        if (this.index < 0) {
            return null;
        }
        return this.tokens[this.index];
    }
    /**
     * the token that follows the current one, the whitespace is skipped
     */
    peek(offset = 0) {
        let index = this.index;
        let token = this.tokens[++index];
        while (offset >= 0 && index < this.tokens.length) {
            while (this.arena.dataTypes[token] === EnumToken.WhitespaceTokenType ||
                this.arena.dataTypes[token] === EnumToken.CommentTokenType ||
                this.arena.dataTypes[token] === EnumToken.CDOCOMMTokenType) {
                token = this.tokens[++index];
            }
            if (token == null || offset === 0) {
                return token;
            }
            offset--;
            token = this.tokens[++index];
        }
        return token;
    }
    /**
     * the tokens up to the matching closing token
     *
     * @returns
     * @param close
     * @param counter
     */
    peekRange(close = EnumToken.EndParensTokenType, counter = 0) {
        let index = this.index;
        let token = this.tokens[index];
        // track balanced parens
        let matchCount = 0;
        // track balanced curly braces: `{a, b}` is a single comma containing value (mixin arguments)
        let blockCount = 0;
        const tokens = [];
        while (index + 1 < this.tokens.length &&
            this.arena.dataTypes[this.tokens[index + 1]] === EnumToken.WhitespaceTokenType) {
            index++;
        }
        while (index + 1 < this.tokens.length) {
            token = this.tokens[++index];
            if (this.arena.dataTypes[token] === EnumToken.StartParensTokenType ||
                isFunctionDefType(this.arena.dataTypes[token])) {
                matchCount++;
            }
            else if (this.arena.dataTypes[token] === EnumToken.EndParensTokenType) {
                matchCount--;
            }
            else if (this.arena.dataTypes[token] === EnumToken.BlockStartTokenType) {
                blockCount++;
            }
            else if (this.arena.dataTypes[token] === EnumToken.BlockEndTokenType && blockCount > 0) {
                blockCount--;
            }
            if (matchCount >= 0) {
                tokens.push(token);
            }
            if (matchCount === 0 && blockCount === 0) {
                if (close !== EnumToken.EndParensTokenType && this.arena.dataTypes[token] === close) {
                    counter--;
                }
            }
            if (matchCount <= 0 && counter <= 0) {
                break;
            }
        }
        return tokens;
    }
    /**
     * the tokens that are not matched
     */
    getRemainingTokens() {
        return this.tokens.slice(this.index + 1);
    }
    /**
     * move after the last token
     */
    end() {
        this.index = this.tokens.length + 1;
        return this;
    }
    /**
     * move to the next token and return it
     */
    next() {
        let token = this.tokens[++this.index];
        while (this.arena.dataTypes[token] === EnumToken.WhitespaceTokenType ||
            this.arena.dataTypes[token] === EnumToken.CommentTokenType ||
            this.arena.dataTypes[token] === EnumToken.CDOCOMMTokenType ||
            this.arena.dataTypes[token] === EnumToken.BadCdoTokenType ||
            this.arena.dataTypes[token] === EnumToken.BadCommentTokenType ||
            this.arena.dataTypes[token] === EnumToken.BadStringTokenType) {
            token = this.tokens[++this.index];
        }
        return token;
    }
    /**
     * a context of the tokens that are not matched
     */
    slice() {
        return new ValidationTokenContext(this.arena, this.index === -1 ? this.tokens.slice() : this.tokens.slice(this.index), this.index === -1 ? -1 : 0);
    }
    /**
     * move to a token
     */
    update(token) {
        const index = token == null ? -1 : this.tokens.indexOf(token);
        if (index !== -1) {
            this.index = index;
        }
        return this;
    }
    /**
     * true if every token is matched
     */
    done() {
        if (this.index + 1 < this.tokens.length) {
            let index = this.index + 1;
            while (index < this.tokens.length) {
                if (this.arena.dataTypes[this.tokens[index]] === EnumToken.WhitespaceTokenType ||
                    this.arena.dataTypes[this.tokens[index]] === EnumToken.CommentTokenType) {
                    index++;
                }
                else {
                    return false;
                }
            }
        }
        return true;
    }
}
/**
 * create validation context
 * @param arena
 * @param tokens
 * @returns
 */
function createValidationContext(arena, tokens, start = 0, end = tokens.length) {
    const filtered = [];
    for (let i = Math.max(0, start); i < end; i++) {
        if (arena.dataTypes[tokens[i]] !== EnumToken.CommentTokenType) {
            filtered.push(tokens[i]);
        }
    }
    tokens = trimArray(arena, filtered);
    // inlined: arena.typeOf(tokens.at(-1))
    if (arena.dataTypes[tokens.at(-1)] === EnumToken.ImportantTokenType) {
        tokens.pop();
        trimArray(arena, tokens);
    }
    return new ValidationTokenContext(arena, tokens, -1);
}
/**
 * match selector syntax
 * @param arena
 * @param stream
 * @param errors
 * @param options
 * @param nested
 * @returns
 */
function matchSelectorSyntax(arena, stream, errors, options, nested = true) {
    const stack = [];
    const tokens = [];
    let token;
    let i = 0;
    let success = true;
    while (i < stream.length &&
        (arena.dataTypes[stream[i]] === EnumToken.WhitespaceTokenType ||
            arena.dataTypes[stream[i]] === EnumToken.CommentTokenType)) {
        i++;
    }
    if (i < stream.length) {
        switch (arena.dataTypes[stream[i]]) {
            case EnumToken.Plus:
            case EnumToken.Tilda:
            case EnumToken.GtTokenType:
            case EnumToken.ColumnCombinatorTokenType:
            case EnumToken.ChildCombinatorTokenType:
            case EnumToken.NextSiblingCombinatorTokenType:
            case EnumToken.SubsequentSiblingCombinatorTokenType:
            // a selector is missing before the comma: `,a`
            case EnumToken.CommaTokenType:
                if (!nested || arena.dataTypes[stream[i]] === EnumToken.CommaTokenType) {
                    return {
                        success: false,
                        errors: [
                            {
                                action: "drop",
                                message: `Unexpected token ${EnumToken[arena.dataTypes[stream[i]]]}`,
                                node: stream[i],
                                // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[i]))
                                location: [
                                    options.source.file,
                                    ...options.source.lineStarts.getOffsets(arena.getSpanStart(stream[i])),
                                ],
                            },
                        ],
                    };
                }
        }
    }
    for (; i < stream.length; i++) {
        token = stream[i];
        if (arena.dataTypes[token] === EnumToken.Star) {
            arena.dataTypes[token] = EnumToken.UniversalSelectorTokenType;
        }
        else if (arena.dataTypes[token] === EnumToken.Plus) {
            // the combinators are converted first: a combinator that follows a combinator is invalid, `.a > > .b`
            arena.dataTypes[token] = EnumToken.NextSiblingCombinatorTokenType;
        }
        else if (arena.dataTypes[token] === EnumToken.Tilda || arena.dataTypes[token] === EnumToken.GtTokenType) {
            arena.dataTypes[token] = selectorEnumMap.get(arena.dataTypes[token]);
        }
        tokens.push(token);
        if (isFunctionDefType(arena.dataTypes[token])) {
            if (stack.length > 0 && selectorNodeTypes.includes(arena.dataTypes[stack[stack.length - 1]])) {
                stack.pop();
            }
            // the arguments of a pseudo function that has no syntax (an unknown pseudo function, see
            // isKnownPseudo()) are not validated: the tokens are kept until the closing parenthesis. `:foo(1)`
            if (arena.dataTypes[token] === EnumToken.PseudoClassFunctionTokenDefType &&
                selectorFunctionSyntax(arena, token) == null) {
                let depth = 1;
                while (depth > 0 && ++i < stream.length) {
                    const type = arena.dataTypes[stream[i]];
                    tokens.push(stream[i]);
                    if (isFunctionDefType(type) || type === EnumToken.StartParensTokenType) {
                        depth++;
                    }
                    else if (type === EnumToken.EndParensTokenType) {
                        depth--;
                    }
                }
                // the parentheses are not balanced: the selector is malformed
                if (depth > 0) {
                    return {
                        success: false,
                        errors: [
                            {
                                action: "drop",
                                message: `Unmatched token ${EnumToken[arena.dataTypes[token]]}`,
                                node: token,
                                // inlined: options.source!.getSourceLocation(arena.getSpanStart(token))
                                location: [
                                    options.source.file,
                                    ...options.source.lineStarts.getOffsets(arena.getSpanStart(token)),
                                ],
                            },
                        ],
                    };
                }
                continue;
            }
            stack.push(token);
            continue;
        }
        if (stack.length > 0 &&
            selectorNodeTypes.includes(arena.dataTypes[stack[stack.length - 1]]) &&
            !selectorNodeTypes.includes(arena.dataTypes[token]) &&
            arena.dataTypes[token] !== EnumToken.WhitespaceTokenType &&
            arena.dataTypes[token] !== EnumToken.CommentTokenType &&
            arena.dataTypes[token] !== EnumToken.CDOCOMMTokenType) {
            // a combinator is followed by a compound selector: a type, a class, an id, an attribute or a pseudo
            // selector. `.a > "x"`, `.a > =b` are invalid. the arguments of a pseudo function are matched by its
            // syntax: `:nth-child(2n + 1)`
            if (arena.dataTypes[stack[stack.length - 1]] !== EnumToken.CommaTokenType &&
                !isCompoundSelectorStart(arena.dataTypes[token]) &&
                !stack.some((item) => isFunctionDefType(arena.dataTypes[item]))) {
                return {
                    success: false,
                    errors: [
                        {
                            action: "drop",
                            message: `Unexpected token ${EnumToken[arena.dataTypes[token]]}`,
                            node: token,
                            // inlined: options.source!.getSourceLocation(arena.getSpanStart(token))
                            location: [
                                options.source.file,
                                ...options.source.lineStarts.getOffsets(arena.getSpanStart(token)),
                            ],
                        },
                    ],
                };
            }
            stack.pop();
        }
        switch (arena.dataTypes[token]) {
            case EnumToken.PseudoClassFuncTokenType:
                // the arguments of a pseudo function that has no syntax are not validated
                if (selectorFunctionSyntax(arena, token) != null) {
                    const result = matchAllSyntaxes(arena, selectorFunctionSyntax(arena, token)?.[0]
                        ?.chi ?? [], createValidationContext(arena, arena.tokens(token)), options);
                    if (!result.success &&
                        !matchUserSelector(arena, token, arena.tokens(token), 0, -1, options)) {
                        success = false;
                        if (result.errors.length > 0) {
                            for (const error of result.errors) {
                                errors.push(error);
                            }
                        }
                    }
                }
                break;
            case EnumToken.WhitespaceTokenType:
            case EnumToken.CommentTokenType:
            case EnumToken.CDOCOMMTokenType:
                break;
            // `&` is allowed in every selector: outside of a nested rule, it is `:scope`
            case EnumToken.NestingSelectorTokenType:
                break;
            case EnumToken.UniversalSelectorTokenType:
                // `*` is a type selector, not a combinator: the whitespace that follows it is a descendant
                // combinator and is kept. `.a * .b` is not `.a .b`
                break;
            case EnumToken.ColumnCombinatorTokenType:
            case EnumToken.ChildCombinatorTokenType:
            case EnumToken.DescendantCombinatorTokenType:
            case EnumToken.NextSiblingCombinatorTokenType:
            case EnumToken.SubsequentSiblingCombinatorTokenType: {
                if (arena.dataTypes[stream[i + 1]] === EnumToken.WhitespaceTokenType) {
                    i++;
                }
                // inlined: arena.typeOf(stack.at(-1))
                if (stack.length > 0 &&
                    arena.dataTypes[stack.at(-1)] === EnumToken.UniversalSelectorTokenType) {
                    stack.pop();
                }
                // a relative selector follows the comma, in a nested rule or in a pseudo function: `> .b, + .c`
                if (stack.length > 0 &&
                    arena.dataTypes[stack[stack.length - 1]] === EnumToken.CommaTokenType &&
                    (nested || stack.some((item) => isFunctionDefType(arena.dataTypes[item])))) {
                    stack.pop();
                }
                // inlined: arena.typeOf(stack.at(-1))
                if (stack.length > 0 &&
                    selectorNodeTypes.includes((stack.at(-1) == null ? null : arena.dataTypes[stack.at(-1)]))) {
                    return {
                        success: false,
                        errors: [
                            {
                                action: "drop",
                                message: `Unexpected combinator ${EnumToken[arena.dataTypes[token]]}`,
                                node: token,
                                // inlined: options.source!.getSourceLocation(arena.getSpanStart(token))
                                location: [
                                    options.source.file,
                                    ...options.source.lineStarts.getOffsets(arena.getSpanStart(token)),
                                ],
                            },
                        ],
                    };
                }
                stack.push(token);
                break;
            }
            case EnumToken.CommaTokenType:
                if (stack.length > 0 &&
                    arena.dataTypes[stack[stack.length - 1]] === EnumToken.UniversalSelectorTokenType) {
                    stack.pop();
                }
                stack.push(token);
                break;
            // the namespace separator: `ns|a`, `*|a`, `|a`
            case EnumToken.PipeTokenType:
                break;
            // the tokens of an attribute selector, or of the arguments of a pseudo function: `[a="b"]`, `:lang("en")`
            case EnumToken.DelimTokenType:
            case EnumToken.StringTokenType:
            case EnumToken.IncludeMatchTokenType:
            case EnumToken.ContainMatchTokenType:
            case EnumToken.StartMatchTokenType:
            case EnumToken.EndMatchTokenType:
            case EnumToken.DashMatchTokenType: {
                let k = stack.length - 1;
                while (k >= 0 && arena.dataTypes[stack[k]] === EnumToken.UniversalSelectorTokenType) {
                    k--;
                }
                if (k < 0 ||
                    (arena.dataTypes[stack[k]] !== EnumToken.AttrStartTokenType &&
                        !isFunctionDefType(arena.dataTypes[stack[k]]))) {
                    return {
                        success: false,
                        errors: [
                            {
                                action: "drop",
                                message: `Unsupported selector token ${EnumToken[arena.dataTypes[token]]}`,
                                node: token,
                                // inlined: options.source!.getSourceLocation(arena.getSpanStart(token))
                                location: [
                                    options.source.file,
                                    ...options.source.lineStarts.getOffsets(arena.getSpanStart(token)),
                                ],
                            },
                        ],
                    };
                }
                break;
            }
            case EnumToken.IdenTokenType:
            case EnumToken.HashTokenType:
            case EnumToken.PseudoElementTokenType:
            case EnumToken.PseudoClassTokenType:
            case EnumToken.ClassSelectorTokenType:
                break;
            case EnumToken.AttrStartTokenType:
                stack.push(token);
                break;
            case EnumToken.AttrEndTokenType:
                if (stack.length > 0 &&
                    arena.dataTypes[stack[stack.length - 1]] === EnumToken.UniversalSelectorTokenType) {
                    stack.pop();
                }
                // inlined: arena.typeOf(stack.at(-1))
                if (arena.dataTypes[stack.at(-1)] !== EnumToken.AttrStartTokenType) {
                    return {
                        success: false,
                        errors: [
                            {
                                action: "drop",
                                message: `Unexpected token ${EnumToken[arena.dataTypes[token]]}`,
                                node: token,
                                // inlined: options.source!.getSourceLocation(arena.getSpanStart(token))
                                location: [
                                    options.source.file,
                                    ...options.source.lineStarts.getOffsets(arena.getSpanStart(token)),
                                ],
                            },
                        ],
                    };
                }
                {
                    const k = tokens.length - 1;
                    let index = tokens.indexOf(stack[stack.length - 1]);
                    const slice = [];
                    for (let n = index + 1; n < k; n++) {
                        if (arena.dataTypes[tokens[n]] === EnumToken.WhitespaceTokenType ||
                            arena.dataTypes[tokens[n]] === EnumToken.CommentTokenType ||
                            arena.dataTypes[tokens[n]] === EnumToken.CDOCOMMTokenType) {
                            continue;
                        }
                        slice.push(tokens[n]);
                    }
                    if (arena.dataTypes[slice[1]] === EnumToken.PipeTokenType) {
                        slice.shift();
                    }
                    if (arena.dataTypes[slice[0]] === EnumToken.PipeTokenType) {
                        slice.shift();
                    }
                    if (slice.length === 1) {
                        stack.pop();
                        break;
                    }
                    slice.shift();
                    slice.shift();
                    // the value is unquoted when it is an identifier: `[a="b"]` -> `[a=b]`, `[a="-1"]` is kept, `-1` is
                    // not an identifier
                    if (arena.dataTypes[slice[0]] === EnumToken.StringTokenType &&
                        /^[a-zA-Z0-9_-]+$/.test(arena.resolveString(arena.stringValue[slice[0]]).slice(1, -1)) &&
                        isIdent(arena.resolveString(arena.stringValue[slice[0]]).slice(1, -1))) {
                        // inlined: arena.setStr(slice[0], arena.resolveString(arena.stringValue[slice[0]]).slice(1, -1))
                        arena.stringValue[slice[0]] = arena.internString(arena.resolveString(arena.stringValue[slice[0]]).slice(1, -1));
                        arena.dataTypes[slice[0]] = EnumToken.IdenTokenType;
                    }
                    slice.shift();
                    if (slice.length === 0) {
                        stack.pop();
                        break;
                    }
                    // the modifier is case-insensitive, rendered in lowercase: `[a="b" I]` is `[a="b" i]`
                    if (arena.dataTypes[slice[0]] === EnumToken.IdenTokenType) {
                        arena.stringValue[slice[0]] = arena.lowerStringId(arena.stringValue[slice[0]]);
                    }
                    if (arena.dataTypes[slice[0]] !== EnumToken.IdenTokenType ||
                        (arena.resolveString(arena.stringValue[slice[0]]) !== "i" &&
                            arena.resolveString(arena.stringValue[slice[0]]) !== "s")) {
                        return {
                            success: false,
                            errors: [
                                {
                                    action: "drop",
                                    message: `Unexpected token ${EnumToken[arena.dataTypes[slice[0]]]}`,
                                    node: slice[0],
                                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(slice[0]))
                                    location: [
                                        options.source.file,
                                        ...options.source.lineStarts.getOffsets(arena.getSpanStart(slice[0])),
                                    ],
                                },
                            ],
                        };
                    }
                    slice.shift();
                    stack.pop();
                    break;
                }
            case EnumToken.StartParensTokenType:
                return {
                    success: false,
                    errors: [
                        {
                            action: "drop",
                            message: `Unexpected token ${EnumToken[arena.dataTypes[token]]}`,
                            node: token,
                            // inlined: options.source!.getSourceLocation(arena.getSpanStart(token))
                            location: [
                                options.source.file,
                                ...options.source.lineStarts.getOffsets(arena.getSpanStart(token)),
                            ],
                        },
                    ],
                };
            case EnumToken.EndParensTokenType:
                // inlined: arena.typeOf(stack.at(-1))
                if (stack.length > 0 &&
                    arena.dataTypes[stack.at(-1)] === EnumToken.UniversalSelectorTokenType) {
                    stack.pop();
                }
                if (
                // inlined: arena.typeOf(stack.at(-1))
                arena.dataTypes[stack.at(-1)] === EnumToken.PseudoClassFunctionTokenDefType ||
                    // inlined: arena.typeOf(stack.at(-1))
                    arena.dataTypes[stack.at(-1)] === EnumToken.PseudoElementTokenType) {
                    const token = stack.at(-1);
                    const index = tokens.indexOf(token);
                    // the syntax is looked up once per function name, the tokens are read in place
                    const result = matchAllSyntaxes(arena, selectorFunctionSyntax(arena, token)?.[0]
                        ?.chi ?? [], createValidationContext(arena, tokens, index + 1, tokens.length - 1), options);
                    if (!result.success &&
                        !matchUserSelector(arena, token, tokens, index + 1, tokens.length - 1, options)) {
                        success = false;
                        if (result.errors.length > 0) {
                            for (const error of result.errors) {
                                errors.push(error);
                            }
                        }
                    }
                    stack.pop();
                    break;
                }
                return {
                    success: false,
                    errors: [
                        {
                            action: "drop",
                            message: `Unexpected token ${EnumToken[arena.dataTypes[token]]}`,
                            node: token,
                            // inlined: options.source!.getSourceLocation(arena.getSpanStart(token))
                            location: [
                                options.source.file,
                                ...options.source.lineStarts.getOffsets(arena.getSpanStart(token)),
                            ],
                        },
                    ],
                };
            case EnumToken.NumberTokenType:
            case EnumToken.LiteralTokenType:
            case EnumToken.DimensionTokenType:
            // `:nth-child(2n - 1)`
            case EnumToken.Sub:
                // inlined: arena.typeOf(stack.at(-1))
                if (arena.dataTypes[stack.at(-1)] === EnumToken.PseudoClassFunctionTokenDefType) {
                    break;
                }
            default:
                return {
                    success: false,
                    errors: [
                        {
                            action: "drop",
                            message: `Unsupported selector token ${EnumToken[arena.dataTypes[token]]}`,
                            node: token,
                            // inlined: options.source!.getSourceLocation(arena.getSpanStart(token))
                            location: [
                                options.source.file,
                                ...options.source.lineStarts.getOffsets(arena.getSpanStart(token)),
                            ],
                        },
                    ],
                };
        }
        if (arena.dataTypes[token] === EnumToken.WhitespaceTokenType &&
            // inlined: arena.typeOf(tokens.at(-2))
            trimWhitespaceAfter.includes((tokens.at(-2) == null ? null : arena.dataTypes[tokens.at(-2)])) &&
            // inlined: arena.typeOf(tokens.at(-1))
            arena.dataTypes[tokens.at(-1)] === EnumToken.WhitespaceTokenType) {
            tokens.pop();
            // inlined: arena.typeOf(token), arena.typeOf(tokens.at(-2))
        }
        else if (trimWhitespaceBefore.includes(arena.dataTypes[token]) &&
            arena.dataTypes[tokens.at(-2)] === EnumToken.WhitespaceTokenType) {
            tokens.splice(tokens.length - 2, 1);
        }
    }
    if (stack.length > 0 && arena.dataTypes[stack[stack.length - 1]] === EnumToken.UniversalSelectorTokenType) {
        stack.pop();
    }
    if (stack.length > 0) {
        return {
            success: false,
            errors: [
                {
                    action: "drop",
                    message: `Unmatched token ${EnumToken[arena.dataTypes[stack[stack.length - 1]]]}`,
                    node: stack[stack.length - 1],
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(stack[stack.length - 1]))
                    location: [
                        options.source.file,
                        ...options.source.lineStarts.getOffsets(arena.getSpanStart(stack[stack.length - 1])),
                    ],
                },
            ],
        };
    }
    // the tokens are written in place: the stream has at least as many tokens. `stream.length = 0` would release its
    // backing store, the pushes would allocate it again
    for (let i = 0; i < tokens.length; i++) {
        stream[i] = tokens[i];
    }
    stream.length = tokens.length;
    return { success, errors };
}
/**
 * the validation cache of the string table of an arena
 * @param arena
 * @param create create the cache when missing
 *
 * @internal
 */
function validationCache(arena, create) {
    const memos = ArenaMemos.of(arena);
    if (memos.validation === null && create) {
        memos.validation = { bySyntax: new Map(), pool: new Float64Array(1024), used: 0, colors: null };
    }
    return memos.validation;
}
/**
 * copy the current encoding into the pool of the cache (see {@link ValidationCache.pool})
 * @param arena
 * @returns the offset of the encoding in the pool
 */
function storeEncoding(arena) {
    const cache = validationCache(arena, true);
    const offset = cache.used;
    if (offset + encodingLength > cache.pool.length) {
        let length = cache.pool.length * 2;
        while (length < offset + encodingLength) {
            length *= 2;
        }
        const pool = new Float64Array(length);
        pool.set(cache.pool.subarray(0, offset));
        cache.pool = pool;
    }
    const pool = cache.pool;
    // a loop: subarray() would allocate a view
    for (let i = 0; i < encodingLength; i++) {
        pool[offset + i] = encoding[i];
    }
    cache.used = offset + encodingLength;
    return offset;
}
/**
 * shared result of a declaration whose validation is cached
 */
const cachedValidMatch = Object.freeze({
    success: true,
    valid: true,
    context: null,
    token: null,
    syntaxToken: null,
    errors: Object.freeze([]),
});
/**
 * encoding of the value being validated: 6 fields per token (type, interned name, interned string value, numeric
 * value, interned unit, color type), followed by the encoding of its tokens between markers -1 / -2 and of its
 * children between markers -3 / -4. the buffer is reused: no allocation unless a new valid value is cached
 */
let encoding = new Float64Array(512);
/**
 * the length of the encoding of the value being matched
 */
let encodingLength = 0;
/**
 * the hash of the encoding of the value being matched
 */
let encodingHash = 0;
/**
 * true if the encoded value contains a token the compiled matchers do not handle (a bad token): the interpreter
 * validates the value, see {@link compiledVerdict}
 */
let encodingBail = false;
/**
 * true if the encoded value contains a substitution function (var(), env(), attr(), a custom function call, ...): the
 * compiled matchers match it as one value (see `substitute()` in ./compiled/runtime.ts), its trace is built by
 * traceValid()
 */
let encodingSubstitution = false;
/**
 * append a value to the encoding and update its hash
 * @param value
 */
function encode(value) {
    if (encodingLength === encoding.length) {
        const previous = encoding;
        encoding = new Float64Array(previous.length * 2);
        encoding.set(previous);
    }
    encoding[encodingLength++] = value;
    encodingHash = Math.imul(encodingHash ^ (Number.isInteger(value) ? value | 0 : (value * 4096) | 0), 0x01000193);
}
/**
 * encode a token and its descendants. the validation only depends on these fields: two values with the same encoding
 * are validated the same way. the errors of a failed validation do not depend on the content of the strings either:
 * they reference the tokens by position and their messages only contain token types
 * @param arena
 * @param token
 */
function encodeToken(arena, token) {
    const typ = arena.dataTypes[token];
    if (isWildCardType(typ) ||
        typ === EnumToken.CustomFunctionTokenType ||
        typ === EnumToken.CustomFunctionTokenDefType) {
        encodingSubstitution = true;
    }
    else if (typ === EnumToken.BadCdoTokenType ||
        typ === EnumToken.BadCommentTokenType ||
        typ === EnumToken.BadStringTokenType) {
        encodingBail = true;
    }
    encode(typ);
    encode(arena.name[token]);
    // the validation does not read the content of the strings (only their type): `content: "\f101"` and
    // `content: "\f102"` are validated once
    encode(typ === EnumToken.StringTokenType ? 0 : arena.stringValue[token]);
    encode(arena.numericValue[token]);
    encode(arena.unit[token]);
    encode(arena.colorType[token]);
    if (arena.firstToken[token] !== 0) {
        encode(-1);
        for (let child = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
            encodeToken(arena, child);
        }
        encode(-2);
    }
    if (arena.firstChild[token] !== 0) {
        encode(-3);
        for (let child = arena.firstChild[token]; child !== 0; child = arena.nextSibling[child]) {
            encodeToken(arena, child);
        }
        encode(-4);
    }
}
/**
 * the cached validations with the hash of the current encoding
 * @param arena
 * @param syntaxes
 * @param create create the bucket when missing
 */
function cachedValidations(arena, syntaxes, create) {
    const cache = validationCache(arena, create);
    if (cache === null) {
        return null;
    }
    const bySyntax = cache.bySyntax;
    let byHash = bySyntax.get(syntaxes);
    if (byHash == null) {
        if (!create) {
            return null;
        }
        byHash = new Map();
        bySyntax.set(syntaxes, byHash);
    }
    let bucket = byHash.get(encodingHash);
    if (bucket == null && create) {
        bucket = [];
        byHash.set(encodingHash, bucket);
    }
    return bucket ?? null;
}
/**
 * the cached validation of the current encoding for the syntax
 * @param arena
 * @param syntaxes
 */
function findValidation(arena, syntaxes) {
    const bucket = cachedValidations(arena, syntaxes, false);
    if (bucket != null) {
        const pool = validationCache(arena, false).pool;
        for (let i = 0; i < bucket.length; i++) {
            const offset = bucket[i].offset;
            if (bucket[i].length === encodingLength) {
                let k = 0;
                while (k < encodingLength && pool[offset + k] === encoding[k]) {
                    k++;
                }
                if (k === encodingLength) {
                    return bucket[i];
                }
            }
        }
    }
    return null;
}
/**
 * cache the validation of an encoding for the syntax
 * @param arena
 * @param syntaxes
 * @param offset offset of the encoding in the pool of the cache, see {@link storeEncoding}
 * @param length length of the encoding
 * @param hash encoding hash
 * @param valid
 * @param errors errors of a failed validation, null when unknown
 * @param trace the trace of a valid value, see {@link CachedValidation.trace}
 */
function cacheValidation(arena, syntaxes, offset, length, hash, valid, errors, trace) {
    encodingHash = hash;
    cachedValidations(arena, syntaxes, true).push(trace === undefined ? { offset, length, valid, errors } : { offset, length, valid, errors, trace });
}
/**
 * the value tokens and their descendants, in the encoding order (see {@link encodeToken})
 * @param arena
 * @param token
 * @param result
 */
function collectTokens(arena, token, result) {
    result.push(token);
    for (let child = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
        collectTokens(arena, child, result);
    }
    for (let child = arena.firstChild[token]; child !== 0; child = arena.nextSibling[child]) {
        collectTokens(arena, child, result);
    }
}
/**
 * same source location
 * @param a
 * @param b
 */
function sameLocation(a, b) {
    return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}
/**
 * bind the errors of a failed validation to the position of their tokens in the value. null when an error refers to
 * a token that is not part of the value (a copy created by the validation, ...)
 * @param arena
 * @param tokens value tokens, see {@link collectTokens}
 * @param errors
 * @param options
 */
function bindErrors(arena, tokens, errors, options) {
    const result = [];
    for (let i = 0; i < errors.length; i++) {
        const error = errors[i];
        let node = -1;
        let location = -1;
        if (error.node != null) {
            node = tokens.indexOf(error.node);
            if (node === -1) {
                return null;
            }
        }
        if (error.location != null) {
            // the location is computed from a token of the value: the error node, the last token, ...
            if (node !== -1 &&
                // inlined: options.source!.getSourceLocation(arena.getSpanStart(tokens[node]))
                sameLocation(error.location, [
                    options.source.file,
                    ...options.source.lineStarts.getOffsets(arena.getSpanStart(tokens[node])),
                ])) {
                location = node;
            }
            else {
                for (let k = 0; k < tokens.length; k++) {
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(tokens[k]))
                    if (sameLocation(error.location, [
                        options.source.file,
                        ...options.source.lineStarts.getOffsets(arena.getSpanStart(tokens[k])),
                    ])) {
                        location = k;
                        break;
                    }
                }
                if (location === -1) {
                    return null;
                }
            }
        }
        // the node and the location keep their place in the keys: they are replaced when the errors are rebuilt, the
        // rebuilt errors have the same shape as the errors of a validation
        result.push({ error: { ...error }, node, location });
    }
    return result;
}
/**
 * rebuild the errors of a cached failed validation with the tokens of the value
 * @param arena
 * @param tokens value tokens, see {@link collectTokens}
 * @param errors
 * @param options
 */
function rebuildErrors(arena, tokens, errors, options) {
    const result = [];
    for (let i = 0; i < errors.length; i++) {
        const error = { ...errors[i].error };
        if (errors[i].node !== -1) {
            error.node = tokens[errors[i].node];
        }
        if (errors[i].location !== -1) {
            // inlined: options.source!.getSourceLocation(arena.getSpanStart(tokens[errors[i].location]))
            error.location = [
                options.source.file,
                ...options.source.lineStarts.getOffsets(arena.getSpanStart(tokens[errors[i].location])),
            ];
        }
        result.push(error);
    }
    return result;
}
/**
 * the value tokens and their descendants
 * @param arena
 * @param tokens
 */
function valueTokens(arena, tokens) {
    const result = [];
    for (let i = 0; i < tokens.length; i++) {
        collectTokens(arena, tokens[i], result);
    }
    return result;
}
/**
 * the compiled matchers of the syntaxes, null when the syntaxes are not compiled
 */
const compiledMatchers = new WeakMap();
/**
 * true if the value is valid according to the compiled matcher of the syntax. false: the interpreter must validate it
 * (the value may be valid). the value must be encoded (see {@link encodeToken})
 * @param arena
 * @param syntaxes
 * @param tokens
 * @param options
 */
function compiledVerdict(arena, syntaxes, tokens, options) {
    if (encodingBail) {
        return false;
    }
    let matcher = compiledMatchers.get(syntaxes);
    if (matcher === undefined) {
        const key = syntaxKey(syntaxes);
        matcher = key === null ? null : compiledMatcher(key);
        compiledMatchers.set(syntaxes, matcher);
    }
    if (matcher === null) {
        return false;
    }
    if (!matchCompiled(arena, matcher, tokens, options)) {
        return false;
    }
    return true;
}
/**
 * the trace of the last value validated by {@link matchDeclarationSyntax}, null when it was not traced
 */
let validationTrace = null;
/**
 * true if `none` is a <custom-ident> in the definition being validated: `none` is special only when the definition lists
 * it as a keyword. `font-family: none` and `grid-row-start: none` are identifiers, `transition-property: none, a` is
 * invalid. set by the validation of a definition (see {@link enterDefinition}), it is the value of the outermost one
 */
let noneIsIdent = false;
/**
 * the number of definitions being validated, see {@link enterDefinition}. the syntaxes matched inside a definition are
 * the syntaxes it references
 */
let definitionDepth = 0;
/**
 * start the validation of a definition: {@link noneIsIdent} is set by the outermost definition. the validation is ended
 * with {@link leaveDefinition}
 * @param syntaxes the definition
 * @returns the value of noneIsIdent to restore
 */
function enterDefinition(syntaxes) {
    const outer = noneIsIdent;
    if (definitionDepth++ === 0 && syntaxes != null) {
        noneIsIdent = !definesNone(syntaxes);
    }
    return outer;
}
/**
 * end the validation of a definition, see {@link enterDefinition}
 * @param outer the value returned by enterDefinition()
 */
function leaveDefinition(outer) {
    definitionDepth--;
    noneIsIdent = outer;
}
/**
 * the definitions that list `none` as a keyword, see {@link definesNone}
 */
const noneDefinitions = new WeakMap();
/**
 * true if a definition lists `none` as a keyword, in its own syntax: the referenced syntaxes are not searched.
 * `transition-property: none | <single-transition-property>#` lists it, `grid-row-start: <grid-line>` does not. a
 * syntax that is a reference (`<'transition-property'>`, see matchSyntax()) is the definition it references
 * @param syntaxes the definition
 */
function definesNone(syntaxes) {
    let result = noneDefinitions.get(syntaxes);
    if (result === undefined) {
        const referenced = referencedDefinition(syntaxes);
        if (referenced !== null) {
            result = definesNone(referenced);
            noneDefinitions.set(syntaxes, result);
            return result;
        }
        const visited = new Set();
        const search = (value) => {
            if (value == null || typeof value !== "object" || visited.has(value)) {
                return false;
            }
            visited.add(value);
            if (Array.isArray(value)) {
                return value.some(search);
            }
            const token = value;
            if (token.typ === ValidationTokenEnum.Keyword && equalsIgnoreCase(token.val, "none")) {
                return true;
            }
            return Object.values(value).some(search);
        };
        result = search(syntaxes);
        noneDefinitions.set(syntaxes, result);
    }
    return result;
}
/**
 * the definition referenced by a syntax that is a single reference without a multiplier: `<'transition-property'>` is
 * the syntax of `transition-property`, `<grid-line>` the syntax of the type. null for another syntax, or a built-in type
 * (`<length>`)
 * @param syntaxes
 */
function referencedDefinition(syntaxes) {
    if (syntaxes.length !== 1) {
        return null;
    }
    const token = syntaxes[0];
    if ((token.typ !== ValidationTokenEnum.DeclarationType && token.typ !== ValidationTokenEnum.PropertyType) ||
        token.isList ||
        token.isRepeatable ||
        token.isRepeatableAtLeastOnce ||
        token.isOptional ||
        token.match != null ||
        token.range != null) {
        return null;
    }
    const referenced = getParsedSyntax(token.typ === ValidationTokenEnum.DeclarationType
        ? ValidationSyntaxGroupEnum.Declarations
        : ValidationSyntaxGroupEnum.Syntaxes, token.val);
    return referenced === syntaxes ? null : referenced;
}
/**
 * match the tokens of a value with the compiled matcher of a definition, the interpreter is not used: see
 * {@link compiledVerdict}. `none` is a keyword or an identifier of the definition, see {@link enterDefinition}
 * @param arena
 * @param key the definition, `group/name` (see {@link syntaxKey})
 * @param syntaxes the syntax being validated
 * @param tokens the value tokens
 * @param options
 * @returns true if the value is valid, false if the interpreter must validate it: the definition is not compiled, the
 * value contains a substitution function that the compiled matcher does not match, or the compiled matcher rejects it
 */
function matchCompiledDefinition(arena, key, syntaxes, tokens, options) {
    const matcher = compiledMatcher(key);
    if (matcher === null) {
        return false;
    }
    encodingLength = 0;
    encodingHash = 0x811c9dc5;
    encodingBail = false;
    encodingSubstitution = false;
    for (let i = 0; i < tokens.length; i++) {
        encodeToken(arena, tokens[i]);
    }
    if (encodingBail) {
        return false;
    }
    const outer = enterDefinition(syntaxes);
    try {
        return matchCompiled(arena, matcher, tokens, options);
    }
    finally {
        leaveDefinition(outer);
    }
}
/**
 * the trace of the last value validated by {@link matchDeclarationSyntax} (see `Features.TRACE_VALIDATION`), null when
 * it was not traced. the trace is returned once
 */
function takeValidationTrace() {
    const trace = validationTrace;
    validationTrace = null;
    return trace;
}
/**
 * validate the value of a declaration. a value that has already been validated for the same syntax in the same arena
 * (same encoding, see {@link encodeToken}) is not validated again: `width: 10px` is validated once, whatever the number
 * of rules that contain it. the failed validations are cached too: their errors are rebuilt with the tokens of the value
 * @param arena
 * @param syntaxes declaration syntax
 * @param tokens value tokens
 * @param options
 */
function matchDeclarationSyntax(arena, syntaxes, tokens, options) {
    const result = matchDefinition(arena, syntaxes, tokens, options);
    if (result.success || userSyntaxCount === 0) {
        return result;
    }
    // the user syntax of the property is matched when its definition does not match, see addUserSyntax()
    const user = userSyntax(syntaxes);
    if (user === null) {
        return result;
    }
    const extended = matchDefinition(arena, user, tokens, options);
    return extended.success ? extended : result;
}
/**
 * validate the tokens of a declaration value with a syntax, see {@link matchDeclarationSyntax}
 * @param arena
 * @param syntaxes
 * @param tokens
 * @param options
 */
function matchDefinition(arena, syntaxes, tokens, options) {
    const outer = enterDefinition(syntaxes);
    try {
        return validateDefinition(arena, syntaxes, tokens, options);
    }
    finally {
        leaveDefinition(outer);
    }
}
/**
 * {@link matchDefinition}, once `none` is known to be a keyword or an identifier of the definition, see
 * {@link enterDefinition}
 * @param arena
 * @param syntaxes
 * @param tokens
 * @param options
 */
function validateDefinition(arena, syntaxes, tokens, options) {
    validationTrace = null;
    encodingLength = 0;
    encodingHash = 0x811c9dc5;
    encodingBail = false;
    encodingSubstitution = false;
    for (let i = 0; i < tokens.length; i++) {
        encodeToken(arena, tokens[i]);
    }
    const cached = findValidation(arena, syntaxes);
    const tracing = options.traceValidation === true;
    // a substitution function (var(), env(), ...) is validated by the interpreter: the compiled matcher traces it
    const substituted = encodingSubstitution || encodingBail;
    // the trace is captured once per value: it is shared by the values that have the same encoding (the same tokens),
    // see the validation cache. a valid value is traced (see traceValid())
    if (tracing && cached != null && cached.valid) {
        if (cached.trace === undefined) {
            const key = syntaxKey(syntaxes);
            cached.trace = key === null ? null : traceValid(arena, key, tokens, options);
        }
        validationTrace = cached.trace;
        return cachedValidMatch;
    }
    if (tracing && cached == null && !substituted) {
        const key = syntaxKey(syntaxes);
        const trace = key === null ? null : traceCompiled(arena, key, tokens, options);
        if (trace !== null) {
            cacheValidation(arena, syntaxes, storeEncoding(arena), encodingLength, encodingHash, true, null, trace);
            validationTrace = trace;
            return cachedValidMatch;
        }
    }
    if (cached == null && compiledVerdict(arena, syntaxes, tokens, options)) {
        const offset = storeEncoding(arena);
        const key = tracing ? syntaxKey(syntaxes) : null;
        const trace = tracing
            ? key === null
                ? null
                : traceValid(arena, key, tokens, options)
            : undefined;
        cacheValidation(arena, syntaxes, offset, encodingLength, encodingHash, true, null, trace);
        validationTrace = trace ?? null;
        return cachedValidMatch;
    }
    if (cached != null) {
        if (cached.valid) {
            return cachedValidMatch;
        }
        if (cached.errors != null) {
            return {
                success: false,
                valid: true,
                context: null,
                token: null,
                syntaxToken: null,
                errors: rebuildErrors(arena, valueTokens(arena, tokens), cached.errors, options),
            };
        }
    }
    // the encoding is stored before the validation, which may encode other values
    const length = encodingLength;
    const offset = storeEncoding(arena);
    const hash = encodingHash;
    const result = matchAllSyntaxes(arena, syntaxes, createValidationContext(arena, tokens), options);
    if (result.success) {
        let trace = undefined;
        if (tracing) {
            const key = syntaxKey(syntaxes);
            trace = key === null ? null : traceValid(arena, key, tokens, options);
            validationTrace = trace;
        }
        cacheValidation(arena, syntaxes, offset, length, hash, true, null, trace);
    }
    else {
        const errors = bindErrors(arena, valueTokens(arena, tokens), result.errors, options);
        if (cached != null) {
            // failure cached without its errors
            cached.errors = errors;
        }
        else {
            cacheValidation(arena, syntaxes, offset, length, hash, false, errors);
        }
    }
    return result;
}
/**
 * validate the value tokens of a declaration node, see {@link matchDeclarationSyntax}. the successful and the failed
 * validations are cached
 * @param arena
 * @param syntaxes declaration syntax
 * @param declaration declaration node
 * @param options
 * @returns true if the value is valid
 */
function isValidDeclarationValue(arena, syntaxes, declaration, options) {
    const outer = enterDefinition(syntaxes);
    try {
        return isValidValue(arena, syntaxes, declaration, options);
    }
    finally {
        leaveDefinition(outer);
    }
}
/**
 * {@link isValidDeclarationValue}, once `none` is known to be a keyword or an identifier of the definition, see
 * {@link enterDefinition}
 * @param arena
 * @param syntaxes
 * @param declaration
 * @param options
 */
function isValidValue(arena, syntaxes, declaration, options) {
    encodingLength = 0;
    encodingHash = 0x811c9dc5;
    encodingBail = false;
    encodingSubstitution = false;
    for (let token = arena.firstToken[declaration]; token !== 0; token = arena.nextSibling[token]) {
        encodeToken(arena, token);
    }
    const cached = findValidation(arena, syntaxes);
    if (cached != null) {
        return cached.valid;
    }
    if (compiledVerdict(arena, syntaxes, arena.tokens(declaration), options)) {
        cacheValidation(arena, syntaxes, storeEncoding(arena), encodingLength, encodingHash, true, null);
        return true;
    }
    // the encoding is stored before the validation, which may encode other values
    const length = encodingLength;
    const offset = storeEncoding(arena);
    const hash = encodingHash;
    const valid = matchAllSyntaxes(arena, syntaxes, createValidationContext(arena, arena.tokens(declaration)), options).success;
    // the errors are not needed: they are computed if a declaration with the same value is validated by the parser
    cacheValidation(arena, syntaxes, offset, length, hash, valid, null);
    return valid;
}
/**
 * the syntaxes being matched and the token they are matched at (a stack, see {@link enterSyntax}): a syntax that is
 * matched again at the same token while it is being matched is a cyclic definition. the matched syntaxes are set to
 * null. the entries of a call of {@link matchAllSyntaxes} start at {@link visitedBase}
 */
let visitedTokens = new Int32Array(256);
/**
 * see {@link visitedTokens}
 */
const visitedSyntaxes = [];
/**
 * number of entries of {@link visitedTokens}
 */
let visitedLength = 0;
/**
 * first entry of the current call of {@link matchAllSyntaxes}
 */
let visitedBase = 0;
/**
 * true if a syntax is being matched at a token
 * @param token
 * @param syntax
 */
function isVisited(token, syntax) {
    for (let i = visitedBase; i < visitedLength; i++) {
        if (visitedTokens[i] === token && visitedSyntaxes[i] === syntax) {
            return true;
        }
    }
    return false;
}
/**
 * record that a syntax is being matched at a token
 * @param token
 * @param syntax
 * @returns the entry, released when the syntax is no longer being matched (`visitedLength = entry`)
 */
function enterSyntax(token, syntax) {
    if (visitedLength === visitedTokens.length) {
        const tokens = new Int32Array(visitedTokens.length * 2);
        tokens.set(visitedTokens);
        visitedTokens = tokens;
    }
    visitedTokens[visitedLength] = token;
    visitedSyntaxes[visitedLength] = syntax;
    return visitedLength++;
}
/**
 * matches all syntaxes
 * @param arena
 * @param syntaxes
 * @param context
 * @param options
 * @returns
 */
function matchAllSyntaxes(arena, syntaxes, context, options) {
    // the syntaxes being matched are tracked per call: the syntaxes being matched by the caller are not seen
    const base = visitedBase;
    const length = visitedLength;
    // the result object is passed to the matching functions, which fill it
    const out = createMatch();
    // the outermost call validates a definition, see enterDefinition()
    const outer = enterDefinition(syntaxes);
    let result;
    visitedBase = visitedLength;
    try {
        result = matchSyntax(arena, syntaxes, context, options, out);
    }
    finally {
        visitedBase = base;
        visitedLength = length;
        leaveDefinition(outer);
    }
    if (syntaxes != null && result.success && result.syntaxToken != null) {
        const index = syntaxes.indexOf(result.syntaxToken);
        if (index !== -1) {
            const mandatory = findMandatorySyntax(syntaxes, index);
            if (mandatory !== -1) {
                return setMatch(out, false, result.valid, result.token, result.context, syntaxes[mandatory], ownErrors(result.errors));
            }
        }
    }
    // the syntaxes are exhausted, the tokens must be consumed: `color: red blue`
    if (syntaxes != null && result.success && !result.context.done()) {
        const token = result.context.peek();
        return setMatch(out, false, result.valid, token, result.context, null, [
            {
                action: "drop",
                message: "unexpected token",
                node: token,
                // inlined: options.source!.getSourceLocation(arena.getSpanStart(token))
                location: [options.source.file, ...options.source.lineStarts.getOffsets(arena.getSpanStart(token))],
            },
        ]);
    }
    return setMatch(out, result.success, result.valid, result.token, result.context, !result.success ? result.syntaxToken : null, !result.success && result.errors.length === 0
        ? [
            {
                action: "drop",
                message: result.errors[0]?.message || "could not match syntax",
                node: result.token,
                syntax: result.syntaxToken,
                // inlined: options.source!.getSourceLocation(arena.getSpanStart(result.token ?? (context.tokens[context.tokens.length - 1] as Token)))
                location: [
                    options.source.file,
                    ...options.source.lineStarts.getOffsets(arena.getSpanStart(result.token ?? context.tokens[context.tokens.length - 1])),
                ],
            },
        ]
        : ownErrors(result.errors));
}
/**
 * number of the mandatory commas of a list item: the items of `[ <number [0,1]>, <number> ]#{2}` span two values
 * @param syntax
 */
function countItemCommas(syntax) {
    let count = 0;
    if (syntax.typ === ValidationTokenEnum.Bracket) {
        for (const token of syntax.chi) {
            if (token.typ === ValidationTokenEnum.Comma) {
                count++;
            }
        }
    }
    return count;
}
/**
 * matches a list of syntaxes
 * @param arena
 * @param syntax
 * @param context
 * @param options
 * @returns
 */
function matchListSyntax(arena, syntax, context, options) {
    const { isList, match, isOptional, ...rest } = syntax;
    let success;
    let result = null;
    let tmpResult;
    let count = 0;
    let range;
    let done = false;
    // an item that contains commas spans several comma separated values
    const commas = countItemCommas(rest);
    // the last token of the last item, when a comma follows it: a comma is followed by an item, the comma that is not
    // followed by an item is not part of the list. `a,` is not `<ident>#`
    let previous = null;
    success = false;
    do {
        range = context.peekRange(EnumToken.CommaTokenType, 1 + commas);
        tmpResult = matchSyntax(arena, [rest], createValidationContext(arena, 
        // inlined: arena.typeOf(range.at(-1))
        arena.dataTypes[range.at(-1)] === EnumToken.CommaTokenType ? range.slice(0, -1) : range), options);
        if (tmpResult.success && !tmpResult.context.done()) {
            // the item does not match all the tokens before the next comma: the list ends with this item, the next
            // syntaxes match the remaining tokens. `<ident># from <ident>` matches `a, b from c`
            const current = tmpResult.context.current();
            if (current != null) {
                count++;
                success = true;
                result = tmpResult;
                context.update(current);
            }
            break;
        }
        if (tmpResult.success) {
            count++;
            success = true;
            result = tmpResult;
            if (Number.isFinite(match?.max?.val) && count === match.max.val) {
                context.update(
                // inlined: arena.typeOf(range.at(-1))
                arena.dataTypes[range.at(-1)] === EnumToken.CommaTokenType ? range.at(-2) : range.at(-1));
                break;
            }
            else {
                // inlined: arena.typeOf(range.at(-1))
                previous =
                    arena.dataTypes[range.at(-1)] === EnumToken.CommaTokenType
                        ? range.at(-2)
                        : null;
                context.update(range.at(-1));
            }
            done = context.done();
            // a trailing comma
            if (done && previous != null) {
                context.update(previous);
            }
        }
        else if (previous != null) {
            // the comma is not followed by an item
            context.update(previous);
        }
    } while (tmpResult.success && !done);
    // <foo>#{2}: too few items
    if (result != null && match?.min?.val != null && count < match.min.val) {
        result = null;
    }
    return result == null
        ? {
            success: false,
            valid: true,
            context,
            token: context.peek(),
            syntaxToken: syntax,
            errors: [],
        }
        : {
            ...result,
            success,
            context,
            token: context.peek(),
        };
}
/**
 * matches a list of syntaxes
 * @param arena
 * @param syntax
 * @param context
 * @param options
 * @returns
 */
function matchOccurenceSyntax(arena, syntax, context, options) {
    const { match, ...rest } = syntax;
    let result = null;
    let tmpResult;
    let count = 0;
    do {
        tmpResult = matchSyntax(arena, [rest], context.slice(), options);
        if (tmpResult.success) {
            count++;
            result = tmpResult;
            if (tmpResult.context.done()) {
                context.end();
                break;
            }
            // no token matched. the indexes of the contexts are not comparable: the result context is a slice
            if (tmpResult.context.current() === context.current()) {
                break;
            }
            context.update(tmpResult.context.current());
            if (match?.max?.val != null && Number.isFinite(match?.max?.val) && count === match.max.val) {
                break;
            }
        }
    } while (tmpResult.success && !context.done());
    if (result == null ||
        (match != null &&
            (count < match.min.val || (Number.isFinite(match.max?.val) && count > match.max.val)))) {
        return {
            success: false,
            errors: [
                {
                    action: "drop",
                    message: "could not match syntax",
                    node: context.peek(),
                    // location: options.source!.getSourceLocation(context.peek()?.[LOCSTA]),
                },
            ],
            syntaxToken: null,
            valid: true,
            context,
            token: null,
        };
    }
    return result;
}
/**
 * matches a list of syntaxes
 * @param syntaxes
 * @param context
 * @param options
 * @returns
 */
/**
 * index of the first syntax that must be matched, starting at index. -1 if the remaining syntaxes may match no token
 * @param syntaxes
 * @param index
 */
function findMandatorySyntax(syntaxes, index) {
    for (let i = index; i < syntaxes.length; i++) {
        if (!isNullable(syntaxes[i])) {
            return i;
        }
    }
    return -1;
}
/**
 * true if a token is a literal number or dimension of a syntax: `0`, `90deg`. the unit is case-insensitive
 * @param arena
 * @param token
 * @param syntax
 */
function isLiteralNumber(arena, token, syntax) {
    if (arena.hasFraction(token) || arena.numericValue[token] !== syntax.val) {
        return false;
    }
    if (syntax.typ === ValidationTokenEnum.Number) {
        return arena.dataTypes[token] === EnumToken.NumberTokenType;
    }
    const type = EnumToken[syntax.unit];
    return (arena.dataTypes[token] === type &&
        equalsIgnoreCase(arena.resolveString(arena.unit[token]), syntax.unitText));
}
/**
 * true if a numeric token is in the range of the syntax: `<integer [1,∞]>`
 * @param arena
 * @param token
 * @param syntax
 */
function isInRange(arena, token, syntax) {
    if (syntax.range == null ||
        arena.dataTypes[token] === EnumToken.MathFunctionTokenType ||
        arena.dataTypes[token] === EnumToken.MathFunctionTokenDefType ||
        isWildCardType(arena.dataTypes[token])) {
        return true;
    }
    const range = syntax.range;
    // a null lower bound is -∞
    let success = !arena.hasFraction(token) && (range.min == null || arena.numericValue[token] >= range.min.val);
    if (range.min?.typ === ValidationTokenEnum.Dimension) {
        success =
            arena.dataTypes[token] ===
                EnumToken[
                // @ts-expect-error
                range.min.unit];
    }
    if (success && range.max != null) {
        success = arena.numericValue[token] <= range.max.val;
    }
    return success;
}
/**
 * the validation syntax of a function token (`name()`): looked up once per function name
 * @param arena
 * @param token
 */
function functionSyntax(arena, token) {
    const previousSyntaxArena = syntaxArena;
    syntaxArena = arena;
    const syntax = arena.stringDerived(arena.stringValue[token], 0 /* StringDerived.FunctionSyntax */, computeFunctionSyntax);
    // the arena is not kept after the parse: the previous arena is restored (a nested call)
    syntaxArena = previousSyntaxArena;
    return syntax;
}
/**
 * the arena of the function names read by {@link computeFunctionSyntax} and {@link computeSelectorFunctionSyntax}:
 * the functions passed to the string table are not closures (no allocation per call)
 */
let syntaxArena = null;
/**
 * see {@link functionSyntax}
 * @param id
 */
function computeFunctionSyntax(id) {
    return getParsedSyntax(ValidationSyntaxGroupEnum.Syntaxes, syntaxArena.resolveString(id) + "()");
}
/**
 * see {@link selectorFunctionSyntax}
 * @param id
 */
function computeSelectorFunctionSyntax(id) {
    return getParsedSyntax(ValidationSyntaxGroupEnum.Selectors, lowercase(syntaxArena.resolveString(id)) + "()");
}
/**
 * match the arguments of a pseudo function with its user syntaxes (see `addUserSyntax()`): matched when they do not
 * match its syntax
 * @param arena
 * @param token the pseudo function
 * @param tokens
 * @param start the index of the first argument, see {@link createValidationContext}
 * @param end the index of the last argument, -1 for all the tokens
 * @param options
 * @returns true if a user syntax matches the arguments
 */
function matchUserSelector(arena, token, tokens, start, end, options) {
    if (userSyntaxCount === 0) {
        return false;
    }
    for (const syntax of userSelectorSyntaxes(selectorFunctionSyntax(arena, token)) ?? []) {
        const context = end === -1 ? createValidationContext(arena, tokens) : createValidationContext(arena, tokens, start, end);
        if (matchAllSyntaxes(arena, syntax[0]?.chi ?? [], context, options).success) {
            return true;
        }
    }
    return false;
}
/**
 * the validation syntax of a selector function token (`:name()`): looked up once per function name
 * @param arena
 * @param token
 */
function selectorFunctionSyntax(arena, token) {
    const previousSyntaxArena = syntaxArena;
    syntaxArena = arena;
    const syntax = arena.stringDerived(arena.stringValue[token], 1 /* StringDerived.SelectorFunctionSyntax */, computeSelectorFunctionSyntax);
    // the arena is not kept after the parse: the previous arena is restored (a nested call)
    syntaxArena = previousSyntaxArena;
    return syntax;
}
/**
 * true if the arguments of a substitution function are valid, like matchSyntax() validates them before it matches the
 * function as a wildcard:
 * - a function whose arguments are its children: the arguments of `var()` and `attr()` match their syntax (`var(x)` is
 *   not valid), the arguments of `env()`, `if()` and the custom function calls are not validated
 * - a function whose arguments follow it (`WildCardFunctionTokenDefType`, `AttrFunctionTokenDefType`): its arguments
 *   match its syntax, the arguments of a custom function call are not validated
 *
 * the encoding of the value being validated is kept (see {@link compiledVerdict})
 * @param arena
 * @param token the substitution function
 * @param args the arguments that follow the function, without its closing parenthesis. null when they are its children
 * @param options
 *
 * @internal
 */
function isValidSubstitution(arena, token, args, options) {
    const type = arena.dataTypes[token];
    if (args === null
        ? !((type === EnumToken.WildCardFunctionTokenType &&
            arena.resolveString(arena.stringValue[token]) === "var") ||
            type === EnumToken.AttrFunctionTokenType)
        : type !== EnumToken.WildCardFunctionTokenDefType && type !== EnumToken.AttrFunctionTokenDefType) {
        return true;
    }
    if (isCommonVar(arena, token, args)) {
        return true;
    }
    return matchSubstitutionArguments(arena, token, args, options);
}
/**
 * true if a `var()` has the arguments of most values: a custom property name, then nothing or a comma and a fallback
 * (`var(--a)`, `var(--a, 1px)`). the fallback is a `<declaration-value>?`: it matches any token, the bad tokens excepted
 * @param arena
 * @param token
 * @param args see {@link isValidSubstitution}
 */
function isCommonVar(arena, token, args) {
    if ((arena.dataTypes[token] !== EnumToken.WildCardFunctionTokenType &&
        arena.dataTypes[token] !== EnumToken.WildCardFunctionTokenDefType) ||
        arena.resolveString(arena.stringValue[token]) !== "var") {
        return false;
    }
    const tokens = args ?? arena.tokens(token);
    // the position of the significant token: 0 the name, 1 the comma
    let position = 0;
    for (let i = 0; i < tokens.length; i++) {
        const type = arena.dataTypes[tokens[i]];
        if (type === EnumToken.WhitespaceTokenType || type === EnumToken.CommentTokenType) {
            continue;
        }
        if (position === 0) {
            if (type !== EnumToken.DashedIdenTokenType) {
                return false;
            }
        }
        else if (position === 1) {
            if (type !== EnumToken.CommaTokenType) {
                return false;
            }
        }
        else if (type === EnumToken.BadStringTokenType ||
            type === EnumToken.BadCommentTokenType ||
            type === EnumToken.BadCdoTokenType ||
            type === EnumToken.BadUrlTokenType ||
            type === EnumToken.ImportantTokenType) {
            return false;
        }
        position++;
    }
    return position > 0;
}
/**
 * validate the arguments of a substitution function with the interpreter, see {@link isValidSubstitution}
 * @param arena
 * @param token
 * @param args
 * @param options
 */
function matchSubstitutionArguments(arena, token, args, options) {
    const length = encodingLength;
    const hash = encodingHash;
    const bail = encodingBail;
    const substitution = encodingSubstitution;
    const saved = encoding.slice(0, length);
    try {
        const result = matchSyntax(arena, functionSyntax(arena, token)?.[0]?.chi, createValidationContext(arena, args ?? arena.tokens(token)), options);
        // the arguments that follow the function are not required to be all matched, see matchSyntax()
        return result.success && (args !== null || result.context.done());
    }
    finally {
        encoding.set(saved);
        encodingLength = length;
        encodingHash = hash;
        encodingBail = bail;
        encodingSubstitution = substitution;
    }
}
/**
 * the wildcard functions being matched with a syntax, see {@link matchWildCardFunction}
 */
const wildCardProbes = new Map();
/**
 * var(), env(), if() and the custom function calls may be substituted by any number of values. the function is matched:
 * - as a part of the syntax at index: `var(--color) 65%` is matched by `<linear-color-stop>` (`<color>` is the function)
 * - as the syntax at index, or as all the remaining syntaxes when it is the last token
 *
 * the next syntaxes must match the tokens that follow. otherwise, the syntax at index is skipped if it is optional and
 * the function is matched with the next syntax
 * @param arena
 * @param syntaxes
 * @param index index of the syntax matched by the function
 * @param context
 * @param token the function token
 * @param end last token of the function
 * @param options
 * @param out
 * @returns the result, null if the syntax at index is skipped
 */
function matchWildCardFunction(arena, syntaxes, index, context, token, end, options, out) {
    let errors = noErrors;
    const candidates = [];
    // the function is a part of the syntax. a keyword, a comma, ... is matched by the function
    if (syntaxes[index].typ !== ValidationTokenEnum.Keyword &&
        syntaxes[index].typ !== ValidationTokenEnum.Comma &&
        syntaxes[index].typ !== ValidationTokenEnum.Separator &&
        syntaxes[index].typ !== ValidationTokenEnum.StringToken &&
        syntaxes[index].typ !== ValidationTokenEnum.OpenParenthesis &&
        syntaxes[index].typ !== ValidationTokenEnum.CloseParenthesis) {
        const previous = wildCardProbes.get(token);
        let probe;
        wildCardProbes.set(token, syntaxes[index]);
        try {
            probe = matchSyntax(arena, [syntaxes[index]], context.slice(), options);
        }
        finally {
            if (previous == null) {
                wildCardProbes.delete(token);
            }
            else {
                wildCardProbes.set(token, previous);
            }
        }
        if (probe.success) {
            if (probe.context.done()) {
                // the syntax matched all the tokens: the remaining syntaxes must be optional
                if (findMandatorySyntax(syntaxes, index + 1) === -1) {
                    context.end();
                    return setMatch(out, true, probe.valid, null, context, null, probe.errors);
                }
            }
            else if (probe.context.current() != null) {
                // the syntax matched some tokens
                candidates.push(probe.context);
            }
        }
    }
    // the function is the syntax
    const next = context.slice();
    next.update(end);
    if (next.done()) {
        // all the remaining syntaxes
        context.end();
        return setMatch(out, true, true, null, context, null, noErrors);
    }
    candidates.push(next);
    for (const candidate of candidates) {
        const rest = matchSyntax(arena, syntaxes.slice(index + 1), candidate.slice(), options);
        if (rest.success) {
            if (rest.context.done()) {
                context.end();
            }
            else {
                context.update(rest.context.current() ?? candidate.current());
            }
            return setMatch(out, true, rest.valid, rest.token, context, null, rest.errors);
        }
        errors = rest.errors;
    }
    if (isNullable(syntaxes[index])) {
        return null;
    }
    return setMatch(out, false, true, token, context, syntaxes[index], errors);
}
/**
 * the tokens are consumed: the match succeeds if the remaining syntaxes, starting at index, are optional.
 * `[ <number [0,1]>, <number> ]` does not match `.2`
 * @param out
 * @param syntaxes
 * @param index index of the next syntax
 * @param valid
 * @param token
 * @param context
 * @param errors
 */
function setDoneMatch(out, syntaxes, index, valid, token, context, errors) {
    const mandatory = findMandatorySyntax(syntaxes, index);
    if (mandatory !== -1) {
        return setMatch(out, false, valid, token, context, syntaxes[mandatory], noErrors);
    }
    return setMatch(out, true, valid, token, context, syntaxes[index] ?? null, errors);
}
/**
 * matches a list of syntaxes
 * @param arena
 * @param syntaxes
 * @param context
 * @param options
 * @param out
 * @returns
 */
function matchSyntax(arena, syntaxes, context, options, out = createMatch()) {
    if (syntaxes == null) {
        return setMatch(out, true, false, context.peek(), context, null, noErrors);
    }
    let i = -1;
    let success = false;
    let token = null;
    let result = null;
    let isOptional;
    if (context.tokens.length === 1 &&
        arena.dataTypes[context.tokens[0]] === EnumToken.IdenTokenType &&
        isCssWideKeyword(arena.resolveString(arena.stringValue[context.tokens[0]]))) {
        context.end();
        return setMatch(out, true, true, context.peek(), context, null, noErrors);
    }
    while (++i < syntaxes.length) {
        if (syntaxes[i].typ === ValidationTokenEnum.Whitespace) {
            continue;
        }
        isOptional =
            (syntaxes[i].isOptional === true ||
                syntaxes[i].isRepeatable === true ||
                syntaxes[i].isRepeatable === true) &&
                !syntaxes[i].isMandatatoryGroup;
        token = context.peek();
        if (token == null) {
            // the remaining syntaxes must be optional: `<a>? <b>`
            const mandatory = findMandatorySyntax(syntaxes, isOptional ? i + 1 : i);
            if (mandatory !== -1) {
                return setMatch(out, false, true, null, context, syntaxes[mandatory], [
                    {
                        action: "drop",
                        message: "could not match syntax",
                        node: null,
                        syntax: syntaxes[mandatory],
                    },
                ]);
            }
            break;
        }
        // var() and attr(): their arguments are validated, then they are matched like a wildcard function
        if (((arena.dataTypes[token] === EnumToken.WildCardFunctionTokenType &&
            arena.resolveString(arena.stringValue[token]) === "var") ||
            arena.dataTypes[token] === EnumToken.AttrFunctionTokenType) &&
            wildCardProbes.get(token) !== syntaxes[i]) {
            result = matchSyntax(arena, functionSyntax(arena, token)?.[0]?.chi, createValidationContext(arena, arena.tokens(token)), options, out);
            if (result.success && result.context.done()) {
                const wildCardResult = matchWildCardFunction(arena, syntaxes, i, context, token, token, options, out);
                if (wildCardResult == null) {
                    continue;
                }
                return wildCardResult;
            }
        }
        // a custom function call (`--fn()`) is substituted by the result of the function: like var(), it may be
        // substituted by any number of values
        if ((arena.dataTypes[token] === EnumToken.CustomFunctionTokenType ||
            arena.dataTypes[token] === EnumToken.CustomFunctionTokenDefType) &&
            wildCardProbes.get(token) !== syntaxes[i]) {
            const wildCardResult = matchWildCardFunction(arena, syntaxes, i, context, token, 
            // the arguments of the call are not validated: they are the arguments of the custom function
            arena.dataTypes[token] === EnumToken.CustomFunctionTokenDefType
                ? trimArray(arena, context.peekRange()).at(-1)
                : token, options, out);
            if (wildCardResult == null) {
                continue;
            }
            return wildCardResult;
        }
        if ((arena.dataTypes[token] === EnumToken.WildCardFunctionTokenDefType ||
            arena.dataTypes[token] === EnumToken.AttrFunctionTokenDefType) &&
            wildCardProbes.get(token) !== syntaxes[i]) {
            const range = trimArray(arena, context.peekRange());
            result = matchSyntax(arena, functionSyntax(arena, token)?.[0]?.chi, createValidationContext(arena, range, 1, range.length - 1), options, out);
            if (result.success) {
                const wildCardResult = matchWildCardFunction(arena, syntaxes, i, context, token, range.at(-1), options, out);
                if (wildCardResult == null) {
                    continue;
                }
                return wildCardResult;
            }
        }
        if (syntaxes[i].isRepeatableAtLeastOnce || syntaxes[i].isRepeatable) {
            result = matchRepeatableSyntax(arena, syntaxes[i], context.slice(), options);
            if (result.success) {
                if (result.context.done()) {
                    context.end();
                    return setDoneMatch(out, syntaxes, i + 1, result.valid, result.token, result.context, result.errors);
                }
                context.update(result.context.current());
                continue;
            }
            if (isOptional) {
                continue;
            }
            return result;
        }
        if (syntaxes[i].isList) {
            result = matchListSyntax(arena, syntaxes[i], context.slice(), options);
            if (result.success) {
                if (result.context.done()) {
                    context.end();
                    return setDoneMatch(out, syntaxes, i + 1, true, null, context, result.errors);
                }
                context.update(result.context.current());
                continue;
            }
            if (isOptional) {
                continue;
            }
            return setMatch(out, false, true, token, context, syntaxes[i], result.errors);
        }
        if (syntaxes[i].match != null) {
            result = matchOccurenceSyntax(arena, syntaxes[i], context.slice(), options);
            if (result.success) {
                if (result.context.done()) {
                    context.end();
                    return setDoneMatch(out, syntaxes, i + 1, result.valid, result.token, context, result.errors);
                }
                context.update(result.context.current());
                continue;
            }
            if (isOptional) {
                continue;
            }
            return setMatch(out, false, true, token, context, syntaxes[i], result.errors);
        }
        if (isVisited(token, syntaxes[i])) {
            // cyclic definition
            return setMatch(out, false, true, token, context, syntaxes[i], noErrors);
        }
        // the syntax is being matched at the token, until it is matched (see visitedSyntaxes)
        const visit = enterSyntax(token, syntaxes[i]);
        success = false;
        try {
            switch (syntaxes[i].typ) {
                case ValidationTokenEnum.Colon:
                    // `<ident-token> : <declaration-value>?`
                    if (arena.dataTypes[token] === EnumToken.ColonTokenType) {
                        success = true;
                        context.next();
                        break;
                    }
                    if (isOptional) {
                        break;
                    }
                    return setMatch(out, false, true, token, context, syntaxes[i], noErrors);
                case ValidationTokenEnum.Comma:
                    if (arena.dataTypes[token] === EnumToken.CommaTokenType) {
                        success = true;
                        visitedSyntaxes[visit] = null;
                        context.next();
                        break;
                    }
                    return setMatch(out, false, true, token, context, syntaxes[i], noErrors);
                case ValidationTokenEnum.Keyword:
                    // `none` is a constant that matches `<image>`: it is the keyword `none` too (`<image> | none`)
                    if ((arena.dataTypes[token] === EnumToken.IdenTokenType || isImageConstant(arena, token)) &&
                        arena.equalsIgnoreCase(token, "val", syntaxes[i].val)) {
                        arena.stringValue[token] = arena.internString(syntaxes[i].val);
                        success = true;
                        visitedSyntaxes[visit] = null;
                        context.next();
                        break;
                    }
                    if (isOptional) {
                        break;
                    }
                    return setMatch(out, false, true, token, context, syntaxes[i], noErrors);
                case ValidationTokenEnum.DeclarationType:
                    result = matchSyntax(arena, getParsedSyntax(ValidationSyntaxGroupEnum.Declarations, syntaxes[i].val), userSyntaxCount === 0 ? context : context.slice(), options, out);
                    // the user syntax of the property is matched when its definition does not match, see addUserSyntax()
                    if (!result.success && userSyntaxCount > 0) {
                        const user = userSyntax(getParsedSyntax(ValidationSyntaxGroupEnum.Declarations, syntaxes[i].val));
                        if (user !== null) {
                            result = matchSyntax(arena, user, context.slice(), options, out);
                        }
                    }
                    if (result.success) {
                        success = true;
                        visitedSyntaxes[visit] = null;
                        if (result.context.done()) {
                            context.end();
                            return setDoneMatch(out, syntaxes, i + 1, result.valid, token, context, result.errors);
                        }
                        else {
                            if (result.context.current() != null) {
                                context.update(result.context.current());
                            }
                        }
                    }
                    if (success || isOptional) {
                        break;
                    }
                    return setMatch(out, false, true, token, context, syntaxes[i], result.errors);
                case ValidationTokenEnum.OptionalGroupToken: {
                    const chi = syntaxes[i].chi;
                    // `<bg-layer>#? , <final-bg-layer>` (the group of the optional list, the comma is the list separator) is
                    // matched as `[ <bg-layer> , ]* <final-bg-layer>`: the last item is left to the next syntax
                    if (chi.length === 1 && chi[0].isList) {
                        const { isList, isOptional, match, ...item } = chi[0];
                        const group = [
                            item,
                            { typ: ValidationTokenEnum.Comma },
                        ];
                        while (context.peek() != null) {
                            const tmp = matchSyntax(arena, group, context.slice(), options);
                            if (!tmp.success || tmp.context.current() == null) {
                                break;
                            }
                            context.update(tmp.context.current());
                            if (tmp.context.done()) {
                                break;
                            }
                        }
                        success = true;
                        break;
                    }
                    // the group is optional: it is skipped if it does not match
                    result = matchSyntax(arena, chi, context.slice(), options);
                    if (result.success) {
                        success = true;
                        if (result.context.done()) {
                            context.end();
                            return setDoneMatch(out, syntaxes, i + 1, true, null, context, result.errors);
                        }
                        context.update(result.context.current());
                    }
                    break;
                }
                case ValidationTokenEnum.StringToken:
                    if (arena.dataTypes[token] === EnumToken.Add) {
                        success = syntaxes[i].val.slice(1, -1) === "+";
                    }
                    else if (arena.dataTypes[token] === EnumToken.Sub) {
                        success = syntaxes[i].val.slice(1, -1) === "-";
                    }
                    else if (arena.dataTypes[token] === EnumToken.LiteralTokenType) {
                        success =
                            arena.resolveString(arena.stringValue[token]) ===
                                syntaxes[i].val.slice(1, -1);
                    }
                    else if (arena.dataTypes[token] === EnumToken.Plus) {
                        success = true;
                    }
                    if (success) {
                        context.next();
                        break;
                    }
                    if (isOptional) {
                        break;
                    }
                    return setMatch(out, false, true, token, context, syntaxes[i], noErrors);
                case ValidationTokenEnum.PropertyType:
                    result = matchProperty(arena, syntaxes[i], context, options);
                    if (!result.success) {
                        if (isOptional) {
                            break;
                        }
                        return setMatch(out, false, true, context.current() ?? token, context, syntaxes[i], noErrors);
                    }
                    success = true;
                    visitedSyntaxes[visit] = null;
                    if (result.context.done()) {
                        if (!isInRange(arena, token, syntaxes[i])) {
                            return setMatch(out, false, true, token, context, syntaxes[i], noErrors);
                        }
                        context.end();
                        return setDoneMatch(out, syntaxes, i + 1, true, null, context, noErrors);
                    }
                    else {
                        context.update(result.context.current());
                    }
                    break;
                case ValidationTokenEnum.PipeToken:
                    {
                        // each alternative is matched in the same scratch result, the best match is copied
                        const scratch = createMatch();
                        const alternatives = syntaxes[i].chi;
                        // the alternatives that may match the token, in order (see matchingAlternatives()): the other
                        // alternatives cannot match it. null: all the alternatives
                        const candidates = matchingAlternatives(arena, alternatives, token);
                        const count = candidates === null ? alternatives.length : candidates.length;
                        let best = null;
                        let tmp = null;
                        for (let k = 0; k < count; k++) {
                            const syntax = alternatives[candidates === null ? k : candidates[k]];
                            tmp = matchSyntax(arena, syntax, context.slice(), options, scratch);
                            if (tmp.success) {
                                // an alternative that consumes the tokens is skipped if mandatory syntaxes remain
                                if (tmp.context.done() && findMandatorySyntax(syntaxes, i + 1) !== -1) {
                                    continue;
                                }
                                if (best == null || tmp.context.index >= best.context.index) {
                                    best = copyMatch(best ?? createMatch(), tmp);
                                }
                                if (tmp.context.done()) {
                                    context.end();
                                    return setMatch(out, tmp.success, tmp.valid, tmp.token, context, syntaxes[i + 1], tmp.errors);
                                }
                            }
                        }
                        result = best;
                        if (result?.success) {
                            success = true;
                            visitedSyntaxes[visit] = null;
                            context.update(result.context.current());
                            break;
                        }
                    }
                    return setMatch(out, false, true, token, context, syntaxes[i], [
                        {
                            action: "drop",
                            message: "could not match syntax",
                            node: token,
                            // @ts-ignore
                            // location: options.source!.getSourceLocation(token[LOC]?.sta),
                            syntax: syntaxes[i],
                        },
                    ]);
                case ValidationTokenEnum.Bracket:
                    result = matchSyntax(arena, syntaxes[i].chi, context.slice(), options, out);
                    if (result.success) {
                        success = true;
                        visitedSyntaxes[visit] = null;
                        if (result.context.done()) {
                            context.end();
                            return setDoneMatch(out, syntaxes, i + 1, true, null, context, noErrors);
                        }
                        else {
                            context.update(result.context.current());
                        }
                        break;
                    }
                    if (isOptional) {
                        break;
                    }
                    return setMatch(out, false, true, token, context, syntaxes[i], noErrors);
                case ValidationTokenEnum.ColumnToken:
                    result = matchColumnSyntax(arena, syntaxes[i], context.slice(), options);
                    if (result.success) {
                        success = true;
                        visitedSyntaxes[visit] = null;
                        if (result.context.done()) {
                            context.end();
                            return setDoneMatch(out, syntaxes, i + 1, true, null, context, noErrors);
                        }
                        else {
                            context.update(result.context.current());
                        }
                        break;
                    }
                    return setMatch(out, false, true, token, context, syntaxes[i], noErrors);
                case ValidationTokenEnum.AmpersandToken:
                    result = matchAmpersandSyntax(arena, syntaxes[i], context.slice(), options);
                    if (result.success) {
                        success = true;
                        visitedSyntaxes[visit] = null;
                        if (result.context.done()) {
                            context.end();
                            return setDoneMatch(out, syntaxes, i + 1, true, null, context, noErrors);
                        }
                        else {
                            context.update(result.context.current());
                        }
                        break;
                    }
                    return setMatch(out, false, true, token, context, syntaxes[i], noErrors);
                case ValidationTokenEnum.Function:
                    if ((!isFunctionDefType(arena.dataTypes[token]) &&
                        !funcLike.includes(arena.dataTypes[token]) &&
                        !funcTypes.includes(arena.dataTypes[token])) ||
                        !equalsIgnoreCase(syntaxes[i].val, arena.resolveString(arena.lowerStringId(arena.stringValue[token])))) {
                        return setMatch(out, false, true, token, context, syntaxes[i], [
                            {
                                action: "drop",
                                message: `Expecting a function ${EnumToken[arena.dataTypes[token]]}`,
                                node: token,
                            },
                        ]);
                    }
                    if (isFunctionDefType(arena.dataTypes[token])) {
                        const range = context.peekRange();
                        result = matchSyntax(arena, syntaxes[i].chi, createValidationContext(arena, range, 1, range.length - 1), options, out);
                        if (result.success && result.context.done()) {
                            context.update(range.at(-1));
                            visitedSyntaxes[visit] = null;
                            break;
                        }
                    }
                    else {
                        result = matchSyntax(arena, syntaxes[i].chi, createValidationContext(arena, arena.tokens(token)), options, out);
                        if (result.success && result.context.done()) {
                            success = true;
                            visitedSyntaxes[visit] = null;
                            context.next();
                            break;
                        }
                    }
                    return setMatch(out, false, true, token, context, syntaxes[i], result.errors);
                case ValidationTokenEnum.Number:
                case ValidationTokenEnum.Dimension:
                    // a literal number or dimension: `-moz-force-broken-image-icon: 0 | 1`,
                    // `glyph-orientation-vertical: auto | 0deg | 90deg | 0 | 90`
                    if (isLiteralNumber(arena, token, syntaxes[i])) {
                        success = true;
                        visitedSyntaxes[visit] = null;
                        context.next();
                        break;
                    }
                    if (isOptional) {
                        break;
                    }
                    return setMatch(out, false, true, token, context, syntaxes[i], noErrors);
                case ValidationTokenEnum.Separator:
                    if (arena.dataTypes[token] === EnumToken.LiteralTokenType &&
                        arena.resolveString(arena.stringValue[token]) === "/") {
                        visitedSyntaxes[visit] = null;
                        context.next();
                        break;
                    }
                    return setMatch(out, false, true, token, context, syntaxes[i], noErrors);
                case ValidationTokenEnum.FunctionDefinition:
                    if (arena.resolveString(arena.stringValue[token]) &&
                        equalsIgnoreCase(arena.resolveString(arena.stringValue[token]), syntaxes[i].val)) {
                        if (isFunctionDefType(arena.dataTypes[token])) {
                            const children = trimArray(arena, context.peekRange());
                            const definition = getParsedSyntax(ValidationSyntaxGroupEnum.Syntaxes, syntaxes[i].val + "()");
                            result =
                                definition?.[0]?.typ === ValidationTokenEnum.Function
                                    ? // the arguments are matched with the arguments of the function: `image-set( <image-set-option># )`
                                        matchSyntax(arena, definition[0].chi ?? [], createValidationContext(arena, children, 1, children.length - 1), options, out)
                                    : // the function is defined by other types: `light-dark() = <light-dark-color> |
                                        // <light-dark-image>`, the function is matched with the definition
                                        matchSyntax(arena, definition ?? [], createValidationContext(arena, children), options, out);
                            if (result.success && result.context.done()) {
                                success = true;
                                visitedSyntaxes[visit] = null;
                                context.update(children.at(-1));
                                break;
                            }
                        }
                        else if (isFunctionType(arena.dataTypes[token])) {
                            result = matchSyntax(arena, getParsedSyntax(ValidationSyntaxGroupEnum.Syntaxes, syntaxes[i].val + "()") ?? [], createValidationContext(arena, [token]), options, out);
                            if (result.success && result.context.done()) {
                                success = true;
                                visitedSyntaxes[visit] = null;
                                context.next();
                                break;
                            }
                        }
                    }
                    return setMatch(out, false, true, token, context, syntaxes[i], noErrors);
                case ValidationTokenEnum.OpenParenthesis:
                    if (arena.dataTypes[token] === EnumToken.StartParensTokenType) {
                        visitedSyntaxes[visit] = null;
                        context.next();
                        break;
                    }
                    return setMatch(out, false, true, token, context, syntaxes[i], noErrors);
                case ValidationTokenEnum.OpenCurlyBrace:
                    if (arena.dataTypes[token] === EnumToken.BlockStartTokenType) {
                        visitedSyntaxes[visit] = null;
                        context.next();
                        break;
                    }
                    return setMatch(out, false, true, token, context, syntaxes[i], noErrors);
                case ValidationTokenEnum.CloseParenthesis:
                    if (arena.dataTypes[token] === EnumToken.EndParensTokenType) {
                        visitedSyntaxes[visit] = null;
                        context.next();
                        break;
                    }
                    return setMatch(out, false, true, token, context, syntaxes[i], noErrors);
                default:
                    throw new Error(`Unexpected syntax ${ValidationTokenEnum[syntaxes[i].typ]}`);
            }
        }
        finally {
            // the syntax is no longer being matched: a token may be matched again with the same syntax (the
            // alternatives of an optional group, ...). only the syntaxes being matched detect a cyclic definition
            visitedSyntaxes[visit] = null;
            visitedLength = visit;
        }
        if (success && !isInRange(arena, token, syntaxes[i])) {
            return setMatch(out, false, true, token, context, syntaxes[i], noErrors);
        }
    }
    // the context of this list of syntaxes: the last result may not include the tokens matched after it (`,`, ...)
    return setMatch(out, true, result?.success ? result.valid : true, token, context, syntaxes[i] ?? null, result?.success ? result.errors : noErrors);
}
/**
 * matches a column of syntaxes: `<a> || <b> || <c>`, one or more syntaxes in any order. the syntaxes are matched in
 * the order that matches the most tokens: `[ none | <single-transition-property> ] || <time> || <easing-function>`
 * matches `.2s ease-in-out transform` (`ease-in-out` is also a <custom-ident>)
 * @param arena
 * @param syntax
 * @param context
 * @param options
 * @returns
 */
function matchColumnSyntax(arena, syntax, context, options) {
    return matchUnorderedSyntaxes(arena, syntax, syntax.chi, false, context, options);
}
/**
 * matches syntaxes in any order: all the syntaxes (`&&`) or one or more syntaxes (`||`), see {@link searchUnorderedSyntaxes}
 * @param arena
 * @param syntax
 * @param syntaxes
 * @param all all the syntaxes must be matched, except the syntaxes that match no token
 * @param context
 * @param options
 */
function matchUnorderedSyntaxes(arena, syntax, syntaxes, all, context, options) {
    const best = searchUnorderedSyntaxes(arena, syntaxes, syntaxes.map((_, index) => index), all, context, context, options, new Map());
    if (best != null) {
        if (best.done()) {
            context.end();
        }
        else {
            context.update(best.current());
        }
    }
    return {
        // `<a>? && <b>?` matches no token
        success: best != null ||
            (all && syntaxes.every((syntaxes) => findMandatorySyntax(syntaxes, 0) === -1)),
        valid: true,
        token: context.current(),
        context,
        syntaxToken: syntax,
        errors: [],
    };
}
/**
 * position of a context in the tokens of the unordered syntaxes, see {@link searchUnorderedSyntaxes}
 * @param base
 * @param context
 */
function unorderedPosition(base, context) {
    return context.done() ? Number.POSITIVE_INFINITY : base.tokens.indexOf(context.current());
}
/**
 * the context after the unordered syntaxes that match the most tokens. null if the syntaxes do not match
 * @param arena
 * @param syntaxes the unordered syntaxes
 * @param remaining the indexes of the syntaxes that are not matched
 * @param all all the syntaxes must be matched, except the syntaxes that match no token
 * @param base the context of the syntaxes
 * @param context
 * @param options
 * @param cache the context after a syntax, by syntax index and position
 */
function searchUnorderedSyntaxes(arena, syntaxes, remaining, all, base, context, options, cache) {
    const position = unorderedPosition(base, context);
    let best = null;
    for (let k = 0; k < remaining.length; k++) {
        const key = remaining[k] + ":" + position;
        let next = cache.get(key);
        if (next === undefined) {
            next = null;
            // a syntax that cannot start with the token matches no token (see mayStartWith())
            const result = mayStartWith(arena, syntaxes[remaining[k]], context.peek())
                ? matchSyntax(arena, syntaxes[remaining[k]], context.slice(), options)
                : null;
            // the syntax matched some tokens
            if (result != null &&
                result.success &&
                (result.context.done() || result.context.current() !== context.current())) {
                next = context.slice();
                if (result.context.done()) {
                    next.end();
                }
                else {
                    next.update(result.context.current());
                }
            }
            cache.set(key, next);
        }
        if (next == null) {
            continue;
        }
        const rest = remaining.slice(0, k).concat(remaining.slice(k + 1));
        // the match may stop after this syntax
        const complete = !all || rest.every((index) => findMandatorySyntax(syntaxes[index], 0) === -1);
        const candidates = [];
        if (!next.done() && rest.length > 0) {
            const deeper = searchUnorderedSyntaxes(arena, syntaxes, rest, all, base, next, options, cache);
            if (deeper != null) {
                candidates.push(deeper);
            }
        }
        if (complete) {
            candidates.push(next);
        }
        for (const candidate of candidates) {
            if (candidate.done()) {
                return candidate;
            }
            if (best == null || unorderedPosition(base, candidate) > unorderedPosition(base, best)) {
                best = candidate;
            }
        }
    }
    return best;
}
/**
 * the operands of chained ampersands: `<a> && <b> && <c>` is parsed as `[ <a> && <b> ] && <c>`
 * @param syntax
 * @param operands
 */
function ampersandOperands(syntax, operands = []) {
    for (const side of [syntax.l, syntax.r]) {
        const tokens = side.filter((token) => token.typ !== ValidationTokenEnum.Whitespace);
        if (tokens.length === 1 &&
            tokens[0].typ === ValidationTokenEnum.AmpersandToken &&
            !tokens[0].isOptional &&
            !tokens[0].isRepeatable &&
            !tokens[0].isRepeatableAtLeastOnce &&
            !tokens[0].isList &&
            tokens[0].match == null) {
            ampersandOperands(tokens[0], operands);
        }
        else {
            operands.push(side);
        }
    }
    return operands;
}
/**
 * matches an ampersand of syntaxes: `<a> && <b> && <c>`, all the syntaxes in any order, except the optional syntaxes
 * that match no token. `[ <ident> && <length> ]` matches `thin 10px` and `10px thin`
 * @param arena
 * @param syntax
 * @param context
 * @param options
 * @returns
 */
function matchAmpersandSyntax(arena, syntax, context, options) {
    return matchUnorderedSyntaxes(arena, syntax, ampersandOperands(syntax), true, context, options);
}
/**
 * the tokens of a media / container feature: the tokens before the closing parenthesis, `width >= 700px` in
 * `(width >= 700px)`. the whitespace and the comments are skipped
 * @param arena
 * @param context
 */
function peekFeatureTokens(arena, context) {
    const tokens = [];
    let depth = 0;
    for (let index = context.index + 1; index < context.tokens.length; index++) {
        const token = context.tokens[index];
        if (arena.dataTypes[token] === EnumToken.StartParensTokenType || isFunctionDefType(arena.dataTypes[token])) {
            depth++;
        }
        else if (arena.dataTypes[token] === EnumToken.EndParensTokenType && depth-- === 0) {
            break;
        }
        if (arena.dataTypes[token] !== EnumToken.WhitespaceTokenType &&
            arena.dataTypes[token] !== EnumToken.CommentTokenType) {
            tokens.push(token);
        }
    }
    return tokens;
}
/**
 * the numeric types that accept a math function (calc(), min(), atan2(), ...)
 */
const calcTypes = new Set([
    "number",
    "zero",
    "integer",
    "percentage",
    "dimension",
    "length",
    "length-percentage",
    "angle",
    "angle-percentage",
    "time",
    "time-percentage",
    "frequency",
    "frequency-percentage",
    "resolution",
    "flex",
    "calc-sum",
    "calc-product",
]);
/**
 * the math functions that are not calculations: `minmax()`, `repeat()`, `fit-content()`
 */
const notCalculationFunctions = new Set(["minmax", "repeat", "fit-content"]);
/**
 * true if the operands of a binary expression are calculations: an operand that is a binary expression is matched
 * the same way (`calc((100px + 1px) * 2)`), the other operands are matched with `<calc-sum>`
 * @param arena
 * @param token the binary expression
 * @param options
 */
function matchCalcOperands(arena, token, options) {
    for (const field of [TokenField.L, TokenField.R]) {
        const operand = arena.field(token, field);
        if (arena.dataTypes[operand] === EnumToken.BinaryExpressionTokenType) {
            if (!matchCalcOperands(arena, operand, options)) {
                return false;
            }
            continue;
        }
        if (!matchSyntax(arena, getParsedSyntax(ValidationSyntaxGroupEnum.Syntaxes, "calc-sum"), createValidationContext(arena, [operand]), options).success) {
            return false;
        }
    }
    return true;
}
/**
 * matches a type: `<length>`, `<color>`. a type that has a user syntax (see `addUserSyntax()`) matches its user syntax
 * when it does not match otherwise
 * @param arena
 * @param property
 * @param context
 * @param options
 * @returns
 */
function matchProperty(arena, property, context, options) {
    if (userSyntaxCount === 0) {
        return matchType(arena, property, context, options);
    }
    const syntax = userTypeSyntax(property.val);
    if (syntax === null) {
        return matchType(arena, property, context, options);
    }
    const start = context.slice();
    const result = matchType(arena, property, context, options);
    if (result.success) {
        return result;
    }
    const user = matchSyntax(arena, syntax, start, options);
    if (!user.success) {
        return result;
    }
    // the context moves past the tokens of the user syntax: the callers read its position (see leaf() in
    // ./compiled/runtime.ts)
    if (user.context.done()) {
        context.end();
    }
    else {
        context.update(user.context.current());
    }
    return { ...user, context };
}
/**
 * matches a type, see {@link matchProperty}
 * @param arena
 * @param property
 * @param context
 * @param options
 * @returns
 */
function matchType(arena, property, context, options) {
    let success = false;
    const token = context.peek();
    // inlined: arena.typeOf(token)
    let t = (token == null ? null : arena.dataTypes[token]);
    // a math function (calc(), min(), atan2(), ...) of a numeric type: its arguments are matched, then its type is
    // checked (see matchesCalcType()). minmax(), repeat() and fit-content() are not calculations
    let checkCalc = (t === EnumToken.MathFunctionTokenDefType || t === EnumToken.MathFunctionTokenType) &&
        calcTypes.has(property.val) &&
        !notCalculationFunctions.has(arena.resolveString(arena.lowerStringId(arena.stringValue[token])));
    if (checkCalc) {
        let result;
        const syntax = getParsedSyntax(ValidationSyntaxGroupEnum.Syntaxes, arena.resolveString(arena.stringValue[token]) + "()")?.[0]?.chi;
        if (t === EnumToken.MathFunctionTokenType) {
            result = matchSyntax(arena, syntax, createValidationContext(arena, arena.tokens(token)), options);
            if (result.success && result.context.done() && matchesCalcType(arena, token, property.val)) {
                context.next();
                return {
                    success: true,
                    valid: true,
                    token: token,
                    context,
                    syntaxToken: null,
                    errors: [],
                };
            }
        }
        else {
            const range = context.peekRange();
            result = matchSyntax(arena, syntax, createValidationContext(arena, range, 1, range.length - 1), options);
            if (result.success && matchesCalcType(arena, range, property.val)) {
                context.update(range.at(-1));
                return {
                    success: true,
                    valid: true,
                    token: range[range.length - 1] ?? null,
                    context,
                    syntaxToken: null,
                    errors: [],
                };
            }
        }
        return {
            success: false,
            valid: true,
            token: context.peek(),
            context,
            syntaxToken: property,
            errors: [],
        };
    }
    switch (property.val) {
        case "declaration-value":
            {
                // consume a declaration value
                // consume a token,
                // if the next token is a comma consume it and expect a token
                // check the parenthises are balanced
                // if semicolon or end curly brace is encountered, stop
                let expectToken = true;
                let token;
                // one or more tokens
                let consumed = 0;
                const stack = [];
                token = context.peek();
                if (token != null) {
                    success = false;
                    while ((token = context.peek()) != null) {
                        if (arena.dataTypes[token] === EnumToken.StartParensTokenType ||
                            isFunctionDefType(arena.dataTypes[token])) {
                            stack.push(token);
                        }
                        if (expectToken) {
                            expectToken = false;
                        }
                        if (arena.dataTypes[token] === EnumToken.CommaTokenType) {
                            expectToken = true;
                        }
                        if (arena.dataTypes[token] === EnumToken.EndParensTokenType) {
                            if (stack.length > 0) {
                                stack.pop();
                            }
                            else {
                                expectToken = false;
                                break;
                            }
                        }
                        context.next();
                        consumed++;
                    }
                }
                success = consumed > 0 && !expectToken;
                if (success) {
                    return {
                        success,
                        valid: true,
                        token: null,
                        context,
                        syntaxToken: property,
                        errors: [],
                    };
                }
            }
            break;
        case "calc-sum": {
            const token = context.peek();
            // inlined: arena.typeOf(token)
            if (arena.dataTypes[token] === EnumToken.BinaryExpressionTokenType) {
                success = matchCalcOperands(arena, token, options);
                break;
            }
            const result = matchSyntax(arena, getParsedSyntax(ValidationSyntaxGroupEnum.Syntaxes, "calc-sum"), context.slice(), options);
            success = result.success;
            if (success) {
                if (result.context.done()) {
                    context.end();
                }
                else {
                    context.update(result.context.current());
                }
                return {
                    success: true,
                    valid: true,
                    token: null,
                    context,
                    syntaxToken: null,
                    errors: [],
                };
            }
            break;
        }
        case "an+b":
            {
                const tokens = context.getRemainingTokens();
                const nth = parseNth(arena, tokens);
                if (nth !== null) {
                    context.update(tokens[nth.length - 1]);
                    return {
                        success: true,
                        valid: true,
                        token: null,
                        context,
                        syntaxToken: property,
                        errors: [],
                    };
                }
                success = false;
            }
            break;
        case "quote":
        case "display-box":
        case "display-inside":
        case "display-internal":
        case "display-outside":
        case "display-legacy":
        case "content-position": {
            let values = propertyKeywordValues.get(property.val);
            if (values == null) {
                values = new Set((getSyntax(property.val) ?? "").split(/[\s|]+/));
                propertyKeywordValues.set(property.val, values);
            }
            const canonical = arena.lowerStringId(arena.stringValue[token]);
            // inlined: arena.typeOf(token)
            success =
                arena.dataTypes[token] === EnumToken.IdenTokenType &&
                    values.has(arena.resolveString(canonical));
            if (success && canonical !== arena.stringValue[token]) {
                arena.stringValue[token] = canonical;
            }
            break;
        }
        case "mf-name":
            {
                const token = context.peek();
                const canonical = arena.lowerStringId(arena.stringValue[token]);
                success =
                    // inlined: arena.typeOf(token)
                    arena.dataTypes[token] === EnumToken.IdenTokenType &&
                        isMediaFeature(arena.resolveString(canonical));
                if (success && arena.stringValue[token] !== canonical) {
                    arena.stringValue[token] = canonical;
                }
            }
            break;
        case "line-names":
            // the line names of a grid property are a token, see parseLineNames(): `[a b]`. the brackets are matched by
            // the definition otherwise
            if (arena.dataTypes[token] === EnumToken.LineNamesTokenType) {
                success = true;
                break;
            }
            return matchSyntax(arena, getParsedSyntax(ValidationSyntaxGroupEnum.Syntaxes, property.val), context, options);
        case "dashed-ident":
        case "extension-name":
        case "custom-property-name":
            // inlined: arena.typeOf(context.peek())
            success = arena.dataTypes[context.peek()] === EnumToken.DashedIdenTokenType;
            break;
        case "namespace-prefix":
        case "ident":
        case "ident-token":
        case "custom-ident":
        case "counter-name":
        case "counter-style-name":
            // inlined: arena.typeOf(token)
            success =
                arena.dataTypes[token] === EnumToken.IdenTokenType ||
                    arena.dataTypes[token] === EnumToken.DashedIdenTokenType;
            // inlined: arena.typeOf(token)
            if (success && arena.dataTypes[token] === EnumToken.IdenTokenType) {
                const val = arena.resolveString(arena.lowerStringId(arena.stringValue[token]));
                // `none` is a keyword when the definition lists it, an identifier otherwise, see noneIsIdent
                success = (noneIsIdent || "none" !== val) && !allValues.includes(val);
            }
            break;
        case "any-value": {
            // any sequence of tokens without an unmatched `)`, `]` or `}` and without a bad token (CSS Syntax): the
            // tokens that precede the unmatched closing token are matched. `alpha(opacity=75)` in
            // `<-ms-filter-function-legacy>`, `attr(data-a type(<length>), 1px 2px)`
            if (context.peek() == null) {
                success = true;
                break;
            }
            let depth = 0;
            let count = 0;
            for (let token = context.peek(); token != null; token = context.peek(count)) {
                const type = arena.dataTypes[token];
                if (type === EnumToken.EndParensTokenType ||
                    type === EnumToken.BlockEndTokenType ||
                    type === EnumToken.AttrEndTokenType) {
                    if (depth === 0) {
                        break;
                    }
                    depth--;
                }
                else if (type === EnumToken.StartParensTokenType ||
                    type === EnumToken.BlockStartTokenType ||
                    type === EnumToken.AttrStartTokenType ||
                    isFunctionDefType(type)) {
                    depth++;
                }
                else if (type === EnumToken.BadStringTokenType || type === EnumToken.BadUrlTokenType) {
                    break;
                }
                count++;
            }
            success = count > 0 && depth === 0;
            // the last token is consumed below
            for (let i = 1; success && i < count; i++) {
                context.next();
            }
            break;
        }
        case "unicode-range-token":
            // `U+0025-00FF`
            // inlined: arena.typeOf(context.peek())
            success = arena.dataTypes[context.peek()] === EnumToken.UniCodeRange;
            break;
        case "hash-token": {
            // <id-selector>: `#foo`. a valid hex color such as `#fade` is tokenized as a color
            const token = context.peek();
            success =
                // inlined: arena.typeOf(token)
                arena.dataTypes[token] === EnumToken.HashTokenType ||
                    (arena.dataTypes[token] === EnumToken.ColorTokenType &&
                        arena.colorType[token] === ColorType.HEX);
            break;
        }
        case "string": {
            const token = context.peek();
            // inlined: arena.typeOf(token)
            success = arena.dataTypes[token] === EnumToken.StringTokenType;
            break;
        }
        case "wq-name": {
            // inlined: arena.typeOf(context.peek())
            const success = arena.dataTypes[context.peek()] === EnumToken.IdenTokenType;
            return {
                success,
                valid: true,
                token: success ? context.next() : context.peek(),
                context,
                syntaxToken: property,
                errors: [],
            };
        }
        case "number":
            {
                const token = context.peek();
                // inlined: arena.typeOf(token)
                success = arena.dataTypes[token] === EnumToken.NumberTokenType;
            }
            break;
        case "zero": {
            const token = context.peek();
            // inlined: arena.typeOf(token)
            success =
                arena.dataTypes[token] === EnumToken.NumberTokenType &&
                    arena.numericValue[token] === 0;
            break;
        }
        case "integer":
            {
                const token = context.peek();
                success =
                    // inlined: arena.typeOf(token)
                    arena.dataTypes[token] === EnumToken.NumberTokenType &&
                        Number.isInteger(Number(arena.numericValue[token]));
            }
            break;
        case "dimension": {
            const token = context.peek();
            success =
                // inlined: arena.typeOf(token)
                arena.dataTypes[token] === EnumToken.DimensionTokenType ||
                    // inlined: arena.typeOf(token)
                    arena.dataTypes[token] === EnumToken.AngleTokenType ||
                    // inlined: arena.typeOf(token)
                    arena.dataTypes[token] === EnumToken.LengthTokenType ||
                    // inlined: arena.typeOf(token)
                    arena.dataTypes[token] === EnumToken.PercentageTokenType ||
                    // inlined: arena.typeOf(token)
                    arena.dataTypes[token] === EnumToken.ResolutionTokenType ||
                    // inlined: arena.typeOf(token)
                    arena.dataTypes[token] === EnumToken.TimeTokenType ||
                    // inlined: arena.typeOf(token)
                    arena.dataTypes[token] === EnumToken.FrequencyTokenType ||
                    // inlined: arena.typeOf(token)
                    arena.dataTypes[token] === EnumToken.UserDefinedDimensionTokenType ||
                    // inlined: arena.typeOf(token)
                    arena.dataTypes[token] === EnumToken.FlexTokenType;
            break;
        }
        case "angle":
            {
                const token = context.peek();
                // inlined: arena.typeOf(token)
                success =
                    arena.dataTypes[token] === EnumToken.AngleTokenType ||
                        arena.dataTypes[token] === EnumToken.UserDefinedDimensionTokenType;
            }
            break;
        case "angle-percentage":
            {
                const token = context.peek();
                // inlined: arena.typeOf(token)
                success =
                    arena.dataTypes[token] === EnumToken.AngleTokenType ||
                        arena.dataTypes[token] === EnumToken.UserDefinedDimensionTokenType ||
                        arena.dataTypes[token] === EnumToken.PercentageTokenType;
            }
            break;
        case "percentage":
            {
                const token = context.peek();
                if (token == null) {
                    break;
                }
                success = arena.dataTypes[token] === EnumToken.PercentageTokenType;
            }
            break;
        case "length-percentage":
            {
                const token = context.peek();
                success =
                    // inlined: arena.typeOf(token)
                    arena.dataTypes[token] === EnumToken.PercentageTokenType ||
                        // inlined: arena.typeOf(token)
                        arena.dataTypes[token] === EnumToken.LengthTokenType ||
                        // inlined: arena.typeOf(token)
                        arena.dataTypes[token] === EnumToken.UserDefinedDimensionTokenType ||
                        // inlined: arena.typeOf(token)
                        (arena.dataTypes[token] === EnumToken.NumberTokenType &&
                            arena.numericValue[token] === 0);
            }
            break;
        case "flex":
            // inlined: arena.typeOf(context.peek())
            success =
                arena.dataTypes[context.peek()] === EnumToken.FlexTokenType ||
                    arena.dataTypes[context.peek()] === EnumToken.UserDefinedDimensionTokenType;
            break;
        case "length": {
            const token = context.peek();
            success =
                // inlined: arena.typeOf(token)
                arena.dataTypes[token] === EnumToken.LengthTokenType ||
                    // inlined: arena.typeOf(token)
                    arena.dataTypes[token] === EnumToken.UserDefinedDimensionTokenType ||
                    // inlined: arena.typeOf(token)
                    (arena.dataTypes[token] === EnumToken.NumberTokenType &&
                        arena.numericValue[token] === 0);
            break;
        }
        case "resolution":
            // inlined: arena.typeOf(context.peek())
            success = arena.dataTypes[context.peek()] === EnumToken.ResolutionTokenType;
            break;
        case "frequency":
            // inlined: arena.typeOf(context.peek())
            success = arena.dataTypes[context.peek()] === EnumToken.FrequencyTokenType;
            break;
        case "decibel":
        case "semitones": {
            // `6dB`, `2st`
            const token = context.peek();
            success =
                arena.dataTypes[token] === EnumToken.DimensionTokenType &&
                    equalsIgnoreCase(arena.resolveString(arena.unit[token]), property.val === "decibel" ? "dB" : "st");
            break;
        }
        case "time":
            {
                const token = context.peek();
                if (token == null) {
                    break;
                }
                success =
                    arena.dataTypes[token] === EnumToken.TimeTokenType ||
                        arena.dataTypes[token] === EnumToken.UserDefinedDimensionTokenType;
            }
            break;
        case "color":
        case "color-function":
            {
                const token = context.peek();
                const errors = [];
                // inlined: arena.typeOf(token)
                if (isFunctionDefType((token == null ? null : arena.dataTypes[token]))) {
                    const range = context.peekRange();
                    const newRange = range.map((t) => arena.clone(t, true));
                    // `parseColor: false`: the color is not parsed, the arguments of the token stream are checked
                    const parseColor = options.parseColor !== false;
                    parseTokens(arena, newRange, { parseColor, source: options.source ?? undefined }, errors);
                    success =
                        newRange.length === 1 &&
                            (parseColor
                                ? isValidColor(arena, newRange[0], errors)
                                : getColorStatus(arena, newRange[0], errors, true) >= ColorStatus.Valid);
                    if (success) {
                        context.update(range.at(-1));
                        return {
                            success: true,
                            valid: true,
                            token: context.peek(),
                            context,
                            syntaxToken: null,
                            errors,
                        };
                    }
                    return {
                        success: false,
                        valid: true,
                        token: context.peek(),
                        context,
                        syntaxToken: null,
                        errors,
                    };
                }
                success = token != null && isValidColor(arena, token, errors);
                if (!success) {
                    return {
                        success,
                        valid: false,
                        token,
                        context,
                        syntaxToken: property,
                        errors,
                    };
                }
            }
            break;
        case "type-selector":
        case "compound-selector":
        case "complex-selector":
        case "subclass-selector":
        case "attribute-selector":
        case "complex-selector-unit":
        case "pseudo-compound-selector":
        case "forgiving-relative-selector-list":
        case "complex-selector-list": {
            const tokens = context.getRemainingTokens();
            const result = matchSelectorSyntax(arena, tokens, [], options, property.val.startsWith("forgiving-relative-selector-list"));
            if (result.success || property.val === "forgiving-relative-selector-list") {
                context.update(tokens.at(-1));
            }
            return {
                success: result.success || property.val === "forgiving-relative-selector-list",
                valid: true,
                token: context.peek(),
                context,
                syntaxToken: property,
                errors: result.errors,
            };
        }
        case "function-token":
            // inlined: arena.typeOf(context.peek()). the type of a null id is undefined: not a key of the map either
            if (isFunctionDefType(arena.dataTypes[context.peek()])) {
                // the token is consumed below
                success = true;
                break;
            }
            return {
                success: false,
                valid: true,
                token: context.peek(),
                context,
                syntaxToken: property,
                errors: [],
            };
        case "lang-ident": {
            // a language tag whose language is in the languages list: `en`, `fr-CA`, `zh-Hans`. <language-code> is
            // `<lang-ident>#`
            const token = context.peek();
            success =
                // inlined: arena.typeOf(token)
                arena.dataTypes[token] === EnumToken.IdenTokenType &&
                    normalizeLanguageTag(arena.resolveString(arena.stringValue[token])) != null;
            break;
        }
        case "size-feature": {
            // <mf-name> | <mf-name> : <mf-value> | <mf-range>. the feature is validated by the at-rule parser
            const filteredRange = peekFeatureTokens(arena, context);
            // the value before the operator may have several tokens: `(1/1 < aspect-ratio)`, `(calc(1px) <= width)`
            success =
                filteredRange.length === 1
                    ? arena.dataTypes[filteredRange[0]] === EnumToken.IdenTokenType ||
                        arena.dataTypes[filteredRange[0]] === EnumToken.DashedIdenTokenType
                    : filteredRange.length > 2 &&
                        filteredRange.some((token, index) => index > 0 &&
                            index < filteredRange.length - 1 &&
                            (mFLT.has(arena.dataTypes[token]) ||
                                mFGT.has(arena.dataTypes[token]) ||
                                arena.dataTypes[token] === EnumToken.ColonTokenType ||
                                arena.dataTypes[token] === EnumToken.DelimTokenType));
            if (success) {
                context.update(filteredRange.at(-1));
            }
            return {
                success,
                valid: true,
                token: success ? null : (filteredRange[1] ?? context.peek()),
                context,
                syntaxToken: property,
                errors: [],
            };
        }
        case "style-feature": {
            // <style-feature-plain> | <style-feature-boolean> | <style-range>
            const filteredRange = peekFeatureTokens(arena, context);
            // the value before the operator may have several tokens
            success =
                filteredRange.length === 1
                    ? arena.dataTypes[filteredRange[0]] === EnumToken.IdenTokenType ||
                        arena.dataTypes[filteredRange[0]] === EnumToken.DashedIdenTokenType
                    : filteredRange.length > 2 &&
                        filteredRange.some((token, index) => index > 0 &&
                            index < filteredRange.length - 1 &&
                            (mFLT.has(arena.dataTypes[token]) ||
                                mFGT.has(arena.dataTypes[token]) ||
                                arena.dataTypes[token] === EnumToken.ColonTokenType));
            if (success) {
                context.update(filteredRange.at(-1));
            }
            return {
                success,
                valid: success,
                token: success ? null : context.peek(),
                context,
                syntaxToken: property,
                errors: [],
            };
        }
        case "url": {
            const token = context.peek();
            let l;
            // inlined: arena.typeOf(token)
            if (arena.dataTypes[token] === EnumToken.UrlFunctionTokenDefType) {
                l = 0;
                let token;
                while ((token = context.peek(++l))) {
                    if (arena.dataTypes[token] !== EnumToken.WhitespaceTokenType &&
                        arena.dataTypes[token] !== EnumToken.CommentTokenType) {
                        break;
                    }
                }
                if (token != null &&
                    (arena.dataTypes[token] === EnumToken.StringTokenType ||
                        arena.dataTypes[token] === EnumToken.IdenTokenType ||
                        arena.dataTypes[token] === EnumToken.UrlTokenTokenType)) {
                    while ((token = context.peek(++l))) {
                        if (arena.dataTypes[token] !== EnumToken.WhitespaceTokenType &&
                            arena.dataTypes[token] !== EnumToken.CommentTokenType) {
                            break;
                        }
                    }
                    // inlined: arena.typeOf(token)
                    if (arena.dataTypes[token] === EnumToken.EndParensTokenType) {
                        success = true;
                        context.update(token);
                        return {
                            success: true,
                            valid: true,
                            token: null,
                            context,
                            syntaxToken: null,
                            errors: [],
                        };
                    }
                }
                break;
            }
            // inlined: arena.typeOf(token)
            if (arena.dataTypes[token] !== EnumToken.UrlFunctionTokenType) {
                success = false;
                break;
            }
            l = -1;
            const urlTokens = arena.tokens(token);
            while (++l < urlTokens.length) {
                if (arena.dataTypes[urlTokens[l]] !== EnumToken.WhitespaceTokenType &&
                    arena.dataTypes[urlTokens[l]] !== EnumToken.CommentTokenType) {
                    break;
                }
            }
            if (l < urlTokens.length) {
                success =
                    arena.dataTypes[urlTokens[l]] === EnumToken.StringTokenType ||
                        arena.dataTypes[urlTokens[l]] === EnumToken.IdenTokenType ||
                        arena.dataTypes[urlTokens[l]] === EnumToken.UrlTokenTokenType;
                context.next();
                return {
                    success: true,
                    valid: true,
                    token: null,
                    context,
                    syntaxToken: null,
                    errors: [],
                };
            }
            break;
        }
        case "css-type": {
            const token = context.peek();
            // `type(<number> | <transform-function>)`: the css type syntax
            if ((arena.dataTypes[token] === EnumToken.FunctionTokenDefType ||
                arena.dataTypes[token] === EnumToken.FunctionTokenType) &&
                equalsIgnoreCase(arena.resolveString(arena.stringValue[token]), "type")) {
                if (arena.dataTypes[token] === EnumToken.FunctionTokenDefType) {
                    context.update(context.peekRange().at(-1));
                }
                else {
                    context.next();
                }
                return {
                    success: true,
                    valid: true,
                    token: null,
                    context,
                    syntaxToken: null,
                    errors: [],
                };
            }
            // inlined: arena.typeOf(token)
            success = arena.dataTypes[token] === EnumToken.CssTypeTokenType;
            if (success) {
                context.next();
                // the multiplier follows the type: `<length>#`, `<length>+`
                const multiplier = context.tokens[context.index + 1];
                if (multiplier != null &&
                    (arena.dataTypes[multiplier] === EnumToken.Plus ||
                        (arena.dataTypes[multiplier] === EnumToken.LiteralTokenType &&
                            arena.resolveString(arena.stringValue[multiplier]) === "#"))) {
                    context.next();
                }
                return {
                    success: true,
                    valid: true,
                    token: null,
                    context,
                    syntaxToken: null,
                    errors: [],
                };
            }
            break;
        }
        case "dashed-function": {
            const token = context.peek();
            // inlined: arena.typeOf(token)
            success =
                arena.dataTypes[token] === EnumToken.CustomFunctionTokenDefType ||
                    arena.dataTypes[token] === EnumToken.CustomFunctionTokenType;
            if (success) {
                // `--name(<arguments>)`: the function and its arguments
                if (arena.dataTypes[token] === EnumToken.CustomFunctionTokenDefType) {
                    context.update(context.peekRange().at(-1));
                }
                else {
                    context.next();
                }
                return {
                    success: true,
                    valid: true,
                    token,
                    context,
                    syntaxToken: null,
                    errors: [],
                };
            }
            break;
        }
        case "block-contents":
            // inlined: arena.typeOf(context.peek())
            success = arena.dataTypes[context.peek()] === EnumToken.StartParensTokenType;
            if (success) {
                context.next();
                return {
                    success: true,
                    valid: true,
                    token: null,
                    context,
                    syntaxToken: null,
                    errors: [],
                };
            }
            return {
                success: false,
                valid: true,
                token,
                context,
                syntaxToken: property,
                errors: [],
            };
        default:
            // a type that is not defined: a syntax of the library references defined types, a syntax given to the
            // matcher (`matchSyntax('<width>', ...)`) may not
            if (!hasSyntax(property.val)) {
                throw new TypeError(`unknown type: <${property.val}>`);
            }
            return matchSyntax(arena, getParsedSyntax(ValidationSyntaxGroupEnum.Syntaxes, property.val), context, options);
    }
    if (!success &&
        // inlined: arena.typeOf(context.peek())
        arena.dataTypes[context.peek()] === EnumToken.IdenTokenType &&
        allValues.includes(arena.resolveString(arena.stringValue[context.peek()]))) {
        success = true;
    }
    if (success) {
        context.next();
        return {
            success: true,
            valid: true,
            token: null,
            context,
            syntaxToken: null,
            errors: [],
        };
    }
    return {
        success: false,
        valid: true,
        token: context.peek(),
        context,
        syntaxToken: property,
        errors: [],
    };
}
/**
 * matches a repeatable syntax
 * @param arena
 * @param syntax
 * @param context
 * @param options
 * @returns
 */
function matchRepeatableSyntax(arena, syntax, context, options) {
    const { isRepeatable, isOptional, isMandatatoryGroup, isRepeatableAtLeastOnce, ...rest } = syntax;
    let result = null;
    let tmpResult;
    let success = !!isRepeatable;
    do {
        tmpResult = matchSyntax(arena, [rest], context.slice(), options);
        if (tmpResult.success) {
            result = tmpResult;
            success = true;
            if (tmpResult.context.done()) {
                context.end();
                break;
            }
            // no token matched. the indexes of the contexts are not comparable: the result context is a slice
            if (tmpResult.context.current() === context.current()) {
                break;
            }
            context.update(result.context.current());
        }
    } while (tmpResult.success && !context.done());
    return {
        success,
        valid: true,
        token: context.peek(),
        context,
        syntaxToken: syntax,
        errors: result?.errors ?? [],
    };
}

export { ValidationTokenContext, createValidationContext, funcTypes, getMFInfo, isCssWideKeyword, isMFValue, isValidDeclarationValue, isValidSubstitution, matchAllSyntaxes, matchCompiledDefinition, matchDeclarationSyntax, matchOccurenceSyntax, matchProperty, matchSelectorSyntax, matchSimpleSelector, resetKeywordValues, selectorFunctionSyntax, takeValidationTrace, trimArray, validationCache, withoutCommaWhitespace };
