import { describe, expect, it } from 'vitest';
import { TrapKind } from '../../data/arcade';
import { MAW_OWNER } from '../../data/arcade-traps';
import { ARCADE_AI_MAW_MAX_PX, ARCADE_AI_MAW_MIN_PX, ARCADE_AI_MAW_ON, mawPlantWanted } from './arcade-maw';

const box = (cx: number, cy = 300) => ({ x: cx - 20, y: cy - 20, w: 40, h: 40 });
const self = box(400);
const spike = { kind: TrapKind.spike, x: 0, y: 0, own: true, armIn: 0, left: 100 };
const want = (opp = box(400 + 110), o: { guard?: boolean; root?: number; traps?: (typeof spike)[]; hero?: string } = {}) =>
  mawPlantWanted(o.hero ?? MAW_OWNER, self, opp, o.guard ?? false, o.root ?? 0, o.traps ?? [], true, true);

describe('mawPlantWanted', () => {
  it('is live by default', () => {
    expect(ARCADE_AI_MAW_ON).toBe(true);
    expect(mawPlantWanted(MAW_OWNER, self, box(510), false, 0, [])).toBe(true);
    expect(mawPlantWanted(MAW_OWNER, self, box(510), false, 0, [], false, false)).toBe(false);
  });
  it('is false with either flag off', () => {
    expect(mawPlantWanted(MAW_OWNER, self, box(510), false, 0, [], false, true)).toBe(false);
    expect(mawPlantWanted(MAW_OWNER, self, box(510), false, 0, [], true, false)).toBe(false);
  });
  it('plants for Sindarosa on a foe in the step-in band', () => {
    expect(want()).toBe(true);
    expect(want(box(400 + ARCADE_AI_MAW_MIN_PX))).toBe(true);
    expect(want(box(400 + ARCADE_AI_MAW_MAX_PX))).toBe(true);
  });
  it('is false for another hero, a guarding foe or a live own maw', () => {
    expect(want(undefined, { hero: 'fiara' })).toBe(false);
    expect(want(undefined, { guard: true })).toBe(false);
    expect(want(undefined, { traps: [spike] })).toBe(false);
    expect(want(undefined, { traps: [{ ...spike, own: false }] })).toBe(true);
  });
  it('is false for a foe too far, or too close unless rooted', () => {
    expect(want(box(400 + ARCADE_AI_MAW_MAX_PX + 1))).toBe(false);
    expect(want(box(400 + ARCADE_AI_MAW_MAX_PX + 1), { root: 30 })).toBe(false);
    expect(want(box(400 + ARCADE_AI_MAW_MIN_PX - 1))).toBe(false);
    expect(want(box(400 + ARCADE_AI_MAW_MIN_PX - 1), { root: 30 })).toBe(true);
  });
});
