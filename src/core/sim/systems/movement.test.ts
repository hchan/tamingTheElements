import { describe, expect, it } from 'vitest';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { Cmd, NO_COMMAND, type Command } from '../commands';
import { EventSink, SimEventKind } from '../events';
import { createMatch } from '../match';
import { EntityFlag } from '../state';
import type { SimWorld } from '../world';
import { controlledId, facingFor, movementSystem } from './movement';

const roster = (r: string, n = 1): { character: ReturnType<typeof characterId>; xp: number }[] =>
  Array.from({ length: n }, () => ({ character: characterId(r), xp: 1 }));

function classic(p1 = 1): SimWorld {
  return createMatch({ simVersion: 1, seed: 3, flags: DEFAULT_SIM_FLAGS, chapter: 1, difficulty: 1, p1: roster('pax', p1), p2: roster('pax') });
}

function run(w: SimWorld, a: Command, b: Command = NO_COMMAND): EventSink {
  const sink = new EventSink(0);
  movementSystem(w, [a, b], sink);
  return sink;
}

describe('facingFor (legacy bindNewDirection)', () => {
  it('x wins over y and no input keeps the facing', () => {
    expect(facingFor(1, 1, 9)).toBe(0); // east
    expect(facingFor(-1, -1, 9)).toBe(4); // west
    expect(facingFor(0, 1, 9)).toBe(6); // south
    expect(facingFor(0, -1, 9)).toBe(2); // north
    expect(facingFor(0, 0, 5)).toBe(5);
  });
});

describe('controlledId', () => {
  it('is the lowest alive, unbenched character of the team', () => {
    const w = classic(3);
    const s = w.state;
    expect(controlledId(w, 0)).toBe(0);
    // Only the active one is unbenched at the start; bench it and bring the others in one at a time.
    s.flags[0] = (s.flags[0] ?? 0) | EntityFlag.benched;
    s.flags[1] = (s.flags[1] ?? 0) & ~EntityFlag.benched;
    s.flags[2] = (s.flags[2] ?? 0) & ~EntityFlag.benched;
    expect(controlledId(w, 0)).toBe(1);
    s.flags[1] = EntityFlag.benched; // not alive any more
    expect(controlledId(w, 0)).toBe(2);
  });

  it('is -1 when the whole team is benched', () => {
    const w = classic();
    const foe = controlledId(w, 1);
    w.state.flags[foe] = (w.state.flags[foe] ?? 0) | EntityFlag.benched;
    expect(controlledId(w, 1)).toBe(-1);
  });
});

describe('movementSystem (Classic)', () => {
  it('moves the controlled character by its speed and emits moved', () => {
    const w = classic();
    const s = w.state;
    s.x[0] = 400; s.y[0] = 300; s.dir[0] = 6;
    const speed = s.speed[0] ?? 0;
    expect(speed).toBeGreaterThan(0);
    const sink = run(w, Cmd.right);
    expect(s.x[0]).toBe(400 + speed);
    expect(s.y[0]).toBe(300);
    expect(s.px[0]).toBe(400);
    expect(s.dir[0]).toBe(0);
    const ev = sink.events.find((e) => e.sourceId === 0);
    expect(ev?.kind).toBe(SimEventKind.moved);
    expect(ev?.x).toBe(400 + speed);
  });

  it('a diagonal applies both axes', () => {
    const w = classic();
    const s = w.state;
    s.x[0] = 400; s.y[0] = 300;
    run(w, Cmd.up | Cmd.left);
    expect(s.x[0]).toBeLessThan(400);
    expect(s.y[0]).toBeLessThan(300);
  });

  it('no input changes nothing and emits no event for that character', () => {
    const w = classic();
    const s = w.state;
    s.x[0] = 400; s.y[0] = 300; s.dir[0] = 6;
    const sink = run(w, NO_COMMAND);
    expect(s.x[0]).toBe(400);
    expect(s.dir[0]).toBe(6);
    expect(sink.events.filter((e) => e.sourceId === 0)).toHaveLength(0);
  });

  it('the player undoes the whole step at a wall and emits blocked', () => {
    const w = classic();
    const s = w.state;
    s.x[0] = w.arena.x; s.y[0] = 300;
    const sink = run(w, Cmd.left | Cmd.down);
    expect(s.x[0]).toBe(w.arena.x);
    expect(s.y[0]).toBe(300); // y restored too, not just the blocked axis
    expect(sink.events.find((e) => e.sourceId === 0)?.kind).toBe(SimEventKind.blocked);
  });

  it('the enemy keeps the free axis when blocked on the other', () => {
    const w = classic();
    const s = w.state;
    const foe = controlledId(w, 1);
    s.x[foe] = w.arena.x; s.y[foe] = 300;
    const speed = s.speed[foe] ?? 0;
    run(w, NO_COMMAND, Cmd.left | Cmd.down);
    expect(s.x[foe]).toBe(w.arena.x);
    expect(s.y[foe]).toBe(300 + speed);
  });

  it('a character that cannot act (frozen) does not move or turn', () => {
    const w = classic();
    const s = w.state;
    s.x[0] = 400; s.y[0] = 300; s.dir[0] = 6;
    s.flags[0] = (s.flags[0] ?? 0) | EntityFlag.frozen;
    const sink = run(w, Cmd.right);
    expect(s.x[0]).toBe(400);
    expect(s.dir[0]).toBe(6);
    expect(sink.events.filter((e) => e.sourceId === 0)).toHaveLength(0);
  });
});
