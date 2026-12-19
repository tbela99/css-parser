import { ColorType, EnumAstNodeStatus, SyntaxLoweredEnum, Features } from "../../../dist/ast/types.js";
import { resolveFeatures } from "../../../dist/parser/feature-options.js";
import { minify } from "../../../dist/ast/minify.js";
import { epsilon, hdrColorTypes, hdrConversionColorType } from "../../../dist/syntax/constants.js";
import { convertValues } from "../../../dist/syntax/color/hub.js";
import { colorValues, convertColor, valuesToken } from "../../../dist/syntax/color/color.js";
import { colorTypeOf } from "../../../dist/syntax/color/utils/color-type.js";
import { renderValue } from "../../../dist/printer/render.js";
import { parseString } from "../../../dist/parser/parse.js";
import { hdr1ColorDistance, isHDR1ColorClose } from "../../../dist/syntax/color/utils/distance.js";

export function run(describe, expect, it, transform, parse, render) {
    // the values are equal to epsilon
    const close = (actual, expected, precision = epsilon) => {
        expect(actual.length).equals(expected.length);
        actual.forEach((value, index) => expect(value).to.be.closeTo(expected[index], precision));
    };

    // the first color of `a { color: ... }`
    const firstColor = async (css) => {
        const result = await parse(`a { color: ${css} }`, { minify: false });
        const arena = result.arena;

        return { arena, color: arena.firstToken[arena.firstChild[arena.firstChild[result.ast]]] };
    };

    describe("hdr colors", function () {
        it("the hdr color types #1", function () {
            expect([...hdrColorTypes].map((type) => ColorType[type])).deep.equals([
                "REC2100_PQ",
                "REC2100_HLG",
                "REC2100_LINEAR",
                "JZAZBZ",
                "JZCZHZ",
                "ICTCP",
            ]);
            expect(hdrConversionColorType).equals(ColorType.XYZ_D65);
        });

        it("the color type of a css name #2", function () {
            expect(colorTypeOf("rec2100-pq")).equals(ColorType.REC2100_PQ);
            expect(colorTypeOf("jzczhz")).equals(ColorType.JZCZHZ);
            expect(colorTypeOf("ICtCp")).equals(ColorType.ICTCP);
            expect(colorTypeOf("display-p3-linear")).equals(ColorType.DISPLAY_P3_LINEAR);
            expect(colorTypeOf("xyz")).equals(ColorType.XYZ_D65);
            expect(colorTypeOf("not-a-color")).equals(null);
        });

        it("the hdr color functions are typed #3", async function () {
            for (const [css, type] of [
                ["jzazbz(0.2 0.01 -0.02)", ColorType.JZAZBZ],
                ["jzczhz(0.2 0.1 30deg)", ColorType.JZCZHZ],
                ["ictcp(0.58 0 0)", ColorType.ICTCP],
            ]) {
                const { arena, color } = await firstColor(css);

                expect(arena.colorType[color]).equals(type);
            }
        });

        it("the hdr colors are not converted by default #4", async function () {
            for (const css of [
                "jzazbz(0.2 0.01 -0.02)",
                "jzczhz(0.2 0.1 30)",
                "ictcp(0.58 0 0)",
                "color(rec2100-pq 0.58 0.58 0.58)",
                "color(rec2100-hlg 0.75 0.75 0.75)",
                "color(rec2100-linear 0.9 1 0.8)",
                "color-mix(in oklab, jzczhz(0.2 0.1 30), red)",
            ]) {
                expect((await transform(`a { color: ${css} }`)).code).equals(
                    `a{color:${css.replaceAll(/\b0\./g, ".").replaceAll(", ", ",")}}`,
                );
            }
        });

        it("rec2100 to xyz-d65 #5", function () {
            close(
                convertValues(ColorType.REC2100_LINEAR, ColorType.XYZ_D65, [0.9, 1.0, 0.8]),
                [0.852984, 0.96187, 0.876861],
            );
            // the diffuse white, 203 cd/m²
            close(
                convertValues(ColorType.REC2100_PQ, ColorType.XYZ_D65, [0.58, 0.58, 0.58]),
                [0.944211, 0.99343, 1.081902],
            );
            close(
                convertValues(ColorType.REC2100_HLG, ColorType.XYZ_D65, [0.75, 0.75, 0.75]),
                [0.950502, 1.000048, 1.08911],
            );
        });

        it("the hdr reference white #6", function () {
            const white = [1, 1, 1];

            // pq(203 cd/m²)
            close(convertValues(ColorType.SRGB, ColorType.REC2100_PQ, white), [0.580689, 0.580689, 0.580689]);
            close(convertValues(ColorType.SRGB, ColorType.REC2100_HLG, white), [0.75, 0.75, 0.75]);
            close(convertValues(ColorType.SRGB, ColorType.REC2100_LINEAR, white), white);
            close(convertValues(ColorType.SRGB, ColorType.ICTCP, white), [0.580689, 0, 0]);
            // the white of jzazbz is not achromatic
            close(convertValues(ColorType.SRGB, ColorType.JZAZBZ, white), [0.222065, -0.000161, -0.000117]);
        });

        it("the hdr values are not clamped #7", function () {
            // pq(0.75) is 983 cd/m²: 4.844 times the reference white
            const linear = convertValues(ColorType.REC2100_PQ, ColorType.REC2100_LINEAR, [0.75, 0.75, 0.75]);

            close(linear, [4.844226, 4.844226, 4.844226]);
            close(convertValues(ColorType.REC2100_LINEAR, ColorType.REC2100_PQ, linear), [0.75, 0.75, 0.75]);
            // out of the srgb gamut
            close(convertValues(ColorType.DISPLAY_P3, ColorType.SRGB, [1, 0, 0]), [1.093066, -0.226742, -0.150135]);
        });

        it("the conversions are reversible #8", function () {
            const types = [
                ColorType.SRGB,
                ColorType.SRGB_LINEAR,
                ColorType.DISPLAY_P3,
                ColorType.DISPLAY_P3_LINEAR,
                ColorType.A98_RGB,
                ColorType.PROPHOTO_RGB,
                ColorType.REC2020,
                ColorType.XYZ_D65,
                ColorType.XYZ_D50,
                ColorType.HSL,
                ColorType.HWB,
                ColorType.DEVICE_CMYK,
                ColorType.LAB,
                ColorType.LCH,
                ColorType.OKLAB,
                ColorType.OKLCH,
                ...hdrColorTypes,
            ];
            const color = [0.8, 0.3, 0.1];

            for (const from of types) {
                const values = convertValues(ColorType.SRGB, from, color);

                for (const to of types) {
                    close(convertValues(to, ColorType.SRGB, convertValues(from, to, values)), color);
                }
            }
        });

        it("the polar color spaces #9", function () {
            const jzazbz = convertValues(ColorType.SRGB, ColorType.JZAZBZ, [1, 0, 0]);
            const jzczhz = convertValues(ColorType.SRGB, ColorType.JZCZHZ, [1, 0, 0]);

            close(jzczhz, [
                jzazbz[0],
                Math.hypot(jzazbz[1], jzazbz[2]),
                (Math.atan2(jzazbz[2], jzazbz[1]) * 180) / Math.PI,
            ]);
            // the hue of a gray is 0
            expect(convertValues(ColorType.SRGB, ColorType.OKLCH, [0.5, 0.5, 0.5])[2]).equals(0);
            expect(convertValues(ColorType.SRGB, ColorType.LCH, [0.5, 0.5, 0.5])[2]).equals(0);
            expect(convertValues(ColorType.SRGB, ColorType.JZCZHZ, [0, 0, 0])[2]).equals(0);
            // the hue is powerless below the chroma threshold of the color space (css color 4): 0.0015 for lch, 0.000004 for oklch
            expect(convertValues(ColorType.LAB, ColorType.LCH, [50, 0.001, 0.001])[2]).equals(0);
            expect(convertValues(ColorType.LAB, ColorType.LCH, [50, 0.002, 0.002])[2]).to.be.closeTo(45, epsilon);
            expect(convertValues(ColorType.OKLAB, ColorType.OKLCH, [0.5, 0.000002, 0.000002])[2]).equals(0);
            expect(convertValues(ColorType.OKLAB, ColorType.OKLCH, [0.5, 0.00001, 0.00001])[2]).to.be.closeTo(
                45,
                epsilon,
            );
        });

        it("the precomputed conversion matrices #10", function () {
            // the columns of the matrix between two linear color spaces are the conversions of the unit vectors
            const matrix = (from, to) => {
                const columns = [
                    [1, 0, 0],
                    [0, 1, 0],
                    [0, 0, 1],
                ].map((unit) => convertValues(from, to, unit));

                return [0, 1, 2].map((row) => columns.map((column) => column[row]));
            };

            // the matrices keep the white: the sum of a row is the white of the target
            for (const row of matrix(ColorType.DISPLAY_P3_LINEAR, ColorType.SRGB_LINEAR)) {
                expect(row[0] + row[1] + row[2]).to.be.closeTo(1, epsilon);
            }

            close(
                matrix(ColorType.SRGB_LINEAR, ColorType.XYZ_D65).flat(),
                [0.412391, 0.357584, 0.180481, 0.212639, 0.715169, 0.072192, 0.019331, 0.119195, 0.950532],
            );
            // the product of the matrices of the color spaces: srgb-linear → xyz-d65 → rec2100-linear
            close(
                matrix(ColorType.SRGB_LINEAR, ColorType.REC2100_LINEAR).flat(),
                [0.627404, 0.329283, 0.043313, 0.069097, 0.91954, 0.011362, 0.016391, 0.088013, 0.895595],
            );
            expect(convertValues(ColorType.SRGB, ColorType.NONE, [1, 1, 1])).equals(null);
        });

        it("the hdr colors are converted to xyz-d65 #11", async function () {
            for (const [css, expected] of [
                // the percentages: 100% is 1 for the first channel, 0.21 for az and bz
                ["jzazbz(22.2065% 0 0)", [0.222065, 0, 0]],
                ["ictcp(58.0689% 0 0)", [0.580689, 0, 0]],
                ["jzczhz(0.2 0.1 0.5turn)", [0.2, 0.1, 180]],
                ["color(rec2100-pq 0.58 0.58 0.58 / 50%)", [0.58, 0.58, 0.58]],
            ]) {
                const { arena, color } = await firstColor(css);
                const values = colorValues(arena, color);

                close(values.values, expected);

                const xyz = convertValues(values.type, hdrConversionColorType, values.values);
                const token = valuesToken(arena, hdrConversionColorType, xyz, values.alpha);

                expect(renderValue(arena, token, { convertColor: false })).to.match(
                    // `xyz` is `xyz-d65`
                    values.alpha === 0.5
                        ? /^color\(xyz [-.\d]+ [-.\d]+ [-.\d]+\/50%\)$/
                        : /^color\(xyz [-.\d]+ [-.\d]+ [-.\d]+\)$/,
                );
            }
        });

        it("the examples of css color hdr 1 #16", function () {
            // lime
            close(convertValues(ColorType.SRGB, ColorType.ICTCP, [0, 1, 0]), [0.5397603, -0.2812479, -0.0494845]);
            // the precision of the spec: 4 decimals for cz, 2 for hz
            const [, cz, hz] = convertValues(ColorType.SRGB, ColorType.JZCZHZ, [0, 1, 0]);

            expect(cz).to.be.closeTo(0.1614, 1e-4);
            expect(hz).to.be.closeTo(132.5, 5e-3);
            // the diffuse white
            close(convertValues(ColorType.SRGB, ColorType.ICTCP, [1, 1, 1]), [0.5806889, 0, 0]);
            close(convertValues(ColorType.SRGB, ColorType.JZAZBZ, [1, 1, 1]), [0.22207, -0.00016, -0.00012], 1e-5);
            // `color(rec2100-pq 0.58 0 0)`
            close(
                convertValues(ColorType.REC2100_PQ, ColorType.ICTCP, [0.58, 0, 0]),
                [0.446445, -0.1294117, 0.3989655],
            );
            // the hue is powerless when cz <= 0.0000026
            expect(convertValues(ColorType.JZAZBZ, ColorType.JZCZHZ, [0.2, 0.000001, 0.000002])[2]).equals(0);
        });

        it("the colors converted from or to an hdr color space are rendered with 8 decimals #17", async function () {
            // the color converted to xyz-d65, rendered
            const render = async (css, hdr) => {
                const { arena, color } = await firstColor(css);
                const values = colorValues(arena, color);
                const xyz = convertValues(values.type, ColorType.XYZ_D65, values.values);

                return renderValue(arena, valuesToken(arena, ColorType.XYZ_D65, xyz, values.alpha, hdr), {
                    convertColor: false,
                });
            };
            const xyz = await render("color(rec2100-pq .05 .04 .03)", true);

            // 6 decimals and the values below epsilon set to 0 would not keep the 10 bits of rec2100-pq
            expect(xyz).equals("color(xyz .00023073 .0002054 .00010836)");
            close(
                convertValues(ColorType.XYZ_D65, ColorType.REC2100_PQ, xyz.slice(10, -1).split(" ").map(Number)),
                [0.05, 0.04, 0.03],
                1 / 1023,
            );
            // the values close to 0 are kept
            expect(await render("color(rec2100-linear .00001 .00001 .00001)", true)).equals(
                "color(xyz .0000095 .00001 .00001089)",
            );
            // the sdr colors are rendered with 6 decimals
            expect(await render("color(rec2100-linear .000005 .000005 .000005)", false)).equals("color(xyz 0 0 0)");
            expect(await render("color(rec2100-linear .000005 .000005 .000005)", true)).to.not.equal(
                "color(xyz 0 0 0)",
            );
        });

        it("the hdr reference white is the white of xyz-d65 #13", async function () {
            const { arena, color } = await firstColor("jzazbz(0.2220652 -0.0001606 -0.000117)");
            const values = colorValues(arena, color);

            close(convertValues(values.type, hdrConversionColorType, values.values), [0.950456, 1, 1.089058]);
        });

        it("the hdr color functions are created #12", async function () {
            const { arena } = await firstColor("red");

            expect(
                renderValue(arena, valuesToken(arena, ColorType.JZAZBZ, [0.2, 0.01, -0.02], null), {
                    convertColor: false,
                }),
            ).equals("jzazbz(.2 .01 -.02)");
            expect(
                renderValue(arena, valuesToken(arena, ColorType.ICTCP, [0.58, 0, 0], 0.5), { convertColor: false }),
            ).equals("ictcp(.58 0 0/50%)");
            expect(
                renderValue(arena, valuesToken(arena, ColorType.REC2100_HLG, [0.75, 0.75, 0.75], null), {
                    convertColor: false,
                }),
            ).equals("color(rec2100-hlg .75 .75 .75)");
            expect(valuesToken(arena, ColorType.NONE, [0, 0, 0], null)).equals(null);
        });

        it("device-cmyk() is not allowed in color-mix() #14", async function () {
            expect((await transform(`a { color: color-mix(in srgb, device-cmyk(0 81% 81% 30%), red) }`)).code).equals(
                "a{color:color-mix(in srgb,#b32222,red)}",
            );
        });

        it("the achromatic colors have a powerless hue in color-mix() #15", async function () {
            // white has no chroma: the hue of blue is used
            expect((await transform(`a { color: color-mix(in oklch, white, blue) }`)).code).equals("a{color:#74a3ff}");
        });

        it("the hdr colors are converted with Features.LOWER_HDR_COLORS #18", async function () {
            const options = { features: Features.DEFAULT | Features.LOWER_HDR_COLORS };

            // the copy is inserted before the declaration, its hdr colors are converted to xyz-d65
            expect((await transform("a { color: color(rec2100-pq .58 .58 .58) }", options)).code).equals(
                "a{color:color(xyz .9442113 .99342986 1.08190249);color:color(rec2100-pq .58 .58 .58)}",
            );
            // the hdr colors of the functions, the alpha
            expect(
                (
                    await transform(
                        "a { background: linear-gradient(ictcp(.58 0 0), red); color: color(rec2100-linear 1 0 0 / 50%) }",
                        options,
                    )
                ).code,
            ).equals(
                "a{background:linear-gradient(color(xyz .9442113 .99342986 1.08190249),red);background:linear-gradient(ictcp(.58 0 0),red);color:color(xyz .63695805 .26270021 0/50%);color:color(rec2100-linear 1 0 0/50%)}",
            );
            // the flags are combined
            expect(
                (
                    await transform("a { .b { color: jzczhz(.2 .1 30) } }", {
                        features: Features.DEFAULT | Features.LOWER_HDR_COLORS | Features.EXPAND_NESTING_RULES,
                    })
                ).code,
            ).equals("a .b{color:color(xyz .92135697 .64897042 .44803775);color:jzczhz(.2 .1 30)}");
            // the hdr colors are not converted by default
            expect((await transform("a { color: jzazbz(.2 .01 -.02) }")).code).equals("a{color:jzazbz(.2 .01 -.02)}");
            // the !important declarations
            expect((await transform("a { color: jzazbz(.2 .01 -.02) !important }", options)).code).equals(
                "a{color:color(xyz .75816594 .74222483 .99478721)!important;color:jzazbz(.2 .01 -.02)!important}",
            );
            // the colors that do not have a valid syntax are not lowered
            expect((await transform("a { color: jzazbz(.2 .01) }", options)).code).equals("a{color:jzazbz(.2 .01)}");
            expect((await transform("a { color: jzazbz(.2 .01 -.02) }", { ...options, validation: true })).code).equals(
                "a{color:color(xyz .75816594 .74222483 .99478721);color:jzazbz(.2 .01 -.02)}",
            );
        });

        it("the color space of the converted hdr colors #19", async function () {
            // the converted color is not converted again by convertColor
            expect(
                (
                    await transform("a { color: color(rec2100-pq .58 .58 .58) }", {
                        features: Features.DEFAULT | Features.LOWER_HDR_COLORS,
                        hdrColorType: ColorType.OKLCH,
                        convertColor: ColorType.HEX,
                    })
                ).code,
            ).to.match(/^a\{color:oklch\([.\d]+ [.\de-]+ [.\d]+\);color:color\(rec2100-pq \.58 \.58 \.58\)\}$/);
            expect(
                (
                    await transform("a { color: color(rec2100-pq .58 .58 .58) }", {
                        features: Features.DEFAULT | Features.LOWER_HDR_COLORS,
                        hdrColorType: ColorType.HEX,
                    })
                ).code,
            ).equals("a{color:#fefefe;color:color(rec2100-pq .58 .58 .58)}");
        });

        it("the converted copy is rendered, it is not inserted in the ast #20", async function () {
            const options = { features: Features.DEFAULT | Features.LOWER_HDR_COLORS };
            const expected = "a{color:color(xyz .75816594 .74222483 .99478721);color:jzazbz(.2 .01 -.02)}";
            const result = await parse("a { color: jzazbz(.2 .01 -.02) }", options);
            const arena = result.arena;
            const rule = arena.firstChild[result.ast];
            const declarations = () => {
                const list = [];

                for (let node = arena.firstChild[rule]; node !== 0; node = arena.nextSibling[node]) {
                    list.push(node);
                }

                return list;
            };
            const [declaration] = declarations();

            expect(declarations().length).equals(1);
            expect(arena.flags[declaration] & EnumAstNodeStatus.HdrColor).not.equals(0);

            // each render renders the copy once: the ast is not changed
            expect(render(arena, result.ast, options).code).equals(expected);
            expect(render(arena, result.ast, options).code).equals(expected);
            expect(declarations()).deep.equals([declaration]);

            // the ast is minified again: the copy is still rendered once
            minify(arena, result.ast, { features: Features.DEFAULT }, true, [], false);
            expect(render(arena, result.ast, options).code).equals(expected);

            // without the feature, the copy is not rendered
            expect(render(arena, result.ast, { features: Features.DEFAULT }).code).equals("a{color:jzazbz(.2 .01 -.02)}");

            // the copy is rendered with the source maps and with the beautified output
            expect(render(arena, result.ast, { ...options, sourcemap: true }).code).equals(expected);
            expect(render(arena, result.ast, { ...options, beautify: true }).code).equals(
                "a {\n color: color(xyz .75816594 .74222483 .99478721);\n color: jzazbz(.2 .01 -.02)\n}",
            );
        });

        it("Features.HDR_COLORS is a deprecated alias of Features.LOWER_HDR_COLORS #29", async function () {
            expect(Features.HDR_COLORS).equals(Features.LOWER_HDR_COLORS);
            // the name of the value is the new name
            expect(Features[Features.LOWER_HDR_COLORS]).equals("LOWER_HDR_COLORS");
            // the alias still converts the hdr colors
            expect((await transform("a { color: jzazbz(.2 .01 -.02) }", { features: Features.DEFAULT | Features.HDR_COLORS })).code).equals(
                "a{color:color(xyz .75816594 .74222483 .99478721);color:jzazbz(.2 .01 -.02)}",
            );
        });

        it("the deprecated options are reported in the errors of the result #22", async function () {
            const result = await transform("a { .b { color: red } }", { expandNestingRules: true });

            expect(result.code).equals("a .b{color:red}");
            expect(result.errors.map((error) => error.message)).deep.equals([
                "deprecated option 'expandNestingRules': add the flag to 'features' instead: 'features: Features.DEFAULT | Features.EXPAND_NESTING_RULES'",
            ]);
            expect(
                (await transform("a { .b { color: red } }", { features: Features.DEFAULT | Features.EXPAND_NESTING_RULES }))
                    .errors,
            ).deep.equals([]);
        });

        it("the deprecated options set the feature flags #21", function () {
            const options = { expandNestingRules: true, removePrefix: true };

            // a warning with the fix for each deprecated option
            expect(resolveFeatures(options).map((warning) => [warning.action, warning.message])).deep.equals([
                [
                    "ignore",
                    "deprecated option 'expandNestingRules': add the flag to 'features' instead: 'features: Features.DEFAULT | Features.EXPAND_NESTING_RULES'",
                ],
                [
                    "ignore",
                    "deprecated option 'removePrefix': add the flag to 'features' instead: 'features: Features.DEFAULT | Features.REMOVE_PREFIXES'",
                ],
            ]);
            // the deprecated options are removed: a copy of the options (an imported stylesheet) is not reported again
            // the flags start from Features.DEFAULT when features is not set
            expect(options).deep.equals({
                features: Features.DEFAULT | Features.EXPAND_NESTING_RULES | Features.REMOVE_PREFIXES,
            });
            expect(resolveFeatures({ ...options })).deep.equals([]);

            // false is reported, it clears the flag
            const disabled = { features: Features.ALL, evaluateMixins: false };

            expect(resolveFeatures(disabled).map((warning) => warning.message)).deep.equals([
                "deprecated option 'evaluateMixins': remove the flag from 'features' instead: 'features: Features.DEFAULT & ~Features.MIXINS'",
            ]);
            expect(disabled).deep.equals({ features: Features.ALL & ~Features.MIXINS });

            // the flags are not reported
            expect(resolveFeatures({ features: Features.ALL })).deep.equals([]);

            // the features enabled by default are disabled by their deprecated option
            const minifyOptions = { computeShorthand: false, inlineCssVariables: true };

            expect(resolveFeatures(minifyOptions).map((warning) => warning.message)).deep.equals([
                "deprecated option 'computeShorthand': remove the flag from 'features' instead: 'features: Features.DEFAULT & ~Features.COMPUTE_SHORTHAND'",
                "deprecated option 'inlineCssVariables': add the flag to 'features' instead: 'features: Features.DEFAULT | Features.INLINE_CSS_VARIABLES'",
            ]);
            expect(minifyOptions).deep.equals({
                features: (Features.DEFAULT & ~Features.COMPUTE_SHORTHAND) | Features.INLINE_CSS_VARIABLES,
            });
            expect(resolveFeatures({})).deep.equals([]);
        });

        it("render() uses the feature flags #23", async function () {
            const result = await parse("a { .b { color: red } }");

            expect(render(result.arena, result.ast).code).equals("a{.b{color:red}}");
            expect(render(result.arena, result.ast, { features: Features.DEFAULT | Features.EXPAND_NESTING_RULES }).code).equals(
                "a .b{color:red}",
            );

            // the deprecated option is reported in the errors of the result
            const rendered = render(result.arena, result.ast, { expandNestingRules: true });

            expect(rendered.code).equals("a .b{color:red}");
            expect(rendered.errors.map((error) => error.message)).deep.equals([
                "deprecated option 'expandNestingRules': add the flag to 'features' instead: 'features: Features.DEFAULT | Features.EXPAND_NESTING_RULES'",
            ]);
        });

        it("convertColor() converts the hdr colors to xyz-d65 and to the hdr color spaces #24", async function () {
            const { arena, color } = await firstColor("color(rec2100-pq .58 .58 .58)");

            // xyz-d65 does not lose information: the channels are rendered with 8 decimals
            expect(renderValue(arena, convertColor(arena, color, ColorType.XYZ_D65), { convertColor: false })).equals(
                "color(xyz .9442113 .99342986 1.08190249)",
            );
            // the hdr color spaces
            expect(renderValue(arena, convertColor(arena, color, ColorType.ICTCP), { convertColor: false })).to.match(
                /^ictcp\(\.5\d+ [-.\de]+ [-.\de]+\)$/,
            );
            // the other color spaces would clamp the values
            expect(convertColor(arena, color, ColorType.HEX)).equals(null);
            expect(convertColor(arena, color, ColorType.OKLCH)).equals(null);
            // the srgb colors are converted to the hdr color spaces
            const red = await firstColor("red");

            expect(
                renderValue(red.arena, convertColor(red.arena, red.color, ColorType.REC2100_LINEAR), {
                    convertColor: false,
                }),
            ).to.match(/^color\(rec2100-linear \.\d+ \.\d+ \.\d+\)$/);
            // the renderer converts the hdr colors when convertColor is xyz-d65
            expect(
                (await transform("a { color: jzazbz(.2 .01 -.02) }", { convertColor: ColorType.XYZ_D65 })).code,
            ).equals("a{color:color(xyz .75816594 .74222483 .99478721)}");
            expect((await transform("a { color: jzazbz(.2 .01 -.02) }", { convertColor: ColorType.HEX })).code).equals(
                "a{color:jzazbz(.2 .01 -.02)}",
            );
        });

        it("color-mix() mixes the hdr colors in the xyz color spaces #25", async function () {
            const xyz = { beautify: false, convertColor: ColorType.XYZ_D65 };

            // the colors are converted to xyz-d65 without losing information: the result is rendered with 8 decimals
            expect(
                (await transform("a { color: color-mix(in xyz-d65, jzazbz(.2 .01 -.02), red) }", xyz)).code,
            ).equals("a{color:color(xyz .58527837 .47743192 .50705902)}");
            expect(
                (await transform("a { color: color-mix(in xyz, color(rec2100-pq .58 .58 .58) 30%, ictcp(.5 0 0)) }", xyz))
                    .code,
            ).equals("a{color:color(xyz .58559263 .61611761 .67098766)}");
            // the hdr colors are not mixed in the other color spaces
            expect(
                (await transform("a { color: color-mix(in oklab, jzazbz(.2 .01 -.02), red) }", xyz)).code,
            ).equals(
                "a{color:color-mix(in oklab,color(xyz .75816594 .74222483 .99478721),color(xyz .412391 .212639 .019331))}",
            );
            // the mix is not converted to the color spaces that would clamp the values
            expect(
                (await transform("a { color: color-mix(in xyz-d65, jzazbz(.2 .01 -.02), red) }", { beautify: false }))
                    .code,
            ).equals("a{color:color-mix(in xyz,jzazbz(.2 .01 -.02),red)}");
            // the srgb colors mixed in xyz are not converted through lch
            expect((await transform("a { color: color-mix(in xyz, red, blue) }", xyz)).code).equals(
                "a{color:color(xyz .296436 .142416 .484931)}",
            );
            expect((await transform("a { color: color-mix(in xyz, red, blue) }")).code).equals("a{color:#bc00bc}");
        });

        it("the color-mix() of hdr colors is lowered #26", async function () {
            const options = { beautify: false, features: Features.DEFAULT | Features.LOWER_HDR_COLORS };

            expect(
                (await transform("a { color: color-mix(in xyz-d65, jzazbz(.2 .01 -.02), red) }", options)).code,
            ).equals(
                "a{color:color(xyz .58527837 .47743192 .50705902);color:color-mix(in xyz,jzazbz(.2 .01 -.02),red)}",
            );
            // the mix cannot be converted: the declaration is not copied
            expect((await transform("a { color: color-mix(in oklab, jzazbz(.2 .01 -.02), red) }", options)).code).equals(
                "a{color:color-mix(in oklab,jzazbz(.2 .01 -.02),red)}",
            );
        });

        it("every feature but the nested rules, the inlined hdr colors are lowered #27", async function () {
            const result = await transform(
                `
:root { --accent: color(rec2100-pq .58 .58 .58) }
.card {
    margin: 0 calc(2 * 4px) 0 0;
    border-color: var(--accent);
    & .title { margin-top: 1px; margin-left: 1px; margin-right: 1px; margin-bottom: 1px }
}`,
                { features: (Features.ALL | Features.LOWER_HDR_COLORS) & ~Features.EXPAND_NESTING_RULES },
            );

            expect(result.code).equals(
                ".card{margin:0 8px 0 0;border-color:color(xyz .9442113 .99342986 1.08190249);border-color:color(rec2100-pq .58 .58 .58);& .title{margin:1px}}",
            );
            expect(result.errors).deep.equals([]);

            // the hdr colors are opt-in: Features.ALL does not convert them
            expect(Features.ALL & Features.LOWER_HDR_COLORS).equals(0);
            expect((await transform("a { color: jzazbz(.2 .01 -.02) }", { features: Features.ALL })).code).equals(
                "a{color:jzazbz(.2 .01 -.02)}",
            );

            // the default features: the shorthands and the math functions are computed, the nesting is kept
            expect((await transform(".a { margin: 0 calc(2 * 4px) 0 0; & .b { color: red } }")).code).equals(
                ".a{margin:0 8px 0 0;& .b{color:red}}",
            );
            // the shorthands are not computed
            expect(
                (
                    await transform(".a { margin-top: 1px; margin-left: 1px; margin-right: 1px; margin-bottom: 1px }", {
                        features: Features.DEFAULT & ~Features.COMPUTE_SHORTHAND,
                    })
                ).code,
            ).equals(".a{margin-top:1px;margin-left:1px;margin-right:1px;margin-bottom:1px}");
        });

        it("the color space xyz-d65 is rendered as its alias xyz #28", async function () {
            expect(
                (
                    await transform(
                        `a {
    background: color-mix(in xyz-d65, color(rec2100-pq .58 .58 .58) 40%, jzczhz(.2 .1 30));
    border-color: color-mix(in XYZ-D65, var(--a), red);
    outline-color: color(from var(--b) xyz-d65 x y z);
    caret-color: color(xyz-d65 var(--c) .2 .3);
    animation-name: xyz-d65;
}`,
                        { beautify: false },
                    )
                ).code,
            ).equals(
                "a{background:color-mix(in xyz,color(rec2100-pq .58 .58 .58) 40%,jzczhz(.2 .1 30));border-color:color-mix(in xyz,var(--a),red);outline-color:color(from var(--b) xyz x y z);caret-color:color(xyz var(--c) .2 .3);animation-name:xyz-d65}",
            );
            expect((await transform("a { color: color(xyz-d65 .1 .2 .3) }", { convertColor: false })).code).equals(
                "a{color:color(xyz .1 .2 .3)}",
            );
        });
    });

    describe("deltaE ITP", function () {
        const distance = (css) => {
            const { arena, tokens } = parseString(css);
            const colors = tokens.filter((token) => arena.dataTypes[token] !== arena.dataTypes[tokens[1]]);

            return hdr1ColorDistance(arena, colors[0], colors[1]);
        };

        it("the distance of a rec2100-pq color and an ictcp color", function () {
            // ICtCp of color(rec2100-pq .58 0 0): .446445 -.129412 .398965
            expect(distance("color(rec2100-pq .58 0 0) ictcp(44.6% -.129 .399)")).closeTo(0.353896, 1e-5);
        });

        it("the distance is symmetric and zero for the same color", function () {
            expect(distance("ictcp(44.6% -.129 .399) color(rec2100-pq .58 0 0)")).closeTo(0.353896, 1e-5);
            expect(distance("color(rec2100-pq .58 0 0) color(rec2100-pq .58 0 0)")).equals(0);
            expect(distance("red #f00")).equals(0);
        });

        it("the sdr colors are compared", function () {
            // one just noticeable difference is 1
            expect(distance("red #fe0000")).greaterThan(0);
            expect(distance("red blue")).greaterThan(100);
        });

        it("the alpha is part of the distance", function () {
            expect(distance("red #ff000080")).equals(360);
            expect(distance("red rgb(255 0 0 / 50%)")).equals(360);
            // an omitted alpha is 1
            expect(distance("red #f00f")).equals(0);
            // the same alpha: the deltaE ITP of the colors
            expect(distance("color(rec2100-pq .58 0 0 / .5) ictcp(44.6% -.129 .399 / 50%)")).closeTo(0.353896, 1e-5);

            const { arena, tokens } = parseString("red #ff000080");

            expect(isHDR1ColorClose(arena, tokens[0], tokens[2])).equals(false);
        });

        it("the colors that are not known have no distance", function () {
            expect(distance("currentcolor red")).equals(null);
            expect(distance("rgb(var(--r) 0 0) red")).equals(null);
        });

        it("isHDR1ColorClose() compares the distance with the threshold", function () {
            const { arena, tokens } = parseString("color(rec2100-pq .58 0 0) ictcp(44.6% -.129 .399)");

            expect(isHDR1ColorClose(arena, tokens[0], tokens[2])).equals(true);
            expect(isHDR1ColorClose(arena, tokens[0], tokens[2], 0.1)).equals(false);
            expect(isHDR1ColorClose(arena, tokens[0], parseString(arena, "currentcolor").tokens[0])).equals(false);
        });
    });
}
