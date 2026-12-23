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
import { Cmd } from '../../sim/commands';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { ArcadeTactics } from './arcade';
import { SETUP } from './arcade-test-kit';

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

/**
 * Cause-specific proof (the generic trap rules in arcade.ts also plant the hero's kind, so the rows above stay green with the slime,
 * tusks or flutter knob off). A crafted duel puts the foe at a gap only the hero's own rule answers on the very first tick (it has no
 * random draw; a generic rule plants only on a seeded draw and a band reason). Verified failing with ARCADE_AI_SLIME_ON,
 * ARCADE_AI_TUSKS_ON or ARCADE_AI_FLUTTER_ON set false (see ideas/done/kit-usage-cause-specific-1223.md).
 */
const OWN_RULE: ReadonlyArray<readonly [string, string, number]> = [
  ['ishimi', 'pax', 60],
  ['pax', 'rokcore', 110],
  ['fiara', 'rokcore', 200],
];

describe('the per-hero trap rule itself plants on the first tick (not a generic rule)', () => {
  for (const [hero, foe, gap] of OWN_RULE) {
    it(`${hero} presses trap at once with the foe ${String(gap)} px away`, () => {
      const w = skipIntro(createMatch({
        ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
        p1: [{ character: characterId(hero), xp: 1 }], p2: [{ character: characterId(foe), xp: 1 }],
      }));
      const s = w.state;
      s.x[0] = 200; s.y[0] = 300; s.x[1] = 200 + gap; s.y[1] = 300; s.dir[1] = 4; s.hp[0] = 10_000; s.hp[1] = 10_000;
      const cmd = new ArcadeTactics(AI_NORMAL, ZONER).apply(createObservationView(w, 0), 0);
      expect(cmd & Cmd.trap).toBe(Cmd.trap);
    });
  }
});
