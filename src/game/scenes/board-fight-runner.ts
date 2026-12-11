import {
  DEFAULT_SIM_FLAGS, EntityKind, MAX_ENTITIES, SIM_VERSION, SimEventKind, characterId, collectCommands, createMatch, step,
  type Agent, type MatchSetup,
} from '../../core';
import type { FightRequest } from '../app/board-run';

/** Longest fight the board waits for: 60 s of sim time at 50 Hz. A fight still undecided then goes to the side with more health. */
export const BOARD_FIGHT_MAX_TICKS = 3000;
/** XP both fighters start with, so a board fight depends on the heroes and the seed only. */
const BOARD_FIGHT_XP = 0;

/** What a headless board fight reports: the winner and the health each side had left. */
export interface BoardFightResult {
  readonly attackerWins: boolean;
  readonly attackerHp: number;
  readonly defenderHp: number;
}

/** Runs a board fight headless; `attackerWins` is true when the attacker (team 0) wins. */
export type BoardFightRunner = (req: FightRequest) => Promise<BoardFightResult>;

/** Attacker result from the match end: a decided match follows its winner; otherwise more health wins, and a tie holds for the defender. */
export function attackerWinsFrom(winner: number | undefined, attackerHp: number, defenderHp: number): boolean {
  if (winner === 0) return true;
  if (winner === 1) return false;
  return attackerHp > defenderHp;
}

function teamHp(hp: Int32Array | Float64Array | number[], kind: ArrayLike<number>, team: ArrayLike<number>, t: number): number {
  let sum = 0;
  for (let id = 0; id < MAX_ENTITIES; id++) {
    if (kind[id] === EntityKind.character && team[id] === t) sum += Math.max(0, hp[id] ?? 0);
  }
  return sum;
}

/** The sim setup of one board fight: the attacker's hero is team 0, the defender's team 1, seeded by the request. */
export function boardFightSetup(req: FightRequest): MatchSetup {
  return {
    simVersion: SIM_VERSION,
    seed: req.matchSeed,
    flags: DEFAULT_SIM_FLAGS,
    chapter: 1,
    difficulty: 1,
    p1: [{ character: characterId(req.attackerHero), xp: BOARD_FIGHT_XP }],
    p2: [{ character: characterId(req.defenderHero), xp: BOARD_FIGHT_XP }],
  };
}

/** Plays the request's two heroes against each other with the scripted AI on both sides, no rendering. Deterministic per request. */
export const runBoardFight: BoardFightRunner = async (req) => {
  const { ScriptedAI, scriptedProfileFor, getCharacter } = await import('@core/lazy-index');
  const setup = boardFightSetup(req);
  const world = createMatch(setup);
  const a = getCharacter(characterId(req.attackerHero));
  const d = getCharacter(characterId(req.defenderHero));
  const agents: [Agent, Agent] = [
    new ScriptedAI(scriptedProfileFor(a, d), { id: 'board-a', level: 1 }),
    new ScriptedAI(scriptedProfileFor(d, a), { id: 'board-d', level: 1 }),
  ];
  let winner: number | undefined;
  for (let t = 0; t < BOARD_FIGHT_MAX_TICKS && winner === undefined; t++) {
    for (const e of step(world, collectCommands(world, agents))) {
      if (e.kind === SimEventKind.matchEnded) winner = e['winner'] ?? -1;
    }
  }
  const s = world.state;
  const attackerHp = teamHp(s.hp, s.kind, s.team, 0);
  const defenderHp = teamHp(s.hp, s.kind, s.team, 1);
  return { attackerWins: attackerWinsFrom(winner, attackerHp, defenderHp), attackerHp, defenderHp };
};
