import { describe, expect, it } from 'vitest';
import { STILL_CAST_ENABLED, STILL_CAST_TICKS, cooldownTicksFor } from '../../arcade-numbers';
import { advanceGameClock, now } from '../../clock';
import { Cmd } from '../../commands';
import { hash } from '../../hash';
import { createMatch } from '../../match';
import { cooldownIdx } from '../../state';
import type { EventSink } from '../../events';
import type { SimWorld } from '../../world';
import { movementSystem } from '../movement';
import { ABILITY_DEFS } from '../projectile';
import { recordPresses } from './buffer';
import { startDash } from './dash';
import { isStillCast } from './still-cast';
import { setup } from './terrain-testkit';
import { skipIntro } from './round-testkit';

const sink: EventSink = { emit: () => undefined } as unknown as EventSink;
const RIGHT: readonly [number, number] = [Cmd.right, 0];
const FIRE_BLAST = ABILITY_DEFS.find((d) => d.id === 'fire-blast');

function fresh(): SimWorld {
  const w = skipIntro(createMatch(setup(['sindarosa'], ['curomo'])));
  w.state.x[0] = 300; w.state.y[0] = 300; w.state.x[1] = 900; w.state.y[1] = 300;
  return w;
}

/** sindarosa (slot 0 fire-blast) having cast on the current tick. */
function cast(): SimWorld {
  const w = fresh();
  w.state.abil[cooldownIdx(0, 0)] = now(w.state) + cooldownTicksFor(FIRE_BLAST ?? ABILITY_DEFS[0] as never, true) + 1;
  return w;
}

describe('cast root (dark)', () => {
  it('ships disabled, with data on Fire Blast', () => {
    expect(STILL_CAST_ENABLED).toBe(false);
    expect(FIRE_BLAST?.stillCastTicks).toBe(STILL_CAST_TICKS);
  });

  it('flag on: walking is ignored for the window and resumes after', () => {
    const w = cast();
    const s = w.state;
    for (let i = 0; i < STILL_CAST_TICKS; i++) {
      expect(isStillCast(s, 0, true)).toBe(true);
      movementSystem(w, RIGHT, sink, true);
      expect(s.x[0]).toBe(300);
      advanceGameClock(s);
    }
    expect(isStillCast(s, 0, true)).toBe(false);
    for (let i = 0; i < 3; i++) movementSystem(w, RIGHT, sink, true);
    expect(s.x[0]).toBeGreaterThan(300);
  });

  it('flag on: a Dash press does not start inside the window', () => {
    const w = cast();
    const dash: readonly [number, number] = [Cmd.right | Cmd.dash, 0];
    recordPresses(w.state, dash);
    startDash(w, sink, 0, dash[0], true);
    expect(w.state.vx[0]).toBe(0);
    const free = fresh();
    recordPresses(free.state, dash);
    startDash(free, sink, 0, dash[0], true);
    expect(free.state.vx[0]).toBeGreaterThan(0);
  });

  it('flag off: the cast does not root, and an uncast match hashes the same either way', () => {
    const a = cast();
    movementSystem(a, RIGHT, sink);
    expect(a.state.x[0]).toBeGreaterThan(300);
    expect(isStillCast(a.state, 0, false)).toBe(false);
    const b = fresh();
    const c = fresh();
    movementSystem(b, RIGHT, sink);
    movementSystem(c, RIGHT, sink, false);
    expect(hash(b.state)).toBe(hash(c.state));
  });
});
