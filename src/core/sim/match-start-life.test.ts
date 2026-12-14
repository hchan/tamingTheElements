import { describe, expect, it } from 'vitest';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { headerFromSetup, setupFromHeader } from '../replay/format';
import { createMatch, type MatchSetup } from './match';

const fire = characterId('lavax');

function setup(lifePm?: number): MatchSetup {
  return {
    simVersion: 1,
    seed: 42,
    flags: DEFAULT_SIM_FLAGS,
    chapter: 1,
    difficulty: 0.66,
    p1: [lifePm === undefined ? { character: fire, xp: 20 } : { character: fire, xp: 20, lifePm }],
    p2: [{ character: fire, xp: 100 }],
  };
}

function p1Life(lifePm?: number): { hp: number; maxHp: number; restCap: number } {
  const s = createMatch(setup(lifePm)).state;
  return { hp: s.hp[0] ?? 0, maxHp: s.maxHp[0] ?? 0, restCap: s.restCap[0] ?? 0 };
}

describe('Roster lifePm (start life)', () => {
  it('starts at full life without lifePm', () => {
    const l = p1Life();
    expect(l.hp).toBe(l.maxHp);
    expect(l.restCap).toBe(l.maxHp);
  });

  it('500 gives half hp and full maxHp and restCap', () => {
    const full = p1Life();
    const l = p1Life(500);
    expect(l.hp).toBe(Math.max(1, Math.floor((full.maxHp * 500) / 1000)));
    expect(l.maxHp).toBe(full.maxHp);
    expect(l.restCap).toBe(full.restCap);
  });

  it('clamps 0 and below to 1 hp and above 1000 to full', () => {
    expect(p1Life(0).hp).toBeGreaterThanOrEqual(1);
    expect(p1Life(-50).hp).toBe(p1Life(0).hp);
    const full = p1Life();
    expect(p1Life(5000).hp).toBe(full.maxHp);
  });

  it('leaves the world hash unchanged when lifePm is 1000', () => {
    expect(Array.from(createMatch(setup(1000)).state.hp)).toEqual(Array.from(createMatch(setup()).state.hp));
  });

  it('survives the replay header round trip, and is omitted when unset', () => {
    const back = setupFromHeader(headerFromSetup(setup(500), 0));
    expect(back.p1[0]?.lifePm).toBe(500);
    expect(createMatch(back).state.hp[0]).toBe(p1Life(500).hp);
    const h = headerFromSetup(setup(), 0);
    expect('lifePm' in (h.setup.p1[0] ?? {})).toBe(false);
  });
});
