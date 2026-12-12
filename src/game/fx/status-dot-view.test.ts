import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { DOT_LOOP_STATUSES, drawDotLoop } from './status-dot-view';
import { STATUS_LOOKS } from './status-fx';
import { glowPair } from './grim-fx';
import { recordGfx, type GfxCall } from './record-gfx-testkit';

type Call = GfxCall;

const fakeGfx = (): { g: Phaser.GameObjects.Graphics; calls: Call[] } => {
  const { gfx, calls } = recordGfx();
  return { g: gfx, calls };
};

const BODY = { x: 100, y: 200, w: 40, h: 80 };
const COLOR = 0x884422;

function run(status: number, opts: { now?: number; a?: number; reduced?: boolean; id?: number } = {}) {
  const gfx = fakeGfx();
  const under = fakeGfx();
  const glow = fakeGfx();
  const pair = glowPair(under.g, glow.g);
  glow.calls.length = 0; // drop glowPair's setBlendMode
  drawDotLoop(pair, gfx.g, glow.g, status, COLOR, BODY, opts.now ?? 37, opts.a ?? 1, opts.reduced ?? false, opts.id ?? 3);
  return { gfx: gfx.calls, under: under.calls, glow: glow.calls, all: [...gfx.calls, ...under.calls, ...glow.calls] };
}

const total = (r: ReturnType<typeof run>): number => r.all.length;
const circles = (r: ReturnType<typeof run>): Call[] => r.glow.filter((c) => c.fn === 'fillCircle');
const strokes = (r: ReturnType<typeof run>): Call[] => r.under.filter((c) => c.fn === 'strokePoints');
const fills = (r: ReturnType<typeof run>): Call[] => r.gfx.filter((c) => c.fn === 'fillPoints');
const pointsOf = (c: Call): { x: number; y: number }[] => c.args[0] as { x: number; y: number }[];

describe('DOT_LOOP_STATUSES', () => {
  it('is exactly the ten looped statuses', () => {
    expect([...DOT_LOOP_STATUSES].sort((a, b) => a - b)).toEqual([8, 14, 15, 16, 17, 18, 19, 20, 21, 22]);
  });
});

