import { describe, expect, it } from 'vitest';
import type { RenderCharacter, RenderProjectile, RenderView } from '@core/index';
import { EntityFlag } from '@core/index';
import {
  DASH_POOL, DashGhosts, DS, HIDDEN, RING_POOL, RingPool, SparkPool, createLocator, drawGuardBar, drawGuardCues, drawRoot, drawShield, drawTrailDots, drawnBars,
  resetDrawn, type Drawn,
} from './defence-draw';
import { createDefenceTrail } from './defence-trail';
import { BREAK_COLOR, FLASH_TICKS, GUARD_COLOR, RING_TICKS, ROPE_COLOR, SPARK_TICKS, SHARD_TICKS } from './defence-fx';
import { HALF_SEGS } from './rope-arcs';

type Call = [string, ...number[]];

/** A recording stand-in for Phaser Graphics: every call is logged as [name, ...args], style calls chain. */
function fakeGfx(): { g: never; calls: Call[]; of: (name: string) => Call[] } {
  const calls: Call[] = [];
  const proxy: unknown = new Proxy({}, {
    get: (_t, name: string) => (...args: number[]) => {
      calls.push([name, ...args]);
      return proxy;
    },
  });
  return { g: proxy as never, calls, of: (name) => calls.filter((c) => c[0] === name) };
}

const newDrawn = (): Drawn => ({ ghosts: 0, trails: 0, shields: 0, roots: 0, bars: [], nBars: 0, projectiles: 0, rootBack: 0, rootFront: 0, frosts: 0 });
const spot = { x: 100, y: 200, size: 30, top: 170 };

describe('SparkPool', () => {
  it('spawns count sparks round the spot and caps at the pool size', () => {
    const p = new SparkPool(4);
    p.spawn(spot, 6, 0xabcdef, SPARK_TICKS, false, 0);
    expect(p.live).toBe(4);
  });

  it('draws small fading circles that move out; a flat spark is a big solid circle that stays', () => {
    const p = new SparkPool(8);
    p.spawn(spot, 2, 0x112233, SPARK_TICKS, false, 0);
    const f = fakeGfx();
    p.draw(f.g, 6); // progress 0.5
    expect(f.of('fillStyle')).toEqual([['fillStyle', 0x112233, 0.5], ['fillStyle', 0x112233, 0.5]]);
    const circles = f.of('fillCircle');
    expect(circles).toHaveLength(2);
    for (const c of circles) expect(c[3]).toBe(3);
    // Spread outwards: the two sparks are at opposite sides of the spot (angles 0.25pi*... pi apart + 0.35 offset on the odd one).
    expect(circles[0]?.[1]).not.toBe(circles[1]?.[1]);
    const flat = new SparkPool(2);
    flat.spawn(spot, 1, 0x445566, SPARK_TICKS, true, 0);
    const g = fakeGfx();
    flat.draw(g.g, 6);
    expect(g.calls).toEqual([['fillStyle', 0x445566, 1], ['fillCircle', 100, 200, 8]]);
  });

  it('long-lived sparks are shard triangles reaching further than short ones', () => {
    const p = new SparkPool(4);
    p.spawn(spot, 1, 1, SHARD_TICKS, false, 0);
    const f = fakeGfx();
    p.draw(f.g, 0);
    expect(f.of('fillTriangle')).toHaveLength(1);
    expect(f.of('fillCircle')).toHaveLength(0);
    // k = 0.25 at p = 0, angle pi, reach 30 * 1.3: x = 100 - 39 * 0.25.
    const [, x, y, x2, y2, x3, y3] = f.of('fillTriangle')[0] as [string, number, number, number, number, number, number];
    expect(x).toBeCloseTo(90.25, 5);
    expect(y).toBeCloseTo(194, 5);
    expect([x2 - x, y2 - y, x3 - x, y3 - y]).toEqual([5, 10, -5, 10]);
  });

  it('a finished spark is removed and not drawn', () => {
    const p = new SparkPool(4);
    p.spawn(spot, 2, 1, SPARK_TICKS, false, 0);
    const f = fakeGfx();
    p.draw(f.g, SPARK_TICKS);
    expect(p.live).toBe(0);
    expect(f.calls).toEqual([]);
  });
});

