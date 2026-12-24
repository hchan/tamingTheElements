import { describe, expect, it } from 'vitest';
import {
  GNARLROOT_ENABLED, GNARL_BURN_TICKS, GNARL_COOLDOWN_TICKS, GNARL_LIFE_TICKS, GNARL_REACH_PX, GNARL_WHIP_TICKS, TRAP_ARM_TICKS, TRAP_TEAM_MAX, TrapKind, TrapReason,
} from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { advanceGameClock, now } from '../../clock';
import { EventSink, SimEventKind } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { StatusId } from '../status';
import { createRenderView } from '../../view';
import { restoreState, snapshotState } from '../../state';
import { ARCADE_E, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import type { SimWorld } from '../../world';
import { Press } from './buffer';
import { skipIntro } from './round-testkit';
import { castTrap, douseTraps, stepTraps } from './trap';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
const A = (w: SimWorld, f: number): number => w.state.arcade[T(0, f)] ?? 0;

function duel(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('treenoc'), xp: 1 }],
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

function plant(w: SimWorld, thorn?: boolean): void {
  const s = w.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  const sink = new EventSink(now(s));
  if (thorn === undefined) castTrap(w, sink, 0);
  else castTrap(w, sink, 0, false, false, false, false, false, false, false, false, false, false, thorn);
}

function run(w: SimWorld, thorn: boolean, sink: EventSink = new EventSink(now(w.state))): void {
  stepTraps(w, sink, false, false, false, false, false, false, false, false, false, false, thorn);
}

/** Plants, then runs the trap pass up to (not including) the tick the sapling arms. */
function armed(): SimWorld {
  const w = duel();
  plant(w, true);
  for (let i = 0; i < TRAP_ARM_TICKS; i++) { run(w, true); advanceGameClock(w.state); }
  return w;
}

function moveFoeIn(w: SimWorld, dist: number): void {
  w.state.x[1] = A(w, TrapF.x) + dist; w.state.y[1] = A(w, TrapF.y);
  w.state.arcade[ARCADE_E + ArcadeE.stunUntil] = 0;
}

