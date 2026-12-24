import { describe, expect, it } from 'vitest';
import { RoundPhase, SHELL_FRONT_PX, SHELL_HP, SHELL_LIFE_TICKS, TRAP_ARM_TICKS, TRAP_BOX_PX, TrapKind, TrapReason } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { advanceGameClock, now } from '../../clock';
import { EventSink, SimEventKind } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import type { SimWorld } from '../../world';
import { Press } from './buffer';
import { skipIntro } from './round-testkit';
import { castTrap, stepTraps } from './trap';
import { isShell, shellBlocks, stepShell } from './trap-shell';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
const A = (w: SimWorld, f: number): number => w.state.arcade[T(0, f)] ?? 0;

function duel(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('rokcore'), xp: 1 }],
    p2: [{ character: characterId('fiara'), xp: 1 }],
  };
  const world = skipIntro(createMatch(setup));
  const s = world.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
  s.x[1] = 900; s.y[1] = 360; s.dir[1] = 4;
  s.hp[1] = 10_000;
  return world;
}

function plant(w: SimWorld): void {
  const s = w.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  castTrap(w, new EventSink(now(s)), 0, false, false, false, false, false, false, false, true);
}

/** Planted shell, not yet stepped. */
function planted(): SimWorld {
  const w = duel();
  plant(w);
  return w;
}

/** Planted and stepped (clock advancing) until armed. */
function armed(): SimWorld {
  const w = planted();
  for (let i = 0; i <= TRAP_ARM_TICKS; i++) { stepShell(w, new EventSink(now(w.state)), 0); advanceGameClock(w.state); }
  return w;
}

function shotAt(w: SimWorld, dmg: number, team = 1, dx = 5, dy = 5, size = 10): number {
  const s = w.state;
  const id = 2;
  s.team[id] = team; s.hp[id] = dmg; s.w[id] = size; s.h[id] = size;
  s.x[id] = A(w, TrapF.x) + dx; s.y[id] = A(w, TrapF.y) + dy;
  return id;
}

describe('isShell', () => {
  it('needs the flag, the spike kind and Rokcore', () => {
    const w = duel();
    const s = w.state;
    expect(isShell(s, 0, TrapKind.spike, true)).toBe(true);
    expect(isShell(s, 0, TrapKind.spike, false)).toBe(false);
    expect(isShell(s, 0, TrapKind.spike)).toBe(true); // live since SIM_VERSION 177
    expect(isShell(s, 0, TrapKind.gust, true)).toBe(false);
    expect(isShell(s, 1, TrapKind.spike, true)).toBe(false);
  });
});

