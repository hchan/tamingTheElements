import { describe, expect, it } from 'vitest';
import type { Element } from '@core/index';
import {
  AMBIENT_STATES, BLEND_FULL, CROSSFADE_TICKS, FIRST_CLEAR_MAX_TICKS, FIRST_CLEAR_MIN_TICKS, MAX_NON_CLEAR_RUN,
  STATE_MAX_TICKS, STATE_MIN_TICKS, ambientAt, ambientFromSim, sampleAmbient,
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

  it('keeps every state spell inside its length bounds', () => {
    for (const st of STAGES) for (let seed = 0; seed < 5; seed++) {
      const starts: number[] = [0];
      let prev = ambientAt(st, seed, 0).state;
      for (let t = 1; t < 40000; t++) {
        const s = ambientAt(st, seed, t);
        // A change of state (not of blend) marks a boundary; state is the new one from the first tick of a segment.
        if (s.state !== prev) { starts.push(t); prev = s.state; }
      }
      const first = starts[1] as number;
      expect(first).toBeGreaterThanOrEqual(FIRST_CLEAR_MIN_TICKS);
      expect(first).toBeLessThanOrEqual(FIRST_CLEAR_MAX_TICKS);
      for (let i = 2; i < starts.length; i++) {
        const len = (starts[i] as number) - (starts[i - 1] as number);
        expect(len).toBeGreaterThanOrEqual(STATE_MIN_TICKS);
        expect(len).toBeLessThanOrEqual(STATE_MAX_TICKS);
      }
    }
  });

  it('blend never decreases within a spell and a crossfading sample always names a different prev', () => {
    for (const st of STAGES) {
      let last = BLEND_FULL;
      let lastState = ambientAt(st, 11, 0).state;
      for (let t = 0; t < 20000; t++) {
        const s = ambientAt(st, 11, t);
        if (s.state === lastState) expect(s.blend).toBeGreaterThanOrEqual(last);
        if (s.blend < BLEND_FULL) expect(s.prev).not.toBe(s.state);
        last = s.blend;
        lastState = s.state;
      }
    }
  });

  it('negative ticks read as settled clear', () => {
    expect(ambientAt('air', 5, -1)).toEqual({ state: 'clear', prev: 'clear', blend: BLEND_FULL });
  });
});

describe('sampleAmbient (sim value wins, own schedule is the fallback)', () => {
  it('returns the view schedule unchanged without a sim value', () => {
    for (const stage of STAGES) for (const t of [0, 900, 1700, 4000]) expect(sampleAmbient(stage, 5, t)).toEqual(ambientAt(stage, 5, t));
  });

  it('maps every sim kind int to the matching view state and prefers it over the schedule', () => {
    const names = ['clear', 'heatHaze', 'ashFall', 'rain', 'storm', 'fog', 'dust', 'sandstorm', 'wind', 'lightning'];
    names.forEach((n, k) => { expect(sampleAmbient('fire', 5, 0, { kind: k, prev: 0, blend: 1000 }).state).toBe(n); });
    expect(sampleAmbient('water', 5, 0, { kind: 4, prev: 3, blend: 250 })).toEqual({ state: 'storm', prev: 'rain', blend: 250 });
  });

  it('clamps blend and reads an unknown kind as clear', () => {
    expect(ambientFromSim({ kind: 99, prev: -1, blend: 5000 })).toEqual({ state: 'clear', prev: 'clear', blend: BLEND_FULL });
    expect(ambientFromSim({ kind: 3, prev: 3, blend: -4 }).blend).toBe(0);
  });
});
