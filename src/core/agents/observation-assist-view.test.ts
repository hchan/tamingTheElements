import { describe, expect, it } from 'vitest';
import { assistRowFor } from '../data/arcade-assist';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { createMatch, type MatchSetup } from '../sim/match';
import { skipIntro } from '../sim/systems/arcade/round-testkit';
import { createObservationView } from './observation';

function build(arcade: boolean, assist: boolean) {
  const setup: MatchSetup = {
    simVersion: 166,
    seed: 5,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade, yAssist: assist },
    chapter: 1,
    difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1, assist: 1 }, { character: characterId('pax'), xp: 1, assist: 2 }],
    p2: [{ character: characterId('pax'), xp: 1 }, { character: characterId('curomo'), xp: 1 }],
  };
  const w = createMatch(setup);
  return arcade ? skipIntro(w) : w;
}

describe('ArcadeView.assist (S12)', () => {
  it('is present for both sides with yAssist 2v2 Arcade', () => {
    const w = build(true, true);
    for (const side of [0, 1] as const) {
      const a = createObservationView(w, side).arcade;
      expect(a !== undefined && 'assist' in a).toBe(true);
      expect(a?.assist?.canCall).toBe(true);
    }
  });
  it('is absent (no key) with the flag off, and in Classic', () => {
    expect('assist' in (createObservationView(build(true, false), 0).arcade ?? {})).toBe(false);
    expect(createObservationView(build(false, true), 0).arcade).toBeUndefined();
  });
  it('carries the own team called variant kind: p1 bench pax variant 2, p2 bench curomo alpha (S12b)', () => {
    const w = build(true, true);
    const a = createObservationView(w, 0).arcade;
    const b = createObservationView(w, 1).arcade;
    expect(a?.assist?.kind).toBeDefined();
    expect(a?.assist?.kind).toBe((assistRowFor('pax', 2) ?? assistRowFor('pax', 0))?.kind);
    expect(b?.assist?.kind).toBe(assistRowFor('curomo', 0)?.kind);
  });
  it('kind is absent when no hero sits on the bench (1v1)', () => {
    const setup: MatchSetup = {
      simVersion: 166, seed: 5, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist: true }, chapter: 1, difficulty: 1,
      p1: [{ character: characterId('fiara'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
    };
    const a = createObservationView(skipIntro(createMatch(setup)), 0).arcade;
    expect(a?.assist !== undefined && 'kind' in a.assist).toBe(false);
  });
});
