import { describe, expect, it } from 'vitest';
import { METER_MAX, SUPER_COST } from '../../../data/arcade';
import { RACE_SUPERS, SUPER_SPECS } from '../../../data/arcade-supers';
import { CHARACTERS } from '../../../data/characters';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { SIM_VERSION } from '../../../version';
import { Cmd } from '../../commands';
import { SimEventKind } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_T, ARCADE_TEAM_BASE, ArcadeT } from '../../state';
import { step } from '../../step';
import { skipIntro } from './round-testkit';

const METER = ARCADE_TEAM_BASE + 0 * ARCADE_T + ArcadeT.meter;
/** Every playable hero: the roster minus the void training dummy. */
const HEROES = CHARACTERS.filter((c) => c.element !== 'void').map((c) => c.id as string);

/** qa-r24 roster-wide super check: with a full meter, a super press starts the hero's own super, spends the meter and ends cleanly. */
function cast(slug: string): { started: number[]; ended: number; before: number; after: number; foeHurt: boolean } {
  const setup: MatchSetup = {
    simVersion: SIM_VERSION, seed: 3, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(slug), xp: 1 }], p2: [{ character: characterId(slug === 'pax' ? 'echo' : 'pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  const s = w.state;
  s.x[0] = 400; s.x[1] = 470; s.y[1] = s.y[0] ?? 0; s.hp[1] = 1_000_000;
  s.arcade[METER] = METER_MAX;
  const before = s.arcade[METER] ?? 0;
  const hp0 = s.hp[1];
  const started: number[] = [];
  let ended = 0;
  let after = -1;
  for (let i = 0; i < 400; i++) {
    for (const ev of step(w, [i === 0 ? Cmd.super : 0, 0])) {
      if (ev.kind === SimEventKind.superStarted) { started.push(ev['superId'] as number); after = s.arcade[METER] ?? 0; }
      if (ev.kind === SimEventKind.superEnded) ended++;
    }
  }
  return { started, ended, before, after, foeHurt: s.hp[1] < hp0 };
}

describe('every hero fires its Super (qa-r24)', () => {
  it('the roster has 24 playable heroes, each with its own super spec', () => {
    expect(HEROES).toHaveLength(24);
    for (const h of HEROES) expect(RACE_SUPERS[h]?.name, h).toMatch(/^[A-Z][A-Z0-9 '-]+$/);
  });

  it.each(HEROES)('%s: full meter -> super starts with its own id, spends the meter, ends, and hurts the foe', (slug) => {
    const r = cast(slug);
    expect(r.started).toEqual([RACE_SUPERS[slug]?.id]);
    expect(SUPER_SPECS[r.started[0] ?? -1]?.name).toBe(RACE_SUPERS[slug]?.name);
    expect(r.after).toBeLessThanOrEqual(r.before - SUPER_COST);
    expect(r.ended).toBe(1);
    expect(r.foeHurt).toBe(true);
  });
});
