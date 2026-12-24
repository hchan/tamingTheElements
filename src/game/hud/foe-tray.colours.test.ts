import { describe, expect, it } from 'vitest';
import { FOE_COOLING_COLOR, FOE_LABEL_COLOR, FOE_OK_COLOR, FOE_TRAY_ALPHA, foeSegments } from './foe-tray';

// Pins e2e foe-tray-shot.spec.ts: the tray draws the FOE label plus ability chips in its three colours (the spec counted pixels of
// these exact colours under the foe meter), visible (non-zero alpha) in a normal match.
describe('foe tray draws its three colours', () => {
  it('keeps the label, ready and cooling colours the shot measured', () => {
    expect(FOE_LABEL_COLOR).toBe('#9a8fb0');
    expect(FOE_OK_COLOR).toBe('#9fb89a');
    expect(FOE_COOLING_COLOR).toBe('#e0a050');
  });
  it('a foe with a cooling ability and a ready Dash draws label plus both chip colours, visibly', () => {
    const segs = foeSegments([{ name: 'Fireball', left: 100 }, { name: 'Dash', left: 0 }]);
    expect(segs.map((s) => s.color)).toEqual([FOE_LABEL_COLOR, FOE_COOLING_COLOR, FOE_OK_COLOR]);
    expect(FOE_TRAY_ALPHA).toBeGreaterThan(0.5);
    expect(segs.every((s) => s.alpha > 0)).toBe(true);
  });
});
