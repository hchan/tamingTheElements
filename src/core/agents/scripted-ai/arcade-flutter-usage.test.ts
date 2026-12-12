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
 * Ability-usage coverage for the live Ember Flutter (signature-slot3-fiara, SIM_VERSION 156): two scripted AIs play an Arcade 1v1 with the
 * real (default) flags, Fiara's AI plants slot 3 and the planted bomb flutters (it ends somewhere other than where it was planted).
 * Without the go-live flip the bomb never moves, so the moved count is 0.
 */
const TICKS = 3000;

function play(seed: number): { placed: number; moved: number } {
  const setup: MatchSetup = {
    simVersion: 1, seed, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('rokcore'), xp: 1 }],
  };
  const world = createMatch(setup);
  const make = (me: string, opp: string, id: string): ScriptedAI =>
    new ScriptedAI(scriptedProfileFor(getCharacter(characterId(me)), getCharacter(characterId(opp))), { id, level: AI_NORMAL, personality: ZONER });
  const ais = [make('fiara', 'rokcore', 'a'), make('rokcore', 'fiara', 'b')] as const;
  const at = new Map<number, string>();
  let placed = 0;
  let moved = 0;
  for (let i = 0; i < TICKS; i++) {
    const cmds = [ais[0].observe(createObservationView(world, 0)), ais[1].observe(createObservationView(world, 1))] as const;
    for (const e of step(world, cmds)) {
      if (e['team'] !== 0 || e['trap'] !== TrapKind.fireBomb) continue;
      const key = `${String(e['x'])},${String(e['y'])}`;
      if (e.kind === SimEventKind.trapPlaced) { placed++; at.set(Number(e['slot']), key); }
      if (e.kind === SimEventKind.trapTriggered && at.has(Number(e['slot'])) && at.get(Number(e['slot'])) !== key) moved++;
    }
  }
  return { placed, moved };
}

describe('Ember Flutter usage by the Arcade AI with the live defaults', () => {
  it('fiara plants slot 3 and at least one planted bomb flutters before it ends, over a few seeds', () => {
    const runs = [1, 2, 3].map(play);
    expect(runs.reduce((n, r) => n + r.placed, 0)).toBeGreaterThan(0);
    expect(runs.reduce((n, r) => n + r.moved, 0)).toBeGreaterThan(0);
  });
});
