import {readdir} from "node:fs/promises";
import {load, transform} from "../dist/node.js";

const baseDir = import.meta.dirname + '/files/css/';
const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'], e = Math.floor(Math.log(this) / Math.log(1024));

function toFileSize(value) {

    const e = Math.floor(Math.log(value) / Math.log(1024));
    const result = (value / Math.pow(1024, Math.floor(e)));

    return (Number.isInteger(result) ? result : result.toFixed(2)) + units[e];
}

for (const entry of await readdir(baseDir, {withFileTypes: true})) {

    // inputs/ contains the files of the multiple inputs tests
    if (!entry.isFile()) {
        continue;
    }

    const file = entry.name;

    let message = `>>>>>>>>>>>> ${file} >>>>>>>>>>>>\n [file]: ${file}:\n `;
    console.debug(message);
    
    message = '';

    const result = await load(baseDir + file, import.meta.dirname).then(css => transform(css, {
        src: baseDir + file, minify: true, 
        removePrefix: true,
        resolveImport: true,
        sourcemap: true,
        validation: true
    }));

    message += `[inputSize]: ${toFileSize(result.stats.bytesIn)}\n `;
    message += `[outputSize]: ${toFileSize(result.stats.bytesOut)}\n `;
    message += `[ratio]: ${(100 * (1 - result.stats.bytesOut / result.stats.bytesIn)).toFixed(2)}%\n `;
    message += `[sourcemap]: ${JSON.stringify(result.map.toJSON()).length}\n `;

    for (const key in result.stats) {

        if (Array.isArray(result.stats[key]) && result.stats[key].length == 0) {
            continue;
        }

        // @ts-ignore
        message += `[${key}]: ${typeof result.stats[key] == 'object' ? JSON.stringify(result.stats[key]) : result.stats[key]}\n `;
    }

    if (result.errors.length > 0) {

        message += `[errors]: ${result.errors.length}`;
    }

    console.error(message.trim());
}