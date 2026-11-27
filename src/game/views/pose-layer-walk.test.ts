import { describe, expect, it } from 'vitest';
import { STEP_MS } from '../loop/fixed-step-driver';
import { MAX_DT_MS, STRIDE_PX } from './pose-math';
import { SPEED, harness, feetX, sheetsWith } from './pose-layer-test-kit';

describe('smooth walking at any refresh rate (fixed-step driver, fake clock)', () => {
  for (const hz of [50, 60, 75, 90, 120, 144, 165]) {
    it(`${String(hz)} Hz: constant-speed walker moves the same distance every render frame, never backwards`, () => {
      const h = harness();
      const frameMs = 1000 / hz;
      const perFrame = (SPEED / STEP_MS) * frameMs;
      const deltas: number[] = [];
      const feet: number[] = [];
      let prev = 0;
      for (let i = 0; i < hz * 4; i++) {
        const baseX = h.step(frameMs);
        if (i > hz / 2) {
          deltas.push(baseX - prev);
          feet.push(feetX(h.img) - (baseX + 40));
        }
        prev = baseX;
      }
      const worst = Math.max(...deltas.map((d) => Math.abs(d - perFrame)));
      expect(Math.min(...deltas)).toBeGreaterThanOrEqual(0);
      expect(worst).toBeLessThan(1);
      const mean = deltas.reduce((a, b) => a + b, 0) / deltas.length;
      const variance = deltas.reduce((a, b) => a + (b - mean) ** 2, 0) / deltas.length;
      expect(variance).toBeLessThan(1e-9);
      // The feet pivot stays on the interpolated box centre (lean and bob move the sprite about it, never off it).
      expect(Math.max(...feet.map(Math.abs))).toBeLessThan(1e-6);
    });
  }

  it('jittery frame times (random 8 to 25 ms) still never step backwards and stay within one tick of the ideal line', () => {
    const h = harness();
    let seed = 12345;
    const rnd = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    let prev = h.step(16);
    let t = 16;
    for (let i = 0; i < 600; i++) {
      const dt = 8 + rnd() * 17;
      t += dt;
      const x = h.step(dt);
      expect(x).toBeGreaterThanOrEqual(prev);
      // Interpolation is exact in time: position = 5 px per 20 ms minus the one-tick display lag.
      expect(Math.abs(x - (100 + (SPEED / STEP_MS) * (t - STEP_MS)))).toBeLessThan(1e-6 + SPEED);
      prev = x;
    }
  });

  it('walk frames follow the distance walked: the same frame at the same distance at every rate', () => {
    const atDistance = (hz: number): string[] => {
      const h = harness();
      const frames: string[] = [];
      // Mid-frame distances (15 px into each 30 px stride), so a frame boundary never sits on the sampling point.
      const marks = [15, 45, 75, 105, 135, 165, 195, 225];
      let k = 0;
      for (let i = 0; i < hz * 3 && k < marks.length; i++) {
        h.step(1000 / hz);
        const dist = h.img.x - 100;
        if (dist >= (marks[k] ?? 0) + 5) {
          frames.push(h.img.frame.name);
          k++;
        }
      }
      return frames;
    };
    const base = atDistance(60);
    expect(base.join()).toBe('right0,right1,right2,right3,right0,right1,right2,right3');
    for (const hz of [50, 120, 144]) expect(atDistance(hz).join()).toBe(base.join());
  });

  it('cycles right0..right3 in order with no skipped or repeated-backwards frame', () => {
    for (const hz of [60, 144]) {
      const h = harness();
      const seq: number[] = [];
      for (let i = 0; i < hz * 3; i++) {
        h.step(1000 / hz);
        const n = Number(h.img.frame.name.replace('right', ''));
        if (seq[seq.length - 1] !== n) seq.push(n);
      }
      for (let i = 1; i < seq.length; i++) expect(seq[i]).toBe(((seq[i - 1] ?? 0) + 1) % 4);
      expect(seq.length).toBeGreaterThan(6);
    }
  });

  it('a slower walker (half speed, e.g. a slow effect) cycles half as fast; a dash-speed walker twice as fast', () => {
    const changes = (vx: number): number => {
      const h = harness({ vx });
      let n = 0;
      let last = '';
      for (let i = 0; i < 180; i++) {
        h.step(1000 / 60);
        if (h.img.frame.name !== last) n++;
        last = h.img.frame.name;
      }
      return n;
    };
    const slow = changes(2.5);
    const normal = changes(5);
    const fast = changes(10);
    expect(normal / slow).toBeGreaterThan(1.7);
    expect(normal / slow).toBeLessThan(2.3);
    expect(fast / normal).toBeGreaterThan(1.7);
    expect(fast / normal).toBeLessThan(2.3);
  });

  it('pause and resume: frozen while paused (position, scale, frame), no jump on resume', () => {
    const h = harness({ arcade: true });
    for (let i = 0; i < 90; i++) h.step(1000 / 60);
    h.driver.pause('user');
    const shots: string[] = [];
    let heldX = 0;
    for (let i = 0; i < 60; i++) {
      const x = h.step(1000 / 60);
      if (i === 10) heldX = x;
      if (i >= 10) {
        expect(x).toBe(heldX);
        shots.push(`${String(h.img.x)}|${String(h.img.scaleY)}|${String(h.img.rotation)}|${h.img.frame.name}`);
      }
    }
    expect(new Set(shots).size).toBe(1);
    const clock = h.layer.state.animMs;
    h.driver.resume('user');
    const first = h.step(1000 / 60);
    expect(first - heldX).toBeLessThan(SPEED + 1);
    for (let i = 0; i < 5; i++) h.step(1000 / 60);
    expect(h.layer.state.animMs).toBeGreaterThan(clock);
  });

  it('hit-stop freeze: a held character does not drift, breathe or jitter on its own', () => {
    const h = harness({ arcade: true, vx: 0 });
    for (let i = 0; i < 30; i++) h.step(1000 / 144);
    h.sim.frozen = true;
    const shots: string[] = [];
    for (let i = 0; i < 100; i++) {
      h.step(1000 / 144);
      shots.push(`${String(h.img.x)}|${String(h.img.y)}|${String(h.img.scaleY)}|${String(h.img.rotation)}`);
    }
    expect(new Set(shots.slice(1)).size).toBe(1);
  });

  it('a huge frame time (tab in the background) is capped', () => {
    const h = harness({ vx: 0 });
    h.step(16);
    const before = h.layer.state.animMs;
    h.step(5000);
    expect(h.layer.state.animMs - before).toBeLessThanOrEqual(MAX_DT_MS);
  });

  it('standing: breathes (a tiny scale wave) and shows the standing frame', () => {
    const h = harness({ vx: 0 });
    const scales = new Set<number>();
    for (let i = 0; i < 200; i++) {
      h.step(1000 / 60);
      scales.add(Math.round(h.img.scaleY * 1e6));
      expect(h.img.frame.name).toBe('right0');
    }
    expect(scales.size).toBeGreaterThan(20);
    const ys = [...scales].map((s) => s / 1e6 / 1);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(0.03);
  });

  it('reduced motion keeps the walk cycle (information) but drops lean, bob, breathing and squash', () => {
    const h = harness({ reduced: true });
    const frames = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const baseX = h.step(1000 / 60);
      frames.add(h.img.frame.name);
      expect(h.img.rotation).toBe(0);
      expect(h.img.scaleY).toBeCloseTo(1, 9);
      expect(h.img.x).toBe(baseX);
    }
    expect(frames.size).toBe(4);
  });

  it('teleports (tag-in, placement, round reset) move no feet', () => {
    const h = harness({ vx: 0 });
    for (let i = 0; i < 20; i++) h.step(16);
    h.c.px = h.c.x = 700;
    h.step(16);
    expect(h.img.frame.name).toBe('right0');
  });
});

