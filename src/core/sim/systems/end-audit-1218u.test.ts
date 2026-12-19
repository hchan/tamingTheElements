import { describe, expect, it } from 'vitest';
import { RoundPhase, ROUNDS_TO_WIN } from '../../data/arcade';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { EventSink, SimEventKind } from '../events';
import { createMatch, type MatchSetup } from '../match';
import { ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, ArcadeW, EntityFlag, World as W } from '../state';
import type { SimWorld } from '../world';
import { capturedIds, capturedRosterIndices, endSystem, hasEnded, matchWinner, survivorsOf, WORLD_ENDED_BIT } from './end';

function setup(arcade: boolean): MatchSetup {
  return {
    simVersion: 1, seed: 1, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
    p1: ['pax', 'echo', 'lavax'].map((c) => ({ character: characterId(c), xp: 1 })),
    p2: ['lavax', 'pax', 'echo'].map((c) => ({ character: characterId(c), xp: 1 })),
  };
}

function arcadeWorld(phase: number, w0: number, w1: number): SimWorld {
  const w = createMatch(setup(true));
  w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] = phase;
  w.state.arcade[ARCADE_TEAM_BASE + ARCADE_T * 0 + ArcadeT.roundsWon] = w0;
  w.state.arcade[ARCADE_TEAM_BASE + ARCADE_T * 1 + ArcadeT.roundsWon] = w1;
  return w;
}

function ended(w: SimWorld): ReturnType<EventSink['events']['filter']> {
  const sink = new EventSink(0);
  endSystem(w, [0, 0], sink);
  return [...sink.events].filter((e) => e.kind === SimEventKind.matchEnded);
}

describe('end audit 1218u', () => {
  it('arcade winner is null until the over phase, then decided by round wins', () => {
    expect(matchWinner(arcadeWorld(RoundPhase.roundEnd, ROUNDS_TO_WIN, 0).state)).toBeNull();
    expect(matchWinner(arcadeWorld(RoundPhase.over, ROUNDS_TO_WIN, 0).state)).toBe(0);
    expect(matchWinner(arcadeWorld(RoundPhase.over, 0, ROUNDS_TO_WIN).state)).toBe(1);
    expect(matchWinner(arcadeWorld(RoundPhase.over, ROUNDS_TO_WIN, ROUNDS_TO_WIN).state)).toBe(-1);
    expect(matchWinner(arcadeWorld(RoundPhase.over, ROUNDS_TO_WIN + 1, ROUNDS_TO_WIN).state)).toBe(0);
    expect(matchWinner(arcadeWorld(RoundPhase.over, ROUNDS_TO_WIN, ROUNDS_TO_WIN + 1).state)).toBe(1);
  });

  it('arcade endSystem payload carries round wins and winner survivors, flags the world once', () => {
    const w = arcadeWorld(RoundPhase.over, ROUNDS_TO_WIN, 1);
    const ev = ended(w);
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ winner: 0, captured: 0, survivors: 3, won0: ROUNDS_TO_WIN, won1: 1 });
    expect(w.state.world[W.flags]).toSatisfy((f: number) => (f & WORLD_ENDED_BIT) === WORLD_ENDED_BIT);
    expect(hasEnded(w.state)).toBe(true);
    expect(ended(w)).toHaveLength(0);
  });

  it('arcade draw reports zero survivors', () => {
    const ev = ended(arcadeWorld(RoundPhase.over, ROUNDS_TO_WIN, ROUNDS_TO_WIN));
    expect(ev[0]).toMatchObject({ winner: -1, survivors: 0 });
  });

  it('capturedIds and capturedRosterIndices list only captured living characters per team', () => {
    const w = createMatch(setup(false));
    const s = w.state;
    s.flags[4] = (s.flags[4] ?? 0) | EntityFlag.captured;
    s.flags[5] = (s.flags[5] ?? 0) | EntityFlag.captured;
    s.flags[0] = (s.flags[0] ?? 0) | EntityFlag.captured;
    expect(capturedIds(s, 1)).toEqual([4, 5]);
    expect(capturedIds(s, 0)).toEqual([0]);
    expect(capturedRosterIndices(s, 1)).toEqual([1, 2]);
    expect(capturedRosterIndices(s, 0)).toEqual([0]);
    s.flags[5] = EntityFlag.captured;
    expect(capturedIds(s, 1)).toEqual([4]);
    expect(capturedRosterIndices(s, 1)).toEqual([1]);
  });

  it('classic win counts captured enemies and survivors; both alive is null', () => {
    const w = createMatch(setup(false));
    const s = w.state;
    expect(survivorsOf(s, 0)).toBe(3);
    expect(matchWinner(s)).toBeNull();
    for (const id of [3, 4, 5]) s.flags[id] = (s.flags[id] ?? 0) | EntityFlag.dead | EntityFlag.captured;
    s.flags[0] = (s.flags[0] ?? 0) | EntityFlag.dead;
    const ev = ended(w);
    expect(ev[0]).toMatchObject({ winner: 0, captured: 3, survivors: 2 });
  });
});
