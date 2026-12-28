import { describe, expect, it } from 'vitest';
import { SUPER_COST } from '../data/arcade';
import { CHARACTERS, isLegacyCharacter } from '../data/characters';
import { GEM_BUFF_TICKS } from '../data/gems';
import { characterId } from '../data/ids';
import { isReleased } from '../data/release';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { allocEntity } from './alloc';
import { Cmd } from './commands';
import { createMatch } from './match';
import {
  ABILITY_SLOTS, ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, EntityFlag, EntityKind, GEM_STRIDE, GemF, GemT,
  MAX_ENTITIES, cooldownIdx, countIdx,
} from './state';
import { step } from './step';
import { slotAbility } from './systems/ability-info';
import { growGiant } from './systems/arcade/gem-effects';
import { gemTeamIdx } from './systems/arcade/gem-power';
import { skipIntro } from './systems/arcade/round-testkit';
import { controlledId } from './systems/movement';
import type { SimWorld } from './world';

/**
 * The fight's physical limits under the real Arcade rules (ideas/done/nothing-leaves-the-arena-1228.md): every released hero
 * stays in the arena at walls and corners, spawned things end, a full entity table costs nothing, and nothing of a fighter that
 * left play (knockback, a whirlwind) carries on. The `it.fails` case is an open sim bug; flip it to `it` with its fix.
 */
const HEROES = CHARACTERS.filter((c) => (isLegacyCharacter(c.id) || isReleased(c.id)) && c.element !== 'void').map((c) => c.id);
const FLAGS = { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: true, withOverTime: true, withWeather: true, yAssist: true };
const CORNERS = [[0, 0], [1, 0], [0, 1], [1, 1]] as const;

function match(p1: readonly string[], p2: readonly string[], seed = 1): SimWorld {
  const roster = (ids: readonly string[]) => ids.map((id) => ({ character: characterId(id), xp: 1 }));
  return skipIntro(createMatch({ simVersion: 0, seed, flags: FLAGS, chapter: 4, difficulty: 1, p1: roster(p1), p2: roster(p2) }));
}

function put(w: SimWorld, id: number, x: number, y: number): void {
  const s = w.state;
  s.x[id] = x;
  s.px[id] = x;
  s.y[id] = y;
  s.py[id] = y;
}

function cornerOf(w: SimWorld, id: number, right: number, bottom: number): [number, number] {
  const a = w.arena;
  return [right === 1 ? a.x + a.w - (w.state.w[id] ?? 0) : a.x, bottom === 1 ? a.y + a.h - (w.state.h[id] ?? 0) : a.y];
}

/** How far entity `id` sticks out of the arena, in px (0 when inside). */
function outBy(w: SimWorld, id: number): number {
  const s = w.state;
  const a = w.arena;
  const x = s.x[id] ?? 0;
  const y = s.y[id] ?? 0;
  return Math.max(0, a.x - x, a.y - y, x + (s.w[id] ?? 0) - a.x - a.w, y + (s.h[id] ?? 0) - a.y - a.h);
}

const alive = (w: SimWorld, id: number): boolean => ((w.state.flags[id] ?? 0) & EntityFlag.alive) !== 0;
const ids = (w: SimWorld): number[] => [...Array(MAX_ENTITIES).keys()].filter((i) => alive(w, i));
const spawned = (w: SimWorld): number[] => ids(w).filter((i) => w.state.kind[i] !== EntityKind.character);

function fillMeter(w: SimWorld): void {
  for (let team = 0; team < 2; team++) w.state.arcade[ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.meter] = SUPER_COST * 3;
}

/** Broken invariants this tick: a hero outside the arena, life outside 0..max, a negative cooldown, a non-finite position. */
function broken(w: SimWorld, label: string): string[] {
  const s = w.state;
  const out: string[] = [];
  for (const id of ids(w)) {
    if (!Number.isFinite(s.x[id]) || !Number.isFinite(s.y[id])) out.push(`${label}: nan ${String(id)}`);
    if (s.kind[id] !== EntityKind.character) continue;
    const hp = s.hp[id] ?? 0;
    if (hp < 0 || hp > (s.maxHp[id] ?? 0)) out.push(`${label}: hp ${String(hp)}`);
    for (let slot = 0; slot < ABILITY_SLOTS; slot++) if ((s.abil[cooldownIdx(id, slot)] ?? 0) < 0) out.push(`${label}: cooldown`);
    if (((s.flags[id] ?? 0) & (EntityFlag.benched | EntityFlag.dead)) === 0 && outBy(w, id) > 0.001) out.push(`${label}: ${String(id)} out by ${String(outBy(w, id))}`);
  }
  return out;
}

