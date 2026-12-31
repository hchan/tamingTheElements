import type Phaser from 'phaser';
import {
  DEFAULT_SIM_FLAGS, EntityKind, MAX_ENTITIES, SIM_VERSION, SimEventKind, characterId, collectCommands, createMatch, step,
  type Agent, type MatchSetup, type RenderView,
} from '../../core';
import { DEFAULT_PICK, type ArcadePick } from '../app/arcade-pick';
import type { ArcadeResult } from '../app/arcade-setup';
import type { FightRequest } from '../app/board-run';
import { SPLIT_FLASH_MS } from '../app/board-split-flash';
import { getUiFlags, type UiFlags } from '../platform/flags';
import { retryLoad } from '../platform/retry-load';
import type { ArenaLaunch } from './launch';
import type { ARENA_SCENE } from './Arena';
import type { HUD_SCENE } from './Hud';

// The keys are typed from the scenes: a static import would pull the whole Arena in with the Board.
const ARENA: typeof ARENA_SCENE = 'Arena';
const HUD: typeof HUD_SCENE = 'Hud';

/** Longest fight the board waits for: 60 s of sim time at 50 Hz. A fight still undecided then goes to the larger share of maximum life. */
export const BOARD_FIGHT_MAX_TICKS = 3000;
/** XP both fighters start with, so a board fight depends on the heroes and the seed only. */
const BOARD_FIGHT_XP = 0;

/** What a board fight reports: the winner and the health each side had left. */
export interface BoardFightResult {
  readonly attackerWins: boolean;
  readonly attackerHp: number;
  readonly defenderHp: number;
  /** The computer conceded the contest; the result card says so. */
  readonly gaveUp?: boolean;
  /** The Arena ended with no winner, so the defender kept the square; the result card says so. */
  readonly drawn?: boolean;
}

/**
 * Runs a board fight and reports it. `attackerSide` is the board side of the moving piece; the player is board side 0.
 * `decided` is told the winner at the knockout, ahead of the result, which a page left during the K.O. banner never gets.
 */
export type BoardFightRunner = (req: FightRequest, attackerSide: 0 | 1, decided?: (attackerWins: boolean) => void) => Promise<BoardFightResult>;

interface Life {
  readonly hp: number;
  readonly maxHp: number;
}

/**
 * Attacker result of a headless fight: a decided match follows its winner; otherwise the larger share of maximum life wins
 * (cross-multiplied, so no division rounds), and a tie holds for the defender.
 */
export function attackerWinsFrom(winner: number | undefined, attacker: Life, defender: Life): boolean {
  if (winner === 0) return true;
  if (winner === 1) return false;
  return attacker.hp * defender.maxHp > defender.hp * attacker.maxHp;
}

