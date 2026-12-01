import { describe, expect, it, vi } from 'vitest';
import { playSceneWipe, playStageFadeIn, playStageFadeOut, STAGE_FADE_MS, stageFadeDuration, WIPE_MAX_MS, wipeDuration, wipeReduced } from './scene-wipe';

describe('scene wipe', () => {
  it('is skipped under reduced motion', () => {
    expect(wipeDuration(true)).toBe(0);
    const cam = { fadeIn: vi.fn() };
    expect(playSceneWipe(cam, true)).toBe(false);
    expect(cam.fadeIn).not.toHaveBeenCalled();
  });
  it('is at most 250 ms and ignores bad durations', () => {
    expect(wipeDuration(false, 5000)).toBe(WIPE_MAX_MS);
    expect(wipeDuration(false, 0)).toBe(0);
    expect(wipeDuration(false, Number.NaN)).toBe(0);
    expect(wipeDuration(false)).toBeLessThanOrEqual(250);
  });
  it('fades in from black otherwise', () => {
    const cam = { fadeIn: vi.fn() };
    expect(playSceneWipe(cam, false)).toBe(true);
    expect(cam.fadeIn).toHaveBeenCalledWith(200, 0, 0, 0);
  });
  it('wipeReduced honours the pref or the OS and skips the OS query when the pref is set', () => {
    const os = vi.fn(() => false);
    expect(wipeReduced(true, os)).toBe(true);
    expect(os).not.toHaveBeenCalled();
    expect(wipeReduced(false, () => true)).toBe(true);
    expect(wipeReduced(false, os)).toBe(false);
  });
  it('World Tour stage fade lasts 300-400 ms both ways and is an instant cut under reduced motion', () => {
    expect(STAGE_FADE_MS).toBeGreaterThanOrEqual(300);
    expect(STAGE_FADE_MS).toBeLessThanOrEqual(400);
    expect(stageFadeDuration(true)).toBe(0);
    const cam = { fadeIn: vi.fn(), fadeOut: vi.fn() };
    expect(playStageFadeOut(cam, true)).toBe(false);
    expect(playStageFadeIn(cam, true)).toBe(false);
    expect(cam.fadeOut).not.toHaveBeenCalled();
    expect(cam.fadeIn).not.toHaveBeenCalled();
    expect(playStageFadeOut(cam, false)).toBe(true);
    expect(playStageFadeIn(cam, false)).toBe(true);
    expect(cam.fadeOut).toHaveBeenCalledWith(STAGE_FADE_MS, 0, 0, 0);
    expect(cam.fadeIn).toHaveBeenCalledWith(STAGE_FADE_MS, 0, 0, 0);
  });
});
