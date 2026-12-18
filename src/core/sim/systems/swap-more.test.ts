import { describe, expect, it } from 'vitest';
import { METER_BAR } from '../../data/arcade';
import { COUNTER_SWAP_COST } from '../../data/arcade-counter-swap';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { now } from '../clock';
import { Cmd, NO_COMMAND } from '../commands';
import { EventSink, SimEventKind } from '../events';
import { createMatch, type MatchSetup, P1_START_X, P2_START_X, START_Y } from '../match';
import {
  ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ArcadeE, ArcadeT, ASSIST_T, ASSIST_TEAM_BASE, AssistPhase, AssistT, EntityFlag,
  TEAM_STRIDE, TeamField,
} from '../state';
import type { SimWorld } from '../world';
import { meterOf } from './arcade/meter';
import { skipIntro } from './arcade/round-testkit';
import { nextAliveTeammate, partnerId, performSwap, SWAP_COOLDOWN_TICKS, SwapBlock, swapAllowed, swapSystem } from './swap';

const ch = (c: string) => ({ character: characterId(c), xp: 1 });

function classic(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 1, seed: 7, flags: DEFAULT_SIM_FLAGS, chapter: 1, difficulty: 1,
    p1: [ch('pax'), ch('lavax'), ch('pax')], p2: [ch('pax'), ch('pax')],
  };
  return createMatch(setup);
}

function arcade(p1: string[], extra: Partial<typeof DEFAULT_SIM_FLAGS> = {}): SimWorld {
  const setup: MatchSetup = {
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, ...extra }, chapter: 1, difficulty: 1,
    p1: p1.map(ch), p2: ['pax', 'curomo'].map(ch),
  };
  return skipIntro(createMatch(setup));
}

const die = (w: SimWorld, id: number): void => {
  w.state.flags[id] = (w.state.flags[id] ?? 0) | EntityFlag.dead;
};
const isBenched = (w: SimWorld, id: number): boolean => ((w.state.flags[id] ?? 0) & EntityFlag.benched) !== 0;

