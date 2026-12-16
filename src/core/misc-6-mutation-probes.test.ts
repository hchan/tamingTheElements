// Mutation probes: each case kills a flipped condition or constant found by hand in a small pure helper.
import { describe, expect, it } from 'vitest';
import { aabbContainsPoint, aabbOverlap } from './math/aabb';
import { dir8FromSigns } from './math/dir8';
import { compareNumbers, compareStrings } from './math/compare';
import { computeDamage, computeHeal, damageDealt, CAPTURE_DAMAGE } from './rules/damage';
import {
  abilitiesFor,
  applyXp,
  capturable,
  combatantStats,
  levelFromXp,
  levelMult,
  xpForWin,
  CAPTURE_ABILITY,
} from './rules/progression';
import { practiceOpponent, portalOpponent } from './rules/opponents';
import { checkSave, nameToSlug, SAVE_LIMITS } from './save/validate';
import { newEmptyState } from './save/v2';
import { Sfc32 } from './rng/sfc32';

const box = { x: 0, y: 0, w: 10, h: 10 };

describe('math probes', () => {
  it('aabbOverlap: touching edges do not overlap, each axis counts', () => {
    expect(aabbOverlap(box, { x: 10, y: 0, w: 5, h: 5 })).toBe(false);
    expect(aabbOverlap(box, { x: -5, y: 0, w: 5, h: 5 })).toBe(false);
    expect(aabbOverlap(box, { x: 0, y: 10, w: 5, h: 5 })).toBe(false);
    expect(aabbOverlap(box, { x: 0, y: -5, w: 5, h: 5 })).toBe(false);
    expect(aabbOverlap(box, { x: 9, y: 9, w: 5, h: 5 })).toBe(true);
    expect(aabbOverlap(box, { x: 0, y: 20, w: 5, h: 5 })).toBe(false);
  });
  it('aabbContainsPoint: min edge inclusive, max edge exclusive', () => {
    expect(aabbContainsPoint(box, 0, 0)).toBe(true);
    expect(aabbContainsPoint(box, 10, 5)).toBe(false);
    expect(aabbContainsPoint(box, 5, 10)).toBe(false);
    expect(aabbContainsPoint(box, -1, 5)).toBe(false);
    expect(aabbContainsPoint(box, 5, -1)).toBe(false);
    expect(aabbContainsPoint(box, 9, 9)).toBe(true);
  });
  it('dir8FromSigns: uses signs, not raw values; zero is -1', () => {
    expect(dir8FromSigns(7, 0)).toBe(0);
    expect(dir8FromSigns(-3, -9)).toBe(3);
    expect(dir8FromSigns(0, 4)).toBe(6);
    expect(dir8FromSigns(1, -1)).toBe(1);
    expect(dir8FromSigns(0, 0)).toBe(-1);
  });
  it('compare helpers have the right sign', () => {
    expect(compareStrings('a', 'b')).toBe(-1);
    expect(compareStrings('b', 'a')).toBe(1);
    expect(compareStrings('a', 'a')).toBe(0);
    expect(compareNumbers(1, 3)).toBeLessThan(0);
    expect(compareNumbers(3, 1)).toBeGreaterThan(0);
  });
});

describe('damage probes', () => {
  const base = { base: 100, attackerMult: 1, attEl: 'fire', defEl: 'fire', defReductionPct: 0 } as const;
  it('computeDamage: advantage up, disadvantage down, reduction, clamp, sentinel', () => {
    expect(computeDamage({ ...base, attEl: 'water', defEl: 'fire' })).toBe(125);
    expect(computeDamage({ ...base, attEl: 'fire', defEl: 'water' })).toBe(80);
    expect(computeDamage({ ...base, defReductionPct: 20 })).toBe(80);
    expect(computeDamage({ ...base, attackerMult: 2 })).toBe(200);
    expect(computeDamage({ ...base, defReductionPct: 150 })).toBe(0);
    expect(computeDamage({ ...base, base: CAPTURE_DAMAGE, attackerMult: 0.5, defReductionPct: 50 })).toBe(CAPTURE_DAMAGE);
  });
  it('damageDealt caps at current health', () => {
    expect(damageDealt(30, 50)).toBe(30);
    expect(damageDealt(50, 30)).toBe(30);
  });
  it('computeHeal caps at max and applies the multiplier', () => {
    expect(computeHeal(10, 5, 2, 100)).toBe(20);
    expect(computeHeal(95, 10, 1, 100)).toBe(100);
    expect(computeHeal(90, 10, 1, 100)).toBe(100);
    expect(computeHeal(89, 10, 1, 100)).toBe(99);
  });
});

