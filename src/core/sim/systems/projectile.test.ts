import { describe, expect, it } from 'vitest';
import fixture from '../../../../tests/fixtures/legacy/abilities-range.json';
import { CHARACTERS } from '../../data/characters';
import { allocEntity } from '../alloc';
import { Cmd } from '../commands';
import { SimEventKind } from '../events';
import { step } from '../step';
import { now } from '../clock';
import { cooldownIdx, countIdx, EntityFlag, EntityKind, MAX_ENTITIES, World as W } from '../state';
import { createWorld, type SimWorld } from '../world';
import { createMatch } from '../match';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { ABILITY_DEFS } from './projectile';
import { skipIntro } from './arcade/round-testkit';
import { Weather } from '../../data/arcade';
import { fireBlastFadePm, FIRE_BLAST_FLOOR_PM } from '../arcade-numbers';
import { ARCADE_WORLD_BASE, ArcadeW } from '../state';

interface Num { v: number }
interface Bullet { direction: string; x: number; y: number; w: Num; h: Num }
interface Entry {
  maxActive: number; cooldown: number; speed: number; damage: Num;
  bullets: Bullet[]; afterTwoFrames: Bullet[];
  canFireAtCooldown: Record<string, boolean>;
}
const abilities = fixture.abilities as unknown as Record<string, Entry>;
const slugOf = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

function owner(slug: string): { char: number; slot: number } | undefined {
  for (const [i, c] of CHARACTERS.entries()) {
    const slot = c.abilities.findIndex((a) => a === slug);
    if (slot >= 0) return { char: i, slot };
  }
  return undefined;
}

/** Fixture scene: attacker (100,200,80x80) facing east, target (400,200) of the same element. */
function scene(char: number, targetChar: number): SimWorld {
  const world = createWorld(1, { x: 0, y: 0, w: 1280, h: 720 });
  const s = world.state;
  for (const [team, def, x] of [[0, char, 100], [1, targetChar, 400]] as const) {
    const id = allocEntity(s);
    s.kind[id] = EntityKind.character;
    s.defId[id] = def;
    s.team[id] = team;
    s.owner[id] = id;
    s.dir[id] = team === 0 ? 0 : 4;
    s.x[id] = x;
    s.y[id] = 200;
    s.w[id] = 80;
    s.h[id] = 80;
    s.hp[id] = 1000;
    s.maxHp[id] = 1000;
    s.dmgMult[id] = 1;
    s.flags[id] = EntityFlag.alive;
  }
  return world;
}

const bulletIds = (world: SimWorld): number[] =>
  Array.from({ length: MAX_ENTITIES }, (_, i) => i).filter(
    (i) => world.state.kind[i] === EntityKind.projectile && ((world.state.flags[i] ?? 0) & EntityFlag.alive) !== 0,
  );

const fixtureTarget = CHARACTERS.findIndex((c) => c.id === 'lavax'); // fire, like the fixture target

