import {ColorType, EnumToken} from "../../../dist/ast/types.js";
import { isOkLabClose as okLabClose } from "../../../dist/syntax/color/utils/distance.js";
import { AstArena } from "../../../dist/ast/arena.js";

/**
 * compare a color token id with another token id or a plain color object
 */
function isOkLabClose(arena, color1, color2, threshold) {
    return okLabClose(arena, color1, typeof color2 == "number" ? color2 : arena.fromObject(color2), threshold);
}

export function run(describe, expect, it, transform, parse, render) {

    describe('convert to hex', function () {

        it('rgb(a) to hex #1', function () {
            return transform(`.hsl { color: rgb(179 34 34/50%); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
            })).equals(true));
        });

        it('hsl(a) to hex #2', function () {
            return transform(`.hsl { color: hsl(0 68.0751% 41.7647%/50%); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
            })).equals(true));
        });

        it('device-cmyk() to hex #3', function () {
            return transform(`.hsl { color: device-cmyk(0 81.005587% 81.005587% 29.803922%/50%); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
            })).equals(true));
        });

        it('hwb() to hex #4', function () {
            return transform(`.hsl { color: hwb(0 13.333333% 30%/50%); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
            },
        .1)).equals(true));
        });

        it('srgb to hex #5', function () {
            return transform(`.hsl { color: color(srgb .701961 .133333 .133333/50%); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
            })).equals(true));
        });

        it('srgb-linear to hex #6', function () {
            return transform(`.hsl { color: color(srgb-linear .450786 .015996 .015996/50%); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
            })).equals(true));
        });

        it('display-p3 to hex #7', function () {
            return transform(`.hsl { color: color(display-p3 .64498 .1912 .165771 / 0.501960784314); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
                // the alpha of a hex color is rounded to 2 decimals: #b3222280 is .5, not .501960784314
            }, 0.002)).equals(true));
        });

        it('a98-rgb to hex #8', function () {
            return transform(`.hsl { color: color(a98-rgb .601473 .15253 .15253 / 0.50); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
            })).equals(true));
        });

        it('photo-rgb to hex #9', function () {
            return transform(`.hsl { color: color(prophoto-rgb .458932 .207098 .123972 / 0.50); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
            })).equals(true));
        });

        it('rec2020 to hex #10', function () {
            return transform(`.hsl { color: color(prophoto-rgb .458932 .207098 .123972/50%); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
            })).equals(true));
        });

        it('xyz to hex #11', function () {
            return transform(`.hsl { color: color(xyz-d65 .194507 .108449 .025826/50%); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
            })).equals(true));
        });

        it('xyz-d50 to hex #12', function () {
            return transform(`.hsl { color: color(xyz-d50 .205022 .112734 .019253/50%); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
            })).equals(true));
        });

        it('xyz-d65 to hex #13', function () {
            return transform(`.hsl { color: color(xyz .194507 .108449 .025826/50%); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
            })).equals(true));
        });

        it('oklab to hex #14', function () {
            return transform(`.hsl { color: oklab(.49863253097209403 .16117650019451524 .08155524287358212/50%); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
            })).equals(true));
        });

        it('oklch to hex #15', function () {
            return transform(`.hsl { color: oklch(.49863253097209403 .1806353283694016 26.839391611662446/50%); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
            })).equals(true));
        });

        it('lab to hex #16', function () {
            return transform(`.hsl { color: lab(40.03718216996103 56.88417629340889 39.4648992397212/50%); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
            })).equals(true));
        });

        it('lch to hex #17', function () {
            return transform(`.hsl { color: lch(40.03718216996103 69.23357411387173 34.75200047889167/50%); }`, {
                beautify: true,
                convertColor: ColorType.HEX
            }).then(result => expect(isOkLabClose(result.arena, result.arena.firstToken[result.arena.firstChild[result.arena.firstChild[result.ast]]], {
                typ: EnumToken.ColorTokenType,
                val: '#b3222280',
                kin: ColorType.HEX
            })).equals(true));
        });
    });

    describe('hex color followed by !important or a comment', function () {
        // [description, input, expected]
        const cases = [
            ['a color that starts with a digit followed by !important', 'a{background-color:#00f!important}', 'a{background-color:blue!important}'],
            ['a six digits color followed by !important', 'a{color:#0000ff!important}', 'a{color:blue!important}'],
            ['a color that is not a name followed by !important', 'a{color:#0af!important}', 'a{color:#0af!important}'],
            ['a color followed by a comment', 'a{color:#00f/**/!important}', 'a{color:blue!important}'],
            ['a color followed by a comment at the end of the value', 'a{color:#00f/**/}', 'a{color:blue}'],
            ['a color in a shorthand followed by !important', 'a{border:1px solid #00f!important}', 'a{border:1px solid blue!important}'],
            ['an id selector that starts with a digit is invalid', '#0af/**/{color:red}', ''],
            ['a three digits color that is a number followed by !important', 'a{color:#1e3!important}', 'a{color:#1e3!important}'],
            ['a six digits color that starts with two zeros followed by !important', 'a{color:#00649f!important}', 'a{color:#00649f!important}'],
        ];

        for (const [description, input, expected] of cases) {
            it(description, function () {
                return transform(input, {beautify: false}).then(result => expect(result.code).equals(expected));
            });
        }

        it('a color that starts with a digit followed by !important is a color token', function () {
            return parse('a{color:#00f!important}').then(result => {
                const arena = result.arena;
                const declaration = arena.firstChild[arena.firstChild[result.ast]];

                expect(arena.tokens(declaration).map(token => arena.getType(token))).deep.equals([EnumToken.ColorTokenType, EnumToken.ImportantTokenType]);
                expect(arena.str(arena.firstToken[declaration])).equals('#00f');
            });
        });
    });

    describe('invalid hex colors are kept as they are written', function () {
        // [description, input, expected]
        const cases = [
            ['a hash that starts with a digit', 'a{color:#00fz}', 'a{color:#00fz}'],
            ['a hash that starts with a digit followed by !important', 'a{color:#00fz!important}', 'a{color:#00fz!important}'],
            ['a hash that starts with a digit followed by a whitespace and !important', 'a{color:#00fz !important}', 'a{color:#00fz!important}'],
            ['a hash with a letter that is not a hex digit', 'a{color:#0g}', 'a{color:#0g}'],
            ['a hash in a shorthand', 'a{background:#00fz url(a.png)}', 'a{background:#00fz url(a.png)}'],
            ['a hash with five digits', 'a{color:#12345}', 'a{color:#12345}'],
            ['a hash with one digit', 'a{color:#1}', 'a{color:#1}'],
            ['a hash that starts with a letter', 'a{color:#abcz}', 'a{color:#abcz}'],
            ['a valid color that follows an invalid hash is minified', 'a{background:#00fz;color:#00f}', 'a{background:#00fz;color:blue}'],
            ['an id selector that starts with a digit is invalid', '#1abc{color:red}', ''],
            ['a compound id selector that starts with a digit is invalid', 'a#0af{color:red}', ''],
            ['a nested id selector that starts with a digit is invalid', '.a{&#0z{color:red}}', ''],
            ['an escaped id selector is valid', '#\\31 abc{color:red}', '#\\31 abc{color:red}'],
            ['an id selector that starts with a letter is valid', '#a1{color:red}', '#a1{color:red}'],
        ];

        for (const [description, input, expected] of cases) {
            it(description, function () {
                return transform(input, {beautify: false}).then(result => expect(result.code).equals(expected));
            });
        }

        it('a hash that starts with a digit is a hash token', function () {
            return parse('a{color:#00fz!important}').then(result => {
                const arena = result.arena;
                const declaration = arena.firstChild[arena.firstChild[result.ast]];

                expect(arena.tokens(declaration).map(token => arena.getType(token))).deep.equals([EnumToken.HashTokenType, EnumToken.ImportantTokenType]);
                expect(arena.str(arena.firstToken[declaration])).equals('#00fz');
            });
        });
    });
}
