import { describe, expect, it } from 'vitest';
import { Cmd } from '../../commands';
import { EntityKind, EntityFlag, MAX_ENTITIES, type SimState } from '../../state';
import { hash as stateHash } from '../../hash';
import { AIR_DIVERT_STEP, TERRAIN_AIR_DIVERT_ENABLED, shotDiverted } from './terrain';
import { AIR, duel, run, terrain } from './terrain-testkit';

const shotId = (s: SimState): number =>
  Array.from({ length: MAX_ENTITIES }, (_, i) => i).find((i) => s.kind[i] === EntityKind.projectile && ((s.flags[i] ?? 0) & EntityFlag.alive) !== 0) ?? -1;

describe('air patch divert (dark)', () => {
  it('ships off', () => {
    expect(TERRAIN_AIR_DIVERT_ENABLED).toBe(false);
    expect(Number.isInteger(AIR_DIVERT_STEP)).toBe(true);
  });

  it('flag on: a non-air shot inside an air patch changes vy by the step; vx unchanged', () => {
    const w = duel('sindarosa', 'curomo');
    terrain(w, AIR, [[0, 0, 2000, 2000]]);
    run(w, 6, [Cmd.primary, 0]);
    const id = shotId(w.state);
    expect(id).toBeGreaterThanOrEqual(0);
    const vx = w.state.vx[id] ?? 0;
    const vy = w.state.vy[id] ?? 0;
    expect(shotDiverted(w.state, id, true)).toBe(true);
    expect(w.state.vy[id]).toBe(vy + AIR_DIVERT_STEP);
    expect(w.state.vx[id]).toBe(vx);
  });

  it('flag on: an air hero\'s own shot is not diverted', () => {
    const w = duel('zephra', 'curomo');
    terrain(w, AIR, [[0, 0, 2000, 2000]]);
    run(w, 6, [Cmd.primary, 0]);
    const id = shotId(w.state);
    expect(id).toBeGreaterThanOrEqual(0);
    const vy = w.state.vy[id] ?? 0;
    expect(shotDiverted(w.state, id, true)).toBe(false);
    expect(w.state.vy[id]).toBe(vy);
  });

  it('flag on: a shot outside every patch is not diverted', () => {
    const w = duel('sindarosa', 'curomo');
    terrain(w, AIR, [[0, 0, 10, 10]]);
    run(w, 6, [Cmd.primary, 0]);
    expect(shotDiverted(w.state, shotId(w.state), true)).toBe(false);
  });

  it('flag off (default): the state hash is unchanged by the call', () => {
    const w = duel('sindarosa', 'curomo');
    terrain(w, AIR, [[0, 0, 2000, 2000]]);
    run(w, 6, [Cmd.primary, 0]);
    const before = stateHash(w.state);
    expect(shotDiverted(w.state, shotId(w.state))).toBe(false);
    expect(stateHash(w.state)).toBe(before);
  });
});
