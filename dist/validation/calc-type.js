/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { TokenField } from '../ast/arena.js';
import { EnumToken } from '../ast/types.js';

/**
 * The type of a math function (CSS Values 4, "Type Checking"): the type of its result, a length, an angle, a number,
 * ..., checked against the type expected by the syntax. `width: atan2(1px, 2px)` is invalid: an angle is not a
 * length. `rotate: calc(10% + 1deg)` is invalid: the syntax of `rotate` does not accept percentages. the trigonometric
 * functions (`sin()`, `cos()`, `tan()`, `asin()`, `acos()`, `atan()`, `atan2()`) accept numbers and angles, not
 * percentages: `width: calc(sin(10%) * 1px)` is invalid.
 *
 * A type is the exponents of the base types (a length times a length is a length², divided by a length it is a
 * length). A percentage is a base type until it is added to another type: `10% + 1px` is a length (the percentage
 * is resolved against a length). The values that cannot be typed (`var()`, `env()`, an unknown function or unit) are
 * not checked.
 *
 * @module
 * @internal
 */
/**
 * index of a base type in a {@link CalcType}
 */
var Base;
(function (Base) {
    /**
     * `<length>`
     */
    Base[Base["Length"] = 0] = "Length";
    /**
     * `<angle>`
     */
    Base[Base["Angle"] = 1] = "Angle";
    /**
     * `<time>`
     */
    Base[Base["Time"] = 2] = "Time";
    /**
     * `<frequency>`
     */
    Base[Base["Frequency"] = 3] = "Frequency";
    /**
     * `<resolution>`
     */
    Base[Base["Resolution"] = 4] = "Resolution";
    /**
     * `<flex>`
     */
    Base[Base["Flex"] = 5] = "Flex";
    /**
     * `<percentage>`
     */
    Base[Base["Percent"] = 6] = "Percent";
    /**
     * the number of base types
     */
    Base[Base["Count"] = 7] = "Count";
})(Base || (Base = {}));
/**
 * the value cannot be typed: it is not checked
 */
const UNKNOWN = "unknown";
/**
 * the base type of the numeric token types
 */
const baseTypes = new Map([
    [EnumToken.LengthTokenType, 0 /* Base.Length */],
    [EnumToken.AngleTokenType, 1 /* Base.Angle */],
    [EnumToken.TimeTokenType, 2 /* Base.Time */],
    [EnumToken.FrequencyTokenType, 3 /* Base.Frequency */],
    [EnumToken.ResolutionTokenType, 4 /* Base.Resolution */],
    [EnumToken.FlexTokenType, 5 /* Base.Flex */],
    [EnumToken.PercentageTokenType, 6 /* Base.Percent */],
]);
/**
 * the keywords that are numbers in a calculation
 */
const numberKeywords = new Set(["e", "pi", "infinity", "-infinity", "nan"]);
/**
 * the math functions that are not calculations: their arguments are not checked
 */
const notCalculations = new Set(["minmax", "repeat", "fit-content"]);
/**
 * the type of a number
 */
function numberType(percent = false) {
    return { type: new Array(7 /* Base.Count */).fill(0), percent };
}
/**
 * the type of a dimension or a percentage
 * @param base
 */
function baseType(base) {
    const typed = numberType(base === 6 /* Base.Percent */);
    typed.type[base] = 1;
    return typed;
}
/**
 * true if two types are equal
 * @param a
 * @param b
 */
function equals(a, b) {
    for (let i = 0; i < 7 /* Base.Count */; i++) {
        if (a[i] !== b[i]) {
            return false;
        }
    }
    return true;
}
/**
 * the base type of a type that is a single base type with the exponent 1, -1 otherwise
 * @param type
 */
