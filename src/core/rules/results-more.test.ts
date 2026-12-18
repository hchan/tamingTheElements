import { describe, expect, it } from 'vitest';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { seedSfc32 } from '../rng/seed';
import type { MatchSetup } from '../sim/match';
import { applyMatchResult } from './results';
import type { MatchOutcome, ResultSave } from './results';

const clock = { now: () => 777 };
const entry = (id: string, experience: number, characterName: string) => ({
  id,
  experience,
  characterName,
  createdTime: 1,
  lastModifiedTime: 1,
});
const save: ResultSave = { chapter: 2, garrison: [entry('a', 4, 'Pax'), entry('b', 9, 'Echo')] };
const setup = (foe = 'lavax'): MatchSetup => ({
  simVersion: 1,
  seed: 1,
  flags: DEFAULT_SIM_FLAGS,
  chapter: 2,
  difficulty: 1,
  p1: [
    { character: characterId('pax'), xp: 4 },
    { character: characterId('echo'), xp: 9 },
  ],
  p2: [
    { character: characterId(foe), xp: 3 },
    { character: characterId('pax'), xp: 6 },
  ],
});
const win: MatchOutcome = { winner: 0, practice: false, activeIndex: 1, capturedIndices: [] };
const meta = () => seedSfc32(5, 'meta');

describe('applyMatchResult details', () => {
  it('stamps the save lastModifiedTime when XP is awarded', () => {
    expect(applyMatchResult(save, setup(), win, meta(), clock).save.lastModifiedTime).toBe(777);
  });
  it('stamps lastModifiedTime together with completeTime on the boss win', () => {
    const p = applyMatchResult(save, setup('eternal-void'), { ...win, practice: true }, meta(), clock);
    expect(p.save).toMatchObject({ completeTime: 777, lastModifiedTime: 777 });
  });
  it('skips an out-of-range captured index but still adds later ones', () => {
    const r = applyMatchResult(save, setup(), { ...win, capturedIndices: [5, 0] }, meta(), clock);
    expect(r.save.garrison).toHaveLength(3);
    expect(r.report.captured).toEqual([{ characterName: 'Lavax', experience: 3 }]);
  });
  it('awards no XP and does not throw when the active index is out of range', () => {
    const r = applyMatchResult(save, setup(), { ...win, activeIndex: 9 }, meta(), clock);
    expect(r.report.xp).toBeNull();
    expect(r.save.garrison).toEqual(save.garrison);
    expect(r.report.victory).toBe(true);
  });
  it('falls back to the raw id for an unknown captured character', () => {
    const r = applyMatchResult(save, setup('ghost-unknown'), { ...win, capturedIndices: [0] }, meta(), clock);
    expect(r.report.captured).toEqual([{ characterName: 'ghost-unknown', experience: 3 }]);
  });
  it('reports the real winner on defeat and draw', () => {
    expect(applyMatchResult(save, setup(), { ...win, winner: 1 }, meta(), clock).report.winner).toBe(1);
    expect(applyMatchResult(save, setup(), { ...win, winner: -1 }, meta(), clock).report.winner).toBe(-1);
  });
});
