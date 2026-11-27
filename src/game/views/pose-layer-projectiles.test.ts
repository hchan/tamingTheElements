import { describe, expect, it } from 'vitest';
import { SimEventKind, type RenderProjectile, type SimEvent } from '@core/index';
import { CAST_Z, DOLLY_MAX, DROP_K, PROJ_CAST_GAP_MS, PROJ_CAST_Z } from './pose-depth';
import { shortestArc } from './pose-math';
import { FRAME, type SheetsManifest } from '../assets/sheet-spec';
import { FakeImage, type Harness, harness, sheetsWith } from './pose-layer-test-kit';

describe('projectiles and shake', () => {
  const proj = (over: Partial<RenderProjectile> = {}): RenderProjectile => ({
    id: 7, team: 0, sprite: 'fireball', dir: 0, x: 300, y: 300, px: 295, py: 300, w: 20, h: 20, ...over,
  });

  it('spawn eases in (scale and alpha) over a few frames, then holds full size', () => {
    const h = harness({ vx: 0 });
    h.step(16);
    h.projs.push(proj());
    const grow: number[] = [];
    const alpha: number[] = [];
    for (let i = 0; i < 8; i++) {
      for (const v of h.projView.values()) { v.image.setScale(1, 1).setAlpha(1); v.glow.setScale(1, 1).setAlpha(1); }
      h.step(16);
      const v = h.projView.get(7);
      grow.push(v?.image.scaleX ?? 0);
      alpha.push(v?.image.alpha ?? 0);
    }
    // The fake base never sets a size, so scale 1 times the ease: it rises from about 0.6 to exactly 1.
    expect(grow[0]).toBeLessThan(0.9);
    expect(grow[0]).toBeGreaterThan(0.55);
    for (let i = 1; i < grow.length; i++) expect(grow[i]).toBeGreaterThanOrEqual(grow[i - 1] ?? 0);
    expect(grow[7]).toBe(1);
    expect(alpha[0]).toBeLessThan(0.9);
    expect(alpha[0]).toBeGreaterThanOrEqual(0.55);
    expect(alpha[7]).toBe(1);
  });

  it('rotates by the shortest arc towards a changed heading and never spins the long way', () => {
    const h = harness({ vx: 0 });
    const v = { image: new FakeImage(), glow: new FakeImage() };
    h.projView.set(7, v);
    v.image.setAngle(315);
    h.projs.push(proj());
    h.step(16);
    // The projectile view sets the target angle every frame; north-east is 315 degrees, east 0.
    const angles: number[] = [];
    for (let i = 0; i < 40; i++) {
      v.image.setAngle(i < 5 ? 315 : 0);
      h.step(16);
      angles.push(v.image.angle);
    }
    for (let i = 1; i < angles.length; i++) expect(Math.abs((angles[i] ?? 0) - (angles[i - 1] ?? 0))).toBeLessThan(45);
    expect(Math.max(...angles.slice(5))).toBeLessThanOrEqual(360);
    expect(Math.min(...angles.slice(5))).toBeGreaterThanOrEqual(315);
    expect(Math.abs(shortestArc(angles[39] ?? 0, 0))).toBeLessThan(2);
    expect(v.glow.angle).toBe(v.image.angle);
  });

  it('a projectile that ends leaves a fading ghost that is freed', () => {
    const h = harness({ vx: 0 });
    h.projs.push(proj());
    for (let i = 0; i < 5; i++) h.step(16);
    h.projs.length = 0;
    h.step(16);
    expect(h.layer.state.ghosts).toBe(1);
    for (let i = 0; i < 20; i++) h.step(16);
    expect(h.layer.state.ghosts).toBe(0);
  });

  it('a faded Fire Blast leaves a ghost that starts at its own opacity, not at full', () => {
    const ghostAlpha = (alphaPm: number): number => {
      const h = harness({ vx: 0 });
      h.projs.push(proj({ alphaPm }));
      for (let i = 0; i < 5; i++) h.step(16);
      h.projs.length = 0;
      h.step(16);
      expect(h.layer.state.ghosts).toBe(1);
      return h.images[h.images.length - 1]?.alpha ?? NaN;
    };
    const full = ghostAlpha(1000);
    const faded = ghostAlpha(400);
    expect(full).toBeGreaterThan(0);
    expect(faded / full).toBeCloseTo(0.4, 6);
  });

  it('camera shake decays smoothly and the base strength is restored for the next shake', () => {
    const h = harness({ vx: 0 });
    h.shake.isRunning = true;
    h.shake.intensity.x = 0.01;
    h.shake.intensity.y = 0.01;
    const xs: number[] = [];
    for (let p = 0; p <= 10; p++) {
      h.shake.progress = p / 10;
      h.step(16);
      xs.push(h.shake.intensity.x);
    }
    expect(xs[0]).toBeCloseTo(0.01, 9);
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeLessThan(xs[i - 1] ?? 0);
    expect(xs[10]).toBeCloseTo(0, 9);
    h.shake.isRunning = false;
    h.step(16);
    h.shake.isRunning = true;
    h.shake.intensity.x = 0.004;
    h.shake.progress = 0;
    h.step(16);
    expect(h.shake.intensity.x).toBeCloseTo(0.004, 9);
  });

  it('destroy frees every ghost image (no leaks on teardown)', () => {
    const h = harness({ arcade: true, vx: 0 });
    h.projs.push(proj());
    for (let i = 0; i < 3; i++) h.step(16);
    h.projs.length = 0;
    h.step(16);
    const made = h.images.slice(1);
    expect(made.length).toBeGreaterThan(0);
    h.layer.destroy();
    expect(made.every((i) => i.destroyed)).toBe(true);
  });
});

