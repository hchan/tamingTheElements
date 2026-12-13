import { describe, expect, it } from 'vitest';
import { EntityFlag, SimEventKind, type RenderProjectile, type SimEvent } from '@core/index';
import { type Harness, harness } from './pose-layer-test-kit';

describe('Arcade poses from events', () => {
  const ev = (kind: number, seq: number, extra: Record<string, number> = {}): SimEvent =>
    ({ tick: 1, sourceId: 1, kind, seq, ...extra }) as unknown as SimEvent;
  const peakRotation = (h: Harness, frames: number): number => {
    let peak = 0;
    for (let i = 0; i < frames; i++) {
      h.step(16);
      peak = Math.max(peak, Math.abs(h.img.rotation));
    }
    return peak;
  };

  it('a hit tilts the victim back and returns to rest; Classic has no poses', () => {
    const arc = harness({ arcade: true, vx: 0 });
    for (let i = 0; i < 30; i++) arc.step(16);
    arc.consume([ev(SimEventKind.hitConfirmed, 0, { target: 1, attacker: 0, strength: 3 })]);
    expect(peakRotation(arc, 12)).toBeGreaterThan(0.1);
    for (let i = 0; i < 60; i++) arc.step(16);
    expect(Math.abs(arc.img.rotation)).toBeLessThan(0.01);

    const classic = harness({ vx: 0 });
    for (let i = 0; i < 30; i++) classic.step(16);
    classic.consume([ev(SimEventKind.hitConfirmed, 0, { target: 1, attacker: 0, strength: 3 })]);
    expect(peakRotation(classic, 12)).toBe(0);
  });

  it('a landed hit holds the animation clock 40-60 ms while the sim keeps ticking, but not under reduced motion', () => {
    for (const reduced of [false, true]) {
      const h = harness({ arcade: true, vx: 0, reduced });
      for (let i = 0; i < 30; i++) h.step(16);
      h.consume([ev(SimEventKind.hitConfirmed, 0, { target: 1, attacker: 0, strength: 2 })]);
      const before = h.layer.state.animMs;
      h.step(16);
      h.step(16);
      const held = h.layer.state.animMs - before;
      if (reduced) expect(held).toBeGreaterThan(0);
      else expect(held).toBe(0);
      for (let i = 0; i < 6; i++) h.step(16);
      expect(h.layer.state.animMs - before).toBeGreaterThan(0);
      if (!reduced) expect(h.layer.state.animMs - before).toBeLessThan(8 * 16 - 40);
    }
  });

  it('poses hold during a hit-stop and play on after it', () => {
    const h = harness({ arcade: true, vx: 0 });
    for (let i = 0; i < 30; i++) h.step(16);
    h.consume([ev(SimEventKind.hitConfirmed, 0, { target: 1, attacker: 0, strength: 2 })]);
    h.step(16);
    h.sim.frozen = true;
    const held = new Set<number>();
    for (let i = 0; i < 40; i++) { h.step(16); held.add(h.img.rotation); }
    expect(held.size).toBe(1);
    h.sim.frozen = false;
    h.step(16);
    h.step(16);
    expect(held.has(h.img.rotation)).toBe(false);
  });

  it('a cast (a projectile first seen at the caster) squashes and stretches the caster', () => {
    const h = harness({ arcade: true, vx: 0 });
    for (let i = 0; i < 30; i++) h.step(16);
    h.projs.push({ id: 5, team: 0, sprite: 'fireball', dir: 0, x: 120, y: 220, px: 120, py: 220, w: 20, h: 20 });
    const sy: number[] = [];
    for (let i = 0; i < 20; i++) { h.step(16); sy.push(h.img.scaleY); }
    expect(Math.min(...sy)).toBeLessThan(0.96);
    expect(Math.max(...sy)).toBeGreaterThan(1.03);
  });

  it('KO: a ghost copy falls over and is freed; tag-in slides; victory hops only for the winner', () => {
    const h = harness({ arcade: true, vx: 0 });
    for (let i = 0; i < 10; i++) h.step(16);
    h.consume([ev(SimEventKind.died, 0, { team: 0 })]);
    h.c.flags = EntityFlag.dead;
    h.step(16);
    expect(h.layer.state.ghosts).toBe(1);
    const ghost = h.images[1];
    expect(ghost?.visible).toBe(true);
    for (let i = 0; i < 20; i++) h.step(16);
    expect(Math.abs(ghost?.rotation ?? 0)).toBeGreaterThan(0.3);
    for (let i = 0; i < 60; i++) h.step(16);
    expect(h.layer.state.ghosts).toBe(0);
    expect(ghost?.visible).toBe(false);

    const w = harness({ arcade: true, vx: 0 });
    for (let i = 0; i < 10; i++) w.step(16);
    w.consume([ev(SimEventKind.roundEnded, 0, { winner: 0 })]);
    const ys = new Set<number>();
    for (let i = 0; i < 20; i++) { w.step(16); ys.add(Math.round(w.img.y)); }
    expect(Math.min(...ys)).toBeLessThan(w.c.y - 8);
    const l = harness({ arcade: true, vx: 0 });
    for (let i = 0; i < 10; i++) l.step(16);
    l.consume([ev(SimEventKind.roundEnded, 0, { winner: 1 })]);
    for (let i = 0; i < 20; i++) { l.step(16); expect(l.img.y).toBeGreaterThan(l.c.y - 3); }
  });

  it('KO ghost: the same-team tag-in removes it at once; the other team\'s ghost stays (KOGHOST-1)', () => {
    const h = harness({ arcade: true, vx: 0 });
    for (let i = 0; i < 10; i++) h.step(16);
    h.consume([ev(SimEventKind.died, 0, { team: 0 }), ev(SimEventKind.tagIn, 0, { to: 1, team: 0 })]);
    h.c.flags = EntityFlag.dead;
    for (let i = 0; i < 30; i++) {
      h.step(16);
      expect(h.layer.state.ghosts).toBe(0);
      expect(h.images[1]?.visible).not.toBe(true);
    }
    const o = harness({ arcade: true, vx: 0 });
    for (let i = 0; i < 10; i++) o.step(16);
    o.consume([ev(SimEventKind.died, 0, { team: 0 }), ev(SimEventKind.tagIn, 0, { to: 1, team: 1 })]);
    o.c.flags = EntityFlag.dead;
    o.step(16);
    expect(o.layer.state.ghosts).toBe(1);
    expect(o.images[1]?.visible).toBe(true);
  });

  it('tag-in enters from the side away from the foe, even when the hero stands past it (qa-r125)', () => {
    const left = harness({ arcade: true, vx: 0, foeX: 1300, heroX: 900 });
    for (let i = 0; i < 5; i++) left.step(16);
    left.consume([ev(SimEventKind.tagIn, 0, { to: 1, team: 0 })]);
    left.step(16);
    expect(left.img.x).toBeLessThan(left.c.x - 60);
    const past = harness({ arcade: true, vx: 0, foeX: -300, heroX: 900 });
    for (let i = 0; i < 5; i++) past.step(16);
    past.consume([ev(SimEventKind.tagIn, 0, { to: 1, team: 0 })]);
    past.step(16);
    expect(past.img.x).toBeGreaterThan(past.c.x + 60);
  });

  it('tag-in with the incoming hero still benched uses the outgoing hero position (qa-r125 real event)', () => {
    for (const [foeX, sign] of [[1300, -1], [500, 1]] as const) {
      const h = harness({ arcade: true, vx: 0, foeX, outX: 900, heroX: 900 });
      for (let i = 0; i < 5; i++) h.step(16);
      h.consume([ev(SimEventKind.tagIn, 0, { from: 0, to: 1, team: 0 })]);
      h.c.flags = 0; // the sim swaps the flags in the same tick the event is emitted
      h.step(16);
      expect(sign * (h.img.x - h.c.x)).toBeGreaterThan(60);
    }
  });

  it('tag-in at the arena wall drops in from above rather than sliding out of the arena (qa-r125 tag-sprite overlap)', () => {
    const h = harness({ arcade: true, vx: 0, foeX: 120, outX: 20, heroX: 20 });
    for (let i = 0; i < 5; i++) h.step(16);
    h.consume([ev(SimEventKind.tagIn, 0, { from: 0, to: 1, team: 0 })]);
    h.c.flags = 0;
    h.step(16);
    expect(Math.abs(h.img.x - h.c.x)).toBeLessThan(5);
    expect(h.img.y).toBeLessThan(h.c.y - 20);
  });

  it('reduced motion: poses move nothing; the tag-in still fades in', () => {
    const h = harness({ arcade: true, vx: 0, reduced: true });
    for (let i = 0; i < 30; i++) h.step(16);
    h.consume([ev(SimEventKind.hitConfirmed, 0, { target: 1, attacker: 0, strength: 3 })]);
    expect(peakRotation(h, 12)).toBe(0);
    h.consume([ev(SimEventKind.tagIn, 0, { to: 1, team: 0 })]);
    h.step(16);
    expect(h.img.alpha).toBeLessThan(1);
    expect(h.img.x).toBe(h.c.x);
  });
});

