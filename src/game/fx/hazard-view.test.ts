import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import {
  ARCADE_WORLD_BASE, ArcadeW, DEFAULT_SIM_FLAGS, HAZARD_ACTIVE_TICKS, RoundPhase, SimEventKind, arcadePlayfield, characterId, createMatch,
  createRenderView, createSnapshotBuf, restore, snapshot, step, type SimWorld,
} from '../../core';
import { STATUS_WORD } from '../hud/status-icons';
import { LOCAL_SIDE_KEY, LOCAL_TWO_KEY } from '../platform/local-side';
import { earthPulse, columnMarks, dangerGlyphAlpha, WARN_CORE, edgeCues, chevronShift, hazardAnnouncement, hazardLabel, HAZARD_COLORS, HAZARD_LIGHTS, hazardWarnAlpha, impactFlash, dustLook, DUST_TICKS, HAZARD_WORDS, warnProgress, chipAvoidRect, publishAvoidSlot, chipClearX, chipClearY, hazardReach, hazardState, mountHazardView, ROCK_CORNER_PX } from './hazard-view';

describe('hazard view helpers', () => {
  it('the warning firms up as the strike nears and blinks unless reduced motion is on', () => {
    expect(hazardWarnAlpha(50, 50, 0, true)).toBeCloseTo(0.35);
    expect(hazardWarnAlpha(1, 50, 0, true)).toBeGreaterThan(hazardWarnAlpha(40, 50, 0, true));
    expect(hazardWarnAlpha(0, 50, 0, true)).toBeCloseTo(0.8);
    const steady = [0, 3, 6, 9, 12].map((t) => hazardWarnAlpha(25, 50, t, true));
    expect(new Set(steady).size).toBe(1);
    expect(hazardWarnAlpha(25, 50, 6, false)).toBeLessThan(hazardWarnAlpha(25, 50, 0, false));
  });

  it('chevrons scroll the hazard way within one gap and hold still under reduced motion', () => {
    expect(chevronShift(10, 1, 72, false)).toBe(20);
    expect(chevronShift(10, -1, 72, false)).toBe(52);
    expect(chevronShift(1000, 1, 72, false)).toBeLessThan(72);
    expect(chevronShift(10, 1, 72, true)).toBe(0);
  });

  it('warn glyphs stay bright through the blink dip and the fire core is near-white on every channel', () => {
    expect(dangerGlyphAlpha(0.19)).toBeGreaterThanOrEqual(0.6);
    expect(dangerGlyphAlpha(0.8)).toBeCloseTo(1);
    expect(dangerGlyphAlpha(2)).toBeCloseTo(1);
    const core = WARN_CORE[1] ?? 0;
    for (const ch of [core >> 16, (core >> 8) & 255, core & 255]) expect(ch).toBeGreaterThanOrEqual(0xe0);
  });

  it('the rockfall ground pulse swings 0.5 to 1 about 2 Hz (under 3 flashes a second) and holds steady under reduced motion', () => {
    const v = Array.from({ length: 24 }, (_, t) => earthPulse(t, false));
    expect(Math.min(...v)).toBeCloseTo(0.5);
    expect(Math.max(...v)).toBeCloseTo(1);
    expect(earthPulse(24, false)).toBe(earthPulse(0, false));
    expect(earthPulse(3, false)).toBeCloseTo(0.625); // mid-slope on the way up
    expect(earthPulse(21, false)).toBeCloseTo(0.625); // and on the way down
    for (const t of [0, 5, 9, 17]) expect(earthPulse(t, true)).toBe(0.75);
  });

  it('column marks stay inside the box, wrap within one gap and hold still at shift 0', () => {
    const a = columnMarks(100, 200, 64, 0);
    expect(a).toEqual([100, 164, 228, 292]);
    expect(columnMarks(100, 200, 64, 70)[0]).toBe(106);
    expect(columnMarks(100, 200, 64, -2)[0]).toBe(162);
    expect(columnMarks(100, 200, 0, 5)).toEqual([]);
    for (const y of columnMarks(100, 200, 64, 31)) expect(y >= 100 && y < 300).toBe(true);
  });

  it('each element hazard has its own muted colour', () => {
    expect(new Set(HAZARD_COLORS.slice(1)).size).toBe(4);
  });

  it('tide and gust strikes use a pale light that is far brighter than their muted body (r19 contrast) yet stays desaturated', () => {
    const lum = (c: number): number => 0.299 * (c >> 16) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255);
    const sat = (c: number): number => { const m = [c >> 16, (c >> 8) & 255, c & 255]; return (Math.max(...m) - Math.min(...m)) / 255; };
    for (const kind of [2, 4]) {
      expect(lum(HAZARD_LIGHTS[kind] ?? 0)).toBeGreaterThan(lum(HAZARD_COLORS[kind] ?? 0) + 60);
      expect(sat(HAZARD_LIGHTS[kind] ?? 0)).toBeLessThan(0.3);
    }
  });

  it('each hazard has a screen-reader warning line, none for no hazard', () => {
    for (const k of [1, 2, 3, 4]) expect(hazardAnnouncement(k)).toMatch(/ (warning|shift)$/);
    expect(hazardAnnouncement(0)).toBe('');
    expect(new Set([1, 2, 3, 4].map(hazardAnnouncement)).size).toBe(4);
  });
});

