import { describe, expect, it } from 'vitest';
import { boardLine } from './board-lines';
import { pingBucket } from './lobby-ping';
import { MODE_SCALING, scaleAmount } from './mode-scaling';

describe('lobby-ping literal bucket edges (documented 60 ms and 150 ms)', () => {
  it('keeps Near up to hint 6 (60 ms) and Fair up to 15 (150 ms) as literals', () => {
    expect(pingBucket(6)).toBe('Near');
    expect(pingBucket(7)).toBe('Fair');
    expect(pingBucket(15)).toBe('Fair');
    expect(pingBucket(16)).toBe('Far');
  });
});

describe('mode-scaling with a non-neutral table', () => {
  it('floors the scaled amount and treats zero as zero', () => {
    const saved = MODE_SCALING.versus.damage;
    const row = MODE_SCALING.versus as { damage: number };
    row.damage = 750;
    try {
      expect(scaleAmount('versus', 'damage', 5)).toBe(3);
      expect(scaleAmount('versus', 'damage', 1)).toBe(0);
      expect(scaleAmount('versus', 'damage', 0)).toBe(0);
    } finally {
      row.damage = saved;
    }
  });
});

describe('board-lines edge wording', () => {
  it('pluralises a zero count', () => {
    expect(boardLine({ kind: 'selected', hero: 'fiara', targets: 0 })).toBe('Fiara selected, 0 targets.');
    expect(boardLine({ kind: 'nexus-hold', turns: 0 })).toMatch(/^Nexus held for 0 turns of /);
  });
  it('reads a zero health when the cursor hero has no health given', () => {
    expect(boardLine({ kind: 'cursor', band: 'void', hero: 'fiara' })).toBe('The Nexus, Fiara, 0 health.');
  });
});
