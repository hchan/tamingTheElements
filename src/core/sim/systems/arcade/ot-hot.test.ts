import { describe, expect, it } from 'vitest';
import { HOT_ENABLED, OT_RIDERS, OT_SPECS, OtKind } from '../../../data/arcade';
import { ALL_ABILITIES } from '../../../data/abilities-all';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink, SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { step } from '../../step';
import { hasStatus, StatusId } from '../status';
import type { SimWorld } from '../../world';
import { applyArcadeHit } from './hit';
import { otRiders, riderTable } from './over-time';
import { skipIntro } from './round-testkit';

const ATT = 0;
const VICTIM = 1;
const spec = OT_SPECS[OtKind.mending];
if (spec === undefined) throw new Error('mending spec');
const def = (slug: string): number => ALL_ABILITIES.findIndex((d) => d.id === slug);

function duel(on: boolean): SimWorld {
  const setup: MatchSetup = {
    simVersion: 75, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: on }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('zephra'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  w.state.x[0] = 300; w.state.x[1] = 900; w.state.y[0] = 300; w.state.y[1] = 300;
  return w;
}
function run(w: SimWorld, n: number): SimEvent[] {
  const out: SimEvent[] = [];
  const end = now(w.state) + n;
  for (let i = 0; i < n + 200 && now(w.state) < end; i++) out.push(...step(w, [0, 0]));
  return out;
}

describe('mending rider (HoT, live)', () => {
  it('steal-health is a mending row of OT_RIDERS', () => {
    expect(OT_RIDERS).toContainEqual({ slug: 'steal-health', kind: OtKind.mending });
    expect(spec.heal).toBe(true);
  });

  it('riderTable drops only mending rows unless hotOn', () => {
    expect(riderTable(false, false, true)).toContainEqual([def('steal-health'), OtKind.mending]);
    expect(riderTable(true, true, false).some(([, k]) => k === OtKind.mending)).toBe(false);
    expect(riderTable(true, true, false).length).toBe(riderTable(true, true, true).length - 1);
  });

  it('flag ON (table injected): a landed steal-health leaves mending on the attacker, which heals it up to maxHp', () => {
    const on = riderTable(false, false, true);
    const w = duel(true);
    const max = w.state.maxHp[ATT] ?? 0;
    w.state.hp[ATT] = max - 3;
    otRiders(w, new EventSink(now(w.state)), ATT, VICTIM, def('steal-health'), on);
    expect(hasStatus(w.state, ATT, StatusId.mending)).toBe(true);
    expect(hasStatus(w.state, VICTIM, StatusId.mending)).toBe(false);
    const evs = run(w, spec.durationTicks + 2);
    const healed = evs.filter((e) => e.kind === SimEventKind.otPulse && e['status'] === StatusId.mending).reduce((a, e) => a + Number(e['amount']), 0);
    expect(healed).toBe(3);
    expect(w.state.hp[ATT]).toBe(max);
    const v = duel(true);
    otRiders(v, new EventSink(now(v.state)), ATT, VICTIM, def('skitter'), on);
    expect(hasStatus(v.state, ATT, StatusId.mending)).toBe(false);
  });

  it('HOT_ENABLED is true and a landed steal-health through the real hit path leaves mending on the attacker only', () => {
    expect(HOT_ENABLED).toBe(true);
    const w = duel(true);
    w.state.hp[ATT] = (w.state.maxHp[ATT] ?? 0) - 3;
    applyArcadeHit(w, new EventSink(now(w.state)), ATT, ATT, VICTIM, 10, def('steal-health'), 0);
    expect(hasStatus(w.state, ATT, StatusId.mending)).toBe(true);
    expect(hasStatus(w.state, VICTIM, StatusId.mending)).toBe(false);
  });
});