describe('projectile system vs abilities-range.json', () => {
  for (const [name, a] of Object.entries(abilities)) {
    const slug = slugOf(name);
    const def = ABILITY_DEFS.find((d) => d.id === slug);
    const own = owner(slug);
    if (def === undefined || own === undefined || (def.kind !== 'range' && def.kind !== 'omni')) continue;
    const fire = own.slot === 0 ? Cmd.primary : Cmd.secondary;

    describe(name, () => {
      it('spawns at the legacy offset with legacy size', () => {
        const world = scene(own.char, fixtureTarget);
        step(world, [fire, 0]);
        const ids = bulletIds(world);
        expect(ids).toHaveLength(a.bullets.length);
        const s = world.state;
        a.bullets.forEach((b, i) => {
          const id = ids[i] as number;
          expect([s.x[id], s.y[id], s.w[id], s.h[id]]).toEqual([b.x, b.y, b.w.v, b.h.v]);
        });
      });

      it('moves along its direction by speed each tick', () => {
        const world = scene(own.char, fixtureTarget);
        step(world, [fire, 0]);
        step(world, [0, 0]);
        const s = world.state;
        bulletIds(world).forEach((id, i) => {
          const b = a.afterTwoFrames[i] as Bullet;
          expect([s.x[id], s.y[id]]).toEqual([b.x, b.y]);
        });
      });

      it('sets a strict cooldown', () => {
        const world = scene(own.char, fixtureTarget);
        step(world, [fire, 0]);
        const until = world.state.abil[cooldownIdx(0, own.slot)];
        expect(until).toBe(a.cooldown / 20 + 1);
      });
    });
  }

  it('fires again exactly one tick after the cooldown elapses', () => {
    const o = owner('wind-cone');
    const world = scene(o?.char ?? 0, fixtureTarget);
    world.state.x[1] = 5000;
    step(world, [Cmd.secondary, 0]);
    const cd = (abilities['Wind Cone'] as Entry).cooldown / 20;
    for (let t = 1; t < cd; t++) step(world, [0, 0]);
    step(world, [Cmd.secondary, 0]); // tick == cd: strict >, still cooling down
    expect(bulletIds(world)).toHaveLength(1);
    step(world, [Cmd.secondary, 0]);
    expect(bulletIds(world)).toHaveLength(2);
  });

  it('omni abilities fire the 8-way fan once per cooldown (doAbility books lastUsed)', () => {
    const o = owner('shards-of-ice');
    const world = scene(o?.char ?? 0, fixtureTarget);
    world.state.x[1] = 5000;
    const cd = (abilities['Shards of Ice'] as Entry).cooldown / 20;
    step(world, [Cmd.secondary, 0]);
    step(world, [Cmd.secondary, 0]);
    expect(bulletIds(world)).toHaveLength(8);
    expect(world.state.abil[cooldownIdx(0, 1)]).toBe(cd + 1);
    for (let t = 2; t <= cd; t++) step(world, [Cmd.secondary, 0]); // ticks 2..cd: still cooling down
    expect(world.state.abil[cooldownIdx(0, 1)]).toBe(cd + 1);
    step(world, [Cmd.secondary, 0]); // tick cd + 1: strict >, fires again
    expect(world.state.abil[cooldownIdx(0, 1)]).toBe(2 * cd + 2);
  });
});

describe('projectile hits and despawn', () => {
  it('damages the opponent, emits Damage and despawns', () => {
    const own = owner('stick');
    const world = scene(own?.char ?? 0, fixtureTarget);
    const s = world.state;
    s.x[1] = 140;
    const ev = step(world, [Cmd.primary, 0]);
    expect(ev.some((e) => e.kind === SimEventKind.damage)).toBe(false);
    const events = step(world, [0, 0]);
    const dmg = events.find((e) => e.kind === SimEventKind.damage);
    expect(dmg?.['amount']).toBe(10);
    expect(s.hp[1]).toBe(990);
    expect(bulletIds(world)).toHaveLength(0);
    expect(s.abil[countIdx(0, own?.slot ?? 0)]).toBe(0);
  });

  it('passes through translucent opponents and despawns outside the arena', () => {
    const own = owner('stick');
    const world = scene(own?.char ?? 0, fixtureTarget);
    const s = world.state;
    s.flags[1] = EntityFlag.alive | EntityFlag.translucent;
    s.x[1] = 140;
    step(world, [Cmd.primary, 0]);
    step(world, [0, 0]);
    expect(s.hp[1]).toBe(1000);
    expect(bulletIds(world)).toHaveLength(1);
    for (let t = 0; t < 200; t++) step(world, [0, 0]);
    expect(bulletIds(world)).toHaveLength(0);
    expect(s.world[W.tick]).toBe(202);
  });

  it('blocks firing while frozen', () => {
    const own = owner('stick');
    const world = scene(own?.char ?? 0, fixtureTarget);
    world.state.flags[0] = EntityFlag.alive | EntityFlag.frozen;
    step(world, [Cmd.primary, 0]);
    expect(bulletIds(world)).toHaveLength(0);
  });

  // Regression: a cast with no free entity slot used to book its cooldown and active count anyway.
  it('a cast with a full entity table books no cooldown and leaks no active count', () => {
    const own = owner('stick');
    const world = scene(own?.char ?? 0, fixtureTarget);
    const s = world.state;
    while (allocEntity(s) >= 0) {
      /* fill the table */
    }
    step(world, [Cmd.primary, 0]);
    expect(s.abil[countIdx(0, own?.slot ?? 0)]).toBe(0);
    expect(s.abil[cooldownIdx(0, (own?.slot ?? 0))]).toBe(0);
  });
});

