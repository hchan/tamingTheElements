import { describe, expect, it } from 'vitest';
import { looksWest } from '../assets/native-facing';
import { harness, sheetsWith } from './pose-layer-test-kit';

// Owner 2026-12-20 (third report): "umbrel is facing the wrong way". Its painted sheet reads LEFT (the curled tendrils, the only
// head-like feature, are on the left), so it is native west: drawn mirrored when it looks east at a foe on its right.
describe('umbrel faces its foe in the arena (owner report 2026-12-20)', () => {
  const rows: [['idle', 'E']] = [['idle', 'E']]; // baked east side only; west is the mirror
  it('P1 umbrel left of its foe looks EAST: the painted sheet is drawn mirrored', () => {
    const h = harness({ arcade: true, vx: 0, sprite: 'umbrel', sheets: sheetsWith(rows, 'umbrel'), heroX: 100, foeX: 400 });
    h.sim.aim = 0;
    for (let i = 0; i < 5; i++) h.step(16);
    expect(h.img.flipX).toBe(true);
    expect(looksWest('umbrel', h.img.flipX)).toBe(false);
  });
  it('umbrel right of its foe looks WEST: drawn as painted', () => {
    const h = harness({ arcade: true, vx: 0, sprite: 'umbrel', sheets: sheetsWith(rows, 'umbrel'), heroX: 400, foeX: 100 });
    h.sim.aim = 4;
    for (let i = 0; i < 5; i++) h.step(16);
    expect(h.img.flipX).toBe(false);
    expect(looksWest('umbrel', h.img.flipX)).toBe(true);
  });
});