describe('swap more: mutation-killing assertions', () => {
  it('the swap cooldown is 250 ticks and is booked from the swap tick', () => {
    expect(SWAP_COOLDOWN_TICKS).toBe(250);
    const w = classic();
    performSwap(w, new EventSink(0), 0, 0, 1);
    expect(w.state.teams[TeamField.swapCooldownUntil]).toBe(now(w.state) + 250);
  });

  it('a classic swap puts the incoming hero at its own team start, per team', () => {
    const w = classic();
    const s = w.state;
    s.x[1] = 5; s.y[1] = 6; s.x[4] = 7; s.y[4] = 8;
    performSwap(w, new EventSink(0), 0, 0, 1);
    performSwap(w, new EventSink(0), 1, 3, 4);
    expect([s.x[1], s.y[1], s.px[1], s.py[1]]).toEqual([P1_START_X, START_Y, P1_START_X, START_Y]);
    expect([s.x[4], s.y[4], s.px[4], s.py[4]]).toEqual([P2_START_X, START_Y, P2_START_X, START_Y]);
    expect(s.teams[TEAM_STRIDE + TeamField.activeSlot]).toBe(1);
  });

  it('the swapped event names the outgoing hero, the incoming hero and the team', () => {
    const w = classic();
    const sink = new EventSink(0);
    performSwap(w, sink, 1, 3, 4);
    const e = sink.events.find((x) => x.kind === SimEventKind.swapped);
    expect(e).toMatchObject({ sourceId: 4, from: 3, to: 4, team: 1 });
  });

  it('swapSystem returns a bit per team that tagged', () => {
    const w = classic();
    expect(swapSystem(w, [NO_COMMAND, Cmd.swap1], new EventSink(0))).toBe(2);
    const w2 = classic();
    expect(swapSystem(w2, [Cmd.swap1, Cmd.swap1], new EventSink(0))).toBe(3);
    const w3 = classic();
    expect(swapSystem(w3, [Cmd.swap1, NO_COMMAND], new EventSink(0))).toBe(1);
    expect(swapSystem(w3, [NO_COMMAND, NO_COMMAND], new EventSink(0))).toBe(0);
  });

  it('nextAliveTeammate skips the hero itself and dead teammates', () => {
    const w = classic();
    expect(nextAliveTeammate(w, 0, 0)).toBe(1);
    expect(nextAliveTeammate(w, 0, 1)).toBe(0);
    die(w, 0);
    expect(nextAliveTeammate(w, 0, 1)).toBe(2);
    die(w, 2);
    expect(nextAliveTeammate(w, 0, 1)).toBe(-1);
  });

  it('partnerId is the first living bench hero, else -1', () => {
    const w = classic();
    expect(partnerId(w, 0)).toBe(1);
    die(w, 1);
    die(w, 2);
    expect(partnerId(w, 0)).toBe(-1);
    expect(partnerId(w, 1)).toBe(4);
    die(w, 3);
    die(w, 4);
    expect(partnerId(w, 1)).toBe(-1);
  });

  it('assisting bit shows while an assist call of that team runs, and only that team', () => {
    const w = arcade(['sindarosa', 'cyclonius'], { yAssist: true });
    const s = w.state;
    expect(swapAllowed(w, 0) & SwapBlock.assisting).toBe(0);
    s.assist[ASSIST_TEAM_BASE + 0 * ASSIST_T + AssistT.phase] = AssistPhase.entering;
    expect(swapAllowed(w, 0) & SwapBlock.assisting).toBe(SwapBlock.assisting);
    expect(swapAllowed(w, 1) & SwapBlock.assisting).toBe(0);
    s.assist[ASSIST_TEAM_BASE + 0 * ASSIST_T + AssistT.phase] = AssistPhase.staying;
    expect(swapAllowed(w, 0) & SwapBlock.assisting).toBe(SwapBlock.assisting);
  });

  describe('arcade tag entrance between different sized bodies', () => {
    /** hyalia is 100x160, rokcore (size 200) is 160x160: the widths differ, the heights do not. */
    it('re-centres on the outgoing hero when only the width differs (rokcore in for hyalia)', () => {
      const w = arcade(['hyalia', 'rokcore']);
      const s = w.state;
      s.x[0] = 500; s.y[0] = 300;
      performSwap(w, new EventSink(now(s)), 0, 0, 1);
      expect([s.x[1], s.y[1]]).toEqual([470, 300]);
    });

    it('re-centres by half the size difference the other way (hyalia in for rokcore)', () => {
      const w = arcade(['rokcore', 'hyalia']);
      const s = w.state;
      s.x[0] = 500; s.y[0] = 300;
      performSwap(w, new EventSink(now(s)), 0, 0, 1);
      expect([s.x[1], s.y[1]]).toEqual([530, 300]);
    });

    it('keeps the incoming hero inside the arena on every edge', () => {
      const w = arcade(['hyalia', 'rokcore']);
      const s = w.state;
      const a = w.arena;
      s.x[0] = a.x + 5; s.y[0] = a.y + a.h - 100;
      performSwap(w, new EventSink(now(s)), 0, 0, 1);
      expect(s.x[1]).toBe(a.x);
      expect(s.y[1]).toBe(a.y + a.h - 160);
      const w2 = arcade(['hyalia', 'rokcore']);
      const s2 = w2.state;
      s2.x[0] = a.x + a.w - 10; s2.y[0] = a.y - 40;
      performSwap(w2, new EventSink(now(s2)), 0, 0, 1);
      expect(s2.x[1]).toBe(a.x + a.w - 160);
      expect(s2.y[1]).toBe(a.y);
    });

    it('same-sized partners enter exactly on the outgoing position', () => {
      const w = arcade(['sindarosa', 'cyclonius']);
      const s = w.state;
      s.x[0] = 333; s.y[0] = 222;
      performSwap(w, new EventSink(now(s)), 0, 0, 1);
      expect([s.x[1], s.y[1]]).toEqual([333, 222]);
    });
  });

  describe('counter swap (flag argument on)', () => {
    function blocked(bars: number, p1 = ['sindarosa', 'cyclonius']): SimWorld {
      const w = arcade(p1);
      const s = w.state;
      s.arcade[0 * ARCADE_E + ArcadeE.blockUntil] = now(s) + 30;
      s.arcade[ARCADE_TEAM_BASE + 0 * ARCADE_T + ArcadeT.meter] = bars * METER_BAR;
      return w;
    }

    it('spends exactly the counter-swap cost and ends the block', () => {
      const w = blocked(3);
      const before = meterOf(w.state, 0);
      swapSystem(w, [Cmd.swap1, 0], new EventSink(now(w.state)), true);
      expect(isBenched(w, 0)).toBe(true);
      expect(w.state.arcade[0 * ARCADE_E + ArcadeE.blockUntil]).toBe(0);
      // The cost leaves the meter; the partner's entrance cast may earn a little back, never the whole cost.
      expect(meterOf(w.state, 0)).toBeLessThan(before - COUNTER_SWAP_COST + METER_BAR);
      expect(meterOf(w.state, 0)).toBeGreaterThanOrEqual(before - COUNTER_SWAP_COST);
    });

    it('a tag exactly when the cooldown runs out is allowed', () => {
      const w = blocked(2);
      w.state.teams[TeamField.swapCooldownUntil] = now(w.state);
      expect(swapAllowed(w, 0, 0, true)).toBe(0);
      w.state.teams[TeamField.swapCooldownUntil] = now(w.state) + 1;
      expect(swapAllowed(w, 0, 0, true) & SwapBlock.busy).toBe(SwapBlock.busy);
    });

    it('is judged for the pressed slot: a dead slot-1 target stays busy even with a living slot-0 partner', () => {
      const w = blocked(3, ['sindarosa', 'cyclonius', 'pax']);
      die(w, 2);
      expect(swapAllowed(w, 0, 0, true)).toBe(0);
      const bits = swapAllowed(w, 0, 1, true);
      expect(bits & SwapBlock.busy).toBe(SwapBlock.busy);
      expect(bits & SwapBlock.noTarget).toBe(SwapBlock.noTarget);
    });

    it('with no slot given (-1) any living bench hero is enough', () => {
      const w = blocked(2);
      expect(swapAllowed(w, 0, -1, true)).toBe(0);
    });
  });
});
