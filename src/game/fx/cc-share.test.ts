import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import type { CcTracker } from './cc-fx';
import { shareCcTracker, sharedCcTracker } from './cc-share';

const scene = (): Phaser.Scene => ({}) as Phaser.Scene;
const tracker = (): CcTracker => ({}) as CcTracker;

describe('cc-share', () => {
  it('returns the tracker that was shared for a scene', () => {
    const s = scene();
    const t = tracker();
    shareCcTracker(s, t);
    expect(sharedCcTracker(s)).toBe(t);
  });

  it('returns undefined for an unknown scene', () => {
    expect(sharedCcTracker(scene())).toBeUndefined();
  });

  it('keeps two scenes isolated', () => {
    const a = scene();
    const b = scene();
    const ta = tracker();
    const tb = tracker();
    shareCcTracker(a, ta);
    shareCcTracker(b, tb);
    expect(sharedCcTracker(a)).toBe(ta);
    expect(sharedCcTracker(b)).toBe(tb);
  });
});
