import { describe, expect, it } from 'vitest';
import { levelFromXp } from '../../src/core/rules/progression';
import {
  MATRIX_ELEMENTS,
  RACES,
  main,
  matchSeed,
  runMatch,
  runPairing,
  runTournament,
  wilson95,
  xpForLevel,
} from '../../tools/sim/run-match';
import { MIN_RATIO, bestRate, calibrationWork, fastEnough, speedRatio, type Timed } from './sim-speed-verdict';

const base = { level: 3, difficulty: 1 } as const;

describe('sim:match helpers', () => {
  it('has the 12 playable races', () => {
    expect(RACES).toHaveLength(12);
    expect(RACES).not.toContain('dummy');
    expect(RACES).not.toContain('eternal-void');
  });

  it('xpForLevel inverts levelFromXp', () => {
    for (let level = 1; level <= 20; level++) expect(levelFromXp(xpForLevel(level))).toBe(level);
  });

  it('matchSeed is stable and varies with the index', () => {
    expect(matchSeed(1, 0)).toBe(matchSeed(1, 0));
    expect(matchSeed(1, 0)).not.toBe(matchSeed(1, 1));
  });

  it('wilson95 brackets the point estimate', () => {
    const [lo, hi] = wilson95(5, 10);
    expect(lo).toBeLessThan(0.5);
    expect(hi).toBeGreaterThan(0.5);
    expect(wilson95(0, 0)).toEqual([0, 1]);
  });
});

describe('sim:match runner', () => {
  it('is deterministic for a seed', () => {
    const o = { raceA: 'fiara', raceB: 'curomo', agentA: 'scripted', agentB: 'random', aIsTeam0: true, seed: 99, ...base } as const;
    expect(runMatch(o)).toEqual(runMatch(o));
  });

  it('records winner, ticks and damage per ability', () => {
    const { summary, results } = runPairing({ ...base, seed: 7, a: 'fiara', b: 'pax', agents: ['scripted', 'scripted'], seeds: 4 });
    expect(results).toHaveLength(4);
    expect(summary.winsA + summary.winsB + summary.draws).toBe(4);
    expect(summary.meanTicks).toBeGreaterThan(0);
    expect(Object.keys(summary.damageByAbility)).toContain('fireball');
    const shares = Object.values(summary.damageShare).reduce((x, y) => x + y, 0);
    expect(shares).toBeGreaterThan(0.99);
    expect(shares).toBeLessThan(1.01);
    expect(summary.winRateCI95[0]).toBeLessThanOrEqual(summary.winRateA);
  });

  it('detects a stalemate when nobody can hurt anybody', () => {
    const r = runMatch({ raceA: 'pax', raceB: 'treenoc', agentA: 'random', agentB: 'random', aIsTeam0: true, seed: 1, ...base, stalemateTicks: 50 });
    expect(['stalemate', 'ko']).toContain(r.endReason);
    expect(r.ticks).toBeLessThan(9000);
  });

  it('ends at maxTicks as a timeout', () => {
    const r = runMatch({ raceA: 'pax', raceB: 'pax', agentA: 'random', agentB: 'random', aIsTeam0: true, seed: 1, ...base, maxTicks: 5, stalemateTicks: 1000 });
    expect(r).toMatchObject({ ticks: 5, endReason: 'timeout', winner: 'draw' });
  });

  it('tournament covers all pairings and a 4x4 element matrix', () => {
    const t = runTournament({ ...base, seed: 7, agents: ['scripted', 'scripted'], seeds: 1 });
    expect(t.pairs).toHaveLength(66);
    expect(t.ranking).toHaveLength(12);
    expect(t.matrix.elements).toEqual(MATRIX_ELEMENTS);
    expect(t.matrix.cells).toHaveLength(4);
    expect(t.matrix.cells.every((row) => row.length === 4)).toBe(true);
    expect(t.matrix.cells[0]?.[1]?.winRate).toBeCloseTo(1 - (t.matrix.cells[1]?.[0]?.winRate ?? 0), 3);
  });

  it('rejects bad usage with exit code 2', () => {
    const err = console.error;
    console.error = () => undefined;
    try {
      expect(main(['--a', 'nobody', '--b', 'pax'])).toBe(2);
    } finally {
      console.error = err;
    }
  });
});

