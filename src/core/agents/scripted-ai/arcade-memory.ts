import { NO_PLAN, ARCADE_AI_EASY_READY_DELAY } from './arcade-ai';

/** Slot names of the ArcadeTactics memory tuple; the order is the saved format (FRESH, save/load), never reorder. */
export const enum Mem {
  superSince,
  superReact,
  threatSince,
  threatReact,
  plan,
  guardAt,
  style,
  slideBits,
  slideUntil,
  hpChangeAt,
  hpSum,
  reflexAt,
  reflexOk,
  lastDist,
  pressUntil,
  gusts,
  fatigue,
  fatigueAt,
  fatigueWindowAt,
  lastHp,
  runX,
  runY,
  runStill,
  openAt,
  want0,
  want1,
}

export type Memory = [
  number, number, number, number, number, number, number, number, number, number,
  number, number, number, number, number, number, number, number, number, number,
  number, number, number, number, number, number,
];
export const FRESH: Readonly<Memory> = [-1, 0, -1, 0, NO_PLAN, 0, -1, 0, 0, 0, 0, -1000, 0, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1000, ARCADE_AI_EASY_READY_DELAY, ARCADE_AI_EASY_READY_DELAY];