describe('rockfall and fire telegraph helpers (r21)', () => {
  it('the countdown runs 0 to 1', () => {
    expect(warnProgress(50, 50)).toBe(0);
    expect(warnProgress(0, 50)).toBe(1);
    expect(warnProgress(99, 50)).toBe(0);
  });
  it('the impact flashes (an outline and burst, not a filled box) for exactly the first 2 ticks of the strike', () => {
    expect([-1, 0, 1, 2, 3].map(impactFlash).map((a) => a > 0)).toEqual([false, true, true, false, false]);
  });

  it('the warning chip names each hazard with whole seconds left, never below 1s', () => {
    expect([1, 2, 3, 4].map((k) => hazardLabel(k, 150))).toEqual(['LAVA 3s', 'RIPTIDE 3s', 'ROCKFALL 3s', 'GUST 3s']);
    expect(hazardLabel(3, 51)).toBe('ROCKFALL 2s');
    expect(hazardLabel(1, 1)).toBe('LAVA 1s');
    expect(hazardLabel(0, 100)).toBe('');
  });

  it('no hazard warning word is also a status chip word (one word, one thing)', () => {
    const chips = Object.values(STATUS_WORD);
    expect(chips).toContain('TIDE');
    for (const word of HAZARD_WORDS.slice(1)) expect(chips).not.toContain(word);
  });

  it('names the hazard in short screen-reader lines', () => {
    expect([1, 2, 3, 4].map(hazardAnnouncement)).toEqual(['Lava lane warning', 'Riptide warning', 'Rockfall warning', 'Gust warning']);
  });

  it('edge cues point at the off-screen part of a box and are empty when it is fully visible or fully away', () => {
    const view = { x: 100, y: 0, width: 800, height: 600 };
    expect(edgeCues(view, { x: 300, y: 100, w: 100, h: 400 })).toEqual([]);
    expect(edgeCues(view, { x: 0, y: 100, w: 99, h: 400 })).toEqual([]);
    expect(edgeCues(view, { x: 40, y: 100, w: 200, h: 400 })).toEqual([{ side: 'left', pos: 300 }]);
    expect(edgeCues(view, { x: 850, y: 100, w: 200, h: 400 })).toEqual([{ side: 'right', pos: 300 }]);
    expect(edgeCues(view, { x: 400, y: 500, w: 100, h: 300 })).toEqual([{ side: 'bottom', pos: 450 }]);
    expect(edgeCues(view, { x: 0, y: 0, w: 2000, h: 600 }).map((c) => c.side)).toEqual(['left', 'right']);
  });

  it('rockfall dust grows and fades over DUST_TICKS, holds still when reduced, and is null outside the window', () => {
    expect(dustLook(-1, false)).toBeNull();
    expect(dustLook(DUST_TICKS, false)).toBeNull();
    const a = dustLook(2, false);
    const b = dustLook(12, false);
    expect(a && b && b.t > a.t && b.alpha < a.alpha).toBe(true);
    expect(dustLook(0, false)?.alpha).toBe(1);
    expect(dustLook(3, true)?.t).toBe(1);
    expect(dustLook(20, true)?.alpha).toBeLessThan(dustLook(3, true)?.alpha ?? 0);
  });
});