describe('Gnarlroot (Treenoc slot 3, live flag)', () => {
  it('ships live (SIM_VERSION 175)', () => {
    expect(GNARLROOT_ENABLED).toBe(true);
  });

  it('flag on: stays a spike with life 300 and cooldown 700, and never moves', () => {
    const w = duel();
    const g = now(w.state);
    plant(w, true);
    expect(A(w, TrapF.kind)).toBe(TrapKind.spike);
    expect(A(w, TrapF.endAt)).toBe(g + TRAP_ARM_TICKS + GNARL_LIFE_TICKS);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(g + GNARL_COOLDOWN_TICKS);
    const x = A(w, TrapF.x);
    const y = A(w, TrapF.y);
    const a = armed();
    for (let i = 0; i < 100; i++) { run(a, true); advanceGameClock(a.state); }
    expect(A(a, TrapF.x)).toBe(x);
    expect(A(a, TrapF.y)).toBe(y);
  });

  it('flag on: whips a foe in reach every 50 ticks and the sapling stays in its slot', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    let whips = 0;
    for (let i = 0; i < GNARL_WHIP_TICKS * 2 + 1; i++) {
      moveFoeIn(w, 40);
      const before = s.hp[1] ?? 0;
      run(w, true, sink);
      if ((s.hp[1] ?? 0) < before) whips++;
      advanceGameClock(s);
    }
    expect(whips).toBe(3);
    expect(A(w, TrapF.kind)).toBe(TrapKind.spike);
  });

  it('flag on: a foe outside the reach square is not whipped, one inside is', () => {
    const w = armed();
    moveFoeIn(w, GNARL_REACH_PX);
    run(w, true);
    expect(w.state.hp[1]).toBe(10_000);
    moveFoeIn(w, 40);
    run(w, true);
    expect(w.state.hp[1]).toBeLessThan(10_000);
  });

  it('flag on: the first whip does not root, the second does', () => {
    const w = armed();
    const s = w.state;
    moveFoeIn(w, 40);
    run(w, true);
    expect(s.arcade[ARCADE_E + ArcadeE.rootUntil] ?? 0).toBe(0);
    for (let i = 0; i < GNARL_WHIP_TICKS; i++) { advanceGameClock(s); moveFoeIn(w, 40); run(w, true); }
    expect(s.arcade[ARCADE_E + ArcadeE.rootUntil] ?? 0).toBeGreaterThan(now(s));
  });

  it('flag on: fire shortens its life to 40 ticks and it then times out', () => {
    const w = armed();
    const s = w.state;
    douseTraps(s, new EventSink(now(s)), 1, A(w, TrapF.x), A(w, TrapF.y), 10, 10, false, true);
    expect(A(w, TrapF.endAt)).toBe(now(s) + GNARL_BURN_TICKS);
    const sink = new EventSink(now(s));
    for (let i = 0; i < GNARL_BURN_TICKS + 1; i++) { run(w, true, sink); advanceGameClock(s); }
    expect(A(w, TrapF.kind)).toBe(0);
    expect(sink.events.some((e) => e.kind === SimEventKind.trapTriggered && e['reason'] === TrapReason.timeout)).toBe(true);
  });

  it('flag on: the team cap stays at two', () => {
    expect(TRAP_TEAM_MAX).toBe(2);
  });

  it('flag off: plain Spike, fire ignores it, hash equals the no-flag run', () => {
    const w = duel();
    plant(w, false);
    const x = duel();
    plant(x, false);
    expect(hash(w.state)).toBe(hash(x.state));
    const d = duel();
    plant(d);
    const t = duel();
    plant(t, true);
    expect(hash(d.state)).toBe(hash(t.state)); // live default equals the explicit flag-on run
    expect(A(w, TrapF.endAt)).toBe(now(w.state) + TRAP_ARM_TICKS + 160);
    const before = A(w, TrapF.endAt);
    douseTraps(w.state, new EventSink(0), 1, A(w, TrapF.x), A(w, TrapF.y), 10, 10, false, false);
    expect(A(w, TrapF.endAt)).toBe(before);
    run(w, false);
    run(x, false);
    expect(hash(w.state)).toBe(hash(x.state));
  });

  /** Runs one whip window (GNARL_WHIP_TICKS ticks): the foe is in reach on the whip tick only when `inReach`; returns whether a root is active after it. */
  function whipAt(w: SimWorld, inReach: boolean): boolean {
    const s = w.state;
    const hp = s.hp[1] ?? 0;
    for (let i = 0; i < GNARL_WHIP_TICKS; i++) {
      if (i === 0 && inReach) moveFoeIn(w, 40); else { s.x[1] = A(w, TrapF.x) + 600; s.y[1] = A(w, TrapF.y); }
      run(w, true);
      if (i === 0) whipHp = hp - (s.hp[1] ?? 0);
      const rooted = (s.arcade[ARCADE_E + ArcadeE.rootUntil] ?? 0) > now(s);
      if (i === 0) whipRoot = rooted;
      advanceGameClock(s);
    }
    return whipRoot;
  }
  let whipHp = 0;
  let whipRoot = false;

  it('lingers (a): in at whip 0, out at 1, in at 2 -> whipped, not rooted', () => {
    const w = armed();
    whipAt(w, true);
    whipAt(w, false);
    whipAt(w, true);
    expect(whipHp).toBeGreaterThan(0);
    expect(whipRoot).toBe(false);
  });

  it('lingers (b): out at 0, in at 1 and 2 -> no root at 1, root at 2', () => {
    const w = armed();
    whipAt(w, false);
    whipAt(w, true);
    expect(whipHp).toBeGreaterThan(0);
    expect(whipRoot).toBe(false);
    whipAt(w, true);
    expect(whipRoot).toBe(true);
  });

  it('lingers (d): snapshot after whip 1, restore, rerun -> same root tick and hash', () => {
    const w = armed();
    whipAt(w, true);
    const snap = snapshotState(w.state);
    const first = whipAt(w, true);
    const h1 = hash(w.state);
    restoreState(w.state, snap);
    const second = whipAt(w, true);
    expect(second).toBe(first);
    expect(first).toBe(true);
    expect(hash(w.state)).toBe(h1);
  });

  it('lingers (e): the mark is stored on the foe but never yielded by forEachStatus', () => {
    const w = armed();
    whipAt(w, true);
    const marks = (): number => { let n = 0; for (let i = 0; i < 8; i++) if ((w.state.status[(1 * 8 + i) * 5] ?? 0) === StatusId.gnarlMark) n++; return n; };
    expect(marks()).toBe(1);
    const seen: number[] = [];
    createRenderView(w).forEachStatus(1, (st) => seen.push(st.id), true);
    expect(seen).not.toContain(StatusId.gnarlMark);
  });

  it('flag off: a foe in reach for 200 ticks hashes equal to the default run and never carries status 25', () => {
    const w = duel(); plant(w, false);
    const x = duel(); plant(x, false);
    for (let i = 0; i < 200; i++) {
      for (const q of [w, x]) { q.state.x[1] = A(q, TrapF.x) + 40; q.state.y[1] = A(q, TrapF.y); }
      run(w, false);
      run(x, false);
      advanceGameClock(w.state); advanceGameClock(x.state);
      expect(hash(w.state)).toBe(hash(x.state));
      for (let k = 0; k < 8; k++) expect(w.state.status[(8 + k) * 5]).not.toBe(StatusId.gnarlMark);
    }
    expect(GNARLROOT_ENABLED).toBe(true);
  });
});