describe('ability VFX (Arcade only)', () => {
  const bolt = (x: number): RenderProjectile => ({ id: 5, team: 0, sprite: 'fireball', dir: 0, x, y: 220, px: x, py: 220, w: 20, h: 20 });
  const fly = (h: Harness, frames: number): void => {
    for (let i = 0; i < frames; i++) {
      h.projs[0] = bolt(120 + i * 12);
      const p = h.projView.get(5);
      if (p) p.image.x = 130 + i * 12;
      h.step(16);
    }
  };

  it('Classic shows none', () => {
    const h = harness({ vx: 0 });
    for (let i = 0; i < 5; i++) h.step(16);
    h.projs.push(bolt(120));
    fly(h, 12);
    h.projs.length = 0;
    h.step(16);
    expect(h.layer.state.fx).toBe(0);
  });

  it('a cast flares, the bolt trails, the end bursts, and everything is pooled and ends', () => {
    const h = harness({ arcade: true, vx: 0 });
    for (let i = 0; i < 5; i++) h.step(16);
    h.projs.push(bolt(120));
    fly(h, 1);
    expect(h.layer.state.fx).toBeGreaterThan(0);
    fly(h, 12);
    const inFlight = h.layer.state.fx;
    expect(inFlight).toBeGreaterThan(2);
    h.projs.length = 0;
    h.step(16);
    expect(h.layer.state.fx).toBeGreaterThan(inFlight - 3);
    for (let i = 0; i < 60; i++) h.step(16);
    expect(h.layer.state.fx).toBe(0);
    h.projs.push(bolt(120));
    fly(h, 12);
    h.projs.length = 0;
    for (let i = 0; i < 60; i++) h.step(16);
    expect(h.images.length).toBeLessThanOrEqual(100);
  });

  it('a super charges through the freeze (the animation clock stands still) and ends in a flourish', () => {
    const h = harness({ arcade: true, vx: 0 });
    h.step(16);
    h.sim.frozen = true;
    h.consume([{ tick: 1, sourceId: 1, kind: SimEventKind.superStarted, seq: 0, caster: 1, superId: 1 }]);
    const clock = h.layer.state.animMs;
    for (let i = 0; i < 20; i++) h.step(16);
    expect(h.layer.state.animMs).toBe(clock);
    expect(h.layer.state.fx).toBeGreaterThan(3);
    for (let i = 0; i < 40; i++) h.step(16);
    expect(h.layer.state.fx).toBeGreaterThan(8);
    for (let i = 0; i < 80; i++) h.step(16);
    expect(h.layer.state.fx).toBe(0);
  });

  it('reduced motion: no motes in flight, one brief fading flash at the end', () => {
    const h = harness({ arcade: true, vx: 0, reduced: true });
    for (let i = 0; i < 5; i++) h.step(16);
    h.projs.push(bolt(120));
    fly(h, 12);
    expect(h.layer.state.fx).toBeLessThanOrEqual(1);
    h.projs.length = 0;
    h.step(16);
    expect(h.layer.state.fx).toBeGreaterThan(0);
    for (let i = 0; i < 20; i++) h.step(16);
    expect(h.layer.state.fx).toBe(0);
  });
});

