import { describe, expect, it } from 'vitest';
import {
  ArcadeHudModel, NUMBER_BANNER_ALPHA, NUMBER_FAN, NUMBER_MS, NUMBER_RISE_PX, NUMBER_SLOTS, NUMBER_MERGE_MS, NUMBERS_PER_FIGHTER,
  numberAlpha, numberLabel, numberRise, projectToHud, clampNumber, clearOfPops, NUMBER_TOP, NUMBER_POP_GAP, NUMBER_CALL_HOLD_MS, numberHeld, hudFrame, viewOfCamera,
} from './arcade-hud';

describe('damage numbers', () => {
  it('fan wide enough that two-digit numbers on one tick do not touch, and dim under a banner (r17 KO stack)', () => {
    const slots = NUMBER_FAN.slice(0, 3);
    // a 30 px bold two-digit number is about 36 px wide: neighbours in the fan must sit further apart than that
    expect(Math.abs((slots[1]?.[0] ?? 0) - (slots[0]?.[0] ?? 0))).toBeGreaterThan(40);
    expect(Math.abs((slots[2]?.[0] ?? 0) - (slots[0]?.[0] ?? 0))).toBeGreaterThan(40);
    expect(NUMBER_BANNER_ALPHA).toBeLessThan(0.5);
    expect(NUMBER_BANNER_ALPHA).toBe(0.4);
  });
  it('float up 24 px over 500 ms; reduced motion fades them in place', () => {
    expect([0, NUMBER_MS / 2, NUMBER_MS, NUMBER_MS * 2].map((a) => numberRise(a, false))).toEqual([-0, -12, -24, -24]);
    expect(numberRise(NUMBER_MS, false)).toBe(-NUMBER_RISE_PX);
    expect(numberRise(NUMBER_MS / 2, true)).toBe(0);
    expect([0, NUMBER_MS / 2, NUMBER_MS * 0.75, NUMBER_MS].map(numberAlpha)).toEqual([1, 1, 0.5, 0]);
  });
  it('label whole points (at least 1 for real damage) and say COUNTER in words', () => {
    expect(numberLabel(12.4, false)).toBe('12');
    expect(numberLabel(0.2, false)).toBe('1');
    expect(numberLabel(0, false)).toBe('0');
    expect(numberLabel(30, true)).toBe('30 COUNTER');
  });
  it('are pooled: a fixed set of slots, the oldest reused, expired after 500 ms', () => {
    const m = new ArcadeHudModel();
    for (let i = 0; i < NUMBER_SLOTS + 1; i++) m.spawn(i * 200, 0, i, false, false);
    expect(m.numbers).toHaveLength(NUMBER_SLOTS);
    expect(m.numbers[0]).toMatchObject({ live: true, x: NUMBER_SLOTS * 200, serial: 2 });
    m.update(NUMBER_MS - 1, [0, 0], [0, 0]);
    expect(m.numbers.filter((n) => n.live)).toHaveLength(NUMBER_SLOTS);
    expect(m.numbers.every((n) => n.live)).toBe(true);
    m.update(1, [0, 0], [0, 0]);
    expect(m.numbers.some((n) => n.live)).toBe(false);
  });
  it('fan out when several land on the same spot (spread over time, past the merge window)', () => {
    const m = new ArcadeHudModel();
    for (let i = 0; i < 3; i++) {
      m.spawn(100, 100, 5, false, false);
      m.update(NUMBER_MERGE_MS, [0, 0], [0, 0]);
    }
    expect(new Set(m.numbers.slice(0, 3).map((n) => `${String(n.x)},${String(n.y)}`)).size).toBe(3);
  });
  it('merge hits within a few ticks on one fighter into one number', () => {
    const m = new ArcadeHudModel();
    m.spawn(100, 100, 5, false, false);
    m.update(20, [0, 0], [0, 0]);
    m.spawn(110, 95, 7, false, false);
    expect(m.numbers.filter((n) => n.live)).toHaveLength(1);
    expect(m.numbers[0]).toMatchObject({ amount: 12, serial: 2 });
    m.spawn(400, 100, 3, false, false);
    expect(m.numbers.filter((n) => n.live)).toHaveLength(2);
  });
  it('cap the live numbers around one fighter, reusing the oldest', () => {
    const m = new ArcadeHudModel();
    for (let i = 0; i < 12; i++) {
      m.spawn(100, 100, 1, false, false);
      m.update(NUMBER_MERGE_MS, [0, 0], [0, 0]);
    }
    expect(m.numbers.filter((n) => n.live).length).toBeLessThanOrEqual(NUMBERS_PER_FIGHTER);
  });
});

