import config from "../../data/properties.json" with { type: "json" };
import type { PropertiesConfig } from "../../@types/config.d.ts";

Object.freeze(config);
/**
 * the configuration of the shorthands (`config.json`)
 */
// @ts-expect-error
export const getConfig = () => <PropertiesConfig>config;