describe('RingPool', () => {
  it('draws a stroked ring that grows and fades; flat rings keep size and a thicker steady line', () => {
    const r = new RingPool();
    r.add(spot, 0xff0000, false, false, 0);
    const f = fakeGfx();
    r.draw(f.g, 0, () => 1);
    expect(f.calls[0]).toEqual(['lineStyle', 5, 0xff0000, 1]);
    expect(f.calls[1]).toEqual(['strokeCircle', 100, 200, 15]); // 0.5 x size at p 0
    const g = fakeGfx();
    r.draw(g.g, RING_TICKS / 2, () => 1);
    expect(g.calls[0]?.[3]).toBeCloseTo(0.5, 5);
    expect(g.calls[1]?.[3]).toBeGreaterThan(15);
    const flat = new RingPool();
    flat.add(spot, 0x00ff00, true, false, 0);
    const h = fakeGfx();
    flat.draw(h.g, 5, () => 0.5);
    expect(h.calls).toEqual([['lineStyle', 4, 0x00ff00, 0.5], ['strokeCircle', 100, 200, 30]]);
  });

  it('a flash is a filled circle at 0.8 alpha times the dim, gone after FLASH_TICKS', () => {
    const r = new RingPool();
    r.add(spot, 0xffffff, false, true, 0);
    const f = fakeGfx();
    r.draw(f.g, 0, () => 0.5);
    expect(f.calls).toEqual([['fillStyle', 0xffffff, 0.4], ['fillCircle', 100, 200, 30]]);
    const g = fakeGfx();
    r.draw(g.g, FLASH_TICKS, () => 1);
    expect(g.calls).toEqual([]);
    expect(r.live).toBe(0);
  });

  it('a full pool recycles the oldest ring', () => {
    const r = new RingPool();
    for (let i = 0; i < RING_POOL; i++) r.add({ ...spot, x: i }, 1, true, false, 10 + i);
    r.add({ ...spot, x: 99 }, 1, true, false, 30);
    expect(r.live).toBe(RING_POOL);
    const f = fakeGfx();
    r.draw(f.g, 20, () => 1);
    const xs = f.of('strokeCircle').map((c) => c[1]);
    expect(xs).toContain(99);
    expect(xs).not.toContain(0);
    expect(xs).toContain(1);
  });
});

describe('guard cues', () => {
  it('the shield is a translucent bubble with a white rim, thicker and opaque in high contrast', () => {
    const a = fakeGfx();
    drawShield(a.g, 100, 50, 40, 80, false);
    expect(a.calls).toEqual([['fillStyle', GUARD_COLOR, 0.22], ['fillCircle', 100, 90, 49.6], ['lineStyle', 3, 0xffffff, 0.85], ['strokeCircle', 100, 90, 49.6]]);
    const b = fakeGfx();
    drawShield(b.g, 100, 50, 40, 80, true);
    expect(b.of('lineStyle')).toEqual([['lineStyle', 5, 0xffffff, 1]]);
  });

  it('the bar is a black frame, a fill by meter and three quarter notches; low meter turns the fill to the break colour', () => {
    const a = fakeGfx();
    drawGuardBar(a.g, 100, 50, 80, 500);
    expect(a.of('fillRect')).toEqual([['fillRect', 66, 132, 68, 11], ['fillRect', 68, 134, 32, 7]]);
    expect(a.of('fillStyle')[1]).toEqual(['fillStyle', GUARD_COLOR, 1]);
    expect(a.of('lineBetween')).toEqual([['lineBetween', 84, 134, 84, 141], ['lineBetween', 100, 134, 100, 141], ['lineBetween', 116, 134, 116, 141]]);
    const low = fakeGfx();
    drawGuardBar(low.g, 100, 50, 80, 300);
    expect(low.of('fillStyle')[1]).toEqual(['fillStyle', BREAK_COLOR, 1]);
    const above = fakeGfx();
    drawGuardBar(above.g, 100, 50, 80, 301);
    expect(above.of('fillStyle')[1]).toEqual(['fillStyle', GUARD_COLOR, 1]);
  });

  it('the bar is kept on screen near the arena floor', () => {
    const a = fakeGfx();
    drawGuardBar(a.g, 100, 700, 80, 1000);
    expect(a.of('fillRect')[1]?.[2]).toBe(720 - 7 - 2);
  });

  it('a full idle meter draws nothing; guarding draws the shield and bar; the counters follow', () => {
    const d = newDrawn();
    const idle = fakeGfx();
    drawGuardCues(idle.g, { guarding: () => false, guard: () => 1000 }, 1, 100, 50, 40, 80, false, d);
    expect(idle.calls).toEqual([]);
    expect(d).toMatchObject({ shields: 0, nBars: 0 });
    const hurt = fakeGfx();
    drawGuardCues(hurt.g, { guarding: () => false, guard: () => 400 }, 1, 100, 50, 40, 80, false, d);
    expect(hurt.of('fillCircle')).toHaveLength(0);
    expect(hurt.of('fillRect')).toHaveLength(2);
    const up = fakeGfx();
    drawGuardCues(up.g, { guarding: () => true, guard: () => 1000 }, 2, 100, 50, 40, 80, false, d);
    expect(up.of('fillCircle')).toHaveLength(1);
    expect(up.of('fillRect')).toHaveLength(2);
    expect(d.shields).toBe(1);
    expect(d.nBars).toBe(2);
    expect(d.bars).toEqual([400, 1000]);
    drawGuardCues(fakeGfx().g, { guarding: () => true, guard: () => 7 }, 3, 0, 0, 1, 1, false, d);
    expect(d.nBars).toBe(3);
    expect(drawnBars(d)).toEqual([400, 1000]); // capped at two
  });

  it('resetDrawn zeroes the per-fighter counters but not ghosts or projectiles', () => {
    const d = { ...newDrawn(), ghosts: 3, projectiles: 4, trails: 1, shields: 2, roots: 1, nBars: 2, rootBack: 5, rootFront: 5 };
    resetDrawn(d);
    expect(d).toMatchObject({ ghosts: 3, projectiles: 4, trails: 0, shields: 0, roots: 0, nBars: 0, rootBack: 0, rootFront: 0, frosts: 0 });
  });
});

