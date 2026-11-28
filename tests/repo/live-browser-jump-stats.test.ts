import { describe, expect, it } from 'vitest';
import { jumpStats, type FrameSample } from '../../tools/live-browser-match-lib';

describe('jumpStats', () => {
  it('returns zeros for no frames', () => {
    expect(jumpStats([], 10)).toEqual({ frames: 0, rawMax: 0, drawnMax: 0, rawOver: 0, drawnOver: 0 });
  });

  it('has no jumps on the first sample of a character', () => {
    const frames: FrameSample[][] = [[[1, 100, 100]]];
    expect(jumpStats(frames, 10)).toMatchObject({ frames: 1, rawMax: 0, drawnMax: 0 });
  });

  it('tracks max jump and counts jumps strictly over the threshold, raw vs drawn', () => {
    const frames: FrameSample[][] = [
      [[1, 0, 0]],
      [[1, 20, 5]],
      [[1, 25, 10]],
    ];
    expect(jumpStats(frames, 10)).toEqual({ frames: 3, rawMax: 20, drawnMax: 5, rawOver: 1, drawnOver: 0 });
  });

  it('does not count a jump exactly equal to the threshold', () => {
    const frames: FrameSample[][] = [[[1, 0, 0]], [[1, 10, 10]]];
    const r = jumpStats(frames, 10);
    expect(r.rawOver).toBe(0);
    expect(r.drawnOver).toBe(0);
    expect(r.rawMax).toBe(10);
  });

  it('keeps characters separate and skips NaN drawn samples without updating state', () => {
    const frames: FrameSample[][] = [
      [[1, 0, 0], [2, 100, 100]],
      [[1, 3, Number.NaN], [2, 150, 130]],
      [[1, 6, 4]],
    ];
    const r = jumpStats(frames, 10);
    expect(r.rawMax).toBe(50);
    expect(r.drawnMax).toBe(30);
    expect(r.rawOver).toBe(1);
    expect(r.drawnOver).toBe(1);
    expect(r.frames).toBe(3);
  });
});
