/**
 * Gem blurbs and the air patch lesson against the sim as shipped: each case plays the rule in a real match, and the gem
 * cases then check the sentence the player reads (Help reads gem-guide-info; gem-guide-info.test.ts pins the game's copy).
 * The lesson's sentence is pinned in src/game/app/tutorial-steps.test.ts: tutorial-steps cannot be imported from tests/.
 */
import { describe, expect, it } from 'vitest';
import { characterId } from '../../src/core/data/ids';
import { GEM_BUFF_TICKS, GEM_TIDAL_SLOW_PM, GEM_TIDAL_TICKS, GemAir, GemEarth, GemWater } from '../../src/core/data/gems';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { now } from '../../src/core/sim/clock';
import { Cmd, type Command } from '../../src/core/sim/commands';
import { createMatch } from '../../src/core/sim/match';
import {
  ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW, EntityFlag, EntityKind, GEM_T, GEM_TEAM_BASE, GemT, MAX_ENTITIES,
} from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import { skipIntro } from '../../src/core/sim/systems/arcade/round-testkit';
import { hasStatus, StatusId } from '../../src/core/sim/systems/status';
import type { SimWorld } from '../../src/core/sim/world';
import { GEM_POWERUPS } from '../../src/game/platform/gem-guide-info';

const STAGE = { fire: 1, water: 2, earth: 3, air: 4 } as const;

const blurb = (element: keyof typeof STAGE, id: string): string => GEM_POWERUPS[element]?.find((p) => p.id === id)?.blurb ?? '';

/** A real match with gems on a bare stage: team 0 stands `gap` px west of the foe, facing it. */
function duel(p1: string, stage: number, gap: number, p2 = 'pax'): SimWorld {
  const world = skipIntro(createMatch({
    simVersion: 0, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(p1), xp: 1 }],
    p2: [{ character: characterId(p2), xp: 1 }],
  }, true));
  const s = world.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = stage;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 400; s.y[0] = 300; s.x[1] = 400 + gap; s.y[1] = 300; s.dir[0] = 0;
  s.hp[1] = 10_000;
  return world;
}

function power(w: SimWorld, kind: number): void {
  w.state.gems[GEM_TEAM_BASE + 0 * GEM_T + GemT.active] = kind + 1;
  w.state.gems[GEM_TEAM_BASE + 0 * GEM_T + GemT.until] = now(w.state) + GEM_BUFF_TICKS;
}

/** Presses `cmd` once and steps until the foe loses life. */
function hitOnce(w: SimWorld, cmd: Command): void {
  const before = w.state.hp[1] ?? 0;
  for (let t = 0; t < 200 && (w.state.hp[1] ?? 0) === before; t++) step(w, [t === 0 ? cmd : 0, 0]);
  expect(w.state.hp[1] ?? 0).toBeLessThan(before);
}

const shots = (w: SimWorld): number => {
  let n = 0;
  for (let i = 0; i < MAX_ENTITIES; i++) {
    if (w.state.kind[i] === EntityKind.projectile && ((w.state.flags[i] ?? 0) & EntityFlag.alive) !== 0) n++;
  }
  return n;
};

describe('gem blurbs', () => {
  it('Splitting shards: one shot of any water hero, three where it ends', () => {
    const w = duel('ishimi', STAGE.water, 200);
    power(w, GemWater.shards);
    step(w, [Cmd.secondary, 0]); // Ishimi's shot is slime, not ice
    expect(shots(w)).toBe(1);
    hitOnce(w, 0);
    expect(shots(w)).toBe(3);
    expect(blurb('water', 'water-shards')).toBe('Your shot splits into three shards where it ends.');
  });

  it('Tidal slow: a hit on a foe who was not slowed halves its speed', () => {
    const w = duel('curomo', STAGE.water, 100);
    power(w, GemWater.tidal);
    const speed = w.state.speed[1] ?? 0;
    hitOnce(w, Cmd.primary);
    expect(hasStatus(w.state, 1, StatusId.superSlow)).toBe(true);
    expect(w.state.speed[1]).toBe(speed / 2);
    expect(GEM_TIDAL_SLOW_PM).toBe(500);
    expect(blurb('water', 'water-tidal')).toBe(`Your hits halve the foe's speed for ${String(GEM_TIDAL_TICKS / 50)} s.`);
  });

  it('Quake step: a dash that ends far from the foe does nothing', () => {
    const stunnedAfterDash = (gap: number): boolean => {
      const w = duel('pax', STAGE.earth, gap, 'fiara');
      power(w, GemEarth.quake);
      let stunned = false;
      for (let t = 0; t < 40; t++) {
        step(w, [t === 0 ? Cmd.dash | Cmd.up : 0, 0]);
        stunned ||= (w.state.arcade[1 * ARCADE_E + ArcadeE.stunUntil] ?? 0) > now(w.state);
      }
      return stunned;
    };
    expect(stunnedAfterDash(80)).toBe(true);
    expect(stunnedAfterDash(500)).toBe(false);
    expect(blurb('earth', 'earth-quake')).toMatch(/near the foe/);
  });

  it('Pulling gust: a melee strike pulls too (Vortigal has no shot at all)', () => {
    const foeAfterHit = (gust: boolean): number => {
      const w = duel('vortigal', STAGE.air, 100);
      if (gust) power(w, GemAir.gust);
      hitOnce(w, Cmd.secondary);
      for (let t = 0; t < 40; t++) step(w, [0, 0]);
      expect(shots(w)).toBe(0);
      return w.state.x[1] ?? 0;
    };
    expect(foeAfterHit(true)).toBeLessThan(foeAfterHit(false));
    expect(blurb('air', 'air-gust')).toBe('Your hits pull the foe toward you.');
  });
});

describe('air patch lesson', () => {
  it('an air patch bends only the shots of heroes of other elements, downward', () => {
    /** Sideways speed of the first shot fired across one patch that covers the whole row. */
    const bend = (hero: string, cmd: Command): number => {
      const w = duel(hero, STAGE.air, 500);
      const s = w.state;
      s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 1;
      s.arcade.set([0, 0, 2000, 2000], ARCADE_WORLD_BASE + ArcadeW.patches);
      let vy = 0;
      for (let t = 0; t < 20; t++) {
        step(w, [t === 0 ? cmd : 0, 0]);
        const i = s.kind.findIndex((k) => k === EntityKind.projectile);
        if (i >= 0) vy = s.vy[i] ?? 0;
      }
      return vy;
    };
    expect(bend('wispera', Cmd.primary)).toBe(0); // the air lesson's hero
    expect(bend('fiara', Cmd.secondary)).toBeGreaterThan(0); // Fireball
  });
});
