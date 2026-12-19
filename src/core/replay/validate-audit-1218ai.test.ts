import { describe, expect, it } from 'vitest';
import { HASH_INTERVAL, REPLAY_END_DETAIL_MAX } from './format';
import { MAX_REPLAY_TICKS, validateReplay } from './validate';

type Rec = Record<string, unknown>;
const base = (): Rec => ({
  header: {
    simVersion: 1,
    seed: 7,
    flags: '',
    setup: { chapter: 3, difficulty: 0.85, p1: [{ character: 'curomo', xp: 10 }], p2: [{ character: 'dummy', xp: 5 }] },
    tickCount: 100,
  },
  inputs: [[0, 100], [16, 60, 0, 40]],
  hashes: [1, 2],
  finalHash: 3,
});
const hd = (r: Rec): Rec => r['header'] as Rec;
const st = (r: Rec): Rec => hd(r)['setup'] as Rec;
const ok = (fn: (r: Rec) => void): boolean => {
  const r = base();
  fn(r);
  return validateReplay(r).ok;
};

describe('validate audit 1218ai', () => {
  it('numeric header boundaries are inclusive', () => {
    expect(validateReplay(base()).ok).toBe(true);
    expect(ok((r) => (hd(r)['simVersion'] = 1_000_000))).toBe(true);
    expect(ok((r) => (hd(r)['simVersion'] = 1_000_001))).toBe(false);
    expect(ok((r) => (hd(r)['simVersion'] = -1))).toBe(false);
    expect(ok((r) => (hd(r)['seed'] = 0xffffffff))).toBe(true);
    expect(ok((r) => (hd(r)['seed'] = 0))).toBe(true);
    expect(ok((r) => (hd(r)['seed'] = 0x100000000))).toBe(false);
    expect(ok((r) => (hd(r)['seed'] = -1))).toBe(false);
    expect(ok((r) => (st(r)['chapter'] = 1))).toBe(true);
    expect(ok((r) => (st(r)['chapter'] = 5))).toBe(true);
    expect(ok((r) => (st(r)['chapter'] = 0))).toBe(false);
    expect(ok((r) => (st(r)['chapter'] = 6))).toBe(false);
    expect(ok((r) => (st(r)['difficulty'] = 0.1))).toBe(true);
    expect(ok((r) => (st(r)['difficulty'] = 3))).toBe(true);
    expect(ok((r) => (st(r)['difficulty'] = 0.09))).toBe(false);
    expect(ok((r) => (st(r)['difficulty'] = 3.01))).toBe(false);
    expect(ok((r) => (hd(r)['flags'] = 'x'.repeat(201)))).toBe(false);
    expect(ok((r) => (hd(r)['cheats'] = 'no'))).toBe(false);
    expect(ok((r) => (hd(r)['cheats'] = false))).toBe(true);
  });

  it('roster size, xp and character bounds', () => {
    const m = (xp: number): unknown => ({ character: 'curomo', xp });
    expect(ok((r) => (st(r)['p1'] = [m(0)]))).toBe(true);
    expect(ok((r) => (st(r)['p1'] = [m(1_000_000_000)]))).toBe(true);
    expect(ok((r) => (st(r)['p1'] = [m(1_000_000_001)]))).toBe(false);
    expect(ok((r) => (st(r)['p1'] = [m(-1)]))).toBe(false);
    expect(ok((r) => (st(r)['p1'] = [m(Infinity)]))).toBe(false);
    expect(ok((r) => (st(r)['p1'] = []))).toBe(false);
    expect(ok((r) => (st(r)['p2'] = []))).toBe(false);
    expect(ok((r) => (st(r)['p2'] = [{ character: 'nobody', xp: 1 }]))).toBe(false);
    expect(ok((r) => (st(r)['p1'] = [{ xp: 1 }]))).toBe(false);
    expect(ok((r) => (st(r)['p1'] = [m(1), m(2), m(3), m(4), m(5), m(6), m(7), m(8), m(9), m(10), m(11), m(12), m(13), m(14), m(15), m(16), m(17), m(18), m(19), m(20)]))).toBe(false);
    const res = (() => {
      const r = base();
      st(r)['p2'] = [];
      return validateReplay(r);
    })();
    expect(res.ok ? "" : res.message).toMatch(/^The replay is invalid: enemy team must list 1 to \d+ characters\.$/);
  });

  it('input streams: lengths, run bounds, hashes and checkpoints', () => {
    expect(ok((r) => (r['inputs'] = [[0, 100]]))).toBe(false);
    expect(ok((r) => (r['inputs'] = [[0, 100], [0, 99]]))).toBe(false);
    expect(ok((r) => (r['inputs'] = [[0, 100], [0]]))).toBe(false);
    expect(ok((r) => (r['inputs'] = [[0, 100], [0, 0, 0, 100]]))).toBe(false);
    expect(ok((r) => (r['inputs'] = [[0, 100], [0, 1.5, 0, 98.5]]))).toBe(false);
    expect(ok((r) => (r['inputs'] = [[0, 100], [-1, 100]]))).toBe(false);
    expect(ok((r) => (r['inputs'] = [[0, 100], [0, 50, 0, 50]]))).toBe(true);
    expect(ok((r) => (r['hashes'] = [1]))).toBe(false);
    expect(ok((r) => (r['inputs'] = [[0, 100], [0, 100], [0, 100]]))).toBe(false);
    expect(ok((r) => { hd(r)['tickCount'] = MAX_REPLAY_TICKS; r['inputs'] = [[0, MAX_REPLAY_TICKS], [0, MAX_REPLAY_TICKS]]; r['hashes'] = new Array<number>(Math.ceil(MAX_REPLAY_TICKS / HASH_INTERVAL)).fill(0); })).toBe(true);
    expect(ok((r) => (r['hashes'] = [1, 2, 3]))).toBe(false);
    expect(ok((r) => (r['hashes'] = [1, 'x']))).toBe(false);
    expect(ok((r) => delete r['finalHash'])).toBe(false);
    expect(ok((r) => (hd(r)['tickCount'] = -1))).toBe(false);
    expect(ok((r) => (hd(r)['tickCount'] = MAX_REPLAY_TICKS + 1))).toBe(false);
  });

  it('end note bounds', () => {
    const e = (o: Rec): boolean => ok((r) => (r['end'] = { reason: 0, detail: '', tick: 0, ...o }));
    expect(e({})).toBe(true);
    expect(e({ reason: 3 })).toBe(true);
    expect(e({ reason: 4 })).toBe(false);
    expect(e({ reason: -1 })).toBe(false);
    expect(e({ detail: 'x'.repeat(REPLAY_END_DETAIL_MAX) })).toBe(true);
    expect(e({ detail: 'x'.repeat(REPLAY_END_DETAIL_MAX + 1) })).toBe(false);
    expect(e({ detail: 5 })).toBe(false);
    expect(e({ tick: -1 })).toBe(false);
    expect(ok((r) => (r['end'] = []))).toBe(false);
  });
});