describe('bleed and static', () => {
  it('draw non-zero in normal and reduced mode', () => {
    for (const s of [21, 22]) {
      expect(total(run(s)), String(s)).toBeGreaterThan(0);
      expect(total(run(s, { reduced: true })), String(s)).toBeGreaterThan(0);
    }
  });

  it('have looks with labels unique across all statuses', () => {
    expect(STATUS_LOOKS[21]?.label).toBe('BLEED');
    expect(STATUS_LOOKS[22]?.label).toBe('SHOCK');
    const labels = Object.values(STATUS_LOOKS).map((l) => l.label);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('bleed is three cuts with drips, not the wound slash', () => {
    const r = run(21);
    expect(strokes(r)).toHaveLength(3 * 2 * 2);
    expect(circles(r)).toHaveLength(3);
  });

  it('static is mote dots and straight two-point ticks only (no bolt polylines)', () => {
    const r = run(22);
    expect(circles(r).length).toBeGreaterThan(0);
    for (const c of strokes(r)) expect(pointsOf(c)).toHaveLength(2);
  });
});

describe('drawDotLoop', () => {
  it('draws something for every looped status', () => {
    for (const s of DOT_LOOP_STATUSES) expect(total(run(s)), String(s)).toBeGreaterThan(0);
  });

  it('draws nothing for a status outside the set', () => {
    for (const s of [0, 1, 7, 9, 13, 23, 99]) expect(total(run(s)), String(s)).toBe(0);
  });

  it('burning: five tongues (soft fills of 4 layers) plus ember glow', () => {
    const r = run(18);
    expect(fills(r)).toHaveLength(5 * 4);
    expect(strokes(r)).toHaveLength(5 * 2);
    expect(circles(r).length).toBeGreaterThan(0);
  });

  it('venom: six drops, each a falling stroke with a mote, plus a pool ellipse at the feet', () => {
    const r = run(19);
    expect(strokes(r)).toHaveLength(6 * 2);
    expect(circles(r)).toHaveLength(6);
    const pool = r.glow.filter((c) => c.fn === 'fillEllipse');
    expect(pool).toHaveLength(1);
    expect(pool[0]?.args[1]).toBe(BODY.y + BODY.h - 2);
  });

  it('mending: five plus marks (two strokes each) plus embers', () => {
    const r = run(20);
    expect(strokes(r)).toHaveLength(5 * 2 * 2);
    expect(circles(r).length).toBeGreaterThan(0);
  });

  it('wound: a slash with a parallel echo and one drip', () => {
    const r = run(17);
    expect(strokes(r)).toHaveLength(2 * 2);
    expect(circles(r)).toHaveLength(1);
  });

  it('thorns: ten spikes, four fill layers each', () => {
    expect(fills(run(16))).toHaveLength(10 * 4);
  });

  it('ward: two seal rings of 16 points and six ticks', () => {
    const r = run(14);
    const s = strokes(r);
    expect(s).toHaveLength(2 * 2);
    expect(pointsOf(s[0] as Call)).toHaveLength(16);
    expect(circles(r)).toHaveLength(6);
  });

  it('kindled: one faint ring and a two-layer orbiting spark', () => {
    const r = run(15);
    expect(strokes(r)).toHaveLength(2);
    expect(circles(r)).toHaveLength(2);
  });

  it('guard: a six-point shell with a bright corner on each point', () => {
    const r = run(8);
    const s = strokes(r);
    expect(pointsOf(s[0] as Call)).toHaveLength(6);
    expect(circles(r)).toHaveLength(6);
  });

  it('paints in the given colour (glow fills use it)', () => {
    const fillStyles = run(15).glow.filter((c) => c.fn === 'fillStyle');
    expect(fillStyles.every((c) => c.args[0] === COLOR)).toBe(true);
  });

  it('scales alpha with a: zero alpha paints fully transparent shapes', () => {
    const r = run(15, { a: 0 });
    for (const c of r.glow.filter((x) => x.fn === 'fillStyle')) expect(c.args[1]).toBe(0);
  });

  it('keeps ring-based statuses inside the body width and around the body centre', () => {
    const cx = BODY.x + BODY.w / 2;
    for (const s of [14, 15, 8]) {
      for (const c of strokes(run(s))) {
        for (const p of pointsOf(c)) expect(Math.abs(p.x - cx), String(s)).toBeLessThanOrEqual(BODY.w * 0.55 + 1e-9);
      }
    }
  });

  it('guard hexagon corners sit at the stroke points', () => {
    const r = run(8);
    const pts = pointsOf(strokes(r)[0] as Call);
    const cs = circles(r);
    pts.forEach((p, i) => {
      expect(cs[i]?.args[0]).toBeCloseTo(p.x, 9);
      expect(cs[i]?.args[1]).toBeCloseTo(p.y, 9);
    });
  });

  it('reduced motion is static: now does not change the output', () => {
    for (const s of DOT_LOOP_STATUSES) {
      expect(run(s, { reduced: true, now: 5 }).all, String(s)).toEqual(run(s, { reduced: true, now: 9000 }).all);
    }
  });

  it('animated output moves with time and is deterministic for a given time and id', () => {
    for (const s of DOT_LOOP_STATUSES) {
      expect(run(s, { now: 120 }).all, String(s)).toEqual(run(s, { now: 120 }).all);
    }
    for (const s of [18, 19, 20, 17, 14, 15, 21, 22]) {
      expect(run(s, { now: 10 }).all, String(s)).not.toEqual(run(s, { now: 400 }).all);
    }
  });

  it('id seeds the variation (different bodies do not flicker in lockstep)', () => {
    expect(run(18, { id: 1 }).all).not.toEqual(run(18, { id: 2 }).all);
  });

  it('venom drops fall and mending marks rise as time passes', () => {
    const y0 = (r: ReturnType<typeof run>): number => (circles(r)[0]?.args[1] as number);
    // same drop index, later phase of the same cycle: venom y grows, so compare within one cycle step
    expect(y0(run(19, { now: 10 }))).toBeLessThan(y0(run(19, { now: 20 })));
    const m = (now: number): number => pointsOf(strokes(run(20, { now }))[0] as Call)[0]?.y as number;
    expect(m(20)).toBeLessThan(m(10));
  });
});
