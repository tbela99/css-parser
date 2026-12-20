import type { AstArena } from "../../ast/arena.ts";

// Alphabet: a-z, A-Z, 0-9, _, -
/**
 * the letters of the hash
 */
export const LOWER = "abcdefghijklmnopqrstuvwxyz";
/**
 * the digits of the hash
 */
export const DIGITS = "0123456789";

/**
 * the characters of the hash
 */
export const FULL_ALPHABET: string[] = (LOWER + DIGITS).split(""); // 64 chars
/**
 * the first character of the hash: a name does not start with a digit
 */
export const FIRST_ALPHABET: string[] = LOWER.split(""); // 54 chars (no digits)

/**
 * supported hash algorithms
 */
export const hashAlgorithms: string[] = ["hex", "base64", "base64url", "sha1", "sha256", "sha384", "sha512"];

// simple deterministic hash → number
/**
 * 32 bits hash of a string
 */
function hashCode(str: string) {
    let hash: number = 0;
    let l: number = str.length;
    let i: number = 0;

    while (i < l) {
        hash = (hash * 31 + str.charCodeAt(i++)) >>> 0;
    }

    return hash;
}

/**
 * generate a hash id
 * @param input
 * @param length
 */
export function hashId(input: string, length: number = 6): string {
    let n: number = hashCode(input);
    const chars: string[] = [];

    // First character: must not be a digit
    chars.push(FIRST_ALPHABET[n % FIRST_ALPHABET.length]);

    // Remaining characters
    for (let i = 1; i < length; i++) {
        n = (n + chars.length * i) % FULL_ALPHABET.length;
        chars.push(FULL_ALPHABET[n]);
    }

    return chars.join("");
}

/**
 * structural signature of a node or a token: type, name, values, tokens and children
 * @param arena
 * @param id
 */
export function nodeSignature(arena: AstArena, id: number): string {
    let result: string = `${arena.dataTypes[id]}:${arena.name[id]}:${arena.stringValue[id]}:${arena.numericValue[id]}:${arena.unit[id]}:${arena.colorType[id]}`;

    if (arena.firstToken[id] !== 0) {
        result += "(";

        for (let token = arena.firstToken[id]; token !== 0; token = arena.nextSibling[token]) {
            result += nodeSignature(arena, token) + ",";
        }

        result += ")";
    }

    if (arena.firstChild[id] !== 0) {
        result += "{";

        for (let child = arena.firstChild[id]; child !== 0; child = arena.nextSibling[child]) {
            result += nodeSignature(arena, child) + ",";
        }

        result += "}";
    }

    return result;
}

/**
 * convert input to hex
 * @param input
 * @param length
 */
function toHex(input: ArrayBuffer | string, length?: number): string {
    let result = "";

    if (input instanceof ArrayBuffer || ArrayBuffer.isView(input)) {
        for (const byte of Array.from(new Uint8Array(input as ArrayBuffer))) {
            result += byte.toString(16).padStart(2, "0");

            if (length != null && result.length >= length) {
                return result;
            }
        }
    } else {
        for (const char of String(input)) {
            result += char.charCodeAt(0).toString(16).padStart(2, "0");
            if (length != null && result.length >= length) {
                return result;
            }
        }
    }

    return result;
}

/**
 * generate a hash
 * @param input
 * @param length
 * @param algo
 */
export async function hash(input: string, length: number = 6, algo?: string): Promise<string> {
    let result: string;

    if (algo != null) {
        switch (algo) {
            case "hex":
                return toHex(input).slice(0, length);

            case "base64url":
            case "base64":
                result = btoa(input);

                if (algo === "base64url") {
                    result = result.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
                }

                return result.slice(0, length);

            case "sha256":
            case "sha384":
            case "sha512":
            case "sha1":
                return toHex(
                    await crypto.subtle.digest(algo.replace("sha", "SHA-"), new TextEncoder().encode(input)),
                ).slice(0, length);

            default:
                throw new Error(`Unsupported hash algorithm: ${algo}`);
        }
    }

    return hashId(input, length);
}

/**
 * generate a hash
 * @param input
 * @param length
 * @param algo
 */
export function syncHash(input: string, length: number = 6, algo?: string): string {
    let result: string;

    if (algo != null) {
        switch (algo) {
            case "hex":
                return toHex(input).slice(0, length);

            case "base64url":
            case "base64":
                result = btoa(input);

                if (algo === "base64url") {
                    result = result.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
                }

                return result.slice(0, length);

            default:
                throw new Error(`Unsupported hash algorithm: ${algo}`);
        }
    }

    return hashId(input, length);
}
