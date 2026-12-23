import { describe, expect, it } from 'vitest';
import {
  AMBIENT_BLEND_FULL, AMBIENT_CROSSFADE_TICKS, AMBIENT_FIRST_MAX_TICKS, AMBIENT_FIRST_MIN_TICKS, AMBIENT_MAX_RUN, AMBIENT_MAX_TICKS,
  AMBIENT_MIN_TICKS, AMBIENT_POOL, AmbientKind, ambientAt, ambientInto,
} from './ambient-weather';

interface Spell { readonly start: number; readonly kind: number; }

/** Spell starts (a tick where `kind` changes, or a same-kind change shows as prev differing) over `n` ticks. */
function spells(stage: number, seed: number, n: number): Spell[] {
  const out: Spell[] = [{ start: 0, kind: ambientAt(stage, seed, 0).kind }];
  for (let t = 1; t < n; t++) {
    const a = ambientAt(stage, seed, t);
    if (a.blend < AMBIENT_BLEND_FULL && ambientAt(stage, seed, t - 1).blend >= a.blend) out.push({ start: t, kind: a.kind });
  }
  return out;
}

describe('ambient weather schedule: pinned values', () => {
  it('pins the kind transitions of four stage/seed pairs', () => {
    const pins: [number, number, string][] = [
      [1, 7, '0:0 1336:2 3129:1 5054:0 6363:1 7584:2 8965:0 10028:2 11587:1 13036:0'],
      [2, 7, '0:0 1439:5 2480:3 4087:0 5421:3 6625:4 7852:0 9675:4 10710:3 12001:0 13068:5'],
      [3, 123, '0:0 1037:7 2839:6 4607:0 5722:7 7063:0 9022:6 10832:0 12189:6 13962:7'],
      [4, 99999, '0:0 757:9 2757:8 4557:0 6233:9 7906:8 9068:0 10520:8 12487:0'],
    ];
    for (const [stage, seed, want] of pins) {
      let last = -1;
      const rows: string[] = [];
      for (let t = 0; t < 14000; t++) {
        const k = ambientAt(stage, seed, t).kind;
        if (k !== last) { rows.push(String(t) + ':' + String(k)); last = k; }
      }
      expect(rows.join(' ')).toBe(want);
    }
  });

  it('crossfades linearly over 150 ticks and then reports prev = kind', () => {
    // stage 2 seed 7: the first spell ends at tick 1439, the next kind is fog (5).
    expect(ambientAt(2, 7, 1438)).toEqual({ kind: 0, prev: 0, blend: AMBIENT_BLEND_FULL });
    expect(ambientAt(2, 7, 1439)).toEqual({ kind: 5, prev: 0, blend: 0 });
    expect(ambientAt(2, 7, 1440)).toEqual({ kind: 5, prev: 0, blend: 6 });
    expect(ambientAt(2, 7, 1499)).toEqual({ kind: 5, prev: 0, blend: 400 });
    expect(ambientAt(2, 7, 1439 + AMBIENT_CROSSFADE_TICKS - 1)).toEqual({ kind: 5, prev: 0, blend: 993 });
    expect(ambientAt(2, 7, 1439 + AMBIENT_CROSSFADE_TICKS)).toEqual({ kind: 5, prev: 5, blend: AMBIENT_BLEND_FULL });
    // The next change (2480, rain) fades from fog, not from clear.
    expect(ambientAt(2, 7, 2480)).toEqual({ kind: 3, prev: 5, blend: 0 });
    expect(ambientAt(2, 7, 2555)).toEqual({ kind: 3, prev: 5, blend: 500 });
  });

  it('the first spell has no fade even where a later spell would', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      for (let t = 0; t < AMBIENT_FIRST_MIN_TICKS; t++) {
        expect(ambientAt(1, seed, t)).toEqual({ kind: AmbientKind.clear, prev: AmbientKind.clear, blend: AMBIENT_BLEND_FULL });
      }
    }
  });
});

