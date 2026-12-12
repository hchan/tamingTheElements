import { describe, expect, it } from 'vitest';
import { Cmd } from '../../commands';
import { EntityKind, EntityFlag, MAX_ENTITIES, type SimState } from '../../state';
import { EventSink, SimEventKind } from '../../events';
import { hash as stateHash } from '../../hash';
import { AIR_DIVERT_STEP, TERRAIN_AIR_DIVERT_ENABLED, shotDiverted } from './terrain';
import { AIR, duel, run, terrain } from './terrain-testkit';

const shotId = (s: SimState): number =>
  Array.from({ length: MAX_ENTITIES }, (_, i) => i).find((i) => s.kind[i] === EntityKind.projectile && ((s.flags[i] ?? 0) & EntityFlag.alive) !== 0) ?? -1;

describe('air patch divert', () => {
  it('ships on (SIM_VERSION 157)', () => {
    expect(TERRAIN_AIR_DIVERT_ENABLED).toBe(true);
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
    expect(shotDiverted(w.state, new EventSink(0), id, true)).toBe(true);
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
    expect(shotDiverted(w.state, new EventSink(0), id, true)).toBe(false);
    expect(w.state.vy[id]).toBe(vy);
  });

  it('flag on: a shot outside every patch is not diverted', () => {
    const w = duel('sindarosa', 'curomo');
    terrain(w, AIR, [[0, 0, 10, 10]]);
    run(w, 6, [Cmd.primary, 0]);
    expect(shotDiverted(w.state, new EventSink(0), shotId(w.state), true)).toBe(false);
  });

  it('flag off: the state hash is unchanged by the call', () => {
    const w = duel('sindarosa', 'curomo');
    terrain(w, AIR, [[0, 0, 2000, 2000]]);
    run(w, 6, [Cmd.primary, 0]);
    const before = stateHash(w.state);
    expect(shotDiverted(w.state, new EventSink(0), shotId(w.state), false)).toBe(false);
    expect(stateHash(w.state)).toBe(before);
  });

  it('flag on: one projectileDiverted per patch entry, none while inside; flag off: none', () => {
    const w = duel('sindarosa', 'curomo');
    terrain(w, AIR, [[0, 0, 2000, 2000]]);
    run(w, 6, [Cmd.primary, 0]);
    const id = shotId(w.state);
    const s = w.state;
    const inPatch = (): EventSink => {
      const sink = new EventSink(1);
      shotDiverted(s, sink, id, true);
      return sink;
    };
    s.px[id] = -5000; // previous position outside every patch: an entry
    s.py[id] = -5000;
    const first = inPatch().events.filter((e) => e.kind === SimEventKind.projectileDiverted);
    expect(first).toHaveLength(1);
    expect(first[0]?.sourceId).toBe(id);
    s.px[id] = s.x[id] ?? 0; // already inside: no second event
    s.py[id] = s.y[id] ?? 0;
    expect(inPatch().events).toHaveLength(0);
    s.px[id] = -5000;
    s.py[id] = -5000;
    const off = new EventSink(2);
    expect(shotDiverted(s, off, id, false)).toBe(false);
    expect(off.events).toHaveLength(0);
  });
});