describe('Attacker nudge on a landed hit (qa-r39 item 5)', () => {
  const hit = { tick: 1, sourceId: 1, kind: SimEventKind.hitConfirmed, seq: 0, target: 2, attacker: 1, strength: 2 } as unknown as SimEvent;
  const run = (reduced: boolean, landed: boolean): { dx: number; dsx: number } => {
    const h = harness({ arcade: true, vx: 0, foeX: 600, reduced });
    for (let i = 0; i < 30; i++) h.step(16);
    const x0 = h.img.x;
    const sx0 = h.img.scaleX;
    if (landed) h.consume([hit]);
    let dx = 0;
    let dsx = 0;
    for (let i = 0; i < 4; i++) {
      h.step(16);
      if (Math.abs(h.img.x - x0) > Math.abs(dx)) dx = h.img.x - x0;
      if (Math.abs(h.img.scaleX - sx0) > Math.abs(dsx)) dsx = h.img.scaleX - sx0;
    }
    return { dx, dsx };
  };

  it('pushes the attacker toward the foe by up to 4 px with a 6 % stretch, and settles after 120 ms', () => {
    const base = run(false, false);
    const hit1 = run(false, true);
    expect(hit1.dx - base.dx).toBeGreaterThan(1);
    expect(hit1.dx - base.dx).toBeLessThanOrEqual(4.01);
    expect(hit1.dsx - base.dsx).toBeGreaterThan(0.02);
    expect(hit1.dsx - base.dsx).toBeLessThanOrEqual(0.0601);
    const settled = (landed: boolean): number => {
      const h = harness({ arcade: true, vx: 0, foeX: 600 });
      for (let i = 0; i < 30; i++) h.step(16);
      if (landed) h.consume([hit]);
      for (let i = 0; i < 12; i++) h.step(16);
      return h.img.x;
    };
    // The hit-stop shifts the idle bob phase a hair; the 4 px push itself is gone.
    expect(Math.abs(settled(true) - settled(false))).toBeLessThan(0.5);
  });

  it('is off under reduced motion', () => {
    const base = run(true, false);
    const r = run(true, true);
    expect(r.dx).toBeCloseTo(base.dx, 5);
    expect(r.dsx).toBeCloseTo(base.dsx, 5);
  });
});

