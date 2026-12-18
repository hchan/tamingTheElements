import { describe, expect, it } from 'vitest';
import { allocEntity } from '../alloc';
import { NO_COMMAND } from '../commands';
import { EntityKind, STATUS_SLOTS, World as W } from '../state';
import { step } from '../step';
import { createWorld, type SimWorld } from '../world';
import {
  applyBuff, applyTimedStatus, clearStatuses, damageDecreasePct, hasStatus, listStatuses, reduceDamage, removeStatus,
  StatusId, SUPER_MAG_SCALE, thornsDamageOf,
} from './status';

function rig(speed = 5) {
  const world = createWorld(1);
  const s = world.state;
  const id = allocEntity(s);
  s.kind[id] = EntityKind.character;
  s.speed[id] = speed;
  return { world, id, s };
}
const run = (w: SimWorld, n: number) => {
  for (let i = 0; i < n; i++) step(w, [NO_COMMAND, NO_COMMAND]);
};

describe('status more: mutation-killing assertions', () => {
  it('applyBuff records the explicit source id and defaults to the target', () => {
    const { world, id, s } = rig();
    applyBuff(world, id, 'adrenaline', 7);
    applyBuff(world, id, 'adrenaline');
    const l = listStatuses(s, id);
    expect([l[0]?.sourceId, l[1]?.sourceId]).toEqual([7, id]);
  });

  it('applyBuff returns false and changes nothing for a non-buff slug', () => {
    const { world, id, s } = rig();
    expect(applyBuff(world, id, 'fire-heal')).toBe(false);
    expect(listStatuses(s, id)).toHaveLength(0);
    expect(s.speed[id]).toBe(5);
  });

  it('a full slot block refuses a buff without touching speed', () => {
    const { world, id, s } = rig();
    for (let i = 0; i < STATUS_SLOTS; i++) applyBuff(world, id, 'adrenaline');
    const speed = s.speed[id];
    expect(applyBuff(world, id, 'adrenaline')).toBe(false);
    expect(s.speed[id]).toBe(speed);
    expect(applyTimedStatus(world, id, StatusId.superSpeed, 1, 10, 3)).toBe(false);
    expect(s.speed[id]).toBe(speed);
  });

  it('applyTimedStatus stores expiry = tick + ticks, source, and the scaled magnitude', () => {
    const { world, id, s } = rig();
    run(world, 3);
    expect(applyTimedStatus(world, id, StatusId.superSpeed, 4, 20, 2.5)).toBe(true);
    const [st] = listStatuses(s, id);
    expect(st).toMatchObject({
      id: StatusId.superSpeed, sourceId: 4, startTick: s.world[W.tick], expireTick: (s.world[W.tick] ?? 0) + 20,
      magnitude: 2.5 * SUPER_MAG_SCALE,
    });
    expect(s.speed[id]).toBe(7.5);
  });

  it('a timed super status expires exactly at its tick and restores the fractional speed', () => {
    const { world, id, s } = rig();
    applyTimedStatus(world, id, StatusId.superSpeed, id, 10, 2.5);
    run(world, 10);
    expect(s.speed[id]).toBe(7.5);
    run(world, 1);
    expect(s.speed[id]).toBe(5);
    expect(listStatuses(s, id)).toHaveLength(0);
  });

  it('super slow (the highest restoring id) is restored at expiry', () => {
    const { world, id, s } = rig();
    applyTimedStatus(world, id, StatusId.superSlow, id, 5, -2);
    expect(s.speed[id]).toBe(3);
    run(world, 5);
    expect(s.speed[id]).toBe(3);
    run(world, 1);
    expect(s.speed[id]).toBe(5);
  });

  it('ids above superSlow never restore speed', () => {
    const { world, id, s } = rig();
    applyTimedStatus(world, id, StatusId.dazed, id, 3, 4);
    run(world, 4);
    expect(listStatuses(s, id)).toHaveLength(0);
    expect(s.speed[id]).toBe(9);
  });

  it('super armour reduces damage by 50 percent and stacks with adrenaline', () => {
    const { world, id, s } = rig();
    applyTimedStatus(world, id, StatusId.superArmour, id, 50, 0);
    expect(damageDecreasePct(s, id)).toBe(50);
    expect(reduceDamage(s, id, 40)).toBe(20);
    applyBuff(world, id, 'adrenaline');
    expect(damageDecreasePct(s, id)).toBe(75);
  });

  it('reduceDamage floors at zero when stacked decreases exceed 100 percent', () => {
    const { world, id, s } = rig();
    applyBuff(world, id, 'rock-armour');
    applyBuff(world, id, 'rock-armour');
    expect(damageDecreasePct(s, id)).toBe(150);
    expect(reduceDamage(s, id, 10)).toBe(0);
  });

  it('thornsDamageOf counts only molten-hide, per stack', () => {
    const { world, id, s } = rig();
    expect(thornsDamageOf(s, id)).toBe(0);
    applyBuff(world, id, 'rock-armour');
    expect(thornsDamageOf(s, id)).toBe(0);
    applyBuff(world, id, 'molten-hide');
    expect(thornsDamageOf(s, id)).toBe(4);
    applyBuff(world, id, 'molten-hide');
    expect(thornsDamageOf(s, id)).toBe(8);
  });

  it('removeStatus returns false when absent and true when it removes only the first match', () => {
    const { world, id, s } = rig();
    expect(removeStatus(s, id, StatusId.adrenaline)).toBe(false);
    applyBuff(world, id, 'adrenaline');
    applyBuff(world, id, 'adrenaline');
    expect(removeStatus(s, id, StatusId.adrenaline)).toBe(true);
    expect(listStatuses(s, id)).toHaveLength(1);
    expect(hasStatus(s, id, StatusId.adrenaline)).toBe(true);
    expect(removeStatus(s, id, StatusId.adrenaline)).toBe(true);
    expect(hasStatus(s, id, StatusId.adrenaline)).toBe(false);
    expect(s.speed[id]).toBe(15);
  });

  it('a freed slot is reused before higher ones (lowest free slot)', () => {
    const { world, id, s } = rig();
    applyBuff(world, id, 'adrenaline');
    applyBuff(world, id, 'rock-armour');
    removeStatus(s, id, StatusId.adrenaline);
    applyBuff(world, id, 'fire-dance');
    expect(listStatuses(s, id).map((x) => x.id)).toEqual([StatusId.fireDance, StatusId.rockArmour]);
  });

  it('clearStatuses empties every slot including the last, and spares the neighbour', () => {
    const { world, id, s } = rig();
    const other = allocEntity(s);
    for (let i = 0; i < STATUS_SLOTS; i++) {
      applyBuff(world, id, 'fire-dance');
      applyBuff(world, other, 'fire-dance');
    }
    clearStatuses(s, id);
    expect(listStatuses(s, id)).toHaveLength(0);
    expect(listStatuses(s, other)).toHaveLength(STATUS_SLOTS);
  });
});
