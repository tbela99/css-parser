export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ColorType, EnumToken, ModuleCaseTransformEnum, ModuleScopeEnumOptions, transformSync, parseSync, bundle) {
    /** the counters of the nodes of the stats */
    const counters = ({ dropped, invalid, unparsed, malformed, validationFailed }) => ({ dropped, invalid, unparsed, malformed, validationFailed });

    describe("parse stats: dropped nodes", function () {
        it("a stylesheet without errors #1", async function () {
            const result = await transform(`.a {
  color: red;
}`);

            expect(counters(result.stats)).deep.equals({ dropped: 0, invalid: 0, unparsed: 0, malformed: 0, validationFailed: 0 });
        });

        it("the malformed nodes are dropped #2", async function () {
            const result = await transform(`.a {
  width: calc(1px +);
  height: calc(2px *);
  color: red;
}`);

            expect(result.code).equals(".a{color:red}");
            expect(counters(result.stats)).deep.equals({ dropped: 2, invalid: 0, unparsed: 0, malformed: 2, validationFailed: 0 });
        });

        it("the invalid nodes are dropped #3", async function () {
            const result = await transform(`color: red;
.a {
  color: red;
}`);

            expect(result.code).equals(".a{color:red}");
            expect(counters(result.stats)).deep.equals({ dropped: 1, invalid: 1, unparsed: 0, malformed: 0, validationFailed: 0 });
        });

        it("the nodes that fail the validation are kept #4", async function () {
            const result = await transform(`.a {
  color: 12px;
  width: 10px;
}`, { validation: true, lenient: true });

            expect(result.code).equals(".a{color:12px;width:10px}");
            expect(counters(result.stats)).deep.equals({ dropped: 0, invalid: 0, unparsed: 0, malformed: 0, validationFailed: 1 });
        });

        it("the stats of the inputs, sync #5", function () {
            const result = transformSync({ input: [".a{width:calc(1px +)}.b{color:red}", ".c{width:calc(1px +);height:calc(+)}", ".d{color:red}"] });

            expect(result.code).equals(".b{color:red}.d{color:red}");
            expect(counters(result.stats)).deep.equals({ dropped: 3, invalid: 0, unparsed: 0, malformed: 3, validationFailed: 0 });
            expect(result.stats.inputs.map((stats) => stats.dropped)).deep.equals([2, 0]);
        });

        it("the stats of the inputs #6", async function () {
            const result = await transform({ input: [".a{color:red}", "color:red;.b{width:calc(1px +)}"] });

            expect(result.code).equals(".a{color:red}");
            expect(counters(result.stats)).deep.equals({ dropped: 2, invalid: 1, unparsed: 0, malformed: 1, validationFailed: 0 });
            expect(counters(result.stats.inputs[0])).deep.equals({ dropped: 2, invalid: 1, unparsed: 0, malformed: 1, validationFailed: 0 });
        });

        it("the location of the dropped nodes #7", async function () {
            const result = await transform(`.a {
  width: calc(1px +);
}
color: red;`);

            expect(result.stats.droppedNodes).deep.equals([
                { src: "", line: 2, column: 3, reason: "malformed" },
                { src: "", line: 4, column: 1, reason: "invalid" },
            ]);
            expect(result.stats.validationFailedNodes).deep.equals([]);
        });

        it("the location of the nodes that fail the validation #8", async function () {
            const result = await transform(`.a {
  width: 10px;
  color: 12px;
}`, { validation: true, lenient: true, src: "style.css" });

            expect(result.stats.validationFailedNodes).deep.equals([{ src: "style.css", line: 3, column: 3, reason: "validationFailed" }]);
        });

        it("the file of the dropped nodes of the inputs #9", function () {
            const result = transformSync({ input: [".a{width:calc(1px +)}", `.b {
  color: red;
}
.c{width:calc(+)}`], src: "a.css" });

            expect(result.stats.droppedNodes).deep.equals([
                { src: "a.css", line: 1, column: 4, reason: "malformed" },
                { src: "a.css", line: 4, column: 4, reason: "malformed" },
            ]);
            expect(result.stats.inputs[0].droppedNodes).deep.equals([{ src: "a.css", line: 4, column: 4, reason: "malformed" }]);
        });
    });
}
