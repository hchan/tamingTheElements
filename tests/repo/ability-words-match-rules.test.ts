/**
 * Ability, trap, Snag and hero words (data/text-ids.ts) against the sim as shipped. Each case runs the real rule and then
 * checks the sentence the player reads about it.
 */
import { describe, expect, it } from 'vitest';
import { SHELL_LIFE_TICKS, SNAG_FIRE_ABILITIES, TRAP_ARM_TICKS, TrapReason } from '../../src/core/data/arcade';
import { abilityId, characterId } from '../../src/core/data/ids';
import { ABILITY_NAMES, CHARACTER_TEXT, SIGNATURE_TRAP_TEXT, SNAG_DESCRIPTION, TRAP_DESCRIPTIONS } from '../../src/core/data/text-ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { Cmd, type Command } from '../../src/core/sim/commands';
import { SimEventKind } from '../../src/core/sim/events';
import { createMatch } from '../../src/core/sim/match';
import { ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import { skipIntro } from '../../src/core/sim/systems/arcade/round-testkit';
import type { SimWorld } from '../../src/core/sim/world';
import { SNAG_WORDS } from '../../src/game/platform/cleanse-info';

const HP = 10_000;
const trap = (w: SimWorld, f: number): number => w.state.arcade[ARCADE_WORLD_BASE + TRAP_TABLE + 0 * TRAP_STRIDE + f] ?? 0;
const planted = (w: SimWorld): boolean => trap(w, TrapF.kind) !== 0;
const hp = (w: SimWorld, i: number): number => w.state.hp[i] ?? 0;
const effect = (hero: string): string => SIGNATURE_TRAP_TEXT[hero]?.effect ?? '';
const blurb = (hero: string): string => CHARACTER_TEXT.get(characterId(hero))?.description ?? '';

/** A real match on bare ground: team 0 is `p1`, team 1 is `p2`, far apart and both with plenty of life. */
function duel(p1: string, p2 = 'fiara'): SimWorld {
  const world = skipIntro(createMatch({
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(p1), xp: 1 }],
    p2: [{ character: characterId(p2), xp: 1 }],
  }));
  const s = world.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 300; s.y[0] = 300; s.x[1] = 1000; s.y[1] = 300;
  for (const i of [0, 1]) { s.hp[i] = HP; s.maxHp[i] = HP; }
  return world;
}

function run(world: SimWorld, ticks: number, foeCmd: Command = 0): void {
  for (let i = 0; i < ticks; i++) step(world, [0, foeCmd]);
}

/** Team 0 presses Trap and waits until it is armed. */
function plant(world: SimWorld): void {
  step(world, [Cmd.trap, 0]);
  run(world, TRAP_ARM_TICKS);
}

/** The foe stands on the first trap for `ticks`. */
function stand(world: SimWorld, ticks: number): void {
  const x = trap(world, TrapF.x);
  const y = trap(world, TrapF.y);
  for (let i = 0; i < ticks; i++) {
    world.state.x[1] = x; world.state.y[1] = y;
    step(world, [0, 0]);
  }
}

/** Every fire shot a hero has, plus one fire move that is not on the list (Cinder Spray). */
const FIRE_SHOTS: readonly (readonly [string, Command, string])[] = [
  ['fiara', Cmd.secondary, 'fireball'], ['lavax', Cmd.primary, 'crimson-fire'], ['sindarosa', Cmd.primary, 'fire-blast'],
];

/** Plants `hero`'s trap, lets `foe` shoot back at it once and says how long the trap has left 60 ticks later (0 = gone). */
function lifeAfterShot(hero: string, foe: string, cmd: Command): number {
  const w = duel(hero, foe);
  plant(w);
  expect(planted(w)).toBe(true);
  step(w, [0, cmd === 0 ? 0 : cmd | Cmd.left]);
  run(w, 75);
  return planted(w) ? trap(w, TrapF.endAt) - (w.state.world[0] ?? 0) : 0;
}

describe('what fire ends', () => {
  const rows: readonly (readonly [string, string, string])[] = [
    // hero, their trap's sentence, the verb it uses
    ['vortigal', TRAP_DESCRIPTIONS[4] ?? '', 'ends it'],
    ['nykra', TRAP_DESCRIPTIONS[2] ?? '', 'dries it up'],
    ['morblass', effect('morblass'), 'melts it'],
    ['echo', effect('echo'), 'ends it'],
    ['treenoc', effect('treenoc'), 'burns it down'],
  ];

  it('only the named shots end a Gust, a Puddle, a Rime Urchin, a Chime or a Gnarlroot, so the words name them', () => {
    for (const [hero, text, verb] of rows) {
      const untouched = lifeAfterShot(hero, 'fiara', 0);
      expect(untouched, hero).toBeGreaterThan(0);
      expect(lifeAfterShot(hero, 'kindrel', Cmd.secondary), `${hero}: Cinder Spray is fire and does nothing`).toBe(untouched);
      for (const [foe, cmd] of FIRE_SHOTS) expect(lifeAfterShot(hero, foe, cmd), `${hero} vs ${foe}`).toBeLessThan(untouched);
      expect(text, hero).toContain(verb);
    }
    for (const [hero, text] of rows) {
      expect(text, hero).not.toMatch(/(^|\. )fire (burns|melts|dries)|; fire/i);
      for (const id of SNAG_FIRE_ABILITIES.filter((a) => FIRE_SHOTS.some(([, , s]) => s === a))) expect(text, hero).toContain(ABILITY_NAMES.get(abilityId(id)) ?? id);
      expect(text, hero).toContain('Fire Bomb');
    }
  });

  it('the Snag line is the one the menus show', () => {
    expect(SNAG_DESCRIPTION).toBe(SNAG_WORDS);
  });
});