describe('sim:match speed', () => {
  // The limit is a ratio: sim ticks against a fixed calibration workload (sim-speed-verdict.ts) timed in this process, batch
  // by batch in turn, so a slow or shared CI runner slows both sides. A fixed 5000 ticks/s blocked a deploy at 4978.3
  // (2026-12-24); unchanged code does 4.5k to 6k ticks/s on a Mac's efficiency cores and 18.5k on its performance cores.
  // Times are CPU time of this process (process.cpuUsage), not wall-clock: a descheduled worker burns none. Load and a cold
  // JIT only make a run slower, so each side counts its best run. Vitest runs each file in its own forked process.
  const CALIBRATION_STEPS = 20_000_000;
  const MIN_BATCHES = 3; // by then both sides have had a warm run
  const MAX_BATCHES = 6;

  const timed = (run: () => number): Timed => {
    const c0 = process.cpuUsage();
    const work = run();
    const c = process.cpuUsage(c0);
    return { work, cpuMicros: c.user + c.system };
  };
  const simBatch = (): number => {
    let ticks = 0;
    for (let i = 0; i < 8; i++) {
      ticks += runMatch({
        raceA: 'rokcore',
        raceB: 'wispera',
        agentA: 'random',
        agentB: 'random',
        aIsTeam0: i % 2 === 0,
        seed: i,
        ...base,
        maxTicks: 2000,
        stalemateTicks: 100000,
      }).ticks;
    }
    return ticks;
  };
  const calibrationBatch = (): number => {
    expect(calibrationWork(CALIBRATION_STEPS)).toBe(-1373476141); // a changed workload needs MIN_RATIO measured again
    return CALIBRATION_STEPS;
  };

  it(`simulates more than ${String(MIN_RATIO)} ticks per million calibration steps (up to ${String(MAX_BATCHES)} batches)`, () => {
    const sim: Timed[] = [];
    const calibration: Timed[] = [];
    for (let n = 0; n < MAX_BATCHES && (n < MIN_BATCHES || !fastEnough(sim, calibration)); n++) {
      calibration.push(timed(calibrationBatch));
      const batch = timed(simBatch);
      expect(batch.work).toBeGreaterThan(1000); // deterministic, load-independent
      sim.push(batch);
    }
    const ratio = speedRatio(sim, calibration);
    console.log(`sim speed: ${bestRate(sim).toFixed(0)} ticks/s, ratio ${ratio.toFixed(1)} (limit ${String(MIN_RATIO)})`);
    expect(ratio).toBeGreaterThan(MIN_RATIO);
  });
});

describe('sim speed verdict', () => {
  // A normal machine: 18.5k ticks/s, and the calibration's 20M steps in 185 ms (ratio 171).
  const sim = (ticksPerSecond: number): Timed => ({ work: ticksPerSecond, cpuMicros: 1e6 });
  const calibration = (millis: number): Timed => ({ work: 20_000_000, cpuMicros: millis * 1000 });

  it('passes the 4978 ticks/s of a proportionally slow machine', () => {
    const slower = 18_500 / 4978;
    expect(fastEnough([sim(4978)], [calibration(185 * slower)])).toBe(true);
  });

  it('fails a sim three or more times slower on a normal machine', () => {
    for (const factor of [3, 4, 10]) expect(fastEnough([sim(18_500 / factor)], [calibration(185)])).toBe(false);
  });

  it('passes unchanged code as measured on efficiency cores', () => {
    expect(fastEnough([sim(5736)], [calibration(425)])).toBe(true);
  });

  it('counts the best run of each side, and nothing measured is a fail', () => {
    expect(speedRatio([sim(9000), sim(18_000)], [calibration(400), calibration(200)])).toBeCloseTo(180);
    expect(fastEnough([], [])).toBe(false);
    expect(fastEnough([sim(18_500)], [])).toBe(false);
  });
});