function single(type) {
    let base = -1;
    for (let i = 0; i < 7 /* Base.Count */; i++) {
        if (type[i] === 0) {
            continue;
        }
        if (type[i] !== 1 || base !== -1) {
            return -1;
        }
        base = i;
    }
    return base;
}
/**
 * add two types (`+`, `-`, the arguments of `min()`, `max()`, `clamp()`, ...): the types are the same, or one is a
 * percentage and the other is a base type (the percentage is resolved against it)
 * @param a
 * @param b
 */
function add(a, b) {
    if (a === null || b === null) {
        return null;
    }
    if (a === UNKNOWN || b === UNKNOWN) {
        return UNKNOWN;
    }
    const percent = a.percent || b.percent;
    if (equals(a.type, b.type)) {
        return { type: a.type, percent };
    }
    const left = single(a.type);
    const right = single(b.type);
    if (left === 6 /* Base.Percent */ && right !== -1) {
        return { type: b.type, percent };
    }
    if (right === 6 /* Base.Percent */ && left !== -1) {
        return { type: a.type, percent };
    }
    return null;
}
/**
 * multiply (`*`) or divide (`/`) two types: the exponents are added or subtracted
 * @param a
 * @param b
 * @param sign 1 to multiply, -1 to divide
 */
function multiply(a, b, sign) {
    if (a === null || b === null) {
        return null;
    }
    if (a === UNKNOWN || b === UNKNOWN) {
        return UNKNOWN;
    }
    const type = a.type.slice();
    for (let i = 0; i < 7 /* Base.Count */; i++) {
        type[i] += sign * b.type[i];
    }
    return { type, percent: a.percent || b.percent };
}
/**
 * the arguments of a function: the tokens between the commas, without the whitespace and the comments
 * @param arena
 * @param token
 */
function argumentsOf(arena, token) {
    const args = [[]];
    for (let child = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
        const type = arena.dataTypes[child];
        if (type === EnumToken.CommaTokenType) {
            args.push([]);
        }
        else if (type !== EnumToken.WhitespaceTokenType && type !== EnumToken.CommentTokenType) {
            args[args.length - 1].push(child);
        }
    }
    return args;
}
/**
 * an argument of a function: a single value. a sequence of tokens is not typed
 * @param arena
 * @param tokens
 */
function argumentOf(arena, tokens) {
    if (tokens.length !== 1) {
        return { typed: UNKNOWN, ident: null };
    }
    return {
        typed: tokenType(arena, tokens[0]),
        ident: arena.dataTypes[tokens[0]] === EnumToken.IdenTokenType
            ? arena.resolveString(arena.lowerStringId(arena.stringValue[tokens[0]]))
            : null,
    };
}
/**
 * the type of the arguments of a function, added (`min()`, `max()`, `clamp()`, `hypot()`, `mod()`, `atan2()`, ...)
 * @param args
 */
function sameType(args) {
    if (args.length === 0) {
        return UNKNOWN;
    }
    let result = args[0].typed;
    for (let i = 1; i < args.length; i++) {
        result = add(result, args[i].typed);
    }
    return result;
}
/**
 * true if a type is a number (`sin()` accepts a number or an angle)
 * @param typed
 * @param angle accept an angle
 */
function isNumber(typed, angle = false) {
    if (typed === UNKNOWN) {
        return true;
    }
    if (typed === null) {
        return false;
    }
    const base = single(typed.type);
    return base === -1 ? typed.type.every((exponent) => exponent === 0) : angle && base === 1 /* Base.Angle */;
}
/**
 * the type of a math function
 * @param name the name of the function, lowercase
 * @param args the arguments
 */
