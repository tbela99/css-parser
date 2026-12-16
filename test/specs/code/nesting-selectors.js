import { Features } from "../../../dist/ast/types.js";

// [css, expected css, expected errors]
const nested = [
    [".a{b&{top:0}}", ".a{b&{top:0}}"],
    [".a{.x&{top:0}}", ".a{.x&{top:0}}"],
    [".a{#x&,:hover&{top:0}}", ".a{#x&,:hover&{top:0}}"],
    [".a{u.x&>.y{top:0}}", ".a{u.x&>.y{top:0}}"],
    [".a{b& .c{top:0}}", ".a{b& .c{top:0}}"],
    [".a{:not(&){top:0}}", ".a{:not(&){top:0}}"],
    [".a{&:is(&.x,:not(&) b){top:0}}", ".a{&:is(&.x,:not(&) b){top:0}}"],
    [".a{:is(&,.b) c{top:0}}", ".a{:is(&,.b) c{top:0}}"],
    [".a{@media print{:where(&) b{top:0}}}", ".a{@media print{:where(&) b{top:0}}}"],
    [".a{.dark &{top:0}.dark &:hover{left:0}}", ".a{.dark &{top:0;&:hover{left:0}}}"],
    [".a{.dark &{top:0}.dark .b{left:0}}", ".a{.dark &{top:0}.dark .b{left:0}}"],
    [".a{.dark &,.dark &:hover{top:0}}", ".a{.dark &,.dark &:hover{top:0}}"],
    [".a{.dark & .x{top:0}.dark & .y{left:0}.dark .y &{left:0}}", ".a{.dark &{.x{top:0}.y{left:0}}.dark .y &{left:0}}"],
    [".a{& .x &{top:0}}", ".a{& .x &{top:0}}"],
    [".a{&.y,i&{top:0}}", ".a{&.y,i&{top:0}}"],
    [".a{.x:not(&),.x:not(.y){top:0}}", ".a{.x:not(&),.x:not(.y){top:0}}"],
    [".a{:not(&) b{top:0}:not(&) c{left:0}}", ".a{:not(&){& b{top:0}& c{left:0}}}"],
    [".a{&.x{top:0}&.x .y{left:0}}", ".a{&.x{top:0;.y{left:0}}}"],
    [".a:is(.x .y,.z){top:0}", ".a:is(.x .y,.z){top:0}"],
    [".a:is(.x>.y,.z),.b{top:0}", ".a:is(.x>.y,.z),.b{top:0}"],
    [".a{&:is(.x .y,.z){top:0}}", ".a{&:is(.x .y,.z){top:0}}"],
    [".a:is(b,.z){top:0}", ".a:is(b,.z){top:0}"],
    [".a{&:is(b,i){top:0}}", ".a{&:is(b,i){top:0}}"],
    [".a:is(*,.z){top:0}", ".a:is(*,.z){top:0}"],
    [".a:is(.b,.c){top:0}", ".a{&.b,&.c{top:0}}"],
    [".a{&:is(&.x,&.y){top:0}}", ".a{&:is(&.x,&.y){top:0}}"],
    [".a{:is(.x .y,.z){top:0}}", ".a{:is(.x .y,.z){top:0}}"],
    [".a{:is(&.x,.y){top:0}}", ".a{:is(&.x,.y){top:0}}"],
    [".a{@media print{:is(.x .y,.z){top:0}}}", ".a{@media print{:is(.x .y,.z){top:0}}}"],
    [":is(.x .y,.z){top:0}", ":is(.x .y,.z){top:0}"],
    [".a>:is(b c,i){top:0}", ".a>:is(b c,i){top:0}"],
    [".z :is(.x .y,.q),.z .r{top:0}", ".z{:is(.x .y,.q),.r{top:0}}"],
    [".a:is(b c,.z){top:0}.a.q{left:0}", ".a{&:is(b c,.z){top:0}&.q{left:0}}"],
    [".a:is(.b,.c)[t],.d{top:0}", ".a:is(.b,.c)[t],.d{top:0}"],
    [".a.b,.a:is(c,d){top:0}", ".a{&.b,&:is(c,d){top:0}}"],
];