describe('projectToHud', () => {
  const to = { x: 0, y: 0, w: 1280, h: 720 };
  it('is the identity for an unpanned, unzoomed view', () => {
    expect(projectToHud(300, 200, to, to, { x: 0, y: 0 })).toEqual({ x: 300, y: 200 });
  });
  it('follows pan and zoom', () => {
    const from = { x: 640, y: 0, w: 1280, h: 720 };
    expect(projectToHud(1280, 360, from, to, { x: 0, y: 0 })).toEqual({ x: 640, y: 360 });
    const wide = { x: 0, y: -180, w: 1920, h: 1080 };
    expect(projectToHud(960, 360, wide, to, { x: 0, y: 0 })).toEqual({ x: 640, y: 360 });
  });
});

describe('clearOfPops', () => {
  const frame = { x: 0, y: 0, w: 1280, h: 720 };
  const out = { x: 0, y: 0 };
  it('never lifts above the HUD band when a full-height wall of pops stands in the way', () => {
    const wall = { x: 0, y: 0, w: 1280, h: 700 };
    const r = clearOfPops(600, 400, 30, 30, frame, [wall], 1, out);
    expect(r.y).toBe(NUMBER_TOP + 30);
  });
  const hits = (x: number, y: number, hw: number, h: number, r: { x: number; y: number; w: number; h: number }): boolean =>
    x + hw > r.x && x - hw < r.x + r.w && y > r.y && y - h < r.y + r.h;
  it('leaves a number alone when nothing touches it', () => {
    expect(clearOfPops(300, 300, 30, 30, frame, [{ x: 900, y: 300, w: 80, h: 40 }], 1, out)).toEqual({ x: 300, y: 300 });
  });
  it('moves off an overlapping pop to the nearer side, with a gap', () => {
    const pop = { x: 280, y: 280, w: 100, h: 40 };
    const r = clearOfPops(300, 310, 30, 30, frame, [pop], 1, out);
    expect(r.x).toBe(280 - NUMBER_POP_GAP - 30);
    expect(hits(r.x, r.y, 30, 30, pop)).toBe(false);
  });
  it('a tie goes toward the frame centre', () => {
    const pop = { x: 570, y: 280, w: 100, h: 40 };
    expect(clearOfPops(620, 310, 30, 30, frame, [pop], 1, out).x).toBeGreaterThan(620);
  });
  it('clears two obstacles in turn', () => {
    const a = { x: 270, y: 280, w: 60, h: 40 };
    const b = { x: 190, y: 280, w: 70, h: 40 };
    const r = clearOfPops(300, 310, 30, 30, frame, [a, b], 2, out);
    expect(hits(r.x, r.y, 30, 30, a)).toBe(false);
    expect(hits(r.x, r.y, 30, 30, b)).toBe(false);
  });
  it('goes above the obstacle when neither side fits in the frame', () => {
    const wall = { x: 0, y: 280, w: 1280, h: 40 };
    const r = clearOfPops(600, 310, 30, 30, frame, [wall], 1, out);
    expect(r.y).toBe(280 - NUMBER_POP_GAP);
  });
  it('honours the count, ignoring obstacles past it', () => {
    expect(clearOfPops(300, 310, 30, 30, frame, [{ x: 280, y: 280, w: 100, h: 40 }], 0, out)).toEqual({ x: 300, y: 310 });
  });
  it('respects a wide frame', () => {
    const wide = { x: -200, y: 0, w: 1680, h: 720 };
    const pop = { x: -150, y: 280, w: 100, h: 40 };
    expect(clearOfPops(-120, 310, 30, 30, wide, [pop], 1, out).x).toBeGreaterThanOrEqual(-200);
  });
});

