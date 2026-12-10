import { describe, expect, it } from 'vitest';
import {
  TERRAIN_COUNT_MIN, TERRAIN_COUNT_SPAN, TERRAIN_GAP, TERRAIN_SIDE_MIN, TERRAIN_SIDE_STEP, TERRAIN_SIDE_STEPS,
  TERRAIN_TELEGRAPH_TICKS, TERRAIN_WATER_EVERY, TERRAIN_WATER_HEAL_PM,
} from '../../arcade-numbers';
import { EventSink, type SimEvent } from '../../events';
import { ArcadeW } from '../../state';
import type { SimWorld } from '../../world';
import { castTerrain, terrainRound, terrainTick } from './terrain-layout';
import { stageOf } from './terrain';
import { AW, K, PF, WATER, AIR, duel, patches, of, type Rect } from './terrain-testkit';

const SEEDS = [1, 2, 3, 5, 8, 13, 21, 99];

/** A fresh duel world after one `terrainRound` call; returns the world and the events it emitted. */
function round(seed: number): { w: SimWorld; ev: SimEvent[] } {
  const w = duel('sindarosa', 'curomo', seed);
  const sink = new EventSink(0);
  terrainRound(w, sink);
  return { w, ev: sink.events };
}

const setTick = (w: SimWorld, g: number): void => {
  w.state.arcade[AW(ArcadeW.gameTick)] = g;
};

describe('terrainRound (layout draw)', () => {
  it('is a pure function of the seed: same seed, same stage, patches and event', () => {
    for (const seed of SEEDS) {
      const a = round(seed);
      const b = round(seed);
      expect(patches(a.w)).toEqual(patches(b.w));
      expect(stageOf(a.w.state)).toBe(stageOf(b.w.state));
      expect(a.ev).toEqual(b.ev);
    }
  });

  it('different seeds give more than one distinct layout', () => {
    expect(new Set(SEEDS.map((s) => patches(round(s).w).join('|'))).size).toBeGreaterThan(1);
  });

  it('stays in bounds: count, stage, side sizes, margins and point symmetry', () => {
    const maxSide = TERRAIN_SIDE_MIN + (TERRAIN_SIDE_STEPS - 1) * TERRAIN_SIDE_STEP;
    for (const seed of SEEDS) {
      const { w, ev } = round(seed);
      const rects = patches(w);
      expect(rects.length).toBeGreaterThanOrEqual(1); // a crowded draw may stay below the minimum after TERRAIN_DRAWS redraws
      expect(rects.length).toBeLessThanOrEqual(TERRAIN_COUNT_MIN + TERRAIN_COUNT_SPAN - 1);
      expect(stageOf(w.state)).toBeGreaterThanOrEqual(1);
      expect(stageOf(w.state)).toBeLessThanOrEqual(4);
      const mx = PF.x * 2 + PF.w;
      const my = PF.y * 2 + PF.h;
      const set = new Set(rects.map((r) => r.join()));
      for (const [x, y, rw, rh] of rects) {
        expect(rw).toBeGreaterThanOrEqual(TERRAIN_SIDE_MIN);
        expect(rh).toBeGreaterThanOrEqual(TERRAIN_SIDE_MIN);
        expect(rw).toBeLessThanOrEqual(maxSide);
        expect(rh).toBeLessThanOrEqual(maxSide);
        expect((rw - TERRAIN_SIDE_MIN) % TERRAIN_SIDE_STEP).toBe(0);
        expect(x).toBeGreaterThanOrEqual(PF.x + TERRAIN_GAP);
        expect(y).toBeGreaterThanOrEqual(PF.y + TERRAIN_GAP);
        expect(x + rw).toBeLessThanOrEqual(PF.x + PF.w - TERRAIN_GAP);
        expect(y + rh).toBeLessThanOrEqual(PF.y + PF.h - TERRAIN_GAP);
        expect(set.has([mx - x - rw, my - y - rh, rw, rh].join())).toBe(true);
      }
      expect(ev).toHaveLength(1);
      expect(ev[0]).toMatchObject({ kind: K.terrainChanged, stage: stageOf(w.state), count: rects.length });
    }
  });

  it('counts each draw: terrainGen goes up by one and the next round redraws but keeps the stage', () => {
    const w = duel('sindarosa', 'curomo', 5);
    const sink = new EventSink(0);
    terrainRound(w, sink);
    const first = patches(w);
    const stage = stageOf(w.state);
    expect(w.state.arcade[AW(ArcadeW.terrainGen)]).toBe(1);
    terrainRound(w, sink);
    expect(w.state.arcade[AW(ArcadeW.terrainGen)]).toBe(2);
    expect(stageOf(w.state)).toBe(stage);
    expect(patches(w)).not.toEqual(first);
    expect(of(sink.events, K.terrainChanged)).toHaveLength(2);
  });

  it('lands a pending swap at the round boundary and clears it', () => {
    const w = duel('sindarosa', 'curomo', 5);
    terrainRound(w, new EventSink(0));
    const target = stageOf(w.state) === WATER ? AIR : WATER;
    castTerrain(w.state, new EventSink(0), target, 0);
    expect(w.state.arcade[AW(ArcadeW.swapAt)]).toBe(TERRAIN_TELEGRAPH_TICKS);
    terrainRound(w, new EventSink(0));
    expect(stageOf(w.state)).toBe(target);
    expect(w.state.arcade[AW(ArcadeW.swapAt)]).toBe(0);
  });
});

