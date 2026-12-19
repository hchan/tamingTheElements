import { describe, expect, it } from 'vitest';
import { allocEntity } from '../alloc';
import { Cmd } from '../commands';
import { step } from '../step';
import { cooldownIdx, countIdx, EntityFlag, EntityKind, MAX_ENTITIES, World as W } from '../state';
import { createWorld, type SimWorld } from '../world';
import { CAPTURE_GRANTED_BIT } from './capture';
import { CAPTURE_SLOT } from './ability-info';

function scene(hp: number, arena = { x: 0, y: 0, w: 1280, h: 720 }, tx = 600): SimWorld {
  const world = createWorld(1, arena);
  const s = world.state;
  s.world[W.flags] = (s.world[W.flags] ?? 0) | CAPTURE_GRANTED_BIT;
  for (const [team, x, h] of [[0, 100, 1000], [1, tx, hp]] as const) {
    const id = allocEntity(s);
    s.kind[id] = EntityKind.character;
    s.defId[id] = 0;
    s.team[id] = team;
    s.owner[id] = id;
    s.dir[id] = team === 0 ? 0 : 4;
    s.x[id] = x;
    s.y[id] = 200;
    s.w[id] = 80;
    s.h[id] = 80;
    s.hp[id] = h;
    s.maxHp[id] = 1000;
    s.dmgMult[id] = 1;
    s.flags[id] = EntityFlag.alive;
  }
  return world;
}

const bulletIds = (w: SimWorld): number[] =>
  Array.from({ length: MAX_ENTITIES }, (_, i) => i).filter(
    (i) => w.state.kind[i] === EntityKind.effect && ((w.state.flags[i] ?? 0) & EntityFlag.alive) !== 0,
  );

describe('capture audit 1218u', () => {
  it('firing spawns one centred bullet with team, owner, velocity, cooldown and count booked', () => {
    const w = scene(250);
    step(w, [Cmd.capture, 0]);
    const ids = bulletIds(w);
    expect(ids).toHaveLength(1);
    const b = ids[0] as number;
    const s = w.state;
    expect(s.team[b]).toBe(0);
    expect(s.owner[b]).toBe(0);
    expect(s.vy[b]).toBe(0);
    expect(s.vx[b]).toBeGreaterThan(0);
    expect(s.speed[b]).toBe(s.vx[b]);
    expect([s.px[b], s.py[b]]).toEqual([s.x[b], s.y[b]]);
    expect((s.x[b] ?? 0) + (s.w[b] ?? 0) / 2).toBe(140);
    // centred on the caster vertically: bullet centre y equals caster centre y
    expect((s.y[b] ?? 0) + (s.h[b] ?? 0) / 2).toBe(240);
    expect(s.abil[countIdx(0, CAPTURE_SLOT)]).toBe(1);
    expect(s.abil[cooldownIdx(0, CAPTURE_SLOT)]).toBeGreaterThan(s.world[W.tick] ?? 0);
  });

  it('a bullet leaving the arena despawns and releases the count', () => {
    const w = scene(250, { x: 0, y: 0, w: 400, h: 720 }, 390);
    w.state.x[1] = 5000;
    for (let i = 0; i < 60; i++) step(w, [i === 0 ? Cmd.capture : 0, 0]);
    expect(bulletIds(w)).toHaveLength(0);
    expect(w.state.abil[countIdx(0, CAPTURE_SLOT)]).toBe(0);
  });

  it('exactly 25% health is capturable, one more is not, and a hit zeroes hp', () => {
    const no = scene(251);
    step(no, [Cmd.capture, 0]);
    expect(bulletIds(no)).toHaveLength(0);
    const yes = scene(250);
    for (let i = 0; i < 120; i++) step(yes, [i === 0 ? Cmd.capture : 0, 0]);
    expect(yes.state.hp[1]).toBe(0);
    expect(yes.state.abil[countIdx(0, CAPTURE_SLOT)]).toBe(0);
  });
});
