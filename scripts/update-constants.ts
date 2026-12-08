// update src/data/constants.json from the current syntax file (src/data/validation.json) and from the local patch,
// without updating the syntax file: `npm run constants-update`. `npm run syntax-update` updates both files, see
// scripts/constants.ts
import { readFile, writeFile } from "node:fs/promises";
import localPatch from "./local-patch.json" with { type: "json" };
import { summary } from "./terminal.ts";
import {
    buildConstants,
    colorNamesUrl,
    type ConstantsFile,
    type ConstantsPatch,
    type ConstantsSyntaxFile,
    parseColorNames,
    summarizeConstantsChanges,
} from "./constants.ts";

const outputDirectory: string = process.env.CSS_DATA_OUTPUT_DIR ?? import.meta.dirname! + "/../src/data";
const syntaxFile: string = import.meta.dirname! + "/../src/data/validation.json";
const constantsFile: string = outputDirectory + "/constants.json";

const response: Response = await fetch(colorNamesUrl);

if (!response.ok) {
    throw new Error(`${colorNamesUrl}: ${response.status} ${response.statusText}`);
}

const json: ConstantsSyntaxFile = JSON.parse(await readFile(syntaxFile, "utf8")) as ConstantsSyntaxFile;
const previous: Partial<ConstantsFile> | null = await readFile(constantsFile, "utf8").then(
    (content: string) => JSON.parse(content) as Partial<ConstantsFile>,
    () => null,
);
const constants: ConstantsFile = buildConstants(
    json,
    localPatch as ConstantsPatch,
    parseColorNames(await response.text()),
);

await writeFile(constantsFile, JSON.stringify(constants, null, 2) + "\n");

const changes: string[] = summarizeConstantsChanges(previous, constants);

summary(previous == null ? `${constantsFile} created` : changes.length === 0 ? "no changes" : changes.join("\n"));
