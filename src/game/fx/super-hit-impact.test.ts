import { describe, expect, it } from 'vitest';
import { arcadeFx, confirmed, recorder } from './event-fx-test-helpers';

// Was super-impact-shot.spec.ts "reduced motion: the super number stays (still), no pulse or rings": the event layer hands the shock layer
// the number with the reduced flag and sends it no ring; a normal super hit does send one (weight 3).
describe('super hit rings and pulse by motion setting (was super-impact-shot e2e)', () => {
  it('normal: the gold number gets the pulse and a weight 3 ring; reduced: the number only, no pulse, no ring', () => {
    for (const reduced of [false, true]) {
      const { sink, supers } = recorder();
      const rings: number[] = [];
      sink.ring = (_t, _c, w) => rings.push(w);
      arcadeFx(sink, reduced).consume([confirmed(10, 3, { amount: 120 })]);
      const hit = supers.filter((l) => l.startsWith('superHit'));
      expect(hit).toHaveLength(1);
      expect(hit[0]?.includes('F')).toBe(!reduced);
      expect(hit[0]?.endsWith('r')).toBe(reduced);
      expect(rings).toEqual(reduced ? [] : [3]);
    }
  });
});
