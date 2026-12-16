import type { ErrorDescription, ParserOptions, Token } from "../../@types/index.d.ts";
import { type AstArena, TokenField } from "../../ast/arena.ts";
import { EnumToken, Features } from "../../ast/types.ts";
import { buildExpression, evaluate } from "../../ast/math/expression.ts";
import { gcd } from "../../ast/math/math.ts";
import { mediaTypes, mFGT, mFLT, tokensfuncDefMap, isFunctionDefType } from "../../syntax/constants.ts";

import {
    createValidationContext,
    getMFInfo,
    isMFValue,
    matchAllSyntaxes,
    trimArray,
    withoutCommaWhitespace,
} from "../../validation/match.ts";
import { MediaFeatureType, ValidationSyntaxGroupEnum } from "../../validation/parser/typedef.ts";
import type { ValidationFunctionToken } from "../../validation/parser/types.d.ts";
import type { ValidationMatch } from "../../validation/types.d.ts";
import { getParsedSyntax } from "../../validation/config.ts";
import { matchOperatorFunction } from "./at-rule-generic.ts";
import { equalsIgnoreCase } from "./text.ts";

// https://drafts.csswg.org/mediaqueries/#media-descriptor-table:~:text=It%20is%20invalid%20to%20mix%20and%20and%20or%20and%20not%20at%20the%20same%20%E2%80%9Clevel%E2%80%9D%20of%20a%20media%20query%2E
// 'or' is not allowed at the same level as 'and' and 'not'
// 'or' is not allowed outside of parentheses
// https://drafts.csswg.org/mediaqueries/#error-handling
// error recovery

