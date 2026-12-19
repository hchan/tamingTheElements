/**
 * Mutation audit 1218cc for results.ts. Tests only.
 * Equivalent mutants: dropping `victory &&` from the bossDefeated test (the next line returns early on a non-victory anyway);
 * (clock is constant per test, so the two stamps are indistinguishable).
 */
import { describe, expect, it } from 'vitest';
import { characterId } from '../data/ids';
import { CHARACTER_TEXT } from '../data/text-ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { seedSfc32 } from '../rng/seed';
import type { MatchSetup } from '../sim/match';
import { completeGame, applyMatchResult } from './results';
import type { MatchOutcome, ResultSave } from './results';
import { xpForWin } from './progression';

const clock = { now: () => 777 };
const entry = (id: string, experience: number, characterName: string) => ({
  id,
  experience,
  characterName,
  createdTime: 1,
  lastModifiedTime: 1,
});
const setup = (foes: string[], chapter: 1 | 2 | 5 = 1): MatchSetup => ({
  simVersion: 1,
  seed: 1,
  flags: DEFAULT_SIM_FLAGS,
  chapter,
  difficulty: 1,
  p1: [
    { character: characterId('pax'), xp: 0 },
    { character: characterId('echo'), xp: 0 },
  ],
  p2: foes.map((f, i) => ({ character: characterId(f), xp: 3 + i })),
});
const base = (chapter = 1): ResultSave => ({ chapter, garrison: [entry('a', 1, 'Pax'), entry('b', 2, 'Echo')] });
const win = (over: Partial<MatchOutcome> = {}): MatchOutcome => ({
  winner: 0,
  practice: false,
  activeIndex: 0,
  capturedIndices: [],
  ...over,
});
const meta = () => seedSfc32(5, 'meta');
const nameOf = (slug: string): string => CHARACTER_TEXT.get(characterId(slug))?.name ?? slug;

describe('completeGame', () => {
  it('stamps completeTime and lastModifiedTime without mutating', () => {
    const s = base();
    const r = completeGame(s, clock);
    expect(r.completeTime).toBe(777);
    expect(r.lastModifiedTime).toBe(777);
    expect(s).not.toHaveProperty('completeTime');
  });
});

describe('applyMatchResult', () => {
  it('a loss or a draw returns the same save and an empty report', () => {
    const s = base();
    for (const winner of [1, -1]) {
      const r = applyMatchResult(s, setup(['lavax']), win({ winner, capturedIndices: [0] }), meta(), clock);
      expect(r.save).toBe(s);
      expect(r.report).toEqual({ winner, victory: false, xp: null, captured: [], gameCompleted: false });
    }
  });

  it('a win gives the active hero xp, stamps times and reports levels', () => {
    const s = base();
    const r = applyMatchResult(s, setup(['lavax']), win({ activeIndex: 1 }), meta(), clock);
    expect(r.save).not.toBe(s);
    expect(s.garrison[1]?.experience).toBe(2);
    expect(r.save.garrison[0]).toEqual(s.garrison[0]);
    expect(r.save.garrison[1]).toEqual({ ...s.garrison[1], experience: 3, lastModifiedTime: 777 });
    expect(r.save.lastModifiedTime).toBe(777);
    expect(r.report).toEqual({
      winner: 0,
      victory: true,
      xp: { characterName: 'Echo', gained: 1, before: 2, after: 3, levelBefore: 2, levelAfter: 3, leveledUp: true },
      captured: [],
      gameCompleted: false,
    });
  });

  it('leveledUp is false without a level change and true only when the level rises', () => {
    const s: ResultSave = { chapter: 2, garrison: [entry('a', 5, 'Pax')] }; // level 5, 6..7 stays level 5
    const r = applyMatchResult(s, setup(['lavax'], 2), win(), meta(), clock);
    expect(r.report.xp).toMatchObject({ levelBefore: 5, levelAfter: 5, leveledUp: false });
    const gained = xpForWin(2, meta());
    expect(r.report.xp).toMatchObject({ gained, before: 5, after: 5 + gained });
  });

  it('practice gives no xp and leaves the garrison alone', () => {
    const s = base();
    const r = applyMatchResult(s, setup(['lavax']), win({ practice: true }), meta(), clock);
    expect(r.report.xp).toBeNull();
    expect(r.report.victory).toBe(true);
    expect(r.save.garrison).toEqual(s.garrison);
  });

  it('an out-of-range active index gives no xp', () => {
    const r = applyMatchResult(base(), setup(['lavax']), win({ activeIndex: 5 }), meta(), clock);
    expect(r.report.xp).toBeNull();
    expect(r.save.garrison).toEqual(base().garrison);
  });

  it('xp is capped by the chapter maximum', () => {
    const s: ResultSave = { chapter: 1, garrison: [entry('a', 5, 'Pax')] };
    const r = applyMatchResult(s, setup(['lavax']), win(), meta(), clock);
    expect(r.report.xp).toMatchObject({ gained: 0, before: 5, after: 5 });
  });

  it('captures append garrison entries with the foe xp, in order, skipping bad indices', () => {
    const s = base();
    const r = applyMatchResult(
      s,
      setup(['lavax', 'pax']),
      win({ practice: true, capturedIndices: [1, 9, 0] }),
      meta(),
      clock,
    );
    expect(r.report.captured).toEqual([
      { characterName: nameOf('pax'), experience: 4 },
      { characterName: nameOf('lavax'), experience: 3 },
    ]);
    expect(r.save.garrison).toHaveLength(4);
    expect(r.save.garrison[2]).toMatchObject({ characterName: nameOf('pax'), experience: 4, createdTime: 777 });
    expect(r.save.garrison[3]).toMatchObject({ characterName: nameOf('lavax'), experience: 3 });
    expect(r.save.garrison[2]?.id).not.toBe(r.save.garrison[3]?.id);
    expect(r.save.garrison.slice(0, 2)).toEqual(s.garrison);
  });

  it('captured xp does not leak onto earlier captures', () => {
    const r = applyMatchResult(base(), setup(['lavax', 'pax']), win({ capturedIndices: [0, 1] }), meta(), clock);
    expect(r.save.garrison.map((g) => g.experience)).toEqual([2, 2, 3, 4]);
  });

  it('defeating the boss completes the game, even in practice', () => {
    for (const practice of [false, true]) {
      const r = applyMatchResult(base(), setup(['lavax', 'eternal-void']), win({ practice }), meta(), clock);
      expect(r.report.gameCompleted).toBe(true);
      expect(r.save.completeTime).toBe(777);
    }
  });

  it('a non-boss win does not complete the game; a lost boss fight neither', () => {
    const r = applyMatchResult(base(), setup(['lavax']), win(), meta(), clock);
    expect(r.report.gameCompleted).toBe(false);
    expect(r.save).not.toHaveProperty('completeTime');
    const l = applyMatchResult(base(), setup(['eternal-void']), win({ winner: 1 }), meta(), clock);
    expect(l.report.gameCompleted).toBe(false);
    expect(l.save).not.toHaveProperty('completeTime');
  });
});
