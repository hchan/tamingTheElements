import { describe, expect, it } from 'vitest';
import { allocEntity } from '../alloc';
import { EntityFlag, EntityKind, STATUS_SLOTS, STATUS_STRIDE, World as W } from '../state';
import { createWorld } from '../world';
import {
  applyBuff, applyHeal, applyTimedStatus, clearStatuses, damageDecreasePct, hasStatus, isTranslucent, listStatuses,
  reduceDamage, removeStatus, statusBase, StatusField, StatusId, statusSlot, statusSystem, thornsDamageOf,
} from './status';

function rig() {
  const world = createWorld(1);
  const s = world.state;
  const a = allocEntity(s);
  const b = allocEntity(s);
  for (const id of [a, b]) {
    s.kind[id] = EntityKind.character;
    s.speed[id] = 5;
    s.hp[id] = 100;
    s.maxHp[id] = 150;
    s.healMult[id] = 2;
  }
  return { world, s, a, b };
}

describe('status audit 1218q', () => {
  it('applyBuff records source, ticks, magnitude and per-entity slots; rejects unknown and full', () => {
    const { world, s, a, b } = rig();
    s.world[W.tick] = 7;
    expect(applyBuff(world, a, 'nonsense')).toBe(false);
    expect(applyBuff(world, a, 'adrenaline', b)).toBe(true);
    expect(applyBuff(world, a, 'fire-dance')).toBe(true);
    expect(listStatuses(s, a)).toEqual([
      { id: StatusId.adrenaline, sourceId: b, startTick: 7, expireTick: 157, magnitude: 5 },
      { id: StatusId.fireDance, sourceId: a, startTick: 7, expireTick: 257, magnitude: 2 },
    ]);
    expect(listStatuses(s, b)).toEqual([]);
    expect(statusSlot(s, a, StatusId.fireDance)).toBe(1);
    expect(hasStatus(s, a, StatusId.rockArmour)).toBe(false);
    for (let i = 2; i < STATUS_SLOTS; i++) expect(applyBuff(world, a, 'adrenaline')).toBe(true);
    expect(applyBuff(world, a, 'adrenaline')).toBe(false);
    expect(s.speed[a]).toBe(5 + 5 * (STATUS_SLOTS - 1) + 2);
  });

  it('translucent buff sets the flag, thorns and super armour add decrease, thorns damage per status', () => {
    const { world, s, a, b } = rig();
    expect(isTranslucent(s, a)).toBe(false);
    applyBuff(world, a, 'fade');
    expect(isTranslucent(s, a)).toBe(true);
    expect(damageDecreasePct(s, a)).toBe(0);
    applyBuff(world, a, 'molten-hide');
    applyBuff(world, a, 'molten-hide');
    expect(thornsDamageOf(s, a)).toBe(8);
    expect(damageDecreasePct(s, a)).toBe(100);
    applyTimedStatus(world, a, StatusId.superArmour, a, 10, 0);
    expect(damageDecreasePct(s, a)).toBe(150);
    expect(thornsDamageOf(s, b)).toBe(0);
  });

  it('applyTimedStatus scales the magnitude, restores fractional speed on expiry and handles full slots', () => {
    const { world, s, a, b } = rig();
    s.world[W.tick] = 3;
    expect(applyTimedStatus(world, a, StatusId.superSpeed, b, 10, 2.5)).toBe(true);
    expect(listStatuses(s, a)[0]).toEqual({ id: StatusId.superSpeed, sourceId: b, startTick: 3, expireTick: 13, magnitude: 2500 });
    expect(s.speed[a]).toBe(7.5);
    s.world[W.tick] = 12;
    statusSystem(world);
    expect(s.speed[a]).toBe(7.5);
    s.world[W.tick] = 13;
    statusSystem(world);
    expect(s.speed[a]).toBe(5);
    expect(listStatuses(s, a)).toEqual([]);
    applyTimedStatus(world, a, StatusId.translucent, a, 5, 0);
    expect(isTranslucent(s, a)).toBe(true);
    for (let i = 1; i < STATUS_SLOTS; i++) applyTimedStatus(world, a, StatusId.superSlow, a, 5, -1);
    expect(applyTimedStatus(world, a, StatusId.superSlow, a, 5, -1)).toBe(false);
    expect(s.speed[a]).toBe(5 - (STATUS_SLOTS - 1));
  });

  it('statusSystem: translucency stays on a dead entity, ids above superSlow keep speed', () => {
    const { world, s, a, b } = rig();
    applyBuff(world, a, 'translucent-flame');
    applyBuff(world, b, 'translucent-flame');
    s.flags[b] = (s.flags[b] ?? 0) & ~EntityFlag.alive;
    applyTimedStatus(world, a, StatusId.dazed, a, 1, 4);
    expect(s.speed[a]).toBe(9);
    s.world[W.tick] = 10000;
    statusSystem(world);
    expect(isTranslucent(s, a)).toBe(false);
    expect(isTranslucent(s, b)).toBe(true);
    expect(s.speed[a]).toBe(9);
    expect(listStatuses(s, a)).toEqual([]);
  });

  it('applyHeal multiplies and caps; removeStatus/clearStatuses/statusBase address the right slots', () => {
    const { world, s, a, b } = rig();
    applyHeal(world, a, 'fire-heal');
    const healed = (s.hp[a] ?? 0) - 100;
    expect(healed).toBeGreaterThan(0);
    s.hp[b] = 149;
    applyHeal(world, b, 'fire-heal');
    expect(s.hp[b]).toBe(150);
    applyBuff(world, a, 'adrenaline');
    applyBuff(world, a, 'fire-dance');
    applyBuff(world, b, 'rock-armour');
    expect(statusBase(a, 1)).toBe((a * STATUS_SLOTS + 1) * STATUS_STRIDE);
    expect(s.status[statusBase(a, 1) + StatusField.id]).toBe(StatusId.fireDance);
    expect(removeStatus(s, a, StatusId.rockArmour)).toBe(false);
    expect(removeStatus(s, a, StatusId.adrenaline)).toBe(true);
    expect(statusSlot(s, a, StatusId.adrenaline)).toBe(-1);
    expect(hasStatus(s, a, StatusId.fireDance)).toBe(true);
    clearStatuses(s, a);
    expect(listStatuses(s, a)).toEqual([]);
    expect(hasStatus(s, b, StatusId.rockArmour)).toBe(true);
    expect(reduceDamage(s, b, 0.5)).toBe(0.125);
    expect(reduceDamage(s, a, 0.5)).toBe(0.5);
  });
});
