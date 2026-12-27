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
import { TOUR_CONTINUES, TOUR_STAGES, advance, startRun, useContinue, type TourRun } from '../../src/game/app/tour-model';
import { NaiveBot } from './naive-bot';
import { longestGap, withRule, type FightStats, type StageRule } from './tour-real-fights-stats';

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
  const hits: number[] = [];
  let t = 0;
  for (; t < STUCK_TICKS && result === undefined; t++) {
    for (const e of step(world, collectCommands(world, agents))) {
      if (e.kind === SimEventKind.damage) {
        const side = world.state.team[e['target'] ?? 0] === 0 ? 0 : 1;
        taken[side] += e['amount'] ?? 0;
        hits.push(t);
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
    quietTicks: longestGap(hits, t),
    lifePm: leadLife(world),
    element: world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] ?? 0,
  };
}

/** The run at stage `stage` (0-based) after `retry` continues spent there (and none before). */
const atStage = (run: TourRun, stage: number, retry: number): TourRun => ({
  ...run,
  stage,
  continues: TOUR_CONTINUES - retry,
  ...(retry > 0 ? { retries: retry } : {}),
});

/** The fight of the run's current stage, as the Tour screen launches it (stage 1 opens with the rush). */
function playCurrent(run: TourRun, player: PlayerKind, rule?: StageRule): FightStats {
  const fight = tourFight(run);
  return playFight(rule ? withRule(fight.pick, rule) : fight.pick, fight.seed, player, fight.stage.index === 0);
}

/** The fight of stage `stage` (0-based) of a run: the first try, or the try after `retry` continues spent on it. */
export function playStage(run: TourRun, stage: number, player: PlayerKind, rule?: StageRule, retry = 0): FightStats {
  return playCurrent(atStage(run, stage, retry), player, rule);
}

/** A whole tour, continuing after each loss while continues last: the number of stages cleared (9 is a finished tour). */
export function playTour(run: TourRun, player: PlayerKind): number {
  let r = run;
  for (;;) {
    r = advance(r, playCurrent(r, player).outcome === 'win');
    if (r.status === 'won') return TOUR_STAGES;
    if (r.status === 'lost') {
      r = useContinue(r);
      if (r.status === 'lost') return r.stage;
    }
  }
}

/** Sum of the max life of every character on each side at the start of a stage (the yardstick for damage). */
export function stageLife(run: TourRun, stage: number, retry = 0): [number, number] {
  const fight = tourFight(atStage(run, stage, retry));
  const world = createMatch(arcadeSetup(fight.pick, fight.seed));
  const out: [number, number] = [0, 0];
  for (let id = 0; id < MAX_ENTITIES; id++) {
    if (world.state.kind[id] === EntityKind.character) out[world.state.team[id] === 0 ? 0 : 1] += world.state.maxHp[id] ?? 0;
  }
  return out;
}

/** One team per released hero as lead, with the two heroes 4 and 8 places on as partners (so partners differ in element). */
export const TEAMS: readonly (readonly CharacterId[])[] = ARCADE_RACES.map((lead, i) => [
  lead,
  ARCADE_RACES[(i + 4) % ARCADE_RACES.length] as CharacterId,
  ARCADE_RACES[(i + 8) % ARCADE_RACES.length] as CharacterId,
]);

export const runFor = (team: number, seed: number): TourRun => startRun([...(TEAMS[team % TEAMS.length] as CharacterId[])], seed);