function functionType(name, args) {
    switch (name) {
        case "calc":
        case "abs":
            return args.length === 1 ? args[0].typed : UNKNOWN;
        case "min":
        case "max":
        case "hypot":
        case "mod":
        case "rem":
            return sameType(args);
        case "clamp":
            // `none` is an argument of clamp()
            return sameType(args.filter((arg) => arg.ident !== "none"));
        case "round":
            // the rounding strategy: nearest, up, down, to-zero
            return sameType(args.length > 0 && args[0].ident !== null && !numberKeywords.has(args[0].ident)
                ? args.slice(1)
                : args);
        case "sign": {
            const typed = args.length === 1 ? args[0].typed : UNKNOWN;
            return typed === null || typed === UNKNOWN ? typed : numberType(typed.percent);
        }
        case "sin":
        case "cos":
        case "tan":
        case "asin":
        case "acos":
        case "atan": {
            const typed = args.length === 1 ? args[0].typed : UNKNOWN;
            const trigonometric = name === "sin" || name === "cos" || name === "tan";
            // sin(), cos() and tan() accept a number or an angle, the inverse functions a number. a percentage is not
            // accepted: sin(10%), sin(10% + 1deg), sin(10% / 10%)
            if (!isNumber(typed, trigonometric) || (typed !== UNKNOWN && typed.percent)) {
                return null;
            }
            if (typed === UNKNOWN) {
                return UNKNOWN;
            }
            const result = trigonometric ? numberType() : baseType(1 /* Base.Angle */);
            result.percent = typed.percent;
            return result;
        }
        case "atan2": {
            // the arguments have the same type: the angle of the vector (x, y). a percentage is not accepted
            const typed = sameType(args);
            if (typed === null || typed === UNKNOWN) {
                return typed;
            }
            if (typed.percent) {
                return null;
            }
            const result = baseType(1 /* Base.Angle */);
            result.percent = typed.percent;
            return result;
        }
        case "pow":
        case "sqrt":
        case "log":
        case "exp": {
            let percent = false;
            for (const arg of args) {
                if (!isNumber(arg.typed)) {
                    return null;
                }
                if (arg.typed === UNKNOWN) {
                    return UNKNOWN;
                }
                percent ||= arg.typed.percent;
            }
            return numberType(percent);
        }
    }
    return UNKNOWN;
}
/**
 * the type of a parsed math function token
 * @param arena
 * @param token
 */
function treeFunctionType(arena, token) {
    const name = arena.resolveString(arena.lowerStringId(arena.stringValue[token]));
    if (notCalculations.has(name)) {
        return UNKNOWN;
    }
    return functionType(name, argumentsOf(arena, token).map((tokens) => argumentOf(arena, tokens)));
}
/**
 * the type of a math function that is a range of tokens: the function, its arguments and the closing parenthesis
 * (`atan2(` `10%` `,` `20%` `)`), the operators are tokens (`+`, `-`, `*`, `/`)
 */
