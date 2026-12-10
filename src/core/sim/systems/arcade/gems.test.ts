import { describe, expect, it } from 'vitest';
import { characterId } from '../../../data/ids';
import { GEM_BUFF_TICKS, GEM_FALLBACK_SLOTS, GEM_SPACING_PX, GEM_SPAWN_CLEAR_PX, GEMS_ON } from '../../../data/gems';
import { ARCADE_P1_START_X, ARCADE_P2_START_X, ARCADE_START_Y } from '../../../data/arcade';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { SimEventKind, type SimEvent } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { createSnapshotBuf, restore, snapshot } from '../../snapshot';
import { ARCADE_WORLD_BASE, ArcadeW, GEM_STRIDE, GEM_TEAM_BASE, GemF, GemT } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { gemPlacement } from './gems';
import { skipIntro } from './round-testkit';

const AW = (f: number): number => ARCADE_WORLD_BASE + f;

/** fiara (fire, id 0) vs pax (earth, id 1) on a stage of kind `stage`; the gem block exists unless `gems` is false. */
function duel(stage: number, seed = 5, gems = true): SimWorld {
  const setup: MatchSetup = {
    simVersion: 0, seed, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const world = skipIntro(createMatch(setup, gems));
  world.state.arcade[AW(ArcadeW.stage)] = stage;
  world.state.arcade[AW(ArcadeW.patchCount)] = 0;
  return world;
}

const gemXY = (w: SimWorld, i: number): [number, number] => [w.state.gems[i * GEM_STRIDE + GemF.x] ?? 0, w.state.gems[i * GEM_STRIDE + GemF.y] ?? 0];
const taken = (evs: readonly SimEvent[]): SimEvent[] => evs.filter((e) => e.kind === SimEventKind.gemTaken);
/** Puts fighter `id` on top of gem `i` (a state edit, like the other rule tests). */
function stand(w: SimWorld, id: number, i: number): void {
  const [x, y] = gemXY(w, i);
  w.state.x[id] = x - 40;
  w.state.y[id] = y - 40;
}
/** Moves a fighter to the arena corner, away from every gem. */
function park(w: SimWorld, id: number): void {
  w.state.x[id] = 0;
  w.state.y[id] = 200;
}

describe('element gems G1', () => {
  it('is off by default: no block, no events, same hash as another gem-less run', () => {
    expect(GEMS_ON).toBe(false);
    const a = duel(1, 5, false);
    const b = duel(1, 5, false);
    expect(a.state.gems.length).toBe(0);
    for (let i = 0; i < 30; i++) {
      expect(taken(step(a, [0, 0]))).toEqual([]);
      step(b, [0, 0]);
    }
    expect(hash(a.state)).toBe(hash(b.state));
    expect(duel(1).state.gems.length).toBeGreaterThan(0);
  });

  it('places deterministically per seed and differently across seeds and rounds', () => {
    const a = gemPlacement(duel(1, 7), 1);
    expect(gemPlacement(duel(1, 7), 1)).toEqual(a);
    expect(gemPlacement(duel(1, 8), 1)).not.toEqual(a);
    expect(gemPlacement(duel(1, 7), 2)).not.toEqual(a);
  });

  it('mirrors two gems across the centre line and puts the third on it; clearance holds for many seeds', () => {
    const mid = duel(1).arena.x + Math.trunc(duel(1).arena.w / 2);
    for (let seed = 1; seed <= 60; seed++) {
      const [l, r, c] = gemPlacement(duel(1, seed), 1) as [[number, number], [number, number], [number, number]];
      expect(l[0] + r[0]).toBe(2 * mid);
      expect(l[1]).toBe(r[1]);
      expect(c[0]).toBe(mid);
      for (const [x, y] of [l, r, c]) {
        for (const sx of [ARCADE_P1_START_X, ARCADE_P2_START_X]) {
          expect((x - (sx + 40)) * (x - (sx + 40)) + (y - (ARCADE_START_Y + 40)) * (y - (ARCADE_START_Y + 40))).toBeGreaterThanOrEqual(GEM_SPAWN_CLEAR_PX * GEM_SPAWN_CLEAR_PX);
        }
      }
      expect(Math.max(Math.abs(l[0] - c[0]), Math.abs(l[1] - c[1]))).toBeGreaterThanOrEqual(GEM_SPACING_PX);
      expect(r[0] - l[0]).toBeGreaterThanOrEqual(GEM_SPACING_PX);
    }
  });

  it('falls back to the fixed slot table when every redraw fails', () => {
    const w = duel(1);
    // A patch covering the whole playfield makes every redraw fail.
    w.state.arcade[AW(ArcadeW.patchCount)] = 1;
    w.state.arcade.set([0, 0, 5000, 5000], AW(ArcadeW.patches));
    const mid = w.arena.x + Math.trunc(w.arena.w / 2);
    const [fx, fy] = GEM_FALLBACK_SLOTS[0] as readonly [number, number];
    const [cx, cy] = GEM_FALLBACK_SLOTS[1] as readonly [number, number];
    expect(gemPlacement(w, 1)).toEqual([[mid + fx, w.arena.y + fy], [mid - fx, w.arena.y + fy], [mid + cx, w.arena.y + cy]]);
  });

  it('is picked up only by a fighter whose element is the stage element', () => {
    const w = duel(3); // earth stage: pax (id 1) matches, fiara (id 0) does not
    step(w, [0, 0]); // places the gems
    park(w, 0);
    park(w, 1);
    stand(w, 0, 0);
    expect(taken(step(w, [0, 0]))).toEqual([]);
    expect(w.state.gems[GemF.taken]).toBe(0);
    park(w, 0);
    stand(w, 1, 0);
    const ev = taken(step(w, [0, 0]));
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ team: 1, gem: 0, element: 3, sourceId: 1 });
    expect(w.state.gems[GemF.taken]).toBe(1);
    expect(taken(step(w, [0, 0]))).toEqual([]);
  });

  it('never repeats a kind per team and the fourth pickup fizzles', () => {
    const w = duel(1); // fire stage: fiara (id 0) picks up
    step(w, [0, 0]);
    const kinds: number[] = [];
    for (let n = 0; n < 4; n++) {
      park(w, 1);
      w.state.gems[GemF.taken] = 0; // re-arm gem 0 (the test reuses it)
      stand(w, 0, 0);
      const ev = taken(step(w, [0, 0]));
      expect(ev).toHaveLength(1);
      kinds.push(ev[0]?.['power'] as number);
      park(w, 0);
      step(w, [0, 0]);
    }
    expect(kinds.slice(0, 3).sort((a, b) => a - b)).toEqual([0, 1, 2]);
    expect(kinds[3]).toBe(-1);
    expect(w.state.gems[GEM_TEAM_BASE + GemT.used]).toBe(7);
  });

  it('keeps the power-up GEM_BUFF_TICKS, a second pickup restarts the timer, expiry clears it', () => {
    const w = duel(1);
    step(w, [0, 0]);
    park(w, 1);
    stand(w, 0, 0);
    step(w, [0, 0]);
    const until1 = w.state.gems[GEM_TEAM_BASE + GemT.until] ?? 0;
    const k1 = w.state.gems[GEM_TEAM_BASE + GemT.active] ?? 0;
    expect(k1).toBeGreaterThan(0);
    park(w, 0);
    for (let i = 0; i < 100; i++) step(w, [0, 0]);
    stand(w, 0, 1);
    step(w, [0, 0]);
    expect(w.state.gems[GEM_TEAM_BASE + GemT.until]).toBeGreaterThan(until1 + 90);
    expect(w.state.gems[GEM_TEAM_BASE + GemT.active]).not.toBe(k1);
    park(w, 0);
    for (let i = 0; i < GEM_BUFF_TICKS + 2; i++) step(w, [0, 0]);
    expect(w.state.gems[GEM_TEAM_BASE + GemT.active]).toBe(0);
    expect(w.state.gems[GEM_TEAM_BASE + GemT.until]).toBe(0);
  });

  it('round-trips a snapshot with a gem taken and a power-up active', () => {
    const w = duel(1);
    step(w, [0, 0]);
    park(w, 1);
    stand(w, 0, 2);
    step(w, [0, 0]);
    const buf = createSnapshotBuf(w.state);
    snapshot(w.state, buf);
    const h = hash(w.state);
    for (let i = 0; i < 20; i++) step(w, [0, 0]);
    restore(w.state, buf);
    expect(hash(w.state)).toBe(h);
    expect(w.state.gems[2 * GEM_STRIDE + GemF.taken]).toBe(1);
    expect(w.state.gems[GEM_TEAM_BASE + GemT.active]).toBeGreaterThan(0);
  });
});