describe('depth step (P3D-1)', () => {
  const superEv = (): SimEvent => ({ tick: 1, sourceId: 1, kind: SimEventKind.superStarted, seq: 0, caster: 1, superId: 1 });
  const castEv = (): SimEvent => ({ tick: 1, sourceId: 1, kind: SimEventKind.elementalCast, seq: 0 });
  const depthOf = (h: Harness): number => h.layer.sheetProbe().characters.find((c) => c.id === 1)?.depth ?? 0;
  /** Replaces the shadow hook of the harness character view with a spy; returns the calls. */
  const spy = (h: Harness): { dy: number; scaleMul: number }[] => {
    const calls: { dy: number; scaleMul: number }[] = [];
    h.cv.shadowPose = (_dx: number, dy: number, scaleMul: number): void => { calls.push({ dy, scaleMul }); };
    return calls;
  };
  const sheeted = (opts: Parameters<typeof harness>[0] = {}): Harness => harness({ vx: 0, arcade: true, sheets: sheetsWith([['idle', 'E']]), ...opts });
  const run = (h: Harness, n: number): void => { for (let i = 0; i < n; i++) { h.sim.tick++; h.step(16); } };

  it('a super in its freeze steps toward the camera and holds, then returns within the hold plus the ease-out', () => {
    const h = sheeted();
    h.step(16);
    const calls = spy(h);
    h.sim.frozen = true;
    h.consume([superEv()]);
    for (let i = 0; i < 30; i++) h.step(16);
    expect(depthOf(h)).toBeGreaterThanOrEqual(0.9);
    const held = calls.at(-1);
    expect(held?.dy).toBeGreaterThan(0);
    expect(held?.scaleMul).toBeGreaterThan(1);
    expect(h.layer.sheetProbe().characters[0]?.dolly).toBeGreaterThan(1.04);
    h.sim.frozen = false;
    run(h, 40);
    expect(depthOf(h)).toBeLessThan(0.05);
    run(h, 60);
    expect(depthOf(h)).toBe(0);
    const n = calls.length;
    run(h, 5);
    expect(calls.length).toBe(n);
    expect(h.img.scaleY).toBe(1);
  });

  it('reduced motion: depth stays 0, no shadow calls, pose untouched', () => {
    const h = sheeted({ reduced: true });
    h.step(16);
    const calls = spy(h);
    h.sim.frozen = true;
    h.consume([superEv(), castEv()]);
    for (let i = 0; i < 30; i++) h.step(16);
    expect(depthOf(h)).toBe(0);
    expect(calls).toEqual([]);
    expect(h.img.scaleY).toBe(1);
  });

  it('Classic (no arcade view) has no depth', () => {
    const h = harness({ vx: 0, sheets: sheetsWith([['idle', 'E']]) });
    h.step(16);
    const calls = spy(h);
    h.consume([superEv(), castEv()]);
    run(h, 20);
    expect(depthOf(h)).toBe(0);
    expect(calls).toEqual([]);
  });

  it('an elemental cast pulses to the cast level and is gone by 700 ms', () => {
    const h = sheeted();
    h.step(16);
    h.consume([castEv()]);
    let peak = 0;
    for (let i = 0; i < 12; i++) { run(h, 1); peak = Math.max(peak, depthOf(h)); }
    expect(peak).toBeGreaterThanOrEqual(CAST_Z - 0.05);
    expect(peak).toBeLessThanOrEqual(CAST_Z + 1e-6);
    run(h, 40);
    expect(depthOf(h)).toBe(0);
  });

  it('projectile casts every 100 ms stay small and pulse at most once per gap', () => {
    const h = sheeted();
    run(h, 10);
    const calls = spy(h);
    let peak = 0;
    let rises = 0;
    let last = 0;
    for (let i = 0; i < 60; i++) {
      if (i % 6 === 0) h.projs[0] = { id: 10 + i, team: 0, sprite: 'fireball', dir: 0, x: 120, y: 220, px: 120, py: 220, w: 20, h: 20 };
      run(h, 1);
      const d = depthOf(h);
      peak = Math.max(peak, d);
      if (d > last + 0.05 && last < 0.02) rises++;
      last = d;
    }
    expect(calls.length).toBeGreaterThan(0);
    expect(peak).toBeLessThanOrEqual(PROJ_CAST_Z + 1e-6);
    expect(rises).toBeLessThanOrEqual(Math.ceil((60 * 16) / PROJ_CAST_GAP_MS));
  });

  it('a portrait (boxed) rig keeps its size at z = 1 and only drops', () => {
    const m = sheetsWith([['idle', 'E']]);
    const boxed: SheetsManifest = { ...m, sheets: m.sheets.map((s) => ({ ...s, box: [8, 8, FRAME - 16, FRAME - 16] as const })) };
    const h = sheeted({ sheets: boxed });
    for (let i = 0; i < 5; i++) h.step(16);
    const w0 = h.img.displayWidth;
    const hh0 = h.img.displayHeight;
    const y0 = h.img.y;
    h.sim.frozen = true;
    h.consume([superEv()]);
    for (let i = 0; i < 30; i++) h.step(16);
    expect(depthOf(h)).toBeGreaterThanOrEqual(0.9);
    expect(h.layer.sheetProbe().characters[0]?.dolly).toBe(1);
    expect(h.img.displayWidth).toBeCloseTo(w0, 6);
    expect(h.img.displayHeight).toBeCloseTo(hh0, 6);
    expect(h.img.y - y0).toBeGreaterThan(0.5 * DROP_K * 80);
  });

  it('an unboxed rig dollies up by about DOLLY_MAX', () => {
    const h = sheeted();
    for (let i = 0; i < 5; i++) h.step(16);
    h.sim.frozen = true;
    h.consume([superEv()]);
    for (let i = 0; i < 30; i++) h.step(16);
    expect(h.img.scaleY).toBeGreaterThan(1 + DOLLY_MAX * 0.8);
  });

  it('death and a new round reset the slot', () => {
    for (const kind of [SimEventKind.died, SimEventKind.roundStarted]) {
      const h = sheeted();
      h.step(16);
      h.sim.frozen = true;
      h.consume([superEv()]);
      for (let i = 0; i < 20; i++) h.step(16);
      expect(depthOf(h)).toBeGreaterThan(0.5);
      h.consume([{ tick: 2, sourceId: 1, kind, seq: 1 }]);
      h.sim.frozen = false;
      run(h, 1);
      expect(depthOf(h)).toBe(0);
    }
  });
});
