import { describe, expect, it } from 'vitest';
import { WIPE_MAX_MS, WIPE_MS, STAGE_FADE_MS, playSceneWipe, playStageFadeIn, playStageFadeOut, stageFadeDuration, wipeDuration } from './scene-wipe';

function cam() {
  const calls: string[] = [];
  return { calls, fadeIn: (...a: number[]) => calls.push('in:' + a.join(',')), fadeOut: (...a: number[]) => calls.push('out:' + a.join(',')) };
}

describe('scene-wipe audit 1218ab', () => {
  it('wipeDuration clamps, zeroes and rejects NaN/negatives', () => {
    expect(wipeDuration(false)).toBe(WIPE_MS);
    expect(wipeDuration(false, 100)).toBe(100);
    expect(wipeDuration(false, 999)).toBe(WIPE_MAX_MS);
    expect(wipeDuration(false, 0)).toBe(0);
    expect(wipeDuration(false, -5)).toBe(0);
    expect(wipeDuration(false, Number.NaN)).toBe(0);
    expect(wipeDuration(true, 100)).toBe(0);
  });
  it('playSceneWipe fades in from black only when motion allowed', () => {
    const c = cam();
    expect(playSceneWipe(c, false)).toBe(true);
    expect(c.calls).toEqual(['in:200,0,0,0']);
    const d = cam();
    expect(playSceneWipe(d, true)).toBe(false);
    expect(d.calls).toEqual([]);
  });
  it('stage fades use the 350 ms duration, the right direction, and skip under reduced motion', () => {
    expect(stageFadeDuration(false)).toBe(STAGE_FADE_MS);
    expect(stageFadeDuration(true)).toBe(0);
    const c = cam();
    expect(playStageFadeOut(c, false)).toBe(true);
    expect(playStageFadeIn(c, false)).toBe(true);
    expect(c.calls).toEqual(['out:350,0,0,0', 'in:350,0,0,0']);
    const d = cam();
    expect(playStageFadeOut(d, true)).toBe(false);
    expect(playStageFadeIn(d, true)).toBe(false);
    expect(d.calls).toEqual([]);
  });
});
