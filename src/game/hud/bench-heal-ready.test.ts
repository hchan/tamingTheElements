import { describe, expect, it } from 'vitest';
import { benchHealPip, benchHealPlus } from './bench-heal-ready';

const base = { readyIn: 0, hasPartner: true, full: false, dead: false };

describe('benchHealPip', () => {
  it.each([
    ['no partner', { hasPartner: false }, undefined],
    ['full', { full: true }, undefined],
    ['dead', { dead: true }, undefined],
    ['cooling', { readyIn: 120 }, 'cooling'],
    ['ready', {}, 'ready'],
    ['magic short', { magic: 999 }, 'cooling'],
    ['magic enough', { magic: 1000 }, 'ready'],
  ] as const)('%s', (_n, over, want) => {
    expect(benchHealPip({ ...base, ...over })).toBe(want);
  });
  it('plus has two crossing strokes', () => {
    expect(benchHealPlus(10, 10, 3)).toEqual([[7, 10, 13, 10], [10, 7, 10, 13]]);
  });
});
