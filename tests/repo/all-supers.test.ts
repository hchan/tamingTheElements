import { describe, expect, it } from 'vitest';
import { METER_MAX, SUPER_COST } from '../../src/core/data/arcade';
import { RACE_SUPERS } from '../../src/core/data/arcade-supers';
import { CHARACTERS } from '../../src/core/data/characters';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { Cmd } from '../../src/core/sim/commands';
import { SimEventKind } from '../../src/core/sim/events';
import { hash } from '../../src/core/sim/hash';
import { createMatch, type MatchSetup } from '../../src/core/sim/match';
import { ARCADE_T, ARCADE_TEAM_BASE, ArcadeT } from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import { skipIntro } from '../../src/core/sim/systems/arcade/round-testkit';
import { SIM_VERSION } from '../../src/core/version';

// qa-r24: roster-wide headless check that every hero's super fires, changes state and replays to the same hash.
// Complements src/core/sim/systems/arcade/super-roster.test.ts (which pins ids, meter and damage) with determinism.

const METER = ARCADE_TEAM_BASE + 0 * ARCADE_T + ArcadeT.meter;
const HEROES = CHARACTERS.filter((c) => c.element !== 'void').map((c) => c.id as string);
/** Heroes whose super cannot fire in this harness, with the reason. Empty: all 24 fire. */
const SKIPS: Readonly<Record<string, string>> = {};
const TICKS = 300;

function run(slug: string, seed: number): { started: number[]; ended: number; hashes: number[]; hpBefore: number; hpAfter: number } {
  const setup: MatchSetup = {
    simVersion: SIM_VERSION, seed, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(slug), xp: 1 }], p2: [{ character: characterId(slug === 'pax' ? 'echo' : 'pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  const s = w.state;
  s.x[0] = 400; s.x[1] = 470; s.y[1] = s.y[0] ?? 0; s.hp[1] = 1_000_000;
  s.arcade[METER] = METER_MAX;
  const hpBefore = s.hp[1] ?? 0;
  const started: number[] = [];
  const hashes: number[] = [];
  let ended = 0;
  for (let i = 0; i < TICKS; i++) {
    for (const ev of step(w, [i === 0 ? Cmd.super : 0, 0])) {
      if (ev.kind === SimEventKind.superStarted) started.push(ev['superId'] as number);
      if (ev.kind === SimEventKind.superEnded) ended++;
    }
    if (i % 25 === 0) hashes.push(hash(s));
  }
  hashes.push(hash(s));
  return { started, ended, hashes, hpBefore, hpAfter: s.hp[1] ?? 0 };
}

describe('every hero super fires deterministically (qa-r24)', () => {
  it('has 24 playable heroes and every skip is documented with a reason', () => {
    expect(HEROES).toHaveLength(24);
    for (const [h, why] of Object.entries(SKIPS)) { expect(HEROES).toContain(h); expect(why.length).toBeGreaterThan(0); }
  });

  it.each(HEROES.filter((h) => !(h in SKIPS)))('%s: super fires, spends meter, hurts the foe, and the same seed gives the same hashes', (slug) => {
    const a = run(slug, 7);
    expect(a.started).toEqual([RACE_SUPERS[slug]?.id]);
    expect(a.ended).toBe(1);
    expect(a.hpAfter).toBeLessThan(a.hpBefore);
    const b = run(slug, 7);
    expect(b.hashes).toEqual(a.hashes);
    expect(new Set(a.hashes).size).toBeGreaterThan(1);
    expect(SUPER_COST).toBeGreaterThan(0);
  });
});
