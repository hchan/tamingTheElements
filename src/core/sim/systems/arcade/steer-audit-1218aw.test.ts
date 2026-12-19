import { describe, expect, it } from 'vitest';
import type { AbilityDefB } from '../../../data/abilities-b';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { DIR8_X, DIR8_Y } from '../../../math/dir8';
import { Cmd } from '../../commands';
import { createMatch } from '../../match';
import type { SimState } from '../../state';
import { initSteer, steerStep } from './steer';

const def = (every: number, max?: number): AbilityDefB => ({ steerEveryTicks: every, steerMaxTurns: max }) as unknown as AbilityDefB;
function bolt(spawn: number): SimState {
  const s = createMatch({
    simVersion: 10, seed: 5, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  }).state;
  s.expireTick[7] = spawn; s.dir[7] = spawn; s.speed[7] = 6;
  return s;
}
const { up, down, left } = Cmd;

describe('steer audit', () => {
  it('initSteer stores the spawn dir only for a steerable def', () => {
    const s = bolt(0);
    initSteer(s, 7, def(0), 5);
    expect(s.expireTick[7]).toBe(0);
    initSteer(s, 7, def(3), 5);
    expect(s.expireTick[7]).toBe(5);
  });
  it('steerStep is a no-op off-cadence, at age 0, with nothing held or a non-steerable def', () => {
    const s = bolt(0);
    steerStep(s, 7, def(4), 3, up);
    steerStep(s, 7, def(4), 0, up);
    steerStep(s, 7, def(4), 4, 0);
    steerStep(s, 7, def(0), 4, up);
    expect(s.dir[7]).toBe(0);
    steerStep(s, 7, def(4), 8, up);
    expect(s.dir[7]).toBe(1);
  });
  it('turns one step, rewrites velocity from speed, clamps to default max 2, and stops at the target', () => {
    const s = bolt(0);
    steerStep(s, 7, def(1), 1, down);
    expect(s.dir[7]).toBe(7);
    expect(s.vx[7]).toBe((DIR8_X[7] ?? 0) * 6);
    expect(s.vy[7]).toBe((DIR8_Y[7] ?? 0) * 6);
    steerStep(s, 7, def(1), 2, down);
    expect(s.dir[7]).toBe(6);
    steerStep(s, 7, def(1), 3, down);
    expect(s.dir[7]).toBe(6);
  });
  it('the exact opposite counts as +4 and clamps to max', () => {
    const s = bolt(0);
    steerStep(s, 7, def(1, 4), 1, left);
    expect(s.dir[7]).toBe(1);
    const d = bolt(0);
    for (let age = 1; age <= 4; age++) steerStep(d, 7, def(1), age, left);
    expect(d.dir[7]).toBe(2); // default max 2
    const t = bolt(0);
    t.dir[7] = 7;
    steerStep(t, 7, def(1, 1), 1, left);
    expect(t.dir[7]).toBe(0);
  });
});
