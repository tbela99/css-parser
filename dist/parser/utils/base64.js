/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
/**
 * encode a string to base64
 *
 * @param value
 * @returns
 */
function toBase64(value) {
    let result = "";
    for (const c of new TextEncoder().encode(value)) {
        result += String.fromCharCode(c);
    }
    return btoa(result);
}

export { toBase64 };
