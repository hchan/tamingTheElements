import { describe, expect, it } from 'vitest';
import { AMBIENT_BLEND_FULL, AmbientKind, ambientAt } from './ambient-weather';

// Moved from tests/e2e/weather-d5-badge.spec.ts (e2e-trophy-move-weather-overlap-1223): "the first change starts by tick 1500 and has
// finished crossfading by 1650", so one step to tick 1700 always finds a non-clear, settled sky. Constants are literal on purpose.
describe('the first ambient change (weather-d5-badge.spec)', () => {
  it('every stage and seed is clear at tick 749 and settled non-clear from tick 1650 to 1700', () => {
    for (let seed = 1; seed <= 60; seed++) {
      for (const stage of [1, 2, 3, 4]) {
        expect(ambientAt(stage, seed, 749).kind, `stage ${String(stage)} seed ${String(seed)}`).toBe(AmbientKind.clear);
        for (const t of [1650, 1700]) {
          const a = ambientAt(stage, seed, t);
          expect(a.kind, `stage ${String(stage)} seed ${String(seed)} tick ${String(t)}`).not.toBe(AmbientKind.clear);
          expect(a.prev).toBe(a.kind);
          expect(a.blend).toBe(AMBIENT_BLEND_FULL);
        }
      }
    }
  });
  it('the first crossfade out of clear passes through a blend in 500..999 (badge visible, still fading), 75 ticks of it', () => {
    for (const stage of [1, 2, 3, 4]) {
      let mid = 0;
      for (let t = 749; t < 1650; t++) {
        const a = ambientAt(stage, 7, t);
        if (a.kind !== AmbientKind.clear && a.blend >= 500 && a.blend < AMBIENT_BLEND_FULL) mid++;
      }
      // blend = floor(1000 * k / 150) for k = 0..149 ticks into the fade: 500 <= blend from k = 75, so k 75..149 is 75 ticks.
      expect(mid, `stage ${String(stage)}`).toBe(75);
    }
  });
});
