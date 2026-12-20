/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { Features, EnumAstNodeStatus, EnumToken } from '../types.js';
import { pseudoAliasMap, funcLike, regMatchLinearGradient, regMatchRadialGradient } from '../../syntax/constants.js';
import { legacyFlexboxValues } from '../../syntax/syntax.js';
import { splitRule } from '../minify.js';
import { renderValue } from '../../printer/render.js';
import { TokenField } from '../arena.js';
import { FeatureWalkMode } from './type.js';
import { ValidationSyntaxGroupEnum } from '../../validation/parser/typedef.js';
import { getParsedSyntax, getSyntaxConfig } from '../../validation/config.js';
import { isValidDeclarationValue } from '../../validation/match.js';
import { splitTokenList } from '../../validation/utils/list.js';
import { equalsIgnoreCase } from '../../parser/utils/text.js';
import { toDegrees } from '../../parser/utils/angle.js';
import { ValueWalker } from '../walk.js';

/**
 * the syntaxes used to validate the unprefixed selectors
 */
const config = getSyntaxConfig();
/**
 * replace the vendor prefixed pseudo classes and pseudo elements of a selector with their standard name
 */
function replacePseudo(tokens) {
    return tokens.map((raw) => raw.map((r) => {
        if (r.includes("(")) {
            const index = r.indexOf("(");
            const name = r.slice(0, index) + "()";
            if (name in pseudoAliasMap) {
                return pseudoAliasMap[name] + r.slice(index);
            }
            return r;
        }
        return r in pseudoAliasMap && pseudoAliasMap[r] in config[ValidationSyntaxGroupEnum.Selectors]
            ? pseudoAliasMap[r]
            : r;
    }));
}
/**
 * replace the vendor prefixed names of the values with their standard name. returns true when a token is modified
 */
function replaceAstNodes(arena, tokens) {
    let result = false;
    // inlined: arena.walkValues(tokens)
    for (const value of new ValueWalker(arena, tokens)) {
        const typ = arena.dataTypes[value];
        if (typ === EnumToken.MediaQueryConditionTokenType) {
            const token = arena
                .fieldTokens(value, TokenField.L)
                .find((t) => arena.dataTypes[t] === EnumToken.IdenTokenType);
            if (token != null) {
                let val = arena.resolveString(arena.stringValue[token]);
                if (val in pseudoAliasMap) {
                    val = pseudoAliasMap[val];
                    // inlined: arena.setStr(token, val)
                    arena.stringValue[token] = arena.internString(val);
                    const r = arena.fieldTokens(value, TokenField.R);
                    if ((equalsIgnoreCase(val, "min-resolution") || equalsIgnoreCase(val, "max-resolution")) &&
                        r.length > 0 &&
                        arena.dataTypes[r[0]] === EnumToken.NumberTokenType) {
                        arena.dataTypes[r[0]] = EnumToken.ResolutionTokenType;
                        // inlined: arena.setUnitString(r[0], "x")
                        arena.unit[r[0]] = arena.internString("x");
                        result = true;
                    }
                    let isMin = val.startsWith("min-");
                    let isMax = val.startsWith("max-");
                    if (isMin || isMax) {
                        // inlined: arena.setStr(token, val.slice(4))
                        arena.stringValue[token] = arena.internString(val.slice(4));
                        arena.dataTypes[arena.field(value, TokenField.Op)] = isMax
                            ? EnumToken.LteTokenType
                            : EnumToken.GteTokenType;
                    }
                }
            }
        }
        else if (typ === EnumToken.IdenTokenType ||
            typ === EnumToken.PseudoClassFuncTokenType ||
            typ === EnumToken.PseudoClassTokenType ||
            typ === EnumToken.PseudoElementTokenType) {
            let key = arena.resolveString(arena.stringValue[value]) +
                (typ === EnumToken.PseudoClassFuncTokenType ? "()" : "");
            if (key in pseudoAliasMap) {
                const isPseudClass = pseudoAliasMap[key].startsWith("::");
                // inlined: arena.setStr(value, pseudoAliasMap[key])
                arena.stringValue[value] = arena.internString(pseudoAliasMap[key]);
                if (isPseudClass && typ === EnumToken.PseudoElementTokenType) {
                    arena.dataTypes[value] = EnumToken.PseudoClassTokenType;
                }
                result = true;
            }
        }
    }
    // remove duplicate tokens
    if (tokens.find((t) => arena.dataTypes[t] === EnumToken.CommaTokenType) != null) {
        const set = new Set();
        const split = splitTokenList(arena, tokens, [EnumToken.CommaTokenType]);
        tokens.length = 0;
        for (const token of split.reduce((acc, curr) => {
            const str = curr.reduce((acc, curr) => acc + renderValue(arena, curr), "");
            if (set.has(str)) {
                return acc;
            }
            set.add(str);
            if (acc.length > 0) {
                acc.push(arena.createToken(EnumToken.CommaTokenType));
            }
            return acc.concat(curr);
        }, [])) {
            tokens.push(token);
        }
    }
    return result;
}
/**
 * `-ms-grid-column-span: 2` is the number of columns, `grid-column-end: 2` is a line: the value is `span 2`.
 * the css-wide keywords are kept
 * @param arena
 * @param node
 */