describe('hazard warning chip as a HUD avoid source', () => {
  it('maps a centred world box to a HUD rect through the camera view', () => {
    const from = { x: 100, y: 50, w: 640, h: 360 };
    const to = { x: 0, y: 0, w: 1280, h: 720 };
    // Centre (420, 230) is the view centre; a 100 x 30 box doubles to 200 x 60 and sits centred on (640, 360).
    expect(chipAvoidRect(420, 230, 100, 30, from, to)).toEqual({ x: 540, y: 330, w: 200, h: 60 });
  });

  it('fills the lower empty slot, replaces the rect and clears on undefined', () => {
    const all: { x: number; y: number; w: number; h: number }[][] = [];
    const r = { x: 1, y: 2, w: 3, h: 4 };
    publishAvoidSlot(all, 1, r);
    expect(all).toEqual([[], [r]]);
    publishAvoidSlot(all, 1, undefined);
    expect(all).toEqual([[], []]);
  });
});


describe('hazard chip stays off the fighters (qa r118)', () => {
  const overlaps = (cx: number, w: number, r: { x: number; w: number }): boolean => cx + w / 2 > r.x && cx - w / 2 < r.x + r.w;
  it('keeps the spot when no fighter is under it', () => {
    expect(chipClearX(300, 100, 200, 30, [{ x: 800, y: 80, w: 40, h: 80 }], 100, 900)).toBe(300);
  });
  it('slides beside a fighter it would cover, inside the bounds', () => {
    const foe = { x: 800, y: 80, w: 40, h: 80 };
    const c = chipClearX(820, 100, 200, 30, [foe], 100, 900);
    expect(overlaps(c, 200, foe)).toBe(false);
    expect(c).toBeGreaterThanOrEqual(100);
    expect(c).toBeLessThanOrEqual(900);
  });
});

describe('hazard chip lifts above a fighter in the lane (gust-label-foe-overlap)', () => {
  const foe = { x: 800, y: 300, w: 40, h: 80 };
  it('keeps the height when no fighter is under it', () => {
    expect(chipClearY(820, 250, 200, 30, [foe], 100, 900)).toBe(250);
  });
  it('lifts clear above the head box', () => {
    const c = chipClearY(820, 320, 200, 30, [foe], 100, 900);
    expect(c + 15).toBeLessThanOrEqual(foe.y);
  });
  it('drops below the feet when lifting would enter the HUD strip', () => {
    const c = chipClearY(820, 320, 200, 30, [foe], 300, 900);
    expect(c - 15).toBeGreaterThanOrEqual(foe.y + foe.h);
  });
  it('keeps the height when neither side fits', () => {
    expect(chipClearY(820, 320, 200, 30, [foe], 320, 330)).toBe(320);
  });
});

