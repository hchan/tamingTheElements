// Speed verdict for the sim:match speed test (sim-match.test.ts): the sim is compared with a fixed calibration workload
// timed in the same process, so the limit is a ratio and does not depend on how fast the machine is.

/** Work done and the CPU time it took, for one timed run. */
export interface Timed {
  work: number;
  cpuMicros: number;
}

/** Work per CPU second of the fastest run. Load and a cold JIT only ever make a run slower. */
export const bestRate = (runs: readonly Timed[]): number =>
  runs.reduce((best, r) => Math.max(best, r.work / (Math.max(1, r.cpuMicros) / 1e6)), 0);

/** Sim ticks per million calibration steps: the machine's speed cancels out. 0 when either side has no run. */
export function speedRatio(sim: readonly Timed[], calibration: readonly Timed[]): number {
  const steps = bestRate(calibration);
  return steps > 0 ? bestRate(sim) / (steps / 1e6) : 0;
}

/**
 * The test fails at or below this many sim ticks per million calibration steps. Measured 2026-12-24 on an Apple M-series Mac
 * under vitest: about 170 on the performance cores (18.5k ticks/s) and 104 to 129 on the efficiency cores (5.5k ticks/s,
 * the same code). 70 is about 2.4 times below the first figure, so a sim three times slower fails, and a machine that runs
 * the sim 1.5 times worse, relative to the calibration, than the efficiency cores' lowest figure still passes.
 * On x86 (the Linux test PC, run with the other related test files) it was 154.7 at 15.3k ticks/s.
 */
export const MIN_RATIO = 70;

export const fastEnough = (sim: readonly Timed[], calibration: readonly Timed[]): boolean => speedRatio(sim, calibration) > MIN_RATIO;

const SIZE = 4096;

interface Item {
  id: number;
  value: number;
}

function mix(x: number): number {
  let v = x | 0;
  v ^= v << 13;
  v ^= v >>> 17;
  v ^= v << 5;
  return v | 0;
}

/**
 * The calibration workload: integer mixing, typed-array reads and writes, branches, function calls and short-lived
 * objects, roughly what a sim tick does. Imports nothing, so a change to the sim can never change it. Changing it
 * changes the ratio, so the limit in sim-match.test.ts has to be measured again.
 */
export function calibrationWork(steps: number): number {
  const cells = new Int32Array(SIZE);
  let items: Item[] = [];
  let x = 0x2545f491;
  let sum = 0;
  for (let i = 0; i < steps; i++) {
    x = mix(x);
    const at = x & (SIZE - 1);
    const next = (cells[at] ?? 0) + Math.imul(x, 31);
    cells[at] = next;
    if ((next & 3) === 0) items.push({ id: at, value: next >> 7 });
    if (items.length === 64) {
      for (const item of items) sum = (sum + (cells[item.id] ?? 0) + item.value) | 0;
      items = [];
    }
  }
  return sum;
}
