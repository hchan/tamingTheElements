import { describe, expect, it } from 'vitest';
import { ABILITIES_A } from '../../data/abilities-a';
import { ABILITIES_B } from '../../data/abilities-b';
import { allocEntity } from '../alloc';
import { EntityFlag, EntityKind, STATUS_SLOTS, STATUS_STRIDE, World as W } from '../state';
import { createWorld, type SimWorld } from '../world';
import { cleanseSlows, debuffSystem, hasSlow, onProjectileHit } from './debuffs';
import { StatusId, SUPER_MAG_SCALE } from './status';

const DELTA = ABILITIES_B.find((d) => d.id === 'ice-blast')?.speedDelta ?? 0;
const base = (id: number, slot: number): number => (id * STATUS_SLOTS + slot) * STATUS_STRIDE;

/** Entities 0 (caster) and 1 (victim), both alive characters. */
function rig(speed: number, baseSpeed = speed): SimWorld {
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
  return world;
}

function put(world: SimWorld, id: number, slot: number, sid: number, caster = 0, until = 0, mag = 0): void {
  const s = world.state;
  const b = base(id, slot);
  s.status[b] = sid;
  s.status[b + 1] = caster;
  s.status[b + 3] = until;
  s.status[b + 4] = mag;
}

describe('hasSlow', () => {
  it('sees an Ice Blast or tidal slow in any slot of that entity only', () => {
    const w = rig(5);
    expect(hasSlow(w.state.status, 1)).toBe(false);
    put(w, 1, 0, StatusId.tornado);
    expect(hasSlow(w.state.status, 1)).toBe(false);
    put(w, 1, STATUS_SLOTS - 1, StatusId.iceBlast);
    expect(hasSlow(w.state.status, 1)).toBe(true);
    expect(hasSlow(w.state.status, 0)).toBe(false);
    expect(hasSlow(w.state.status, 2)).toBe(false);
    put(w, 0, 3, StatusId.superSlow);
    expect(hasSlow(w.state.status, 0)).toBe(true);
  });
});

describe('cleanseSlows', () => {
  it('counts without changing anything in countOnly mode, ignoring other statuses', () => {
    const w = rig(3, 5);
    put(w, 1, 0, StatusId.iceBlast);
    put(w, 1, 1, StatusId.tornado);
    put(w, 1, 2, StatusId.superSlow, 0, 0, 2 * SUPER_MAG_SCALE);
    const before = Array.from(w.state.status);
    expect(cleanseSlows(w, 1, true)).toBe(2);
    expect(Array.from(w.state.status)).toEqual(before);
    expect(w.state.speed[1]).toBe(3);
  });
  it('adds an Ice Blast slow back, also from a near-zero speed, and clears only slow slots', () => {
    const w = rig(3, 9);
    put(w, 1, 0, StatusId.iceBlast, 0, 77);
    put(w, 1, 1, StatusId.tornado, 0, 77);
    expect(cleanseSlows(w, 1)).toBe(1);
    expect(w.state.speed[1]).toBe(3 - DELTA);
    expect(w.state.status[base(1, 0)]).toBe(StatusId.none);
    expect(w.state.status[base(1, 0) + 3]).toBe(0);
    expect(w.state.status[base(1, 1)]).toBe(StatusId.tornado);

    const low = rig(0.19, 9);
    put(low, 1, 0, StatusId.iceBlast);
    expect(cleanseSlows(low, 1)).toBe(1);
    // SIM_VERSION 191: exactly what the slow took comes back; the old snap to the base could leave a speed boost.
    expect(low.state.speed[1]).toBeCloseTo(0.19 - DELTA, 10);

    const edge = rig(0.2, 9);
    put(edge, 1, 0, StatusId.iceBlast);
    cleanseSlows(edge, 1);
    expect(edge.state.speed[1]).toBeCloseTo(0.2 - DELTA, 10);
  });
  it('gives a tidal slow its stored magnitude back and counts every cleared slot', () => {
    const w = rig(10, 10);
    put(w, 1, 2, StatusId.superSlow, 0, 5, 2500);
    put(w, 1, 5, StatusId.superSlow, 0, 5, 500);
    expect(cleanseSlows(w, 1)).toBe(2);
    expect(w.state.speed[1]).toBeCloseTo(10 - 2.5 - 0.5, 10);
    expect(hasSlow(w.state.status, 1)).toBe(false);
    expect(cleanseSlows(w, 1)).toBe(0);
  });
  it('leaves other entities alone', () => {
    const w = rig(10, 10);
    put(w, 0, 0, StatusId.iceBlast);
    expect(cleanseSlows(w, 1)).toBe(0);
    expect(w.state.status[base(0, 0)]).toBe(StatusId.iceBlast);
  });
});

