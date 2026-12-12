import { describe, expect, it } from 'vitest';
import { TrapKind } from '../../data/arcade';
import { URCHIN_OWNER } from '../../data/arcade-traps';
import { ARCADE_AI_URCHIN_MAX_PX, ARCADE_AI_URCHIN_MIN_PX, ARCADE_AI_URCHIN_ON, urchinPlantWanted } from './arcade-urchin';

const box = (cx: number, cy = 300) => ({ x: cx - 20, y: cy - 20, w: 40, h: 40 });
const self = box(400);
const spike = { kind: TrapKind.spike, x: 0, y: 0, own: true, armIn: 0, left: 100 };
const want = (opp = box(400 + 110), o: { guard?: boolean; traps?: (typeof spike)[]; hero?: string } = {}) =>
  urchinPlantWanted(o.hero ?? URCHIN_OWNER, self, opp, o.guard ?? false, o.traps ?? [], true, true);

describe('urchinPlantWanted', () => {
  it('is live by default', () => {
    expect(ARCADE_AI_URCHIN_ON).toBe(true);
    expect(urchinPlantWanted(URCHIN_OWNER, self, box(510), false, [])).toBe(true);
    expect(urchinPlantWanted(URCHIN_OWNER, self, box(510), false, [], false, false)).toBe(false);
  });
  it('is false with either flag off', () => {
    expect(urchinPlantWanted(URCHIN_OWNER, self, box(510), false, [], false, true)).toBe(false);
    expect(urchinPlantWanted(URCHIN_OWNER, self, box(510), false, [], true, false)).toBe(false);
  });
  it('plants for Morblass on an approaching foe in the band', () => {
    expect(want()).toBe(true);
    expect(want(box(400 + ARCADE_AI_URCHIN_MIN_PX))).toBe(true);
    expect(want(box(400 - ARCADE_AI_URCHIN_MAX_PX))).toBe(true);
  });
  it('is false for another hero, a guarding foe or a live own spike', () => {
    expect(want(undefined, { hero: 'fiara' })).toBe(false);
    expect(want(undefined, { guard: true })).toBe(false);
    expect(want(undefined, { traps: [spike] })).toBe(false);
    expect(want(undefined, { traps: [{ ...spike, own: false }] })).toBe(true);
  });
  it('is false for a foe too far or too close', () => {
    expect(want(box(400 + ARCADE_AI_URCHIN_MAX_PX + 1))).toBe(false);
    expect(want(box(400 + ARCADE_AI_URCHIN_MIN_PX - 1))).toBe(false);
  });
});
