// Real World Tour fights, headless (idea tour-real-fights-check-1224): each stage's match is built exactly as the game builds
// it (`tourFight` + `launchArena`) and played to `matchEnded` with a computer player on the player's side. The app modules
// import CSS, so the CLI loads this file after stubbing `.css` imports. Read-only tooling: no sim, data or AI change.
import {
  ARCADE_WORLD_BASE,
  ArcadeW,
  Cmd,
  EntityKind,
  MAX_ENTITIES,
  SimEventKind,
  collectCommands,
  createMatch,
  step,
  type Agent,
  type CharacterId,
  type MatchSetup,
  type SimWorld,
} from '../../src/core/index';
import { ARCADE_RACES, type ArcadePick } from '../../src/game/app/arcade-pick';
import { arcadeBot, arcadeLaunch, arcadeSetup, type ArcadeResult } from '../../src/game/app/arcade-setup';
import { survivalCarryLifePm } from '../../src/game/app/survival-run';
import { launchArena } from '../../src/game/app/tour-arena';
import { tourFight } from '../../src/game/app/tour-match';
import { startRun, type TourRun } from '../../src/game/app/tour-model';
import { NaiveBot } from './naive-bot';

/**
 * `idle` presses nothing; `masher` is a beginner (NaiveBot walks at the foe and taps attack and second attack in turn, since
 * some leads' first attack is a heal); `easy` and `hard` are the Arcade scripted AI at level 0 and 2 on the player's side.
 */
export const PLAYERS = ['idle', 'masher', 'easy', 'hard'] as const;
export type PlayerKind = (typeof PLAYERS)[number];

/** A fight still going after this many ticks (10 min of play) counts as stuck. */
export const STUCK_TICKS = 30000;

/** NaiveBot's walking, with the two attack buttons tapped in turn: 8 ticks down, 4 up, so each tap is a fresh press. */
function masher(): Agent {
  const walk = new NaiveBot('masher');
  return {
    id: 'masher',
    observe: (view, tick) => {
      const move = walk.observe(view) & ~Cmd.primary;
      if (tick % 12 >= 8) return move;
      return move | (tick % 24 < 12 ? Cmd.primary : Cmd.secondary);
    },
    save: () => null,
    load: () => undefined,
  };
}

function playerAgent(kind: PlayerKind, setup: MatchSetup): Agent {
  if (kind === 'idle') return { id: 'idle', observe: () => 0, save: () => null, load: () => undefined };
  if (kind === 'masher') return masher();
  return arcadeBot(setup, 0, kind === 'easy' ? 0 : 2);
}

export interface FightStats {
  readonly finished: boolean;
  readonly outcome: ArcadeResult['outcome'] | 'stuck';
  readonly ticks: number;
  readonly rounds: number;
  readonly timeOvers: number;
  /** Damage taken by the player's team (0) and the foe's (1), hazard hits included. */
  readonly taken: readonly [number, number];
  /** Of which from the stage hazard. */
  readonly hazardTaken: readonly [number, number];
  readonly hazardStrikes: number;
  readonly patches: number;
  readonly swaps: number;
  /** Longest run of ticks with no attack landing on anyone (hazard hits do not count): a foe that stops attacking shows here. */
  readonly quietTicks: number;
  /** The first hero's remaining life in permille (what Survival carries on). */
  readonly lifePm: number;
  /** The stage element the sim drew for the last round (1 fire, 2 water, 3 earth, 4 air). */
  readonly element: number;
}

const leadLife = (world: SimWorld): number => survivalCarryLifePm(world.state.hp[0] ?? 0, world.state.maxHp[0] ?? 0);

