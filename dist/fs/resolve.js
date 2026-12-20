/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { memoize } from '../parser/utils/cache.js';

/**
 * match url
 */
const matchUrl = /^(https?:)?\/\//;
/**
 * a path that starts with a drive: `C:/a.css`, `/C:/a.css`
 */
const windowsPathnameRegexp = /^\/?[a-zA-Z]:/;
/**
 * the origin (scheme and authority) and the path of a url
 */
const urlOriginRegexp = /^((?:https?:)?\/\/[^/?#]*)(.*)$/;
/**
 * return the directory name of a path
 * @param path
 *
 * @private
 */
function dirname(path) {
    if (path === "") {
        return "";
    }
    // not reachable: the data urls are not files, the callers do not pass them
    // if (path.startsWith("data:")) {
    //     return path;
    // }
    // the origin of a url is not split: dirname('https://cdn.example.com') is 'https://cdn.example.com'
    const origin = path.match(urlOriginRegexp);
    if (origin != null && !origin[2].includes("/")) {
        return origin[1];
    }
    let i = 0;
    let parts = [""];
    for (; i < path.length; i++) {
        const chr = path.charAt(i);
        if (chr === "/") {
            parts.push("");
        }
        else {
            parts[parts.length - 1] += chr;
        }
    }
    parts.pop();
    const result = parts.join("/");
    // the directory of a file at the root is the root: dirname('/a.css') is '/'
    return result === "" && path.startsWith("/") ? "/" : result;
}
/**
 * split path
 * @param result
 * @private
 */
function splitPath(result) {
    // not reachable: diff() is called with paths that are not empty
    // if (result.length === 0) {
    //     return { parts: [], i: 0 };
    // }
    const parts = result === "/" ? [] : [""];
    let i = 0;
    for (; i < result.length; i++) {
        const chr = result.charAt(i);
        if (chr === "/") {
            parts.push("");
        }
        // else if (chr == "?" || chr == "#") {
        //     break;
        // }
        else {
            parts[parts.length - 1] += chr;
        }
    }
    // let k: number = -1;
    // while (++k < parts.length) {
    //     if (parts[k] == ".") {
    //         parts.splice(k--, 1);
    //     } else if (parts[k] == "..") {
    //         parts.splice(k - 1, 2);
    //         k -= 2;
    //     }
    // }
    return { parts, i };
}
/**
 * Normalize path
 * @param path
 * @private
 */
const normalize = memoize(function (path) {
    let parts = [];
    let i = 0;
    if (path.includes("\\")) {
        path = path.replace(/(\\)/g, "/");
    }
    if (windowsPathnameRegexp.test(path)) {
        path = path.replace(windowsPathnameRegexp, "");
    }
    for (; i < path.length; i++) {
        const chr = path.charAt(i);
        if (chr === "/") {
            if (parts.length === 0 || parts[parts.length - 1] !== "") {
                parts.push("");
            }
        }
        else if (chr === "?" || chr === "#") {
            break;
        }
        else {
            if (parts.length === 0) {
                parts.push("");
            }
            parts[parts.length - 1] += chr;
        }
    }
    let k = -1;
    while (++k < parts.length) {
        // if (parts[k] == ".") {
        //     parts.splice(k--, 1);
        // } else
        // a leading '..' is kept: '../../a' is not 'a'
        if (k > 0 && parts[k] === ".." && parts[k - 1] !== "..") {
            parts.splice(k - 1, 2);
            k -= 2;
        }
    }
    return (path.charAt(0) === "/" ? "/" : "") + parts.join("/");
});
/**
 * diff path
 * @param path1
 * @param path2
 * @private
 */
const diff = memoize(function (path1, path2) {
    let { parts } = splitPath(path1);
    const { parts: dirs } = splitPath(path2);
    for (const p of dirs) {
        if (parts[0] === p) {
            parts.shift();
        }
        else {
            parts.unshift("..");
        }
    }
    return parts.join("/");
});
/**
 * resolve path
 * @param url url or path to resolve
 * @param currentDirectory directory used to resolve the path
 * @param cwd current working directory
 *
 * @private
 */
const resolve = memoize(function (url, currentDirectory, cwd) {
    if (matchUrl.test(url)) {
        return {
            absolute: url,
            relative: url,
        };
    }
    cwd ??= "";
    currentDirectory ??= "";
    // a url directory: the url is resolved against it, the scheme and the authority are kept
    if (matchUrl.test(currentDirectory)) {
        return resolveUrl(url, currentDirectory);
    }
    if (matchUrl.test(cwd)) {
        return resolveUrl(url, cwd);
    }
    url = normalize(url);
    if (cwd !== "") {
        cwd = normalize(cwd);
    }
    if (currentDirectory !== "") {
        currentDirectory = normalize(currentDirectory);
    }
    const dir = cwd || currentDirectory;
    // not reachable: the drive letter is removed by normalize()
    // if (windowsPathnameRegexp.test(dir)) {
    //     dir = dir.replace(windowsPathnameRegexp, "");
    // }
    const absolute = 
    // the drive letter of the url is removed by normalize()
    dir === "" || url.startsWith("/") || url.startsWith(dir) /* || windowsPathnameRegexp.test(url) */
        ? resolvePath(url)
        : resolvePath(dir, url);
    return {
        absolute,
        relative: dir === "" ? absolute : diff(absolute, dir),
    };
});
/**
 * resolve a path against a url directory
 * @param url path to resolve
 * @param directory url of the directory
 *
 * @private
 */
function resolveUrl(url, directory) {
    const [, origin, directoryPath] = directory.match(urlOriginRegexp);
    // the query and the fragment of the url are kept
    const index = url.search(/[?#]/);
    const suffix = index === -1 ? "" : url.slice(index);
    const path = (index === -1 ? url : url.slice(0, index)).replace(/\\/g, "/");
    const base = resolvePath("/", directoryPath.replace(/[?#].*$/, ""));
    const absolute = path.startsWith("/") ? resolvePath(path) : resolvePath(base, path);
    return {
        absolute: origin + absolute + suffix,
        relative: (base === "/" ? absolute.slice(1) : diff(absolute, base)) + suffix,
    };
}
/**
 * join paths into an absolute path, `.` and `..` are resolved
 *
 * @param parts
 * @returns
 * @private
 */
function resolvePath(...parts) {
    const path = parts.filter(Boolean).join("/");
    const isAbsolute = /^[\\/]/.test(path);
    const segments = path.split(/[\\/]+/);
    const resolved = [];
    for (const segment of segments) {
        if (!segment || segment === ".") {
            continue;
        }
        if (segment === "..") {
            if (resolved.length && resolved[resolved.length - 1] !== "..") {
                resolved.pop();
            }
            else if (!isAbsolute) {
                resolved.push("..");
            }
        }
        else {
            resolved.push(segment);
        }
    }
    let result = resolved.join("/");
    if (isAbsolute) {
        result = "/" + result;
    }
    return result || (isAbsolute ? "/" : ".");
}

export { diff, dirname, matchUrl, normalize, resolve };
