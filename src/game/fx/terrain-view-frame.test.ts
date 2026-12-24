import { describe, expect, it } from 'vitest';
import { EntityFlag, SimEventKind, type RenderCharacter, type RenderView, type SimEvent } from '@core/index';
import { FIGHT_BANNER_TICKS } from '../hud/round-announcer';
import { BUFF_WORDS, MAX_SPARKS, SPARK_TICKS } from './terrain-fx';
import { TAG_CALL_TICKS } from './terrain-view-consts';
import type { StageBackdrop } from './terrain-stage';
import type { TerrainParts } from './terrain-view-draw';
import {
  addSpark, chipProbe, createHeroFinder, createSparkPool, destroyParts, drawSparks, hasVoidFighter, heroBadge, layoutChanged, scanEvents, type EventClocks,
} from './terrain-view-frame';

const chars = (list: Partial<RenderCharacter>[]): RenderView => ({ forEachCharacter: (fn: (c: RenderCharacter) => void) => { for (const c of list) fn(c as RenderCharacter); } }) as unknown as RenderView;
const ev = (kind: number, tick: number, seq: number): SimEvent => ({ kind, tick, seq }) as unknown as SimEvent;

describe('spark pool', () => {
  it('starts empty and addSpark offsets by 20 and wraps the ring', () => {
    const pool = createSparkPool();
    expect(pool.x.length).toBe(MAX_SPARKS);
    expect(pool.at[0]).toBe(Number.NEGATIVE_INFINITY);
    addSpark(pool, 1, 2, 9);
    expect([pool.x[0], pool.y[0], pool.at[0], pool.next]).toEqual([21, 22, 9, 1]);
    for (let i = 0; i < MAX_SPARKS; i++) addSpark(pool, 0, 0, i);
    expect(pool.next).toBe(1);
    expect(pool.at[0]).toBe(MAX_SPARKS - 1);
  });
  it('drawSparks counts live sparks and draws 16 lines per spark on a recording Graphics', () => {
    const calls: string[] = [];
    const g: unknown = new Proxy({}, { get: (_t, k: string) => () => { calls.push(k); return g; } });
    const pool = createSparkPool();
    addSpark(pool, 0, 0, 10);
    drawSparks(pool, g as never, 10 + SPARK_TICKS - 1, false);
    expect(pool.count).toBe(1);
    expect(calls.filter((c) => c === 'lineBetween').length).toBe(16);
    calls.length = 0;
    drawSparks(pool, g as never, 10 + SPARK_TICKS, false);
    expect(pool.count).toBe(0);
    expect(calls).toEqual([]);
  });
});

describe('hero finder and badge', () => {
  const rects = [100, 100, 50, 50];
  it("picks side 1's own fighter for side 1", () => {
    const hero = createHeroFinder(1);
    heroBadge(hero, chars([
      { team: 0, element: 'fire', flags: 0, x: 0, y: 0, w: 10, h: 10 },
      { team: 1, element: 'water', flags: 0, x: 110, y: 110, w: 20, h: 20 },
    ]), 2, rects, 1);
    expect([hero.x, hero.y]).toEqual([120, 120]);
  });
  it('picks the first living team-0 fighter, ignoring benched, dead and team 1', () => {
    const view = chars([
      { team: 1, element: 'fire', flags: 0, x: 0, y: 0, w: 10, h: 10 },
      { team: 0, element: 'fire', flags: EntityFlag.benched, x: 0, y: 0, w: 10, h: 10 },
      { team: 0, element: 'fire', flags: EntityFlag.dead, x: 0, y: 0, w: 10, h: 10 },
      { team: 0, element: 'water', flags: 0, x: 110, y: 110, w: 20, h: 20 },
      { team: 0, element: 'fire', flags: 0, x: 0, y: 0, w: 10, h: 10 },
    ]);
    const h = createHeroFinder();
    expect(heroBadge(h, view, 2, rects, 1)).toBe(BUFF_WORDS[1]);
    expect([h.stage, h.x, h.y]).toEqual([2, 120, 120]);
  });
  it('returns "" with no hero, off the patch or on another stage, and resets between calls', () => {
    const h = createHeroFinder();
    expect(heroBadge(h, chars([]), 1, rects, 1)).toBe('');
    expect(h.found).toBe(false);
    const off = chars([{ team: 0, element: 'fire', flags: 0, x: 0, y: 0, w: 10, h: 10 }]);
    expect(heroBadge(h, off, 1, rects, 1)).toBe('');
    const on = chars([{ team: 0, element: 'fire', flags: 0, x: 100, y: 100, w: 10, h: 10 }]);
    expect(heroBadge(h, on, 1, rects, 1)).toBe(BUFF_WORDS[0]);
    expect(heroBadge(h, on, 2, rects, 1)).toBe('');
    expect(heroBadge(h, chars([]), 1, rects, 1)).toBe('');
  });
});

