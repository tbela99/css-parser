/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
/**
 * convert a name to kebab case: `fooBar` is `foo-bar`
 *
 * @param value
 * @returns
 */
function dasherize(value) {
    return value.replace(/[A-Z]/g, (one) => `-${one.toLowerCase()}`);
}
/**
 * convert a name to camel case: `foo-bar` is `fooBar`
 *
 * @param value
 * @returns
 */
function camelize(value) {
    return value.replace(/-[a-z]/g, (match) => match[1].toUpperCase());
}
/**
 * lowercase string, like String.prototype.toLowerCase(). the string is returned when it has no ascii uppercase and
 * no non ascii character: no new string is created
 * @param value
 */
function lowercase(value) {
    for (let i = 0; i < value.length; i++) {
        const code = value.charCodeAt(i);
        if ((code >= 65 && code <= 90) || code > 0x7f) {
            return value.toLowerCase();
        }
    }
    return value;
}
/**
 * true if two strings are equal, ignoring the case
 *
 * @param a
 * @param b
 * @returns
 */
function equalsIgnoreCase(a, b) {
    if (a.length !== b.length)
        return false;
    let ca;
    let cb;
    for (let i = 0; i < a.length; i++) {
        ca = a.charCodeAt(i);
        cb = b.charCodeAt(i);
        // Normalize A-Z to a-z
        if (ca >= 65 && ca <= 90)
            ca += 32;
        if (cb >= 65 && cb <= 90)
            cb += 32;
        if (ca !== cb)
            return false;
    }
    return true;
}
/**
 * true if the code unit is part of a name: a letter, a digit, `-`, `_`, a non ascii character
 * @param code
 */
function isNameCode(code) {
    return ((code >= 0x30 && code <= 0x39) ||
        (code >= 0x41 && code <= 0x5a) ||
        (code >= 0x61 && code <= 0x7a) ||
        code === 0x2d ||
        code === 0x5f ||
        code >= 0x80);
}
/**
 * true if the code unit is a hexadecimal digit
 * @param code
 */
function isHexCode(code) {
    return (code >= 0x30 && code <= 0x39) || ((code | 0x20) >= 0x61 && (code | 0x20) <= 0x66);
}
/**
 * true if the code unit is a whitespace
 * @param code
 */
function isSpaceCode(code) {
    return code === 0x20 || (code >= 0x9 && code <= 0xd);
}
/**
 * index of the end of a string or of an url that is not quoted
 * @param value
 * @param index
 * @param close the closing quote or parenthesis
 */
function skipTo(value, index, close) {
    while (index < value.length && value.charCodeAt(index) !== close) {
        index += value.charCodeAt(index) === 0x5c ? 2 : 1;
    }
    return Math.min(index + 1, value.length);
}
/**
 * remove the comments of a selector or of the prelude of an at-rule, and the whitespace that is redundant without them.
 * the strings, the urls and the escape sequences are not changed
 * @param value
 * @param preserveLicense keep the comments that start with `/*!`
 * @param selector two names that are only separated by a comment are still separated by an empty comment in a selector,
 * whitespace would be a combinator. they are separated by whitespace in the prelude of an at-rule
 */
function stripComments(value, preserveLicense, selector) {
    const length = value.length;
    let result = "";
    // a comment was removed since the last character that is not whitespace
    let removed = false;
    // whitespace is redundant: at the start, after whitespace, a comma or an opening parenthesis
    let space = true;
    // the length of the result without the trailing whitespace, when `space` is true
    let mark = 0;
    // the last character is part of a name, is a closing parenthesis
    let name = false;
    let close = false;
    for (let i = 0, end; i < length; i = end) {
        const code = value.charCodeAt(i);
        end = i + 1;
        if (isSpaceCode(code)) {
            if (!removed || !space) {
                if (!space) {
                    mark = result.length;
                    space = true;
                }
                result += value.charAt(i);
            }
            continue;
        }
        const comment = code === 0x2f && value.charCodeAt(end) === 0x2a;
        let isName = isNameCode(code);
        if (comment) {
            end = value.indexOf("*/", i + 2);
            end = end === -1 ? length : end + 2;
            if (!preserveLicense || value.charCodeAt(i + 2) !== 0x21) {
                removed = true;
                // one whitespace is kept before the comment
                if (space) {
                    result = result.slice(0, mark + 1);
                }
                continue;
            }
        }
        else if (code === 0x5c) {
            // an escape sequence, the whitespace that ends it is not a separator: `\31 a`
            isName = true;
            while (end < length && end < i + 7 && isHexCode(value.charCodeAt(end))) {
                end++;
            }
            if (end === i + 1) {
                end = Math.min(i + 2, length);
            }
            else if (end < length && isSpaceCode(value.charCodeAt(end))) {
                end++;
            }
        }
        else if (code === 0x22 || code === 0x27) {
            end = skipTo(value, end, code);
        }
        else if (code === 0x28 && equalsIgnoreCase(result.slice(-3), "url")) {
            let next = end;
            while (isSpaceCode(value.charCodeAt(next))) {
                next++;
            }
            if (value.charCodeAt(next) !== 0x22 && value.charCodeAt(next) !== 0x27) {
                end = skipTo(value, next, 0x29);
            }
        }
        if (removed) {
            if (code === 0x2c || code === 0x29) {
                if (space) {
                    result = result.slice(0, mark);
                }
            }
            else if (!space) {
                if (name && isName) {
                    result += selector ? "/**/" : " ";
                }
                else if (!selector && ((close && isName) || (name && code === 0x28))) {
                    result += " ";
                }
            }
        }
        result += value.slice(i, end);
        removed = false;
        space = code === 0x2c || (code === 0x28 && end === i + 1);
        mark = result.length;
        name = isName;
        close = code === 0x29;
    }
    return removed && space ? result.slice(0, mark) : result;
}

export { camelize, dasherize, equalsIgnoreCase, lowercase, stripComments };