describe('progression probes', () => {
  it('levelFromXp piecewise boundaries', () => {
    expect(levelFromXp(4)).toBe(4);
    expect(levelFromXp(5)).toBe(5);
    expect(levelFromXp(7)).toBe(5);
    expect(levelFromXp(8)).toBe(6);
    expect(levelFromXp(19)).toBe(9);
    expect(levelFromXp(20)).toBe(10);
    expect(levelFromXp(25)).toBe(10);
    expect(levelFromXp(26)).toBe(11);
    expect(levelFromXp(49)).toBe(14);
    expect(levelFromXp(50)).toBe(15);
    expect(levelFromXp(59)).toBe(15);
    expect(levelFromXp(60)).toBe(16);
  });
  it('levelMult clamps below zero and truncates', () => {
    expect(levelMult(-5)).toBe(levelMult(0));
    expect(levelMult(2.9)).toBe(levelMult(2));
    expect(levelMult(1)).toBeGreaterThan(levelMult(0));
    expect(levelMult(10_000)).toBe(levelMult(10_000_000));
  });
  it('combatantStats: only the player side divides by difficulty', () => {
    const e = combatantStats({ maxHealth: 100 }, 1, 'enemy', 2);
    const p = combatantStats({ maxHealth: 100 }, 1, 'player', 2);
    expect(p.maxHealth).toBe(e.maxHealth / 2);
    expect(p.damageMultiplier).toBe(e.damageMultiplier / 2);
    expect(p.healMultiplier).toBe(e.healMultiplier / 2);
  });
  it('xpForWin per chapter', () => {
    const m = new Sfc32([1, 2, 3, 4]);
    expect(xpForWin(1, m)).toBe(1);
    expect(xpForWin(5, m)).toBe(0);
    for (let i = 0; i < 30; i++) {
      const v = xpForWin(3, m);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(3);
    }
  });
  it('applyXp: exactly the cap is uncapped, above it clamps, chapter 5 is uncapped', () => {
    expect(applyXp(4, 1, 1)).toEqual({ gained: 1, xp: 5 });
    expect(applyXp(4, 2, 1)).toEqual({ gained: 1, xp: 5 });
    expect(applyXp(7, 1, 1)).toEqual({ gained: -2, xp: 5 });
    expect(applyXp(500, 3, 5)).toEqual({ gained: 3, xp: 503 });
  });
  it('capturable: boundary is inclusive', () => {
    expect(capturable(25, 100)).toBe(true);
    expect(capturable(26, 100)).toBe(false);
  });
  it('abilitiesFor: capture only for the player after chapter 1', () => {
    const def = { abilities: [] };
    expect(abilitiesFor(def, 1, 'player')).toEqual([]);
    expect(abilitiesFor(def, 2, 'player')).toEqual([CAPTURE_ABILITY]);
    expect(abilitiesFor(def, 2, 'enemy')).toEqual([]);
  });
});

describe('opponent and save probes', () => {
  it('practice and portal opponents', () => {
    expect(practiceOpponent([{ id: 'a', experience: 7 }, { id: 'b', experience: 9 }])).toEqual({
      id: 'Dummy', experience: 7, characterName: 'Dummy',
    });
    expect(() => practiceOpponent([])).toThrow(RangeError);
    expect(portalOpponent().experience).toBe(100);
  });
  it('nameToSlug dashes every space', () => {
    expect(nameToSlug('Eternal Void Two')).toBe('eternal-void-two');
  });
  it('checkSave: range ends are inclusive, one past is an issue', () => {
    const ok = (patch: object): boolean => checkSave({ ...newEmptyState(), ...patch }).ok;
    expect(ok({ chapter: 0 })).toBe(true);
    expect(ok({ chapter: SAVE_LIMITS.chapterMax })).toBe(true);
    expect(ok({ chapter: SAVE_LIMITS.chapterMax + 1 })).toBe(false);
    expect(ok({ chapter: -1 })).toBe(false);
    expect(ok({ difficulty: SAVE_LIMITS.difficultyMin })).toBe(true);
    expect(ok({ difficulty: SAVE_LIMITS.difficultyMax })).toBe(true);
    expect(ok({ difficulty: SAVE_LIMITS.difficultyMax + 0.1 })).toBe(false);
    expect(ok({ difficulty: 0.05 })).toBe(false);
    expect(ok({ displaySettings: SAVE_LIMITS.displayMin })).toBe(true);
    expect(ok({ displaySettings: SAVE_LIMITS.displayMax })).toBe(true);
    expect(ok({ displaySettings: SAVE_LIMITS.displayMax + 0.1 })).toBe(false);
    expect(ok({ displaySettings: 0.9 })).toBe(false);
  });
  it('checkSave: key binding limits are inclusive', () => {
    const acts = (n: number): Record<string, string[]> =>
      Object.fromEntries(Array.from({ length: n }, (_, i) => [`a${String(i)}`, ['KeyA']]));
    const ok = (kb: unknown): boolean => checkSave({ ...newEmptyState(), keyBindings: kb } as never).ok;
    expect(ok(acts(SAVE_LIMITS.keyBindingActionsMax))).toBe(true);
    expect(ok(acts(SAVE_LIMITS.keyBindingActionsMax + 1))).toBe(false);
    expect(ok({ a: new Array(SAVE_LIMITS.keyBindingCodesMax).fill('K') })).toBe(true);
    expect(ok({ a: new Array(SAVE_LIMITS.keyBindingCodesMax + 1).fill('K') })).toBe(false);
    expect(ok([])).toBe(false);
    expect(ok(null)).toBe(false);
  });
});