/** The scripted burst: toward `held` all the time, with every dash, run, charge, attack and a Super on a fixed beat. */
function burst(t: number, held: number): number {
  let c = held;
  if (t % 17 === 3) c |= Cmd.dash;
  if (t % 23 === 1) c |= Cmd.primary;
  if (t % 29 === 2) c |= Cmd.secondary;
  if (t % 61 === 30) c |= Cmd.charge;
  if (t % 71 === 40) c |= Cmd.run;
  if (t === 80) c |= Cmd.super;
  return c;
}

/** Presses once and waits out any startup: the shots that appear. */
function fireShot(w: SimWorld, press: number): number[] {
  const shots = () => spawned(w).filter((i) => w.state.kind[i] === EntityKind.projectile);
  step(w, [press, 0]);
  for (let t = 0; t < 10 && shots().length === 0; t++) step(w, [0, 0]);
  return shots();
}

describe('walls and corners', () => {
  it('the roster under test is the 24 released heroes', () => {
    expect(HEROES).toHaveLength(24);
  });

  it('no hero leaves the arena dashing, charging, running or blasting into any corner', () => {
    const bad: string[] = [];
    for (const hero of HEROES) {
      for (const [right, bottom] of CORNERS) {
        const w = match([hero], ['treenoc']);
        put(w, 0, ...cornerOf(w, 0, right, bottom));
        put(w, 1, 900, 360);
        const held = (right === 1 ? Cmd.right : Cmd.left) | (bottom === 1 ? Cmd.down : Cmd.up);
        fillMeter(w);
        for (let t = 0; t < 130 && bad.length === 0; t++) {
          step(w, [burst(t, held), 0]);
          bad.push(...broken(w, `${hero} corner ${String(right)}${String(bottom)} t${String(t)}`));
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('no attacker knocks, pulls or pushes a cornered foe out of the arena', () => {
    const bad: string[] = [];
    let hits = 0;
    HEROES.forEach((hero, i) => {
      for (const [right, bottom] of CORNERS) {
        const victim = HEROES[(i + 5) % HEROES.length] ?? 'treenoc';
        const w = match([hero], [victim]);
        put(w, 1, ...cornerOf(w, 1, right, bottom));
        const [vx, vy] = cornerOf(w, 1, right, bottom);
        put(w, 0, vx + (right === 1 ? -100 : 100), Math.min(vy, w.arena.y + w.arena.h - (w.state.h[0] ?? 0)));
        const toward = right === 1 ? Cmd.right : Cmd.left;
        fillMeter(w);
        const before = w.state.hp[1] ?? 0;
        for (let t = 0; t < 130 && bad.length === 0; t++) {
          step(w, [burst(t, toward), 0]);
          bad.push(...broken(w, `${hero} on ${victim} corner ${String(right)}${String(bottom)} t${String(t)}`));
        }
        if ((w.state.hp[1] ?? 0) < before) hits++;
      }
    });
    expect(bad).toEqual([]);
    expect(hits).toBeGreaterThan(HEROES.length * 2);
  });

  it('a shot fired from any wall into the open arena flies', () => {
    const lost: string[] = [];
    let fired = 0;
    for (const hero of HEROES) {
      for (const press of [Cmd.primary, Cmd.secondary]) {
        for (const place of ['left', 'right', 'top', 'bottom'] as const) {
          const w = match([hero], ['treenoc']);
          const a = w.arena;
          const x = place === 'left' ? a.x : place === 'right' ? a.x + a.w - (w.state.w[0] ?? 0) : 900;
          const y = place === 'top' ? a.y : place === 'bottom' ? a.y + a.h - (w.state.h[0] ?? 0) : 350;
          put(w, 0, x, y);
          put(w, 1, place === 'right' ? 300 : 1500, place === 'top' ? 480 : place === 'bottom' ? 250 : 350);
          step(w, [0, 0]);
          const shot = fireShot(w, press);
          const [id] = shot;
          if (id === undefined || shot.length > 1) continue;
          fired++;
          let lived = 0;
          while (lived < 5 && alive(w, id)) {
            step(w, [0, 0]);
            lived++;
          }
          if (lived < 5) lost.push(`${hero} ${place} ${String(lived)}`);
        }
      }
    }
    expect(fired).toBeGreaterThan(HEROES.length);
    expect(lost).toEqual([]);
  });
});

describe('spawned things', () => {
  it('all end after the busiest 3v3 stops, never filling the entity table', () => {
    // The most shots at once: the four ring casters, then every water hero (splitting shards).
    const ring = ['curomo', 'ishimi', 'kindrel', 'hyalia'];
    const busy = [...ring, ...CHARACTERS.filter((c) => c.element === 'water' && HEROES.includes(c.id)).map((c) => c.id)];
    const bad: string[] = [];
    let most = 0;
    for (const seed of [19, 43]) {
      const team = (k: number) => [0, 1, 2].map((i) => busy[(seed * 5 + k * 3 + i) % busy.length] ?? 'curomo');
      const w = match(team(0), team(1), seed);
      for (let t = 0; t < 2000 && bad.length === 0; t++) {
        const cmd = (side: number): number => {
          let c: number = t % 2 === 0 ? Cmd.primary : Cmd.secondary;
          if ((t + side * 7) % 97 === 0) c |= Cmd.assist;
          if ((t + side * 13) % 61 === 0) c |= Cmd.swap1;
          if ((t + side * 17) % 211 === 0) c |= Cmd.super;
          return c | (side === Math.floor(t / 200) % 2 ? Cmd.up : Cmd.down);
        };
        if (t % 40 === 0) {
          fillMeter(w);
          for (let e = 0; e < 6; e++) if (((w.state.flags[e] ?? 0) & EntityFlag.dead) === 0) w.state.hp[e] = w.state.maxHp[e] ?? 0;
          for (let side = 0; side < 2; side++) gemOnto(w, controlledId(w, side), (t / 40 + side) % 3);
        }
        step(w, t < 1100 ? [cmd(0), cmd(1)] : [0, 0]);
        most = Math.max(most, ids(w).length);
        bad.push(...broken(w, `seed ${String(seed)} t${String(t)}`));
      }
      expect(spawned(w)).toEqual([]);
      for (let e = 0; e < 6; e++) for (let slot = 0; slot < ABILITY_SLOTS; slot++) expect(w.state.abil[countIdx(e, slot)] ?? 0).toBeLessThanOrEqual(0);
    }
    expect(bad).toEqual([]);
    expect(most).toBeGreaterThan(20);
    expect(most).toBeLessThan(MAX_ENTITIES);
  });
});

/** Moves gem `i` onto fighter `id`, untaken, so the real pickup runs. */
function gemOnto(w: SimWorld, id: number, i: number): void {
  const s = w.state;
  if (id < 0) return;
  s.gems[i * GEM_STRIDE + GemF.x] = Math.trunc((s.x[id] ?? 0) + (s.w[id] ?? 0) / 2);
  s.gems[i * GEM_STRIDE + GemF.y] = Math.trunc((s.y[id] ?? 0) + (s.h[id] ?? 0) / 2);
  s.gems[i * GEM_STRIDE + GemF.taken] = 0;
}

/** Fills every free slot with an inert effect, which no system owns, so the next spawn finds no room. */
function fillTable(w: SimWorld): number {
  const s = w.state;
  for (let id = allocEntity(s); id >= 0; id = allocEntity(s)) {
    s.kind[id] = EntityKind.effect;
    // No ability has index -1: the capture, vine and super passes all leave this effect alone.
    s.defId[id] = -1;
    s.expireTick[id] = 1_000_000;
  }
  return ids(w).length;
}

/** The first hero and slot whose ability id is `ability`. */
function caster(ability: string): { w: SimWorld; slot: number } {
  for (const hero of HEROES) {
    const w = match([hero], ['treenoc']);
    for (let slot = 0; slot < 2; slot++) if (slotAbility(w.state, 0, slot) === ability) return { w, slot };
  }
  throw new Error(`no hero has ${ability}`);
}

/** Presses `ability`, with a full table or with room, and returns what it cost. */
function press(ability: string, full: boolean): { cooldown: number; count: number; size: number } {
  const { w, slot } = caster(ability);
  step(w, [0, 0]);
  const size = full ? fillTable(w) : ids(w).length;
  step(w, [slot === 0 ? Cmd.primary : Cmd.secondary, 0]);
  const count = w.state.abil[countIdx(0, slot)] ?? 0;
  for (let t = 0; t < 20; t++) step(w, [0, 0]);
  return { cooldown: w.state.abil[cooldownIdx(0, slot)] ?? 0, count: full ? (w.state.abil[countIdx(0, slot)] ?? 0) : count, size };
}

/** Fiara presses Super with three bars: the meter left afterwards. */
function meterAfterSuper(full: boolean): number {
  const w = match(['fiara'], ['treenoc']);
  step(w, [0, 0]);
  if (full) fillTable(w);
  fillMeter(w);
  step(w, [Cmd.super, 0]);
  return w.state.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] ?? 0;
}

describe('a full entity table (not reached in play: 56 of 64 at most)', () => {
  it('a shot and a melee swing cost no cooldown and hold no count', () => {
    for (const ability of ['fire-blast', 'ember-bite']) {
      expect(press(ability, false).cooldown).toBeGreaterThan(0);
      expect(press(ability, true)).toEqual({ cooldown: 0, count: 0, size: MAX_ENTITIES });
    }
  });

  it('a Super keeps its meter', () => {
    expect(meterAfterSuper(false)).toBeLessThan(SUPER_COST * 3);
    expect(meterAfterSuper(true)).toBe(SUPER_COST * 3);
  });

  it('a ring (omni) ability books its cooldown when there is room', () => {
    expect(press('cinder-spray', false).cooldown).toBeGreaterThan(0);
  });

  it.fails('OPEN: a ring (omni) ability that spawns no shot costs no cooldown', () => {
    expect(press('cinder-spray', true).cooldown).toBe(0);
  });
});

/** Puts the team's next gem pickup on its fighter, with only the kinds outside `used` left to draw. Stage 1 = fire. */
function fireGem(w: SimWorld, used: number): void {
  const s = w.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 1;
  step(w, [0, 0]);
  s.gems[gemTeamIdx(0, GemT.used)] = used;
  gemOnto(w, 0, 0);
}

/** Brazgor takes the Giant gem standing in the bottom left corner. */
function giantInCorner(partners: readonly string[] = []): SimWorld {
  const w = match(['brazgor', ...partners], ['curomo']);
  put(w, 0, ...cornerOf(w, 0, 0, 1));
  fireGem(w, 0b011);
  step(w, [0, 0]);
  return w;
}

describe('gem sizes at a wall', () => {
  it('the Giant gem does make Brazgor bigger', () => {
    const w = giantInCorner();
    expect(w.state.w[0]).toBeGreaterThan(128);
  });

  it('a Giant gem taken in a corner keeps the hero inside the arena', () => {
    expect(outBy(giantInCorner(), 0)).toBe(0);
  });

  it('a giant hero tagged back in at a corner is inside the arena', () => {
    const w = giantInCorner(['fiara']);
    step(w, [Cmd.swap1, 0]);
    for (let t = 0; t < 350; t++) step(w, [t < 300 ? Cmd.right | Cmd.down : 0, 0]);
    step(w, [Cmd.swap1, 0]);
    step(w, [0, 0]);
    expect(controlledId(w, 0)).toBe(0);
    expect(outBy(w, 0)).toBe(0);
  });

  it('a giant assistant called at a wall is inside the arena', () => {
    const w = giantInCorner(['fiara']);
    step(w, [Cmd.swap1, 0]);
    for (let t = 0; t < 40; t++) step(w, [0, 0]);
    const b = controlledId(w, 0);
    put(w, b, ...cornerOf(w, b, 1, 0));
    step(w, [Cmd.left, 0]);
    step(w, [Cmd.left | Cmd.assist, 0]);
    for (let t = 0; t < 20; t++) step(w, [0, 0]);
    expect(outBy(w, 0)).toBe(0);
  });

  it('a Double Missile shot from the left wall appears, widened', () => {
    const { w, id } = wideShot();
    expect(id).toBeDefined();
    expect(w.state.w[id ?? 0]).toBeGreaterThan(80);
  });

  it('a Double Missile shot fired from the left wall is not deleted on its first step', () => {
    const { w, id } = wideShot();
    for (let t = 0; t < 5; t++) step(w, [0, 0]);
    expect(alive(w, id ?? 0) && w.state.kind[id ?? 0] === EntityKind.projectile).toBe(true);
  });
});

/** Lavax takes Double Missile with its back to the left wall and fires into the open arena. */
function wideShot(): { w: SimWorld; id: number | undefined } {
  const w = match(['lavax'], ['treenoc']);
  put(w, 0, w.arena.x, 350);
  put(w, 1, 1500, 350);
  fireGem(w, 0b101);
  step(w, [0, 0]);
  const [id] = fireShot(w, Cmd.primary);
  return { w, id };
}

/** The body centre of entity `id`. */
const centre = (w: SimWorld, id: number): [number, number] => [
  (w.state.x[id] ?? 0) + (w.state.w[id] ?? 0) / 2,
  (w.state.y[id] ?? 0) + (w.state.h[id] ?? 0) / 2,
];

/** Wispera (team 0, mid-arena) grown as by the Giant gem, with `partner` on the bench. */
function grownWispera(partner: string): SimWorld {
  const w = match(['wispera', partner], ['curomo']);
  put(w, 0, 600, 300);
  put(w, controlledId(w, 1), 1500, 300);
  step(w, [0, 0]);
  growGiant(w.state, 0, 0);
  return w;
}

describe('leaving play', () => {
  it('Giant ending at a wall leaves the hero inside the arena at its own size', () => {
    const w = giantInCorner();
    for (let t = 0; t < GEM_BUFF_TICKS + 2; t++) step(w, [0, 0]);
    expect(w.state.w[0]).toBe(128);
    expect(outBy(w, 0)).toBe(0);
  });

  it('a partner tagged in for a grown hero stands on its centre', () => {
    // Treenoc's entrance does not lunge, so it stands where it came in.
    const w = grownWispera('treenoc');
    const at = centre(w, 0);
    step(w, [Cmd.swap1, 0]);
    const b = controlledId(w, 0);
    expect(b).not.toBe(0);
    expect(centre(w, b)).toEqual(at);
  });

  it('a partner coming in for a knocked-out grown hero stands on its centre', () => {
    const w = grownWispera('durrok');
    const at = centre(w, 0);
    w.state.hp[0] = 0;
    step(w, [0, 0]);
    const b = controlledId(w, 0);
    expect(b).not.toBe(0);
    expect(centre(w, b)).toEqual(at);
  });

  it('knockback does not wait on the bench', () => {
    const w = match(['treenoc', 'fiara'], ['curomo']);
    put(w, 0, 600, 400);
    put(w, controlledId(w, 1), 1500, 100);
    step(w, [0, 0]);
    w.state.arcade[ArcadeE.kbVy] = -224;
    step(w, [Cmd.swap1, 0]);
    for (let t = 0; t < 400; t++) step(w, [0, 0]);
    step(w, [Cmd.swap1, 0]);
    expect(controlledId(w, 0)).toBe(0);
    const at = centre(w, 0);
    for (let t = 0; t < 60; t++) step(w, [0, 0]);
    expect(centre(w, 0)).toEqual(at);
  });
});

/** Echo, with a partner on the bench, casts Hurricane far from the foe: the world and the whirlwind's entity. */
function whirl(arcade: boolean): { w: SimWorld; id: number } {
  const roster = (ids: readonly string[]) => ids.map((id) => ({ character: characterId(id), xp: 1 }));
  const flags = arcade ? FLAGS : DEFAULT_SIM_FLAGS;
  const w = createMatch({ simVersion: 0, seed: 1, flags, chapter: 4, difficulty: 1, p1: roster(['echo', 'fiara']), p2: roster(['echo']) });
  if (arcade) skipIntro(w);
  put(w, 0, 300, 300);
  put(w, controlledId(w, 1), 1000, 100);
  step(w, [0, 0]);
  const slot = [0, 1, 2, 3].find((i) => slotAbility(w.state, 0, i) === 'hurricane') ?? -1;
  step(w, [[Cmd.primary, Cmd.secondary, Cmd.swap3, Cmd.swap4][slot] ?? 0, 0]);
  for (let t = 0; t < 30 && spawned(w).length === 0; t++) step(w, [0, 0]);
  const [id] = spawned(w);
  if (id === undefined) throw new Error('no hurricane');
  return { w, id };
}

describe('a whirlwind and its caster', () => {
  it('ends when an Arcade caster is knocked out', () => {
    const { w, id } = whirl(true);
    w.state.hp[0] = 0;
    step(w, [0, 0]);
    step(w, [0, 0]);
    expect(alive(w, id)).toBe(false);
  });

  it('stays when its caster is only tagged out', () => {
    const { w, id } = whirl(true);
    step(w, [Cmd.swap1, 0]);
    step(w, [0, 0]);
    expect(controlledId(w, 0)).not.toBe(0);
    expect(alive(w, id)).toBe(true);
  });

  it('stays in Classic when its caster is knocked out, as before', () => {
    const { w, id } = whirl(false);
    w.state.hp[0] = 0;
    step(w, [0, 0]);
    step(w, [0, 0]);
    expect(alive(w, id)).toBe(true);
  });
});