// What is drawn against what the real sim does (hazard-warnings-match-hits-1225): the hazard boxes come from the running sim, and whether a
// spot hurts is asked of the sim by standing a fighter there on the strike tick. No hazard sizes are copied here.
type Call = readonly [string, readonly number[]];
interface Rect { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
const [FIRE, WATER, EARTH, AIR] = [1, 2, 3, 4] as const;

function recorder(log: Call[]): unknown {
  const g: unknown = new Proxy({}, { get: (_o, p) => (...args: number[]) => { if (p === 'clear') log.length = 0; else log.push([String(p), args]); return g; } });
  return g;
}

/** A live match on a stage of `kind` with `p1` against `p2`, both at height `y`, mounted on a recording arena. */
function stage(kind: number, p1 = 'pax', p2 = 'pax', opts: { y?: number; reduced?: boolean; registry?: Record<string, unknown> } = {}) {
  const world: SimWorld = createMatch({
    simVersion: 54, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(p1), xp: 1 }], p2: [{ character: characterId(p2), xp: 1 }],
  });
  const s = world.state;
  for (const [f, v] of [[ArcadeW.round, 1], [ArcadeW.phase, RoundPhase.fight], [ArcadeW.phaseUntil, 0], [ArcadeW.stage, kind], [ArcadeW.patchCount, 0]] as const) s.arcade[ARCADE_WORLD_BASE + f] = v;
  const field = world.arena;
  [s.x[0], s.x[1]] = [500, 1300];
  for (const id of [0, 1]) s.y[id] = Math.min(Math.max(opts.y ?? 300, field.y), field.y + field.h - (s.h[id] ?? 0));
  const view = createRenderView(world);
  const gLog: Call[] = [];
  const glowLog: Call[] = [];
  const handlers: (() => void)[] = [];
  const events = { on: (_e: string, f: () => void) => { handlers.push(f); return events; }, once: () => events, off: () => events };
  const text: unknown = new Proxy({}, { get: (_o, p) => (p === 'width' || p === 'displayWidth' ? 120 : p === 'height' || p === 'displayHeight' ? 36 : () => text) });
  let made = 0;
  let shakes = 0;
  const arena = {
    events, cameras: { main: { shake: () => { shakes++; }, zoom: 1, worldView: { x: 0, y: 0, width: 1920, height: 720 } } }, scale: { width: 1280, height: 720 },
    add: { graphics: () => recorder(made++ === 0 ? gLog : glowLog), text: () => text },
    registry: { get: (k: string) => opts.registry?.[k], set: () => undefined },
  } as unknown as Phaser.Scene;
  mountHazardView(arena, view, () => opts.reduced === true, () => undefined);
  const frame = () => {
    const out = step(world, [0, 0]);
    for (const f of handlers) f();
    return out;
  };
  const toWarn = (): void => {
    for (let i = 0; i < 3000; i++) if (frame().some((e) => e.kind === SimEventKind.hazardWarn)) return;
    throw new Error('no hazard warning');
  };
  const hazard = (): Rect => {
    const [, x = 0, y = 0, w = 0, h = 0] = view.arcade()?.hazard ?? [];
    return { x, y, w, h };
  };
  const redraw = (): void => { for (const f of handlers) f(); };
  return { world, field, gLog, glowLog, frame, redraw, shakes: () => shakes, toWarn, hazard, marker: () => hazardState(arena)?.[0] };
}

const argsOf = (log: readonly Call[], name: string): readonly (readonly number[])[] => log.filter((c) => c[0] === name).map((c) => c[1]);
const rectOf = (args: readonly number[] | undefined): Rect => {
  const [x = 0, y = 0, w = 0, h = 0] = args ?? [];
  return { x, y, w, h };
};
/** The region the warning covers: the rock's rounded patch, else the lane's first fill. */
const drawn = (kind: number, log: readonly Call[]): Rect => rectOf(argsOf(log, kind === EARTH ? 'fillRoundedRect' : 'fillRect')[0]);

/** Runs to the tick before the strike, then answers "is fighter `id` with its feet at (fx, fy) caught on the strike tick?". */
function strikeProbe(m: ReturnType<typeof stage>, kind: number): (id: number, fx: number, fy: number) => boolean {
  const s = m.world.state;
  const at = createSnapshotBuf(s);
  snapshot(s, at);
  let ticks = 1;
  while (!step(m.world, [0, 0]).some((e) => e.kind === SimEventKind.hazardStrike)) ticks++;
  restore(s, at);
  for (let i = 1; i < ticks; i++) step(m.world, [0, 0]);
  snapshot(s, at);
  return (id, fx, fy) => {
    restore(s, at);
    const [w, h] = [s.w[id] ?? 0, s.h[id] ?? 0];
    const x = fx - w / 2;
    [s.x[id], s.y[id]] = [x, fy - h];
    s.x[1 - id] = fx < m.field.x + m.field.w / 2 ? m.field.x + m.field.w - (s.w[1 - id] ?? 0) : m.field.x;
    const events = step(m.world, [0, 0]);
    const caught = kind === WATER || kind === AIR ? s.x[id] !== x : events.some((e) => e.kind === SimEventKind.hazardHit && e['team'] === id);
    restore(s, at);
    return caught;
  };
}

