import { describe, expect, it } from 'vitest';
import { BURST_LIFE, burstLife, gemBurst, type BurstKind } from '../../src/game/fx/gem-burst';

const KINDS: readonly BurstKind[] = ['pickup', 'fizzle'];

describe('burstLife', () => {
  it('pickup returns the pickup table value', () => {
    expect(burstLife('pickup')).toBe(BURST_LIFE.pickup);
  });

  it('fizzle returns the fizzle table value', () => {
    expect(burstLife('fizzle')).toBe(BURST_LIFE.fizzle);
  });

  it('every kind is a positive integer tick count', () => {
    for (const k of KINDS) {
      expect(Number.isInteger(burstLife(k))).toBe(true);
      expect(burstLife(k)).toBeGreaterThan(0);
    }
  });

  it('the two kinds have distinct lifetimes (fizzle outlasts pickup)', () => {
    expect(burstLife('fizzle')).not.toBe(burstLife('pickup'));
    expect(burstLife('fizzle')).toBeGreaterThan(burstLife('pickup'));
  });

  it('gemBurst is live at the last tick and empty one past it, per kind', () => {
    for (const k of KINDS) {
      expect(gemBurst('fire', k, 0, 0, burstLife(k), 1, false).length).toBeGreaterThan(0);
      expect(gemBurst('fire', k, 0, 0, burstLife(k) + 1, 1, false)).toEqual([]);
    }
  });
});
