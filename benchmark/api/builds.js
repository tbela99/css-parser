// The builds that are compared: the typescript library and the two builds of its rust port. the path of a build can be
// changed with an environment variable: CSS_PARSER_TS, CSS_PARSER_NAPI, CSS_PARSER_WASM
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const rust = resolve(root, "../rust-css-parser/extensions");

export const builds = {
    ts: process.env.CSS_PARSER_TS ?? resolve(root, "dist/node.js"),
    napi: process.env.CSS_PARSER_NAPI ?? resolve(rust, "css-parser-napi/dist/node.js"),
    wasm: process.env.CSS_PARSER_WASM ?? resolve(rust, "css-parser-wasm/dist/node.js"),
};

export const suites = ["transform", "walkers", "visitors", "objects"];