function spanValue(arena, node) {
    const tokens = arena.tokens(node);
    if (tokens.length === 0 ||
        tokens.some((t) => arena.dataTypes[t] === EnumToken.IdenTokenType)) {
        return;
    }
    arena.setTokenList(node, [
        arena.createToken(EnumToken.IdenTokenType, "span"),
        arena.createToken(EnumToken.WhitespaceTokenType),
        ...tokens,
    ]);
}
/**
 * a vendor prefixed name: `-webkit-box`. `-apple-system` is the name of a font, `-foo-bar` a custom identifier
 */
const vendorPrefix = /^-(?:webkit|moz|ms|o|khtml)-(.+)$/i;
/**
 * the properties whose value contains names that are not keywords: `animation: -webkit-foo 1s` is the name of a
 * `@keyframes` rule
 */
const customNames = new Set(["animation", "animation-name", "font", "font-family"]);
/**
 * the shorthands that set the standard properties of the 2009 flexbox syntax
 */
const flexboxShorthands = {
    "align-items": "place-items",
    "justify-content": "place-content",
    "flex-direction": "flex-flow",
    "flex-grow": "flex",
};
/**
 * the keyword of a declaration, lower case. null when the value is not a single keyword, `!important` excluded
 * @param arena
 * @param node
 */
function singleKeyword(arena, node) {
    const token = arena.firstToken[node];
    const next = token === 0 ? 0 : arena.nextSibling[token];
    return token !== 0 &&
        arena.dataTypes[token] === EnumToken.IdenTokenType &&
        (next === 0 || arena.dataTypes[next] === EnumToken.ImportantTokenType)
        ? arena.resolveString(arena.lowerStringId(arena.stringValue[token]))
        : null;
}
/**
 * true if a declaration of a property precedes the declaration
 * @param arena
 * @param node
 * @param name
 */
function hasPrevious(arena, node, name) {
    for (let sibling = arena.previousSibling[node]; sibling !== 0; sibling = arena.previousSibling[sibling]) {
        if (arena.dataTypes[sibling] === EnumToken.DeclarationNodeType &&
            arena.stringEquals(arena.name[sibling], name)) {
            return true;
        }
    }
    return false;
}
/**
 * remove the vendor prefixes, see {@link Features.REMOVE_PREFIXES}
 */
