import { describe, expect, it } from 'vitest';
import { allocEntity, freeEntity, isAlive, liveIds } from './alloc';
import { ABIL_STRIDE, ARCADE_E, ASSIST_E, EntityFlag, MAX_ENTITIES, STATUS_SLOTS, STATUS_STRIDE, World as W, createSimState } from './state';

describe('alloc audit 1218s', () => {
  it('allocs lowest free id, stamps spawnTick and bumps nextId; full returns -1', () => {
    const s = createSimState(0);
    s.world[W.tick] = 9;
    const n0 = s.world[W.nextId] as number;
    expect(allocEntity(s)).toBe(0);
    expect(allocEntity(s)).toBe(1);
    expect(s.spawnTick[1]).toBe(9);
    expect(s.flags[1]).toBe(EntityFlag.alive);
    expect(s.world[W.nextId]).toBe(n0 + 2);
    freeEntity(s, 0);
    expect(allocEntity(s)).toBe(0);
    for (let i = 2; i < MAX_ENTITIES; i++) allocEntity(s);
    const n = s.world[W.nextId];
    expect(allocEntity(s)).toBe(-1);
    expect(s.world[W.nextId]).toBe(n);
    expect(liveIds(s)).toHaveLength(MAX_ENTITIES);
  });
  it('clears only the freed slot across status, abil, arcade and assist blocks', () => {
    const s = createSimState(0, true, false, false, true);
    const a = allocEntity(s);
    const b = allocEntity(s);
    const per = STATUS_SLOTS * STATUS_STRIDE;
    for (const id of [a, b]) {
      s.status[id * per] = 5; s.status[(id + 1) * per - 1] = 6;
      s.abil[id * ABIL_STRIDE] = 7; s.abil[(id + 1) * ABIL_STRIDE - 1] = 8;
      s.arcade[id * ARCADE_E] = 9; s.arcade[(id + 1) * ARCADE_E - 1] = 10;
      s.assist[id * ASSIST_E] = 11; s.assist[(id + 1) * ASSIST_E - 1] = 12;
      s.hp[id] = 3;
    }
    freeEntity(s, a);
    expect(isAlive(s, a)).toBe(false);
    expect(s.hp[a]).toBe(0);
    expect([s.status[a * per], s.status[(a + 1) * per - 1], s.abil[a * ABIL_STRIDE], s.abil[(a + 1) * ABIL_STRIDE - 1]]).toEqual([0, 0, 0, 0]);
    expect([s.arcade[a * ARCADE_E], s.arcade[(a + 1) * ARCADE_E - 1], s.assist[a * ASSIST_E], s.assist[(a + 1) * ASSIST_E - 1]]).toEqual([0, 0, 0, 0]);
    expect([s.status[b * per], s.status[(b + 1) * per - 1], s.abil[b * ABIL_STRIDE], s.abil[(b + 1) * ABIL_STRIDE - 1], s.hp[b]]).toEqual([5, 6, 7, 8, 3]);
    expect([s.arcade[b * ARCADE_E], s.arcade[(b + 1) * ARCADE_E - 1], s.assist[b * ASSIST_E], s.assist[(b + 1) * ASSIST_E - 1]]).toEqual([9, 10, 11, 12]);
    expect(liveIds(s)).toEqual([b]);
  });
  it('freeEntity ignores out-of-range and dead ids', () => {
    const s = createSimState(0);
    s.hp[0] = 4;
    freeEntity(s, -1);
    freeEntity(s, MAX_ENTITIES);
    freeEntity(s, 0);
    expect(s.hp[0]).toBe(4);
    expect(isAlive(s, MAX_ENTITIES - 1)).toBe(false);
  });
});
