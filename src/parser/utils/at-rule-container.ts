import type { Token, ErrorDescription, ParserOptions } from "../../@types/index.d.ts";
import { type AstArena, TokenField } from "../../ast/arena.ts";
import { buildExpression, evaluate } from "../../ast/math/expression.ts";
import { EnumToken, Features } from "../../ast/types.ts";
import { mFGT, mFLT, tokensfuncDefMap, isFunctionDefType } from "../../syntax/constants.ts";

import { createValidationContext, matchAllSyntaxes, trimArray, withoutCommaWhitespace } from "../../validation/match.ts";
import { ValidationSyntaxGroupEnum } from "../../validation/parser/typedef.ts";
import type { ValidationFunctionToken, ValidationToken } from "../../validation/parser/types.d.ts";
import type { ValidationMatch } from "../../validation/types.d.ts";
import { getSyntaxRule } from "../../validation/config.ts";
import { equalsIgnoreCase } from "./text.ts";

export function parseAtRuleContainerQueryList(
    arena: AstArena,
    stream: Token[],
    context: Token,
    options: ParserOptions = {},
): {
    success: boolean;
    errors: ErrorDescription[];
} {
    let matchCount: number = 0;
    let hasErrors: boolean = false;
    const errors: ErrorDescription[] = [];
    const syntaxRules = getSyntaxRule(
        ValidationSyntaxGroupEnum.AtRules,
        "@" + arena.resolveString(arena.name[context]),
    );
    const syntax: ValidationToken[] = syntaxRules?.getPreludeRules()?.slice?.(1) as ValidationToken[];
    const parts: Token[][] = [[]];
    const commas: Token[] = [];

    for (const token of stream) {
        const type: EnumToken = arena.dataTypes[token];

        if (type === EnumToken.CommaTokenType && matchCount === 0) {
            parts.push([]);
            commas.push(token);
            continue;
        }

        parts[parts.length - 1].push(token);

        if (type === EnumToken.StartParensTokenType || isFunctionDefType(type)) {
            matchCount++;
        } else if (type === EnumToken.EndParensTokenType && matchCount > 0) {
            matchCount--;
        }
    }

    const result: ValidationMatch = matchAllSyntaxes(
        arena,
        syntax as ValidationFunctionToken[],
        createValidationContext(arena, stream),
        options,
    );

    if (!result.success) {
        for (const error of result.errors) {
            errors.push(error);
        }

        return {
            success: false,
            errors,
        };
    }

    {
        for (const stream of parts) {
            let success: boolean = true;
            let i: number;
            let currentScope: Set<EnumToken> = new Set();
            const scopes: Array<Set<EnumToken>> = [currentScope];
            const stack: Token[] = [];
            // the calc() expression that is closed is malformed, see below
            let calcMalformed: boolean = false;
            const tokens: Token[] = [];
            let expectAndOr: boolean = false;

            i = 0;

            while (
                i < stream.length &&
                (arena.dataTypes[stream[i]] === EnumToken.WhitespaceTokenType ||
                    arena.dataTypes[stream[i]] === EnumToken.CommentTokenType)
            ) {
                tokens.push(stream[i++]);
            }

            // the name, or `not`. the name may be followed by `not`: `foo not (width > 400px)`
            for (let count = 0; count < 2 && arena.dataTypes[stream[i]] === EnumToken.IdenTokenType; count++) {
                if (count === 1 && !arena.stringEqualsIgnoreCase(arena.stringValue[stream[i]], "not")) {
                    break;
                }

                tokens.push(stream[i++]);

                while (
                    arena.dataTypes[stream[i]] === EnumToken.WhitespaceTokenType ||
                    arena.dataTypes[stream[i]] === EnumToken.CommentTokenType
                ) {
                    tokens.push(stream[i++]);
                }
            }

            if (
                i < stream.length &&
                arena.dataTypes[stream[i]] !== EnumToken.StartParensTokenType &&
                arena.dataTypes[stream[i]] !== EnumToken.ContainerFunctionTokenDefType
            ) {
                return {
                    success: false,
                    errors: [
                        {
                            action: "drop",
                            node: stream[i],
                            // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[i]))
                            location: [
                                options.source!.file,
                                ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[i])),
                            ],
                            message: `expecting <container-condition>`,
                        },
                    ],
                };
            }

            for (; i < stream.length; i++) {
                tokens.push(stream[i]);

                if (
                    arena.dataTypes[stream[i]] === EnumToken.WhitespaceTokenType ||
                    arena.dataTypes[stream[i]] === EnumToken.CommentTokenType
                ) {
                    continue;
                }

                if (expectAndOr) {
                    let valid: boolean = true;

                    // if (arena.dataTypes[stream[i]] === EnumToken.IdenTokenType) {
                    //     const val: string = arena.resolveString(arena.lowerStringId(arena.stringValue[stream[i]]));
                    //     valid = val === "and" || val === "or";
                    // } else {
                    valid = arena.dataTypes[stream[i]] !== EnumToken.CommaTokenType;
                    // }

                    if (!valid) {
                        success = false;
                        errors.push({
                            action: "drop",
                            node: stream[i],
                            message: `expecting <and>, <or> or comma`,
                            // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[i]))
                            location: [
                                options.source!.file,
                                ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[i])),
                            ],
                        });
                        break;
                    }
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

                            if (val === "not") {
                                arena.dataTypes[stream[i]] = EnumToken.NotTokenType;

                                stack.push(stream[i]);
                            } else if (val === "and" || val === "or") {
                                arena.dataTypes[stream[i]] =
                                    val === "and" ? EnumToken.AndTokenType : EnumToken.OrTokenType;

                                // `and` and `or` are not mixed
                                if (
                                    scopes.length === 1 &&
                                    scopes[0].has(val === "or" ? EnumToken.AndTokenType : EnumToken.OrTokenType)
                                ) {
                                    success = false;
                                    errors.push({
                                        action: "drop",
                                        node: stream[i],
                                        // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[i]))
                                        location: [
                                            options.source!.file,
                                            ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[i])),
                                        ],
                                        message: `cannot mix <and> and <or> at the same level`,
                                    });

                                    break;
                                }

                                currentScope.add(arena.dataTypes[stream[i]]);
                                stack.push(stream[i]);
                            }
                        }

                        break;

                    case EnumToken.EndParensTokenType:
                        // a range with two operators: `(400px < width < 700px)`
                        if (
                            stack.length > 2 &&
                            (mFGT.has(arena.dataTypes[stack[stack.length - 1]]) ||
                                mFLT.has(arena.dataTypes[stack[stack.length - 1]])) &&
                            (mFGT.has(arena.dataTypes[stack[stack.length - 2]]) ||
                                mFLT.has(arena.dataTypes[stack[stack.length - 2]]))
                        ) {
                            const op2: Token = stack.pop() as Token;
                            const op: Token = stack.pop() as Token;
                            const index0: number = tokens.indexOf(stack[stack.length - 1]);
                            const index1: number = tokens.indexOf(op);
                            const index2: number = tokens.indexOf(op2);
                            const left: Token[] = trimArray(arena, tokens.slice(index0 + 1, index1));
                            const names: Token[] = trimArray(arena, tokens.slice(index1 + 1, index2));
                            const right: Token[] = trimArray(arena, tokens.slice(index2 + 1, tokens.length - 1));
                            const rangeQuery: Token = arena.createToken(EnumToken.MediaRangeQueryTokenType);

                            arena.setTokenList(arena.fieldList(rangeQuery, TokenField.L), left);
                            arena.setTokenList(arena.fieldList(rangeQuery, TokenField.Op), [op]);
                            arena.setTokenList(arena.fieldList(rangeQuery, TokenField.Val), names);
                            arena.setTokenList(arena.fieldList(rangeQuery, TokenField.Op2), [op2]);
                            arena.setTokenList(arena.fieldList(rangeQuery, TokenField.R), right);

                            if (left.length > 0 && right.length > 0) {
                                arena.spanLocation(rangeQuery, left[0], right[right.length - 1]);
                            }

                            tokens.splice(index0 + 1, tokens.length - index0 - 2, rangeQuery);
                        } else if (
                            stack.length > 0 &&
                            (mFGT.has(arena.dataTypes[stack[stack.length - 1]]) ||
                                mFLT.has(arena.dataTypes[stack[stack.length - 1]]) ||
                                arena.dataTypes[stack[stack.length - 1]] === EnumToken.DelimTokenType ||
                                arena.dataTypes[stack[stack.length - 1]] === EnumToken.ColonTokenType)
                        ) {
                            const index2: number = tokens.indexOf(stack[stack.length - 1]);
                            const index3: number = tokens.indexOf(stack[stack.length - 2]);

                            let names: Token[] = trimArray(arena, tokens.slice(index3 + 1, index2));
                            let values: Token[] = trimArray(arena, tokens.slice(index2 + 1, tokens.length - 1));
                            const op: Token = stack.pop() as Token;

                            // the value is before the name: `(400px <= width)` is `(width >= 400px)`. the operands
                            // are swapped and the operator is reversed
                            if (arena.dataTypes[op] !== EnumToken.ColonTokenType) {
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
                                    arena.dataTypes[right] === EnumToken.IdenTokenType
                                ) {
                                    [names, values] = [values, names];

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
                            // calc() is computed, like in a media query: `(width >= calc(100px * 4))` is
                            // `(width>=400px)`
                            if ((options.features ?? Features.DEFAULT) & Features.COMPUTE_CALC_EXPRESSION) {
                                for (let l = 0; l < values.length; l++) {
                                    if (
                                        arena.dataTypes[values[l]] === EnumToken.MathFunctionTokenType &&
                                        equalsIgnoreCase("calc", arena.resolveString(arena.stringValue[values[l]]))
                                    ) {
                                        const value: Token[] = evaluate(arena, [values[l]]);

                                        // a calculation that is not computed (`calc(var(--a) * 4)`) keeps its calc()
                                        if (
                                            value.length === 1 &&
                                            arena.dataTypes[value[0]] !== EnumToken.BinaryExpressionTokenType
                                        ) {
                                            arena.copyLocation(value[0], values[l]);
                                            values[l] = value[0];
                                        }
                                    }
                                }
                            }

                            const token: Token = arena.createToken(EnumToken.MediaQueryConditionTokenType);

                            // inlined: arena.setField(token, TokenField.L, ...names)
                            arena.setTokenList(arena.fieldList(token, TokenField.L), names);
                            // inlined: arena.setField(token, TokenField.Op, op)
                            arena.setTokenList(arena.fieldList(token, TokenField.Op), [op]);
                            // inlined: arena.setField(token, TokenField.R, ...values)
                            arena.setTokenList(arena.fieldList(token, TokenField.R), values);

                            if (names.length > 0 && values.length > 0) {
                                arena.spanLocation(token, names[0], values[values.length - 1]);
                            }

                            tokens.splice(index3 + 1, tokens.length - index3 - 2, token);

                            if (arena.dataTypes[op] === EnumToken.ColonTokenType) {
                                const name: Token | undefined = names.find(
                                    (t: Token) => arena.dataTypes[t] === EnumToken.IdenTokenType,
                                );

                                if (name != null) {
                                    const val: string = arena.resolveString(arena.stringValue[name]);

                                    if (val.startsWith("min-")) {
                                        // inlined: arena.setStr(name, val.substring(4))
                                        arena.stringValue[name] = arena.internString(val.substring(4));
                                        arena.dataTypes[op] = EnumToken.GteTokenType;
                                    } else if (val.startsWith("max-")) {
                                        // inlined: arena.setStr(name, val.substring(4))
                                        arena.stringValue[name] = arena.internString(val.substring(4));
                                        arena.dataTypes[op] = EnumToken.LteTokenType;
                                    }
                                }
                            }

                            // check <style()> or <scroll-state()>
                        }

                        if (stack.length > 0 && isFunctionDefType(arena.dataTypes[stack[stack.length - 1]])) {
                            const index: number = tokens.indexOf(stack[stack.length - 1]);

                            arena.dataTypes[tokens[index]] = tokensfuncDefMap.get(
                                arena.dataTypes[tokens[index]],
                            ) as EnumToken;
                            arena.setTokenList(
                                tokens[index],
                                withoutCommaWhitespace(arena, trimArray(arena, tokens.slice(index + 1, tokens.length - 1))),
                            );
                            arena.spanLocation(tokens[index], tokens[index], stream[i]);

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

                            if (
                                arena
                                    .tokens(tokens[index])
                                    .every(
                                        (t) =>
                                            arena.dataTypes[t] === EnumToken.WhitespaceTokenType ||
                                            arena.dataTypes[t] === EnumToken.CommentTokenType,
                                    )
                            ) {
                                success = false;
                                errors.push({
                                    action: "drop",
                                    node: stream[i],
                                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[i]))
                                    location: [
                                        options.source!.file,
                                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[i])),
                                    ],
                                    message: `expecting '<${arena.resolveString(arena.stringValue[tokens[index]])}-query>'`,
                                });
                                break;
                            }

                            tokens.length = index + 1;

                            stack.pop();
                            scopes.pop();
                            currentScope = scopes.at(-1)!;
                        } else {
                            const index: number = tokens.indexOf(stack[stack.length - 1]);

                            arena.dataTypes[tokens[index]] = EnumToken.ParensTokenType;
                            arena.setTokenList(tokens[index], tokens.slice(index + 1, tokens.length - 1));
                            arena.spanLocation(tokens[index], tokens[index], stream[i]);

                            if (
                                arena
                                    .tokens(tokens[index])
                                    .every(
                                        (t) =>
                                            arena.dataTypes[t] === EnumToken.WhitespaceTokenType ||
                                            arena.dataTypes[t] === EnumToken.CommentTokenType,
                                    )
                            ) {
                                success = false;
                                errors.push({
                                    action: "drop",
                                    node: stream[i],
                                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(stream[i]))
                                    location: [
                                        options.source!.file,
                                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stream[i])),
                                    ],
                                    message: `expecting '<query-in-parens>'`,
                                });
                                break;
                            }

                            tokens.length = index + 1;
                            scopes.pop();
                            currentScope = scopes.at(-1)!;
                            stack.pop();
                        }

                        // inlined: arena.typeOf(stack.at(-1))
                        if (arena.dataTypes[stack.at(-1) as number] === EnumToken.NotTokenType) {
                            let j: number = tokens.indexOf(stack.at(-1)!);
                            let k: number = j;

                            while (
                                j-- &&
                                (arena.dataTypes[tokens[j]] === EnumToken.WhitespaceTokenType ||
                                    arena.dataTypes[tokens[j]] === EnumToken.CommentTokenType)
                            ) {}

                            if (j >= 0) {
                                // `style(not (--a: 1))`
                                if (
                                    arena.dataTypes[tokens[j]] !== EnumToken.StartParensTokenType &&
                                    !isFunctionDefType(arena.dataTypes[tokens[j]])
                                ) {
                                    success = false;
                                    errors.push({
                                        action: "drop",
                                        node: tokens[k],
                                        // inlined: options.source!.getSourceLocation(arena.getSpanStart(tokens[k]))
                                        location: [
                                            options.source!.file,
                                            ...options.source!.lineStarts.getOffsets(arena.getSpanStart(tokens[k])),
                                        ],
                                        message: `unexpected token 'not'`,
                                    });
                                    break;
                                }
                            }

                            // the operand is read, the parentheses that contain `not` are closed next
                            stack.pop();
                        }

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
                            expectAndOr = true;

                            if (arena.dataTypes[op] === EnumToken.AndTokenType) {
                                const notNameOrSpace = (t: Token): boolean =>
                                    arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
                                    arena.dataTypes[t] !== EnumToken.IdenTokenType;
                                let leftCondition: Token | undefined = left.find(notNameOrSpace);
                                let rightCondition: Token | undefined = right.find(notNameOrSpace);

                                if (
                                    leftCondition != null &&
                                    rightCondition != null &&
                                    arena.dataTypes[leftCondition] === EnumToken.ParensTokenType &&
                                    arena.dataTypes[rightCondition] === EnumToken.ParensTokenType
                                ) {
                                    leftCondition = arena.tokens(leftCondition).find(notNameOrSpace);
                                    rightCondition = arena.tokens(rightCondition).find(notNameOrSpace);

                                    if (
                                        leftCondition != null &&
                                        rightCondition != null &&
                                        arena.dataTypes[leftCondition] === EnumToken.MediaQueryConditionTokenType &&
                                        arena.dataTypes[rightCondition] === EnumToken.MediaQueryConditionTokenType
                                    ) {
                                        const leftOp: Token = arena.field(leftCondition, TokenField.Op);
                                        const rightOp: Token = arena.field(rightCondition, TokenField.Op);

                                        if (
                                            (mFLT.has(arena.dataTypes[leftOp]) || mFGT.has(arena.dataTypes[leftOp])) &&
                                            (mFLT.has(arena.dataTypes[rightOp]) || mFGT.has(arena.dataTypes[rightOp]))
                                        ) {
                                            const name: Token | undefined = arena
                                                .fieldTokens(leftCondition, TokenField.L)
                                                .find((t: Token) => arena.dataTypes[t] === EnumToken.IdenTokenType);
                                            const name2: Token | undefined = arena
                                                .fieldTokens(rightCondition, TokenField.L)
                                                .find((t: Token) => arena.dataTypes[t] === EnumToken.IdenTokenType);

                                            if (
                                                name != null &&
                                                name2 != null &&
                                                equalsIgnoreCase(
                                                    arena.resolveString(arena.stringValue[name]),
                                                    arena.resolveString(arena.stringValue[name2]),
                                                )
                                            ) {
                                                switch (arena.dataTypes[leftOp]) {
                                                    case EnumToken.LtTokenType:
                                                        arena.dataTypes[leftOp] = EnumToken.GtTokenType;
                                                        break;
                                                    case EnumToken.LteTokenType:
                                                        arena.dataTypes[leftOp] = EnumToken.GteTokenType;
                                                        break;

                                                    case EnumToken.GtTokenType:
                                                        arena.dataTypes[leftOp] = EnumToken.LtTokenType;
                                                        break;
                                                    case EnumToken.GteTokenType:
                                                        arena.dataTypes[leftOp] = EnumToken.LteTokenType;
                                                        break;
                                                }

                                                const rangeQuery: Token = arena.createToken(
                                                    EnumToken.MediaRangeQueryTokenType,
                                                );

                                                // inlined: arena.setField(rangeQuery, TokenField.L, ...arena.fieldTokens(leftCondition, TokenField.R))
                                                arena.setTokenList(
                                                    arena.fieldList(rangeQuery, TokenField.L),
                                                    arena.fieldTokens(leftCondition, TokenField.R),
                                                );
                                                // inlined: arena.setField(rangeQuery, TokenField.Val, name)
                                                arena.setTokenList(arena.fieldList(rangeQuery, TokenField.Val), [name]);
                                                // inlined: arena.setField(rangeQuery, TokenField.Op, leftOp)
                                                arena.setTokenList(arena.fieldList(rangeQuery, TokenField.Op), [
                                                    leftOp,
                                                ]);
                                                // inlined: arena.setField(rangeQuery, TokenField.Op2, rightOp)
                                                arena.setTokenList(arena.fieldList(rangeQuery, TokenField.Op2), [
                                                    rightOp,
                                                ]);
                                                // inlined: arena.setField(rangeQuery, TokenField.R, ...arena.fieldTokens(rightCondition, TokenField.R))
                                                arena.setTokenList(
                                                    arena.fieldList(rangeQuery, TokenField.R),
                                                    arena.fieldTokens(rightCondition, TokenField.R),
                                                );
                                                arena.spanLocation(rangeQuery, leftCondition, rightCondition);

                                                const parens: Token = arena.createToken(EnumToken.ParensTokenType);

                                                // inlined: arena.setTokens(parens, rangeQuery)
                                                arena.setTokenList(parens, [rangeQuery]);
                                                arena.copyLocation(parens, rangeQuery);
                                                tokens[l] = parens;
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        break;
                }

                if (!success) {
                    break;
                }
            }

            if (!success) {
                return {
                    success,
                    errors,
                };
            }

            stream.length = 0;

            for (const token of trimArray(arena, tokens)) {
                stream.push(token);
            }
        }
    }

    stream.length = 0;
    for (let i = 0; i < parts.length; i++) {
        if (i > 0) {
            stream.push(commas[i - 1]);
        }

        for (const token of parts[i]) {
            stream.push(token);
        }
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
