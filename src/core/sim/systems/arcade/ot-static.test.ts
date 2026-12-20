import { describe, expect, it } from 'vitest';
import { OT_DOT_FLOOR_HP, OT_RIDERS, OT_SPECS, OtEnd, OtKind, STATIC_ENABLED } from '../../../data/arcade';
import { ALL_ABILITIES } from '../../../data/abilities-all';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink, SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { step } from '../../step';
import { hasStatus, StatusField, StatusId, statusBase, statusSlot } from '../status';
import type { SimWorld } from '../../world';
import { applyArcadeHit } from './hit';
import { applyOt, cleanseOt, cleansableOt, otRiders, riderTable } from './over-time';
import { skipIntro } from './round-testkit';

const ATT = 0;
const VICTIM = 1;
const spec = OT_SPECS[OtKind.static];
if (spec === undefined) throw new Error('static spec');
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
const shock = (w: SimWorld): boolean => applyOt(w, new EventSink(now(w.state)), ATT, VICTIM, OtKind.static);
function run(w: SimWorld, n: number): SimEvent[] {
  const out: SimEvent[] = [];
  const end = now(w.state) + n;
  for (let i = 0; i < n + 200 && now(w.state) < end; i++) out.push(...step(w, [0, 0]));
  return out;
}
const dmg = (evs: readonly SimEvent[]): number =>
  evs.filter((e) => e.kind === SimEventKind.otPulse && e['status'] === StatusId.static).reduce((a, e) => a + Number(e['amount']), 0);

describe('static kind (air DoT)', () => {
  it('is status 22, 1 damage per 30 ticks for 40, refresh not stack', () => {
    expect(StatusId.static).toBe(22);
    expect(spec).toMatchObject({ periodTicks: 30, durationTicks: 40, amount: 1, maxStacks: 1, heal: false });
    expect(OT_RIDERS.some((r) => r.slug === 'static-mote' && r.kind === OtKind.static)).toBe(true);
  });

  it('ticks every period, then expires', () => {
    const w = duel(true);
    const hp = w.state.hp[VICTIM] ?? 0;
    expect(shock(w)).toBe(true);
    const evs = run(w, spec.durationTicks + 2);
    expect(dmg(evs)).toBe(spec.amount * Math.floor(spec.durationTicks / spec.periodTicks));
    expect(w.state.hp[VICTIM]).toBe(hp - dmg(evs));
    expect(hasStatus(w.state, VICTIM, StatusId.static)).toBe(false);
  });

  it('refresh extends the end and never stacks', () => {
    const w = duel(true);
    shock(w);
    run(w, 30);
    const b = statusBase(VICTIM, statusSlot(w.state, VICTIM, StatusId.static));
    const before = w.state.status[b + StatusField.expire] ?? 0;
    for (let i = 0; i < 5; i++) shock(w);
    expect(w.state.status[b + StatusField.mag]).toBe(1);
    expect(w.state.status[b + StatusField.expire]).toBe(now(w.state) + spec.durationTicks);
    expect(w.state.status[b + StatusField.expire]).toBeGreaterThan(before);
  });

  it('never takes a hero below the 1 HP floor', () => {
    const w = duel(true);
    w.state.hp[VICTIM] = OT_DOT_FLOOR_HP + 1;
    shock(w);
    run(w, spec.durationTicks + 2);
    expect(w.state.hp[VICTIM]).toBe(OT_DOT_FLOOR_HP);
  });

  it('cleanse removes static with otEnded cleansed', () => {
    const w = duel(true);
    shock(w);
    expect(cleansableOt(w.state, VICTIM)).toBe(1);
    const sk = new EventSink(now(w.state));
    expect(cleanseOt(w, sk, VICTIM)).toBe(1);
    expect(hasStatus(w.state, VICTIM, StatusId.static)).toBe(false);
    expect([...sk.events]).toMatchObject([{ kind: SimEventKind.otEnded, status: StatusId.static, reason: OtEnd.cleansed }]);
  });

  it('flag off: nothing is written', () => {
    const w = duel(false);
    expect(shock(w)).toBe(false);
    expect(hasStatus(w.state, VICTIM, StatusId.static)).toBe(false);
  });
});

describe('static rider switch', () => {
  it('STATIC_ENABLED is on (SIM_VERSION 170): a landed static-mote through the real hit path shocks', () => {
    expect(STATIC_ENABLED).toBe(true);
    const w = duel(true);
    applyArcadeHit(w, new EventSink(now(w.state)), ATT, ATT, VICTIM, 10, def('static-mote'), 0);
    expect(hasStatus(w.state, VICTIM, StatusId.static)).toBe(true);
  });

  it('riderTable drops only static rows unless staticOn', () => {
    expect(riderTable(true, true)).toContainEqual([def('static-mote'), OtKind.static]);
    expect(riderTable(true, false).some(([, k]) => k === OtKind.static)).toBe(false);
    expect(riderTable(true, false).length).toBe(riderTable(true, true).length - 1);
  });

  it('flag ON (table injected into otRiders): a landed static-mote shot applies static; other shots do not', () => {
    const on = riderTable(false, true);
    const w = duel(true);
    otRiders(w, new EventSink(now(w.state)), ATT, VICTIM, def('static-mote'), on);
    expect(hasStatus(w.state, VICTIM, StatusId.static)).toBe(true);
    const v = duel(true);
    otRiders(v, new EventSink(now(v.state)), ATT, VICTIM, def('skitter'), on);
    expect(hasStatus(v.state, VICTIM, StatusId.static)).toBe(false);
  });
});
