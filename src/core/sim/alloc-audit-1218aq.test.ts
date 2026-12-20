import { describe, expect, it } from 'vitest';
import { allocEntity, freeEntity, isAlive, liveIds } from './alloc';
import { ARCADE_E, ASSIST_E, createSimState, EntityFlag, MAX_ENTITIES, World as W } from './state';

describe('alloc audit 1218aq', () => {
  it('allocates the lowest free id, counts and stamps spawn tick', () => {
    const s = createSimState(1);
    s.world[W.tick] = 7;
    expect(allocEntity(s)).toBe(0);
    expect(allocEntity(s)).toBe(1);
    expect(allocEntity(s)).toBe(2);
    expect(s.world[W.nextId]).toBe(3);
    expect(s.spawnTick[2]).toBe(7);
    expect(s.flags[0]).toBe(EntityFlag.alive);
    freeEntity(s, 1);
    expect(allocEntity(s)).toBe(1);
    expect(liveIds(s)).toEqual([0, 1, 2]);
  });

  it('returns -1 when full', () => {
    const s = createSimState(1);
    for (let i = 0; i < MAX_ENTITIES; i++) allocEntity(s);
    expect(allocEntity(s)).toBe(-1);
    expect(liveIds(s).length).toBe(MAX_ENTITIES);
  });

  it('freeEntity ignores bad ids and clears arcade and assist slots', () => {
    const s = createSimState(1, true, false, false, true);
    const a = allocEntity(s);
    const b = allocEntity(s);
    s.arcade[b * ARCADE_E] = 5;
    s.assist[b * ASSIST_E] = 2;
    s.abil[b] = 3;
    s.status[b] = 4;
    s.arcade[a * ARCADE_E] = 6;
    freeEntity(s, -1);
    freeEntity(s, MAX_ENTITIES);
    freeEntity(s, 40);
    expect(isAlive(s, a)).toBe(true);
    freeEntity(s, b);
    expect(isAlive(s, b)).toBe(false);
    expect(s.arcade[b * ARCADE_E]).toBe(0);
    expect(s.assist[b * ASSIST_E]).toBe(0);
    expect(s.arcade[a * ARCADE_E]).toBe(6);
    expect(s.spawnTick[b]).toBe(0);
  });
});