describe('clampNumber', () => {
  const frame = { x: 0, y: 0, w: 1280, h: 720 };
  it('keeps a number inside the sides, below the HUD band and above the action bar', () => {
    expect(clampNumber(0, 300, 40, 40, frame, []).x).toBe(56);
    expect(clampNumber(1300, 300, 40, 40, frame, []).x).toBe(1280 - 56);
    expect(clampNumber(600, 20, 40, 40, frame, []).y).toBe(160);
    expect(clampNumber(600, 700, 40, 40, frame, []).y).toBe(632);
  });
  it('slides clear of the combo readout towards the centre', () => {
    const combo = { x: 24, y: 110, w: 100, h: 40 };
    const r = clampNumber(100, 150, 40, 40, frame, [combo]);
    expect(r.x - 40).toBeGreaterThanOrEqual(124);
  });
  it('drops under a wide rect instead of sliding far', () => {
    const call = { x: 300, y: 200, w: 360, h: 40 };
    const r = clampNumber(480, 230, 40, 40, frame, [call]);
    expect(r.y - 40).toBeGreaterThanOrEqual(240);
    expect(r.y).toBeLessThanOrEqual(632);
    expect(r.x).toBe(480);
  });
});

describe('clampNumber on a tall frame', () => {
  it('keeps the floor limit 88 px above the frame bottom (632 at 720)', () => {
    expect(clampNumber(600, 3000, 40, 40, { x: 0, y: 0, w: 1280, h: 1944 }, []).y).toBe(1944 - 88);
    expect(clampNumber(600, 700, 40, 40, { x: 0, y: 0, w: 1280, h: 720 }, []).y).toBe(632);
  });
});

describe('hudFrame', () => {
  it('is the plain frame at 1280 and widens about the centre', () => {
    expect(hudFrame(1280)).toEqual({ x: 0, y: 0, w: 1280, h: 720 });
    expect(hudFrame(1462)).toEqual({ x: -91, y: 0, w: 1462, h: 720 });
    expect(hudFrame(1280, undefined, 1944)).toEqual({ x: 0, y: 0, w: 1280, h: 1944 });
  });
  it('matches the HUD camera (zoom = res, centred on 640,360)', () => {
    const res = 1.5;
    const w = 1558;
    const cam = { scrollX: 640 - (w * res) / 2, scrollY: 360 - (720 * res) / 2, width: w * res, height: 720 * res, zoom: res };
    const v = viewOfCamera(cam, { x: 0, y: 0, w: 0, h: 0 });
    const f = hudFrame(w);
    expect([v.x, v.y, v.w, v.h].map((n) => Math.round(n * 1e6) / 1e6)).toEqual([f.x, f.y, f.w, f.h]);
  });
  it('projectToHud inverts by swapping the frames', () => {
    const a = { x: 100, y: 50, w: 900, h: 506 };
    const b = hudFrame(1558);
    const p = projectToHud(321, 77, a, b, { x: 0, y: 0 });
    const q = projectToHud(p.x, p.y, b, a, { x: 0, y: 0 });
    expect(q.x).toBeCloseTo(321, 9);
    expect(q.y).toBeCloseTo(77, 9);
  });
});

describe('damage numbers during the TAG! call', () => {
  it('waits up to NUMBER_CALL_HOLD_MS while the call shows, then plays its full life', () => {
    const m = new ArcadeHudModel();
    m.callUp = true;
    m.spawn(100, 200, 122, false, false);
    const n = m.numbers.find((x) => x.live);
    if (!n) throw new Error('no number');
    expect(numberHeld(n, m.callUp)).toBe(true);
    m.update(NUMBER_CALL_HOLD_MS - 20, [0, 0], [0, 0]);
    expect(n.age).toBe(0);
    expect(numberHeld(n, true)).toBe(true);
    m.update(40, [0, 0], [0, 0]);
    expect(numberHeld(n, true)).toBe(false);
    m.update(NUMBER_MS, [0, 0], [0, 0]);
    expect(n.live).toBe(false);
  });
  it('is unchanged with no call up', () => {
    const m = new ArcadeHudModel();
    m.spawn(100, 200, 5, false, false);
    const n = m.numbers.find((x) => x.live);
    m.update(100, [0, 0], [0, 0]);
    expect(n?.age).toBe(100);
    expect(numberHeld({ age: 0, held: 0 }, false)).toBe(false);
  });
});