/** Plays one fight to the end through the Tour's own arena launch. */
export function playFight(pick: ArcadePick, seed: number, player: PlayerKind, rush = false): FightStats {
  let result: ArcadeResult | undefined;
  const launch = launchArena({ arcadeLaunch, pick, seed, rush, cc: false, buttons: [], onResult: (r) => { result = r; } });
  const world = createMatch(launch.setup);
  const agents: [Agent, Agent | undefined] = [playerAgent(player, launch.setup), launch.enemy];
  const taken: [number, number] = [0, 0];
  const hazardTaken: [number, number] = [0, 0];
  let rounds = 0;
  let timeOvers = 0;
  let hazardStrikes = 0;
  let patches = 0;
  let swaps = 0;
  let lastHit = 0;
  let quietTicks = 0;
  let t = 0;
  for (; t < STUCK_TICKS && result === undefined; t++) {
    for (const e of step(world, collectCommands(world, agents))) {
      if (e.kind === SimEventKind.damage) {
        const side = world.state.team[e['target'] ?? 0] === 0 ? 0 : 1;
        taken[side] += e['amount'] ?? 0;
        quietTicks = Math.max(quietTicks, t - lastHit);
        lastHit = t;
      } else if (e.kind === SimEventKind.hazardHit) {
        const side = e['team'] === 0 ? 0 : 1;
        taken[side] += e['amount'] ?? 0;
        hazardTaken[side] += e['amount'] ?? 0;
      } else if (e.kind === SimEventKind.hazardStrike) hazardStrikes++;
      else if (e.kind === SimEventKind.patchEntered) patches++;
      else if (e.kind === SimEventKind.tagIn) swaps++;
      else if (e.kind === SimEventKind.timeOver) timeOvers++;
      else if (e.kind === SimEventKind.roundEnded) rounds++;
      else if (e.kind === SimEventKind.matchEnded) {
        launch.onEnd?.({ winner: e['winner'] ?? -1, activeSlot: 0, capturedIndices: [] });
      }
    }
  }
  return {
    finished: result !== undefined,
    outcome: result?.outcome ?? 'stuck',
    ticks: t,
    rounds,
    timeOvers,
    taken,
    hazardTaken,
    hazardStrikes,
    patches,
    swaps,
    quietTicks,
    lifePm: leadLife(world),
    element: world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] ?? 0,
  };
}

/** The fight of stage `stage` (0-based) of a run, as the Tour screen launches it (stage 1 opens with the rush). */
export function playStage(run: TourRun, stage: number, player: PlayerKind): FightStats {
  const fight = tourFight({ ...run, stage });
  return playFight(fight.pick, fight.seed, player, fight.stage.index === 0);
}

/** Sum of the max life of every character on each side at the start of a stage (the yardstick for damage). */
export function stageLife(run: TourRun, stage: number): [number, number] {
  const fight = tourFight({ ...run, stage });
  const world = createMatch(arcadeSetup(fight.pick, fight.seed));
  const out: [number, number] = [0, 0];
  for (let id = 0; id < MAX_ENTITIES; id++) {
    if (world.state.kind[id] === EntityKind.character) out[world.state.team[id] === 0 ? 0 : 1] += world.state.maxHp[id] ?? 0;
  }
  return out;
}

const median = (xs: readonly number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);

/** One report row over the fights of a stage and player kind. */
export function summarizeFights(rows: readonly FightStats[]): string {
  if (rows.length === 0) throw new RangeError('no fights');
  const n = rows.length;
  const count = (o: FightStats['outcome']): number => rows.filter((r) => r.outcome === o).length;
  const hz = (side: 0 | 1): number => Math.round((100 * sum(rows.map((r) => r.hazardTaken[side]))) / Math.max(1, sum(rows.map((r) => r.taken[side]))));
  return [
    `n=${String(n)} win=${String(count('win'))} lose=${String(count('lose'))} draw=${String(count('draw'))} stuck=${String(count('stuck'))}`,
    `rounds=${(sum(rows.map((r) => r.rounds)) / n).toFixed(1)} sec med=${String(Math.round(median(rows.map((r) => r.ticks)) / 50))} max=${String(Math.round(Math.max(...rows.map((r) => r.ticks)) / 50))}`,
    `timeOver=${String(sum(rows.map((r) => r.timeOvers)))} playerDmg med=${String(median(rows.map((r) => r.taken[1])))} foeDmg med=${String(median(rows.map((r) => r.taken[0])))} foeZero=${String(rows.filter((r) => r.taken[0] - r.hazardTaken[0] === 0).length)}`,
    `strikes=${(sum(rows.map((r) => r.hazardStrikes)) / n).toFixed(1)} hazPct=${String(hz(0))}/${String(hz(1))} patches=${(sum(rows.map((r) => r.patches)) / n).toFixed(1)} tags=${(sum(rows.map((r) => r.swaps)) / n).toFixed(1)}`,
    `quietMax=${String(Math.round(Math.max(...rows.map((r) => r.quietTicks)) / 50))}s`,
  ].join(' | ');
}

/** One team per released hero as lead, with the two heroes 4 and 8 places on as partners (so partners differ in element). */
export const TEAMS: readonly (readonly CharacterId[])[] = ARCADE_RACES.map((lead, i) => [
  lead,
  ARCADE_RACES[(i + 4) % ARCADE_RACES.length] as CharacterId,
  ARCADE_RACES[(i + 8) % ARCADE_RACES.length] as CharacterId,
]);

export const runFor = (team: number, seed: number): TourRun => startRun([...(TEAMS[team % TEAMS.length] as CharacterId[])], seed);