describe('vertical dash and cast lean follow the hero facing', () => {
  const lean = (aim: number, kind: 'dash' | 'cast', dir: number): number => {
    const h = harness({ arcade: true, vx: 0 });
    h.sim.aim = aim;
    for (let i = 0; i < 30; i++) h.step(16);
    if (kind === 'dash') h.consume([{ tick: 1, sourceId: 1, kind: SimEventKind.dashed, seq: 0, dir }]);
    else h.projs.push({ id: 9, team: 0, sprite: 'fireball', dir, x: 300, y: 300, px: 300, py: 300, w: 20, h: 20 });
    let best = 0;
    for (let i = 0; i < 8; i++) { h.step(16); if (Math.abs(h.img.rotation) > Math.abs(best)) best = h.img.rotation; }
    return best;
  };
  it('dash up or down leans toward the facing side', () => {
    for (const dir of [2, 6]) {
      expect(lean(0, 'dash', dir)).toBeGreaterThan(0);
      expect(lean(4, 'dash', dir)).toBeLessThan(0);
    }
  });
  it('a cast with a vertical projectile leans toward the facing side', () => {
    expect(lean(0, 'cast', 2)).toBeGreaterThan(0);
    expect(lean(4, 'cast', 2)).toBeLessThan(0);
  });
});
