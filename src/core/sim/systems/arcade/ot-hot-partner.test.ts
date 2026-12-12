import { describe, expect, it } from 'vitest';
import { HOT_PARTNER_ENABLED, OT_SPECS, OtKind } from '../../../data/arcade';
import { ALL_ABILITIES } from '../../../data/abilities-all';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { EntityFlag } from '../../state';
import { step } from '../../step';
import { teamMembers } from '../swap';
import { hasStatus, StatusField, StatusId, statusBase, statusSlot } from '../status';
import type { SimWorld } from '../../world';
import { mendTarget, otRiders, overTimeSystem, PARTNER_MEND_PM, riderTable } from './over-time';
import { skipIntro } from './round-testkit';

const spec = OT_SPECS[OtKind.mending];
if (spec === undefined) throw new Error('mending spec');
const steal = ALL_ABILITIES.findIndex((d) => d.id === 'steal-health');
const table = riderTable(false, false, true);
const PERIOD = spec.periodTicks;

function duo(): { w: SimWorld; a: number; p: number; foe: number } {
  const setup: MatchSetup = {
    simVersion: 75, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('zephra'), xp: 1 }, { character: characterId('pax'), xp: 1 }],
    p2: [{ character: characterId('curomo'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  const [a, p] = teamMembers(w, 0) as [number, number];
  const [foe] = teamMembers(w, 1) as [number];
  return { w, a, p, foe };
}
const rider = (w: SimWorld, a: number, foe: number, on: boolean): void => {
  otRiders(w, new EventSink(now(w.state)), a, foe, steal, table, on);
};

describe('mending rider heals the tag partner (live)', () => {
  it('HOT_PARTNER_ENABLED is true (live in Arcade since SIM_VERSION 160)', () => {
    expect(HOT_PARTNER_ENABLED).toBe(true);
  });

  it('flag on: a partner hurt more than the attacker gets the mending and heals', () => {
    const { w, a, p, foe } = duo();
    w.state.hp[a] = (w.state.maxHp[a] ?? 0) - 2;
    w.state.hp[p] = (w.state.maxHp[p] ?? 0) - 6;
    rider(w, a, foe, true);
    expect(hasStatus(w.state, p, StatusId.mending)).toBe(true);
    expect(hasStatus(w.state, a, StatusId.mending)).toBe(false);
    const before = w.state.hp[p] ?? 0;
    const end = now(w.state) + spec.durationTicks + 2;
    expect(before).toBeLessThan(w.state.maxHp[p] ?? 0);
    for (let i = 0; i < 400 && now(w.state) < end; i++)
      step(w, [0, 0]);
    expect(w.state.hp[p]).toBe(w.state.maxHp[p]);
  });

  it('flag on: attacker hurt as much as the partner keeps the heal', () => {
    const { w, a, p, foe } = duo();
    w.state.hp[a] = (w.state.maxHp[a] ?? 0) - 6;
    w.state.hp[p] = (w.state.maxHp[p] ?? 0) - 6;
    expect(mendTarget(w, a, true)).toBe(a);
    rider(w, a, foe, true);
    expect(hasStatus(w.state, a, StatusId.mending)).toBe(true);
    expect(hasStatus(w.state, p, StatusId.mending)).toBe(false);
  });

  it('flag on: a downed partner is never chosen', () => {
    const { w, a, p } = duo();
    w.state.hp[a] = (w.state.maxHp[a] ?? 0) - 1;
    w.state.hp[p] = 0;
    w.state.flags[p] = (w.state.flags[p] ?? 0) | EntityFlag.dead;
    expect(mendTarget(w, a, true)).toBe(a);
  });

  it('flag off: the hurt partner is ignored and the attacker mends (no behaviour change)', () => {
    const { w, a, p, foe } = duo();
    w.state.hp[a] = (w.state.maxHp[a] ?? 0) - 2;
    w.state.hp[p] = (w.state.maxHp[p] ?? 0) - 6;
    rider(w, a, foe, false);
    expect(hasStatus(w.state, a, StatusId.mending)).toBe(true);
    expect(hasStatus(w.state, p, StatusId.mending)).toBe(false);
  });

  it('PARTNER_MEND_PM is below 1000', () => {
    expect(PARTNER_MEND_PM).toBeLessThan(1000);
  });

  it('partner-target pulse heals the scaled amount', () => {
    const { w, a, p, foe } = duo();
    w.state.hp[a] = (w.state.maxHp[a] ?? 0) - 2;
    w.state.hp[p] = (w.state.maxHp[p] ?? 0) - 10;
    rider(w, a, foe, true);
    const before = w.state.hp[p] ?? 0;
    pulseAtFirstPeriod(w);
    expect((w.state.hp[p] ?? 0) - before).toBe(Math.trunc((spec.amount * PARTNER_MEND_PM) / 1000));
  });

  it('self-target pulse heals the full amount', () => {
    const { w, a, foe } = duo();
    w.state.hp[a] = (w.state.maxHp[a] ?? 0) - 10;
    rider(w, a, foe, false);
    const before = w.state.hp[a] ?? 0;
    pulseAtFirstPeriod(w);
    expect((w.state.hp[a] ?? 0) - before).toBe(spec.amount);
  });

  it('flag off: partner is not mended and the attacker pulse is unscaled', () => {
    const { w, a, p, foe } = duo();
    w.state.hp[a] = (w.state.maxHp[a] ?? 0) - 10;
    w.state.hp[p] = (w.state.maxHp[p] ?? 0) - 10;
    rider(w, a, foe, false);
    const pBefore = w.state.hp[p] ?? 0;
    const aBefore = w.state.hp[a] ?? 0;
    pulseAtFirstPeriod(w, 1000);
    expect(w.state.hp[p]).toBe(pBefore);
    expect((w.state.hp[a] ?? 0) - aBefore).toBe(spec.amount);
  });
});

/** Back-dates every held mending so its age is one period now, then runs the over-time system once (no other system runs). */
function pulseAtFirstPeriod(w: SimWorld, partnerPm: number = PARTNER_MEND_PM): void {
  const s = w.state;
  for (let id = 0; id < s.hp.length; id++) {
    const slot = statusSlot(s, id, StatusId.mending);
    if (slot >= 0) s.status[statusBase(id, slot) + StatusField.start] = now(s) - PERIOD;
  }
  overTimeSystem(w, undefined, new EventSink(now(s)), false, partnerPm);
}