describe('stepShell', () => {
  it('does nothing before the arm tick, emits trapArmed exactly on it, stores -hp', () => {
    const w = planted();
    const armAt = A(w, TrapF.armAt);
    expect(armAt).toBe(now(w.state) + TRAP_ARM_TICKS);
    const before = Array.from(w.state.arcade);
    const sink = new EventSink(now(w.state));
    stepShell(w, sink, 0);
    expect(Array.from(w.state.arcade)).toEqual(before);
    expect(sink.events).toHaveLength(0);
    while (now(w.state) < armAt) advanceGameClock(w.state);
    stepShell(w, sink, 0);
    expect(sink.events.filter((e) => e.kind === SimEventKind.trapArmed)).toHaveLength(1);
    expect(sink.events[0]?.['slot']).toBe(0);
    expect(sink.events[0]?.['trap']).toBe(TrapKind.spike);
    expect(A(w, TrapF.armAt)).toBe(-SHELL_HP);
    stepShell(w, sink, 0);
    expect(sink.events.filter((e) => e.kind === SimEventKind.trapArmed)).toHaveLength(1);
  });

  it('arming past armAt (a late first step) stores -hp without the armed event', () => {
    const w = planted();
    const sink = new EventSink(now(w.state));
    while (now(w.state) < A(w, TrapF.armAt) + 3) advanceGameClock(w.state);
    stepShell(w, sink, 0);
    expect(sink.events.some((e) => e.kind === SimEventKind.trapArmed)).toBe(false);
    expect(A(w, TrapF.armAt)).toBe(-SHELL_HP);
  });

  it('places the box SHELL_FRONT_PX ahead of the owner centre along its facing', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    const cx = 600;
    const cy = 400;
    const ow = s.w[0] ?? 0;
    const oh = s.h[0] ?? 0;
    // dir 0 = +x, 2 = -y, 4 = -x, 6 = +y
    const cases: [number, number, number][] = [[0, 1, 0], [2, 0, -1], [4, -1, 0], [6, 0, 1], [1, 1, -1], [5, -1, 1]];
    for (const [d, ux, uy] of cases) {
      s.x[0] = cx; s.y[0] = cy; s.dir[0] = d;
      stepShell(w, sink, 0);
      expect(A(w, TrapF.x)).toBe(Math.trunc(cx + ow / 2 + ux * SHELL_FRONT_PX - TRAP_BOX_PX / 2));
      expect(A(w, TrapF.y)).toBe(Math.trunc(cy + oh / 2 + uy * SHELL_FRONT_PX - TRAP_BOX_PX / 2));
    }
    expect(SHELL_FRONT_PX).toBe(56);
  });

  it('clamps to the arena on every side', () => {
    const w = armed();
    const s = w.state;
    const ar = w.arena;
    const sink = new EventSink(now(s));
    s.x[0] = ar.x - 500; s.y[0] = ar.y - 500; s.dir[0] = 4;
    stepShell(w, sink, 0);
    expect(A(w, TrapF.x)).toBe(ar.x);
    expect(A(w, TrapF.y)).toBe(ar.y);
    s.x[0] = ar.x + ar.w + 500; s.y[0] = ar.y + ar.h + 500; s.dir[0] = 0;
    stepShell(w, sink, 0);
    expect(A(w, TrapF.x)).toBe(ar.x + ar.w - TRAP_BOX_PX);
    expect(A(w, TrapF.y)).toBe(ar.y + ar.h - TRAP_BOX_PX);
  });

  it('times out at endAt with a trapTriggered event and clears the slot, one tick earlier it lives', () => {
    const w = armed();
    const s = w.state;
    const endAt = A(w, TrapF.endAt);
    expect(endAt - now(s)).toBeGreaterThan(SHELL_LIFE_TICKS - TRAP_ARM_TICKS - 5);
    while (now(s) < endAt - 1) advanceGameClock(s);
    const sink = new EventSink(now(s));
    const x = A(w, TrapF.x);
    const y = A(w, TrapF.y);
    stepShell(w, sink, 0);
    expect(A(w, TrapF.kind)).toBe(TrapKind.spike);
    expect(sink.events).toHaveLength(0);
    advanceGameClock(s);
    stepShell(w, sink, 0);
    expect(A(w, TrapF.kind)).toBe(0);
    expect(A(w, TrapF.endAt)).toBe(0);
    const ev = sink.events.find((e) => e.kind === SimEventKind.trapTriggered);
    expect(ev?.['reason']).toBe(TrapReason.timeout);
    expect(ev?.['slot']).toBe(0);
    expect(ev?.['trap']).toBe(TrapKind.spike);
    expect(ev?.['x']).toBe(x);
    expect(ev?.['y']).toBe(y);
    expect(ev?.['team']).toBe(0);
    expect(ev?.sourceId).toBe(0);
  });

  it('is frozen outside the fight (no move, no timeout), but still arms', () => {
    const w = armed();
    const s = w.state;
    const x = A(w, TrapF.x);
    s.x[0] = 700;
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] = RoundPhase.ko;
    const endAt = A(w, TrapF.endAt);
    while (now(s) < endAt + 5) advanceGameClock(s);
    stepShell(w, new EventSink(now(s)), 0);
    expect(A(w, TrapF.x)).toBe(x);
    expect(A(w, TrapF.kind)).toBe(TrapKind.spike);
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] = RoundPhase.fight;
    stepShell(w, new EventSink(now(s)), 0);
    expect(A(w, TrapF.kind)).toBe(0);
  });
});