const expanded = [
    [".y,.x{top:0;.z{left:0}}", ".y,.x{top:0}:is(.y,.x) .z{left:0}"],
    [".y,.x{top:0;@media print{[t]{left:0}}}", ".y,.x{top:0}@media print{:is(.y,.x) [t]{left:0}}"],
    [".a{&[t],.b{top:0}}", ".a[t],.a .b{top:0}"],
    [".a{b&{top:0}}", "b.a{top:0}"],
    [".a{&.x,&.y{top:0}}", ".a.x,.a.y{top:0}"],
    [".a{.x,.y{top:0}}", ".a :is(.x,.y){top:0}"],
    [".a,.b{&:hover{top:0}}", ":is(.a,.b):hover{top:0}"],
    [".a .b{&:hover,.c{top:0}}", ".a .b:hover,.a .b .c{top:0}"],
    [".a,.b c{.d &{top:0}}", ".d :is(.a,.b c){top:0}"],
    [".a{.x~&:empty,b{top:0}}", ".x~.a:empty,.a b{top:0}"],
    [".a{>.b,+.c{top:0}}", ".a>.b,.a+.c{top:0}"],
    [".a{.dark &,.theme &{top:0}}", ".dark .a,.theme .a{top:0}"],
    [".a{b:is(&){top:0}}", "b.a{top:0}"],
    [".a{& &{top:0}}", ".a .a{top:0}"],
    [".a,b{&.x &{top:0}}", ":is(.a,b).x :is(.a,b){top:0}"],
    ["b{.x&>.y{top:0}}", ".x:is(b)>.y{top:0}"],
    [".a{.b,.c{.d{top:0}}}", ".a :is(.b,.c) .d{top:0}"],
    [".a .b{.d &{top:0}}", ".d :is(.a .b){top:0}"],
    [".a .b{:not(&) c{top:0}}", ":not(.a .b) c{top:0}"],
    [".a,.b{:not(&) c{top:0}}", ":not(.a,.b) c{top:0}"],
    [".a{:not(&.x)[t]{top:0}}", ":not(.a.x)[t]{top:0}"],
    [".a{:has(> &){top:0}}", ":has(>.a){top:0}"],
    [".a{svg|b,.c::before{top:0}}", ".a svg|b,.a .c:before{top:0}"],
];

const mixins = [
    ["@mixin --m(){color:red;@contents}.a{@apply --m{width:1px}}", ".a{color:red;width:1px}"],
    ["@mixin --m(--x <length>:2px,--y:red){width:var(--x);color:var(--y)}.a{@apply --m(3px)}.b{@apply --m()}", ".a,.b{color:red}.b{width:2px}.a{width:3px}"],
    ["@mixin --i(){.x{@contents}}@mixin --o(){@apply --i{@contents}}.a{@apply --o{color:red}}", ".a{.x{color:red}}"],
    ["@mixin --m(){@contents{color:blue}}.a{@apply --m}.b{@apply --m{color:red}}", ".a{color:blue}.b{color:red}"],
    [".a{@apply --nope;color:red}", ".a{@apply --nope;color:red}"],
    ["@mixin --m(){@apply --m;color:red}.a{@apply --m}", "@mixin --m(){@apply --m;color:red}.a{@apply --m}"],
    ["@mixin --m(x){width:var(--x)}.a{@apply --m(1px)}", "@mixin --m(x){width:var(--x)}.a{@apply --m(1px)}"],
    ["@mixin --m(--x <length>){width:var(--x)}.a{@apply --m(red)}", "@mixin --m(--x <length>){width:var(--x)}.a{@apply --m(red)}"],
    ["@mixin --m(){@media print{color:red}}.a{@apply --m}@media screen{.b{@apply --m}}", ".a{@media print{color:red}}@media screen{.b{@media print{color:red}}}"],
    ["@mixin --m(--x){width:var(--x)}.a{@apply --m(1px,2px)}", "@mixin --m(--x){width:var(--x)}.a{@apply --m(1px,2px)}"],
    ["@mixin --m(){@result{color:red}}.a{@apply --m}", ".a{color:red}"],
    ["@apply --m;.a{color:red}", "@apply --m;.a{color:red}"],
    ["@function --f(--x <length>){result:calc(var(--x)*2)}.a{width:--f(3px)}", ".a{width:6px}"],
    ["@function --f(--x:2px){result:var(--x)}.a{width:--f()}", ".a{width:2px}"],
    ["@function --f() returns <length>{result:2px}.a{width:--f()}", ".a{width:2px}"],
    ["@function --f() returns <length>{result:red}.a{width:--f();color:red}", "@function --f()returns <length>{result:red}.a{width:--f();color:red}"],
    ["@function --f(--x){--y:calc(var(--x) + 1px);result:var(--y)}.a{width:--f(2px)}", ".a{width:3px}"],
    ["@function --g(--x){result:calc(var(--x)*3)}@function --f(--x){result:--g(var(--x))}.a{width:--f(2px)}", ".a{width:6px}"],
    [".a{width:--f(2px)}", ".a{width:--f(2px)}"],
    ["@function --f(--x){result:--nope(var(--x))}.a{width:--f(2px)}", ".a{width:--nope(2px)}"],
    ["@function --f(){result:--f()}.a{width:--f();color:red}", "@function --f(){result:--f()}.a{width:--f();color:red}"],
    ["@function --f(--x type(<length> | <percentage>)){result:var(--x)}.a{width:--f(2%)}.b{width:--f(red)}", "@function --f(--x type(<length>|<percentage>)){result:var(--x)}.a{width:2%}.b{width:--f(red)}"],
    ["@function --f(--x){result:var(--nope,var(--x))}.a{width:--f(2px)}", ".a{width:var(--nope,2px)}"],
    ["@function --f(--x){result:2px}.a{width:calc(--f(1) + 3px)}", ".a{width:5px}"],
];

