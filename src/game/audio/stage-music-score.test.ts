import { describe, expect, it } from 'vitest';
import {
  MUSIC_ELEMENTS,
  type MusicNote,
  SCORES,
  STEPS_PER_BAR,
  loopMs,
  loopSteps,
  stepStartMs,
  stepsFor,
} from './stage-music-score';

describe('stage music score', () => {
  it('covers the five elements with tempo 70-130, a scale and looped bars', () => {
    expect(MUSIC_ELEMENTS).toHaveLength(5);
    for (const e of MUSIC_ELEMENTS) {
      const s = SCORES[e];
      expect(s.bpm).toBeGreaterThanOrEqual(70);
      expect(s.bpm).toBeLessThanOrEqual(130);
      expect(s.scale.length).toBeGreaterThanOrEqual(5);
      expect(s.bass.length).toBeGreaterThan(0);
      expect(s.pad.length).toBe(s.bass.length);
      for (const bar of [...s.bass, ...s.pad]) expect(bar).toHaveLength(STEPS_PER_BAR);
      expect(stepsFor(e, 0, loopMs(e)).length).toBeGreaterThan(0);
    }
  });

  it('no two elements share scale and tempo', () => {
    const keys = MUSIC_ELEMENTS.map((e) => `${String(SCORES[e].bpm)}|${SCORES[e].scale.join(',')}`);
    expect(new Set(keys).size).toBe(MUSIC_ELEMENTS.length);
  });

  it('is pure and deterministic', () => {
    for (const e of MUSIC_ELEMENTS) {
      const a = stepsFor(e, 123, 9876);
      expect(a.length).toBeGreaterThan(0);
      expect(stepsFor(e, 123, 9876)).toEqual(a);
    }
  });

  it('loops seamlessly: notes one loop later are the same shifted by loopMs', () => {
    for (const e of MUSIC_ELEMENTS) {
      const L = loopMs(e);
      const first = stepsFor(e, 0, L);
      const second = stepsFor(e, L, 2 * L).map((n) => ({ ...n, startMs: n.startMs - L }));
      expect(second).toEqual(first);
      expect(L).toBe(stepStartMs(e, loopSteps(e)));
      // third loop too, so a drifting step clock would show
      const third = stepsFor(e, 7 * L, 8 * L).map((n) => ({ ...n, startMs: n.startMs - 7 * L }));
      expect(third).toEqual(first);
    }
  });

  it('windows tile with no gap or overlap', () => {
    for (const e of MUSIC_ELEMENTS) {
      const whole = stepsFor(e, 0, 5000);
      const parts = [...stepsFor(e, 0, 777), ...stepsFor(e, 777, 3001), ...stepsFor(e, 3001, 5000)];
      expect(parts).toEqual(whole);
      expect(whole.length).toBeGreaterThan(0);
      for (const n of whole) {
        expect(n.startMs).toBeGreaterThanOrEqual(0);
        expect(n.startMs).toBeLessThan(5000);
        expect(Number.isInteger(n.startMs) && Number.isInteger(n.durMs)).toBe(true);
        expect(n.durMs).toBeGreaterThan(0);
      }
    }
  });

  it('empty or reversed window returns nothing; negative from is clamped', () => {
    expect(stepsFor('fire', 500, 500)).toEqual([]);
    expect(stepsFor('fire', 900, 100)).toEqual([]);
    expect(stepsFor('fire', -1000, 1)).toEqual(stepsFor('fire', 0, 1));
  });

  it('first note of each element is a bass root at ms 0', () => {
    for (const e of MUSIC_ELEMENTS) {
      const n = stepsFor(e, 0, 1)[0] as MusicNote;
      expect(n).toMatchObject({ voice: 'bass', startMs: 0, midi: SCORES[e].rootMidi });
    }
  });

  it('pads ring until the next pad note or the bar end', () => {
    const pads = stepsFor('fire', 0, loopMs('fire')).filter((n) => n.voice === 'pad');
    // fire bar 1 pad: notes at steps 0 and 4, each ringing 4 steps
    expect(pads[0]).toMatchObject({ startMs: 0, durMs: stepStartMs('fire', 4) });
    expect(pads[1]).toMatchObject({
      startMs: stepStartMs('fire', 4),
      durMs: stepStartMs('fire', 8) - stepStartMs('fire', 4),
    });
    // water bar 1 pad: last note at step 6 rings to the bar end (2 steps)
    const w = stepsFor('water', 0, loopMs('water')).filter((n) => n.voice === 'pad');
    expect(w[1]).toMatchObject({
      startMs: stepStartMs('water', 6),
      durMs: stepStartMs('water', 8) - stepStartMs('water', 6),
    });
  });

  it('notes stay on the scale', () => {
    for (const e of MUSIC_ELEMENTS) {
      const s = SCORES[e];
      for (const n of stepsFor(e, 0, loopMs(e))) {
        expect(s.scale).toContain((((n.midi - s.rootMidi) % 12) + 12) % 12);
      }
    }
  });
});
