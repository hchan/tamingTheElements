import { describe, expect, it } from 'vitest';
import { EntityFlag } from '../../sim/state';
import { Cmd } from '../../sim/commands';
import type { FighterView, ObservationView } from '../agent';
import { AttackAgent, isInMeleeRange, secondaryPrecondition, type AttackAbility } from './attack';

/** Mutation-survivor pins for attack.ts: exact boundaries of the melee reach and the heal/load edge cases. */

const SELF = { x: 500, y: 300, w: 80, h: 80 };
const box = (dx: number, dy: number): { x: number; y: number; w: number; h: number } => ({
  x: SELF.x + dx,
  y: SELF.y + dy,
  w: 80,
  h: 80,
});

describe('isInMeleeRange boundaries', () => {
  it('x reach is strict: deltaX equal to the width is out, one less is in (directional)', () => {
    // dx = 40 is on the sameX edge (40 <= 80 / 2) and dy is far, so only the x rule can hit.
    expect(isInMeleeRange(SELF, box(40, 200), 40, 40, 'directional')).toBe(false);
    expect(isInMeleeRange(SELF, box(40, 200), 41, 40, 'directional')).toBe(true);
  });

  it('y reach is strict on deltaX: deltaX equal to the height is out, one less is in', () => {
    // dy = 0 gives sameY, dx = 100 is beyond sameX, so only the y rule can hit.
    expect(isInMeleeRange(SELF, box(100, 0), 10, 100, 'directional')).toBe(false);
    expect(isInMeleeRange(SELF, box(100, 0), 10, 101, 'directional')).toBe(true);
  });

  it('explosion halves the width exactly (not a third)', () => {
    // w = 100 -> reach 50; dx = 40 is inside 50 but outside 100 / 3.
    expect(isInMeleeRange(SELF, box(40, 100), 100, 10, 'explosion')).toBe(true);
    // w = 80 -> reach 40; dx = 40 is exactly out.
    expect(isInMeleeRange(SELF, box(40, 100), 80, 10, 'explosion')).toBe(false);
  });
});

describe('heal precondition', () => {
  const heal: AttackAbility = { type: 'heal', maxActive: 5 };
  it('fires whenever hp differs from max, including an overheal above max', () => {
    expect(secondaryPrecondition(heal, { ...SELF, hp: 120, maxHp: 100 }, box(0, 0))).toBe(true);
    expect(secondaryPrecondition(heal, { ...SELF, hp: 99, maxHp: 100 }, box(0, 0))).toBe(true);
    expect(secondaryPrecondition(heal, { ...SELF, hp: 100, maxHp: 100 }, box(0, 0))).toBe(false);
  });

  it('the agent emits secondary for an overhealed self', () => {
    const agent = new AttackAgent({ primary: { type: 'other', maxActive: 1 }, secondary: heal });
    const self: FighterView = { id: 0, ...SELF, hp: 120, maxHp: 100, flags: EntityFlag.alive, alive: true };
    const opp: FighterView = { id: 1, ...box(300, 300), hp: 100, maxHp: 100, flags: EntityFlag.alive, alive: true };
    const v = { side: 0, tick: 0, self, opponent: opp, cooldowns: [0, 0, 0, 0], matchSeed: 0 } as unknown as ObservationView;
    expect(agent.observe(v) & Cmd.secondary).toBe(Cmd.secondary);
  });
});

describe('save/load', () => {
  it('accepts every facing, including east, and round-trips it', () => {
    for (const facing of ['n', 'e', 's', 'w'] as const) {
      const agent = new AttackAgent({ primary: { type: 'range', maxActive: 1 } });
      agent.load({ facing });
      expect(agent.direction).toBe(facing);
      expect(agent.save()).toEqual({ facing });
    }
  });

  it('rejects an unknown facing', () => {
    const agent = new AttackAgent({ primary: { type: 'range', maxActive: 1 } });
    expect(() => {
      agent.load({ facing: 'x' });
    }).toThrow(TypeError);
  });
});