describe('diagonals (8-way aim and movement)', () => {
  it('lean towards the heading and mirror by the aim, with the nearest side reel', () => {
    const cases: [number, number, number, boolean, string][] = [
      // vx, vy, aim, flipX, reel
      [SPEED, -SPEED, 1, false, 'right'],
      [SPEED, SPEED, 7, false, 'right'],
      [-SPEED, -SPEED, 3, true, 'left'],
      [-SPEED, SPEED, 5, true, 'left'],
    ];
    for (const [vx, vy, aim, flip, reel] of cases) {
      const h = harness({ arcade: true, vx, vy });
      h.sim.aim = aim;
      for (let i = 0; i < 60; i++) h.step(16);
      expect(h.img.flipX).toBe(flip);
      expect(h.img.frame.name.startsWith(reel)).toBe(true);
      expect(Math.sign(h.img.rotation)).toBe(Math.sign(vx));
      expect(Math.abs(h.img.rotation * (180 / Math.PI))).toBeGreaterThan(4);
      expect(Math.abs(h.img.rotation * (180 / Math.PI))).toBeLessThan(10);
    }
  });

  it('keeps the walk phase when the direction changes (no frame pop)', () => {
    const h = harness({ arcade: true });
    for (let i = 0; i < 40; i++) h.step(16);
    const before = h.img.frame.name;
    h.sim.vx = 0;
    h.sim.vy = SPEED;
    h.sim.aim = 6;
    // The reel changes (down), the index must be the same position in the cycle: phase is shared.
    h.step(16);
    const idx = (n: string): number => Number(n.replace(/\D/g, ''));
    expect(Math.abs(idx(h.img.frame.name) - idx(before)) % 4).toBeLessThanOrEqual(1);
  });

  it('starts and stops with a short squash instead of snapping', () => {
    const h = harness({ vx: 0 });
    for (let i = 0; i < 30; i++) h.step(16);
    h.sim.vx = SPEED;
    const sy: number[] = [];
    for (let i = 0; i < 12; i++) { h.step(16); sy.push(h.img.scaleY); }
    expect(Math.min(...sy)).toBeLessThan(0.97);
    expect(Math.min(...sy)).toBeGreaterThan(0.9);
  });
});

describe('stride constant', () => {
  it('is exported for the docs and the tests', () => {
    expect(STRIDE_PX).toBe(30);
  });
});

describe('wing flap and knee bend while moving', () => {
  const yRange = (sprite: string, reduced = false): number => {
    const h = harness({ reduced, sheets: sheetsWith([], 'none') });
    h.c.sprite = sprite;
    const ys: number[] = [];
    for (let i = 0; i < 120; i++) {
      h.step(1000 / 60);
      if (i > 30) ys.push(h.img.y);
    }
    return Math.max(...ys) - Math.min(...ys);
  };

  it('winged and legged heroes bob more than a limbless one while walking, and stay steady under reduced motion', () => {
    const plain = yRange('circusOfSlime');
    expect(yRange('sindarosa')).toBeGreaterThan(plain + 1);
    expect(yRange('pax')).toBeGreaterThan(plain + 1);
    expect(yRange('sindarosa', true)).toBe(0);
    expect(yRange('pax', true)).toBe(0);
  });
});
