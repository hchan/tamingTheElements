import { describe, expect, it } from 'vitest';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { allocEntity, freeEntity } from '../../alloc';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { SnapshotRing } from '../../snapshot';
import { ASSIST_E, ASSIST_LENGTH, ASSIST_T, ASSIST_TEAM_BASE, AssistE, AssistT, stateArrays } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';

function setup(arcade: boolean, assist: boolean): MatchSetup {
  return {
    simVersion: 166,
    seed: 5,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade, yAssist: assist },
    chapter: 1,
    difficulty: 1,
    p1: [
      { character: characterId('fiara'), xp: 1, assist: 1 },
      { character: characterId('pax'), xp: 1, assist: 2 },
    ],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
}

function duel(arcade: boolean, assist: boolean): SimWorld {
  return createMatch(setup(arcade, assist));
}

describe('assist state block (dark, flag yAssist)', () => {
  it('is zero length for Classic (flag on or off) and Arcade with the flag off', () => {
    expect(duel(false, false).state.assist.length).toBe(0);
    expect(duel(false, true).state.assist.length).toBe(0);
    expect(duel(true, false).state.assist.length).toBe(0);
  });

  it('has ASSIST_LENGTH for Arcade with the flag on, matching the layout', () => {
    expect(duel(true, true).state.assist.length).toBe(ASSIST_LENGTH);
    expect(ASSIST_LENGTH).toBe(ASSIST_TEAM_BASE + 2 * ASSIST_T);
    expect(ASSIST_LENGTH).toBe(138);
  });

  it('writes the roster variant per character at spawn', () => {
    const a = duel(true, true).state.assist;
    expect(a[0 * ASSIST_E + AssistE.variant]).toBe(1);
    expect(a[1 * ASSIST_E + AssistE.variant]).toBe(2);
    expect(a[2 * ASSIST_E + AssistE.variant]).toBe(0);
  });

  it('one changed int changes the hash', () => {
    const w = duel(true, true);
    const h = hash(w.state);
    w.state.assist[ASSIST_TEAM_BASE + AssistT.readyAt] = 1;
    expect(hash(w.state)).not.toBe(h);
  });

  it('round trips through a SnapshotRing', () => {
    const w = duel(true, true);
    const ring = new SnapshotRing(w.state, 2);
    w.state.assist[ASSIST_TEAM_BASE + AssistT.phaseUntil] = 77;
    const h = hash(w.state);
    ring.push(w.state, 0);
    w.state.assist[ASSIST_TEAM_BASE + AssistT.phaseUntil] = 3;
    expect(ring.restoreTick(w.state, 0)).toBe(true);
    expect(w.state.assist[ASSIST_TEAM_BASE + AssistT.phaseUntil]).toBe(77);
    expect(hash(w.state)).toBe(h);
  });

  it('clearSlot zeroes a freed or reallocated entity variant', () => {
    const w = duel(true, true);
    freeEntity(w.state, 0);
    expect(w.state.assist[0]).toBe(0);
    w.state.assist[5] = 2;
    freeEntity(w.state, 5);
    const id = allocEntity(w.state);
    w.state.assist[id * ASSIST_E] = 2;
    freeEntity(w.state, id);
    expect(w.state.assist[id * ASSIST_E]).toBe(0);
  });

  it('leaves 300 combat ticks identical flag on vs off (every array but world and assist)', () => {
    const on = skipIntro(duel(true, true));
    const off = skipIntro(duel(true, false));
    for (let i = 0; i < 300; i++) {
      step(on, [i % 7 === 0 ? 1 : 0, 0]);
      step(off, [i % 7 === 0 ? 1 : 0, 0]);
    }
    const a = stateArrays(on.state);
    const b = stateArrays(off.state);
    const worldIdx = a.indexOf(on.state.world);
    const assistIdx = a.indexOf(on.state.assist);
    a.forEach((arr, i) => {
      if (i === worldIdx || i === assistIdx) return;
      expect(Array.from(arr), `array ${String(i)}`).toEqual(Array.from(b[i] ?? []));
    });
    expect(Array.from(on.state.assist).filter((v, i) => i >= ASSIST_TEAM_BASE && v !== 0)).toEqual([]);
  });
});
