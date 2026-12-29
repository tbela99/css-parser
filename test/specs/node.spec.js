import { parse, render, resolve, transform, transformSync, parseSync, bundle } from "../../dist/node.js";
import { ColorType, EnumToken, ModuleCaseTransformEnum, ModuleScopeEnumOptions } from "../../dist/ast/types.js";
import * as tests from "./code/index.js";
import * as streamTests from "./node/stream.js";
import * as constantsTests from "./node/constants.js";
import * as terminalTests from "./node/terminal.js";
import * as loaderTests from "./node/loader.js";
import { expect, use } from "chai";
import { readFile } from "node:fs/promises";
import { dirname } from "node:path";
import chaiAsPromised from "chai-as-promised";

use(chaiAsPromised);

//
// run(describe, expect, transform, parse, render);
for (const test of Object.values(tests)) {
    test.run(
        describe,
        expect,
        it,
        transform,
        parse,
        render,
        dirname,
        async (path) =>  /^(https?:)?\/\//.test(path) ? fetch(path).then((response) => response.text()) : readFile(path, { encoding: "utf-8" }),
        resolve,
        ColorType,
        EnumToken,
        ModuleCaseTransformEnum,
        ModuleScopeEnumOptions,
        transformSync,
        parseSync,
        bundle,
    );
}

// node only
streamTests.run(describe, expect, it, transform, dirname);
constantsTests.run(describe, expect, it, dirname);
terminalTests.run(describe, expect, it, dirname);
loaderTests.run(describe, expect, it);
