import { describe, expect, it } from 'vitest';
import { allocEntity, freeEntity, isAlive, liveIds } from './alloc';
import { flagBit } from '../flags';
import {
  ABIL_STRIDE, ARCADE_E, EntityFlag, F64_FIELDS, I32_FIELDS, MAX_ENTITIES, STATUS_SLOTS, STATUS_STRIDE, World as W,
  createSimState,
} from './state';

describe('alloc mutation guards', () => {
  it('alloc sets exactly the alive flag and zeroes every per-entity field of the slot only', () => {
    const s = createSimState(1);
    for (const f of F64_FIELDS) s[f].fill(3);
    for (const f of I32_FIELDS) if (f !== 'flags') s[f].fill(3);
    s.status.fill(3);
    s.abil.fill(3);
    const id = allocEntity(s);
    expect(id).toBe(0);
    for (const f of F64_FIELDS) {
      expect(s[f][0]).toBe(0);
      expect(s[f][1]).toBe(3);
    }
    for (const f of I32_FIELDS) {
      if (f === 'flags') continue;
      expect(s[f][0]).toBe(0);
      expect(s[f][1]).toBe(3);
    }
    expect(s.flags[0]).toBe(EntityFlag.alive);
    const per = STATUS_SLOTS * STATUS_STRIDE;
    expect(s.status[0]).toBe(0);
    expect(s.status[per - 1]).toBe(0);
    expect(s.status[per]).toBe(3);
    expect(s.abil[0]).toBe(0);
    expect(s.abil[ABIL_STRIDE - 1]).toBe(0);
    expect(s.abil[ABIL_STRIDE]).toBe(3);
  });

  it('spawnTick takes the game clock and nextId counts allocations', () => {
    const c = createSimState(1);
    c.world[W.tick] = 12;
    const id = allocEntity(c);
    expect(c.spawnTick[id]).toBe(12);
    expect(c.world[W.nextId]).toBe(1);
    allocEntity(c);
    expect(c.world[W.nextId]).toBe(2);
    freeEntity(c, 0);
    expect(c.world[W.nextId]).toBe(2);
  });

  it('free clears the slot and arcade block range only, leaving neighbours', () => {
    const s = createSimState(1, true);
    s.world[W.flags] = flagBit('rulesetArcade');
    for (let i = 0; i < 3; i++) allocEntity(s);
    s.arcade.fill(7, 0, 3 * ARCADE_E);
    s.status.fill(5, 0, 3 * STATUS_SLOTS * STATUS_STRIDE);
    s.abil.fill(5, 0, 3 * ABIL_STRIDE);
    freeEntity(s, 1);
    expect(s.arcade[ARCADE_E - 1]).toBe(7);
    expect(s.arcade[ARCADE_E]).toBe(0);
    expect(s.arcade[2 * ARCADE_E - 1]).toBe(0);
    expect(s.arcade[2 * ARCADE_E]).toBe(7);
    const per = STATUS_SLOTS * STATUS_STRIDE;
    expect(s.status[per]).toBe(0);
    expect(s.status[2 * per - 1]).toBe(0);
    expect(s.status[per - 1]).toBe(5);
    expect(s.status[2 * per]).toBe(5);
    expect(s.abil[ABIL_STRIDE]).toBe(0);
    expect(s.abil[2 * ABIL_STRIDE - 1]).toBe(0);
    expect(s.abil[ABIL_STRIDE - 1]).toBe(5);
    expect(s.abil[2 * ABIL_STRIDE]).toBe(5);
    expect(isAlive(s, 1)).toBe(false);
    expect(isAlive(s, 0)).toBe(true);
    expect(isAlive(s, 2)).toBe(true);
  });

  it('free rejects out-of-range ids and dead slots without touching data', () => {
    const s = createSimState(1);
    allocEntity(s);
    s.hp[MAX_ENTITIES - 1] = 9;
    s.hp[0] = 4;
    freeEntity(s, -1);
    freeEntity(s, MAX_ENTITIES);
    freeEntity(s, MAX_ENTITIES - 1);
    expect(s.hp[MAX_ENTITIES - 1]).toBe(9);
    expect(isAlive(s, 0)).toBe(true);
    freeEntity(s, 0);
    expect(s.hp[0]).toBe(0);
  });

  it('isAlive tests the alive bit only and liveIds is ascending and complete', () => {
    const s = createSimState(1);
    s.flags[4] = ~EntityFlag.alive;
    expect(isAlive(s, 4)).toBe(false);
    s.flags[4] = EntityFlag.alive | 6;
    s.flags[2] = EntityFlag.alive;
    s.flags[MAX_ENTITIES - 1] = EntityFlag.alive;
    expect(liveIds(s)).toEqual([2, 4, MAX_ENTITIES - 1]);
  });
});
