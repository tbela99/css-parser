// console.table() without the quotes of the strings: the cells are written as they are, the numbers and the times are
// aligned to the right
/**
 * print a table: one row per key of `rows`, one column per key of the rows. the rows are sorted by the time of the first
 * column, the fastest first
 * @param rows an object of rows, a row is an object of cells
 */
export function printTable(rows) {
    const columns = [...new Set(Object.values(rows).flatMap((row) => Object.keys(row)))];
    // the rows are sorted by the first column, the fastest first: the rows without a time stay last
    const time = (row) => Number.parseFloat(row[columns[0]]);
    const sorted = Object.entries(rows).sort(([, a], [, b]) => {
        const x = time(a);
        const y = time(b);

        return Number.isNaN(x) || Number.isNaN(y) ? Number.isNaN(x) - Number.isNaN(y) : x - y;
    });
    const lines = [["", ...columns], ...sorted.map(([name, row]) => [name, ...columns.map((column) => String(row[column] ?? ""))])];
    const widths = lines[0].map((_, index) => Math.max(...lines.map((line) => line[index].length)));
    // a number, a time, a speedup: aligned to the right
    const numeric = (cell) => /^-?[\d.,]+( ?(ms|x|s|%|bytes))?$/.test(cell) || cell === "n/a";
    const format = (line) =>
        `│ ${line.map((cell, index) => (index > 0 && numeric(cell) ? cell.padStart(widths[index]) : cell.padEnd(widths[index]))).join(" │ ")} │`;
    const border = (left, middle, right) => `${left}${widths.map((width) => "─".repeat(width + 2)).join(middle)}${right}`;

    console.log(
        [border("┌", "┬", "┐"), format(lines[0]), border("├", "┼", "┤"), ...lines.slice(1).map(format), border("└", "┴", "┘")].join("\n"),
    );
}
