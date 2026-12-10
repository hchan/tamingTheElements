import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ARCADE_P1_START_X, ARCADE_P2_START_X, ARCADE_START_Y, arcadePlayfield } from '../../../data/arcade';
import { ARENA_WIDTH, CHARACTER_HEIGHT, CHARACTER_WIDTH } from '../../../data/chapters';
import { TERRAIN_AIR_PM, TERRAIN_CAP_PM, TERRAIN_COUNT_MIN, TERRAIN_FIRE_PM, TERRAIN_GAP, TERRAIN_SIDE_MIN, TERRAIN_SIDE_STEP, TERRAIN_SIDE_STEPS, TERRAIN_TELEGRAPH_TICKS, TERRAIN_WATER_EVERY, TERRAIN_WATER_HEAL_PM } from '../../arcade-numbers';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { EventSink } from '../../events';
import { hash } from '../../hash';
import { compareNumbers, compareStrings } from '../../../math/compare';
import { createMatch } from '../../match';
import { EntityFlag, EntityKind, PATCH_MAX } from '../../state';
import { step } from '../../step';
import { stageOf } from './terrain';
import { castTerrain } from './terrain-layout';
import { PF, K, IDLE, FIRE, WATER, EARTH, AIR, type Rect, of, setup, duel, patches, px, py, run, firstLayout, gapOverlap } from './terrain-testkit';

describe('terrain data rows (FUN-DESIGN 2.15)', () => {
  it('have the owner-approved numbers', () => {
    expect([TERRAIN_FIRE_PM, TERRAIN_AIR_PM, TERRAIN_CAP_PM, TERRAIN_TELEGRAPH_TICKS]).toEqual([2000, 2000, 2500, 30]);
    expect([TERRAIN_WATER_HEAL_PM, TERRAIN_WATER_EVERY]).toEqual([10, 50]);
    expect([TERRAIN_COUNT_MIN, PATCH_MAX, TERRAIN_GAP]).toEqual([3, 5, CHARACTER_WIDTH]);
  });

  it('keeps the layout spawn spots equal to the match start spots', () => {
    const w = createMatch(setup(['sindarosa'], ['curomo']));
    expect([w.state.x[0], w.state.x[1]]).toEqual([ARCADE_P1_START_X, ARCADE_P2_START_X]);
    // WP 38d: the old 1280 spawns, centred in the 1920 arena.
    const span = (arcadePlayfield().w - ARENA_WIDTH) / 2;
    expect(ARCADE_P2_START_X).toBe(span + 1280 - 320 - CHARACTER_WIDTH);
    expect(ARCADE_P1_START_X).toBe(span + 320);
    expect([ARCADE_P1_START_X, ARCADE_P2_START_X]).toEqual([640, 1200]);
  });

  it('1 HP per 50 ticks is 10 pm of a 100 HP hero', () => {
    expect((100 * TERRAIN_WATER_HEAL_PM) / 1000).toBe(1);
  });
});

