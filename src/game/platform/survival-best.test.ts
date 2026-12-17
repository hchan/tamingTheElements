import { describe, expect, it, vi } from 'vitest';
import { memoryStore } from './memory-store-kit';
import { recordSurvivalWins, survivalBest } from './survival-best';

describe('survival best streak', () => {
  it('is 0 on an empty store', () => {
    expect(survivalBest(memoryStore())).toBe(0);
  });
  it('a higher value replaces, a lower or equal one does not', () => {
    const s = memoryStore();
    recordSurvivalWins(3, s);
    expect(survivalBest(s)).toBe(3);
    recordSurvivalWins(5, s);
    expect(survivalBest(s)).toBe(5);
    recordSurvivalWins(5, s);
    recordSurvivalWins(2, s);
    expect(survivalBest(s)).toBe(5);
  });
  it('ignores negative, fraction and NaN', () => {
    const s = memoryStore();
    for (const bad of [-1, 1.5, Number.NaN, Infinity]) recordSurvivalWins(bad, s);
    expect(s.data.size).toBe(0);
    expect(survivalBest(s)).toBe(0);
  });
  it('a stored fraction or negative reads as 0, an equal value is not rewritten', () => {
    const s = memoryStore();
    s.data.set('tte.survivalBest', '1.5');
    expect(survivalBest(s)).toBe(0);
    s.data.set('tte.survivalBest', '-2');
    expect(survivalBest(s)).toBe(0);
    s.data.set('tte.survivalBest', '"7"');
    expect(survivalBest(s)).toBe(0);
    recordSurvivalWins(4, s);
    let writes = 0;
    const counting = { getItem: (k: string) => s.getItem(k), setItem: () => { writes += 1; } };
    recordSurvivalWins(4, counting);
    expect(writes).toBe(0);
  });
  it('corrupt JSON gives 0 and can be overwritten', () => {
    const s = memoryStore();
    s.data.set('tte.survivalBest', '{nope');
    expect(survivalBest(s)).toBe(0);
    recordSurvivalWins(1, s);
    expect(survivalBest(s)).toBe(1);
  });
  it('a throwing setItem does not throw', () => {
    const setItem = vi.fn(() => {
      throw new Error('full');
    });
    const s = { getItem: () => null, setItem };
    expect(() => {
      recordSurvivalWins(4, s);
    }).not.toThrow();
    expect(setItem).toHaveBeenCalledOnce();
  });
});