describe('drawRoot', () => {
  const box = { cx: 100, by: 50, w: 40, h: 80 };
  it('a free fighter clears its slot and draws nothing', () => {
    const since = new Float64Array([-1, 77]);
    const back = fakeGfx();
    const front = fakeGfx();
    const d = newDrawn();
    drawRoot(back.g, front.g, since, 1, false, 10, box, false, false, d);
    expect(since[1]).toBe(-1);
    expect(back.calls.length + front.calls.length).toBe(0);
    expect(d.roots).toBe(0);
  });

  it('a rooted fighter remembers its first tick and grows the rope; fully grown counts every rope segment on both halves', () => {
    const since = new Float64Array([-1]);
    const back = fakeGfx();
    const front = fakeGfx();
    const d = newDrawn();
    drawRoot(back.g, front.g, since, 0, true, 40, box, false, false, d);
    expect(since[0]).toBe(40);
    expect(d.roots).toBe(1);
    expect(d.rootBack).toBe(0); // age 0: nothing revealed yet
    drawRoot(back.g, front.g, since, 0, true, 60, box, false, false, d);
    expect(since[0]).toBe(40);
    expect(d.rootBack).toBe(2 * HALF_SEGS);
    expect(d.rootFront).toBe(2 * HALF_SEGS);
    expect(d.roots).toBe(2);
    expect(back.of('lineStyle').map((c) => c.slice(1))).toContainEqual([3, ROPE_COLOR, 1]);
    expect(back.of('strokePath')).toHaveLength(4);
    expect(front.of('strokePath')).toHaveLength(4);
  });

  it('reduced motion draws the closed rope on the first tick; high contrast thickens the line', () => {
    const since = new Float64Array([-1]);
    const back = fakeGfx();
    const d = newDrawn();
    drawRoot(back.g, fakeGfx().g, since, 0, true, 5, box, true, true, d);
    expect(d.rootBack).toBe(2 * HALF_SEGS);
    expect(back.of('lineStyle').map((c) => c[1])).toEqual([8, 8, 5, 5]);
  });
});

describe('drawTrailDots', () => {
  const proj = (over: Partial<RenderProjectile> = {}): RenderProjectile => ({ id: 3, w: 20, h: 12, sprite: 'fireball', ...over }) as RenderProjectile;
  const fed = () => {
    const t = createDefenceTrail();
    for (let tick = 0; tick < 7; tick++) t.sample(3, 10 * tick, 5, tick);
    return t;
  };

  it('draws a colour dot and a white core per trail dot, older dots smaller and fainter', () => {
    const f = fakeGfx();
    expect(drawTrailDots(f.g, fed(), proj(), 0xff8800, 6)).toBe(3);
    const fills = f.of('fillStyle');
    expect(fills.map((c) => c[1])).toEqual([0xff8800, 0xffffff, 0xff8800, 0xffffff, 0xff8800, 0xffffff]);
    expect(fills.filter((_, i) => i % 2 === 0).map((c) => c[2])).toEqual([0.5, 0.3, 0.15]);
    const circles = f.of('fillCircle');
    expect(circles.map((c) => c[1])).toEqual([40, 40, 20, 20, 0, 0]); // 2, 4, 6 ticks back, colour then core
    const r = Math.max(6, (20 + 12) / 4 + 2);
    expect(circles[0]?.[3]).toBeCloseTo(r * 0.85, 5);
    expect(circles[1]?.[3]).toBeCloseTo(0.45 * r * 0.85, 5);
    expect(circles[4]?.[3]).toBeLessThan(circles[0]?.[3] as number);
  });

  it('gives a diagonal shot the same dots as an eastward one, although its hit box is a bigger square', () => {
    const size = (p: RenderProjectile): number | undefined => { const f = fakeGfx(); drawTrailDots(f.g, fed(), p, 1, 6); return f.of('fillCircle')[0]?.[3]; };
    expect(size(proj({ w: 85, h: 85, drawW: 110, drawH: 10 }))).toBe(size(proj({ w: 110, h: 10, drawW: 110, drawH: 10 })));
  });

  it('draws nothing for a projectile not sampled this tick', () => {
    const f = fakeGfx();
    expect(drawTrailDots(f.g, fed(), proj(), 1, 9)).toBe(0);
    expect(f.calls).toEqual([]);
  });
});

