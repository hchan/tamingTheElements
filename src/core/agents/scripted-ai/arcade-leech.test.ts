import { describe, expect, it } from 'vitest';
import { TrapKind } from '../../data/arcade';
import { LEECH_OWNER } from '../../data/arcade-traps';
import { ARCADE_AI_LEECH_ATTACH_PX, ARCADE_AI_LEECH_MIN_HP, ARCADE_AI_LEECH_ON, leechPlantWanted } from './arcade-leech';

const box = (cx: number, cy = 300) => ({ x: cx - 20, y: cy - 20, w: 40, h: 40 });
const self = box(400);
const puddle = { kind: TrapKind.puddle, x: 0, y: 0, own: true, armIn: 0, left: 100 };
const want = (opp = box(400 + 100), o: { guard?: boolean; hp?: number; traps?: (typeof puddle)[]; hero?: string } = {}) =>
  leechPlantWanted(o.hero ?? LEECH_OWNER, self, opp, o.guard ?? false, o.hp ?? 50, o.traps ?? [], true, true);

describe('leechPlantWanted', () => {
  it('is live by default (SIM_VERSION 165)', () => {
    expect(ARCADE_AI_LEECH_ON).toBe(true);
    expect(leechPlantWanted(LEECH_OWNER, self, box(500), false, 50, [])).toBe(true);
    expect(leechPlantWanted(LEECH_OWNER, self, box(900), false, 50, [])).toBe(false);
  });
  it('is false with either flag off', () => {
    expect(leechPlantWanted(LEECH_OWNER, self, box(500), false, 50, [], false, true)).toBe(false);
    expect(leechPlantWanted(LEECH_OWNER, self, box(500), false, 50, [], true, false)).toBe(false);
  });
  it('plants for Curomo on a foe within attach range', () => {
    expect(want()).toBe(true);
    expect(want(box(400))).toBe(true);
    expect(want(box(400 + ARCADE_AI_LEECH_ATTACH_PX))).toBe(true);
  });
  it('is false for another hero, a guarding foe, a live own puddle or low hp', () => {
    expect(want(undefined, { hero: 'fiara' })).toBe(false);
    expect(want(undefined, { guard: true })).toBe(false);
    expect(want(undefined, { traps: [puddle] })).toBe(false);
    expect(want(undefined, { traps: [{ ...puddle, own: false }] })).toBe(true);
    expect(want(undefined, { hp: ARCADE_AI_LEECH_MIN_HP })).toBe(false);
    expect(want(undefined, { hp: ARCADE_AI_LEECH_MIN_HP + 1 })).toBe(true);
  });
  it('is false for a foe beyond attach range', () => {
    expect(want(box(400 + ARCADE_AI_LEECH_ATTACH_PX + 1))).toBe(false);
  });
});
