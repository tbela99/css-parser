import { minifyNumber } from "../../syntax/syntax.ts";
import { EnumToken } from "../types.ts";

/**
 * fraction: numerator and denominator
 */
export type Fraction = [number, number];

/**
 * greatest common divisor
 */
export function gcd(x: number, y: number): number {
    x = x < 0 ? -x : x;
    y = y < 0 ? -y : y;

    if (x === y) {
        return x;
    }

    let t: number;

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
export function compute(
    a: number | Fraction,
    b: number | Fraction,
    op: EnumToken.Add | EnumToken.Sub | EnumToken.Mul | EnumToken.Div,
): number | Fraction | [number, number] {
    // NaN and the infinities are not fractions
    if ((typeof a === "number" && !Number.isFinite(a)) || (typeof b === "number" && !Number.isFinite(b))) {
        const x: number = typeof a === "number" ? a : a[0] / a[1];
        const y: number = typeof b === "number" ? b : b[0] / b[1];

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
                const r: [number, number] = simplify(a, b);

                if (r[1] === 1) {
                    return r[0];
                }

                const k: number = r[0] / r[1];
                const val: Fraction = shortestFraction([a, b], r);
                const quotient: string = minifyNumber(k);

                // the shortest value: the number is used when it is rendered without rounding (see minifyNumber()),
                // `1/8` is `.125`, `1/3` is kept
                return +quotient === k &&
                    quotient.length <= minifyNumber(val[0]).length + 1 + minifyNumber(val[1]).length
                    ? k
                    : val;
        }
    }

    const l1: Fraction = typeof a === "number" ? [a, 1] : a;
    const r1: Fraction = typeof b === "number" ? [b, 1] : b;

    let l2: number;
    let r2: number;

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
    const a2: [number, number] = simplify(l2 as number, r2 as number);

    if (a2[1] === 1) {
        return a2[0];
    }

    return shortestFraction([l2, r2], a2);
}

/**
 * the largest number of decimals of the numbers, 0 when they are integers
 */
export function rem(...a: number[]): number {
    if (a.some((i) => !Number.isInteger(i))) {
        return a.reduce((max: number, value: number): number => {
            const [mantissa, exponent] = String(value).toLowerCase().split("e");
            const decimals: number = mantissa.split(".")[1]?.length ?? 0;
            return Math.max(max, decimals - Number(exponent ?? 0), 0);
        }, 0);
    }

    return 0;
}

/**
 * reduce a fraction: `[numerator, denominator]`. the numbers may have decimals
 */
export function simplify(a: number, b: number): [number, number] {
    if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) {
        return [a, b];
    }

    if (b < 0) {
        a = -a;
        b = -b;
    }

    const scale: number = Math.pow(10, rem(a, b));
    const numerator: number = Math.round(a * scale);
    const denominator: number = Math.round(b * scale);

    if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator === 0) {
        const g: number = gcd(a, b);
        return g > 1 ? [a / g, b / g] : [a, b];
    }

    const g: number = gcd(numerator, denominator);
    const fraction: [number, number] = g > 1 ? [numerator / g, denominator / g] : [numerator, denominator];

    return fraction[1] === 1 ? fraction : shortestFraction([a, b], fraction);
}

/**
 * the fraction that has the shortest text, the reduced one when they have the same length
 */
function shortestFraction(original: [number, number], reduced: [number, number]): [number, number] {
    const originalLength: number = minifyNumber(original[0]).length + minifyNumber(original[1]).length;
    const reducedLength: number = minifyNumber(reduced[0]).length + minifyNumber(reduced[1]).length;

    return originalLength < reducedLength ? original : reduced;
}