class RangeParser {
    arena;
    tokens;
    /**
     * the position of the next token
     */
    index = 0;
    /**
     * @param arena the arena of the tokens
     */
    constructor(arena, tokens) {
        this.arena = arena;
        this.tokens = tokens;
    }
    /**
     * the type of the range, {@link UNKNOWN} when it is not a single math function
     */
    parse() {
        const result = this.primary();
        this.skip();
        return this.index === this.tokens.length ? result.typed : UNKNOWN;
    }
    /**
     * the type of the token at the current position, skipping the whitespace and the comments
     */
    peek() {
        this.skip();
        return this.index < this.tokens.length ? this.arena.dataTypes[this.tokens[this.index]] : null;
    }
    /**
     * skip the whitespace and the comments
     */
    skip() {
        while (this.index < this.tokens.length &&
            (this.arena.dataTypes[this.tokens[this.index]] === EnumToken.WhitespaceTokenType ||
                this.arena.dataTypes[this.tokens[this.index]] === EnumToken.CommentTokenType)) {
            this.index++;
        }
    }
    /**
     * the operator at the current position: `+`, `-`, `*`, `/`, null otherwise
     */
    operator() {
        const type = this.peek();
        switch (type) {
            case EnumToken.Plus:
            case EnumToken.Add:
                return "+";
            case EnumToken.Sub:
                return "-";
            case EnumToken.Star:
            case EnumToken.Mul:
                return "*";
            case EnumToken.Div:
                return "/";
            case EnumToken.LiteralTokenType:
            case EnumToken.DelimTokenType: {
                const value = this.arena.resolveString(this.arena.stringValue[this.tokens[this.index]]);
                return value === "+" || value === "-" || value === "*" || value === "/" ? value : null;
            }
        }
        return null;
    }
    /**
     * a sum: products separated by `+` and `-`
     */
    sum() {
        let result = this.product();
        for (let op = this.operator(); op === "+" || op === "-"; op = this.operator()) {
            this.index++;
            result = { typed: add(result.typed, this.product().typed), ident: null };
        }
        return result;
    }
    /**
     * a product: values separated by `*` and `/`
     */
    product() {
        let result = this.primary();
        for (let op = this.operator(); op === "*" || op === "/"; op = this.operator()) {
            this.index++;
            result = { typed: multiply(result.typed, this.primary().typed, op === "*" ? 1 : -1), ident: null };
        }
        return result;
    }
    /**
     * a value: a number, a dimension, a keyword, a parenthesized sum or a function
     */
    primary() {
        const type = this.peek();
        if (type === null) {
            return { typed: UNKNOWN, ident: null };
        }
        const token = this.tokens[this.index];
        if (type === EnumToken.StartParensTokenType) {
            this.index++;
            const result = this.sum();
            if (this.peek() === EnumToken.EndParensTokenType) {
                this.index++;
            }
            return { typed: result.typed, ident: null };
        }
        if (type === EnumToken.MathFunctionTokenDefType) {
            this.index++;
            const name = this.arena.resolveString(this.arena.lowerStringId(this.arena.stringValue[token]));
            const args = [];
            while (this.peek() !== null && this.peek() !== EndParens) {
                args.push(this.sum());
                if (this.peek() === EnumToken.CommaTokenType) {
                    this.index++;
                }
                else if (this.peek() !== EndParens) {
                    // not a calculation: the rest of the function is skipped
                    this.close(1);
                    return { typed: UNKNOWN, ident: null };
                }
            }
            this.index++;
            return { typed: notCalculations.has(name) ? UNKNOWN : functionType(name, args), ident: null };
        }
        this.index++;
        // a function that is not a math function (var(), env(), ...): not typed
        if (type === EnumToken.FunctionTokenDefType || isOpening(type)) {
            this.close(1);
            return { typed: UNKNOWN, ident: null };
        }
        return {
            typed: tokenType(this.arena, token),
            ident: type === EnumToken.IdenTokenType
                ? this.arena.resolveString(this.arena.lowerStringId(this.arena.stringValue[token]))
                : null,
        };
    }
    /**
     * skip the tokens up to the parenthesis that closes the current function
     * @param depth the number of open parentheses
     */
    close(depth) {
        while (this.index < this.tokens.length && depth > 0) {
            const type = this.arena.dataTypes[this.tokens[this.index++]];
            if (type === EnumToken.EndParensTokenType) {
                depth--;
            }
            else if (type === EnumToken.StartParensTokenType || isOpening(type)) {
                depth++;
            }
        }
    }
}
/**
 * the closing parenthesis
 */
const EndParens = EnumToken.EndParensTokenType;
/**
 * true if a token opens a function that is a range of tokens (`var(`, `env(`, `min(`, ...)
 * @param type
 */
function isOpening(type) {
    return EnumToken[type]?.endsWith("DefType") ?? false;
}
/**
 * the type of a token of a calculation
 * @param arena
 * @param token
 */
