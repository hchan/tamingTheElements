import { describe, expect, it } from 'vitest';
import type { Element } from '@core/index';
import {
  AMBIENT_STATES, BLEND_FULL, CROSSFADE_TICKS, FIRST_CLEAR_MIN_TICKS, MAX_NON_CLEAR_RUN, ambientAt,
} from './ambient-weather';

const STAGES: readonly Element[] = ['fire', 'water', 'earth', 'air'];

/** Runs of constant state over the first `ticks` ticks. */
function segments(stage: Element, seed: number, ticks: number): string[] {
  const out: string[] = [];
  for (let t = 0; t < ticks; t += 10) {
    const s = ambientAt(stage, seed, t).state;
    if (out[out.length - 1] !== s) out.push(s);
  }
  return out;
}

describe('ambientAt', () => {
  it('is a pure function of (stage, seed, tick)', () => {
    for (const st of STAGES) expect(ambientAt(st, 7, 4321)).toEqual(ambientAt(st, 7, 4321));
  });

  it('starts clear and stays clear for the first 15 s', () => {
    for (const st of STAGES) for (let seed = 0; seed < 20; seed++) {
      expect(ambientAt(st, seed, 0)).toEqual({ state: 'clear', prev: 'clear', blend: BLEND_FULL });
      expect(ambientAt(st, seed, FIRST_CLEAR_MIN_TICKS - 1).state).toBe('clear');
    }
  });

  it('only uses the stage states, never repeats a non-clear state, and caps non-clear runs', () => {
    for (const st of STAGES) for (let seed = 0; seed < 10; seed++) {
      const seq = segments(st, seed, 60 * 50 * 20);
      let run = 0;
      seq.forEach((s, i) => {
        if (s === 'clear') { run = 0; return; }
        expect(AMBIENT_STATES[st]).toContain(s);
        expect(s).not.toBe(seq[i - 1]);
        run++;
        expect(run).toBeLessThanOrEqual(MAX_NON_CLEAR_RUN);
      });
      expect(seq.length).toBeGreaterThan(5);
    }
  });

  it('different seeds give different schedules', () => {
    const a = segments('water', 1, 100000).join();
    expect([2, 3, 4, 5].some((s) => segments('water', s, 100000).join() !== a)).toBe(true);
  });

  it('crossfades linearly over 3 s into each new state, from the previous one', () => {
    let t = 0;
    while (ambientAt('water', 3, t).state === 'clear') t++;
    const first = ambientAt('water', 3, t);
    expect(first.prev).toBe('clear');
    expect(first.blend).toBe(0);
    const mid = ambientAt('water', 3, t + CROSSFADE_TICKS / 2);
    expect(mid.blend).toBe(BLEND_FULL / 2);
    expect(ambientAt('water', 3, t + CROSSFADE_TICKS)).toMatchObject({ state: first.state, prev: first.state, blend: BLEND_FULL });
  });

  it('void has no ambient weather', () => {
    expect(ambientAt('void', 1, 5000).state).toBe('clear');
  });
});
