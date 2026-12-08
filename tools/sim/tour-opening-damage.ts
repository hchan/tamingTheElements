// Headless measurement of the damage the player takes in the first seconds of Tour stage 1 (idea tour-stage-opening-damage-remeasure).
// No browser, no sim change: the stage-1 foe is the Easy Arcade AI, optionally wrapped in the app's `openingRush`.
// Run: `pnpm exec tsx tools/sim/tour-opening-damage.ts [seeds=12] [seconds=6]`.
import { ROUND_INTRO_TICKS, collectCommands, createMatch, step, type Agent, type CharacterId } from '../../src/core/index';
import { EntityKind, MAX_ENTITIES } from '../../src/core/sim/state';
import { arcadeBot, arcadeEnemy, arcadeSetup } from '../../src/game/app/arcade-setup';
import { openingRush, tourFight } from '../../src/game/app/tour-match';
import { startRun } from '../../src/game/app/tour-model';

export type PlayerKind = 'idle' | 'easy-bot' | 'normal-bot';

export interface OpeningDamage {
  readonly seed: number;
  /** HP the player's team lost in the window, summed over its heroes (measurement). */
  readonly damage: number;
}

const DEFAULT_HERO: readonly CharacterId[] = ['fiara', 'rokcore', 'curomo'] as CharacterId[];

/** HP the player's team loses in the `seconds` after the round intro of stage 1 of a run seeded `runSeed`. */
export function openingDamage(runSeed: number, player: PlayerKind, rush: boolean, seconds = 6, hero: readonly CharacterId[] = DEFAULT_HERO): OpeningDamage {
  const fight = tourFight(startRun([...hero], runSeed));
  const setup = arcadeSetup(fight.pick, fight.seed);
  const world = createMatch(setup);
  const plain = arcadeEnemy(fight.pick, setup);
  const foe = rush ? openingRush(plain) : plain;
  const me: Agent =
    player === 'idle' ? { id: 'idle', observe: () => 0, save: () => null, load: () => undefined } : arcadeBot(setup, 0, player === 'easy-bot' ? 0 : 1);
  const teamHp = (): number => {
    let sum = 0;
    for (let id = 0; id < MAX_ENTITIES; id++) {
      if (world.state.kind[id] === EntityKind.character && world.state.team[id] === 0) sum += Math.max(0, world.state.hp[id] ?? 0);
    }
    return sum;
  };
  let start = -1;
  for (let t = 0; t < ROUND_INTRO_TICKS + seconds * 50; t++) {
    if (t === ROUND_INTRO_TICKS) start = teamHp();
    step(world, collectCommands(world, [me, foe]));
  }
  return { seed: runSeed, damage: start - teamHp() };
}

export function summarize(rows: readonly OpeningDamage[]): { min: number; max: number; mean: number } {
  if (rows.length === 0) throw new Error('summarize: no rows');
  const d = rows.map((r) => r.damage);
  return { min: Math.min(...d), max: Math.max(...d), mean: Math.round((d.reduce((a, b) => a + b, 0) / d.length) * 10) / 10 };
}
