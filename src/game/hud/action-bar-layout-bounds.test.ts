import { describe, expect, it } from 'vitest';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../boot/viewport';
import { BAR_Y, MAX_SLOTS, SLOT_SIDE, slotX } from './action-bar';

// Moved from tests/e2e/display-1440p.spec.ts (e2e-trophy-move-shots-ghost-ccdr-1223): the action-bar slot rects the page read
// (`actionBarScreen`, logical px at zoom 1) stay inside the 1280x720 logical screen, whatever the window size scales it to.
describe('action bar slots stay inside the logical screen', () => {
  it('every possible slot fits 1280x720 (screen px = logical px x scale, so a fit here is a fit at 1080p and 1440p)', () => {
    for (let i = 0; i < MAX_SLOTS; i++) {
      expect(slotX(i)).toBeGreaterThanOrEqual(-1);
      expect(slotX(i) + SLOT_SIDE).toBeLessThanOrEqual(LOGICAL_WIDTH + 1);
      expect(BAR_Y + 1 + SLOT_SIDE).toBeLessThanOrEqual(LOGICAL_HEIGHT + 1);
    }
  });
});
