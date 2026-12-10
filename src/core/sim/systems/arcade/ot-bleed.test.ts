import { describe, expect, it } from 'vitest';
import { OT_DOT_FLOOR_HP, OT_RIDERS, OT_SPECS, OtEnd, OtKind } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink, SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { step } from '../../step';
import { hasStatus, StatusField, StatusId, statusBase, statusSlot } from '../status';
import type { SimWorld } from '../../world';
import { ALL_ABILITIES } from '../../../data/abilities-all';
import { applyOt, cleanseOt, cleansableOt, riderTable } from './over-time';
import { skipIntro } from './round-testkit';

const VICTIM = 1;
const spec = OT_SPECS[OtKind.bleed];
if (spec === undefined) throw new Error('bleed spec');

function duel(on: boolean): SimWorld {
  const setup: MatchSetup = {
    simVersion: 75, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: on }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('rokcore'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  w.state.x[0] = 300; w.state.x[1] = 900; w.state.y[0] = 300; w.state.y[1] = 300;
  return w;
}
const bleed = (w: SimWorld): boolean => applyOt(w, new EventSink(now(w.state)), 0, VICTIM, OtKind.bleed);
const mag = (w: SimWorld): number => w.state.status[statusBase(VICTIM, statusSlot(w.state, VICTIM, StatusId.bleed)) + StatusField.mag] ?? 0;
function run(w: SimWorld, n: number): SimEvent[] {
  const out: SimEvent[] = [];
  const end = now(w.state) + n;
  for (let i = 0; i < n + 200 && now(w.state) < end; i++) out.push(...step(w, [0, 0]));
  return out;
}
const dmg = (evs: readonly SimEvent[]): number =>
  evs.filter((e) => e.kind === SimEventKind.otPulse && e['status'] === StatusId.bleed).reduce((a, e) => a + Number(e['amount']), 0);

describe('bleed kind (earth DoT)', () => {
  it('is status 21 and the rock-pellet rider row exists (dark by default)', () => {
    expect(StatusId.bleed).toBe(21);
    expect(OT_RIDERS.some((r) => r.slug === 'rock-pellet' && r.kind === OtKind.bleed)).toBe(true);
  });

  it('flag on: ticks every period, then expires', () => {
    const w = duel(true);
    const hp = w.state.hp[VICTIM] ?? 0;
    expect(bleed(w)).toBe(true);
    const evs = run(w, spec.durationTicks + 2);
    expect(dmg(evs)).toBe(spec.amount * (spec.durationTicks / spec.periodTicks));
    expect(w.state.hp[VICTIM]).toBe(hp - dmg(evs));
    expect(hasStatus(w.state, VICTIM, StatusId.bleed)).toBe(false);
  });

  it('milder tuning: 50-tick duration (2 pulses per stack), still dark by default', () => {
    expect(spec.durationTicks).toBe(50);
    expect(spec.durationTicks / spec.periodTicks).toBe(2);
    expect(riderTable(false, false, false).some(([, k]) => k === OtKind.bleed)).toBe(false);
  });

  it('refresh stacks up to the cap and no further', () => {
    const w = duel(true);
    for (let i = 0; i < spec.maxStacks + 4; i++) bleed(w);
    expect(mag(w)).toBe(spec.maxStacks);
  });

  it('never takes a hero below the 1 HP floor', () => {
    const w = duel(true);
    w.state.hp[VICTIM] = OT_DOT_FLOOR_HP + 1;
    bleed(w);
    run(w, spec.durationTicks + 2);
    expect(w.state.hp[VICTIM]).toBe(OT_DOT_FLOOR_HP);
  });

  it('cleanse removes bleed (cleansable) with otEnded cleansed', () => {
    const w = duel(true);
    bleed(w);
    expect(cleansableOt(w.state, VICTIM)).toBe(1);
    const sk = new EventSink(now(w.state));
    expect(cleanseOt(w, sk, VICTIM)).toBe(1);
    expect(hasStatus(w.state, VICTIM, StatusId.bleed)).toBe(false);
    expect([...sk.events]).toMatchObject([{ kind: SimEventKind.otEnded, status: StatusId.bleed, reason: OtEnd.cleansed }]);
  });

  it('flag off: nothing is written', () => {
    const w = duel(false);
    expect(bleed(w)).toBe(false);
    expect(hasStatus(w.state, VICTIM, StatusId.bleed)).toBe(false);
  });
});

describe('bleed rider switch', () => {
  it('riderTable(true) maps rock-pellet to bleed, riderTable(false) drops only that', () => {
    const def = ALL_ABILITIES.findIndex((d) => d.id === 'rock-pellet');
    expect(riderTable(true)).toContainEqual([def, OtKind.bleed]);
    expect(riderTable(false).some(([, k]) => k === OtKind.bleed)).toBe(false);
    expect(riderTable(false).length).toBe(riderTable(true).length - 1);
  });
});
