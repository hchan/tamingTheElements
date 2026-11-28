import { describe, expect, it } from 'vitest';
import { ARCADE_AI_LEVELS, STAGE_CHOICES, VOID_BOSS, flagFallbackWarnings } from './arcade-pick';
import { startRun, TOUR_CONTINUES } from './tour-model';
import { inVisualOrder } from './touch-controls';

describe('arcade-pick constants', () => {
  it('lists the AI levels easy to hard, indexed as the 0|1|2 sim level', () => {
    expect([...ARCADE_AI_LEVELS]).toEqual(['easy', 'normal', 'hard']);
  });

  it('offers the four element stages', () => {
    expect([...STAGE_CHOICES]).toEqual(['fire', 'water', 'earth', 'air']);
  });

  it('allows the Void boss as ?foe= only in dev builds', () => {
    expect(VOID_BOSS).toBe('eternal-void');
    expect(flagFallbackWarnings(null, VOID_BOSS, true)).toEqual([]);
    expect(flagFallbackWarnings(null, VOID_BOSS, false)).toHaveLength(1);
  });
});

describe('TOUR_CONTINUES', () => {
  it('is what a fresh run starts with', () => {
    expect(TOUR_CONTINUES).toBe(3);
    expect(startRun([], 1).continues).toBe(TOUR_CONTINUES);
  });
});

describe('inVisualOrder', () => {
  it('reverses the DOM order without mutating the input', () => {
    const a = { id: 'a' } as HTMLButtonElement;
    const b = { id: 'b' } as HTMLButtonElement;
    const c = { id: 'c' } as HTMLButtonElement;
    const input = [a, b, c];
    expect(inVisualOrder(input)).toEqual([c, b, a]);
    expect(input).toEqual([a, b, c]);
    expect(inVisualOrder([])).toEqual([]);
  });
});
