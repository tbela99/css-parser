/**
 * differential test of the shorthands whose values are lists or positional: background, transition, animation, font,
 * container, grid-area, grid-row and grid-column. random declarations are minified, the values of the longhands set
 * by the input and by the output are compared with a reference cascade. the minified declarations are valid
 */
export function run(describe, expect, it, transform) {
    const BACKGROUND = [
        "background-image",
        "background-position",
        "background-size",
        "background-repeat",
        "background-attachment",
        "background-origin",
        "background-clip",
        "background-color",
    ];
    const TRANSITION = [
        "transition-property",
        "transition-duration",
        "transition-timing-function",
        "transition-delay",
        "transition-behavior",
    ];
    const ANIMATION = [
        "animation-name",
        "animation-duration",
        "animation-timing-function",
        "animation-delay",
        "animation-iteration-count",
        "animation-direction",
        "animation-fill-mode",
        "animation-play-state",
        "animation-timeline",
    ];
    const FONT = ["font-style", "font-variant", "font-weight", "font-width", "font-size", "line-height", "font-family"];
    const CONTAINER = ["container-name", "container-type"];
    const GRID = ["grid-row-start", "grid-column-start", "grid-row-end", "grid-column-end"];
    const longhands = [...BACKGROUND, ...TRANSITION, ...ANIMATION, ...FONT, ...CONTAINER, ...GRID, "color"];

    // the longhands of a list, and the longhand that sets the number of items (coordinated value lists)
    const lists = [
        [BACKGROUND.slice(0, 7), "background-image"],
        [TRANSITION, "transition-property"],
        [ANIMATION, "animation-name"],
    ];

    const initialValues = {
        "background-image": "none",
        "background-position": "0% 0%",
        "background-size": "auto auto",
        "background-repeat": "repeat repeat",
        "background-attachment": "scroll",
        "background-origin": "padding-box",
        "background-clip": "border-box",
        "background-color": "transparent",
        "transition-property": "all",
        "transition-duration": "0s",
        "transition-timing-function": "ease",
        "transition-delay": "0s",
        "transition-behavior": "normal",
        "animation-name": "none",
        "animation-duration": "0s",
        "animation-timing-function": "ease",
        "animation-delay": "0s",
        "animation-iteration-count": "1",
        "animation-direction": "normal",
        "animation-fill-mode": "none",
        "animation-play-state": "running",
        "animation-timeline": "auto",
        "font-style": "normal",
        "font-variant": "normal",
        "font-weight": "400",
        "font-width": "100%",
        "line-height": "normal",
        "container-name": "none",
        "container-type": "normal",
        "grid-row-start": "auto",
        "grid-column-start": "auto",
        "grid-row-end": "auto",
        "grid-column-end": "auto",
    };

    const colors = {
        red: "red",
        "#f00": "red",
        "#ff0000": "red",
        blue: "blue",
        "#00f": "blue",
        "#0000ff": "blue",
        transparent: "transparent",
        "#0000": "transparent",
        "#00000000": "transparent",
        currentcolor: "currentcolor",
    };

    /**
     * the components of a value: the functions are kept together, `/` and `,` are components
     */
    function split(value) {
        const result = [];
        let depth = 0;
        let quote = null;
        let current = "";
        const flush = () => {
            if (current !== "") {
                result.push(current);
            }

            current = "";
        };

        for (const char of value) {
            if (quote !== null) {
                current += char;

                if (char === quote) {
                    quote = null;
                }

                continue;
            }

            if (char === '"' || char === "'") {
                quote = char;
                current += char;
                continue;
            }

            if (depth === 0 && (char === "/" || char === ",")) {
                flush();
                result.push(char);
                continue;
            }

            if (depth === 0 && /\s/.test(char)) {
                flush();
                continue;
            }

            current += char;

            if (char === "(") {
                depth++;
            } else if (char === ")" && --depth === 0) {
                flush();
            }
        }

        flush();
        return result;
    }

    /**
     * the items of a list
     */
    function items(tokens) {
        const result = [[]];

        for (const token of tokens) {
            if (token === ",") {
                result.push([]);
            } else {
                result[result.length - 1].push(token);
            }
        }

        return result;
    }

    const isLengthPercentage = (token) => /^-?[0-9.]+(px|em|%)?$/.test(token);
    const number = (token) => String(parseFloat(token));
    const lengthPercentage = (token) => (parseFloat(token) === 0 && !token.endsWith("%") ? "0" : number(token) + token.replace(/^-?[0-9.]+/, ""));

    // background

    const positionKeywords = { left: "0%", center: "50%", right: "100%", top: "0%", bottom: "100%" };

    /**
     * a position: `x y`, the keywords are percentages, a zero is 0%
     */
    function position(tokens) {
        const value = (token) => positionKeywords[token] ?? (parseFloat(token) === 0 ? "0%" : lengthPercentage(token));

        if (tokens.length === 1) {
            const [token] = tokens;

            return token === "top" || token === "bottom" ? `50% ${value(token)}` : `${value(token)} 50%`;
        }

        if (tokens.length === 2) {
            let [a, b] = tokens;

            if (a === "top" || a === "bottom" || b === "left" || b === "right") {
                [a, b] = [b, a];
            }

            return `${value(a)} ${value(b)}`;
        }

        // three values are not generated: the value is not normalized
        if (tokens.length !== 4) {
            return tokens.join(" ");
        }

        // four values: `right 10px bottom 5px`
        let pairs = [tokens.slice(0, 2), tokens.slice(2, 4)];

        if (pairs[0][0] === "top" || pairs[0][0] === "bottom") {
            pairs = [pairs[1], pairs[0]];
        }

        return pairs
            .map(([edge, offset]) =>
                edge === "left" || edge === "top"
                    ? value(offset)
                    : offset.endsWith("%")
                      ? `${100 - parseFloat(offset)}%`
                      : `${edge} ${lengthPercentage(offset)}`,
            )
            .join(" ");
    }

    function size(tokens) {
        if (tokens.length === 1 && (tokens[0] === "cover" || tokens[0] === "contain")) {
            return tokens[0];
        }

        const [a, b = "auto"] = tokens.map((token) => (token === "auto" ? token : lengthPercentage(token)));

        return `${a} ${b}`;
    }

    function repeat(tokens) {
        if (tokens[0] === "repeat-x") {
            return "repeat no-repeat";
        }

        if (tokens[0] === "repeat-y") {
            return "no-repeat repeat";
        }

        return `${tokens[0]} ${tokens[1] ?? tokens[0]}`;
    }

    const repeats = ["repeat-x", "repeat-y", "repeat", "space", "round", "no-repeat"];
    const boxes = ["border-box", "padding-box", "content-box"];

    /**
     * the longhands of a layer of background
     */
    function layer(tokens) {
        const result = {
            "background-image": "none",
            "background-position": "0% 0%",
            "background-size": "auto auto",
            "background-repeat": "repeat repeat",
            "background-attachment": "scroll",
            "background-origin": "padding-box",
            "background-clip": "border-box",
            "background-color": "transparent",
        };
        const positions = [];
        const sizes = [];
        const repeatValues = [];
        const boxValues = [];
        let slash = false;

        for (const token of tokens) {
            if (token === "/") {
                slash = true;
            } else if (token === "none" || token.includes("(")) {
                result["background-image"] = token;
            } else if (slash && sizes.length < 2 && (isLengthPercentage(token) || ["auto", "cover", "contain"].includes(token))) {
                sizes.push(token);
            } else if (token in positionKeywords || isLengthPercentage(token)) {
                slash = false;
                positions.push(token);
            } else if (repeats.includes(token)) {
                repeatValues.push(token);
            } else if (["scroll", "fixed", "local"].includes(token)) {
                result["background-attachment"] = token;
            } else if (boxes.includes(token)) {
                boxValues.push(token);
            } else {
                result["background-color"] = colors[token.toLowerCase()] ?? token;
            }
        }

        if (positions.length > 0) {
            result["background-position"] = position(positions);
        }

        if (sizes.length > 0) {
            result["background-size"] = size(sizes);
        }

        if (repeatValues.length > 0) {
            result["background-repeat"] = repeat(repeatValues);
        }

        if (boxValues.length > 0) {
            result["background-origin"] = boxValues[0];
            result["background-clip"] = boxValues[1] ?? boxValues[0];
        }

        return result;
    }

    function background(value) {
        const layers = items(split(value)).map(layer);
        const result = {};

        for (const longhand of BACKGROUND.slice(0, 7)) {
            result[longhand] = layers.map((layer) => layer[longhand]).join(", ");
        }

        result["background-color"] = layers[layers.length - 1]["background-color"];
        return result;
    }

    function backgroundLonghand(name, value) {
        const list = items(split(value));

        switch (name) {
            case "background-position":
                return list.map(position).join(", ");
            case "background-size":
                return list.map(size).join(", ");
            case "background-repeat":
                return list.map(repeat).join(", ");
            case "background-color":
                return colors[value.toLowerCase()] ?? value;
        }

        return list.map((item) => item.join(" ")).join(", ");
    }

    // transition, animation

    const time = (token) => `${parseFloat(token) * (token.endsWith("ms") ? 0.001 : 1)}s`;
    const isTime = (token) => /^-?[0-9.]+m?s$/.test(token);
    const easings = {
        ease: "ease",
        "cubic-bezier(.25,.1,.25,1)": "ease",
        linear: "linear",
        "cubic-bezier(0,0,1,1)": "linear",
        "ease-in": "ease-in",
        "cubic-bezier(.42,0,1,1)": "ease-in",
        "ease-out": "ease-out",
        "cubic-bezier(0,0,.58,1)": "ease-out",
        "ease-in-out": "ease-in-out",
        "cubic-bezier(.42,0,.58,1)": "ease-in-out",
        "step-start": "steps(1,start)",
        "steps(1,start)": "steps(1,start)",
        "steps(1,jump-start)": "steps(1,start)",
        "step-end": "steps(1,end)",
        "steps(1)": "steps(1,end)",
        "steps(1,end)": "steps(1,end)",
        "steps(2)": "steps(2,end)",
    };
    const easing = (token) => easings[token.replace(/\s+/g, "").replace(/0\./g, ".")] ?? token;
    const isEasing = (token) => token.replace(/\s+/g, "").replace(/0\./g, ".") in easings;

    function transitionItem(tokens) {
        const result = {
            "transition-property": "all",
            "transition-duration": "0s",
            "transition-timing-function": "ease",
            "transition-delay": "0s",
            "transition-behavior": "normal",
        };
        let times = 0;

        for (const token of tokens) {
            if (isTime(token)) {
                result[times++ === 0 ? "transition-duration" : "transition-delay"] = time(token);
            } else if (isEasing(token)) {
                result["transition-timing-function"] = easing(token);
            } else if (token === "normal" || token === "allow-discrete") {
                result["transition-behavior"] = token;
            } else {
                result["transition-property"] = token;
            }
        }

        return result;
    }

    const directions = ["normal", "reverse", "alternate", "alternate-reverse"];
    const fillModes = ["none", "forwards", "backwards", "both"];
    const playStates = ["running", "paused"];

    function animationItem(tokens) {
        const result = {
            "animation-name": "none",
            "animation-duration": "0s",
            "animation-timing-function": "ease",
            "animation-delay": "0s",
            "animation-iteration-count": "1",
            "animation-direction": "normal",
            "animation-fill-mode": "none",
            "animation-play-state": "running",
            "animation-timeline": "auto",
        };
        const set = new Set();
        const assign = (property, value) => {
            set.add(property);
            result[property] = value;
        };

        // a keyword is a value of the first property that accepts it and is not set: the name is the last one
        for (const token of tokens) {
            if (isTime(token) || token === "auto") {
                assign(set.has("animation-duration") ? "animation-delay" : "animation-duration", token === "auto" ? "0s" : time(token));
            } else if (isEasing(token) && !set.has("animation-timing-function")) {
                assign("animation-timing-function", easing(token));
            } else if ((token === "infinite" || /^[0-9.]+$/.test(token)) && !set.has("animation-iteration-count")) {
                assign("animation-iteration-count", token === "infinite" ? token : number(token));
            } else if (directions.includes(token) && !set.has("animation-direction")) {
                assign("animation-direction", token);
            } else if (fillModes.includes(token) && !set.has("animation-fill-mode")) {
                assign("animation-fill-mode", token);
            } else if (playStates.includes(token) && !set.has("animation-play-state")) {
                assign("animation-play-state", token);
            } else {
                assign("animation-name", token);
            }
        }

        return result;
    }

    function list(properties, item) {
        return (value) => {
            const values = items(split(value)).map(item);

            return Object.fromEntries(properties.map((property) => [property, values.map((value) => value[property]).join(", ")]));
        };
    }

    function listLonghand(name, value) {
        return items(split(value))
            .map((item) => {
                const token = item.join(" ");

                if (/-(duration|delay)$/.test(name)) {
                    return token === "auto" ? "0s" : time(token);
                }

                if (name.endsWith("-timing-function")) {
                    return easing(token);
                }

                return name === "animation-iteration-count" && token !== "infinite" ? number(token) : token;
            })
            .join(", ");
    }

    // font

    const fontWeights = { normal: "400", bold: "700" };
    const fontWidths = { normal: "100%", condensed: "75%", expanded: "125%", "semi-condensed": "87.5%" };
    const fontSizes = ["small", "medium", "large", "smaller", "larger"];

    function font(value) {
        const tokens = split(value);
        const result = {
            "font-style": "normal",
            "font-variant": "normal",
            "font-weight": "400",
            "font-width": "100%",
            "line-height": "normal",
        };
        let index = 0;

        for (; index < tokens.length; index++) {
            const token = tokens[index];

            if (token === "normal") {
                continue;
            }

            if (token === "italic" || token === "oblique") {
                result["font-style"] = token;
            } else if (token === "small-caps") {
                result["font-variant"] = token;
            } else if (token in fontWeights || /^[0-9]+$/.test(token)) {
                result["font-weight"] = fontWeights[token] ?? token;
            } else if (token in fontWidths) {
                result["font-width"] = fontWidths[token];
            } else {
                break;
            }
        }

        result["font-size"] = tokens[index] === undefined ? undefined : fontLonghand("font-size", tokens[index]);
        index++;

        if (tokens[index] === "/") {
            result["line-height"] = lineHeight(tokens[index + 1]);
            index += 2;
        }

        result["font-family"] = family(tokens.slice(index).join(" "));
        return result;
    }

    const lineHeight = (value) => (value === "normal" ? value : lengthPercentage(value));
    const family = (value) =>
        items(split(value))
            // the quotes of a family name made of identifiers are removed by the minification: `"Segoe UI"` is `Segoe UI`
            .map((item) => item.join(" ").replace(/^(["'])(.*)\1$/, "$2"))
            .join(", ");

    function fontLonghand(name, value) {
        switch (name) {
            case "font-weight":
                return fontWeights[value] ?? value;
            case "font-width":
                return fontWidths[value] ?? value;
            case "font-size":
                return fontSizes.includes(value) ? value : lengthPercentage(value);
            case "line-height":
                return lineHeight(value);
            case "font-family":
                return family(value);
        }

        return value;
    }

    // container, grid

    function container(value) {
        const tokens = split(value);
        const index = tokens.indexOf("/");

        return {
            "container-name": (index === -1 ? tokens : tokens.slice(0, index)).join(" "),
            "container-type": index === -1 ? "normal" : tokens.slice(index + 1).join(" "),
        };
    }

    const isIdent = (line) => /^[a-z][a-z-]*$/.test(line) && line !== "auto" && line !== "span";

    /**
     * the lines of grid-area, grid-row or grid-column: an omitted line is the custom ident of the line it follows, auto
     * otherwise
     */
    function grid(properties, value) {
        const lines = value
            .split("/")
            .map((line) => line.trim().replace(/\s+/g, " "))
            .filter((line) => line !== "");
        const implied = properties.length === 4 ? [null, 0, 0, 1] : [null, 0];
        const result = {};

        properties.forEach((property, index) => {
            result[property] =
                lines[index] ?? (isIdent(lines[implied[index]] ?? result[properties[implied[index]]]) ? result[properties[implied[index]]] : "auto");
        });

        return result;
    }

    /**
     * the longhands set by a declaration, with their value
     */
    function expand(name, value) {
        const wide = /^(inherit|initial|unset|revert|revert-layer)$/.test(value);
        const opaque = (properties) => Object.fromEntries(properties.map((property) => [property, `${value}@${name}`]));

        if (name === "all") {
            return Object.fromEntries(longhands.map((longhand) => [longhand, "unset"]));
        }

        if (name === "font-stretch") {
            name = "font-width";
        }

        const shorthands = {
            background: [BACKGROUND, background],
            transition: [TRANSITION, list(TRANSITION, transitionItem)],
            animation: [ANIMATION, list(ANIMATION, animationItem)],
            font: [FONT, font],
            container: [CONTAINER, container],
            "grid-area": [GRID, (value) => grid(GRID, value)],
            "grid-row": [["grid-row-start", "grid-row-end"], (value) => grid(["grid-row-start", "grid-row-end"], value)],
            "grid-column": [
                ["grid-column-start", "grid-column-end"],
                (value) => grid(["grid-column-start", "grid-column-end"], value),
            ],
        };

        if (name in shorthands) {
            const [properties, parse] = shorthands[name];

            return wide || value.includes("var(") ? opaque(properties) : parse(value);
        }

        if (!longhands.includes(name)) {
            throw new Error(`unexpected property ${name}: ${value}`);
        }

        if (wide || value.includes("var(")) {
            return opaque([name]);
        }

        if (BACKGROUND.includes(name)) {
            return { [name]: backgroundLonghand(name, value) };
        }

        if (TRANSITION.includes(name) || ANIMATION.includes(name)) {
            return { [name]: listLonghand(name, value) };
        }

        if (FONT.includes(name)) {
            return { [name]: fontLonghand(name, value) };
        }

        return { [name]: colors[value.toLowerCase()] ?? value };
    }

    /**
     * the values of the longhands after the cascade of the declarations. the lists are repeated or truncated to the
     * number of items of the longhand that sets it (coordinated value lists)
     */
    function cascade(declarations) {
        const state = {};

        for (let [name, value] of declarations) {
            const important = /!important$/.test(value);

            value = value.replace(/\s*!important$/, "").trim();

            for (const [longhand, result] of Object.entries(expand(name, value))) {
                if (state[longhand]?.important && !important) {
                    continue;
                }

                // a value that the reference does not parse
                state[longhand] = { value: result ?? "<bad>", important };
            }
        }

        const values = {};

        for (const longhand of longhands) {
            values[longhand] = state[longhand] == null ? "<unset>" : state[longhand].value;
        }

        for (const [properties, coordinator] of lists) {
            // the coordinating longhands are not inherited: `unset` is `initial`, a single item
            const base = /^(initial|unset)@/.test(values[coordinator]) ? initialValues[coordinator] : values[coordinator];

            if (base === "<unset>" || base.includes("@")) {
                // the number of items is not known: a list of identical items is repeated to any number of items
                for (const property of properties) {
                    const list = values[property].split(", ");

                    if (list.every((item) => item === list[0])) {
                        values[property] = list[0];
                    }
                }

                continue;
            }

            const count = base.split(", ").length;

            for (const property of properties) {
                if (values[property] !== "<unset>" && !values[property].includes("@")) {
                    const list = values[property].split(", ");

                    values[property] = Array.from({ length: count }, (_, index) => list[index % list.length]).join(", ");
                }
            }
        }

        // a transition without a duration and a delay does not run: its property is not compared
        const durations = values["transition-duration"].split(", ");
        const delays = values["transition-delay"].split(", ");

        if (!values["transition-property"].includes("@")) {
            values["transition-property"] = values["transition-property"]
                .split(", ")
                .map((property, index) =>
                    property === "none" || (durations[index] === "0s" && (delays[index] ?? "0s") === "0s") ? "<inert>" : property,
                )
                .join(", ");
        }

        // grid placement conflict handling: the end span is ignored when the start is a span, `span 1` is `auto` when
        // the other line is not a span
        for (const [start, end] of [
            ["grid-row-start", "grid-row-end"],
            ["grid-column-start", "grid-column-end"],
        ]) {
            // an end line `span 1` is `auto`, whatever the start line is
            if (/^(span 1|1 span)$/.test(values[end])) {
                values[end] = "auto";
            }

            if ([start, end].some((line) => values[line] === "<unset>" || values[line].includes("@"))) {
                continue;
            }

            const span = (line) => /(^| )span( |$)/.test(values[line]);
            const one = (line) => /^(span 1|1 span)$/.test(values[line]);

            if (span(start) && span(end)) {
                values[end] = "auto";
            }

            if (one(start) && !span(end)) {
                values[start] = "auto";
            }

            if (one(end) && !span(start)) {
                values[end] = "auto";
            }
        }

        for (const longhand of longhands) {
            if (state[longhand]?.important) {
                values[longhand] += " !important";
            }
        }

        return values;
    }

    /**
     * the declarations of the minified rule `a{...}`
     */
    function parse(code) {
        if (code.trim() === "") {
            return [];
        }

        const body = /^a\{(.*)\}$/s.exec(code.trim())[1];
        const declarations = [];
        let depth = 0;
        let current = "";

        for (const char of body) {
            if (char === "(") {
                depth++;
            } else if (char === ")") {
                depth--;
            }

            if (char === ";" && depth === 0) {
                declarations.push(current);
                current = "";
                continue;
            }

            current += char;
        }

        if (current !== "") {
            declarations.push(current);
        }

        return declarations.map((declaration) => {
            const index = declaration.indexOf(":");

            return [
                declaration.slice(0, index).trim(),
                declaration
                    .slice(index + 1)
                    .replace(/!important$/, " !important")
                    .trim(),
            ];
        });
    }

    /**
     * random declarations
     */
    function generate(seed, count) {
        // mulberry32
        const random = () => {
            seed = (seed + 0x6d2b79f5) >>> 0;
            let t = seed;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        const pick = (list) => list[Math.floor(random() * list.length)];
        const maybe = (probability, value) => (random() < probability ? value() : null);
        const shuffle = (list) => list.sort(() => random() - 0.5);
        const join = (parts) => parts.filter((part) => part !== null).join(" ");
        const some = (item, max = 2) => Array.from({ length: 1 + Math.floor(random() * max) }, item).join(", ");

        const images = ["none", "url(a.png)", "url(b.png)", "linear-gradient(red,blue)"];
        const positionValues = [
            "0 0",
            "0% 0%",
            "left top",
            "top",
            "center",
            "left 5%",
            "50%",
            "10px 20px",
            "right bottom",
            "bottom right",
            "center top",
            "right 10px bottom 5px",
            "10px",
        ];
        const sizes = ["auto", "cover", "contain", "10px", "50%", "auto 10px", "10px auto", "auto auto"];
        const backgroundLayer = (final) => {
            const parts = [
                maybe(0.6, () => pick(images)),
                maybe(0.4, () => pick(positionValues) + (random() < 0.4 ? " / " + pick(sizes) : "")),
                maybe(0.3, () => pick(["repeat-x", "repeat-y", "no-repeat", "repeat", "repeat no-repeat", "space round"])),
                maybe(0.15, () => pick(["scroll", "fixed", "local"])),
                maybe(0.3, () => pick(["padding-box", "border-box", "content-box", "padding-box content-box", "border-box padding-box", "content-box border-box"])),
                final ? maybe(0.4, () => pick(["red", "#f00", "transparent", "blue"])) : null,
            ];
            const result = join(shuffle(parts));

            return result === "" ? pick(images) : result;
        };
        const backgroundValue = () =>
            Array.from({ length: random() < 0.75 ? 1 : 2 }, (_, index, all) => index).length === 2
                ? `${backgroundLayer(false)}, ${backgroundLayer(true)}`
                : backgroundLayer(true);

        const times = ["0s", "1s", ".5s", "500ms", "0ms", "2s"];
        const timings = ["ease", "linear", "ease-in", "ease-in-out", "cubic-bezier(.25,.1,.25,1)", "steps(2)", "step-end"];
        const transitionItem = (single) => {
            const parts = [
                maybe(0.6, () => pick(single ? ["all", "none", "color", "opacity"] : ["all", "color", "opacity", "width"])),
                maybe(0.7, () => pick(times) + (random() < 0.3 ? " " + pick(times) : "")),
                maybe(0.4, () => pick(timings)),
                maybe(0.1, () => pick(["normal", "allow-discrete"])),
            ];
            const result = join(shuffle(parts));

            return result === "" ? pick(times) : result;
        };
        const transitionValue = () => (random() < 0.7 ? transitionItem(true) : some(() => transitionItem(false), 3));

        const names = ["a", "b", "slide"];
        const animationItem = (single) => {
            const parts = [
                maybe(0.7, () => pick(single ? [...names, "none"] : names)),
                maybe(0.6, () => pick([...times, "auto"])),
                maybe(0.3, () => pick(timings)),
                maybe(0.3, () => pick(times)),
                maybe(0.3, () => pick(["1", "infinite", "2"])),
                maybe(0.2, () => pick(directions)),
                maybe(0.2, () => pick(["forwards", "both", "backwards"])),
                maybe(0.1, () => pick(playStates)),
            ];
            // the delay follows the duration
            const result = join(parts.slice(0, 1).concat(shuffle([parts[1] === null ? null : parts[1] + (parts[3] === null ? "" : " " + parts[3]), ...parts.slice(2, 3), ...parts.slice(4)])));

            return result === "" ? pick(names) : result;
        };
        const animationValue = () => (random() < 0.7 ? animationItem(true) : some(() => animationItem(false), 3));

        const families = ["serif", "Arial, sans-serif", '"Segoe UI", serif', "monospace"];
        const fontValue = () => {
            const parts = shuffle([
                maybe(0.3, () => pick(["normal", "italic"])),
                maybe(0.2, () => pick(["normal", "small-caps"])),
                maybe(0.4, () => pick(["normal", "bold", "400", "700", "300"])),
                maybe(0.2, () => pick(["normal", "condensed", "expanded"])),
            ]);

            return join([...parts, pick(["12px", "1em", "100%", "small"]) + (random() < 0.5 ? "/" + pick(["normal", "1.5", "20px", "1"]) : ""), pick(families)]);
        };

        const lines = ["auto", "1", "2", "-1", "a", "b", "span 2", "span 1"];
        const gridValue = (count) =>
            Array.from({ length: 1 + Math.floor(random() * count) }, () => pick(lines)).join(pick([" / ", "/"]));

        const declaration = () => {
            const r = random();
            let result;

            if (r < 0.1) {
                result = ["background", backgroundValue()];
            } else if (r < 0.13) {
                result = ["background-image", some(() => pick(images))];
            } else if (r < 0.16) {
                result = ["background-position", some(() => pick(positionValues))];
            } else if (r < 0.18) {
                result = ["background-size", some(() => pick(sizes))];
            } else if (r < 0.2) {
                result = ["background-repeat", some(() => pick(["repeat-x", "no-repeat", "repeat no-repeat", "round"]))];
            } else if (r < 0.22) {
                result = [pick(["background-origin", "background-clip"]), some(() => pick(boxes))];
            } else if (r < 0.24) {
                result = ["background-attachment", some(() => pick(["scroll", "fixed"]))];
            } else if (r < 0.26) {
                result = ["background-color", pick(["red", "#f00", "transparent", "blue"])];
            } else if (r < 0.35) {
                result = ["transition", transitionValue()];
            } else if (r < 0.38) {
                result = ["transition-property", some(() => pick(["all", "color", "opacity"]))];
            } else if (r < 0.41) {
                result = [pick(["transition-duration", "transition-delay"]), some(() => pick(times))];
            } else if (r < 0.43) {
                result = ["transition-timing-function", some(() => pick(timings))];
            } else if (r < 0.52) {
                result = ["animation", animationValue()];
            } else if (r < 0.55) {
                result = ["animation-name", some(() => pick(names))];
            } else if (r < 0.58) {
                result = [pick(["animation-duration", "animation-delay"]), some(() => pick(times))];
            } else if (r < 0.6) {
                result = [
                    pick(["animation-iteration-count", "animation-direction", "animation-fill-mode", "animation-play-state"]),
                    pick(["infinite", "reverse", "both", "paused"]),
                ];
            } else if (r < 0.61) {
                result = ["animation-timeline", pick(["auto", "--t"])];
            } else if (r < 0.69) {
                result = ["font", fontValue()];
            } else if (r < 0.75) {
                const name = pick(["font-style", "font-weight", "font-size", "line-height", "font-family", "font-stretch", "font-variant"]);
                const values = {
                    "font-style": ["normal", "italic"],
                    "font-weight": ["normal", "bold", "400", "700"],
                    "font-size": ["12px", "small", "1em"],
                    "line-height": ["normal", "1.5", "20px"],
                    "font-family": families,
                    "font-stretch": ["normal", "condensed", "75%"],
                    "font-variant": ["normal", "small-caps"],
                };

                result = [name, pick(values[name])];
            } else if (r < 0.79) {
                result = ["container", pick(["none", "a", "a b", "none / size", "a / normal", "a / inline-size", "b / size"])];
            } else if (r < 0.81) {
                result = [pick(["container-name", "container-type"]), pick(["a", "none", "size", "normal"])];
            } else if (r < 0.86) {
                result = ["grid-area", gridValue(4)];
            } else if (r < 0.9) {
                result = [pick(["grid-row", "grid-column"]), gridValue(2)];
            } else if (r < 0.94) {
                result = [pick(GRID), pick(lines)];
            } else if (r < 0.95) {
                result = ["all", "unset"];
            } else {
                result = ["color", pick(["red", "#f00", "blue"])];
            }

            // a longhand value that does not fit its property
            if (result[0] === "container-name" && ["size", "normal"].includes(result[1])) {
                result[1] = "a";
            } else if (result[0] === "container-type" && ["a", "none"].includes(result[1])) {
                result[1] = "size";
            } else if (/^animation-(direction|fill-mode|play-state|iteration-count)$/.test(result[0])) {
                result[1] = {
                    "animation-direction": "reverse",
                    "animation-fill-mode": "both",
                    "animation-play-state": "paused",
                    "animation-iteration-count": pick(["infinite", "2"]),
                }[result[0]];
            }

            const modifier = random();

            if (result[0] !== "all") {
                if (modifier < 0.03) {
                    result[1] = pick(["inherit", "initial", "unset"]);
                } else if (modifier < 0.05) {
                    result[1] = "var(--x)";
                }
            }

            if (random() < 0.08) {
                result[1] += " !important";
            }

            return result;
        };

        return Array.from({ length: count }, () => Array.from({ length: 1 + Math.floor(random() * 6) }, declaration));
    }

    /**
     * true if the values of the longhands are the same: a longhand that is not set by the input is set to its initial
     * value by the output, when the output merges the declarations into a shorthand
     */
    function same(expected, actual, longhand) {
        const strip = (value) => value.replace(/ !important$/, "");
        const initial = (value) =>
            value
                .split(", ")
                .map((item) => (/^(unset|initial)(@|$)/.test(item) ? (initialValues[longhand] ?? item) : item))
                .join(", ");

        return (
            expected === actual ||
            initial(expected) === initial(actual) ||
            (strip(expected) === "<unset>" && initial(strip(actual)) === initialValues[longhand])
        );
    }

    describe("shorthand cascade: background, transition, animation, font, container, grid", function () {
        for (const seed of [1, 2, 3, 4]) {
            it(`the minified declarations set the same values #${seed}`, async function () {
                const failures = [];

                for (const declarations of generate(seed, 400)) {
                    const css = `a{${declarations.map(([name, value]) => `${name}:${value}`).join(";")}}`;
                    const code = (await transform(css, { beautify: false })).code;
                    const expected = cascade(declarations);
                    const actual = cascade(parse(code));
                    const different = longhands.filter((longhand) => !same(expected[longhand], actual[longhand], longhand));

                    if (different.length > 0) {
                        const values = different.map((longhand) => `${longhand}: ${expected[longhand]} != ${actual[longhand]}`);

                        failures.push(`${css} => ${code}: ${values.join(", ")}`);
                    }

                    if (code !== "") {
                        const validated = await transform(code, { validation: true, beautify: false, minify: false });

                        if (validated.errors.length > 0) {
                            failures.push(`invalid output: ${css} => ${code}`);
                        }
                    }
                }

                expect(failures.slice(0, 5)).deep.equals([]);
            });
        }
    });
}
