import { describe, expect, it } from 'vitest';
import { METER_CAST } from '../../../data/arcade';
import { CHARACTERS, LEGACY_CHARACTERS } from '../../../data/characters';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_TEAM_BASE, ArcadeT, EntityKind, MAX_ENTITIES, cooldownIdx } from '../../state';
import type { SimWorld } from '../../world';
import { castSelf, castSelfAs } from '../abilities';
import { castMelee, castMeleeAs } from '../melee';
import { controlledId } from '../movement';
import { skipIntro } from './round-testkit';

function duel(p1: readonly string[], arcade: boolean): SimWorld {
  const setup: MatchSetup = {
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
    p1: p1.map((c) => ({ character: characterId(c), xp: 1 })),
    p2: ['pax', 'curomo'].map((c) => ({ character: characterId(c), xp: 1 })),
  };
  return skipIntro(createMatch(setup));
}

const meleeIds = (w: SimWorld): number[] => {
  const out: number[] = [];
  for (let i = 0; i < MAX_ENTITIES; i++) if (w.state.kind[i] === EntityKind.melee) out.push(i);
  return out;
};

describe('castMeleeAs / castSelfAs cast as an explicit (benched) hero', () => {
  it('castMeleeAs: benched Curomo (id 1) casts Ice Shock, cooldown on 1 only, meter paid', () => {
    const w = duel(['pax', 'curomo'], true);
    const s = w.state;
    const g = now(s);
    castMeleeAs(w, new EventSink(g), 0, 1, 0, g);
    const melees = meleeIds(w);
    expect(melees).toHaveLength(1);
    expect(s.owner[melees[0] ?? 0]).toBe(1);
    expect(s.abil[cooldownIdx(1, 0)]).toBeGreaterThan(g);
    expect(s.abil[cooldownIdx(0, 0)]).toBe(0);
    expect(s.arcade[ARCADE_TEAM_BASE + ArcadeT.meter]).toBe(METER_CAST);
  });

  it('castSelfAs: benched id 1 casts Adrenaline, cooldown on 1 only', () => {
    const w = duel(['curomo', 'pax'], true);
    const s = w.state;
    const g = now(s);
    castSelfAs(w, new EventSink(g), 0, 1, 0, g);
    expect(s.abil[cooldownIdx(1, 0)]).toBeGreaterThan(g);
    expect(s.abil[cooldownIdx(0, 0)]).toBe(0);
  });

  it('a negative caster is a no-op', () => {
    const w = duel(['pax', 'curomo'], true);
    const before = hash(w.state);
    castMeleeAs(w, new EventSink(0), 0, -1, 0, 0);
    castSelfAs(w, new EventSink(0), 0, -1, 0, 0);
    expect(hash(w.state)).toBe(before);
  });

  for (const arcade of [true, false]) {
    it(`wrappers equal *As(controlledId) for every hero and slot (${arcade ? 'Arcade' : 'Classic'})`, () => {
      for (const c of arcade ? CHARACTERS : LEGACY_CHARACTERS) {
        for (const slot of [0, 1]) {
          const a = duel([c.id, 'curomo'], arcade);
          const b = duel([c.id, 'curomo'], arcade);
          const g = now(a.state);
          const sa = new EventSink(g);
          const sb = new EventSink(g);
          castSelf(a, sa, 0, slot, g);
          castMelee(a, sa, 0, slot, g);
          const id = controlledId(b, 0);
          castSelfAs(b, sb, 0, id, slot, g);
          castMeleeAs(b, sb, 0, id, slot, g);
          expect(hash(a.state), `${c.id} slot ${String(slot)}`).toBe(hash(b.state));
          expect(sa.events).toEqual(sb.events);
        }
      }
    });
  }
});
