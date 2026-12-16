import { describe, expect, it, vi } from 'vitest';
import { playSceneWipe, playStageFadeIn, playStageFadeOut, STAGE_FADE_MS, stageFadeDuration, WIPE_MAX_MS, wipeDuration } from './scene-wipe';
import { getPrefs, setSavedPrefs } from '../platform/a11y/prefs';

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
    expect(WIPE_MAX_MS).toBe(250);
    expect(wipeDuration(false, 250)).toBe(250);
  });
  it('fades in from black otherwise', () => {
    const cam = { fadeIn: vi.fn() };
    expect(playSceneWipe(cam, false)).toBe(true);
    expect(cam.fadeIn).toHaveBeenCalledWith(200, 0, 0, 0);
  });
  it('the resolved pref follows the resolved pref: explicit off wins on a reduced-motion OS, unset follows the OS', () => {
    const osReduced = { reduceMotion: true, highContrast: false };
    setSavedPrefs({ reduceMotion: false });
    expect(getPrefs(osReduced).reduceMotion).toBe(false);
    setSavedPrefs({ reduceMotion: true });
    expect(getPrefs({ reduceMotion: false, highContrast: false }).reduceMotion).toBe(true);
    setSavedPrefs({});
    expect(getPrefs(osReduced).reduceMotion).toBe(true);
    expect(getPrefs({ reduceMotion: false, highContrast: false }).reduceMotion).toBe(false);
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
