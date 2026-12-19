import { describe, expect, it } from 'vitest';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { Cmd, NO_COMMAND, type Command } from '../commands';
import { EventSink, SimEventKind } from '../events';
import { createMatch } from '../match';
import type { SimWorld } from '../world';
import { controlledId, movementSystem } from './movement';

function classic(): SimWorld {
  const r = [{ character: characterId('pax'), xp: 1 }];
  return createMatch({ simVersion: 1, seed: 3, flags: DEFAULT_SIM_FLAGS, chapter: 1, difficulty: 1, p1: r, p2: r });
}

function run(w: SimWorld, a: Command, b: Command = NO_COMMAND): EventSink {
  const sink = new EventSink(0);
  movementSystem(w, [a, b], sink);
  return sink;
}

describe('movement audit 1218q (Classic walls)', () => {
  it('the arena edge is inclusive on all four sides; past it the player is held and the enemy slides per axis', () => {
    const w = classic();
    const s = w.state;
    const a = w.arena;
    const foe = controlledId(w, 1);
    const sp = s.speed[0] ?? 0;
    const spf = s.speed[foe] ?? 0;
    expect(sp).toBeGreaterThan(0);

    // Flush with the right edge after the step: allowed, a moved event.
    s.x[0] = a.x + a.w - (s.w[0] ?? 0) - sp;
    s.y[0] = 300;
    let sink = run(w, Cmd.right);
    expect(s.x[0]).toBe(a.x + a.w - (s.w[0] ?? 0));
    expect(sink.events.find((e) => e.sourceId === 0)?.kind).toBe(SimEventKind.moved);
    // One more step goes past: held, blocked.
    sink = run(w, Cmd.right);
    expect(s.x[0]).toBe(a.x + a.w - (s.w[0] ?? 0));
    expect(sink.events.find((e) => e.sourceId === 0)?.kind).toBe(SimEventKind.blocked);

    // Bottom edge, flush then past.
    s.x[0] = 400;
    s.y[0] = a.y + a.h - (s.h[0] ?? 0) - sp;
    sink = run(w, Cmd.down);
    expect(s.y[0]).toBe(a.y + a.h - (s.h[0] ?? 0));
    expect(sink.events.find((e) => e.sourceId === 0)?.kind).toBe(SimEventKind.moved);
    run(w, Cmd.down);
    expect(s.y[0]).toBe(a.y + a.h - (s.h[0] ?? 0));

    // Left and top edges are inclusive too.
    s.x[0] = a.x + sp;
    s.y[0] = a.y + sp;
    sink = run(w, Cmd.left | Cmd.up);
    expect([s.x[0], s.y[0]]).toEqual([a.x, a.y]);
    expect(sink.events.find((e) => e.sourceId === 0)?.kind).toBe(SimEventKind.moved);

    // Top edge: past blocked and held.
    s.y[0] = a.y;
    sink = run(w, Cmd.up);
    expect(s.y[0]).toBe(a.y);
    expect(sink.events.find((e) => e.sourceId === 0)?.kind).toBe(SimEventKind.blocked);

    // Enemy at the right wall keeps y, restores x; blocked on both axes in a corner restores both.
    s.x[foe] = a.x + a.w - (s.w[foe] ?? 0);
    s.y[foe] = 300;
    run(w, NO_COMMAND, Cmd.right | Cmd.down);
    expect(s.x[foe]).toBe(a.x + a.w - (s.w[foe] ?? 0));
    expect(s.y[foe]).toBe(300 + spf);
    s.x[foe] = a.x + 100;
    s.y[foe] = a.y + a.h - (s.h[foe] ?? 0);
    run(w, NO_COMMAND, Cmd.right | Cmd.down);
    expect(s.x[foe]).toBe(a.x + 100 + spf);
    expect(s.y[foe]).toBe(a.y + a.h - (s.h[foe] ?? 0));
    s.x[foe] = a.x;
    s.y[foe] = a.y;
    run(w, NO_COMMAND, Cmd.left | Cmd.up);
    expect([s.x[foe], s.y[foe]]).toEqual([a.x, a.y]);
  });
});