describe('DashGhosts', () => {
  const images: { visible: boolean; alpha: number }[] = [];
  const scene = {
    add: {
      image: () => {
        const o: Record<string, unknown> = { visible: true, alpha: 1 };
        const chain = (k: string) => (v: unknown) => {
          o[k] = v;
          return o;
        };
        Object.assign(o, { setOrigin: () => o, setDepth: () => o, setVisible: chain('visible'), setAlpha: chain('alpha') });
        images.push(o as never);
        return o;
      },
    },
  };
  const make = () => new DashGhosts(scene as never, 5);

  it('starts with hidden slots', () => {
    const d = make();
    expect(d.slots[2]).toBe(HIDDEN);
    expect(d.slots[DS + 2]).toBe(HIDDEN);
    expect(d.slots[0]).toBe(-1);
  });

  it('reuses the fighter slot, else the free one, else the one ending first', () => {
    const d = make();
    d.start(7, 10, 20, 0xaa);
    d.start(8, 12, 40, 0xbb);
    expect([d.slots[0], d.slots[DS]]).toEqual([7, 8]);
    d.start(7, 30, 35, 0xcc);
    expect(Array.from(d.slots.slice(0, DS))).toEqual([7, 30, 35, 0xcc]);
    d.start(9, 31, 50, 0xdd); // slot 0 ends first (35 < 40)
    expect(d.slots[0]).toBe(9);
    expect(d.slots[DS]).toBe(8);
    expect(DASH_POOL).toBe(2);
  });

  it('fades visible afterimages by age and hides faded ones; the count is of the still drawn', () => {
    const d = make();
    d.start(1, 0, 10, 1);
    for (let k = 0; k < 3; k++) d.image(0, k).setVisible(true);
    expect(d.draw(10)).toBe(3);
    expect(d.images.map((g) => g.alpha)).toEqual([0.5, 0.3, 0.15]);
    expect(d.draw(13)).toBe(3);
    expect(d.images[0]?.alpha).toBeCloseTo(0.25, 5); // half way through the 6 tick fade
    expect(d.draw(16)).toBe(0);
    expect(d.images.every((g) => !g.visible)).toBe(true);
  });
});

describe('createLocator', () => {
  const ch = (o: Partial<RenderCharacter>): RenderCharacter => ({ id: 1, team: 0, x: 100, y: 200, w: 40, h: 80, flags: 0, ...o }) as RenderCharacter;
  const pr = (o: Partial<RenderProjectile>): RenderProjectile => ({ id: 9, x: 10, y: 20, w: 8, h: 16, ...o }) as RenderProjectile;
  const view = (cs: RenderCharacter[], ps: RenderProjectile[]): RenderView =>
    ({ arcade: () => false, forEachCharacter: (f: (c: RenderCharacter) => void) => { cs.forEach(f); }, forEachProjectile: (f: (p: RenderProjectile) => void) => { ps.forEach(f); } }) as unknown as RenderView;

  it('finds a fighter by its box centre, half size and top', () => {
    const l = createLocator(view([ch({ id: 1 }), ch({ id: 2, team: 1, x: 500 })], []));
    expect(l.at(2)).toBe(true);
    expect(l.pt).toEqual({ x: 520, y: 240, size: 40, top: 200 });
  });

  it('finds a projectile by its box when no fighter has the id', () => {
    const l = createLocator(view([ch({ id: 1 })], [pr({ id: 9 })]));
    expect(l.at(9)).toBe(true);
    expect(l.pt).toEqual({ x: 14, y: 28, size: 8, top: 20 });
  });

  it('does not find benched or dead fighters or unknown ids', () => {
    const l = createLocator(view([ch({ id: 1, flags: EntityFlag.benched }), ch({ id: 2, flags: EntityFlag.dead })], []));
    expect(l.at(1)).toBe(false);
    expect(l.at(2)).toBe(false);
    expect(l.at(5)).toBe(false);
  });

  it('teamOf reads the team, and -1 when gone', () => {
    const l = createLocator(view([ch({ id: 1, team: 0 }), ch({ id: 2, team: 1 })], []));
    expect(l.teamOf(2)).toBe(1);
    expect(l.teamOf(1)).toBe(0);
    expect(l.teamOf(4)).toBe(-1);
  });
});
