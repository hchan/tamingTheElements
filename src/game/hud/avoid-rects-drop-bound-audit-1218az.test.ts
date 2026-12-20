import { describe, expect, it } from 'vitest';
import { drop, type AvoidRect } from './avoid-rects';

describe('drop maxBottom bound audit (1218az)', () => {
  const rect: AvoidRect = { x: 80, y: 100, w: 40, h: 30 };
  // Dropping under the rect lands at rect.y + rect.h + gap + h = 100 + 30 + 4 + 20 = 154.

  it('lands exactly on maxBottom when that is the drop target', () => {
    expect(drop(100, 120, 10, 20, [rect], 1, 4, 154)).toBe(154);
  });

  it('stays put when the drop would pass maxBottom by one', () => {
    expect(drop(100, 120, 10, 20, [rect], 1, 4, 153)).toBe(120);
  });
});
