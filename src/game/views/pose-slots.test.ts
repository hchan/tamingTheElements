import { describe, expect, it } from 'vitest';
import { SLOTS } from './pose-layer-types';
import { PoseSlots } from './pose-slots';

describe('PoseSlots', () => {
  it('allocates every per-slot array at SLOTS length (base at 4x)', () => {
    const s = new PoseSlots();
    for (const k of ['have', 'moving', 'team', 'elem', 'lx', 'ly', 'phase', 'move', 'lean', 'guard', 'kind', 'kindAt', 'kindFxAt', 'kindDir', 'kindPower', 'edge', 'edgeAt', 'face', 'hflip', 'back', 'backSide', 'bakedBack', 'simX', 'mRot', 'mOy', 'mAlpha', 'spriteOf'] as const) {
      expect(s[k].length, k).toBe(SLOTS);
    }
    expect(s.base.length).toBe(SLOTS * 4);
  });

  it('starts with the documented non-zero defaults', () => {
    const s = new PoseSlots();
    expect(s.team.every((v) => v === -1)).toBe(true);
    expect(s.backSide.every((v) => v === 1)).toBe(true);
    expect(s.mAlpha.every((v) => v === 1)).toBe(true);
    expect(s.spriteOf.every((v) => v === '')).toBe(true);
    expect(s.have.every((v) => v === 0)).toBe(true);
    expect(s.lx.every((v) => v === 0)).toBe(true);
  });

  it('keeps boundary slots independent and wraps typed-array element widths', () => {
    const s = new PoseSlots();
    s.have[0] = 1;
    s.have[SLOTS - 1] = 257; // Uint8 wraps
    s.team[SLOTS - 1] = 1;
    expect(s.have[SLOTS - 1]).toBe(1);
    expect(s.have[1]).toBe(0);
    expect(s.team[0]).toBe(-1);
    s.base[SLOTS * 4 - 1] = 2.5;
    expect(s.base[SLOTS * 4 - 1]).toBe(2.5);
    expect(s.base[SLOTS * 4]).toBeUndefined();
  });

  it('gives each instance its own storage', () => {
    const a = new PoseSlots();
    const b = new PoseSlots();
    a.lx[3] = 9;
    a.spriteOf[3] = 'x';
    expect(b.lx[3]).toBe(0);
    expect(b.spriteOf[3]).toBe('');
  });
});
