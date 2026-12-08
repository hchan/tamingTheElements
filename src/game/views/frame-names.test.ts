import { describe, expect, it } from 'vitest';
import { frameName, framesOf } from './character-view-parts';

type Sprite = Parameters<typeof framesOf>[0];
const sprite = (over: Record<string, unknown>): Sprite => ({ coords: [0, 0, 80, 80], ...over });

describe('framesOf', () => {
  it('returns the own frame list of the requested set', () => {
    const s = sprite({ leftFrames: [[1, 2]], rightFrames: [[3, 4]], upFrames: [[5, 6]], downFrames: [[7, 8]] });
    expect(framesOf(s, 'left')).toEqual([[1, 2]]);
    expect(framesOf(s, 'up')).toEqual([[5, 6]]);
    expect(framesOf(s, 'down')).toEqual([[7, 8]]);
    expect(framesOf(s, 'right')).toEqual([[3, 4]]);
  });

  it('falls back to the right frames when a set is missing or empty', () => {
    const s = sprite({ rightFrames: [[3, 4]], upFrames: [] });
    expect(framesOf(s, 'left')).toEqual([[3, 4]]);
    expect(framesOf(s, 'up')).toEqual([[3, 4]]);
  });

  it('is empty when there are no frames at all', () => {
    expect(framesOf(sprite({}), 'down')).toEqual([]);
  });
});

describe('frameName', () => {
  it('builds set+index names and returns the same string on repeat', () => {
    expect(frameName('left', 3)).toBe('left3');
    expect(frameName('down', 0)).toBe('down0');
    expect(frameName('left', 3)).toBe(frameName('left', 3));
  });
});