function tokenType(arena, token) {
    const type = arena.dataTypes[token];
    switch (type) {
        case EnumToken.NumberTokenType:
        case EnumToken.FractionTokenType:
        case EnumToken.InfinityTokenType:
        case EnumToken.NegativeInfinityTokenType:
        case EnumToken.NaNTokenType:
            return numberType();
        case EnumToken.IdenTokenType:
            return numberKeywords.has(arena.resolveString(arena.lowerStringId(arena.stringValue[token])))
                ? numberType()
                : UNKNOWN;
        case EnumToken.BinaryExpressionTokenType: {
            const l = tokenType(arena, arena.field(token, TokenField.L));
            const r = tokenType(arena, arena.field(token, TokenField.R));
            switch (arena.numericValue[token]) {
                case EnumToken.Add:
                case EnumToken.Sub:
                    return add(l, r);
                case EnumToken.Mul:
                    return multiply(l, r, 1);
                case EnumToken.Div:
                    return multiply(l, r, -1);
            }
            return UNKNOWN;
        }
        case EnumToken.ListTokenType:
        case EnumToken.ParensTokenType: {
            const args = argumentsOf(arena, token);
            return args.length === 1 ? argumentOf(arena, args[0]).typed : UNKNOWN;
        }
        case EnumToken.MathFunctionTokenType:
            return treeFunctionType(arena, token);
    }
    const base = baseTypes.get(type);
    return base === undefined ? UNKNOWN : baseType(base);
}
/**
 * true if two values of a calculation can be added (`+`, `-`): they have the same type, or one is a percentage and the
 * other is a base type (`0% + 1px`, `0px + 1em`). `0px + 1s` and `0 + 1px` cannot be added. the values that cannot be
 * typed (`var()`) can be added
 * @param arena
 * @param a
 * @param b
 */
function canAdd(arena, a, b) {
    return add(tokenType(arena, a), tokenType(arena, b)) !== null;
}
/**
 * the base types and the percentage types: `<length>` is a length, `<length-percentage>` a length or a percentage
 */
const expected = new Map([
    ["number", { base: null, percent: false }],
    ["integer", { base: null, percent: false }],
    ["zero", { base: null, percent: false }],
    ["percentage", { base: 6 /* Base.Percent */, percent: true }],
    ["length", { base: 0 /* Base.Length */, percent: false }],
    ["length-percentage", { base: 0 /* Base.Length */, percent: true }],
    ["angle", { base: 1 /* Base.Angle */, percent: false }],
    ["angle-percentage", { base: 1 /* Base.Angle */, percent: true }],
    ["time", { base: 2 /* Base.Time */, percent: false }],
    ["time-percentage", { base: 2 /* Base.Time */, percent: true }],
    ["frequency", { base: 3 /* Base.Frequency */, percent: false }],
    ["frequency-percentage", { base: 3 /* Base.Frequency */, percent: true }],
    ["resolution", { base: 4 /* Base.Resolution */, percent: false }],
    ["flex", { base: 5 /* Base.Flex */, percent: false }],
]);
/**
 * true if the type of a math function is the type of the syntax (`<angle>`, `<length-percentage>`, ...). the types
 * that are not checked (`<calc-sum>`, `<dimension>`, ...) and the values that cannot be typed are accepted
 * @param arena
 * @param token the math function: a parsed function, or a range of tokens (the function, its arguments and the
 * closing parenthesis)
 * @param syntax the type of the syntax: `angle`, `length-percentage`, ...
 */
function matchesCalcType(arena, token, syntax) {
    const target = expected.get(syntax);
    if (target === undefined) {
        return true;
    }
    // a parsed math function, or a range of tokens
    const typed = Array.isArray(token)
        ? new RangeParser(arena, token).parse()
        : arena.dataTypes[token] === EnumToken.MathFunctionTokenType
            ? tokenType(arena, token)
            : UNKNOWN;
    if (typed === UNKNOWN) {
        return true;
    }
    if (typed === null) {
        return false;
    }
    // a percentage of a type that does not accept percentages is not resolved: `rotate: atan2(10%, 20%)`
    if (typed.percent && !target.percent) {
        return false;
    }
    if (target.base === null) {
        return typed.type.every((exponent) => exponent === 0);
    }
    const base = single(typed.type);
    // a percentage type is a percentage, or the type the percentage is resolved against
    return base === target.base || (target.percent && base === 6 /* Base.Percent */);
}

export { canAdd, matchesCalcType };
