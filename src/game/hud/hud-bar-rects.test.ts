import { describe, expect, it } from 'vitest';
import { hudBarRects } from './hud-bar-rects';
import { HUD_HEIGHT } from './bars';

describe('hudBarRects', () => {
  it('arcade: life bars span 120..580 and 700..1160, SUPER rows sit under them toward the centre', () => {
    const [a, b] = hudBarRects(true);
    expect(a.life).toEqual({ x: 120, y: 11, w: 460, h: 18 });
    expect(b.life).toEqual({ x: 700, y: 11, w: 460, h: 18 });
    expect(a.super).toEqual({ x: 490, y: 40, w: 90, h: 10 });
    expect(b.super).toEqual({ x: 700, y: 40, w: 90, h: 10 });
  });

  it('every bar stays inside the top 100 px block and the 1280 width', () => {
    for (const arcade of [true, false]) {
      for (const s of hudBarRects(arcade)) {
        for (const r of [s.life, s.super]) {
          if (!r) continue;
          expect(r.y).toBeGreaterThanOrEqual(0);
          expect(r.y + r.h).toBeLessThanOrEqual(HUD_HEIGHT);
          expect(r.x).toBeGreaterThanOrEqual(0);
          expect(r.x + r.w).toBeLessThanOrEqual(1280);
        }
      }
    }
  });

  it('classic: the main bars mirror per side and carry no SUPER row', () => {
    const [a, b] = hudBarRects(false);
    expect(a.super).toBeNull();
    expect(b.super).toBeNull();
    expect(b.life.x - a.life.x).toBe(640);
    expect(a.life.w).toBe(b.life.w);
  });
});
