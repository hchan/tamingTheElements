import { describe, expect, it } from 'vitest';
import { RoundPhase } from '../../data/arcade';
import { MAGIC_ENABLED } from '../../data/arcade-magic';
import { getCharacter } from '../../data/characters';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { roundPhase } from '../../sim/clock';
import { Cmd } from '../../sim/commands';
import { SimEventKind } from '../../sim/events';
import { createMatch } from '../../sim/match';
import { step } from '../../sim/step';
import { stageOf } from '../../sim/systems/arcade/terrain';
import { SIM_VERSION } from '../../version';
import { collectCommands } from '../agent';
import { ScriptedAI, scriptedProfileFor } from './index';

// Idea computer-opponent-stuck-check-1227. One on one against a player who sends nothing, under the flags a Versus match uses,
// on each of the four stages. Only heroes for which this holds today are listed; the known cases are in the idea file.
const TICKS = 2000;
/** Longest allowed run of movement presses that get nowhere (within BOX px) without landing a hit: 8 s. */
const PUSH_LIMIT = 400;
/** Longest allowed run of fight ticks with no command at all (idea computer-opponents-stand-still): 5 s. */
const IDLE_LIMIT = 250;
const BOX = 24;
/** Match seeds whose first round draws stage 1, 2, 3, 4 (fire, water, earth, air). */
const STAGE_SEEDS = [2, 6, 1, 4] as const;
const HEROES = ['cyclonius', 'rokcore', 'umbrel'] as const;

function fight(hero: string, seed: number, level: 0 | 1 | 2, foe = 'fiara'): { stage: number; hits: number; push: number; idle: number } {
  const player = characterId(foe);
  const enemy = characterId(hero);
  const world = createMatch({
    simVersion: SIM_VERSION,
    seed,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: MAGIC_ENABLED, withOverTime: true, withWeather: true },
    chapter: 1,
    difficulty: 1,
    p1: [{ character: player, xp: 0 }],
    p2: [{ character: enemy, xp: 0 }],
  });
  const ai = new ScriptedAI(scriptedProfileFor(getCharacter(enemy), getCharacter(player)), { id: 'arcade-ai', level });
  const s = world.state;
  let stage = 0;
  let hits = 0;
  let push = 0;
  let run = 0;
  let idle = 0;
  let quiet = 0;
  let ax = 0;
  let ay = 0;
  for (let t = 0; t < TICKS; t++) {
    const fighting = roundPhase(s) === RoundPhase.fight;
    const cmds = collectCommands(world, [undefined, ai]);
    const events = step(world, cmds);
    stage ||= stageOf(s);
    quiet = fighting && cmds[1] === 0 ? quiet + 1 : 0;
    idle = Math.max(idle, quiet);
    const landed = events.filter((e) => e.kind === SimEventKind.damage && (e as unknown as { attacker: number }).attacker === 1).length;
    hits += landed;
    const x = s.x[1] ?? 0;
    const y = s.y[1] ?? 0;
    if (!fighting || landed > 0 || Math.abs(x - ax) > BOX || Math.abs(y - ay) > BOX) {
      run = 0;
      ax = x;
      ay = y;
    } else if ((cmds[1] & (Cmd.up | Cmd.down | Cmd.left | Cmd.right)) !== 0) {
      push = Math.max(push, ++run);
    }
  }
  return { stage, hits, push, idle };
}

describe('computer opponent against a standing player, one on one', () => {
  for (const hero of HEROES) {
    it(`${hero} lands a hit and never pushes in one place, on every stage and level`, () => {
      STAGE_SEEDS.forEach((seed, i) => {
        for (const level of [0, 1, 2] as const) {
          const r = fight(hero, seed, level);
          const at = `${hero} seed ${String(seed)} level ${String(level)}`;
          expect(r.stage, at).toBe(i + 1);
          expect(r.hits, at).toBeGreaterThan(0);
          expect(r.push, at).toBeLessThan(PUSH_LIMIT);
        }
      });
    });
  }
});

describe('computer opponent that used to stand still or never hit', () => {
  const levels = [0, 1, 2] as const;

  it.each([
    ['rokcore', 'vortigal', 1],
    ['hyalia', 'kindrel', 2],
    ['fiara', 'ouroth', 8],
  ] as const)('%s against %s (seed %i, Normal) never waits long without a command', (hero, foe, seed) => {
    const r = fight(hero, seed, 1, foe);
    expect(r.idle).toBeLessThan(IDLE_LIMIT);
  });

  it('ishimi lands hits on brazgor on every level', () => {
    for (const level of levels) expect(fight('ishimi', 1, level, 'brazgor').hits, `level ${String(level)}`).toBeGreaterThan(0);
  });
});
