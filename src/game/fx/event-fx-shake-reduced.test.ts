import { describe, expect, it } from 'vitest';
import { EventFx, KO_SHAKE, SHAKE_BY_STRENGTH } from './event-fx';
import { arcadeFx, confirmed, recorder, stop } from './event-fx-test-helpers';

// Moved from the a11y-features e2e ("a hit shakes the screen normally", "a hit does not shake the screen once Reduce motion is on"):
// the camera shake a hit-stop asks for is dropped by Reduce motion, for every hit strength and for the KO shake.

const shakes = (log: string[]): string[] => log.filter((l) => l.startsWith('shake'));

describe('hit-stop shake and Reduce motion', () => {
  it.each([1, 2, 3])('a strength-%i hit shakes the camera normally and not under reduced motion', (strength) => {
    expect(SHAKE_BY_STRENGTH[strength]).toBeTruthy();
    const normal = recorder();
    arcadeFx(normal.sink, false).consume([confirmed(1, strength), stop(1, 4)]);
    expect(shakes(normal.log)).toHaveLength(1);
    const reduced = recorder();
    arcadeFx(reduced.sink, true).consume([confirmed(1, strength), stop(1, 4)]);
    expect(shakes(reduced.log)).toEqual([]);
  });

  it('the KO shake is dropped under reduced motion too', () => {
    expect(KO_SHAKE[0]).toBeGreaterThan(0);
    const normal = recorder();
    arcadeFx(normal.sink, false).consume([confirmed(1, 2), stop(1, 20, 1)]);
    const reduced = recorder();
    arcadeFx(reduced.sink, true).consume([confirmed(1, 2), stop(1, 20, 1)]);
    expect(shakes(normal.log).length).toBeGreaterThan(0);
    expect(shakes(reduced.log)).toEqual([]);
  });

  it('the Classic (non-Arcade) fx shake and quiet the same way', () => {
    for (const reduced of [false, true]) {
      const r = recorder();
      new EventFx(r.sink, { reducedMotion: () => reduced }).consume([confirmed(1, 2), stop(1, 4)]);
      expect(shakes(r.log).length > 0).toBe(!reduced);
    }
  });
});