describe('scanEvents', () => {
  const clocks = (): EventClocks => ({ fightBannerUntil: 0, tagCallUntil: 0, crowdTick: 0, crowdSeq: 0 });
  const stage = () => { const calls: [string, number][] = []; return { calls, art: { rouse: (k: string, ms: number) => { calls.push([k, ms]); } } as unknown as StageBackdrop }; };
  it('sets the banner and tag clocks from the view tick', () => {
    const c = clocks();
    scanEvents(c, [ev(SimEventKind.fight, 1, 0), ev(SimEventKind.tagIn, 1, 1)], 50, stage().art, 0);
    expect(c.fightBannerUntil).toBe(50 + FIGHT_BANNER_TICKS);
    expect(c.tagCallUntil).toBe(50 + TAG_CALL_TICKS);
  });
  it('rouses the crowd once per hit/super/ko event, in order, skipping seen events', () => {
    const c = clocks();
    const s = stage();
    const evs = [ev(SimEventKind.hitConfirmed, 1, 1), ev(SimEventKind.superStarted, 2, 0), ev(SimEventKind.ko, 2, 1), ev(SimEventKind.fight, 3, 0)];
    scanEvents(c, evs, 0, s.art, 77);
    expect(s.calls).toEqual([['hit', 77], ['super', 77], ['ko', 77]]);
    expect([c.crowdTick, c.crowdSeq]).toEqual([2, 1]);
    scanEvents(c, evs, 0, s.art, 78);
    expect(s.calls.length).toBe(3);
    scanEvents(c, [ev(SimEventKind.hitConfirmed, 2, 2)], 0, s.art, 79);
    expect(s.calls[3]).toEqual(['hit', 79]);
  });
});

describe('layoutChanged', () => {
  it('records a new layout once and reports unchanged afterwards', () => {
    const d = { stage: 0, count: 0, rects: [0, 0, 0, 0, 0, 0, 0, 0] };
    expect(layoutChanged(d, 1, 1, [1, 2, 3, 4])).toBe(true);
    expect(d).toEqual({ stage: 1, count: 1, rects: [1, 2, 3, 4, 0, 0, 0, 0] });
    expect(layoutChanged(d, 1, 1, [1, 2, 3, 4])).toBe(false);
  });
  it('detects a stage, count or single rect change', () => {
    const mk = () => ({ stage: 1, count: 1, rects: [1, 2, 3, 4] });
    expect(layoutChanged(mk(), 2, 1, [1, 2, 3, 4])).toBe(true);
    expect(layoutChanged(mk(), 1, 0, [1, 2, 3, 4])).toBe(true);
    expect(layoutChanged(mk(), 1, 1, [1, 2, 3, 5])).toBe(true);
    // only the first count*4 ints are compared
    expect(layoutChanged(mk(), 1, 1, [1, 2, 3, 4, 9, 9])).toBe(false);
  });
});

describe('hasVoidFighter', () => {
  it('is true only when a void character is on the field', () => {
    expect(hasVoidFighter(chars([{ element: 'fire' }, { element: 'void' }]))).toBe(true);
    expect(hasVoidFighter(chars([{ element: 'fire' }]))).toBe(false);
    expect(hasVoidFighter(chars([]))).toBe(false);
  });
});

describe('destroyParts', () => {
  it('destroys the ambient, every present object, and tolerates undefined bg/next', () => {
    const log: string[] = [];
    const o = (n: string) => ({ destroy: () => { log.push(n); } });
    const parts = {
      bg: undefined, next: undefined, glow: o('glow'), floor: o('floor'), fx: o('fx'), plate: o('plate'), badge: o('badge'),
      labels: [o('l0'), o('l1')], chips: [o('c0')], ambient: o('ambient'),
    } as unknown as TerrainParts;
    destroyParts(parts);
    expect(log).toEqual(['ambient', 'glow', 'floor', 'fx', 'plate', 'badge', 'l0', 'l1', 'c0']);
  });
});

describe('chipProbe', () => {
  it('maps the flat arrays into chip and body records, clamping count at 0', () => {
    const box = Float64Array.from([1, 2, 3, 4, 5, 6, 7, 8]);
    const out = chipProbe(box, Float64Array.from([0.5, 1]), Uint8Array.from([0, 1]), 2, Float64Array.from([9, 8, 7, 6]), 1);
    expect(out.chips).toEqual([{ x: 1, y: 2, w: 3, h: 4, alpha: 0.5, slot: 0 }, { x: 5, y: 6, w: 7, h: 8, alpha: 1, slot: 1 }]);
    expect(out.bodies).toEqual([{ x: 9, y: 8, w: 7, h: 6 }]);
    expect(chipProbe(box, box, new Uint8Array(1), -3, box, 0)).toEqual({ chips: [], bodies: [] });
  });
});
