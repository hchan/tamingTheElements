import { describe, expect, it } from 'vitest';
import { COMBO_GAP, newPlaceOut, newPlaceState, overlapsAny, placeCombo } from './combo-anchor';
import type { HudRect } from './arcade-hud';

const FRAME: HudRect = { x: 0, y: 0, w: 1280, h: 800 };

describe('placeCombo beside the lesson card with an orb row at each side', () => {
  it('uses the clear row under the orbs instead of giving up', () => {
    const w = 120;
    const h = 60;
    // Over the victim: a chip that sets the ceiling, and a card too tall to lift over or drop under.
    const chip: HudRect = { x: 590, y: 100, w: 100, h: 60 };
    const card: HudRect = { x: 600, y: 160, w: 80, h: 640 };
    // At the sides: orb rows level with the natural spot. Lifting over them leaves the screen's ceiling, so only below them is free.
    const orbs: HudRect[] = [{ x: 16, y: 100, w: 558, h: 50 }, { x: 706, y: 100, w: 558, h: 50 }];
    const obstacles = [card, ...orbs];
    const o = placeCombo(
      newPlaceState(),
      { headX: 640, b0: 170, w, h, frame: FRAME, ceilRects: [chip], ceilCount: 1, obstacles, count: obstacles.length, fresh: true, reduced: false, dtMs: 16 },
      { x: 560, y: 178, w: 160, h: 100 },
      newPlaceOut(),
    );
    expect(o.stuck).toBe(false);
    expect(Math.abs(o.targetX - 640)).toBeGreaterThan(w / 2);
    expect(overlapsAny(o.targetX, o.targetY, w / 2, h, obstacles, obstacles.length, COMBO_GAP - 0.01)).toBe(false);
  });
});