describe('layout (rule: 3 to 5 symmetric patches, inside the playfield, clear of walls, spawns and each other)', () => {
  const check = (seed: number): void => {
    const { stage, rects } = firstLayout(seed);
    expect(stage, `seed ${String(seed)}`).toBeGreaterThanOrEqual(1);
    expect(stage).toBeLessThanOrEqual(4);
    expect(rects.length).toBeGreaterThanOrEqual(TERRAIN_COUNT_MIN);
    expect(rects.length).toBeLessThanOrEqual(PATCH_MAX);
    const mirrored = rects.map(([x, y, w, h]) => [2 * PF.x + PF.w - x - w, 2 * PF.y + PF.h - y - h, w, h].join());
    expect(mirrored.sort(compareStrings)).toEqual(rects.map((r) => r.join()).sort(compareStrings));
    const spawns: Rect[] = [[ARCADE_P1_START_X, ARCADE_START_Y, CHARACTER_WIDTH, CHARACTER_HEIGHT], [ARCADE_P2_START_X, ARCADE_START_Y, CHARACTER_WIDTH, CHARACTER_HEIGHT]];
    rects.forEach((r, i) => {
      const [x, y, w, h] = r;
      expect(Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(w) && Number.isInteger(h)).toBe(true);
      expect(w).toBeGreaterThanOrEqual(TERRAIN_SIDE_MIN);
      expect(w).toBeLessThanOrEqual(TERRAIN_SIDE_MIN + (TERRAIN_SIDE_STEPS - 1) * TERRAIN_SIDE_STEP);
      expect(x).toBeGreaterThanOrEqual(PF.x + TERRAIN_GAP);
      expect(x + w).toBeLessThanOrEqual(PF.x + PF.w - TERRAIN_GAP);
      expect(y).toBeGreaterThanOrEqual(PF.y + TERRAIN_GAP);
      expect(y + h).toBeLessThanOrEqual(PF.y + PF.h - TERRAIN_GAP);
      for (const sp of spawns) expect(gapOverlap(r, sp, TERRAIN_GAP)).toBe(false);
      rects.forEach((o, j) => {
        if (i !== j) expect(gapOverlap(r, o, TERRAIN_GAP)).toBe(false);
      });
    });
  };

  it('holds over many seeds (property)', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 0xffffffff }), (seed) => {
        check(seed);
      }), { numRuns: 300, seed: 0x7e44 });
  });

  it('never traps a hero: a hero-sized box can walk from the left spawn to the right spawn round every patch (property)', () => {
    const STEP = 10;
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffffff }), (seed) => {
        const { rects } = firstLayout(seed);
        const free = (x: number, y: number): boolean =>
          x >= PF.x && y >= PF.y && x + CHARACTER_WIDTH <= PF.x + PF.w && y + CHARACTER_HEIGHT <= PF.y + PF.h &&
          !rects.some((r) => x < r[0] + r[2] && r[0] < x + CHARACTER_WIDTH && y < r[1] + r[3] && r[1] < y + CHARACTER_HEIGHT);
        const seen = new Set<number>();
        const todo: [number, number][] = [[ARCADE_P1_START_X, ARCADE_START_Y]];
        seen.add(ARCADE_P1_START_X * 4096 + ARCADE_START_Y);
        let reached = false;
        while (todo.length > 0 && !reached) {
          const [x, y] = todo.pop() ?? [0, 0];
          if (x === ARCADE_P2_START_X && y === ARCADE_START_Y) reached = true;
          for (const [dx, dy] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]] as const) {
            const k = (x + dx) * 4096 + (y + dy);
            if (!seen.has(k) && free(x + dx, y + dy)) {
              seen.add(k);
              todo.push([x + dx, y + dy]);
            }
          }
        }
        expect(reached, `seed ${String(seed)}`).toBe(true);
      }),
      { numRuns: 150, seed: 0x7e44 },
    );
  });

  it('takes the stage from the seed: all four stages appear, the same seed gives the same stage and layout', () => {
    const stages = new Set<number>();
    for (let seed = 0; seed < 60; seed++) stages.add(firstLayout(seed).stage);
    expect([...stages].sort(compareNumbers)).toEqual([FIRE, WATER, EARTH, AIR]);
    const a = firstLayout(77);
    const b = firstLayout(77);
    expect(b.stage).toBe(a.stage);
    expect(b.rects).toEqual(a.rects);
    expect(hash(b.w.state)).toBe(hash(a.w.state));
  });

  it('emits terrainChanged {stage, count} on the round-start tick, and uses no sim stream (rng words unchanged)', () => {
    const w = createMatch(setup(['sindarosa'], ['curomo'], 9));
    const rng = Array.from(w.state.rng);
    const ev = step(w, IDLE);
    expect(of(ev, K.terrainChanged)).toMatchObject([{ stage: stageOf(w.state), count: patches(w).length }]);
    expect(Array.from(w.state.rng)).toEqual(rng);
  });

  it('is empty in Classic: no arcade block, no terrain events, no effect', () => {
    const w = createMatch(setup(['sindarosa'], ['curomo'], 9, false));
    expect(w.state.arcade.length).toBe(0);
    const ev = run(w, 200, [Cmd.right | Cmd.primary, Cmd.left | Cmd.secondary]);
    expect(ev.every((e) => e.kind < 40)).toBe(true);
    expect(stageOf(w.state)).toBe(0);
  });
});

describe('layout avoids what is on the field (rule: heroes inflated by hero size, projectiles in flight)', () => {
  it('a swap mid-fight keeps every patch clear of both heroes and a shot in flight', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0xffff }), fc.integer({ min: 200, max: 1000 }), fc.integer({ min: 200, max: 480 }),
        fc.integer({ min: 300, max: 800 }), fc.integer({ min: 200, max: 480 }), (seed, x0, y0, bx, by) => {
          const w = duel('sindarosa', 'curomo', seed);
          const s = w.state;
          s.x[0] = x0; s.y[0] = y0;
          // A motionless shot (a bullet entity with no speed) so the layout has something to avoid.
          s.kind[2] = EntityKind.projectile; s.flags[2] = EntityFlag.alive; s.owner[2] = 0; s.team[2] = 0; s.x[2] = bx; s.y[2] = by; s.w[2] = 20; s.h[2] = 20;
          const sink = new EventSink(0);
          castTerrain(s, sink, WATER, now(s));
          run(w, TERRAIN_TELEGRAPH_TICKS + 2);
          expect(stageOf(s)).toBe(WATER);
          const boxes: Rect[] = [[px(w, 0), py(w, 0), 80, 80], [900, 300, 80, 80], [bx, by, 20, 20]];
          for (const p of patches(w)) for (const b of boxes) expect(gapOverlap(p, b, TERRAIN_GAP)).toBe(false);
        },
      ),
      { numRuns: 60, seed: 0x5afe },
    );
  });
});