/** Every spot the feet can reach near the drawn region hurts exactly when it is inside it (the rounded corners aside). */
function mismatches(m: ReturnType<typeof stage>, kind: number, id: number, r: Rect): string[] {
  const probe = strikeProbe(m, kind);
  const [w, h] = [m.world.state.w[id] ?? 0, m.world.state.h[id] ?? 0];
  const f = m.field;
  const axis = (lo: number, span: number, min: number, max: number): number[] => {
    const out = [lo - 1, lo + 1, lo + span - 1, lo + span + 1, min, max];
    for (let v = lo - 60; v <= lo + span + 60; v += 14) out.push(v);
    return out.filter((v) => v >= min && v <= max);
  };
  // A tide or gust cannot move a fighter already against the wall it pushes into, so stay off the side walls.
  const xs = axis(r.x, r.w, f.x + w / 2 + 2, f.x + f.w - w / 2 - 2);
  const ys = axis(r.y, r.h, f.y + h, f.y + f.h);
  const nearEdge = (v: number, lo: number, span: number): boolean => Math.min(Math.abs(v - lo), Math.abs(v - lo - span)) < ROCK_CORNER_PX;
  const bad: string[] = [];
  let probes = 0;
  for (const fx of xs) {
    for (const fy of ys) {
      if (kind === EARTH && nearEdge(fx, r.x, r.w) && nearEdge(fy, r.y, r.h)) continue;
      // On the field's own bottom edge the feet count as inside.
      const inside = fx > r.x && fx < r.x + r.w && fy > r.y && (fy < r.y + r.h || (fy === r.y + r.h && fy === f.y + f.h));
      probes++;
      if (probe(id, fx, fy) !== inside) bad.push(`(${String(fx)},${String(fy)}) drawn ${inside ? 'inside' : 'outside'}`);
    }
  }
  expect(probes).toBeGreaterThan(20);
  return bad;
}

describe('the warning covers where the hazard hurts (hazard-warnings-match-hits-1225)', () => {
  const field = arcadePlayfield();
  it.each([
    ['lava lane', FIRE, 'pax', 300], ['lava lane, big hero', FIRE, 'rokcore', 300],
    ['tide', WATER, 'pax', 300],
    ['wind band', AIR, 'pax', 300], ['wind band, big hero', AIR, 'rokcore', 300],
    ['rockfall mid field', EARTH, 'pax', 320], ['rockfall at the top', EARTH, 'pax', field.y], ['rockfall at the bottom', EARTH, 'pax', field.y + field.h],
    ['rockfall, big hero', EARTH, 'rokcore', 300],
  ] as const)('%s: feet outside the drawing are safe, inside are caught', (_name, kind, hero, y) => {
    const m = stage(kind, hero, hero, { y });
    m.toWarn();
    const r = drawn(kind, m.gLog);
    expect(r.x >= field.x && r.y >= field.y && r.x + r.w <= field.x + field.w && r.y + r.h <= field.y + field.h, JSON.stringify(r)).toBe(true);
    expect(mismatches(m, kind, 0, r)).toEqual([]);
  });

  it('is sized for the player at this screen: side 1 sees its own reach, two players see the larger one', () => {
    const extra = (registry: Record<string, unknown>): { extra: number; widths: number[] } => {
      const m = stage(FIRE, 'pax', 'rokcore', { registry });
      m.toWarn();
      return { extra: drawn(FIRE, m.gLog).w - m.hazard().w, widths: [m.world.state.w[0] ?? 0, m.world.state.w[1] ?? 0] };
    };
    const own = extra({});
    const [small = 0, big = 0] = own.widths;
    expect(big).toBeGreaterThan(small);
    expect(own.extra).toBe(small);
    expect(extra({ [LOCAL_SIDE_KEY]: 1 }).extra).toBe(big);
    expect(extra({ [LOCAL_TWO_KEY]: true }).extra).toBe(big);
  });

  it('hazardReach grows by half a fighter to the sides and a fighter height downward, cut to the field', () => {
    const f = { x: 0, y: 200, w: 1000, h: 440 };
    expect(hazardReach({ x: 300, y: 250, w: 100, h: 120 }, { w: 80, h: 80 }, f)).toEqual({ x: 260, y: 250, w: 180, h: 200 });
    expect(hazardReach({ x: 0, y: 520, w: 100, h: 120 }, { w: 80, h: 80 }, f)).toEqual({ x: 0, y: 520, w: 140, h: 120 });
    expect(hazardReach({ x: 900, y: 250, w: 100, h: 120 }, { w: 80, h: 80 }, f)).toEqual({ x: 860, y: 250, w: 140, h: 200 });
  });

  it.each([[FIRE], [EARTH], [AIR]])('hazard %i: the strike flash outlines the same region the warning did', (kind) => {
    const m = stage(kind);
    m.toWarn();
    const r = drawn(kind, m.gLog);
    const box = m.hazard();
    expect(r.w * r.h).toBeGreaterThan(box.w * box.h);
    for (let i = 0; i < 200 && m.marker()?.phase !== 'active'; i++) m.frame();
    expect(rectOf(argsOf(m.glowLog, kind === EARTH ? 'strokeRoundedRect' : 'strokeRect')[0])).toEqual(r);
  });

  it('the rockfall countdown is an inner outline that grows until it meets the rim at the strike', () => {
    const m = stage(EARTH, 'pax', 'pax', { reduced: true });
    m.toWarn();
    const share: number[] = [];
    while (m.marker()?.phase === 'warn') {
      const rects = argsOf(m.gLog, 'strokeRoundedRect');
      expect(argsOf(m.gLog, 'strokeRect')).toEqual([]); // no second, smaller box that reads as the danger
      share.push((rects[rects.length - 1]?.[2] ?? 0) / (rects[0]?.[2] ?? 1));
      m.frame();
    }
    expect(share[0]).toBeLessThan(0.35);
    expect(share[share.length - 1]).toBeGreaterThan(0.97);
    expect(share).toEqual([...share].sort((a, b) => a - b));
  });
});

