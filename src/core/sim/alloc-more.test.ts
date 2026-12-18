import { describe, expect, it } from 'vitest';
import { allocEntity, freeEntity, isAlive, liveIds } from './alloc';
import {
  ABIL_STRIDE, ARCADE_E, ASSIST_E, EntityFlag, F64_FIELDS, I32_FIELDS, MAX_ENTITIES, STATUS_SLOTS, STATUS_STRIDE, World, createSimState,
} from './state';

const PER = STATUS_SLOTS * STATUS_STRIDE;

describe('alloc slot hygiene', () => {
  it('allocEntity zeroes every per-entity field of a dirty slot, leaving neighbours alone', () => {
    const s = createSimState(1, true, false, false, true);
    for (const f of F64_FIELDS) s[f].fill(3.5);
    for (const f of I32_FIELDS) s[f].fill(4);
    s.flags.fill(0);
    s.status.fill(5);
    s.abil.fill(6);
    s.arcade.fill(7);
    s.assist.fill(8);
    expect(allocEntity(s)).toBe(0);
    for (const f of F64_FIELDS) {
      expect(s[f][0]).toBe(0);
      expect(s[f][1]).toBe(3.5);
    }
    for (const f of I32_FIELDS) {
      if (f === 'flags' || f === 'spawnTick') continue;
      expect(s[f][0]).toBe(0);
      expect(s[f][1]).toBe(4);
    }
    expect(Array.from(s.status.subarray(0, PER)).every((v) => v === 0)).toBe(true);
    expect(s.status[PER]).toBe(5);
    expect(Array.from(s.abil.subarray(0, ABIL_STRIDE)).every((v) => v === 0)).toBe(true);
    expect(s.abil[ABIL_STRIDE]).toBe(6);
    expect(Array.from(s.arcade.subarray(0, ARCADE_E)).every((v) => v === 0)).toBe(true);
    expect(s.arcade[ARCADE_E]).toBe(7);
    expect(Array.from(s.assist.subarray(0, ASSIST_E)).every((v) => v === 0)).toBe(true);
    expect(s.assist[ASSIST_E]).toBe(8);
  });

  it('allocEntity sets exactly the alive flag and stamps spawnTick from the clock', () => {
    const s = createSimState(1);
    s.world[World.tick] = 12;
    const id = allocEntity(s);
    expect(s.flags[id]).toBe(EntityFlag.alive);
    expect(s.spawnTick[id]).toBe(12);
    expect(s.world[World.nextId]).toBe(1);
  });

  it('freeEntity clears abil, arcade, assist and scalar fields of that id only', () => {
    const s = createSimState(1, true, false, false, true);
    const a = allocEntity(s);
    const b = allocEntity(s);
    for (const f of F64_FIELDS) { s[f][a] = 2; s[f][b] = 2; }
    s.abil.fill(6);
    s.arcade.fill(7);
    s.assist.fill(8);
    freeEntity(s, a);
    expect(isAlive(s, a)).toBe(false);
    expect(isAlive(s, b)).toBe(true);
    for (const f of F64_FIELDS) {
      expect(s[f][a]).toBe(0);
      expect(s[f][b]).toBe(2);
    }
    expect(s.abil[a * ABIL_STRIDE + ABIL_STRIDE - 1]).toBe(0);
    expect(s.abil[b * ABIL_STRIDE]).toBe(6);
    expect(s.arcade[a * ARCADE_E + ARCADE_E - 1]).toBe(0);
    expect(s.arcade[b * ARCADE_E]).toBe(7);
    expect(s.assist[a * ASSIST_E + ASSIST_E - 1]).toBe(0);
    expect(s.assist[b * ASSIST_E]).toBe(8);
  });

  it('freeEntity rejects out-of-range ids without touching state, and frees the last slot', () => {
    const s = createSimState(1);
    for (let i = 0; i < MAX_ENTITIES; i++) allocEntity(s);
    freeEntity(s, -1);
    freeEntity(s, MAX_ENTITIES);
    expect(liveIds(s)).toHaveLength(MAX_ENTITIES);
    freeEntity(s, MAX_ENTITIES - 1);
    expect(isAlive(s, MAX_ENTITIES - 1)).toBe(false);
    expect(liveIds(s)).toHaveLength(MAX_ENTITIES - 1);
    expect(allocEntity(s)).toBe(MAX_ENTITIES - 1);
  });

  it('isAlive tests only the alive bit', () => {
    const s = createSimState(1);
    s.flags[3] = EntityFlag.frozen;
    expect(isAlive(s, 3)).toBe(false);
    s.flags[3] = EntityFlag.frozen | EntityFlag.alive;
    expect(isAlive(s, 3)).toBe(true);
    expect(liveIds(s)).toEqual([3]);
  });
});
