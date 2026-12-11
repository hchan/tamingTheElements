import { describe, expect, it } from 'vitest';
import { Cmd } from '../../commands';
import { EntityFlag, EntityKind, MAX_ENTITIES } from '../../state';
import type { SimWorld } from '../../world';
import { CAST_ABORT_ENABLED, abortSwings } from './cast-abort';
import { duel, run } from './terrain-testkit';
import { skipIntro } from './round-testkit';

function swings(w: SimWorld): number {
  const s = w.state;
  let n = 0;
  for (let id = 0; id < MAX_ENTITIES; id++) if (s.kind[id] === EntityKind.melee && ((s.flags[id] ?? 0) & EntityFlag.alive) !== 0) n++;
  return n;
}

function windup(): SimWorld {
  const w = skipIntro(duel('curomo'));
  w.state.x[1] = 1500; // out of reach: the swing cannot hit
  run(w, 1, [Cmd.primary, 0]);
  return w;
}

describe('cast abort (dark)', () => {
  it('ships disabled', () => {
    expect(CAST_ABORT_ENABLED).toBe(false);
  });

  it('flag on: Guard cancels an unhit wind-up and the caster is free', () => {
    const w = windup();
    expect(swings(w)).toBe(1);
    expect((w.state.flags[0] ?? 0) & EntityFlag.frozen).not.toBe(0);
    expect(abortSwings(w, 0, Cmd.guard, true)).toBe(1);
    expect(swings(w)).toBe(0);
    expect((w.state.flags[0] ?? 0) & EntityFlag.frozen).toBe(0);
    const x = w.state.x[0] ?? 0;
    run(w, 5, [Cmd.right, 0]);
    expect(w.state.x[0]).toBeGreaterThan(x);
  });

  it('flag on: no Guard, or a swing that already hit, is left alone', () => {
    const w = windup();
    expect(abortSwings(w, 0, Cmd.right, true)).toBe(0);
    const s = w.state;
    for (let id = 0; id < MAX_ENTITIES; id++) if (s.kind[id] === EntityKind.melee) s.hitMask[id] = 1;
    expect(abortSwings(w, 0, Cmd.guard, true)).toBe(0);
    expect(swings(w)).toBe(1);
  });

  it('flag off (default): Guard leaves the swing and the caster stays frozen', () => {
    const w = windup();
    expect(abortSwings(w, 0, Cmd.guard)).toBe(0);
    run(w, 1, [Cmd.guard, 0]);
    expect(swings(w)).toBe(1);
    expect((w.state.flags[0] ?? 0) & EntityFlag.frozen).not.toBe(0);
  });
});