describe('the strike look ends with the harm (hazard-warnings-match-hits-1225)', () => {
  /** The marker alpha of every active frame, and the ages (frames from the strike) that drew rockfall debris. */
  function afterStrike(kind: number, reduced = false): { alphas: number[]; dustAges: number[] } {
    const m = stage(kind, 'pax', 'pax', { reduced });
    m.toWarn();
    for (let i = 0; i < 200 && m.marker()?.phase !== 'active'; i++) m.frame();
    const alphas: number[] = [];
    const dustAges: number[] = [];
    for (let age = 0; age < 200; age++) {
      const mk = m.marker();
      if (mk) alphas.push(mk.alpha);
      if (argsOf(m.gLog, 'fillTriangle').length > 0) dustAges.push(age);
      m.frame();
    }
    return { alphas, dustAges };
  }

  it.each([[FIRE], [EARTH]])('hazard %i hits once, so its column or rock fades from the strike to nothing', (kind) => {
    const { alphas } = afterStrike(kind);
    const ticks = HAZARD_ACTIVE_TICKS[kind] ?? 0;
    expect(alphas.length).toBeGreaterThanOrEqual(ticks - 1);
    expect(alphas[0]).toBeGreaterThan(0.9);
    expect(alphas[Math.floor(ticks / 2)]).toBeLessThan(0.6);
    expect(alphas[alphas.length - 1]).toBeLessThan(0.15);
    for (let i = 1; i < alphas.length; i++) expect(alphas[i]).toBeLessThan(alphas[i - 1] ?? 0);
  });

  it.each([[WATER], [AIR]])('hazard %i pushes until it ends, so it stays in view until then', (kind) => {
    const { alphas } = afterStrike(kind);
    expect(alphas[Math.floor(alphas.length / 2)]).toBe(1);
    expect(alphas[alphas.length - 1]).toBeGreaterThanOrEqual(0.3);
  });

  it.each([[false], [true]])('the rockfall dust plays all its ticks although the hazard is gone sooner (reduced motion %s)', (reduced) => {
    expect(HAZARD_ACTIVE_TICKS[EARTH]).toBeLessThan(DUST_TICKS);
    expect(afterStrike(EARTH, reduced).dustAges).toEqual(Array.from({ length: DUST_TICKS }, (_, i) => i));
  });
});

describe('rockfall strike shake on a frozen tick', () => {
  it('shakes once, however many frames redraw the strike tick (pause, replay viewer held)', () => {
    const m = stage(EARTH);
    m.toWarn();
    for (let i = 0; i < 3000 && m.shakes() === 0; i++) m.frame();
    expect(m.shakes()).toBe(1);
    for (let i = 0; i < 60; i++) m.redraw();
    expect(m.shakes()).toBe(1);
  });
});