describe('Sonar Blast and Fireball shrink', () => {
  const steps = fixture.shrink as unknown as Record<string, { steps: { step: number; damage: Num; w: Num; h: Num }[] }>;
  for (const [name, slug] of [['Sonar Blast', 'sonar-blast'], ['Fireball', 'fireball']] as const) {
    it(`${name} decays per tick like the fixture`, () => {
      const o = owner(slug);
      const world = scene(o?.char ?? 0, fixtureTarget);
      world.state.x[1] = 5000; // out of the way
      world.state.w[1] = 1;
      step(world, [o?.slot === 0 ? Cmd.primary : Cmd.secondary, 0]);
      const id = bulletIds(world)[0] as number;
      const s = world.state;
      const fx = steps[name]?.steps ?? [];
      expect([s.hp[id], s.w[id], s.h[id]]).toEqual([fx[0]?.damage.v, fx[0]?.w.v, fx[0]?.h.v]);
      for (let i = 1; i <= 5; i++) {
        step(world, [0, 0]);
        const f = fx[i];
        expect(s.hp[id]).toBeCloseTo(f?.damage.v ?? NaN, 9);
        expect(s.h[id]).toBeCloseTo(f?.h.v ?? NaN, 9);
        expect(s.w[id]).toBe(f?.w.v);
      }
    });
  }
});

