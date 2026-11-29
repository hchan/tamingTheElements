import { describe, expect, it, vi } from 'vitest';
import { playSceneWipe, WIPE_MAX_MS, wipeDuration, wipeReduced } from './scene-wipe';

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
});