describe('onProjectileHit', () => {
  it('slows by the Ice Blast delta, clamps a negative speed to half the base, records the slot', () => {
    const w = rig(10, 10);
    expect(onProjectileHit(w, 'ice-blast', 1, 0)).toBe(true);
    expect(w.state.speed[1]).toBe(10 + DELTA);
    expect(w.state.status[base(1, 0)]).toBe(StatusId.iceBlast);
    expect(w.state.status[base(1, 0) + 1]).toBe(0);
    // A second stack takes the next free slot.
    expect(onProjectileHit(w, 'ice-blast', 1, 0)).toBe(true);
    expect(w.state.status[base(1, 1)]).toBe(StatusId.iceBlast);
    expect(w.state.status[base(1, 0) + 3]).toBeGreaterThan(w.state.status[base(1, 0) + 2] ?? 0);

    const neg = rig(-DELTA - 1, 8);
    onProjectileHit(neg, 'ice-blast', 1, 0);
    expect(neg.state.speed[1]).toBe(4);
    const zero = rig(-DELTA, 8);
    onProjectileHit(zero, 'ice-blast', 1, 0);
    expect(zero.state.speed[1]).toBe(0);
  });
  it('refuses translucent victims and unknown abilities, freezes on tornado', () => {
    const w = rig(10, 10);
    expect(onProjectileHit(w, 'nonsense', 1, 0)).toBe(false);
    expect(w.state.status[base(1, 0)]).toBe(StatusId.none);
    w.state.flags[1] = (w.state.flags[1] ?? 0) | EntityFlag.translucent;
    expect(onProjectileHit(w, 'ice-blast', 1, 0)).toBe(false);
    expect(w.state.speed[1]).toBe(10);
    expect(onProjectileHit(w, 'tornado', 1, 0)).toBe(false);
    const f = rig(10, 10);
    expect(onProjectileHit(f, 'tornado', 1, 0)).toBe(true);
    expect((f.state.flags[1] ?? 0) & EntityFlag.frozen).toBe(EntityFlag.frozen);
    expect(f.state.status[base(1, 0)]).toBe(StatusId.tornado);
  });
  it('drops a hit when every status slot is taken', () => {
    const w = rig(10, 10);
    for (let i = 0; i < STATUS_SLOTS; i++) put(w, 1, i, StatusId.tornado, 0, 9999);
    onProjectileHit(w, 'ice-blast', 1, 0);
    for (let i = 0; i < STATUS_SLOTS; i++) expect(w.state.status[base(1, i)]).toBe(StatusId.tornado);
  });
});

describe('debuffSystem', () => {
  const tickOf = (w: SimWorld): number => w.state.world[W.tick] ?? 0;
  it('expires at the end tick, not before', () => {
    const w = rig(10, 10);
    onProjectileHit(w, 'ice-blast', 1, 0);
    const end = w.state.status[base(1, 0) + 3] ?? 0;
    w.state.world[W.tick] = end - 1;
    debuffSystem(w);
    expect(w.state.speed[1]).toBe(10 + DELTA);
    expect(tickOf(w)).toBe(end - 1);
    w.state.world[W.tick] = end;
    debuffSystem(w);
    expect(w.state.speed[1]).toBe(10);
    expect(w.state.status[base(1, 0)]).toBe(StatusId.none);
  });
  it('records the data duration from the current tick', () => {
    const ice = ABILITIES_B.find((d) => d.id === 'ice-blast')?.durationTicks ?? -1;
    const torn = ABILITIES_A.find((d) => d.id === 'tornado')?.durationTicks ?? -1;
    expect(ice).toBeGreaterThan(0);
    expect(torn).toBe(150);
    const w = rig(10, 10);
    w.state.world[W.tick] = 40;
    onProjectileHit(w, 'ice-blast', 1, 0);
    onProjectileHit(w, 'tornado', 1, 0);
    expect(w.state.status[base(1, 0) + 2]).toBe(40);
    expect(w.state.status[base(1, 0) + 3]).toBe(40 + ice);
    expect(w.state.status[base(1, 1) + 3]).toBe(40 + torn);
  });
  it('expiry at exactly 0.2 adds the slow back instead of snapping to the base', () => {
    const w = rig(0.2, 7);
    put(w, 1, 0, StatusId.iceBlast, 0, 0);
    debuffSystem(w);
    expect(w.state.speed[1]).toBeCloseTo(0.2 - DELTA, 10);
  });
  it('restores the base speed below 0.2, unfreezes on tornado expiry and keeps frozen when the caster is dead', () => {
    const w = rig(0.1, 7);
    put(w, 1, 0, StatusId.iceBlast, 0, 0);
    debuffSystem(w);
    expect(w.state.speed[1]).toBe(7);

    const t = rig(10, 10);
    onProjectileHit(t, 'tornado', 1, 0);
    t.state.world[W.tick] = t.state.status[base(1, 0) + 3] ?? 0;
    debuffSystem(t);
    expect((t.state.flags[1] ?? 0) & EntityFlag.frozen).toBe(0);
    expect(t.state.status[base(1, 0)]).toBe(StatusId.none);

    const dead = rig(10, 10);
    onProjectileHit(dead, 'tornado', 1, 0);
    dead.state.flags[0] = (dead.state.flags[0] ?? 0) & ~EntityFlag.alive;
    dead.state.world[W.tick] = dead.state.status[base(1, 0) + 3] ?? 0;
    debuffSystem(dead);
    expect((dead.state.flags[1] ?? 0) & EntityFlag.frozen).toBe(EntityFlag.frozen);
    expect(dead.state.status[base(1, 0)]).toBe(StatusId.none);
  });
  it('ignores other status kinds and handles each slot independently', () => {
    const w = rig(10, 10);
    put(w, 1, 0, StatusId.superSlow, 0, 0, 1000);
    put(w, 1, 4, StatusId.iceBlast, 0, 0);
    debuffSystem(w);
    expect(w.state.status[base(1, 0)]).toBe(StatusId.superSlow);
    expect(w.state.status[base(1, 4)]).toBe(StatusId.none);
    expect(w.state.speed[1]).toBe(10 - DELTA);
  });
});
