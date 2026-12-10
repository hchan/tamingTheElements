import { describe, expect, it } from 'vitest';
import { OT_VENOM_HEAL_PM, OtKind, SUPPORT_CAST_TICKS, SUPPORT_HEAL_COOLDOWN_TICKS, SUPPORT_HEAL_PM } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { SimEventKind, type EventSink, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ArcadeE } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { StatusId, statusSlot } from '../status';
import { applyOt } from './over-time';
import { skipIntro } from './round-testkit';
import { supportReadyAt } from './support';

const quiet = { emit: () => undefined } as unknown as EventSink;

/** Team 0 = `p1` heroes (id 0 active, id 1 benched partner), team 1 = one pax. */
function arcade(p1: string[], over = false): SimWorld {
  const setup: MatchSetup = {
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: over }, chapter: 1, difficulty: 1,
    p1: p1.map((c) => ({ character: characterId(c), xp: 1 })),
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  w.state.x[0] = 300; w.state.y[0] = 300; w.state.x[2] = 900; w.state.y[2] = 300;
  return w;
}

const pulses = (evs: readonly SimEvent[]): SimEvent[] => evs.filter((e) => e.kind === SimEventKind.otPulse && e.heal === 1);
const CAST = Cmd.elemental | Cmd.down;
const hurt = (w: SimWorld, id: number, hp: number, cap: number): void => { w.state.hp[id] = hp; w.state.restCap[id] = cap; };
const pm = (max: number, per: number): number => Math.trunc((max * per) / 1000);

describe('support slice B: bench heal', () => {
  it('heals the benched partner by SUPPORT_HEAL_PM of max HP, books pool and cast, and does not start the self ability', () => {
    const w = arcade(['sindarosa', 'cyclonius']);
    const s = w.state;
    const max = s.maxHp[1] ?? 0;
    const start = Math.trunc(max / 4);
    hurt(w, 1, start, max);
    const g = now(s);
    const evs = pulses(step(w, [CAST, 0]));
    expect(evs).toMatchObject([{ id: 1, source: 0, amount: pm(max, SUPPORT_HEAL_PM) }]);
    expect(s.hp[1]).toBe(start + pm(max, SUPPORT_HEAL_PM));
    expect(supportReadyAt(s, 0)).toBe(g + SUPPORT_HEAL_COOLDOWN_TICKS);
    expect(s.arcade[ArcadeE.supportCastUntil]).toBe(g + SUPPORT_CAST_TICKS);
    expect(s.arcade[ArcadeE.elemReadyAt]).toBe(0);
  });

  it('clamps to restCap, and refuses (nothing spent) when the partner is at restCap', () => {
    const w = arcade(['sindarosa', 'cyclonius']);
    hurt(w, 1, 100, 110);
    step(w, [CAST, 0]);
    expect(w.state.hp[1]).toBe(110);
    const w2 = arcade(['sindarosa', 'cyclonius']);
    hurt(w2, 1, 110, 110);
    expect(pulses(step(w2, [CAST, 0]))).toEqual([]);
    expect(supportReadyAt(w2.state, 0)).toBe(0);
  });

  it('mending pulses on the benched partner stop at restCap, not maxHp', () => {
    const w = arcade(['sindarosa', 'cyclonius'], true);
    const max = w.state.maxHp[1] ?? 0;
    const cap = Math.trunc(max / 2);
    hurt(w, 1, cap - 1, cap);
    expect(applyOt(w, quiet, 0, 1, OtKind.mending)).toBe(true);
    for (let i = 0; i < 300; i++) step(w, [0, 0]);
    expect(w.state.hp[1]).toBe(cap);
  });

  it('halves the heal above 70% of max HP', () => {
    const w = arcade(['sindarosa', 'cyclonius']);
    const max = w.state.maxHp[1] ?? 0;
    const hp = Math.trunc((max * 8) / 10);
    hurt(w, 1, hp, max);
    step(w, [CAST, 0]);
    expect(w.state.hp[1]).toBe(hp + pm(max, SUPPORT_HEAL_PM >> 1));
  });

  it('venom on the partner scales the heal by OT_VENOM_HEAL_PM', () => {
    const w = arcade(['sindarosa', 'cyclonius'], true);
    const max = w.state.maxHp[1] ?? 0;
    hurt(w, 1, Math.trunc(max / 4), max);
    expect(applyOt(w, quiet, 2, 1, OtKind.venom)).toBe(true);
    const evs = pulses(step(w, [CAST, 0]));
    expect(evs[0]?.amount).toBe(Math.trunc((max * SUPPORT_HEAL_PM * OT_VENOM_HEAL_PM) / 1_000_000));
  });

  it('the shared pool refuses a second heal; with withOverTime the partner gains mending', () => {
    const w = arcade(['sindarosa', 'cyclonius'], true);
    hurt(w, 1, 50, 5000);
    step(w, [CAST, 0]);
    expect(statusSlot(w.state, 1, StatusId.mending)).toBeGreaterThanOrEqual(0);
    for (let i = 0; i < 30; i++) step(w, [0, 0]);
    expect(pulses(step(w, [CAST, 0]))).toEqual([]);
  });

  it('1v1: down plus elemental is the plain self ability, no support pool', () => {
    const w = arcade(['sindarosa']);
    step(w, [CAST, 0]);
    expect(supportReadyAt(w.state, 0)).toBe(0);
    expect(w.state.arcade[ArcadeE.elemReadyAt]).toBeGreaterThan(0);
  });
});
