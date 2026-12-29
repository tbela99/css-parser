/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
// the types of the syntax matcher (see ./match.ts, ./declaration.ts, ./rule.ts, ./validate.ts, ./user.ts and
// ./media.ts), and the values they share
/**
 * the parsed syntaxes, by syntax
 */
const parsedSyntaxes = new Map();

export { parsedSyntaxes };
