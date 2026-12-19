import { describe, expect, it } from 'vitest';
import { GARRISON_MAX_SIZE } from '../data/chapters';
import { CHARACTERS, LEGACY_CHARACTERS } from '../data/characters';
import { DEFAULT_SIM_FLAGS, encodeFlags } from '../flags';
import { CMD_MAX, inputMaskFor } from '../sim/commands';
import { HASH_INTERVAL, REPLAY_END_DETAIL_MAX } from './format';
import { MAX_REPLAY_TICKS, validateReplay } from './validate';

const mk = (over: { h?: Record<string, unknown>; s?: Record<string, unknown>; r?: Record<string, unknown> } = {}): unknown => ({
  header: {
    simVersion: 1,
    seed: 7,
    flags: '',
    setup: { chapter: 3, difficulty: 0.85, p1: [{ character: 'curomo', xp: 10 }], p2: [{ character: 'dummy', xp: 5 }], ...over.s },
    tickCount: 100,
    ...over.h,
  },
  inputs: [[0, 100], [16, 60, 0, 40]],
  hashes: [1, 2],
  finalHash: 3,
  ...over.r,
});
const ok = (v: unknown): boolean => validateReplay(v).ok;
const mem = (n: number): unknown[] => Array.from({ length: n }, () => ({ character: 'curomo', xp: 0 }));

describe('validateReplay boundary audit', () => {
  it('numeric header ranges include their edges and exclude the next step', () => {
    expect(ok(mk({ h: { simVersion: 0 } }))).toBe(true);
    expect(ok(mk({ h: { simVersion: 1_000_000 } }))).toBe(true);
    expect(ok(mk({ h: { simVersion: 1_000_001 } }))).toBe(false);
    expect(ok(mk({ h: { simVersion: -1 } }))).toBe(false);
    expect(ok(mk({ h: { seed: 0xffffffff } }))).toBe(true);
    expect(ok(mk({ h: { seed: 0x100000000 } }))).toBe(false);
    expect(ok(mk({ h: { seed: -1 } }))).toBe(false);
    for (const c of [1, 5]) expect(ok(mk({ s: { chapter: c } }))).toBe(true);
    for (const c of [0, 6]) expect(ok(mk({ s: { chapter: c } }))).toBe(false);
    for (const d of [0.1, 3]) expect(ok(mk({ s: { difficulty: d } }))).toBe(true);
    for (const d of [0.09, 3.01, Infinity]) expect(ok(mk({ s: { difficulty: d } }))).toBe(false);
    expect(ok(mk({ h: { flags: 'x'.repeat(201) } }))).toBe(false);
  });

  it('roster size, xp and the length-derived checkpoint count are exact', () => {
    expect(ok(mk({ s: { p1: mem(GARRISON_MAX_SIZE) } }))).toBe(true);
    expect(ok(mk({ s: { p1: mem(GARRISON_MAX_SIZE + 1) } }))).toBe(false);
    expect(ok(mk({ s: { p2: [] } }))).toBe(false);
    const xp = (v: number): unknown => mk({ s: { p1: [{ character: 'curomo', xp: v }] } });
    expect(ok(xp(0))).toBe(true);
    expect(ok(xp(1_000_000_000))).toBe(true);
    expect(ok(xp(1_000_000_001))).toBe(false);
    expect(ok(xp(-1))).toBe(false);
    expect(ok(xp(NaN))).toBe(false);
    // 101 ticks need ceil(101 / HASH_INTERVAL) = 3 checkpoints, 100 need 2.
    const rle = (n: number): number[] => [0, n];
    expect(HASH_INTERVAL).toBe(50);
    expect(ok(mk({ h: { tickCount: 101 }, r: { inputs: [rle(101), rle(101)], hashes: [1, 2, 3] } }))).toBe(true);
    expect(ok(mk({ h: { tickCount: 101 }, r: { inputs: [rle(101), rle(101)], hashes: [1, 2] } }))).toBe(false);
    expect(ok(mk({ r: { hashes: [1, 2, 3] } }))).toBe(false);
    expect(ok(mk({ r: { hashes: [1, 'x'] } }))).toBe(false);
    expect(ok(mk({ r: { finalHash: undefined } }))).toBe(false);
  });

  it('input streams must sum to tickCount, stay in command range and respect the ruleset mask', () => {
    expect(ok(mk({ r: { inputs: [[0, 99], [0, 100]] } }))).toBe(false);
    expect(ok(mk({ r: { inputs: [[0, 101], [0, 100]] } }))).toBe(false);
    expect(ok(mk({ r: { inputs: [[0, 100]] } }))).toBe(false);
    expect(ok(mk({ r: { inputs: [[0, 0, 0, 100], [0, 100]] } }))).toBe(false);
    expect(ok(mk({ r: { inputs: [[0, 100, 0], [0, 100]] } }))).toBe(false);
    expect(ok(mk({ r: { inputs: [[CMD_MAX + 1, 100], [0, 100]] } }))).toBe(false);
    expect(ok(mk({ h: { tickCount: MAX_REPLAY_TICKS + 1 } }))).toBe(false);
    const classic = inputMaskFor({ rulesetArcade: false });
    expect(ok(mk({ r: { inputs: [[classic, 100], [0, 100]] } }))).toBe(true);
    const bit = 1 << 11;
    expect(classic & bit).toBe(0);
    expect(ok(mk({ r: { inputs: [[0, 100], [bit, 100]] } }))).toBe(false);
    expect(ok(mk({ r: { inputs: [[bit, 100], [0, 100]] } }))).toBe(false);
  });

  it('arcade flags widen the roster and mask; end note detail length is exact', () => {
    const arcadeFlags = encodeFlags({ ...DEFAULT_SIM_FLAGS, rulesetArcade: true });
    const extra = CHARACTERS.find((c) => !LEGACY_CHARACTERS.some((l) => l.id === c.id));
    expect(extra).toBeDefined();
    const id = extra?.id as string;
    const roster = [{ character: id, xp: 1 }];
    expect(ok(mk({ s: { p1: roster } }))).toBe(false);
    expect(ok(mk({ h: { flags: arcadeFlags }, s: { p1: roster } }))).toBe(true);
    const bit = 1 << 11;
    expect(ok(mk({ h: { flags: arcadeFlags }, r: { inputs: [[bit, 100], [0, 100]] } }))).toBe(true);
    const end = (detail: string): unknown => mk({ r: { end: { reason: 0, detail, tick: 0, winner: 1, resultSent: false } } });
    expect(ok(end('x'.repeat(REPLAY_END_DETAIL_MAX)))).toBe(true);
    expect(ok(end('x'.repeat(REPLAY_END_DETAIL_MAX + 1)))).toBe(false);
  });
});
