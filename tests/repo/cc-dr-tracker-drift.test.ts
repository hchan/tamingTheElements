import { describe, expect, it } from 'vitest';
import { CC_DR_RESET_TICKS, CC_RESISTED_KIND, CC_STARTED_KIND } from '../../src/game/hud/cc-dr-tracker';
import { CC_DR_RESET_TICKS as BARREL_RESET } from '../../src/core';
import { CC_DR_RESET_TICKS as CORE_RESET, CcBucket, CcKind, CcResist } from '../../src/core/data/arcade';
import { SimEventKind } from '../../src/core/sim/events';

// src/game/hud/cc-dr-tracker.ts keeps copies of core constants (the reset window comes from the core barrel).
describe('cc-dr-tracker: copied core constants', () => {
  it('match the sim', () => {
    expect(CC_DR_RESET_TICKS).toBe(CORE_RESET);
    expect(BARREL_RESET).toBe(CORE_RESET);
    expect(CC_STARTED_KIND).toBe(SimEventKind.ccStarted);
    expect(CC_RESISTED_KIND).toBe(SimEventKind.ccResisted);
    expect(CcResist.immune).toBe(0);
    expect([CcKind.daze, CcKind.iced, CcKind.downed, CcKind.silenced]).toEqual([1, 2, 3, 4]);
    expect([CcBucket.disorient, CcBucket.incapacitate, CcBucket.stun, CcBucket.silence]).toEqual([0, 1, 2, 3]);
  });
});
