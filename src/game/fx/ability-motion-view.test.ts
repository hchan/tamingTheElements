import { describe, expect, it } from 'vitest';
import { SimEventKind, type RenderView, type SimEvent } from '@core/index';
import { MotionSmoother, TICK_MS, mountAbilityMotionView } from './ability-motion-view';
import { HOOF_TICKS } from './ability-aura';
import { recordGfx } from './record-gfx-testkit';
import { fakeScene } from './terrain-view-testkit';
import type { SmoothKind } from './ability-smooth';

const KINDS: Record<number, SmoothKind> = { 1: 'grab', 2: 'pull', 3: 'shock' };
const hit = (tick: number, target: number, ability: number, attacker = 0): SimEvent =>
  ({ tick, sourceId: attacker, kind: SimEventKind.hitConfirmed, seq: 0, target, attacker, ability, strength: 1, dir: 0 });
const stop = (tick: number, ticks: number): SimEvent => ({ tick, sourceId: 0, kind: SimEventKind.hitStop, seq: 1, ticks });

function make(reduced = false) {
  const pos = new Map<number, { x: number; y: number }>([[5, { x: 100, y: 50 }]]);
  const s = new MotionSmoother({ positionOf: (id) => pos.get(id), reduced: () => reduced, kindOf: (d) => KINDS[d] });
  return { s, pos };
}
const RAMP = 140 / TICK_MS;

describe('MotionSmoother', () => {
  it('starts at p0 - sim and ends at zero', () => {
    const { s, pos } = make();
    s.consume([hit(10, 5, 1)]);
    pos.set(5, { x: 130, y: 50 });
    s.advance(10);
    expect(s.shiftFor(5).dx).toBeCloseTo(100 - 130);
    s.advance(10 + RAMP);
    expect(s.shiftFor(5)).toEqual({ dx: 0, dy: 0 });
  });

  it('never passes sim and stays continuous', () => {
    const { s, pos } = make();
    s.consume([hit(0, 5, 2)]);
    let prevDrawn = 100;
    for (let t = 0; t <= RAMP + 2; t++) {
      const simX = 100 + 6 * t;
      pos.set(5, { x: simX, y: 50 });
      s.advance(t);
      const drawn = simX + s.shiftFor(5).dx;
      expect(drawn).toBeGreaterThanOrEqual(100 - 1e-9);
      expect(drawn).toBeLessThanOrEqual(simX + 1e-9);
      if (t === 1) expect(drawn - prevDrawn).toBeLessThan(2); // eases in: no jump from standing
      if (t > 0) expect(drawn - prevDrawn).toBeLessThan(14); // catches up smoothly
      prevDrawn = drawn;
    }
    expect(s.shiftFor(5).dx).toBe(0);
  });

  it('starts the ramp after the hit-stop freeze', () => {
    const { s, pos } = make();
    s.consume([hit(10, 5, 1), stop(10, 4)]);
    pos.set(5, { x: 160, y: 50 });
    s.advance(13);
    expect(s.shiftFor(5).dx).toBeCloseTo(-60);
    s.advance(14 + RAMP);
    expect(s.shiftFor(5).dx).toBe(0);
  });

  it('ignores non-grab/pull kinds, unknown abilities and gone targets', () => {
    const { s, pos } = make();
    s.consume([hit(0, 5, 3), hit(0, 5, 99), hit(0, 77, 1)]);
    pos.set(5, { x: 200, y: 50 });
    expect(s.shiftFor(5)).toEqual({ dx: 0, dy: 0 });
    expect([...s.active()]).toHaveLength(0);
  });

  it('reduced motion gives no shift', () => {
    const { s, pos } = make(true);
    s.consume([hit(0, 5, 1)]);
    pos.set(5, { x: 200, y: 50 });
    expect(s.shiftFor(5)).toEqual({ dx: 0, dy: 0 });
  });

  it('reuses an entity id cleanly after expiry', () => {
    const { s, pos } = make();
    s.consume([hit(0, 5, 1)]);
    s.advance(RAMP + 1);
    expect([...s.active()]).toHaveLength(0);
    pos.set(5, { x: 400, y: 300 });
    s.consume([hit(40, 5, 2)]);
    pos.set(5, { x: 420, y: 300 });
    s.advance(40);
    expect(s.shiftFor(5).dx).toBeCloseTo(-20);
    s.clear();
    expect(s.shiftFor(5)).toEqual({ dx: 0, dy: 0 });
  });
});

describe('Hoof Crash shockwave against its hit box', () => {
  it('is never drawn much wider than the box it hurts, and lies over the fighters', () => {
    const box = { id: 1, team: 0, sprite: 'hoofCrash', dir: 0, x: 500, y: 600, px: 0, py: 0, w: 70, h: 50 };
    let tick = 100;
    const view = {
      get tick() { return tick; },
      forEachCharacter: () => undefined,
      forEachProjectile: (visit: (p: typeof box) => void, melee?: boolean) => { if (melee === true) visit(box); },
    } as unknown as RenderView;
    const arena = fakeScene();
    const rec = recordGfx<number>();
    (arena.scene.add as unknown as { graphics: () => unknown }).graphics = () => rec.gfx;
    mountAbilityMotionView(arena.scene, view, make().s, () => false);
    for (; tick <= 100 + HOOF_TICKS; tick++) arena.events.emit('postupdate', 0, 16);
    const widths = rec.calls.filter((c) => c.fn === 'strokeEllipse').map((c) => c.args[2] ?? 0);
    expect(widths.length).toBeGreaterThan(0);
    expect(Math.max(...widths)).toBeGreaterThanOrEqual(box.w);
    expect(Math.max(...widths)).toBeLessThanOrEqual(box.w * 1.25);
    expect(rec.calls.filter((c) => c.fn === 'setDepth').every((c) => (c.args[0] ?? 0) > 0)).toBe(true);
  });
});
