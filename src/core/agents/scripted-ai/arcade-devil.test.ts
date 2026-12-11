import { describe, expect, it } from 'vitest';
import { TrapKind } from '../../data/arcade';
import { DEVIL_OWNER } from '../../data/arcade-traps';
import { ARCADE_AI_DEVIL_MAX_PX, ARCADE_AI_DEVIL_MIN_PX, ARCADE_AI_DEVIL_ON, devilPlantWanted } from './arcade-devil';

const box = (cx: number, cy = 300) => ({ x: cx - 20, y: cy - 20, w: 40, h: 40 });
const self = box(400);
const gust = { kind: TrapKind.gust, x: 0, y: 0, own: true, armIn: 0, left: 100 };
const want = (opp = box(400 + 140), o: { guard?: boolean; traps?: (typeof gust)[]; hero?: string } = {}) =>
  devilPlantWanted(o.hero ?? DEVIL_OWNER, self, opp, o.guard ?? false, o.traps ?? [], true, true);

describe('devilPlantWanted', () => {
  it('is dark by default', () => {
    expect(ARCADE_AI_DEVIL_ON).toBe(false);
    expect(devilPlantWanted(DEVIL_OWNER, self, box(540), false, [], true)).toBe(false);
    expect(devilPlantWanted(DEVIL_OWNER, self, box(540), false, [])).toBe(false);
  });
  it('is false with either flag off', () => {
    expect(devilPlantWanted(DEVIL_OWNER, self, box(540), false, [], false, true)).toBe(false);
    expect(devilPlantWanted(DEVIL_OWNER, self, box(540), false, [], true, false)).toBe(false);
  });
  it('plants for Cyclonius on a foe in the band', () => {
    expect(want()).toBe(true);
    expect(want(box(400 + ARCADE_AI_DEVIL_MIN_PX))).toBe(true);
    expect(want(box(400 - ARCADE_AI_DEVIL_MAX_PX))).toBe(true);
  });
  it('is false for another hero, a guarding foe or a live own gust', () => {
    expect(want(undefined, { hero: 'fiara' })).toBe(false);
    expect(want(undefined, { guard: true })).toBe(false);
    expect(want(undefined, { traps: [gust] })).toBe(false);
    expect(want(undefined, { traps: [{ ...gust, own: false }] })).toBe(true);
  });
  it('is false for a foe in melee range or too far', () => {
    expect(want(box(400 + ARCADE_AI_DEVIL_MIN_PX - 1))).toBe(false);
    expect(want(box(400 + 30))).toBe(false);
    expect(want(box(400 + ARCADE_AI_DEVIL_MAX_PX + 1))).toBe(false);
  });
});