/** Life and maximum life of one side's hero. */
function teamLife(hp: ArrayLike<number>, maxHp: ArrayLike<number>, kind: ArrayLike<number>, team: ArrayLike<number>, t: number): Life {
  let left = 0;
  let max = 0;
  for (let id = 0; id < MAX_ENTITIES; id++) {
    if (kind[id] !== EntityKind.character || team[id] !== t) continue;
    left += Math.max(0, hp[id] ?? 0);
    max += maxHp[id] ?? 0;
  }
  return { hp: left, maxHp: max };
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

/**
 * The Arena's end read back for the board. `outcome` and `health` are the player's first, then the computer's. A drawn match
 * holds for the defender: its sudden death already ended level by the time-over rule (share of its starting life), so raw life
 * is not compared again.
 */
function boardResultFrom(outcome: ArcadeResult['outcome'], [mine, theirs]: readonly [number, number], attackerSide: 0 | 1): BoardFightResult {
  const attackerHp = attackerSide === 0 ? mine : theirs;
  const defenderHp = attackerSide === 0 ? theirs : mine;
  const attackerWins = outcome !== 'draw' && (outcome === 'win' ? 0 : 1) === attackerSide;
  return { attackerWins, attackerHp, defenderHp, ...(outcome === 'draw' ? { drawn: true } : {}) };
}

/** Health left of the player (entity 0) and the computer (entity 1) in a 1v1 Arena. */
function healthOf(view: RenderView | undefined): [number, number] {
  const hp: [number, number] = [0, 0];
  view?.forEachCharacter((c) => {
    if (c.id === 0 || c.id === 1) hp[c.id] = Math.max(0, c.hp);
  });
  return hp;
}

/**
 * The Versus launch of a board contest: the two contesting heroes, the player as Player 1 whichever of them moved, and a
 * seed that draws the band's stage (the void centre has none, so any stage). Give up is a loss for the player and there is
 * no Restart, so a contest is never re-rolled. `done` is called once.
 */
export async function boardArenaLaunch(
  req: FightRequest,
  attackerSide: 0 | 1,
  flags: Pick<UiFlags, 'cc'>,
  done: (result: BoardFightResult) => void,
  decided?: (attackerWins: boolean) => void,
): Promise<ArenaLaunch> {
  const [{ arcadeLaunch }, { seedForStage }] = await Promise.all([retryLoad(() => import('../app/arcade-setup')), retryLoad(() => import('../app/tour-match'))]);
  const [player, enemy] = attackerSide === 0 ? [req.attackerHero, req.defenderHero] : [req.defenderHero, req.attackerHero];
  const pick: ArcadePick = {
    player: characterId(player),
    enemy: characterId(enemy),
    level: req.level ?? DEFAULT_PICK.level,
    ...(req.stage === 'void' ? {} : { stage: req.stage }),
  };
  let view: RenderView | undefined;
  let over = false;
  const launch = arcadeLaunch(pick, seedForStage(req.matchSeed, req.stage), {
    record: false,
    replays: { add: () => Promise.resolve() },
    cc: flags.cc,
    aiConcede: true,
    onView: (v) => { view = v; },
    onResult: (r) => {
      if (over) return;
      over = true;
      done({ ...boardResultFrom(r.outcome, healthOf(view), attackerSide), ...(r.gaveUp ? { gaveUp: true } : {}) });
    },
  });
  return {
    ...launch,
    onDecided: (end) => {
      launch.onDecided?.(end);
      // Team 0 is the player, team 1 the computer; no winner holds for the defender.
      decided?.((end.winner === 0 || end.winner === 1) && end.winner === attackerSide);
    },
  };
}

/** Plays the contest in the Arena of the Board's own game: the Board shows its split flash, sleeps under the fight and wakes with the result. */
export function arenaFightRunner(board: Phaser.Scene): BoardFightRunner {
  const fight: BoardFightRunner = async (req, attackerSide, decided) => {
    let report: (result: BoardFightResult) => void = () => undefined;
    const result = new Promise<BoardFightResult>((resolve) => { report = resolve; });
    const launch = await boardArenaLaunch(req, attackerSide, getUiFlags(window.location.search), (r) => {
      // Reported from the wake event, so the Board can announce and draw it.
      board.events.once('wake', () => { report(r); });
      board.scene.stop(ARENA);
      board.scene.stop(HUD);
      board.scene.wake();
    }, decided);
    await new Promise<void>((flashed) => { board.time.delayedCall(SPLIT_FLASH_MS, flashed); });
    board.scene.sleep();
    board.scene.launch(ARENA, launch);
    const fought = await result;
    // An Arena or Hud instance serves one match (Versus makes a new game for each), so the next contest gets new ones.
    // Reached after the game step that stopped them, so the swap happens at once.
    for (const key of [ARENA, HUD]) {
      const Used = board.scene.get(key).constructor as new () => Phaser.Scene;
      board.scene.remove(key);
      board.scene.add(key, Used);
    }
    return fought;
  };
  // The Board's Back to menu link (board-open.ts) is off the screen for the whole contest: a click must not throw the fight away.
  return async (...contest) => {
    const back = document.querySelector<HTMLElement>('[data-board-back]');
    if (back) back.hidden = true;
    try {
      return await fight(...contest);
    } finally {
      if (back) back.hidden = false;
    }
  };
}

/** Plays the request's two heroes against each other with the scripted AI on both sides, no rendering. Deterministic per request. */
export const runBoardFight = async (req: FightRequest): Promise<BoardFightResult> => {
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
  const attacker = teamLife(s.hp, s.maxHp, s.kind, s.team, 0);
  const defender = teamLife(s.hp, s.maxHp, s.kind, s.team, 1);
  return { attackerWins: attackerWinsFrom(winner, attacker, defender), attackerHp: attacker.hp, defenderHp: defender.hp };
};
