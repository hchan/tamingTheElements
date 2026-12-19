import { describe, expect, it } from 'vitest';
import { layoutAtlas, legacyFallback, sheetCharacters } from './sheet-spec';

describe('sheet-spec layoutAtlas height limit', () => {
  it('allows shelves that exactly fill the max height and rejects one more shelf', () => {
    const row = (key: string): { key: string; frames: number } => ({ key, frames: 1 });
    const fits = layoutAtlas([row('a'), row('b'), row('c')], 20, 10);
    expect(fits.height).toBe(20);
    expect(fits.placements[2]).toEqual({ key: 'c', x: 0, y: 10 });
    expect(() => layoutAtlas([row('a'), row('b'), row('c'), row('d'), row('e')], 20, 10)).toThrow('atlas needs more than 20 px');
  });
});

describe('sheet-spec legacyFallback sides', () => {
  it('mirrors every west-side direction from the left set and every east-side one from the right set', () => {
    for (const dir of ['W', 'SW', 'NW'] as const) expect(legacyFallback('fiara', 'idle', dir).set).toBe('left');
    for (const dir of ['E', 'SE', 'NE'] as const) expect(legacyFallback('fiara', 'idle', dir).set).toBe('right');
  });
});

describe('sheet-spec sheetCharacters', () => {
  it('lists only plain 80 px sprites, sorted, with no Large or Up/Down variants', () => {
    const names = sheetCharacters();
    expect(names).toContain('fiara');
    expect(names.filter((n) => /Large$|Up$|Down$/.test(n))).toEqual([]);
    expect(names).toEqual([...names].sort());
  });
});
