import { dirname, parse, render, resolve, transform, transformSync, parseSync, bundle } from "../../dist/web.js";
import { ColorType, EnumToken, ModuleCaseTransformEnum, ModuleScopeEnumOptions } from "../../dist/ast/types.js";
import { expect, use } from "chai";
import * as tests from "./code/index.js";
import chaiAsPromised from "chai-as-promised";

use(chaiAsPromised);

async function readFile(path) {
    const response = await fetch(path);

    // a missing file fails the test instead of being parsed as css
    if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText} ${path}`);
    }

    return response.text();
}

//
// run(describe, expect, transform, parse, render);
for (const [name, test] of Object.entries(tests)) {
    if (name === "sourceMap") {
        continue;
    }

    test.run(
        describe,
        expect,
        it,
        transform,
        parse,
        render,
        dirname,
        readFile,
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
