import { describe, expect, it } from 'vitest';
import { SUPPORT_CAST_TICKS, SUPPORT_HEAL_COOLDOWN_TICKS, SUPPORT_HEAL_PM } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { createMatch } from '../../match';
import { ArcadeE } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { StatusId, applyTimedStatus } from '../status';
import { benchHealAmount, isBenchHealChord } from './bench-heal';
import { skipIntro } from './round-testkit';
import { supportReadyAt } from './support';

function arcade(p1: string[], cc = false): SimWorld {
  const w = skipIntro(createMatch({
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withCrowdControl: cc }, chapter: 1, difficulty: 1,
    p1: p1.map((c) => ({ character: characterId(c), xp: 1 })),
    p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  w.state.x[0] = 300; w.state.y[0] = 300; w.state.x[2] = 900; w.state.y[2] = 300;
  return w;
}

const CAST = Cmd.elemental | Cmd.down;
const heals = (evs: readonly SimEvent[]): SimEvent[] => evs.filter((e) => e.kind === SimEventKind.otPulse && e.heal === 1);
const hurt = (w: SimWorld, hp: number, cap: number): void => { w.state.hp[1] = hp; w.state.restCap[1] = cap; };
const TEAM = ['sindarosa', 'cyclonius'];

describe('benchHeal audit (idea -1218ba)', () => {
  it('benchHealAmount halves strictly above 70% of max HP, clamps to restCap and never goes negative', () => {
    const w = arcade(TEAM);
    w.state.maxHp[1] = 1000;
    hurt(w, 700, 1000);
    expect(benchHealAmount(w, 1)).toBe(SUPPORT_HEAL_PM);
    hurt(w, 701, 1000);
    expect(benchHealAmount(w, 1)).toBe(SUPPORT_HEAL_PM >> 1);
    hurt(w, 1200, 1000);
    expect(benchHealAmount(w, 1)).toBe(0);
    hurt(w, 100, 150);
    expect(benchHealAmount(w, 1)).toBe(50);
  });

  it('the chord needs down held and a living partner; plain elemental keeps the self ability', () => {
    const w = arcade(TEAM);
    expect(isBenchHealChord(w, 0)).toBe(false);
    hurt(w, 100, 5000);
    const evs = step(w, [Cmd.elemental, 0]);
    expect(heals(evs)).toEqual([]);
    expect(w.state.hp[1]).toBe(100);
    expect(supportReadyAt(w.state, 0)).toBe(0);
    expect(w.state.arcade[ArcadeE.elemReadyAt]).toBeGreaterThan(0);
    step(w, [Cmd.down, 0]);
    expect(isBenchHealChord(w, 0)).toBe(true);
  });

  it('is refused untouched while the caster is silenced or mid support cast', () => {
    const w = arcade(TEAM, true);
    hurt(w, 100, 5000);
    expect(applyTimedStatus(w, 0, StatusId.silenced, 2, 200, 0)).toBe(true);
    expect(heals(step(w, [CAST, 0]))).toEqual([]);
    expect(w.state.hp[1]).toBe(100);
    expect(supportReadyAt(w.state, 0)).toBe(0);
    const v = arcade(TEAM);
    hurt(v, 100, 5000);
    v.state.arcade[ArcadeE.supportCastUntil] = now(v.state) + 5;
    expect(heals(step(v, [CAST, 0]))).toEqual([]);
    expect(v.state.hp[1]).toBe(100);
  });

  it('emits the heal pulse with exact fields and rearms exactly when the support pool is ready', () => {
    const w = arcade(TEAM);
    const s = w.state;
    hurt(w, 100, 5000);
    const g = now(s);
    const want = Math.trunc(((s.maxHp[1] ?? 0) * SUPPORT_HEAL_PM) / 1000);
    const first = heals(step(w, [CAST, 0]));
    expect(first).toMatchObject([{ id: 1, source: 0, status: StatusId.mending, amount: want, heal: 1 }]);
    expect(s.hp[1]).toBe(100 + want);
    expect(s.arcade[ArcadeE.supportCastUntil]).toBe(g + SUPPORT_CAST_TICKS);
    while (now(s) < g + SUPPORT_HEAL_COOLDOWN_TICKS - 1) step(w, [0, 0]);
    hurt(w, 100, 5000);
    expect(heals(step(w, [CAST, 0]))).toEqual([]);
    expect(now(s)).toBe(g + SUPPORT_HEAL_COOLDOWN_TICKS);
    expect(heals(step(w, [CAST, 0]))).toMatchObject([{ id: 1, amount: want }]);
  });
});
