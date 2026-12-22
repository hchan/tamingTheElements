import { describe, expect, it } from 'vitest';
import { DEVIL_HP, TRAP_BOX_PX, TrapKind, TrapReason } from '../../../data/arcade';
import { now } from '../../clock';
import { EventSink, SimEventKind } from '../../events';
import { ARCADE_E, ArcadeE, TRAP_STRIDE, TrapF } from '../../state';
import type { SimWorld } from '../../world';
import { devilBlocks, devilMeleeHit } from './trap-devil';
import { A, armed, SET, T } from './devil-testkit';

describe('devilBlocks', () => {
  const shot = (w: SimWorld, dmg: number, team = 1, dx = 5, dy = 5, size = 10): number => {
    const s = w.state;
    const id = 2;
    s.team[id] = team; s.hp[id] = dmg; s.w[id] = size; s.h[id] = size;
    s.x[id] = A(w, TrapF.x) + dx; s.y[id] = A(w, TrapF.y) + dy;
    return id;
  };

  it('ignores flag off, same team, unarmed, misses, other kinds and non-Cyclonius owners', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    expect(devilBlocks(s, sink, shot(w, 3), false)).toBe(false);
    expect(devilBlocks(s, sink, shot(w, 3, 0), true)).toBe(false);
    expect(devilBlocks(s, sink, shot(w, 3, 1, 300, 300), true)).toBe(false);
    SET(w, TrapF.kind, TrapKind.spike);
    expect(devilBlocks(s, sink, shot(w, 3), true)).toBe(false);
    SET(w, TrapF.kind, TrapKind.gust);
    SET(w, TrapF.owner, 1);
    expect(devilBlocks(s, sink, shot(w, 3), true)).toBe(false);
    SET(w, TrapF.owner, 0);
    SET(w, TrapF.armAt, 1);
    expect(devilBlocks(s, sink, shot(w, 3), true)).toBe(false);
    expect(sink.events).toHaveLength(0);
  });

  it('overlap is strict on all four edges', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    const size = 10;
    expect(devilBlocks(s, sink, shot(w, 1, 1, -size, 5, size), true)).toBe(false);
    expect(devilBlocks(s, sink, shot(w, 1, 1, TRAP_BOX_PX, 5, size), true)).toBe(false);
    expect(devilBlocks(s, sink, shot(w, 1, 1, 5, -size, size), true)).toBe(false);
    expect(devilBlocks(s, sink, shot(w, 1, 1, 5, TRAP_BOX_PX, size), true)).toBe(false);
    expect(devilBlocks(s, sink, shot(w, 1, 1, -size + 1, 5, size), true)).toBe(true);
    SET(w, TrapF.armAt, -DEVIL_HP);
    expect(devilBlocks(s, sink, shot(w, 1, 1, TRAP_BOX_PX - 1, 5, size), true)).toBe(true);
    expect(devilBlocks(s, sink, shot(w, 1, 1, 5, -size + 1, size), true)).toBe(true);
    expect(devilBlocks(s, sink, shot(w, 1, 1, 5, TRAP_BOX_PX - 1, size), true)).toBe(true);
  });

  it('damage is whole and at least 1; the event carries the shot position', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    const id = shot(w, 0);
    expect(devilBlocks(s, sink, id, true)).toBe(true);
    expect(A(w, TrapF.armAt)).toBe(-(DEVIL_HP - 1));
    const ev = sink.events.find((e) => e.kind === SimEventKind.projectileBlocked);
    expect(ev?.sourceId).toBe(id);
    expect(ev?.['x']).toBe(s.x[id]);
    expect(ev?.['y']).toBe(s.y[id]);
    s.hp[id] = 2.9;
    expect(devilBlocks(s, sink, id, true)).toBe(true);
    expect(A(w, TrapF.armAt)).toBe(-(DEVIL_HP - 1 - 2));
  });

  it('breaks exactly at zero with reason broken and the devil position', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    const x = A(w, TrapF.x);
    const y = A(w, TrapF.y);
    expect(devilBlocks(s, sink, shot(w, DEVIL_HP - 1), true)).toBe(true);
    expect(A(w, TrapF.armAt)).toBe(-1);
    expect(A(w, TrapF.kind)).toBe(TrapKind.gust);
    expect(devilBlocks(s, sink, shot(w, 1), true)).toBe(true);
    expect(A(w, TrapF.kind)).toBe(0);
    const ev = sink.events.find((e) => e.kind === SimEventKind.trapTriggered);
    expect(ev?.['reason']).toBe(TrapReason.broken);
    expect(ev?.['x']).toBe(x);
    expect(ev?.['y']).toBe(y);
  });

  it('finds a later slot when an earlier one is elsewhere', () => {
    const w = armed();
    const s = w.state;
    for (let f = 0; f < TRAP_STRIDE; f++) s.arcade[T(1, f)] = s.arcade[T(0, f)] ?? 0;
    const id = shot(w, 3);
    SET(w, TrapF.x, 0); SET(w, TrapF.y, 0);
    expect(devilBlocks(s, new EventSink(now(s)), id, true)).toBe(true);
    expect(s.arcade[T(1, TrapF.armAt)]).toBe(-(DEVIL_HP - 3));
    expect(A(w, TrapF.armAt)).toBe(-DEVIL_HP);
  });
});

