import { describe, expect, it } from 'vitest';
import { TrapKind } from '../../data/arcade';
import { SLIME_OWNER } from '../../data/arcade-traps';
import { ARCADE_AI_SLIME_RANGED_ON } from './arcade-ai-knobs';
import { ARCADE_AI_SLIME_ON, ARCADE_AI_SLIME_RANGE_PX, slimePlantWanted } from './arcade-slime';

const puddle = { kind: TrapKind.puddle, x: 0, y: 0, own: true, armIn: 0, left: 50 };
const want = (dist = 60, guard = false, traps = [] as (typeof puddle)[], hero: string = SLIME_OWNER) => slimePlantWanted(hero, dist, guard, traps, true, true);

describe('slimePlantWanted', () => {
  it('is live by default (SIM_VERSION 158)', () => {
    expect(ARCADE_AI_SLIME_ON).toBe(true);
    expect(slimePlantWanted(SLIME_OWNER, 60, false, [], true)).toBe(true);
    expect(slimePlantWanted(SLIME_OWNER, 60, false, [])).toBe(true);
  });
  it('is false with either flag off', () => {
    expect(slimePlantWanted(SLIME_OWNER, 60, false, [], false, true)).toBe(false);
    expect(slimePlantWanted(SLIME_OWNER, 60, false, [], true, false)).toBe(false);
  });
  it('plants for Ishimi when the foe is close, not guarding, and no own puddle lives', () => {
    expect(want()).toBe(true);
    expect(want(ARCADE_AI_SLIME_RANGE_PX)).toBe(true);
  });
  it('does not plant for another hero, a far foe, a guarding foe or with an own puddle', () => {
    expect(want(60, false, [], 'fiara')).toBe(false);
    expect(want(ARCADE_AI_SLIME_RANGE_PX + 1)).toBe(false);
    expect(want(60, true)).toBe(false);
    expect(want(60, false, [puddle])).toBe(false);
    expect(want(60, false, [{ ...puddle, own: false }])).toBe(true);
  });
  it('ranged knob (dark): a foe at ~250 px is planted on only with the knob injected on', () => {
    const at = (ranged: boolean, d: number) => slimePlantWanted(SLIME_OWNER, d, false, [], true, true, ranged);
    expect(ARCADE_AI_SLIME_RANGED_ON).toBe(false);
    expect(at(true, 250)).toBe(true);
    expect(at(false, 250)).toBe(false);
    expect(at(true, 301)).toBe(false);
    expect(at(true, 60)).toBe(at(false, 60));
  });
});
