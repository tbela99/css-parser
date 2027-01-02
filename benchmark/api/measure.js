/**
 * run a function repeatedly: the warm up calls, then at least `runs` calls and until the duration is over
 * @param fn returns a number: the builds must return the same number
 * @param duration milliseconds
 * @param warmup the calls that are not measured
 * @param runs the minimum number of measured calls
 * @param onCall called before each call, out of the measured time: `onCall("warm up" | "run", call, calls, elapsed)`,
 * `call` from 1. `calls` is the minimum number of calls: the duration may add runs. `elapsed`: the fraction of the
 * duration that is over, 0 to 1
 * @returns the median time in milliseconds, and the number returned by the function
 */
export function measure(fn, duration, warmup = 3, runs = 5, onCall = () => {}) {
    const times = [];
    const end = performance.now() + Number(duration);
    // the fraction of the duration that is over
    const elapsed = () => (Number(duration) > 0 ? Math.min(1, 1 - (end - performance.now()) / Number(duration)) : 1);
    let value;

    // warm up
    for (let i = 0; i < Number(warmup); i++) {
        onCall("warm up", i + 1, Number(warmup), elapsed());
        value = fn();
    }

    while (times.length < Math.max(1, Number(runs)) || performance.now() < end) {
        onCall("run", times.length + 1, Math.max(1, Number(runs)), elapsed());

        const start = performance.now();

        value = fn();
        times.push(performance.now() - start);
    }

    times.sort((a, b) => a - b);
    return { time: times[times.length >> 1], value };
}
