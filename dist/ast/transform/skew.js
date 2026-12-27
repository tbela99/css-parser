/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { setIdentity, multiplyInto } from './utils.js';

/**
 * the skew matrix. the functions multiply the matrix they receive in place: `from = from × skew`. angles in radian
 */
const matrix = new Float64Array(16);
/**
 * multiply a matrix by `skewY()`
 */
function skewY(y, from) {
    setIdentity(matrix);
    matrix[1] = Math.tan(y);
    return multiplyInto(from, matrix, from);
}
/**
 * @param x
 * @param y ignored if undefined
 * @param from
 */
function skew(x, y, from) {
    setIdentity(matrix);
    matrix[4] = Math.tan(x);
    if (y !== undefined) {
        matrix[1] = Math.tan(y);
    }
    return multiplyInto(from, matrix, from);
}

export { skew, skewY };