export function parseMediaqueryList(
    arena: AstArena,
    stream: Token[],
    options: ParserOptions,
): {
    errors: ErrorDescription[];
    success: boolean;
} {
    let matchCount: number = 0;
    const errors: ErrorDescription[] = [];
    let hasErrors: boolean = false;
    const parts: Token[][] = [[]];

    for (const token of stream) {
        const type: EnumToken = arena.dataTypes[token];

        if (type === EnumToken.CommaTokenType && matchCount === 0) {
            parts.push([]);
            continue;
        }

        parts[parts.length - 1].push(token);

        if (type === EnumToken.StartParensTokenType || isFunctionDefType(type)) {
            matchCount++;
        } else if (type === EnumToken.EndParensTokenType && matchCount > 0) {
            matchCount--;
        }
    }

    {
        for (const stream of parts.slice()) {
            let success: boolean = true;
            let i: number;
            let currentScope: Set<EnumToken> = new Set();
            const scopes: Array<Set<EnumToken>> = [currentScope];
            const stack: Token[] = [];
            // the calc() expression that is closed is malformed, see below
            let calcMalformed: boolean = false;
            const tokens: Token[] = [];
            let expectAndOrComma: boolean = false;
            const operatorError: ErrorDescription | null = matchOperatorFunction(arena, stream, options);

            if (operatorError != null) {
                success = false;
                errors.push(operatorError);
            }

            i = 0;

            while (
                i < stream.length &&
                (arena.dataTypes[stream[i]] === EnumToken.WhitespaceTokenType ||
                    arena.dataTypes[stream[i]] === EnumToken.CommentTokenType)
            ) {
                tokens.push(stream[i]);
                i++;
            }

            // [not | only] <media-type> [ and <media-condition-without-or>  ]?
            let modifier: string | null = null;

            if (i < stream.length && arena.dataTypes[stream[i]] === EnumToken.IdenTokenType) {
                const val = arena.resolveString(arena.lowerStringId(arena.stringValue[stream[i]]));

                if (val === "not" || val === "only") {
                    modifier = val;
                    tokens.push(stream[i]);
                    i++;

                    while (
                        i < stream.length &&
                        (arena.dataTypes[stream[i]] === EnumToken.WhitespaceTokenType ||
                            arena.dataTypes[stream[i]] === EnumToken.CommentTokenType)
                    ) {
                        tokens.push(stream[i]);
                        i++;
                    }
                }
            }

            if (modifier != null && i === stream.length) {
                success = false;
                errors.push({
                    action: "drop",
                    message: `expecting '<media-type>'`,
                    node: stream[i - 1],
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[i - 1])),
                    ],
                });
            } else if (modifier === "only" && arena.dataTypes[stream[i]] !== EnumToken.IdenTokenType) {
                // only is followed by a media type
                success = false;
                errors.push({
                    action: "drop",
                    message: `expecting '<media-type>'`,
                    node: stream[i],
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[i])),
                    ],
                });
            } else if (i < stream.length) {
                if (arena.dataTypes[stream[i]] === EnumToken.IdenTokenType) {
                    const val = arena.resolveString(arena.lowerStringId(arena.stringValue[stream[i]]));

                    if (mediaTypes.includes(val)) {
                        tokens.push(stream[i]);
                        i++;
                    } else {
                        success = false;
                        errors.push({
                            action: "drop",
                            message: `expecting '<media-type>'`,
                            node: stream[i],
                            // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[i]))
                            location: [
                                options.source!.file,
                                ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[i])),
                            ],
                        });
                    }
                } else if (arena.dataTypes[stream[i]] !== EnumToken.StartParensTokenType) {
                    success = false;
                    errors.push({
                        action: "drop",
                        message: `expecting '('`,
                        node: stream[i],
                        // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[i]))
                        location: [
                            options.source!.file,
                            ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[i])),
                        ],
                    });
                }
            }

            for (; i < stream.length; i++) {
                tokens.push(stream[i]);

                if (
                    arena.dataTypes[stream[i]] === EnumToken.WhitespaceTokenType ||
                    arena.dataTypes[stream[i]] === EnumToken.CommentTokenType
                ) {
                    continue;
                }

                if (expectAndOrComma) {
                    //     let valid: boolean = true;
                    //
                    //     if (arena.dataTypes[stream[i]] === EnumToken.IdenTokenType) {
                    //         const val: string = arena.resolveString(arena.lowerStringId(arena.stringValue[stream[i]]));
                    //         valid = val === "and" || val === "or";
                    //     } else {
                    //         valid = arena.dataTypes[stream[i]] !== EnumToken.CommaTokenType;
                    //     }

                    expectAndOrComma = false;
                }

                if (
                    arena.dataTypes[stream[i]] === EnumToken.StartParensTokenType ||
                    isFunctionDefType(arena.dataTypes[stream[i]])
                ) {
                    scopes.push((currentScope = new Set()));
                    stack.push(stream[i]);
                    continue;
                }

                // the top of the stack is a calc() expression, an expression in parentheses in a calc() expression or an
                // operator of the expression: the operators are checked. an operator is on the stack until the next operator
                // or `)`, like `(` until `)`: one value follows the operator, or the start of the expression.
                // `calc(1px +)`, `calc( + 1px)`, `calc(1px 2px)` are malformed
                const expression: boolean =
                    stack.length > 0 &&
                    ((arena.dataTypes[stack[stack.length - 1]] === EnumToken.Add ||
                            arena.dataTypes[stack[stack.length - 1]] === EnumToken.Sub ||
                            arena.dataTypes[stack[stack.length - 1]] === EnumToken.Mul ||
                            arena.dataTypes[stack[stack.length - 1]] === EnumToken.Div ||
                            (arena.dataTypes[stack[stack.length - 1]] === EnumToken.MathFunctionTokenDefType &&
                                arena.stringEqualsIgnoreCase(arena.stringValue[stack[stack.length - 1]], "calc"))) ||
                        (arena.dataTypes[stack[stack.length - 1]] === EnumToken.StartParensTokenType &&
                            stack.length > 1 &&
                            (arena.dataTypes[stack[stack.length - 2]] === EnumToken.Add ||
                                arena.dataTypes[stack[stack.length - 2]] === EnumToken.Sub ||
                                arena.dataTypes[stack[stack.length - 2]] === EnumToken.Mul ||
                                arena.dataTypes[stack[stack.length - 2]] === EnumToken.Div ||
                                (arena.dataTypes[stack[stack.length - 2]] === EnumToken.MathFunctionTokenDefType &&
                                    arena.stringEqualsIgnoreCase(arena.stringValue[stack[stack.length - 2]], "calc")))));

                if (expression) {
                    if (arena.dataTypes[stream[i]] === EnumToken.Plus) {
                        arena.dataTypes[stream[i]] = EnumToken.Add;
                    } else if (arena.dataTypes[stream[i]] === EnumToken.Star) {
                        arena.dataTypes[stream[i]] = EnumToken.Mul;
                    } else if (arena.dataTypes[stream[i]] === EnumToken.LiteralTokenType) {
                        if (arena.stringEquals(arena.stringValue[stream[i]], "-")) {
                            arena.dataTypes[stream[i]] = EnumToken.Sub;
                        } else if (arena.stringEquals(arena.stringValue[stream[i]], "/")) {
                            arena.dataTypes[stream[i]] = EnumToken.Div;
                        }
                    }

                    if (
                        arena.dataTypes[stream[i]] === EnumToken.EndParensTokenType ||
                        arena.dataTypes[stream[i]] === EnumToken.Add ||
                        arena.dataTypes[stream[i]] === EnumToken.Sub ||
                        arena.dataTypes[stream[i]] === EnumToken.Mul ||
                        arena.dataTypes[stream[i]] === EnumToken.Div
                    ) {
                        let values: number = 0;

                        for (let j = tokens.length - 2; tokens[j] !== stack[stack.length - 1]; j--) {
                            if (
                                arena.dataTypes[tokens[j]] !== EnumToken.WhitespaceTokenType &&
                                arena.dataTypes[tokens[j]] !== EnumToken.CommentTokenType
                            ) {
                                values++;
                            }
                        }

                        if (values !== 1) {
                            calcMalformed = true;
                        }

                        if (
                            arena.dataTypes[stack[stack.length - 1]] === EnumToken.Add ||
                            arena.dataTypes[stack[stack.length - 1]] === EnumToken.Sub ||
                            arena.dataTypes[stack[stack.length - 1]] === EnumToken.Mul ||
                            arena.dataTypes[stack[stack.length - 1]] === EnumToken.Div
                        ) {
                            stack.pop();
                        }
                    }

                    // the operands and the operators are the arguments of calc(), they are not read as a query
                    if (arena.dataTypes[stream[i]] !== EnumToken.EndParensTokenType) {
                        if (
                            arena.dataTypes[stream[i]] === EnumToken.Add ||
                            arena.dataTypes[stream[i]] === EnumToken.Sub ||
                            arena.dataTypes[stream[i]] === EnumToken.Mul ||
                            arena.dataTypes[stream[i]] === EnumToken.Div
                        ) {
                            stack.push(stream[i]);
                        }

                        continue;
                    }
                }

                // `<` and `>` are the operators of a range: `(width < 400px)`, `(400px > width)`
                if (arena.dataTypes[stream[i]] === EnumToken.LiteralTokenType) {
                    const value: string = arena.resolveString(arena.stringValue[stream[i]]);

                    if (value === "<") {
                        arena.dataTypes[stream[i]] = EnumToken.LtTokenType;
                    } else if (value === ">") {
                        arena.dataTypes[stream[i]] = EnumToken.GtTokenType;
                    }
                }

                switch (arena.dataTypes[stream[i]]) {
                    case EnumToken.ColonTokenType:
                    case EnumToken.LtTokenType:
                    case EnumToken.LteTokenType:
                    case EnumToken.GtTokenType:
                    case EnumToken.GteTokenType:
                    case EnumToken.DelimTokenType:
                        stack.push(stream[i]);
                        break;

                    case EnumToken.IdenTokenType:
                        {
                            const val: string = arena.resolveString(arena.lowerStringId(arena.stringValue[stream[i]]));

                            if (val === "and" || val === "or") {
                                arena.dataTypes[stream[i]] =
                                    val === "and" ? EnumToken.AndTokenType : EnumToken.OrTokenType;

                                if (
                                    val === "or" &&
                                    scopes.length === 1 &&
                                    scopes[0].size > 0 &&
                                    !scopes[0].has(EnumToken.OrTokenType)
                                ) {
                                    success = false;
                                    errors.push({
                                        action: "drop",
                                        node: stream[i],
                                        message: `<or> is not allowed outside of parentheses`,
                                        // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[i]))
                                        location: [
                                            options.source!.file,
                                            ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[i])),
                                        ],
                                    });

                                    break;
                                }

                                if (currentScope.has(val === "or" ? EnumToken.AndTokenType : EnumToken.OrTokenType)) {
                                    success = false;
                                    errors.push({
                                        action: "drop",
                                        node: stream[i],
                                        message: `cannot mix <and> and <or> at the same level`,
                                        // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[i]))
                                        location: [
                                            options.source!.file,
                                            ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[i])),
                                        ],
                                    });
                                }

                                currentScope.add(arena.dataTypes[stream[i]]);
                                stack.push(stream[i]);
                            }
                        }

                        break;

                    case EnumToken.EndParensTokenType:
                        if (stack.length > 0 && isFunctionDefType(arena.dataTypes[stack[stack.length - 1]])) {
                            const index: number = tokens.indexOf(stack[stack.length - 1]);

                            arena.spanLocation(tokens[index], tokens[index], stream[i]);
                            arena.dataTypes[tokens[index]] = tokensfuncDefMap.get(
                                arena.dataTypes[tokens[index]],
                            ) as EnumToken;
                            arena.setTokenList(
                                tokens[index],
                                withoutCommaWhitespace(arena, trimArray(arena, tokens.slice(index + 1, tokens.length - 1))),
                            );

                            tokens.length = index + 1;

                            // the arguments of calc() are an expression, like in a declaration. the expression is checked while its tokens
                            // are read: a malformed expression is invalid
                            if (expression && arena.dataTypes[tokens[index]] === EnumToken.MathFunctionTokenType) {
                                if (calcMalformed) {
                                    calcMalformed = false;
                                    success = false;
                                    errors.push({
                                        action: "drop",
                                        node: tokens[index],
                                        message: "malformed calc() expression",
                                        // inlined: options.source!.getSourceLocation(arena.getSpanStart(tokens[index]))
                                        location: [
                                            options.source!.file,
                                            ...options.source!.lineStarts.getOffsets(arena.getSpanStart(tokens[index])),
                                        ],
                                    });
                                } else {
                                    const expression: Token | null = buildExpression(
                                        arena,
                                        arena.tokens(tokens[index]),
                                    );

                                    if (expression != null) {
                                        arena.setTokenList(tokens[index], [expression]);
                                    }
                                }
                            }

                            const syntax = (
                                getParsedSyntax(
                                    ValidationSyntaxGroupEnum.Syntaxes,
                                    arena.resolveString(arena.stringValue[tokens[index]]) + "()",
                                ) as ValidationFunctionToken[]
                            )?.[0]?.chi as ValidationFunctionToken[];
                            const result: ValidationMatch = matchAllSyntaxes(
                                arena,
                                // the functions with several syntaxes are the colors, they are not the value of a media
                                // feature: `(min-width: rgb(255 0 0))` is invalid
                                Array.isArray(syntax?.[0]) ? [] : syntax,
                                createValidationContext(arena, arena.tokens(tokens[index])),
                                options,
                            );

                            stack.pop();
                            scopes.pop();
                            currentScope = scopes.at(-1)!;

                            if (!result.success) {
                                for (const error of result.errors) {
                                    errors.push(error);
                                }

                                success = false;
                            }

                            break;
                        }

                        // feature
                        if (
                            stack.length > 0 &&
                            (mFLT.has(arena.dataTypes[stack[stack.length - 1]]) ||
                                mFGT.has(arena.dataTypes[stack[stack.length - 1]]))
                        ) {
                            // <mf-lt> | <mf-gt>
                            const index: number = tokens.indexOf(stack.at(-1)!);
                            const prevToken: Token = stack[stack.length - 2];

                            if (mFLT.has(arena.dataTypes[prevToken]) || mFGT.has(arena.dataTypes[prevToken])) {
                                // const index: number = tokens.indexOf(stack.at(-1)!);
                                // <mf-lt> | <mf-name>
                                const index2: number = tokens.indexOf(prevToken);
                                // '('
                                const index3: number = tokens.indexOf(stack.at(-3)!);

                                const left: Token[] = trimArray(arena, tokens.slice(index3 + 1, index2));
                                const right: Token[] = trimArray(arena, tokens.slice(index + 1, tokens.length - 1));
                                const names: Token[] = trimArray(arena, tokens.slice(index2 + 1, index));

                                const filteredNames = names.filter(
                                    (n) =>
                                        arena.dataTypes[n] !== EnumToken.WhitespaceTokenType &&
                                        arena.dataTypes[n] !== EnumToken.CommentTokenType,
                                );

                                const name: string = arena.resolveString(arena.stringValue[filteredNames[0]]);
                                const mfInfo = getMFInfo(name);

                                for (const val of [left, right]) {
                                    if ((options.features ?? Features.DEFAULT) & Features.COMPUTE_CALC_EXPRESSION) {
                                        if (
                                            mfInfo == null ||
                                            (mfInfo.type !== MediaFeatureType.KeywordType &&
                                                mfInfo.type !== MediaFeatureType.StringType)
                                        ) {
                                            for (let l = 0; l < val.length; l++) {
                                                if (
                                                    arena.dataTypes[val[l]] === EnumToken.MathFunctionTokenType &&
                                                    arena.resolveString(arena.stringValue[val[l]]) === "calc"
                                                ) {
                                                    const value = evaluate(arena, [val[l]]);

                                                    // a calculation that is not computed (`calc(var(--a) * 4)`) keeps its calc()
                                                    if (
                                                        value.length === 1 &&
                                                        arena.dataTypes[value[0]] !==
                                                            EnumToken.BinaryExpressionTokenType
                                                    ) {
                                                        arena.copyLocation(value[0], val[l]);
                                                        val[l] = value[0];
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }

                                for (const val of [left, right]) {
                                    if (mfInfo?.type === MediaFeatureType.RatioType) {
                                        const filteredValues = val.filter(
                                            (n) =>
                                                arena.dataTypes[n] !== EnumToken.WhitespaceTokenType &&
                                                arena.dataTypes[n] !== EnumToken.CommentTokenType,
                                        );

                                        if (filteredValues.length === 3) {
                                            if ((options.features ?? Features.DEFAULT) & Features.COMPUTE_CALC_EXPRESSION) {
                                                const div = gcd(
                                                    arena.numericValue[filteredValues[0]] as number,
                                                    arena.numericValue[filteredValues[2]] as number,
                                                );

                                                if (div > 1) {
                                                    arena.numericValue[filteredValues[0]] =
                                                        (arena.numericValue[filteredValues[0]] as number) / div;
                                                    arena.numericValue[filteredValues[2]] =
                                                        (arena.numericValue[filteredValues[2]] as number) / div;
                                                }
                                            }

                                            val.splice(0, val.length, ...filteredValues);
                                        }
                                    }
                                }

                                const rangeQuery: Token = arena.createToken(EnumToken.MediaRangeQueryTokenType);

                                // inlined: arena.setField(rangeQuery, TokenField.L, ...left)
                                arena.setTokenList(arena.fieldList(rangeQuery, TokenField.L), left);
                                // inlined: arena.setField(rangeQuery, TokenField.Val, ...filteredNames)
                                arena.setTokenList(arena.fieldList(rangeQuery, TokenField.Val), filteredNames);
                                // inlined: arena.setField(rangeQuery, TokenField.Op, prevToken)
                                arena.setTokenList(arena.fieldList(rangeQuery, TokenField.Op), [prevToken]);
                                // inlined: arena.setField(rangeQuery, TokenField.Op2, stack[stack.length - 1])
                                arena.setTokenList(arena.fieldList(rangeQuery, TokenField.Op2), [
                                    stack[stack.length - 1],
                                ]);
                                // inlined: arena.setField(rangeQuery, TokenField.R, ...right)
                                arena.setTokenList(arena.fieldList(rangeQuery, TokenField.R), right);

                                if (left.length > 0 && right.length > 0) {
                                    arena.spanLocation(rangeQuery, left[0], right[right.length - 1]);
                                }

                                tokens.splice(index3 + 1, tokens.length - index3 - 2, rangeQuery);

                                stack.pop();
                                stack.pop();
                            }
                        }

                        if (
                            stack.length > 0 &&
                            (mFGT.has(arena.dataTypes[stack[stack.length - 1]]) ||
                                mFLT.has(arena.dataTypes[stack[stack.length - 1]]) ||
                                arena.dataTypes[stack[stack.length - 1]] === EnumToken.DelimTokenType ||
                                arena.dataTypes[stack[stack.length - 1]] === EnumToken.ColonTokenType)
                        ) {
                            const index2: number = tokens.indexOf(stack.at(-1)!);
                            const index3: number = tokens.indexOf(stack.at(-2)!);

                            let names: Token[] = trimArray(arena, tokens.slice(index3 + 1, index2));
                            let values: Token[] = trimArray(arena, tokens.slice(index2 + 1, tokens.length - 1));
                            let swapped: boolean = false;

                            // the value is before the name: `(400px <= width)` is `(width >= 400px)`. the operands are
                            // swapped and the operator is reversed
                            if (arena.dataTypes[stack[stack.length - 1]] !== EnumToken.ColonTokenType) {
                                const first = (list: Token[]): Token | undefined =>
                                    list.find(
                                        (n) =>
                                            arena.dataTypes[n] !== EnumToken.WhitespaceTokenType &&
                                            arena.dataTypes[n] !== EnumToken.CommentTokenType,
                                    );
                                const left: Token | undefined = first(names);
                                const right: Token | undefined = first(values);

                                if (
                                    left !== undefined &&
                                    right !== undefined &&
                                    arena.dataTypes[left] !== EnumToken.IdenTokenType &&
                                    arena.dataTypes[left] !== EnumToken.MediaFeatureTokenType &&
                                    (arena.dataTypes[right] === EnumToken.IdenTokenType ||
                                        arena.dataTypes[right] === EnumToken.MediaFeatureTokenType)
                                ) {
                                    [names, values] = [values, names];

                                    const op: Token = stack[stack.length - 1];

                                    switch (arena.dataTypes[op]) {
                                        case EnumToken.LtTokenType:
                                            arena.dataTypes[op] = EnumToken.GtTokenType;
                                            break;
                                        case EnumToken.LteTokenType:
                                            arena.dataTypes[op] = EnumToken.GteTokenType;
                                            break;
                                        case EnumToken.GtTokenType:
                                            arena.dataTypes[op] = EnumToken.LtTokenType;
                                            break;
                                        case EnumToken.GteTokenType:
                                            arena.dataTypes[op] = EnumToken.LteTokenType;
                                            break;
                                    }
                                }
                            }

                            const filteredNames = (swapped ? values : names).filter(
                                (n) =>
                                    arena.dataTypes[n] !== EnumToken.WhitespaceTokenType &&
                                    arena.dataTypes[n] !== EnumToken.CommentTokenType,
                            );

                            const name: string = arena.resolveString(arena.stringValue[filteredNames[0]]);

                            const mfInfo = getMFInfo(name);
                            if ((options.features ?? Features.DEFAULT) & Features.COMPUTE_CALC_EXPRESSION) {
                                if (
                                    mfInfo == null ||
                                    (mfInfo.type !== MediaFeatureType.KeywordType &&
                                        mfInfo.type !== MediaFeatureType.StringType)
                                ) {
                                    const val = swapped ? names : values;

                                    for (let l = 0; l < val.length; l++) {
                                        if (
                                            arena.dataTypes[val[l]] === EnumToken.MathFunctionTokenType &&
                                            arena.resolveString(arena.stringValue[val[l]]) === "calc"
                                        ) {
                                            const value = evaluate(arena, [val[l]]);

                                            // a calculation that is not computed (`calc(var(--a) * 4)`) keeps its calc()
                                            if (
                                                value.length === 1 &&
                                                arena.dataTypes[value[0]] !== EnumToken.BinaryExpressionTokenType
                                            ) {
                                                arena.copyLocation(value[0], val[l]);
                                                val[l] = value[0];
                                            }
                                        }
                                    }
                                }
                            }

                            // `<`, `<=`, `>` and `>=` compare the feature with the value: the value is not
                            // restricted by the range of the feature, `(horizontal-viewport-segments > 0)`
                            const isComparison: boolean =
                                mFGT.has(arena.dataTypes[stack[stack.length - 1]]) ||
                                mFLT.has(arena.dataTypes[stack[stack.length - 1]]);
                            const mfValue = isMFValue(
                                arena,
                                name,
                                swapped ? names : values,
                                isComparison || arena.dataTypes[stack[stack.length - 1]] === EnumToken.DelimTokenType,
                                !isComparison,
                            );

                            if (!mfValue.success) {
                                success = false;
                                const arr = swapped ? names : values;
                                errors.push({
                                    action: "drop",
                                    node: arr[0],
                                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(arr[0]))
                                    location: [
                                        options.source!.file,
                                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(arr[0])),
                                    ],
                                    message:
                                        mfValue.isValueAllowed === false
                                            ? "invalid <mf-name>"
                                            : mfValue.range != null
                                              ? `expected <mf-value> ${
                                                    mfValue.range.max == null
                                                        ? `>= ${mfValue.range.min}`
                                                        : mfValue.range.min == null
                                                          ? `<= ${mfValue.range.max}`
                                                          : `in the range [${mfValue.range.min}, ${mfValue.range.max}]`
                                                }`
                                              : "expected <mf-value>",
                                });

                                break;
                            }

                            if (mfInfo?.type === MediaFeatureType.RatioType) {
                                const val = swapped ? names : values;

                                const filteredValues = val.filter(
                                    (n) =>
                                        arena.dataTypes[n] !== EnumToken.WhitespaceTokenType &&
                                        arena.dataTypes[n] !== EnumToken.CommentTokenType,
                                );

                                if (filteredValues.length === 3) {
                                    if ((options.features ?? Features.DEFAULT) & Features.COMPUTE_CALC_EXPRESSION) {
                                        const div = gcd(
                                            arena.numericValue[filteredValues[0]] as number,
                                            arena.numericValue[filteredValues[2]] as number,
                                        );

                                        if (div > 1) {
                                            arena.numericValue[filteredValues[0]] =
                                                (arena.numericValue[filteredValues[0]] as number) / div;
                                            arena.numericValue[filteredValues[2]] =
                                                (arena.numericValue[filteredValues[2]] as number) / div;
                                        }
                                    }

                                    val.splice(0, val.length, ...filteredValues);
                                }
                            }

                            // inlined: arena.typeOf(stack.at(-1))
                            if (arena.dataTypes[stack.at(-1) as number] === EnumToken.ColonTokenType) {
                                if (name.startsWith("min-")) {
                                    // inlined: arena.setStr(filteredNames[0], name.substring(4))
                                    arena.stringValue[filteredNames[0]] = arena.internString(name.substring(4));
                                    arena.dataTypes[stack[stack.length - 1]] = EnumToken.GteTokenType;
                                } else if (name.startsWith("max-")) {
                                    // inlined: arena.setStr(filteredNames[0], name.substring(4))
                                    arena.stringValue[filteredNames[0]] = arena.internString(name.substring(4));
                                    arena.dataTypes[stack[stack.length - 1]] = EnumToken.LteTokenType;
                                }
                            }

                            const condition: Token = arena.createToken(EnumToken.MediaQueryConditionTokenType);

                            // inlined: arena.setField(condition, TokenField.L, ...names)
                            arena.setTokenList(arena.fieldList(condition, TokenField.L), names);
                            // inlined: arena.setField(condition, TokenField.Op, stack.pop() as Token)
                            arena.setTokenList(arena.fieldList(condition, TokenField.Op), [stack.pop() as Token]);
                            // inlined: arena.setField(condition, TokenField.R, ...values)
                            arena.setTokenList(arena.fieldList(condition, TokenField.R), values);

                            if (names.length > 0 && values.length > 0) {
                                arena.spanLocation(condition, names[0], values[values.length - 1]);
                            }

                            tokens.splice(index3 + 1, tokens.length - index3 - 2, condition);
                        }

                        if (stack.length === 0) {
                            success = false;
                            errors.push({
                                action: "drop",
                                node: stream[i],
                                // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[i]))
                                location: [
                                    options.source!.file,
                                    ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[i])),
                                ],
                                message: `unmatched ')'`,
                            });

                            break;
                        }

                        {
                            const index: number = tokens.indexOf(stack[stack.length - 1]);

                            arena.dataTypes[tokens[index]] = EnumToken.ParensTokenType;
                            arena.setTokenList(tokens[index], tokens.slice(index + 1, tokens.length - 1));
                            arena.spanLocation(tokens[index], tokens[index], stream[i]);

                            tokens.length = index + 1;
                            scopes.pop();
                            currentScope = scopes.at(-1)!;
                            stack.pop();

                            if (
                                // inlined: arena.typeOf(stack.at(-1))
                                arena.dataTypes[stack.at(-1) as number] === EnumToken.AndTokenType ||
                                // inlined: arena.typeOf(stack.at(-1))
                                arena.dataTypes[stack.at(-1) as number] === EnumToken.OrTokenType
                            ) {
                                const index = tokens.indexOf(stack.at(-1)!);
                                let l: number = index - 1;

                                while (
                                    l > 0 &&
                                    (arena.dataTypes[tokens[l]] === EnumToken.WhitespaceTokenType ||
                                        arena.dataTypes[tokens[l]] === EnumToken.CommentTokenType)
                                ) {
                                    l--;
                                }

                                const left: Token[] = trimArray(arena, tokens.slice(l, index));
                                const right: Token[] = trimArray(arena, tokens.slice(index + 1));

                                const op: Token = stack.pop() as Token;
                                const condition: Token = arena.createToken(EnumToken.MediaQueryConditionTokenType);

                                // inlined: arena.setField(condition, TokenField.Op, op)
                                arena.setTokenList(arena.fieldList(condition, TokenField.Op), [op]);
                                // inlined: arena.setField(condition, TokenField.L, ...left)
                                arena.setTokenList(arena.fieldList(condition, TokenField.L), left);
                                // inlined: arena.setField(condition, TokenField.R, ...right)
                                arena.setTokenList(arena.fieldList(condition, TokenField.R), right);

                                if (left.length > 0 && right.length > 0) {
                                    arena.spanLocation(condition, left[0], right[right.length - 1]);
                                }

                                tokens[l] = condition;
                                tokens.length = l + 1;

                                // media range query
                                if (options.minify && arena.dataTypes[op] === EnumToken.AndTokenType) {
                                    const leftCondition: Token | null =
                                        left.length === 1 &&
                                        arena.dataTypes[left[0]] === EnumToken.ParensTokenType &&
                                        arena.tokenCount(left[0]) === 1
                                            ? arena.firstToken[left[0]]
                                            : null;
                                    const rightCondition: Token | null =
                                        right.length === 1 &&
                                        arena.dataTypes[right[0]] === EnumToken.ParensTokenType &&
                                        arena.tokenCount(right[0]) === 1
                                            ? arena.firstToken[right[0]]
                                            : null;

                                    if (
                                        leftCondition != null &&
                                        rightCondition != null &&
                                        arena.dataTypes[leftCondition] === EnumToken.MediaQueryConditionTokenType &&
                                        arena.dataTypes[rightCondition] === EnumToken.MediaQueryConditionTokenType
                                    ) {
                                        const leftNames: Token[] = arena.fieldTokens(leftCondition, TokenField.L);
                                        const rightNames: Token[] = arena.fieldTokens(rightCondition, TokenField.L);
                                        const leftOp: Token = arena.field(leftCondition, TokenField.Op);
                                        const rightOp: Token = arena.field(rightCondition, TokenField.Op);

                                        if (
                                            leftNames.length === 1 &&
                                            arena.dataTypes[leftNames[0]] === EnumToken.IdenTokenType &&
                                            (arena.dataTypes[leftOp] === EnumToken.GtTokenType ||
                                                arena.dataTypes[leftOp] === EnumToken.GteTokenType) &&
                                            rightNames.length === 1 &&
                                            arena.dataTypes[rightNames[0]] === EnumToken.IdenTokenType &&
                                            (arena.dataTypes[rightOp] === EnumToken.LtTokenType ||
                                                arena.dataTypes[rightOp] === EnumToken.LteTokenType) &&
                                            equalsIgnoreCase(
                                                arena.resolveString(arena.stringValue[leftNames[0]]),
                                                arena.resolveString(arena.stringValue[rightNames[0]]),
                                            )
                                        ) {
                                            const rangeQuery: Token = arena.createToken(
                                                EnumToken.MediaRangeQueryTokenType,
                                            );

                                            arena.dataTypes[leftOp] =
                                                arena.dataTypes[leftOp] === EnumToken.GteTokenType
                                                    ? EnumToken.LteTokenType
                                                    : EnumToken.LtTokenType;

                                            // inlined: arena.setField(rangeQuery, TokenField.L, ...arena.fieldTokens(leftCondition, TokenField.R))
                                            arena.setTokenList(
                                                arena.fieldList(rangeQuery, TokenField.L),
                                                arena.fieldTokens(leftCondition, TokenField.R),
                                            );
                                            // inlined: arena.setField(rangeQuery, TokenField.Val, ...leftNames)
                                            arena.setTokenList(arena.fieldList(rangeQuery, TokenField.Val), leftNames);
                                            // inlined: arena.setField(rangeQuery, TokenField.Op, leftOp)
                                            arena.setTokenList(arena.fieldList(rangeQuery, TokenField.Op), [leftOp]);
                                            // inlined: arena.setField(rangeQuery, TokenField.Op2, rightOp)
                                            arena.setTokenList(arena.fieldList(rangeQuery, TokenField.Op2), [rightOp]);
                                            // inlined: arena.setField(rangeQuery, TokenField.R, ...arena.fieldTokens(rightCondition, TokenField.R))
                                            arena.setTokenList(
                                                arena.fieldList(rangeQuery, TokenField.R),
                                                arena.fieldTokens(rightCondition, TokenField.R),
                                            );
                                            arena.spanLocation(rangeQuery, left[0], right[right.length - 1]);

                                            const parens: Token = arena.createToken(EnumToken.ParensTokenType);

                                            // inlined: arena.setTokens(parens, rangeQuery)
                                            arena.setTokenList(parens, [rangeQuery]);
                                            arena.copyLocation(parens, rangeQuery);
                                            tokens[l] = parens;
                                        }
                                    }
                                }

                                expectAndOrComma = true;
                            }
                        }

                        break;
                }

                if (!success) {
                    break;
                }
            }

            if (!success) {
                hasErrors = true;
                parts.splice(parts.indexOf(stream), 1);
            }

            stream.length = 0;

            for (const t of trimArray(arena, tokens)) {
                stream.push(t);
            }
        }
    }

    stream.length = 0;
    let hasPart: boolean = false;

    for (const part of parts) {
        if (part.length === 0) {
            continue;
        }

        if (hasPart) {
            stream.push(arena.createToken(EnumToken.CommaTokenType));
        }

        for (const token of part) {
            stream.push(token);
        }

        hasPart = true;
    }

    return {
        success:
            !hasErrors ||
            stream.filter(
                (t) =>
                    arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
                    arena.dataTypes[t] !== EnumToken.CommentTokenType &&
                    arena.dataTypes[t] !== EnumToken.CommaTokenType,
            ).length !== 0,
        errors,
    };
}