const values = [
    [".a{top:0 ! important;top:1px}", ".a{top:0!important}"],
    [".a{color:red !  IMPORTANT}", ".a{color:red!important}"],
    [".a{--x:a ! important}", ".a{--x:a !important}"],
    [".a{font-family:important}", ".a{font-family:important}"],
    [".a{top:0!/**/important}", ".a{top:0!important}"],
    [".a{top:0 !ie}", ".a{top:0 !ie}"],
    [".a{content:\"a\nb;color:red}.b{top:0}", ".a{color:red}.b{top:0}", ["Bad token"]],
    [".a{content:\"a\n;color:red}", ".a{color:red}", ["Bad token"]],
    [".a{foo:\"a\n;color:red}", ".a{color:red}", ["Bad token"]],
    [".a{background:url(a\"b);color:red}", ".a{background:url();color:red}", ["Bad token"]],
];

// `&` outside of a rule, escapes, errors
const scopes = [
    ["&{top:0}", "&{top:0}"],
    ["& .b{top:0}", "& .b{top:0}"],
    ["&.a{top:0}&.b{left:0}", "&.a{top:0}&.b{left:0}"],
    [".a &{top:0}", ".a &{top:0}"],
    ["@scope (.a){&{top:0}& .b{left:0}>.c{top:0}}", "@scope (.a){&{top:0}& .b{left:0}>.c{top:0}}"],
    [".\\31 0{top:0}", ".\\31 0{top:0}"],
    ["#\\31 a .\\31  .b{top:0}", "#\\31 a .\\31  .b{top:0}"],
    [".a .\\31 0,.a .\\31 1{top:0}", ".a{.\\31 0,.\\31 1{top:0}}"],
    [":--name{top:0}", ":--name{top:0}"],
    ["#1a{top:0}", "", ["invalid hash id"]],
];

// `:is()` takes the specificity of its most specific argument
const specificity = [
    [".a:is(#b,.c){top:0}", ".a:is(#b,.c){top:0}"],
    [":is(#b,.c){top:0}", ":is(#b,.c){top:0}"],
    [".a td,.a .c{top:0}", ".a td,.a .c{top:0}"],
    [".a td,.a th,.a tr{top:0}", ".a :is(td,th,tr){top:0}"],
    [".a{td,th,.c{top:0}}", ".a :is(td,th),.a .c{top:0}"],
    [".aaaa:not(#b),.aaaa:hover{top:0}", ".aaaa:not(#b),.aaaa:hover{top:0}"],
    [".aaaa:nth-child(2n+3 of #b),.aaaa:hover{top:0}", ".aaaa:nth-child(2n+3 of #b),.aaaa:hover{top:0}"],
    [".aaaaaa:first-child,.aaaaaa:hover{top:0}", ".aaaaaa:is(:first-child,:hover){top:0}"],
    [".aaaa :where(#b),.aaaa *{top:0}", ".aaaa :is(:where(#b),*){top:0}"],
];

export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve, ...args) {
    const transformSync = args[4];

    function check(title, cases, options) {
        describe(title, function () {
            for (const [css, expected, errors] of cases) {
                it(css, async function () {
                    for (const result of [await transform(css, { ...options }), transformSync(css, { ...options })]) {
                        expect(result.code).equals(expected);
                        expect(result.errors.map((error) => error.message)).deep.equals(errors ?? []);
                    }
                });
            }
        });
    }

    check("nesting selector", nested);
    check("expand the nesting selector", expanded, {
        features: Features.DEFAULT | Features.EXPAND_NESTING_RULES,
    });
    check("mixins and custom functions", mixins, { features: Features.DEFAULT | Features.MIXINS });
    check("nesting selector outside of a rule, escapes and errors", scopes);
    check("specificity of :is()", specificity, {
        features: Features.DEFAULT | Features.EXPAND_NESTING_RULES,
    });
    check("important flag and malformed strings", values);
}
