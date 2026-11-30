import { describe, expect, it } from 'vitest';
import { EntityFlag } from '@core/index';
import { type Harness, harness } from './pose-layer-test-kit';

/** A character that has been walking, then hidden (dead or benched), then returned 60 px away (under TELEPORT_PX) standing still. */
function walkThenHideThenReturn(flag: number, jump = 60): { h: Harness; hidden: number } {
  const h = harness({ arcade: true });
  for (let i = 0; i < 40; i++) h.step(20);
  h.c.flags = flag;
  h.step(20);
  const hidden = h.layer.sheetProbe().characters.length;
  h.sim.vx = 0;
  h.c.flags = 0;
  h.c.x += jump;
  h.c.px = h.c.x;
  return { h, hidden };
}

describe('PoseLayer per-slot smoothing', () => {
  it('a dead or benched character drops out of the drawn set and is drawn again on return', () => {
    for (const flag of [EntityFlag.dead, EntityFlag.benched]) {
      const { h, hidden } = walkThenHideThenReturn(flag);
      expect(hidden).toBe(0);
      h.step(20);
      expect(h.layer.sheetProbe().characters).toHaveLength(1);
    }
  });

  it('a slot that comes back from dead or benched does not inherit the last position, so a short jump is no walk', () => {
    for (const flag of [EntityFlag.dead, EntityFlag.benched]) {
      const { h } = walkThenHideThenReturn(flag);
      const twin = walkThenHideThenReturn(flag, 0).h; // the same hide, back at the same spot
      for (let i = 0; i < 4; i++) { h.step(20); twin.step(20); }
      // the 60 px are not walked: the walk phase and lean match a character that came back without moving
      expect(h.img.frame.name).toBe(twin.img.frame.name);
      expect(Math.abs(h.img.rotation - twin.img.rotation)).toBeLessThan(0.02);
      expect(h.layer.sheetProbe().characters[0]?.back).toBe(0);
    }
  });

  it('control: without a hide in between, the same 60 px jump does read as motion', () => {
    const h = harness({ arcade: true });
    for (let i = 0; i < 40; i++) h.step(20);
    h.sim.vx = 0;
    h.c.x += 60;
    h.c.px = h.c.x;
    h.step(20);
    const still = harness({ arcade: true, vx: 0 });
    for (let i = 0; i < 41; i++) still.step(20);
    expect(h.img.frame.name === still.img.frame.name && Math.abs(h.img.rotation - still.img.rotation) < 0.02).toBe(false);
  });
});

describe('pose-layer idle afterimage (IA10): Hyalia only, Echo has the fx module ghost', () => {
  const peakFx = (opts: { sprite: string; reduced?: boolean; arcade?: boolean }): number => {
    const h = harness({ arcade: opts.arcade ?? true, vx: 0, ...opts });
    let peak = 0;
    for (let i = 0; i < 400; i++) { h.step(20); peak = Math.max(peak, h.layer.state.fx); }
    return peak;
  };
  it('a standing Hyalia leaves a ghost now and then; reduced motion and Classic leave none', () => {
    const hyalia = peakFx({ sprite: 'hyalia' });
    expect(hyalia).toBeGreaterThanOrEqual(1);
    expect(peakFx({ sprite: 'hyalia', reduced: true })).toBeLessThan(hyalia);
    expect(peakFx({ sprite: 'hyalia', arcade: false })).toBeLessThan(hyalia);
  });
  it('a standing Echo leaves no pose-layer ghost (fx/echo-afterimage owns it, so it is not doubled)', () => {
    expect(peakFx({ sprite: 'echo' })).toBeLessThan(peakFx({ sprite: 'hyalia' }));
  });
});