describe('signature trap words', () => {
  it('Echo: each ring hurts, not only the second', () => {
    const w = duel('echo');
    plant(w);
    stand(w, 1);
    const afterFirst = hp(w, 1);
    expect(afterFirst).toBeLessThan(HP);
    stand(w, 70);
    expect(hp(w, 1)).toBeLessThan(afterFirst);
    expect(effect('echo')).toContain('hurting each time');
  });

  it('Rokcore: the shell goes by itself, so the words give its time', () => {
    const w = duel('rokcore');
    plant(w);
    run(w, SHELL_LIFE_TICKS - 25);
    expect(planted(w)).toBe(true);
    run(w, 50);
    expect(planted(w)).toBe(false);
    expect(effect('rokcore')).toContain(`until it breaks or ${String(SHELL_LIFE_TICKS / 50)} s pass`);
  });

  it('Curomo: the leech costs health', () => {
    const w = duel('curomo');
    plant(w);
    expect(hp(w, 0)).toBeLessThan(HP);
    expect(effect('curomo')).toContain('Costs a little health');
  });

  it("Fiara: a Water hero's shot puts the ember out, another shot pops it", () => {
    const ending = (foe: string, cmd: Command): number | undefined => {
      const w = duel('fiara', foe);
      plant(w);
      const events = [...step(w, [0, cmd | Cmd.left])];
      for (let i = 0; i < 75; i++) events.push(...step(w, [0, 0]));
      const end = events.find((e) => e.kind === SimEventKind.trapTriggered);
      return end?.reason;
    };
    expect(ending('morblass', Cmd.secondary)).toBe(TrapReason.doused);
    expect(ending('lavax', Cmd.primary)).toBe(TrapReason.broken);
    expect(effect('fiara')).toContain("a Water hero's shot puts it out");
  });
});

describe('hero words', () => {
  /** Life the foe has lost after `hero` uses `cmd` with the foe `gap` px to the right. */
  function hit(hero: string, cmd: Command, gap: number): number {
    const w = duel(hero);
    w.state.dir[0] = 0;
    w.state.x[1] = 300 + gap;
    step(w, [cmd | Cmd.right, 0]);
    run(w, 200);
    return HP - hp(w, 1);
  }

  it('Kindrel throws her cinders far, she does not leave them lying', () => {
    expect(hit('kindrel', Cmd.secondary, 900)).toBeGreaterThan(0);
    expect(blurb('kindrel')).toContain('throwing a ring of cinders all around');
  });

  it("Ouroth's flame, Abyssor's arms and Nykra's kelp stop well short of a shot's reach", () => {
    expect(hit('ouroth', Cmd.secondary, 200)).toBeGreaterThan(0);
    expect(hit('ouroth', Cmd.secondary, 500)).toBe(0);
    expect(blurb('ouroth')).toContain('a short gout of flame');
    expect(hit('abyssor', Cmd.primary, 200)).toBeGreaterThan(0);
    expect(hit('abyssor', Cmd.primary, 500)).toBe(0);
    expect(blurb('abyssor')).not.toContain('across the arena');
    expect(hit('nykra', Cmd.secondary, 180)).toBeGreaterThan(0);
    expect(hit('nykra', Cmd.secondary, 500)).toBe(0);
    expect(blurb('nykra')).not.toContain('from afar');
  });

  it('Glimmaw has no bite: her close move is a flash that stuns', () => {
    const w = duel('glimmaw');
    w.state.dir[0] = 0;
    w.state.x[1] = 360;
    let stunned = false;
    step(w, [Cmd.secondary, 0]);
    for (let i = 0; i < 60; i++) {
      step(w, [0, 0]);
      stunned ||= (w.state.arcade[ARCADE_E + ArcadeE.stunUntil] ?? 0) > (w.state.world[0] ?? 0);
    }
    expect(stunned).toBe(true);
    expect(blurb('glimmaw')).toContain('stuns whatever comes close');
    expect(blurb('glimmaw')).not.toContain('bites');
  });
});
