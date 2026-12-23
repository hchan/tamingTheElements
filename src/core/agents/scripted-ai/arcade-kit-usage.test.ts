import { describe, expect, it } from 'vitest';
import { TrapKind } from '../../data/arcade';
import { getCharacter } from '../../data/characters';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { SimEventKind } from '../../sim/events';
import { createMatch, type MatchSetup } from '../../sim/match';
import { step } from '../../sim/step';
import { createObservationView } from '../agent';
import { AI_NORMAL, ZONER } from './arcade-ai';
import { ScriptedAI, scriptedProfileFor } from './index';

/**
 * Slice S8 of docs/design/action-bar-hero-kits.md: with the live defaults, each live slot-3 hero's scripted Arcade AI plants its own
 * TrapKind at least once in a 1v1 (one 3000 tick match per hero, fixed seed). Only team 0 (the hero under test) is counted.
 */
const TICKS = 3000;
const SEED = 1;

function placedKinds(hero: string, foe: string): number[] {
  const setup: MatchSetup = {
    simVersion: 1, seed: SEED, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(hero), xp: 1 }],
    p2: [{ character: characterId(foe), xp: 1 }],
  };
  const world = createMatch(setup);
  const make = (me: string, opp: string, id: string): ScriptedAI =>
    new ScriptedAI(scriptedProfileFor(getCharacter(characterId(me)), getCharacter(characterId(opp))), { id, level: AI_NORMAL, personality: ZONER });
  const ais = [make(hero, foe, 'a'), make(foe, hero, 'b')] as const;
  const kinds: number[] = [];
  for (let i = 0; i < TICKS; i++) {
    const cmds = [ais[0].observe(createObservationView(world, 0)), ais[1].observe(createObservationView(world, 1))] as const;
    for (const e of step(world, cmds)) {
      if (e.kind === SimEventKind.trapPlaced && e['team'] === 0) kinds.push(Number(e['trap']));
    }
  }
  return kinds;
}

/**
 * Live rows (hero, trap kind, foe). Ishimi's slime rule only plants with the foe within 112 px (arcade-slime.ts), and a ZONER
 * rokcore never closes, so Ishimi plays a melee foe (pax); the others use the same rokcore foe as arcade-flutter-usage.test.ts.
 * Caveat (measured): arcade.ts also has generic trap rules that plant the hero's own kind, so switching off a hero rule alone
 * (ARCADE_AI_URCHIN_ON) fails only morblass; slime, tusks and flutter off leave their row green (same placed count).
 */
const LIVE: ReadonlyArray<readonly [string, number, string]> = [
  ['curomo', TrapKind.puddle, 'rokcore'],
  ['ishimi', TrapKind.puddle, 'pax'],
  ['morblass', TrapKind.spike, 'rokcore'],
  ['cyclonius', TrapKind.gust, 'rokcore'],
  ['fiara', TrapKind.fireBomb, 'rokcore'],
  ['lavax', TrapKind.fireBomb, 'rokcore'],
  ['sindarosa', TrapKind.spike, 'rokcore'],
  ['pax', TrapKind.spike, 'rokcore'],
];

/** Dark or not started (docs/design/action-bar-hero-kits.md section 3): nothing to plant under the default flags. */
const DARK: ReadonlyArray<readonly [string, string]> = [
  ['echo', 'Resonance Chime: RESONANCE_CHIME_ENABLED is false'],
  ['rokcore', 'Stone Husk: STONE_SHELL_ENABLED is false'],
  ['treenoc', 'Gnarlroot: GNARLROOT_ENABLED is false'],
  ['wispera', 'Mote Swarm: not started, no flag'],
];

describe('every live slot-3 hero plants its own trap kind (scripted Arcade AI, live defaults)', () => {
  for (const [hero, kind, foe] of LIVE) {
    it(`${hero} plants TrapKind ${String(kind)} at least once`, () => {
      expect(placedKinds(hero, foe).filter((k) => k === kind).length).toBeGreaterThanOrEqual(1);
    });
  }
  for (const [hero, reason] of DARK) it.skip(`${hero} plants its own thing (${reason})`, () => undefined);
});
