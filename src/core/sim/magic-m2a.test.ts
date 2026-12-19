import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createMatch } from './match';
import { step } from './step';
import {
  ARCADE_E,
  ARCADE_LENGTH,
  ARCADE_T,
  ARCADE_TEAM_BASE,
  ARCADE_W,
  ARCADE_WORLD_BASE,
  ArcadeT,
  MAX_ENTITIES,
  TEAM_COUNT,
} from './state';
import { FC, inputsArb, setupArb } from './sim-property-kit';

// Magic slice M2a (docs/design/archon-magic.md): the per-team field exists, nothing reads or writes it yet.
const magicIdx = (team: number): number => ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.magic;

describe('magic M2a: Arcade team block layout', () => {
  it('ArcadeT.magic is 26, the last team field, and ARCADE_T is 27', () => {
    expect(ArcadeT.magic).toBe(26);
    expect(ARCADE_T).toBe(27);
    expect(Math.max(...Object.values(ArcadeT))).toBe(ArcadeT.magic);
    expect(ARCADE_TEAM_BASE).toBe(MAX_ENTITIES * ARCADE_E);
    expect(ARCADE_WORLD_BASE).toBe(ARCADE_TEAM_BASE + TEAM_COUNT * 27);
    expect(ARCADE_LENGTH).toBe(ARCADE_WORLD_BASE + ARCADE_W);
  });
});

describe('magic M2a: property', () => {
  it('with withMagic off, ArcadeT.magic stays 0 on every tick (Arcade and Classic)', () => {
    const offArb = setupArb.map((s) => ({ ...s, flags: { ...s.flags, withMagic: false } }));
    fc.assert(
      fc.property(offArb, inputsArb, (setup, inputs) => {
        const world = createMatch(setup);
        const arcade = world.state.arcade;
        const check = (): void => {
          for (let t = 0; t < TEAM_COUNT; t++) expect(arcade[magicIdx(t)] ?? 0).toBe(0);
        };
        check();
        for (const cmds of inputs) {
          step(world, cmds);
          check();
        }
        expect(arcade.length).toBe(setup.flags.rulesetArcade ? ARCADE_LENGTH : 0);
      }),
      FC,
    );
  });
});
