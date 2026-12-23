import { describe, expect, it } from 'vitest';
import { chipClearX, chipClearY } from './hazard-view';

// Moved from tests/e2e/hazard-foe-overlap.spec.ts (e2e-trophy-move-weather-overlap-1223): "the gust chip label must clear every
// fighter's padded box". The e2e puts the foe at the lane centre; here every foe position across a lane is swept and the resulting
// chip rect is intersected with the foes by hand.
const W = 200;
const H = 30;
const LANE = { x: 300, w: 400, y: 200, h: 300 };
const meets = (c: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }): boolean =>
  c.x + W / 2 > r.x && c.x - W / 2 < r.x + r.w && c.y + H / 2 > r.y && c.y - H / 2 < r.y + r.h;

describe('hazard chip vs fighters standing in the lane (hazard-foe-overlap.spec)', () => {
  it('chipClearY lifts or drops the chip off a foe at every height in the lane', () => {
    const cx = LANE.x + LANE.w / 2;
    for (let fy = LANE.y; fy <= LANE.y + LANE.h; fy += 20) {
      const foe = { x: cx - 20, y: fy, w: 40, h: 80 };
      const cy = chipClearY(cx, fy + 40, W, H, [foe], 100, 720);
      expect(meets({ x: cx, y: cy }, foe), `foe y ${String(fy)}`).toBe(false);
    }
  });
  it('chipClearX slides the chip off a foe at every x in the lane', () => {
    const cy = LANE.y + LANE.h / 2;
    for (let fx = LANE.x; fx <= LANE.x + LANE.w; fx += 20) {
      const foe = { x: fx, y: cy - 40, w: 40, h: 80 };
      const cx = chipClearX(fx + 20, cy, W, H, [foe], 100, 900);
      expect(meets({ x: cx, y: cy }, foe), `foe x ${String(fx)}`).toBe(false);
    }
  });
  it('both fighters in the lane: the chip clears both when a side fits', () => {
    const cy = 340;
    const foes = [{ x: 380, y: 300, w: 40, h: 80 }, { x: 560, y: 300, w: 40, h: 80 }];
    const cx = chipClearX(490, cy, 100, H, foes, 100, 900);
    for (const f of foes) expect(cx + 50 > f.x && cx - 50 < f.x + f.w, `foe ${String(f.x)}`).toBe(false);
  });
});
