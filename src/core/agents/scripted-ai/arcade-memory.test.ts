import { describe, expect, it } from 'vitest';
import { NO_PLAN, ARCADE_AI_EASY_READY_DELAY } from './arcade-ai';
import { FRESH, Mem } from './arcade-memory';

describe('ArcadeTactics memory layout', () => {
  it('has one fresh value per slot, ending at the last slot', () => {
    expect(Mem.want1).toBe(25);
    expect(FRESH).toHaveLength(Mem.want1 + 1);
  });

  it('pins the slot order (it is the saved format)', () => {
    expect([Mem.superSince, Mem.plan, Mem.hpChangeAt, Mem.reflexAt, Mem.runStill, Mem.openAt, Mem.want0]).toEqual([0, 4, 9, 11, 22, 23, 24]);
  });

  it('starts fresh with the documented sentinels', () => {
    expect(FRESH[Mem.superSince]).toBe(-1);
    expect(FRESH[Mem.threatSince]).toBe(-1);
    expect(FRESH[Mem.plan]).toBe(NO_PLAN);
    expect(FRESH[Mem.style]).toBe(-1);
    expect(FRESH[Mem.reflexAt]).toBe(-1000);
    expect(FRESH[Mem.openAt]).toBe(-1000);
    expect(FRESH[Mem.lastDist]).toBe(-1);
    expect(FRESH[Mem.want0]).toBe(ARCADE_AI_EASY_READY_DELAY);
    expect(FRESH[Mem.want1]).toBe(ARCADE_AI_EASY_READY_DELAY);
  });

  it('is zero in every other slot', () => {
    const sentinels = new Set<number>([Mem.superSince, Mem.threatSince, Mem.plan, Mem.style, Mem.reflexAt, Mem.openAt, Mem.lastDist, Mem.want0, Mem.want1]);
    FRESH.forEach((v, i) => {
      if (!sentinels.has(i)) expect(v, `slot ${String(i)}`).toBe(0);
    });
  });
});
