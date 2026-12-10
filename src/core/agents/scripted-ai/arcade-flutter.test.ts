import { describe, expect, it } from 'vitest';
import { TrapKind } from '../../data/arcade';
import { FLUTTER_OWNER } from '../../data/arcade-traps';
import { ARCADE_AI_FLUTTER_MAX_PX, ARCADE_AI_FLUTTER_MIN_PX, ARCADE_AI_FLUTTER_ON, flutterPlantWanted } from './arcade-flutter';

const box = (x: number) => ({ x, y: 0, w: 0, h: 0 });
const bomb = { kind: TrapKind.fireBomb, x: 0, y: 0, own: true, armIn: 0, left: 50 };
const want = (dx = 150, guard = false, traps = [] as (typeof bomb)[], hero: string = FLUTTER_OWNER) => flutterPlantWanted(hero, box(0), box(dx), guard, traps, true, true);

describe('flutterPlantWanted', () => {
  it('is dark by default', () => {
    expect(ARCADE_AI_FLUTTER_ON).toBe(false);
    expect(flutterPlantWanted(FLUTTER_OWNER, box(0), box(150), false, [], true)).toBe(false);
    expect(flutterPlantWanted(FLUTTER_OWNER, box(0), box(150), false, [])).toBe(false);
  });
  it('is false with either flag off', () => {
    expect(flutterPlantWanted(FLUTTER_OWNER, box(0), box(150), false, [], false, true)).toBe(false);
    expect(flutterPlantWanted(FLUTTER_OWNER, box(0), box(150), false, [], true, false)).toBe(false);
  });
  it('plants for Fiara when the foe is in the band, not guarding, and no own bomb lives', () => {
    expect(want()).toBe(true);
    expect(want(ARCADE_AI_FLUTTER_MIN_PX)).toBe(true);
    expect(want(ARCADE_AI_FLUTTER_MAX_PX)).toBe(true);
  });
  it('does not plant for another hero, outside the band, a guarding foe or with an own bomb', () => {
    expect(want(150, false, [], 'morblass')).toBe(false);
    expect(want(ARCADE_AI_FLUTTER_MIN_PX - 1)).toBe(false);
    expect(want(ARCADE_AI_FLUTTER_MAX_PX + 1)).toBe(false);
    expect(want(150, true)).toBe(false);
    expect(want(150, false, [bomb])).toBe(false);
    expect(want(150, false, [{ ...bomb, own: false }])).toBe(true);
  });
});
