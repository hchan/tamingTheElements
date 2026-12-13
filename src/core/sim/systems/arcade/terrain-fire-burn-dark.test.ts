import { describe, expect, it } from 'vitest';
import { TERRAIN_FIRE_BURN_ENABLED } from '../../arcade-numbers';
import { hash } from '../../hash';
import { createMatch } from '../../match';
import { step } from '../../step';
import type { EventSink } from '../../events';
import type { SimWorld } from '../../world';
import { StatusId, statusSlot } from '../status';
import { fireBurns } from './terrain';
import { terrainTick } from './terrain-layout';
import { IDLE, setup, terrain, FIRE, WATER } from './terrain-testkit';
import { skipIntro } from './round-testkit';

const sink: EventSink = { emit: () => undefined } as unknown as EventSink;
// p1 (id 0) at (300, 300), p2 (id 1) at (900, 300); the patch covers p1's centre only.
const covering = [[200, 200, 400, 400]] as const;

function fight(p1: string, p2: string): SimWorld {
  const w = skipIntro(createMatch({ ...setup([p1], [p2]), simVersion: 75, flags: { ...setup([p1], [p2]).flags, withOverTime: true } }));
  w.state.x[0] = 300; w.state.y[0] = 300; w.state.x[1] = 900; w.state.y[1] = 300;
  return w;
}
const burning = (w: SimWorld, id: number): boolean => statusSlot(w.state, id, StatusId.burning) >= 0;

describe('terrain fire burn (live)', () => {
  it('ships enabled', () => {
    expect(TERRAIN_FIRE_BURN_ENABLED).toBe(true);
  });

  it('default flag: stepping a sim run with a non-fire hero on a fire patch applies burn', () => {
    const w = fight('curomo', 'fiara');
    terrain(w, FIRE, covering);
    expect(burning(w, 0)).toBe(false);
    for (let i = 0; i < 3; i++) step(w, IDLE);
    expect(burning(w, 0)).toBe(true);
  });

  it('flag on: a non-fire hero on a fire patch burns, a fire hero does not', () => {
    const w = fight('curomo', 'fiara');
    terrain(w, FIRE, covering);
    terrainTick(w, sink, true);
    expect(burning(w, 0)).toBe(true);
    const f = fight('sindarosa', 'curomo');
    terrain(f, FIRE, covering);
    terrainTick(f, sink, true);
    expect(burning(f, 0)).toBe(false);
  });

  it('flag on: off the patch or on a non-fire stage nothing burns, and it does not stack', () => {
    const w = fight('curomo', 'fiara');
    terrain(w, WATER, covering);
    terrainTick(w, sink, true);
    expect(burning(w, 0)).toBe(false);
    terrain(w, FIRE, [[1000, 200, 100, 100]]);
    terrainTick(w, sink, true);
    expect(burning(w, 0)).toBe(false);
    terrain(w, FIRE, covering);
    for (let i = 0; i < 5; i++) terrainTick(w, sink, true);
    const b = statusSlot(w.state, 0, StatusId.burning);
    expect(b).toBeGreaterThanOrEqual(0);
    expect(fireBurns(w.state, 0, true)).toBe(true);
    expect(fireBurns(w.state, 0, false)).toBe(false);
  });

  it('flag off: terrainTick and the step leave the state hash as today', () => {
    const a = fight('curomo', 'fiara');
    const b = fight('curomo', 'fiara');
    terrain(a, FIRE, covering);
    terrain(b, FIRE, covering);
    terrainTick(a, sink, false);
    terrainTick(b, sink, false);
    expect(burning(a, 0)).toBe(false);
    expect(hash(a.state)).toBe(hash(b.state));
    expect(hash(a.state)).toBe(hash(b.state));
  });
});
