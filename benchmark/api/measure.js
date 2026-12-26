/**
 * run a function repeatedly: 3 warm up calls, then at least 5 calls and until the duration is over
 * @param fn returns a number: the builds must return the same number
 * @param duration milliseconds
 * @returns the median time in milliseconds, and the number returned by the function
 */
export function measure(fn, duration) {
    const times = [];
    const end = performance.now() + Number(duration);
    let value;

    // warm up
    for (let i = 0; i < 3; i++) {
        value = fn();
    }

    while (times.length < 5 || performance.now() < end) {
        const start = performance.now();

        value = fn();
        times.push(performance.now() - start);
    }

    times.sort((a, b) => a - b);
    return { time: times[times.length >> 1], value };
}
