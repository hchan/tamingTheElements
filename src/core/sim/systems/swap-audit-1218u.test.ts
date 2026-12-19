import { describe, expect, it } from 'vitest';
import { TAG_COOLDOWN_TICKS } from '../../data/arcade';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { now } from '../clock';
import { EventSink, SimEventKind } from '../events';
import { createMatch, P1_START_X, P2_START_X, START_Y, type MatchSetup } from '../match';
import { EntityFlag, TEAM_STRIDE, TeamField } from '../state';
import type { SimWorld } from '../world';
import { nextAliveTeammate, partnerId, performSwap, SWAP_COOLDOWN_TICKS, tagTargets, teamMembers } from './swap';

function world(arcade: boolean): SimWorld {
  const setup: MatchSetup = {
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
    p1: ['pax', 'echo', 'lavax'].map((c) => ({ character: characterId(c), xp: 1 })),
    p2: ['lavax', 'pax', 'echo'].map((c) => ({ character: characterId(c), xp: 1 })),
  };
  return createMatch(setup);
}

const kill = (w: SimWorld, id: number): void => {
  w.state.flags[id] = (w.state.flags[id] ?? 0) | EntityFlag.dead;
};

describe('swap audit 1218u', () => {
  it('classic performSwap: halves the rest gap, benches the leaver, places the entrant at the team start, books the cooldown', () => {
    for (const team of [0, 1]) {
      const w = world(false);
      const s = w.state;
      const [from, to] = [team * 3, team * 3 + 1] as const;
      s.hp[from] = 100;
      s.restCap[from] = 500;
      s.flags[to] = (s.flags[to] ?? 0) | EntityFlag.benched;
      s.x[from] = 777;
      s.y[from] = 333;
      const sink = new EventSink(0);
      performSwap(w, sink, team, from, to);
      expect(s.restCap[from]).toBe(300);
      expect((s.flags[from] ?? 0) & EntityFlag.benched).toBe(EntityFlag.benched);
      expect((s.flags[to] ?? 0) & EntityFlag.benched).toBe(0);
      expect(s.x[to]).toBe(team === 0 ? P1_START_X : P2_START_X);
      expect(s.y[to]).toBe(START_Y);
      expect(s.px[to]).toBe(s.x[to]);
      expect(s.py[to]).toBe(s.y[to]);
      expect(s.teams[team * TEAM_STRIDE + TeamField.activeSlot]).toBe(1);
      expect(s.teams[team * TEAM_STRIDE + TeamField.swapCooldownUntil]).toBe(now(s) + SWAP_COOLDOWN_TICKS);
      const ev = [...sink.events].filter((e) => e.kind === SimEventKind.swapped);
      expect(ev).toHaveLength(1);
      expect(ev[0]).toMatchObject({ from, to, team });
    }
    expect(SWAP_COOLDOWN_TICKS).toBe(250);
  });

  it('arcade performSwap enters at the outgoing hero position with the tag cooldown', () => {
    const w = world(true);
    const s = w.state;
    s.x[0] = 640;
    s.y[0] = 410;
    performSwap(w, new EventSink(0), 0, 0, 1, false);
    expect(s.px[1]).toBe(s.x[1]);
    const dx = Math.abs((s.x[1] ?? 0) - 640);
    const dy = Math.abs((s.y[1] ?? 0) - 410);
    expect(dx).toBeLessThan(200);
    expect(dy).toBeLessThan(200);
    expect(s.x[1]).not.toBe(P1_START_X);
    expect(s.teams[TeamField.swapCooldownUntil]).toBe(now(s) + TAG_COOLDOWN_TICKS);
    expect(TAG_COOLDOWN_TICKS).not.toBe(SWAP_COOLDOWN_TICKS);
  });

  it('teamMembers, nextAliveTeammate, tagTargets and partnerId follow roster order and skip the dead', () => {
    const w = world(false);
    expect(teamMembers(w, 0)).toEqual([0, 1, 2]);
    expect(teamMembers(w, 1)).toEqual([3, 4, 5]);
    expect(nextAliveTeammate(w, 0, 0)).toBe(1);
    expect(nextAliveTeammate(w, 0, 1)).toBe(0);
    expect(tagTargets(w, 1, 4)).toEqual([3, 5]);
    expect(partnerId(w, 0)).toBe(1);
    kill(w, 1);
    expect(nextAliveTeammate(w, 0, 0)).toBe(2);
    expect(tagTargets(w, 0, 0)).toEqual([2]);
    expect(partnerId(w, 0)).toBe(2);
    kill(w, 2);
    expect(nextAliveTeammate(w, 0, 0)).toBe(-1);
    expect(tagTargets(w, 0, 0)).toEqual([]);
    expect(partnerId(w, 0)).toBe(-1);
  });

  it('partnerId is -1 once the whole team is down', () => {
    const w = world(false);
    for (const id of [0, 1, 2]) kill(w, id);
    expect(teamMembers(w, 0)).toEqual([0, 1, 2]);
    expect(partnerId(w, 0)).toBe(-1);
    expect(partnerId(w, 1)).toBe(4);
  });
});