describe('devilMeleeHit', () => {
  const melee = (w: SimWorld, id: number, dmg: number, dx = 0, dy = 0, team = 1): number => {
    const s = w.state;
    s.team[id] = team; s.hp[id] = dmg; s.w[id] = 20; s.h[id] = 20;
    s.x[id] = A(w, TrapF.x) + dx; s.y[id] = A(w, TrapF.y) + dy;
    return id;
  };
  const mark = (w: SimWorld, id: number): number => w.state.arcade[id * ARCADE_E + ArcadeE.rollMark] ?? 0;

  it('ignores flag off, same team, unarmed, misses, other kinds and non-Cyclonius owners', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    devilMeleeHit(s, sink, melee(w, 3, 4), false);
    devilMeleeHit(s, sink, melee(w, 3, 4, 0, 0, 0), true);
    devilMeleeHit(s, sink, melee(w, 3, 4, 300, 300), true);
    SET(w, TrapF.kind, TrapKind.spike);
    devilMeleeHit(s, sink, melee(w, 3, 4), true);
    SET(w, TrapF.kind, TrapKind.gust);
    SET(w, TrapF.owner, 1);
    devilMeleeHit(s, sink, melee(w, 3, 4), true);
    SET(w, TrapF.owner, 0);
    SET(w, TrapF.armAt, 1);
    devilMeleeHit(s, sink, melee(w, 3, 4), true);
    expect(sink.events).toHaveLength(0);
    expect(mark(w, 3)).toBe(0);
    expect(A(w, TrapF.armAt)).toBe(1);
  });

  it('does nothing outside Arcade (empty arcade block)', () => {
    const w = armed();
    const s = w.state;
    const id = melee(w, 3, 4);
    const saved = s.arcade;
    (s as { arcade: Int32Array }).arcade = new Int32Array(0);
    expect(() => { devilMeleeHit(s, new EventSink(0), id, true); }).not.toThrow();
    (s as { arcade: Int32Array }).arcade = saved;
    expect(A(w, TrapF.armAt)).toBe(-DEVIL_HP);
  });

  it('overlap is strict on all four edges', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    // melee box 20x20
    for (const [dx, dy] of [[-20, 0], [TRAP_BOX_PX, 0], [0, -20], [0, TRAP_BOX_PX]] as const) {
      devilMeleeHit(s, sink, melee(w, 3, 1, dx, dy), true);
      expect(A(w, TrapF.armAt)).toBe(-DEVIL_HP);
    }
    for (const [dx, dy] of [[-19, 0], [TRAP_BOX_PX - 1, 0], [0, -19], [0, TRAP_BOX_PX - 1]] as const) {
      SET(w, TrapF.armAt, -DEVIL_HP);
      s.arcade[3 * ARCADE_E + ArcadeE.rollMark] = 0;
      devilMeleeHit(s, sink, melee(w, 3, 1, dx, dy), true);
      expect(A(w, TrapF.armAt)).toBe(-(DEVIL_HP - 1));
    }
  });

  it('marks the melee with game tick + 1, hits once, whole at-least-1 damage', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    const id = melee(w, 3, 0);
    devilMeleeHit(s, sink, id, true);
    expect(mark(w, id)).toBe(now(s) + 1);
    expect(A(w, TrapF.armAt)).toBe(-(DEVIL_HP - 1));
    s.hp[id] = 5;
    devilMeleeHit(s, sink, id, true);
    expect(A(w, TrapF.armAt)).toBe(-(DEVIL_HP - 1));
    const other = melee(w, 4, 3.9);
    devilMeleeHit(s, sink, other, true);
    expect(A(w, TrapF.armAt)).toBe(-(DEVIL_HP - 1 - 3));
    expect(sink.events).toHaveLength(0); // melee does not emit a block event
  });

  it('breaks exactly at zero with reason broken; marks even then', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    const x = A(w, TrapF.x);
    devilMeleeHit(s, sink, melee(w, 3, DEVIL_HP - 1), true);
    expect(A(w, TrapF.kind)).toBe(TrapKind.gust);
    expect(A(w, TrapF.armAt)).toBe(-1);
    devilMeleeHit(s, sink, melee(w, 4, 1), true);
    expect(A(w, TrapF.kind)).toBe(0);
    const ev = sink.events.find((e) => e.kind === SimEventKind.trapTriggered);
    expect(ev?.['reason']).toBe(TrapReason.broken);
    expect(ev?.['x']).toBe(x);
    expect(mark(w, 4)).toBe(now(s) + 1);
  });

  it('finds a later slot when an earlier one is elsewhere', () => {
    const w = armed();
    const s = w.state;
    for (let f = 0; f < TRAP_STRIDE; f++) s.arcade[T(1, f)] = s.arcade[T(0, f)] ?? 0;
    const id = melee(w, 3, 3);
    SET(w, TrapF.x, 0); SET(w, TrapF.y, 0);
    devilMeleeHit(s, new EventSink(now(s)), id, true);
    expect(s.arcade[T(1, TrapF.armAt)]).toBe(-(DEVIL_HP - 3));
    expect(A(w, TrapF.armAt)).toBe(-DEVIL_HP);
  });
});