class ComputePrefixFeature {
    /**
     * the declarations that keep their vendor prefix, see {@link legacyFlexbox}
     */
    kept = new Set();
    /**
     * the features run in ascending order
     */
    get ordering() {
        return 0;
    }
    /**
     * when the feature runs: before or after the children of the node are minified
     */
    get processMode() {
        return FeatureWalkMode.Pre;
    }
    /**
     * add the feature to the list when it is enabled by the options
     */
    static register(options) {
        // the deprecated option is read when the ast is minified directly
        if ((options.features ?? Features.DEFAULT) & Features.REMOVE_PREFIXES) {
            // @ts-ignore
            options.featureList.push(new ComputePrefixFeature(options));
        }
    }
    /**
     * apply the feature to a node
     *
     * @param arena
     * @param node
     * @param options
     */
    run(arena, node, options) {
        if (arena.flags[node] &
            (EnumAstNodeStatus.Disallowed | EnumAstNodeStatus.Invalid | EnumAstNodeStatus.Malformed)) {
            return null;
        }
        const typ = arena.dataTypes[node];
        if (typ === EnumToken.RuleNodeType || typ === EnumToken.AtRuleNodeType) {
            this.legacyFlexbox(arena, node);
        }
        if (typ === EnumToken.RuleNodeType) {
            // inlined: arena.setSelector(node, replacePseudo(splitRule(arena.resolveString(arena.name[node]))).reduce((acc, curr, index) => acc + (index > 0 ? "," : "") + curr.join(""), ""))
            arena.name[node] = arena.internString(replacePseudo(splitRule(arena.resolveString(arena.name[node]))).reduce((acc, curr, index) => acc + (index > 0 ? "," : "") + curr.join(""), ""));
            if (arena.firstToken[node] !== 0) {
                const tokens = arena.tokens(node);
                replaceAstNodes(arena, tokens);
                arena.setTokenList(node, tokens);
            }
        }
        else if (typ === EnumToken.DeclarationNodeType) {
            if (this.kept.delete(node)) {
                return node;
            }
            const name = arena.resolveString(arena.name[node]);
            if (name.charAt(0) === "-") {
                const match = name.match(/^-([^-]+)-(.+)$/);
                if (match != null) {
                    let nam = name in pseudoAliasMap && pseudoAliasMap[name] in config.declarations
                        ? pseudoAliasMap[name]
                        : match[2];
                    // `-ms-grid-row: 1` is `grid-row: 1`, unless it follows the number of rows: the shorthand would reset it
                    if ((name === "-ms-grid-row" || name === "-ms-grid-column") &&
                        !hasPrevious(arena, node, nam.replace("start", "end"))) {
                        nam = match[2];
                    }
                    if (nam in config.declarations) {
                        arena.name[node] = arena.internString(nam);
                        if (name === "-ms-grid-row-span" || name === "-ms-grid-column-span") {
                            spanValue(arena, node);
                        }
                    }
                }
            }
            const property = arena.resolveString(arena.lowerStringId(arena.name[node]));
            const keywords = !customNames.has(property);
            let hasPrefix = false;
            // inlined: arena.walkValues(node)
            for (const value of new ValueWalker(arena, node)) {
                const typ = arena.dataTypes[value];
                const isFunction = typ !== EnumToken.ParensTokenType && funcLike.includes(typ);
                if (!isFunction && (typ !== EnumToken.IdenTokenType || !keywords)) {
                    continue;
                }
                const val = arena.resolveString(arena.stringValue[value]);
                if (vendorPrefix.test(val)) {
                    if (val.endsWith("-gradient")) {
                        if (regMatchLinearGradient.test(val)) {
                            this.webkitLinearToLinearGradient(arena, value);
                        }
                        else if (regMatchRadialGradient.test(val)) {
                            this.webkitRadialToRadialGradient(arena, value);
                        }
                        else if (equalsIgnoreCase(val, "-webkit-gradient")) {
                            this.webkitGradientToGradient(arena, value);
                        }
                        // not supported yet
                        break;
                    }
                    hasPrefix = true;
                    break;
                }
            }
            if (hasPrefix) {
                const changes = [];
                // inlined: arena.walkValues(node)
                for (const value of new ValueWalker(arena, node)) {
                    const isFunction = funcLike.includes(arena.dataTypes[value]);
                    if (isFunction || (keywords && arena.dataTypes[value] === EnumToken.IdenTokenType)) {
                        const val = arena.resolveString(arena.stringValue[value]);
                        const match = val.match(vendorPrefix);
                        if (match != null) {
                            const name = pseudoAliasMap[val.toLowerCase() + (isFunction ? "()" : "")] ?? match[1];
                            changes.push([value, arena.stringValue[value], arena.dataTypes[value]]);
                            // `-webkit-calc()` is tokenized as an unknown function
                            if (isFunction && equalsIgnoreCase(name, "calc")) {
                                arena.dataTypes[value] = EnumToken.MathFunctionTokenType;
                            }
                            // inlined: arena.setStr(value, …)
                            arena.stringValue[value] = arena.internString(name);
                        }
                    }
                }
                // a value that has no standard equivalent keeps its prefix: `-webkit-baseline-middle`
                const syntax = getParsedSyntax(ValidationSyntaxGroupEnum.Declarations, property);
                if (syntax != null && !isValidDeclarationValue(arena, syntax, node, options)) {
                    for (const [value, id, type] of changes) {
                        arena.stringValue[value] = id;
                        arena.dataTypes[value] = type;
                    }
                }
            }
        }
        else if (typ === EnumToken.AtRuleNodeType || typ === EnumToken.KeyframesAtRuleNodeType) {
            const name = arena.resolveString(arena.name[node]);
            if (name.startsWith("-")) {
                const match = name.match(/^-([^-]+)-(.+)$/);
                if (match != null && "@" + match[2] in config.atRules) {
                    arena.name[node] = arena.internString(match[2]);
                }
            }
            if (typ === EnumToken.AtRuleNodeType && arena.stringValue[node] !== 0) {
                const tokens = arena.tokens(node);
                const result = replaceAstNodes(arena, tokens);
                arena.setTokenList(node, tokens);
                if (result) {
                    arena.stringValue[node] = arena.internString(tokens.reduce((acc, curr) => acc + renderValue(arena, curr), ""));
                }
            }
        }
        return node;
    }
    /**
     * rename the properties of the 2009 flexbox syntax in a rule: `-webkit-box-pack: justify` is
     * `justify-content: space-between`. a property is dropped when the rule contains the standard property.
     * `-webkit-box-orient` and `-webkit-box-direction` are a single `flex-direction`
     * @param arena
     * @param rule
     */
    legacyFlexbox(arena, rule) {
        const legacy = [];
        const names = new Map();
        for (let child = arena.firstChild[rule]; child !== 0; child = arena.nextSibling[child]) {
            if (arena.dataTypes[child] !== EnumToken.DeclarationNodeType ||
                arena.flags[child] &
                    (EnumAstNodeStatus.Disallowed | EnumAstNodeStatus.Invalid | EnumAstNodeStatus.Malformed)) {
                continue;
            }
            const name = arena.resolveString(arena.lowerStringId(arena.name[child]));
            names.set(name, child);
            if (/^-(?:webkit|moz)-box-/.test(name) && legacyFlexboxValues.has(name.replace(vendorPrefix, "$1"))) {
                legacy.push(child);
            }
        }
        for (const node of legacy) {
            const name = arena.resolveString(arena.lowerStringId(arena.name[node]));
            const property = name.replace(vendorPrefix, "$1");
            const standard = pseudoAliasMap[name];
            if (names.has(standard) || names.has(flexboxShorthands[standard])) {
                arena.detach(node);
                continue;
            }
            const token = arena.firstToken[node];
            const keyword = singleKeyword(arena, node);
            let value = keyword === null ? null : (legacyFlexboxValues.get(property).get(keyword) ?? null);
            if (standard === "flex-direction") {
                const prefix = name.slice(0, name.indexOf("box-"));
                const orient = names.get(prefix + "box-orient");
                const direction = names.get(prefix + "box-direction");
                if (orient !== undefined) {
                    value = legacyFlexboxValues.get("box-orient").get(singleKeyword(arena, orient) ?? "") ?? null;
                    if (value !== null && direction !== undefined && singleKeyword(arena, direction) === "reverse") {
                        value += "-reverse";
                    }
                }
                // not a known keyword: `-webkit-box-orient: var(--a)` is not a flex-direction
                if (value === null) {
                    this.kept.add(node);
                    continue;
                }
            }
            if (value !== null) {
                arena.stringValue[token] = arena.internString(value);
            }
            else if (property === "box-ordinal-group") {
                // the first group is 1, the initial order is 0
                if (arena.dataTypes[token] !== EnumToken.NumberTokenType) {
                    this.kept.add(node);
                    continue;
                }
                arena.numericValue[token]--;
            }
            arena.name[node] = arena.internString(standard);
            names.set(standard, node);
        }
    }
    /**
     * Convert -webkit-linear-gradient to linear-gradient syntax
     * @returns
     * @param arena
     * @param token
     */
    webkitLinearToLinearGradient(arena, token) {
        let i;
        let k;
        let to;
        let val;
        let key;
        const tokens = arena.tokens(token);
        // conversion rules
        // translation:
        // - left -> to right
        // - right -> to left
        // - top -> to bottom
        // - top right -> to bottom left
        // - top left -> to bottom right
        // - bottom -> to top
        // - bottom right -> to top left
        // - bottom left -> to top right
        // https://drafts.csswg.org/css-images-3/#linear-gradients
        // final angle:
        // - to top -> 0deg
        // - to right -> 90deg
        // - to bottom -> 180deg
        // - to left -> 270deg
        for (i = 0; i < tokens.length; i++) {
            if (arena.dataTypes[tokens[i]] === EnumToken.AngleTokenType ||
                (arena.dataTypes[tokens[i]] === EnumToken.NumberTokenType && arena.numericValue[tokens[i]] === 0)) {
                arena.numericValue[tokens[i]] =
                    (90 -
                        (arena.dataTypes[tokens[i]] === EnumToken.NumberTokenType
                            ? arena.numericValue[tokens[i]]
                            : arena.numericValue[toDegrees(arena, tokens[i])])) %
                        360;
            }
            else if (arena.dataTypes[tokens[i]] === EnumToken.IdenTokenType) {
                key = arena.resolveString(arena.lowerStringId(arena.stringValue[tokens[i]]));
                switch (key) {
                    case "right":
                    case "left":
                        tokens.splice(i, 1, arena.createToken(EnumToken.IdenTokenType, "to"), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, key === "right" ? "left" : "right"));
                        i += 2;
                        break;
                    case "top":
                    case "bottom":
                        k = i + 1;
                        to = key === "top" ? "bottom" : "top";
                        while (k < tokens.length &&
                            (arena.dataTypes[tokens[k]] === EnumToken.WhitespaceTokenType ||
                                arena.dataTypes[tokens[k]] === EnumToken.CommentTokenType)) {
                            k++;
                        }
                        if (arena.dataTypes[tokens[k]] === EnumToken.IdenTokenType) {
                            val = "";
                            if (equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[k]]), "left")) {
                                val = "right";
                            }
                            if (equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[k]]), "right")) {
                                val = "left";
                            }
                            if (val !== "") {
                                tokens.splice(i, k - i + 1, arena.createToken(EnumToken.IdenTokenType, "to"), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, to), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, val));
                                i += 4;
                                break;
                            }
                        }
                        tokens.splice(i, 1, arena.createToken(EnumToken.IdenTokenType, "to"), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, to));
                        i += 2;
                        break;
                }
            }
        }
        // inlined: arena.setStr(token, equalsIgnoreCase(arena.resolveString(arena.stringValue[token]), "-webkit-repeating-linear-gradient") ? "repeating-linear-gradient" : "linear-gradient")
        arena.stringValue[token] = arena.internString(equalsIgnoreCase(arena.resolveString(arena.stringValue[token]), "-webkit-repeating-linear-gradient")
            ? "repeating-linear-gradient"
            : "linear-gradient");
        arena.setTokenList(token, tokens);
    }
    /**
     * Convert -webkit-gradient(linear) to linear-gradient or linear-gradient syntax
     * @param arena
     * @param token
     * @returns
     */
    webkitGradientToGradient(arena, token) {
        let i = 0;
        let k;
        let key = "";
        let commaCount;
        let type = "";
        let tokens = arena.tokens(token);
        // linear or radial
        if (equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "linear")) {
            type = "linear-gradient";
            i++;
        }
        tokens.splice(0, i + 1);
        commaCount = 0;
        for (i = 0; i < tokens.length; i++) {
            if (arena.dataTypes[tokens[i]] === EnumToken.CommaTokenType) {
                commaCount++;
                if (commaCount > 1) {
                    break;
                }
            }
            if (arena.dataTypes[tokens[i]] === EnumToken.IdenTokenType) {
                key += (key.length > 0 ? " " : "") + arena.resolveString(arena.stringValue[tokens[i]]);
            }
        }
        // mapping keywords
        // left top → left bottom	to bottom
        // left bottom → left top	to top
        // left top → right top	to right
        // right top → left top	to left
        // left top → right bottom	to bottom right
        // right top → left bottom	to bottom left
        // left bottom → right top	to top right
        // right bottom → left top	to top left
        const replacements = [];
        if (key === "left top left bottom") {
            replacements.push(arena.createToken(EnumToken.IdenTokenType, "to"), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, "bottom"));
        }
        else if (key === "left bottom left top") {
            replacements.push(arena.createToken(EnumToken.IdenTokenType, "to"), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, "top"));
        }
        else if (key === "left top right top") {
            replacements.push(arena.createToken(EnumToken.IdenTokenType, "to"), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, "right"));
        }
        else if (key === "right top left top") {
            replacements.push(arena.createToken(EnumToken.IdenTokenType, "to"), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, "left"));
        }
        else if (key === "left top right bottom") {
            replacements.push(arena.createToken(EnumToken.IdenTokenType, "to"), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, "bottom"), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, "right"));
        }
        else if (key === "right top left bottom") {
            replacements.push(arena.createToken(EnumToken.IdenTokenType, "to"), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, "bottom"), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, "left"));
        }
        else if (key === "left bottom right top") {
            replacements.push(arena.createToken(EnumToken.IdenTokenType, "to"), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, "top"), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, "right"));
        }
        else if (key === "right bottom left top") {
            replacements.push(arena.createToken(EnumToken.IdenTokenType, "to"), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, "top"), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, "left"));
        }
        // the direction is not known, or the gradient is radial: the gradient is not converted
        if (type === "" || replacements.length === 0) {
            return;
        }
        tokens.splice(0, i, ...replacements);
        let checkStop = true;
        let checkStopIndex = replacements.length + 1;
        let colorStop = [];
        for (i = replacements.length + 1; i < tokens.length; i++) {
            if (arena.dataTypes[tokens[i]] === EnumToken.CommaTokenType && checkStop) {
                checkStopIndex = i;
                continue;
            }
            if (arena.dataTypes[tokens[i]] === EnumToken.FunctionTokenType) {
                if (equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "to")) {
                    colorStop.push(tokens[checkStopIndex]);
                    for (const token of arena.tokens(tokens[i])) {
                        colorStop.push(token);
                    }
                    tokens.splice(checkStopIndex, i - checkStopIndex + 1);
                    i = checkStopIndex;
                    checkStop = false;
                }
                else if (equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "from")) {
                    k = arena.tokens(tokens[i]).length + 1;
                    tokens.splice(i, 1, ...arena.tokens(tokens[i]), arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.PercentageTokenType, 0));
                    i += k;
                }
                else if (equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "color-stop")) {
                    k = arena.tokens(tokens[i]).length - 1;
                    tokens.splice(i, 1, ...arena
                        .tokens(tokens[i])
                        .reverse()
                        .map((t) => arena.dataTypes[t] === EnumToken.CommaTokenType
                        ? arena.createToken(EnumToken.WhitespaceTokenType)
                        : arena.dataTypes[t] === EnumToken.NumberTokenType
                            ? arena.createToken(EnumToken.PercentageTokenType, arena.numericValue[t] * 100)
                            : t));
                    i += k;
                }
            }
        }
        if (colorStop.length > 0) {
            for (const t of colorStop) {
                tokens.push(t);
            }
        }
        if (type !== "") {
            // inlined: arena.setStr(token, type)
            arena.stringValue[token] = arena.internString(type);
            arena.setTokenList(token, tokens);
        }
    }
    /**
     * Convert -webkit-radial-gradient to radial-gradient syntax
     * @returns
     * @param arena
     * @param token
     */
    webkitRadialToRadialGradient(arena, token) {
        let i = 0;
        const tokens = arena.tokens(token);
        while (i < tokens.length &&
            (arena.dataTypes[tokens[i]] === EnumToken.WhitespaceTokenType ||
                arena.dataTypes[tokens[i]] === EnumToken.CommentTokenType)) {
            i++;
        }
        const positions = [];
        const form = [];
        const size = [];
        const colorStops = [];
        if (arena.dataTypes[tokens[i]] === EnumToken.PercentageTokenType ||
            (arena.dataTypes[tokens[i]] === EnumToken.NumberTokenType && 0 === arena.numericValue[tokens[i]]) ||
            (arena.dataTypes[tokens[i]] === EnumToken.IdenTokenType &&
                (equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "center") ||
                    equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "top") ||
                    equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "bottom") ||
                    equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "left") ||
                    equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "right")))) {
            do {
                positions.push(tokens[i]);
                i++;
            } while (arena.dataTypes[tokens[i]] !== EnumToken.CommaTokenType);
            if (arena.dataTypes[tokens[i]] === EnumToken.CommaTokenType) {
                i++;
            }
        }
        if (arena.dataTypes[tokens[i]] === EnumToken.IdenTokenType) {
            if (equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "closest-side") ||
                equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "closest-corner") ||
                equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "farthest-side") ||
                equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "farthest-corner")) {
                size.push(tokens[i++]);
            }
            else if (equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "circle") ||
                equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "ellipse")) {
                form.push(tokens[i++]);
            }
            while (arena.dataTypes[tokens[i]] === EnumToken.WhitespaceTokenType ||
                arena.dataTypes[tokens[i]] === EnumToken.CommentTokenType) {
                i++;
            }
            if (arena.dataTypes[tokens[i]] === EnumToken.CommaTokenType) {
                i++;
            }
        }
        if (arena.dataTypes[tokens[i]] === EnumToken.IdenTokenType) {
            if (equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "closest-side") ||
                equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "closest-corner") ||
                equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "farthest-side") ||
                equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "farthest-corner")) {
                size.push(tokens[i++]);
            }
            else if (equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "circle") ||
                equalsIgnoreCase(arena.resolveString(arena.stringValue[tokens[i]]), "ellipse")) {
                form.push(tokens[i++]);
            }
            while (arena.dataTypes[tokens[i]] === EnumToken.WhitespaceTokenType ||
                arena.dataTypes[tokens[i]] === EnumToken.CommentTokenType) {
                i++;
            }
            if (arena.dataTypes[tokens[i]] === EnumToken.CommaTokenType) {
                i++;
            }
        }
        for (let m = i; m < tokens.length; m++) {
            colorStops.push(tokens[m]);
        }
        tokens.length = 0;
        if (form.length > 0 || size.length > 0) {
            if (form.length === 0) {
                form.push(arena.createToken(EnumToken.IdenTokenType, "ellipse"));
            }
            if (size.length > 0) {
                form.push(arena.createToken(EnumToken.WhitespaceTokenType));
                for (const token of size) {
                    form.push(token);
                }
            }
            if (positions.length > 0) {
                form.push(arena.createToken(EnumToken.WhitespaceTokenType), arena.createToken(EnumToken.IdenTokenType, "at"), arena.createToken(EnumToken.WhitespaceTokenType));
                for (const position of positions) {
                    form.push(position);
                }
            }
            for (const token of form) {
                tokens.push(token);
            }
            tokens.push(arena.createToken(EnumToken.CommaTokenType));
        }
        // inlined: arena.setStr(token, equalsIgnoreCase(arena.resolveString(arena.stringValue[token]), "-webkit-repeating-radial-gradient") ? "repeating-radial-gradient" : "radial-gradient")
        arena.stringValue[token] = arena.internString(equalsIgnoreCase(arena.resolveString(arena.stringValue[token]), "-webkit-repeating-radial-gradient")
            ? "repeating-radial-gradient"
            : "radial-gradient");
        for (const colorStop of colorStops) {
            tokens.push(colorStop);
        }
        arena.setTokenList(token, tokens);
        return tokens;
    }
}

export { ComputePrefixFeature };