describe('ambient weather schedule: rules over many seeds', () => {
  it('first spell is clear and lasts 750..1500, later ones 1000..2000', () => {
    let sawFirstShort = false;
    for (let seed = 1; seed <= 40; seed++) {
      for (const stage of [1, 2, 3, 4]) {
        const sp = spells(stage, seed, 14_000);
        expect(sp[0]?.kind).toBe(AmbientKind.clear);
        const firstLen = (sp[1]?.start ?? 0) - 0;
        expect(firstLen).toBeGreaterThanOrEqual(AMBIENT_FIRST_MIN_TICKS);
        expect(firstLen).toBeLessThanOrEqual(AMBIENT_FIRST_MAX_TICKS);
        if (firstLen < AMBIENT_MIN_TICKS) sawFirstShort = true;
        for (let i = 2; i < sp.length - 1; i++) {
          const len = (sp[i + 1]?.start ?? 0) - (sp[i]?.start ?? 0);
          expect(len).toBeGreaterThanOrEqual(AMBIENT_MIN_TICKS);
          expect(len).toBeLessThanOrEqual(AMBIENT_MAX_TICKS);
        }
      }
    }
    expect(sawFirstShort).toBe(true);
  });

  it('never repeats a non-clear kind, runs at most AMBIENT_MAX_RUN, stays in the stage pool, and uses the whole pool', () => {
    const used = new Map<number, Set<number>>();
    let sawClearAfterOne = false;
    let sawRunOfMax = false;
    for (let seed = 1; seed <= 60; seed++) {
      for (const stage of [1, 2, 3, 4]) {
        const pool = AMBIENT_POOL[stage] ?? [];
        const sp = spells(stage, seed, 30_000);
        let run = 0;
        for (let i = 1; i < sp.length; i++) {
          const k = sp[i]?.kind ?? -1;
          const p = sp[i - 1]?.kind ?? -1;
          if (k === AmbientKind.clear) {
            if (run === 1) sawClearAfterOne = true;
            if (run === AMBIENT_MAX_RUN) sawRunOfMax = true;
            run = 0;
            continue;
          }
          expect(pool).toContain(k);
          expect(k).not.toBe(p);
          run++;
          expect(run).toBeLessThanOrEqual(AMBIENT_MAX_RUN);
          const set = used.get(stage) ?? new Set<number>();
          set.add(k);
          used.set(stage, set);
        }
      }
    }
    expect(sawClearAfterOne).toBe(true);
    expect(sawRunOfMax).toBe(true);
    for (const stage of [1, 2, 3, 4]) expect([...(used.get(stage) ?? [])].sort((a, b) => a - b)).toEqual([...(AMBIENT_POOL[stage] ?? [])].sort((a, b) => a - b));
  });

  it('a clear spell is always followed by a non-clear one', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const sp = spells(3, seed, 30_000);
      for (let i = 1; i < sp.length; i++) if (sp[i - 1]?.kind === AmbientKind.clear) expect(sp[i]?.kind).not.toBe(AmbientKind.clear);
    }
  });

  it('different stages and seeds give different schedules', () => {
    const first = (stage: number, seed: number): number => spells(stage, seed, 3000)[1]?.start ?? 0;
    const lens = new Set<number>();
    for (let seed = 1; seed <= 20; seed++) lens.add(first(1, seed));
    expect(lens.size).toBeGreaterThan(10);
    expect(first(1, 7)).toBe(1336);
    expect(first(2, 7)).toBe(1439);
  });
});

describe('ambient weather: edges and the sampler contract', () => {
  it('stage 0, unknown stages and negative ticks are clear', () => {
    for (const stage of [0, 5, 9, -1]) expect(ambientAt(stage, 7, 5000)).toEqual({ kind: 0, prev: 0, blend: AMBIENT_BLEND_FULL });
    expect(ambientAt(2, 7, -1)).toEqual({ kind: 0, prev: 0, blend: AMBIENT_BLEND_FULL });
    expect(ambientAt(2, 7, -5000)).toEqual({ kind: 0, prev: 0, blend: AMBIENT_BLEND_FULL });
  });

  it('ambientInto writes three ints at the offset and leaves the rest alone', () => {
    const out = new Int32Array(8).fill(-7);
    ambientInto(out, 2, 2, 7, 1499);
    expect(Array.from(out)).toEqual([-7, -7, 5, 0, 400, -7, -7, -7]);
    const clear = new Int32Array(5).fill(-7);
    ambientInto(clear, 1, 0, 7, 1499);
    expect(Array.from(clear)).toEqual([-7, 0, 0, AMBIENT_BLEND_FULL, -7]);
  });

  it('ambientAt is repeatable (scratch reuse does not leak between calls)', () => {
    const a = ambientAt(2, 7, 1499);
    ambientAt(4, 99999, 757);
    expect(a).toEqual({ kind: 5, prev: 0, blend: 400 });
    expect(ambientAt(2, 7, 1499)).toEqual(a);
  });
});
