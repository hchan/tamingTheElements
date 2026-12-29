import { describe, expect, it } from 'vitest';
import { Cmd, DEFAULT_SIM_FLAGS, EntityFlag, SIM_VERSION, characterId, cooldownIdx, createMatch, step } from '@core/index';
import type { SimWorld } from '@core/index';
import { lessonsFor } from './ability-lessons';
import { characterDetails } from './character-details';
import { heroProfile } from './hero-info';

const lines = (name: string, ability: string): string[] => [
  ...(characterDetails({ id: 'g1', characterName: name, experience: 1 }, 1, 1)?.abilities.find((a) => a.id === ability)?.lines ?? []),
];

/** Two heroes side by side, the second one east of the first. `current`: the rules of Versus, World Tour and Online. */
function duel(a: string, b: string, current: boolean): SimWorld {
  const world = createMatch({
    simVersion: SIM_VERSION,
    seed: 1,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: current },
    chapter: 1,
    difficulty: 1,
    p1: [{ character: characterId(a), xp: 1 }],
    p2: [{ character: characterId(b), xp: 1 }],
  });
  const s = world.state;
  for (let i = 0; i < 250; i++) step(world, [0, 0]); // past the round intro
  s.x[0] = 500; s.y[0] = 300; s.x[1] = 580; s.y[1] = 300;
  s.dir[0] = 0;
  return world;
}

/** Health the second hero loses in the 30 ticks after the first presses `cmd`, faded throughout when `faded`. */
function loss(a: string, cmd: number, current: boolean, faded = true): number {
  const world = duel(a, 'pax', current);
  const s = world.state;
  if (faded) s.flags[1] = (s.flags[1] ?? 0) | EntityFlag.translucent;
  const before = s.hp[1] ?? 0;
  step(world, [cmd, 0]);
  for (let i = 0; i < 30; i++) step(world, [0, 0]);
  return before - (s.hp[1] ?? 0);
}

describe('what a faded hero is safe from', () => {
  it.each([false, true])('is hit by Ice Shock and Steal Health but not by a shot (current rules: %s)', (current) => {
    expect(loss('curomo', Cmd.primary, current)).toBeGreaterThan(0);
    expect(loss('wispera', Cmd.secondary, current)).toBeGreaterThan(0);
    expect(loss('fiara', Cmd.secondary, current, false)).toBeGreaterThan(0);
    expect(loss('fiara', Cmd.secondary, current)).toBe(0);
  });

  it('is never said to be safe from every attack', () => {
    const texts = [
      lines('Echo', 'fade').join(' '),
      lines('Sindarosa', 'translucent-flame').join(' '),
      heroProfile(characterId('sindarosa')).abilities.map((a) => a.description).join(' '),
      lessonsFor(characterId('sindarosa')).map((l) => l?.line).join(' '),
    ];
    for (const text of texts) {
      expect(text).toContain('shots and most strikes');
      expect(text).not.toContain("opponent's attacks");
    }
  });
});

describe('the Fireball line of the hero detail screen', () => {
  it('gives the figure a shot hits for up close, not the one it grows to', () => {
    const world = duel('fiara', 'lavax', false); // same element, so no matchup counts
    const s = world.state;
    const before = s.hp[1] ?? 0;
    step(world, [Cmd.secondary, 0]);
    for (let i = 0; i < 30 && s.hp[1] === before; i++) step(world, [0, 0]);
    const line = lines('Fiara', 'fireball').find((l) => l.startsWith('Damage :')) ?? '';
    const said = Number(/about (\d+) up close, more the farther it goes/.exec(line)?.[1]);
    expect(s.hp[1]).toBeLessThan(before);
    expect(Math.abs(said - (before - (s.hp[1] ?? 0)))).toBeLessThanOrEqual(1);
  });
});

// The detail screen shows garrison heroes, whose fights run these rules: the data line is right and stays.
describe('Entangling Vines in a garrison fight', () => {
  it('stops the foe walking and casting, as its line says', () => {
    const world = duel('treenoc', 'pax', false);
    const s = world.state;
    step(world, [Cmd.primary, 0]);
    for (let i = 0; i < 30 && ((s.flags[1] ?? 0) & EntityFlag.frozen) === 0; i++) step(world, [0, 0]);
    const x = s.x[1];
    step(world, [0, Cmd.right | Cmd.secondary]);
    expect(s.x[1]).toBe(x);
    expect(s.abil[cooldownIdx(1, 1)]).toBe(0); // Ground Shock never started
    expect((s.flags[1] ?? 0) & EntityFlag.frozen).not.toBe(0);
    expect(lines('Treenoc', 'entangling-vines').join(' ')).toContain('cannot move or cast any abilities');
  });
});
