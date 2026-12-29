import { describe, expect, it } from 'vitest';
import { flagBit } from '../../flags';
import { allocEntity } from '../alloc';
import { NO_COMMAND } from '../commands';
import { EntityFlag, EntityKind, STATUS_SLOTS, World as W } from '../state';
import { step } from '../step';
import { createWorld, type SimWorld } from '../world';
import { cleanseSlows, hasSlow, onProjectileHit } from './debuffs';
import { applyTimedStatus, listStatuses, StatusId, SUPER_MAG_SCALE } from './status';

const run = (w: SimWorld, n: number) => {
  for (let i = 0; i < n; i++) step(w, [NO_COMMAND, NO_COMMAND]);
};

/** Entities 0 and 1 are fighters, 2 is a third-party caster, 3 the victim. */
function rig(speed: number, baseSpeed = speed) {
  const world = createWorld(1);
  const s = world.state;
  for (let i = 0; i < 4; i++) {
    const id = allocEntity(s);
    s.kind[id] = EntityKind.character;
    s.team[id] = i % 2;
    s.hp[id] = 100;
    s.maxHp[id] = 100;
  }
  s.speed[3] = speed;
  s.baseSpeed[3] = baseSpeed;
  return { world, s };
}
const frozen = (s: SimWorld['state'], id: number) => ((s.flags[id] ?? 0) & EntityFlag.frozen) !== 0;
const kill = (s: SimWorld['state'], id: number) => {
  s.flags[id] = (s.flags[id] ?? 0) & ~EntityFlag.alive;
};

describe('debuffs more: mutation-killing assertions', () => {
  it('a debuff slot records the casting entity id', () => {
    const { world, s } = rig(5);
    onProjectileHit(world, 'tornado', 3, 2);
    expect(listStatuses(s, 3)[0]).toMatchObject({ id: StatusId.tornado, sourceId: 2, magnitude: 0 });
  });

  it('the caster id decides expiry: a dead third-party caster leaves the victim frozen', () => {
    const { world, s } = rig(5);
    onProjectileHit(world, 'tornado', 3, 2);
    kill(s, 2);
    run(world, 200);
    expect(frozen(s, 3)).toBe(true);
  });

  it('a full slot block does not overwrite slot 0 with a new debuff', () => {
    const { world, s } = rig(5);
    for (let i = 0; i < STATUS_SLOTS; i++) applyTimedStatus(world, 3, StatusId.dazed, 1, 500, 0);
    const before = listStatuses(s, 3).map((x) => ({ ...x }));
    onProjectileHit(world, 'tornado', 3, 2);
    expect(listStatuses(s, 3)).toEqual(before);
  });

  it('ice blast at expiry with speed exactly 0.2 adds the slow back (strict < 0.2)', () => {
    const { world, s } = rig(5);
    onProjectileHit(world, 'ice-blast', 3, 2);
    s.speed[3] = 0.2;
    run(world, 151);
    expect(s.speed[3]).toBeCloseTo(2.2, 12);
  });

  it('ice blast hit with speed exactly 2 lands on 0 and is not clamped (strict < 0)', () => {
    const { world, s } = rig(2, 9);
    onProjectileHit(world, 'ice-blast', 3, 2);
    expect(s.speed[3]).toBe(0);
  });

  it('hasSlow sees an ice blast and a tidal slow, not other statuses', () => {
    const { world, s } = rig(5);
    expect(hasSlow(s.status, 3)).toBe(false);
    applyTimedStatus(world, 3, StatusId.dazed, 1, 100, 0);
    expect(hasSlow(s.status, 3)).toBe(false);
    applyTimedStatus(world, 3, StatusId.superSlow, 1, 100, -1);
    expect(hasSlow(s.status, 3)).toBe(true);
    const b = rig(5);
    onProjectileHit(b.world, 'ice-blast', 3, 2);
    expect(hasSlow(b.s.status, 3)).toBe(true);
  });

  it('cleanseSlows count-only counts both slow kinds and changes nothing', () => {
    const { world, s } = rig(7);
    onProjectileHit(world, 'ice-blast', 3, 2);
    applyTimedStatus(world, 3, StatusId.superSlow, 1, 100, -1);
    const speed = s.speed[3];
    expect(cleanseSlows(world, 3, true)).toBe(2);
    expect(s.speed[3]).toBe(speed);
    expect(listStatuses(s, 3)).toHaveLength(2);
  });

  it('cleanseSlows ends an ice blast: slot cleared, speed restored', () => {
    const { world, s } = rig(7);
    onProjectileHit(world, 'ice-blast', 3, 2);
    expect(cleanseSlows(world, 3)).toBe(1);
    expect(s.speed[3]).toBe(7);
    expect(listStatuses(s, 3)).toHaveLength(0);
  });

  // SIM_VERSION 191: a Cleanse gives back exactly the 2 the Ice Blast took, however low the speed is (the old snap to the
  // base speed left a speed boost when other slows made up the rest).
  it('cleanseSlows adds an ice blast back to a near-zero speed without snapping to the base speed', () => {
    const { world, s } = rig(7);
    onProjectileHit(world, 'ice-blast', 3, 2);
    s.speed[3] = 0.1;
    expect(cleanseSlows(world, 3)).toBe(1);
    expect(s.speed[3]).toBeCloseTo(2.1, 10);
  });

  it('cleanseSlows gives a tidal slow its stored magnitude back, in speed units, and leaves other statuses', () => {
    const { world, s } = rig(7);
    applyTimedStatus(world, 3, StatusId.superSlow, 1, 100, -1.5);
    applyTimedStatus(world, 3, StatusId.dazed, 1, 100, 0);
    expect(s.speed[3]).toBe(5.5);
    expect(listStatuses(s, 3)[0]?.magnitude).toBe(-1.5 * SUPER_MAG_SCALE);
    expect(cleanseSlows(world, 3)).toBe(1);
    expect(s.speed[3]).toBe(7);
    expect(listStatuses(s, 3).map((x) => x.id)).toEqual([StatusId.dazed]);
  });

  it('an iced victim takes no new ice blast (crowd control on)', () => {
    const { world, s } = rig(7);
    applyTimedStatus(world, 3, StatusId.iced, 1, 100, 0);
    s.world[W.flags] = (s.world[W.flags] ?? 0) | flagBit('rulesetArcade') | flagBit('withCrowdControl');
    expect(onProjectileHit(world, 'ice-blast', 3, 2)).toBe(false);
    expect(s.speed[3]).toBe(7);
    expect(listStatuses(s, 3).map((x) => x.id)).toEqual([StatusId.iced]);
  });

  it('arcade tornado hits do not freeze (the stun system owns them)', () => {
    const { world, s } = rig(7);
    s.world[W.flags] = (s.world[W.flags] ?? 0) | flagBit('rulesetArcade');
    expect(onProjectileHit(world, 'tornado', 3, 2)).toBe(false);
    expect(frozen(s, 3)).toBe(false);
    expect(listStatuses(s, 3)).toHaveLength(0);
  });
});
