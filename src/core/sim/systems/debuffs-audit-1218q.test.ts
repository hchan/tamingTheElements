import { describe, expect, it } from 'vitest';
import { allocEntity } from '../alloc';
import { EntityFlag, EntityKind, STATUS_SLOTS, World as W } from '../state';
import { createWorld } from '../world';
import { cleanseSlows, debuffSystem, hasSlow, onProjectileHit } from './debuffs';
import { applyBuff, applyTimedStatus, listStatuses, StatusId } from './status';

/** Entity 0 = caster, entity 1 = victim. */
function rig(speed: number, baseSpeed = speed) {
  const world = createWorld(1);
  const s = world.state;
  for (let i = 0; i < 2; i++) {
    const id = allocEntity(s);
    s.kind[id] = EntityKind.character;
    s.team[id] = i;
    s.hp[id] = 100;
    s.maxHp[id] = 100;
  }
  s.speed[1] = speed;
  s.baseSpeed[1] = baseSpeed;
  return { world, s };
}
const frozen = (s: ReturnType<typeof rig>['s'], id: number) => ((s.flags[id] ?? 0) & EntityFlag.frozen) !== 0;

describe('debuffs audit 1218q', () => {
  it('onProjectileHit: unknown slug and translucent victims change nothing; tornado records caster and timing', () => {
    const { world, s } = rig(5);
    s.world[W.tick] = 20;
    expect(onProjectileHit(world, 'fireball', 1, 0)).toBe(false);
    expect(listStatuses(s, 1)).toEqual([]);
    s.flags[1] = (s.flags[1] ?? 0) | EntityFlag.translucent;
    expect(onProjectileHit(world, 'tornado', 1, 0)).toBe(false);
    expect(onProjectileHit(world, 'ice-blast', 1, 0)).toBe(false);
    expect(frozen(s, 1)).toBe(false);
    expect(s.speed[1]).toBe(5);
    s.flags[1] &= ~EntityFlag.translucent;
    expect(onProjectileHit(world, 'tornado', 1, 0)).toBe(true);
    expect(frozen(s, 1)).toBe(true);
    expect(frozen(s, 0)).toBe(false);
    expect(listStatuses(s, 1)).toEqual([
      { id: StatusId.tornado, sourceId: 0, startTick: 20, expireTick: 170, magnitude: 0 },
    ]);
    expect(s.speed[1]).toBe(5);
  });

  it('ice blast slows by 2 for 150 ticks and clamps a negative speed to half the base speed', () => {
    const a = rig(5);
    a.s.world[W.tick] = 4;
    expect(onProjectileHit(a.world, 'ice-blast', 1, 0)).toBe(true);
    expect(a.s.speed[1]).toBe(3);
    expect(listStatuses(a.s, 1)).toEqual([
      { id: StatusId.iceBlast, sourceId: 0, startTick: 4, expireTick: 154, magnitude: 0 },
    ]);
    const b = rig(1, 6);
    onProjectileHit(b.world, 'ice-blast', 1, 0);
    expect(b.s.speed[1]).toBe(3);
    const c = rig(2, 6);
    onProjectileHit(c.world, 'ice-blast', 1, 0);
    expect(c.s.speed[1]).toBe(0);
    const d = rig(0.5, 6);
    onProjectileHit(d.world, 'ice-blast', 1, 0);
    expect(d.s.speed[1]).toBe(3);
  });

  it('debuffSystem expires exactly at the expire tick and restores speed (snap below 0.2, else add back)', () => {
    const { world, s } = rig(5);
    s.world[W.tick] = 0;
    onProjectileHit(world, 'ice-blast', 1, 0);
    onProjectileHit(world, 'tornado', 1, 0);
    s.world[W.tick] = 149;
    debuffSystem(world);
    expect(listStatuses(s, 1).length).toBe(2);
    s.world[W.tick] = 150;
    debuffSystem(world);
    expect(listStatuses(s, 1)).toEqual([]);
    expect(s.speed[1]).toBe(5);
    expect(frozen(s, 1)).toBe(false);

    const snap = rig(5, 8);
    onProjectileHit(snap.world, 'ice-blast', 1, 0);
    snap.s.speed[1] = 0.1;
    snap.s.world[W.tick] = 150;
    debuffSystem(snap.world);
    expect(snap.s.speed[1]).toBe(8);
    const edge = rig(5, 8);
    onProjectileHit(edge.world, 'ice-blast', 1, 0);
    edge.s.speed[1] = 0.2;
    edge.s.world[W.tick] = 150;
    debuffSystem(edge.world);
    expect(edge.s.speed[1]).toBe(2.2);
  });

  it('debuffSystem with a dead caster clears the slot but leaves the victim frozen and slowed; buffs are untouched', () => {
    const { world, s } = rig(5);
    onProjectileHit(world, 'ice-blast', 1, 0);
    onProjectileHit(world, 'tornado', 1, 0);
    applyBuff(world, 1, 'adrenaline');
    s.flags[0] = (s.flags[0] ?? 0) & ~EntityFlag.alive;
    s.world[W.tick] = 150;
    debuffSystem(world);
    expect(frozen(s, 1)).toBe(true);
    expect(s.speed[1]).toBe(8);
    expect(listStatuses(s, 1).map((x) => x.id)).toEqual([StatusId.adrenaline]);
  });

  it('cleanseSlows restores ice and tidal slows, counts without changing, and leaves other statuses; hasSlow sees both', () => {
    const { world, s } = rig(5, 9);
    expect(hasSlow(s.status, 1)).toBe(false);
    onProjectileHit(world, 'ice-blast', 1, 0);
    applyTimedStatus(world, 1, StatusId.superSlow, 0, 100, -1.5);
    applyBuff(world, 1, 'fire-dance');
    expect(hasSlow(s.status, 1)).toBe(true);
    expect(s.speed[1]).toBe(3 - 1.5 + 2);
    expect(cleanseSlows(world, 1, true)).toBe(2);
    expect(s.speed[1]).toBe(3.5);
    expect(cleanseSlows(world, 1)).toBe(2);
    expect(s.speed[1]).toBe(7);
    expect(listStatuses(s, 1).map((x) => x.id)).toEqual([StatusId.fireDance]);
    expect(hasSlow(s.status, 1)).toBe(false);
    expect(cleanseSlows(world, 1)).toBe(0);
    const low = rig(5, 9);
    onProjectileHit(low.world, 'ice-blast', 1, 0);
    low.s.speed[1] = 0.1;
    expect(cleanseSlows(low.world, 1)).toBe(1);
    // SIM_VERSION 191: a Cleanse gives back exactly the 2 the Ice Blast took, with no snap to the base speed (a snap left a
    // speed boost when other slows made up the rest).
    expect(low.s.speed[1]).toBeCloseTo(2.1, 10);
    expect(hasSlow(low.s.status, 0)).toBe(false);
    const tidal = rig(5);
    applyTimedStatus(tidal.world, 1, StatusId.superSlow, 0, 100, -1);
    expect(hasSlow(tidal.s.status, 1)).toBe(true);
  });

  it('a full slot block neither slows nor records a slot (Ice Blast fix 2026-12-19)', () => {
    const { world, s } = rig(20);
    for (let i = 0; i < STATUS_SLOTS; i++) applyBuff(world, 1, 'adrenaline');
    const before = listStatuses(s, 1).length;
    expect(onProjectileHit(world, 'ice-blast', 1, 0)).toBe(false);
    expect(listStatuses(s, 1).length).toBe(before);
    expect(before).toBe(STATUS_SLOTS);
    expect(listStatuses(s, 2)).toEqual([]);
    expect(s.speed[1]).toBe(20 + 5 * STATUS_SLOTS);
  });
});