describe('terrainTick (swap landing and water heal)', () => {
  it('does nothing without a swap: no events, layout and stage unchanged', () => {
    const { w } = round(5);
    const before = patches(w);
    const sink = new EventSink(1);
    setTick(w, 7);
    terrainTick(w, sink);
    expect(patches(w)).toEqual(before);
    expect(of(sink.events, K.terrainChanged)).toHaveLength(0);
  });

  it('lands the swap exactly at its due tick, not one tick before, and redraws once', () => {
    const { w } = round(5);
    const target = stageOf(w.state) === WATER ? AIR : WATER;
    const cast = 100;
    setTick(w, cast);
    castTerrain(w.state, new EventSink(cast), target, cast);
    const gen = w.state.arcade[AW(ArcadeW.terrainGen)] ?? 0;
    setTick(w, cast + TERRAIN_TELEGRAPH_TICKS - 1);
    const early = new EventSink(0);
    terrainTick(w, early);
    expect(stageOf(w.state)).not.toBe(target);
    expect(of(early.events, K.terrainChanged)).toHaveLength(0);
    setTick(w, cast + TERRAIN_TELEGRAPH_TICKS);
    const due = new EventSink(0);
    terrainTick(w, due);
    expect(stageOf(w.state)).toBe(target);
    expect(w.state.arcade[AW(ArcadeW.swapAt)]).toBe(0);
    expect(w.state.arcade[AW(ArcadeW.terrainGen)]).toBe(gen + 1);
    expect(of(due.events, K.terrainChanged)).toHaveLength(1);
    const again = new EventSink(0);
    terrainTick(w, again);
    expect(of(again.events, K.terrainChanged)).toHaveLength(0);
  });

  it('is deterministic: two identical worlds tick to identical events and layouts', () => {
    const go = (): { ev: SimEvent[]; rects: Rect[] } => {
      const { w } = round(8);
      castTerrain(w.state, new EventSink(0), stageOf(w.state) === WATER ? AIR : WATER, 0);
      setTick(w, TERRAIN_TELEGRAPH_TICKS);
      const sink = new EventSink(0);
      terrainTick(w, sink);
      return { ev: sink.events, rects: patches(w) };
    };
    expect(go()).toEqual(go());
  });

  it('heals a water hero on a patch only every TERRAIN_WATER_EVERY ticks, by the pm share of max HP', () => {
    const w = duel('curomo', 'sindarosa', 3);
    const a = w.state.arcade;
    a[AW(ArcadeW.stage)] = WATER;
    a[AW(ArcadeW.patchCount)] = 1;
    a.set([0, 0, 2000, 2000], AW(ArcadeW.patches));
    const max = w.state.maxHp[0] ?? 0;
    w.state.hp[0] = max - 50;
    setTick(w, TERRAIN_WATER_EVERY + 1);
    const off = new EventSink(0);
    terrainTick(w, off);
    expect(w.state.hp[0]).toBe(max - 50);
    expect(of(off.events, K.patchHeal)).toHaveLength(0);
    setTick(w, TERRAIN_WATER_EVERY);
    const on = new EventSink(0);
    terrainTick(w, on);
    const heal = (max * TERRAIN_WATER_HEAL_PM) / 1000;
    expect(w.state.hp[0]).toBeCloseTo(Math.min(max, max - 50 + heal), 6);
    expect(of(on.events, K.patchHeal)[0]).toMatchObject({ kind: K.patchHeal });
    expect(of(on.events, K.patchHeal)[0]?.amount).toBeCloseTo(heal, 6);
  });
});
