import { describe, expect, it } from 'vitest';
import { STAGE_FADE_MS, WIPE_MAX_MS, WIPE_MS, playSceneWipe, playStageFadeIn, playStageFadeOut, stageFadeDuration, wipeDuration } from './scene-wipe';

const cam = () => {
  const calls: unknown[][] = [];
  return { calls, fadeIn: (...a: unknown[]) => calls.push(['in', ...a]), fadeOut: (...a: unknown[]) => calls.push(['out', ...a]) };
};

describe('scene-wipe exact values (1218bv)', () => {
  it('pins constants', () => {
    expect([WIPE_MS, WIPE_MAX_MS, STAGE_FADE_MS]).toEqual([200, 250, 350]);
  });
  it('wipeDuration clamps and skips', () => {
    expect(wipeDuration(false)).toBe(200);
    expect(wipeDuration(true)).toBe(0);
    expect(wipeDuration(false, 0)).toBe(0);
    expect(wipeDuration(false, -5)).toBe(0);
    expect(wipeDuration(false, Number.NaN)).toBe(0);
    expect(wipeDuration(false, 1)).toBe(1);
    expect(wipeDuration(false, 250)).toBe(250);
    expect(wipeDuration(false, 900)).toBe(250);
  });
  it('plays fades to black', () => {
    const a = cam();
    expect(playSceneWipe(a, false)).toBe(true);
    expect(a.calls).toEqual([['in', 200, 0, 0, 0]]);
    const b = cam();
    expect(playSceneWipe(b, true)).toBe(false);
    expect(b.calls).toEqual([]);
  });
  it('stage fades', () => {
    expect(stageFadeDuration(false)).toBe(350);
    expect(stageFadeDuration(true)).toBe(0);
    const o = cam();
    expect(playStageFadeOut(o, false)).toBe(true);
    expect(o.calls).toEqual([['out', 350, 0, 0, 0]]);
    const i = cam();
    expect(playStageFadeIn(i, false)).toBe(true);
    expect(i.calls).toEqual([['in', 350, 0, 0, 0]]);
    const r = cam();
    expect(playStageFadeOut(r, true)).toBe(false);
    expect(playStageFadeIn(r, true)).toBe(false);
    expect(r.calls).toEqual([]);
  });
});
