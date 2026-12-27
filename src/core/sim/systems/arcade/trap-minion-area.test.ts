import { describe, expect, it } from 'vitest';
import { CHARGE_DAMAGE, ChargeEnd, TrapKind, TrapReason } from '../../../data/arcade';
import { MINION_HP, MINIONS_ENABLED } from '../../../data/arcade-minions';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { EventSink, SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_WORLD_BASE, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';
import { minionAreaHit } from './trap-minion-area';

const T = (f: number, slot = 0): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;

/** A stepped arcade duel (pax vs pax, p1 at (300, 300), p2 far right) with one hand-placed armed minion of `team` (owner = the team's hero) at (`x`, 300). */
function duelWithMinion(team: number, x: number): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('pax'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  const s = w.state;
  s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
  s.x[1] = 1200; s.y[1] = 300; s.dir[1] = 4;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.arcade[T(TrapF.kind)] = TrapKind.minion;
  s.arcade[T(TrapF.team)] = team;
  s.arcade[T(TrapF.owner)] = team;
  s.arcade[T(TrapF.x)] = x;
  s.arcade[T(TrapF.y)] = 300;
  s.arcade[T(TrapF.armAt)] = -MINION_HP;
  s.arcade[T(TrapF.endAt)] = now(s) + 300;
  return w;
}

describe('minion area hit (kind 6)', () => {
  it('is live by default (SIM_VERSION 184)', () => {
    expect(MINIONS_ENABLED).toBe(true);
  });

  it('an area overlapping a foe minion takes its damage off the hp', () => {
    const w = duelWithMinion(1, 500);
    expect(minionAreaHit(w.state, new EventSink(now(w.state)), 0, 480, 280, 100, 100, 7)).toBe(true);
    expect(w.state.arcade[T(TrapF.armAt)]).toBe(-(MINION_HP - 7));
  });

  it('kills it broken at 0 hp', () => {
    const w = duelWithMinion(1, 500);
    const sink = new EventSink(now(w.state));
    expect(minionAreaHit(w.state, sink, 0, 480, 280, 100, 100, MINION_HP)).toBe(true);
    expect(w.state.arcade[T(TrapF.kind)]).toBe(0);
    expect(sink.events.some((e) => e.kind === SimEventKind.trapTriggered && e['reason'] === TrapReason.broken)).toBe(true);
  });

  it('own minions and minions outside the area are not hit', () => {
    const own = duelWithMinion(0, 500);
    expect(minionAreaHit(own.state, new EventSink(now(own.state)), 0, 480, 280, 100, 100, 7)).toBe(false);
    expect(own.state.arcade[T(TrapF.armAt)]).toBe(-MINION_HP);
    const far = duelWithMinion(1, 900);
    expect(minionAreaHit(far.state, new EventSink(now(far.state)), 0, 480, 280, 100, 100, 7)).toBe(false);
    expect(far.state.arcade[T(TrapF.armAt)]).toBe(-MINION_HP);
  });

  it('with no minion planted nothing changes', () => {
    const w = duelWithMinion(1, 500);
    w.state.arcade.fill(0, T(0), T(TRAP_STRIDE));
    const before = Array.from(w.state.arcade);
    expect(minionAreaHit(w.state, new EventSink(now(w.state)), 0, 0, 0, 5000, 5000, 7)).toBe(false);
    expect(Array.from(w.state.arcade)).toEqual(before);
  });
});

describe('charge arrival on a minion (kind 6)', () => {
  const run = (team: number): { w: SimWorld; evs: SimEvent[] } => {
    const w = duelWithMinion(team, 560);
    let evs: SimEvent[] = [...step(w, [Cmd.charge, 0])];
    for (let t = 0; t < 14; t++) evs = evs.concat(step(w, [0, 0]));
    return { w, evs };
  };

  it('a charge reaching a foe minion hurts it and ends as arrived', () => {
    const { w, evs } = run(1);
    expect(w.state.arcade[T(TrapF.armAt)]).toBe(-(MINION_HP - CHARGE_DAMAGE));
    expect(evs.filter((e) => e.kind === SimEventKind.chargeEnded)).toMatchObject([{ reason: ChargeEnd.arrived }]);
  });

  it("the charger's own minion is not hit and does not stop the charge", () => {
    const { w, evs } = run(0);
    expect(w.state.arcade[T(TrapF.armAt)]).toBe(-MINION_HP);
    expect(evs.filter((e) => e.kind === SimEventKind.chargeEnded)).toMatchObject([{ reason: ChargeEnd.expired }]);
  });
});
