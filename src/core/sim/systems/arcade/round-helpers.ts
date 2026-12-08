import { ROUND_INTRO_TICKS } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import type { Command } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, EntityFlag, EntityKind, MAX_ENTITIES, World } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';

/** Shared helpers of round.test.ts and round-match.test.ts (test support, not a test). */
export const IDLE: readonly [Command, Command] = [0, 0];
export const AW = (f: number): number => ARCADE_WORLD_BASE + f;
export const METER = (team: number): number => ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.meter;
/** First tick of round 1's fight: the intro runs ROUND_INTRO_TICKS after the roundStarted tick (0). */
export const FIRST_FIGHT_TICK = ROUND_INTRO_TICKS + 1;

export function setupOf(p1: readonly string[], p2: readonly string[], arcade = true): MatchSetup {
  return {
    simVersion: 11, seed: 5, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
    p1: p1.map((c) => ({ character: characterId(c), xp: 1 })),
    p2: p2.map((c) => ({ character: characterId(c), xp: 1 })),
  };
}

export const duel = (p1: readonly string[] = ['sindarosa'], p2: readonly string[] = ['pax'], arcade = true): SimWorld =>
  createMatch(setupOf(p1, p2, arcade));

export const tickOf = (w: SimWorld): number => w.state.world[World.tick] ?? 0;

export function run(world: SimWorld, n: number, cmds: readonly [Command, Command] = IDLE): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...step(world, cmds));
  return out;
}

export const of = (ev: readonly SimEvent[], kind: number): SimEvent[] => ev.filter((e) => e.kind === kind);
export const kindsOf = (ev: readonly SimEvent[]): number[] => ev.filter((e) => e.kind >= 53 && e.kind <= 57 || e.kind === 30).map((e) => e.kind);

/** Steps until the next `fight` event (inclusive), so the following step is the first fight tick. */
export function toFight(world: SimWorld): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < 1000; i++) {
    const ev = step(world, IDLE);
    out.push(...ev);
    if (ev.some((e) => e.kind === SimEventKind.fight)) return out;
  }
  throw new Error('no fight in 1000 ticks');
}

/** Empties team `team`'s controlled character outside any hit (the round system's own KO stop) and steps once. */
export function koByHp(world: SimWorld, team: number): readonly SimEvent[] {
  const s = world.state;
  for (let id = 0; id < MAX_ENTITIES; id++) {
    const f = s.flags[id] ?? 0;
    if (s.kind[id] === EntityKind.character && s.team[id] === team && (f & (EntityFlag.benched | EntityFlag.dead)) === 0 && (f & EntityFlag.alive) !== 0) s.hp[id] = 0;
  }
  return step(world, IDLE);
}

/** Steps until `kind` is emitted (inclusive). */
export function until(world: SimWorld, kind: number, max = 10_000): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < max; i++) {
    const ev = step(world, IDLE);
    out.push(...ev);
    if (ev.some((e) => e.kind === kind)) return out;
  }
  throw new Error(`no event ${String(kind)} in ${String(max)} ticks`);
}