describe('Arcade Fire Blast falloff (FUN-DESIGN 2.27)', () => {
  const BASE_DAMAGE = 40;
  function blastMatch(arcade: boolean, victimX = 5000): { world: SimWorld; id: number } {
    const world = createMatch({
      simVersion: 71, seed: 5, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
      p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
    });
    if (arcade) skipIntro(world);
    const s = world.state;
    s.x[0] = 100; s.y[0] = 400; s.x[1] = victimX; s.y[1] = 400;
    s.hp[1] = 100_000; s.maxHp[1] = 100_000;
    step(world, [Cmd.primary, 0]);
    return { world, id: bulletIds(world)[0] as number };
  }
  const centre = (s: SimWorld['state'], id: number): [number, number] => [(s.x[id] ?? 0) + (s.w[id] ?? 0) / 2, (s.y[id] ?? 0) + (s.h[id] ?? 0) / 2];

  it('grows 2 px per axis per tick for 20 ticks, centred, then stops', () => {
    const { world, id } = blastMatch(true);
    const s = world.state;
    const w0 = s.w[id] ?? 0;
    const h0 = s.h[id] ?? 0;
    let prev = centre(s, id);
    for (let age = 1; age <= 30; age++) {
      step(world, [0, 0]);
      const grown = Math.min(age, 20) * 2;
      expect(s.w[id]).toBe(w0 + grown);
      expect(s.h[id]).toBe(h0 + grown);
      const c = centre(s, id);
      expect(c[0]).toBeCloseTo(prev[0] + 8, 9);
      expect(c[1]).toBeCloseTo(prev[1], 9);
      prev = c;
    }
  });

  it('damage follows the closed form: full to age 20, then -10 pm a tick to the 450 pm floor', () => {
    const { world, id } = blastMatch(true);
    const s = world.state;
    for (let age = 1; age <= 90; age++) {
      step(world, [0, 0]);
      if (!bulletIds(world).includes(id)) break;
      expect(s.hp[id]).toBeCloseTo((BASE_DAMAGE * fireBlastFadePm(age)) / 1000, 6);
    }
    expect(s.hp[id]).toBeCloseTo((BASE_DAMAGE * FIRE_BLAST_FLOOR_PM) / 1000, 6);
  });

  it('the growth shift is clamped at the top wall', () => {
    const { world, id } = blastMatch(true);
    const s = world.state;
    const top = world.arena.y;
    s.y[id] = top + 0.5;
    s.vy[id] = 0;
    const h0 = s.h[id] ?? 0;
    step(world, [0, 0]);
    expect(s.y[id]).toBe(top);
    expect(s.h[id]).toBe(h0 + 2);
  });

  it('Classic is untouched: box and damage stay as spawned', () => {
    const { world, id } = blastMatch(false);
    const s = world.state;
    const before = [s.w[id], s.h[id], s.hp[id]];
    for (let i = 0; i < 40; i++) step(world, [0, 0]);
    expect([s.w[id], s.h[id], s.hp[id]]).toEqual(before);
  });

  it('a clash cut composes with the fade (hp is scaled, not overwritten)', () => {
    const { world, id } = blastMatch(true);
    const s = world.state;
    for (let age = 1; age <= 22; age++) step(world, [0, 0]);
    const cut = (s.hp[id] ?? 0) / 2;
    s.hp[id] = cut;
    step(world, [0, 0]); // age 23: 980 / 990
    expect(s.hp[id]).toBeCloseTo((cut * fireBlastFadePm(23)) / fireBlastFadePm(22), 9);
  });

  it('a hit past 600 px deals about 45% of a close hit (same victim, same element chart)', () => {
    const hitDamage = (victimX: number): { dealt: number; age: number } => {
      const { world, id } = blastMatch(true, victimX);
      const s = world.state;
      const hp0 = s.hp[1] ?? 0;
      let age = 0;
      while (bulletIds(world).includes(id) && age < 200) { step(world, [0, 0]); age++; }
      return { dealt: hp0 - (s.hp[1] ?? 0), age };
    };
    const near = hitDamage(190);
    const far = hitDamage(1100);
    expect(near.age).toBeLessThanOrEqual(20);
    expect(far.age).toBeGreaterThan(75);
    expect(near.dealt).toBeCloseTo(33.44, 6);
    expect(far.dealt / near.dealt).toBeCloseTo(FIRE_BLAST_FLOOR_PM / 1000, 2);
  });

  it('a freeze holds the shot: no growth, no fade', () => {
    const { world, id } = blastMatch(true);
    const s = world.state;
    for (let i = 0; i < 5; i++) step(world, [0, 0]);
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.freezeUntil] = (s.world[W.tick] ?? 0) + 6;
    const before = [s.x[id], s.w[id], s.h[id], s.hp[id]];
    for (let i = 0; i < 5; i++) step(world, [0, 0]);
    expect([s.x[id], s.w[id], s.h[id], s.hp[id]]).toEqual(before);
  });
});

