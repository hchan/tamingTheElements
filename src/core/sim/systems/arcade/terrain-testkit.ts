// Shared helpers for the terrain-*.test.ts files (split out of terrain.test.ts; not a test file).
import { arcadePlayfield } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { type Command } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_WORLD_BASE, ArcadeW } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';
import { stageOf } from './terrain';

export const PF = arcadePlayfield();
export const AW = (f: number): number => ARCADE_WORLD_BASE + f;
export const K = SimEventKind;
export const IDLE: readonly [Command, Command] = [0, 0];
export const FIRE = 1;
export const WATER = 2;
export const EARTH = 3;
export const AIR = 4;
export type Rect = readonly [x: number, y: number, w: number, h: number];

export const of = (ev: readonly SimEvent[], kind: number): SimEvent[] => ev.filter((e) => e.kind === kind);

export function setup(p1: readonly string[], p2: readonly string[], seed = 3, arcade = true): MatchSetup {
  return {
    simVersion: 21, seed, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
    p1: p1.map((c) => ({ character: characterId(c), xp: 1 })),
    p2: p2.map((c) => ({ character: characterId(c), xp: 1 })),
  };
}

/** Straight into the fight with no terrain yet (`skipIntro` bypasses the round start); p1 (id 0) at (300, 300), p2 (id 1) at (900, 300). */
export function duel(p1 = 'sindarosa', p2 = 'curomo', seed = 3): SimWorld {
  const w = skipIntro(createMatch(setup([p1], [p2], seed)));
  const s = w.state;
  s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
  s.x[1] = 900; s.y[1] = 300; s.dir[1] = 4;
  return w;
}

/** Sets the stage and its patches directly (a state edit outside `step`, like the other rule tests' placements). */
export function terrain(w: SimWorld, stage: number, rects: readonly Rect[]): void {
  const a = w.state.arcade;
  a[AW(ArcadeW.stage)] = stage;
  a[AW(ArcadeW.patchCount)] = rects.length;
  rects.forEach((r, i) => {
    a.set(r, AW(ArcadeW.patches) + i * 4);
  });
}

/** The live patches of a world. */
export function patches(w: SimWorld): Rect[] {
  const a = w.state.arcade;
  const p = AW(ArcadeW.patches);
  return Array.from({ length: a[AW(ArcadeW.patchCount)] ?? 0 }, (_, i) => [a[p + i * 4] ?? 0, a[p + i * 4 + 1] ?? 0, a[p + i * 4 + 2] ?? 0, a[p + i * 4 + 3] ?? 0] as const);
}

/** The x of character `id`. */
export const px = (w: SimWorld, id: number): number => w.state.x[id] ?? 0;
export const py = (w: SimWorld, id: number): number => w.state.y[id] ?? 0;

export function run(w: SimWorld, n: number, cmds: readonly [Command, Command] = IDLE): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...step(w, cmds));
  return out;
}

/** The layout a fresh match draws on its first tick (round 1 starts). */
export function firstLayout(seed: number): { stage: number; rects: Rect[]; w: SimWorld } {
  const w = createMatch(setup(['sindarosa'], ['curomo'], seed));
  step(w, IDLE);
  return { stage: stageOf(w.state), rects: patches(w), w };
}

export const gapOverlap = (a: Rect, b: Rect, gap: number): boolean =>
  a[0] < b[0] + b[2] + gap && b[0] - gap < a[0] + a[2] && a[1] < b[1] + b[3] + gap && b[1] - gap < a[1] + a[3];
