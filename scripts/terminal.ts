// the terminal output of the scripts, colored with node:util styleText() (node 20.12+, no dependency). the colors are
// written only when the stream is a terminal: the output piped to a file or read by another program is plain text, and
// NO_COLOR / FORCE_COLOR are honored (node 22.13+)
//
// the messages keep their format: `>> description >> detail >> detail`. the description is colored by the level of
// the message, the details are bold
import process from "node:process";
import { styleText } from "node:util";

type Format = Parameters<typeof styleText>[0];

/**
 * color a text for a stream: plain when the stream is not a terminal
 * @param format
 * @param text
 * @param stream
 */
export function color(format: Format, text: string, stream: NodeJS.WriteStream = process.stderr): string {
    return styleText(format, text, { stream });
}

/**
 * a message `>> description >> detail >> detail`: the description has the format of the level, the details are bold
 * @param format
 * @param message
 * @param stream
 */
function format(format: Format, message: string, stream: NodeJS.WriteStream): string {
    const prefix: string = message.startsWith(">> ") ? ">> " : "";
    const index: number = message.indexOf(" >> ", prefix.length);

    if (index === -1) {
        return color(format, message, stream);
    }

    return (
        color(format, message.slice(0, index), stream) +
        color(format, " >> ", stream) +
        color("bold", message.slice(index + 4), stream)
    );
}

/**
 * a step of a script (`>> adding type syntax >> name`): dimmed, on stderr
 * @param message
 */
export function info(message: string): void {
    console.error(format("dim", message, process.stderr));
}

/**
 * a problem that does not stop the script (`>> skipping property without syntax >> name`): yellow, on stderr
 * @param message
 */
export function warn(message: string): void {
    console.error(format("yellow", message, process.stderr));
}

/**
 * a problem that fails the script (`>> ERROR unresolved <type> >> names`): red, on stderr
 * @param message
 */
export function error(message: string): void {
    console.error(format("red", message, process.stderr));
}

/**
 * the result of a script (`>> 1200/1200 definitions compiled`): green, on stdout
 * @param message
 */
export function success(message: string): void {
    console.log(format("green", message, process.stdout));
}

/**
 * a markdown summary of changes, on stdout: the headings are bold, the added values are green, the removed values are
 * red, the old and the new values of a changed definition are red and green
 * @param text
 */
export function summary(text: string): void {
    const stream: NodeJS.WriteStream = process.stdout;

    console.log(
        text
            .split("\n")
            .map((line: string): string => {
                if (line.startsWith("#")) {
                    return color(["bold", "cyan"], line, stream);
                }

                if (line.startsWith("added:")) {
                    return color("green", "added:", stream) + line.slice(6);
                }

                if (line === "removed:" || line === "changed:") {
                    return color(line === "removed:" ? "red" : "yellow", line, stream);
                }

                if (line.startsWith("  - old:")) {
                    return color("red", line, stream);
                }

                if (line.startsWith("  - new:")) {
                    return color("green", line, stream);
                }

                if (line === "no changes" || line === "no syntax changes") {
                    return color("green", line, stream);
                }

                return line;
            })
            .join("\n"),
    );
}