describe('shellBlocks', () => {
  it('ignores a flag-off call, a same-team shot, an unarmed shell and a miss', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    expect(shellBlocks(s, sink, shotAt(w, 5), false)).toBe(false);
    expect(shellBlocks(s, sink, shotAt(w, 5, 0), true)).toBe(false);
    expect(shellBlocks(s, sink, shotAt(w, 5, 1, 200, 200), true)).toBe(false);
    s.arcade[T(0, TrapF.armAt)] = 1; // not armed yet
    expect(shellBlocks(s, sink, shotAt(w, 5), true)).toBe(false);
    expect(sink.events).toHaveLength(0);
    expect(A(w, TrapF.kind)).toBe(TrapKind.spike);
  });

  it('only counts a shell whose owner is Rokcore and whose kind is the spike', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    s.arcade[T(0, TrapF.kind)] = TrapKind.gust;
    expect(shellBlocks(s, sink, shotAt(w, 5), true)).toBe(false);
    s.arcade[T(0, TrapF.kind)] = TrapKind.spike;
    s.arcade[T(0, TrapF.owner)] = 1; // Fiara
    expect(shellBlocks(s, sink, shotAt(w, 5), true)).toBe(false);
    s.arcade[T(0, TrapF.owner)] = 0;
    expect(shellBlocks(s, sink, shotAt(w, 5), true)).toBe(true);
  });

  it('overlap is strict on all four edges', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    const size = 10;
    // Touching exactly (edge to edge) does not block.
    expect(shellBlocks(s, sink, shotAt(w, 1, 1, -size, 5, size), true)).toBe(false); // left
    expect(shellBlocks(s, sink, shotAt(w, 1, 1, TRAP_BOX_PX, 5, size), true)).toBe(false); // right
    expect(shellBlocks(s, sink, shotAt(w, 1, 1, 5, -size, size), true)).toBe(false); // top
    expect(shellBlocks(s, sink, shotAt(w, 1, 1, 5, TRAP_BOX_PX, size), true)).toBe(false); // bottom
    // One pixel in blocks.
    expect(shellBlocks(s, sink, shotAt(w, 1, 1, -size + 1, 5, size), true)).toBe(true);
    s.arcade[T(0, TrapF.armAt)] = -SHELL_HP;
    expect(shellBlocks(s, sink, shotAt(w, 1, 1, TRAP_BOX_PX - 1, 5, size), true)).toBe(true);
    expect(shellBlocks(s, sink, shotAt(w, 1, 1, 5, -size + 1, size), true)).toBe(true);
    expect(shellBlocks(s, sink, shotAt(w, 1, 1, 5, TRAP_BOX_PX - 1, size), true)).toBe(true);
  });

  it('emits projectileBlocked at the shot position and whole-number, at-least-1 damage', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    const id = shotAt(w, 0);
    expect(shellBlocks(s, sink, id, true)).toBe(true);
    expect(A(w, TrapF.armAt)).toBe(-(SHELL_HP - 1)); // 0 damage counts as 1
    const ev = sink.events.find((e) => e.kind === SimEventKind.projectileBlocked);
    expect(ev?.sourceId).toBe(id);
    expect(ev?.['x']).toBe(s.x[id]);
    expect(ev?.['y']).toBe(s.y[id]);
    s.hp[id] = 7.9;
    expect(shellBlocks(s, sink, id, true)).toBe(true);
    expect(A(w, TrapF.armAt)).toBe(-(SHELL_HP - 1 - 7));
  });

  it('breaks exactly at zero hp and reports reason broken with the shell position', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    const x = A(w, TrapF.x);
    const y = A(w, TrapF.y);
    expect(shellBlocks(s, sink, shotAt(w, SHELL_HP - 1), true)).toBe(true);
    expect(A(w, TrapF.armAt)).toBe(-1);
    expect(A(w, TrapF.kind)).toBe(TrapKind.spike);
    expect(shellBlocks(s, sink, shotAt(w, 1), true)).toBe(true);
    expect(A(w, TrapF.kind)).toBe(0);
    const ev = sink.events.find((e) => e.kind === SimEventKind.trapTriggered);
    expect(ev?.['reason']).toBe(TrapReason.broken);
    expect(ev?.['x']).toBe(x);
    expect(ev?.['y']).toBe(y);
    expect(ev?.['team']).toBe(0);
  });

  it('one shot is spent on only the first shell it overlaps, and a later slot is found', () => {
    const w = armed();
    const s = w.state;
    // Copy slot 0 into slot 1 (same place) and move slot 0 away: the shot must hit slot 1.
    const sink = new EventSink(now(s));
    for (let f = 0; f < TRAP_STRIDE; f++) s.arcade[T(1, f)] = s.arcade[T(0, f)] ?? 0;
    const id = shotAt(w, 3);
    s.arcade[T(0, TrapF.x)] = 0; s.arcade[T(0, TrapF.y)] = 0;
    expect(shellBlocks(s, sink, id, true)).toBe(true);
    expect(s.arcade[T(1, TrapF.armAt)]).toBe(-(SHELL_HP - 3));
    expect(s.arcade[T(0, TrapF.armAt)]).toBe(-SHELL_HP);
    expect(sink.events.filter((e) => e.kind === SimEventKind.projectileBlocked)).toHaveLength(1);
  });
});

describe('stepTraps routes shell slots', () => {
  it('a shell slot follows its owner through the trap pass', () => {
    const w = armed();
    const s = w.state;
    s.x[0] = 500; s.y[0] = 200; s.dir[0] = 0;
    stepTraps(w, new EventSink(now(s)), false, false, false, false, false, false, false, true);
    expect(A(w, TrapF.x)).toBe(Math.trunc(500 + (s.w[0] ?? 0) / 2 + SHELL_FRONT_PX - TRAP_BOX_PX / 2));
  });
});
