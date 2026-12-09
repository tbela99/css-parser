import { readFileSync } from "node:fs";
import { PageEvent, ReflectionKind } from "typedoc";

/**
 * the package metadata: the name, the description and the keywords of the documentation
 */
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

/**
 * the longest description, the search engines truncate it at about 160 characters
 */
const maxDescriptionLength = 160;

/**
 * escape a value of an html attribute
 * @param {string} value
 * @returns {string}
 */
function escapeAttribute(value) {
    return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * the text of a markdown string: the headings, the code blocks, the html tags and the tables are removed, the links and
 * the inline code are replaced by their text
 * @param {string} markdown
 * @returns {string[]} the paragraphs
 */
function paragraphs(markdown) {
    return markdown
        .replace(/```[\s\S]*?```/g, "\n\n")
        .split(/\n\s*\n/)
        .map((block) => block.trim())
        .filter((block) => block !== "" && !/^(#|\||<|-{3,}|\[[←→])/.test(block))
        .map((block) =>
            block
                .replace(/!\[[^\]]*]\([^)]*\)/g, "")
                .replace(/\[([^\]]*)]\([^)]*\)/g, "$1")
                .replace(/\{@\w+\s+([^}|\s]+)(?:\s*\|\s*([^}]+))?}/g, (_, target, label) => label ?? target)
                .replace(/<[^>]+>/g, "")
                .replace(/`/g, "")
                // the emphasis markers, not the underscores of the names (`Features.REMOVE_PREFIXES`)
                .replace(/(\*\*|__|\*|\b_)(\S(?:.*?\S)?)\1(?!\w)/g, "$2")
                .replace(/^\s*[-+]\s+/gm, "")
                .replace(/\s+/g, " ")
                .trim(),
        )
        .filter((block) => block !== "");
}

/**
 * shorten a description to the last sentence or word that fits in {@link maxDescriptionLength}
 * @param {string} text
 * @returns {string}
 */
function truncate(text) {
    if (text.length <= maxDescriptionLength) {
        return text;
    }

    const cut = text.slice(0, maxDescriptionLength - 1);
    const sentence = cut.lastIndexOf(". ");

    if (sentence > maxDescriptionLength / 2) {
        return cut.slice(0, sentence + 1);
    }

    return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "") + "…";
}

/**
 * the text of the parts of a comment
 * @param {import("typedoc").CommentDisplayPart[] | undefined} parts
 * @returns {string}
 */
function partsText(parts) {
    return parts?.map((part) => part.text).join("") ?? "";
}

/**
 * the description of a page: the `description` of the front matter of a document, the summary of the comment of a
 * reflection or of its first signature, the readme of the project, the description of the package otherwise
 * @param {PageEvent} page
 * @returns {string}
 */
function describe(page) {
    const model = page.model;
    let text = "";

    if (model.kindOf?.(ReflectionKind.Document)) {
        text = typeof model.frontmatter?.description === "string" ? model.frontmatter.description : partsText(model.content);
    } else if (model.kindOf?.(ReflectionKind.Project)) {
        // the readme of the home page is the list of the guides
        return pkg.description;
    } else {
        text = partsText(
            model.comment?.summary ??
                model.signatures?.[0]?.comment?.summary ??
                model.getSignature?.comment?.summary ??
                model.type?.declaration?.signatures?.[0]?.comment?.summary,
        );
    }

    // a paragraph that ends with a colon introduces a table or a list: the description is the next paragraph
    const blocks = paragraphs(text);
    const first = blocks.find((block) => !block.endsWith(":")) ?? blocks[0];

    if (first == null) {
        return `${model.name} - ${pkg.description}`;
    }

    return truncate(first);
}

/**
 * the title of a page: the name of the document or of the reflection, without the prefix of its group or module
 * (`Guide.CSS Modules`, `node.transform`), followed by the name of the project
 * @param {PageEvent} page
 * @returns {string}
 */
function title(page) {
    if (page.model.kindOf?.(ReflectionKind.Project)) {
        return `${page.project.name} - ${pkg.description}`;
    }

    return `${ownTitle(page)} - ${page.project.name}`;
}

/**
 * the title of the page itself, used by the social networks (`og:title`, `twitter:title`): the `title` of the front
 * matter of a document (`Colors`), the name and the kind of a reflection (`transform (function)`), the name of the
 * project for the home page. the name of the project is `og:site_name`
 * @param {PageEvent} page
 * @returns {string}
 */
function ownTitle(page) {
    const model = page.model;

    if (model.kindOf?.(ReflectionKind.Project)) {
        return page.project.name;
    }

    if (model.kindOf?.(ReflectionKind.Document)) {
        return typeof model.frontmatter?.title === "string" ? model.frontmatter.title : model.name;
    }

    return `${model.name} (${ReflectionKind.singularString(model.kind).toLowerCase()})`;
}

/**
 * a TypeDoc plugin that adds the metadata of the search engines and of the social networks to the pages of the
 * documentation:
 *
 * - the title of the page, `CSS Modules - @tbela99/css-parser` in place of `Guide.CSS Modules`
 * - the description of the page, from its comment or its document, in place of the description of the theme
 *   (`Documentation for @tbela99/css-parser` on every page)
 * - the canonical url, from the `hostedBaseUrl` option. TypeDoc builds the sitemap.xml from the same option
 * - the Open Graph and Twitter card tags, so the links shared on the social networks show a title and a description
 * - the keywords of the package and a JSON-LD description of the library on the home page
 *
 * @param {import("typedoc").Application} app
 */
export function load(app) {
    app.renderer.on(PageEvent.END, (page) => {
        if (page.contents == null || !page.url.endsWith(".html")) {
            return;
        }

        const baseUrl = app.options.getValue("hostedBaseUrl")?.replace(/\/?$/, "/") ?? "";
        // the same url as in the sitemap.xml
        const url = baseUrl === "" ? "" : baseUrl + page.url;
        const pageTitle = escapeAttribute(title(page));
        const socialTitle = escapeAttribute(ownTitle(page));
        const description = escapeAttribute(describe(page));
        const isHome = page.url === "index.html";

        const tags = [
            `<meta name="description" content="${description}"/>`,
            `<meta property="og:type" content="${isHome ? "website" : "article"}"/>`,
            `<meta property="og:site_name" content="${escapeAttribute(page.project.name)}"/>`,
            `<meta property="og:title" content="${socialTitle}"/>`,
            `<meta property="og:description" content="${description}"/>`,
            `<meta name="twitter:card" content="summary"/>`,
            `<meta name="twitter:title" content="${socialTitle}"/>`,
            `<meta name="twitter:description" content="${description}"/>`,
        ];

        if (url !== "") {
            tags.push(`<link rel="canonical" href="${escapeAttribute(url)}"/>`, `<meta property="og:url" content="${escapeAttribute(url)}"/>`);
        }

        if (isHome) {
            tags.push(`<meta name="keywords" content="${escapeAttribute(pkg.keywords.join(", "))}"/>`);

            const jsonLd = {
                "@context": "https://schema.org",
                "@type": "SoftwareSourceCode",
                name: pkg.name,
                description: pkg.description,
                version: pkg.version,
                license: `https://opensource.org/licenses/${pkg.license}`,
                codeRepository: pkg.repository?.url?.replace(/^git\+/, "").replace(/\.git$/, "") ?? pkg.homepage,
                programmingLanguage: ["TypeScript", "Rust", "CSS"],
                keywords: pkg.keywords.join(", "),
                ...(url !== "" ? { url } : null),
            };

            tags.push(`<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>`);
        }

        page.contents = page.contents
            // the description of the theme is the same on every page
            .replace(/<meta name="description" content="[^"]*"\/?>/, "")
            .replace(/<title>[\s\S]*?<\/title>/, `<title>${pageTitle}</title>` + tags.join(""));
    });
}
