/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { minifyNumber } from '../../syntax/syntax.js';
import { EnumToken } from '../types.js';

/**
 * greatest common divisor
 */
function gcd(x, y) {
    x = x < 0 ? -x : x;
    y = y < 0 ? -y : y;
    if (x === y) {
        return x;
    }
    let t;
    if (y > x) {
        t = x;
        x = y;
        y = t;
    }
    while (y) {
        t = y;
        y = x % y;
        x = t;
    }
    return x;
}
/**
 * compute an arithmetic operation. non-integer quotients are kept as fractions
 * @param a
 * @param b
 * @param op
 */
function compute(a, b, op) {
    // NaN and the infinities are not fractions
    if ((typeof a === "number" && !Number.isFinite(a)) || (typeof b === "number" && !Number.isFinite(b))) {
        const x = typeof a === "number" ? a : a[0] / a[1];
        const y = typeof b === "number" ? b : b[0] / b[1];
        switch (op) {
            case EnumToken.Add:
                return x + y;
            case EnumToken.Sub:
                return x - y;
            case EnumToken.Mul:
                return x * y;
            case EnumToken.Div:
                return x / y;
        }
    }
    if (typeof a === "number" && typeof b === "number") {
        switch (op) {
            case EnumToken.Add:
                return a + b;
            case EnumToken.Sub:
                return a - b;
            case EnumToken.Mul:
                return a * b;
            case EnumToken.Div:
                const r = simplify(a, b);
                if (r[1] === 1) {
                    return r[0];
                }
                const k = r[0] / r[1];
                const val = shortestFraction([a, b], r);
                const quotient = minifyNumber(k);
                // the shortest value: the number is used when it is rendered without rounding (see minifyNumber()),
                // `1/8` is `.125`, `1/3` is kept
                return +quotient === k &&
                    quotient.length <= minifyNumber(val[0]).length + 1 + minifyNumber(val[1]).length
                    ? k
                    : val;
        }
    }
    const l1 = typeof a === "number" ? [a, 1] : a;
    const r1 = typeof b === "number" ? [b, 1] : b;
    let l2;
    let r2;
    switch (op) {
        case EnumToken.Add:
            l2 = l1[0] * r1[1] + l1[1] * r1[0];
            r2 = l1[1] * r1[1];
            break;
        case EnumToken.Sub:
            l2 = l1[0] * r1[1] - l1[1] * r1[0];
            r2 = l1[1] * r1[1];
            break;
        case EnumToken.Mul:
            l2 = l1[0] * r1[0];
            r2 = l1[1] * r1[1];
            break;
        case EnumToken.Div:
            l2 = l1[0] * r1[1];
            r2 = l1[1] * r1[0];
            break;
    }
    // @ts-ignore
    const a2 = simplify(l2, r2);
    if (a2[1] === 1) {
        return a2[0];
    }
    return shortestFraction([l2, r2], a2);
}
/**
 * the largest number of decimals of the numbers, 0 when they are integers
 */
function rem(...a) {
    if (a.some((i) => !Number.isInteger(i))) {
        return a.reduce((max, value) => {
            const [mantissa, exponent] = String(value).toLowerCase().split("e");
            const decimals = mantissa.split(".")[1]?.length ?? 0;
            return Math.max(max, decimals - Number(exponent ?? 0), 0);
        }, 0);
    }
    return 0;
}
/**
 * reduce a fraction: `[numerator, denominator]`. the numbers may have decimals
 */
function simplify(a, b) {
    if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) {
        return [a, b];
    }
    if (b < 0) {
        a = -a;
        b = -b;
    }
    const scale = Math.pow(10, rem(a, b));
    const numerator = Math.round(a * scale);
    const denominator = Math.round(b * scale);
    if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator === 0) {
        const g = gcd(a, b);
        return g > 1 ? [a / g, b / g] : [a, b];
    }
    const g = gcd(numerator, denominator);
    const fraction = g > 1 ? [numerator / g, denominator / g] : [numerator, denominator];
    return fraction[1] === 1 ? fraction : shortestFraction([a, b], fraction);
}
/**
 * the fraction that has the shortest text, the reduced one when they have the same length
 */
function shortestFraction(original, reduced) {
    const originalLength = minifyNumber(original[0]).length + minifyNumber(original[1]).length;
    const reducedLength = minifyNumber(reduced[0]).length + minifyNumber(reduced[1]).length;
    return originalLength < reducedLength ? original : reduced;
}

export { compute, gcd, rem, simplify };
