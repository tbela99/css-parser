/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import config from '../../data/properties.json.js';

Object.freeze(config);
/**
 * the configuration of the shorthands (`config.json`)
 */
// @ts-expect-error
const getConfig = () => config;

export { getConfig };