describe('per-character ability info (legacy abilitiesInfo is deep-copied per character)', () => {
  const sindarosa = { character: characterId('sindarosa'), xp: 1 };
  const cd = (ABILITY_DEFS.find((d) => d.id === 'fire-blast')?.cooldownTicks ?? 0) + 1;
  const duo = (): SimWorld =>
    createMatch({
      simVersion: 1, seed: 1, flags: DEFAULT_SIM_FLAGS, chapter: 1, difficulty: 1,
      p1: [sindarosa, sindarosa, { character: characterId('pax'), xp: 1 }],
      p2: [{ character: characterId('pax'), xp: 1 }],
    });
  const projectiles = (w: SimWorld): number =>
    Array.from({ length: MAX_ENTITIES }, (_, i) => i).filter(
      (i) => w.state.kind[i] === EntityKind.projectile && ((w.state.flags[i] ?? 0) & EntityFlag.alive) !== 0,
    ).length;

  it('a swapped-in character casts on its own cooldown and count', () => {
    const w = duo();
    const s = w.state;
    step(w, [Cmd.primary, 0]);
    expect([s.abil[cooldownIdx(0, 0)], s.abil[countIdx(0, 0)]]).toEqual([cd, 1]);
    step(w, [Cmd.swap1 | Cmd.primary, 0]); // char 1 comes in and fires at once: its Fire Blast is not cooling down
    expect([s.abil[cooldownIdx(1, 0)], s.abil[countIdx(1, 0)]]).toEqual([1 + cd, 1]);
    expect(s.abil[countIdx(0, 0)]).toBe(1);
    expect(projectiles(w)).toBe(2);
  });

  it("a hit releases the count on the shooter team's current character (KNOWN-BUG:bullet-count-on-active)", () => {
    for (const [swap, holder] of [[Cmd.swap1, 1], [Cmd.swap2, 2]] as const) {
      const w = duo();
      const s = w.state;
      step(w, [Cmd.primary, 0]);
      step(w, [swap, 0]); // swapped out while the bullet flies
      for (let t = 0; t < 200 && projectiles(w) > 0; t++) step(w, [0, 0]);
      expect(s.hp[3]).toBeLessThan(s.maxHp[3] ?? 0); // it hit
      // Legacy opponent.targetPlayer.removeBullet: the shooter keeps its count; the new character (same race) goes
      // to -1; a character without Fire Blast (Pax) throws in the try/catch and nothing changes.
      expect([s.abil[countIdx(0, 0)], s.abil[countIdx(holder, 0)]]).toEqual([1, holder === 1 ? -1 : 0]);
    }
  });
});

describe('Sandstorm slows shots at spawn (SIM_VERSION 123)', () => {
  function shot(arcade: boolean, weather: number, secondShotWeather?: number): { speed: number; vx: number; vy: number; second?: number } {
    const world = createMatch({
      simVersion: 123, seed: 5, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
      p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
    });
    if (arcade) skipIntro(world);
    const s = world.state;
    s.x[0] = 100; s.y[0] = 400; s.x[1] = 5000; s.y[1] = 400;
    if (arcade) { s.arcade[ARCADE_WORLD_BASE + ArcadeW.weather] = weather; s.arcade[ARCADE_WORLD_BASE + ArcadeW.weatherUntil] = weather === 0 ? 0 : now(s) + 100; }
    step(world, [Cmd.primary, 0]);
    const id = bulletIds(world)[0] as number;
    const out = { speed: s.speed[id] ?? 0, vx: s.vx[id] ?? 0, vy: s.vy[id] ?? 0 } as { speed: number; vx: number; vy: number; second?: number };
    if (secondShotWeather !== undefined) {
      s.arcade[ARCADE_WORLD_BASE + ArcadeW.weather] = secondShotWeather;
      step(world, [0, 0]);
      out.second = s.speed[id];
    }
    return out;
  }
  const base = shot(true, Weather.none);

  it('scales speed, vx and vy exactly to 900 pm under Sandstorm', () => {
    const r = shot(true, Weather.sandstorm);
    expect(r.speed).toBe((base.speed * 900) / 1000);
    expect(r.vx).toBe((base.vx * 900) / 1000);
    expect(r.vy).toBe(base.vy);
    expect(r.speed).toBeLessThan(base.speed);
  });

  it('leaves every other weather and Classic unchanged', () => {
    for (const w of [Weather.sun, Weather.rain, Weather.gale, Weather.eclipse]) expect(shot(true, w)).toEqual(base);
    expect(shot(false, Weather.sandstorm).speed).toBe(base.speed);
  });

  it('a shot already in flight keeps its speed when the weather ends', () => {
    const r = shot(true, Weather.sandstorm, Weather.none);
    expect(r.second).toBe(r.speed);
  });
});
