import { describe, expect, it } from 'vitest';
import {
  DEVIL_HP, DEVIL_LIFE_TICKS, DEVIL_SHOVE_TICKS, DEVIL_STEP_PX, DEVIL_SWAY_PX, HitStrength, KNOCKBACK_Q4, RoundPhase, TRAP_ARM_TICKS, TRAP_BOX_PX,
  TrapKind, TrapReason,
} from '../../../data/arcade';
import { DUST_DEVIL_ENABLED } from '../../../data/arcade-traps';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { advanceGameClock, now } from '../../clock';
import { EventSink, SimEventKind } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import type { SimWorld } from '../../world';
import { Press } from './buffer';
import { skipIntro } from './round-testkit';
import { castTrap } from './trap';
import { devilBlocks, devilMeleeHit, isDevil, stepDevil } from './trap-devil';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
const A = (w: SimWorld, f: number): number => w.state.arcade[T(0, f)] ?? 0;
const SET = (w: SimWorld, f: number, v: number): void => { w.state.arcade[T(0, f)] = v; };
const GT = ARCADE_WORLD_BASE + ArcadeW.gameTick;

function duel(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('cyclonius'), xp: 1 }],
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

function planted(): SimWorld {
  const w = duel();
  const s = w.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  castTrap(w, new EventSink(now(s)), 0, false, false, false, false, false, false, false, false, true);
  return w;
}

function armed(): SimWorld {
  const w = planted();
  for (let i = 0; i <= TRAP_ARM_TICKS; i++) { stepDevil(w, new EventSink(now(w.state)), 0); advanceGameClock(w.state); }
  return w;
}

const go = (w: SimWorld, sink = new EventSink(now(w.state))): EventSink => { stepDevil(w, sink, 0); return sink; };

/** A shove tick for the devil (its life-relative age is a multiple of DEVIL_SHOVE_TICKS) and not a sway-flipped one. */
function shoveTick(w: SimWorld, m: number): number {
  return A(w, TrapF.endAt) - DEVIL_LIFE_TICKS + DEVIL_SHOVE_TICKS * m;
}

describe('isDevil', () => {
  it('needs the flag, the gust kind and Cyclonius', () => {
    const s = duel().state;
    expect(isDevil(s, 0, TrapKind.gust, true)).toBe(true);
    expect(isDevil(s, 0, TrapKind.gust, false)).toBe(false);
    expect(isDevil(s, 0, TrapKind.gust)).toBe(DUST_DEVIL_ENABLED);
    expect(isDevil(s, 0, TrapKind.spike, true)).toBe(false);
    expect(isDevil(s, 1, TrapKind.gust, true)).toBe(false);
  });
});

describe('stepDevil arming and lifetime', () => {
  it('waits for armAt, emits trapArmed exactly once on it and stores -hp', () => {
    const w = planted();
    const armAt = A(w, TrapF.armAt);
    const before = Array.from(w.state.arcade);
    const sink = go(w);
    expect(Array.from(w.state.arcade)).toEqual(before);
    expect(sink.events).toHaveLength(0);
    while (now(w.state) < armAt) advanceGameClock(w.state);
    go(w, sink);
    expect(sink.events.filter((e) => e.kind === SimEventKind.trapArmed)).toHaveLength(1);
    expect(sink.events[0]?.['trap']).toBe(TrapKind.gust);
    expect(sink.events[0]?.['slot']).toBe(0);
    expect(A(w, TrapF.armAt)).toBe(-DEVIL_HP);
    advanceGameClock(w.state);
    go(w, sink);
    expect(sink.events.filter((e) => e.kind === SimEventKind.trapArmed)).toHaveLength(1);
  });

  it('a late first step arms without the armed event', () => {
    const w = planted();
    while (now(w.state) < A(w, TrapF.armAt) + 3) advanceGameClock(w.state);
    const sink = go(w);
    expect(sink.events.some((e) => e.kind === SimEventKind.trapArmed)).toBe(false);
    expect(A(w, TrapF.armAt)).toBe(-DEVIL_HP);
  });

  it('times out exactly at endAt, one tick earlier it lives, with the full event payload', () => {
    const w = armed();
    const s = w.state;
    const endAt = A(w, TrapF.endAt);
    s.arcade[GT] = endAt - 1;
    const sink = go(w);
    expect(A(w, TrapF.kind)).toBe(TrapKind.gust);
    expect(sink.events.some((e) => e.kind === SimEventKind.trapTriggered)).toBe(false);
    const x = A(w, TrapF.x);
    const y = A(w, TrapF.y);
    s.arcade[GT] = endAt;
    go(w, sink);
    expect(A(w, TrapF.kind)).toBe(0);
    expect(A(w, TrapF.endAt)).toBe(0);
    const ev = sink.events.find((e) => e.kind === SimEventKind.trapTriggered);
    expect(ev?.['reason']).toBe(TrapReason.timeout);
    expect(ev?.['slot']).toBe(0);
    expect(ev?.['trap']).toBe(TrapKind.gust);
    expect(ev?.['x']).toBe(x);
    expect(ev?.['y']).toBe(y);
    expect(ev?.['team']).toBe(0);
    expect(ev?.sourceId).toBe(0);
  });

  it('is frozen outside the fight', () => {
    const w = armed();
    const s = w.state;
    const x = A(w, TrapF.x);
    s.arcade[GT] = A(w, TrapF.endAt) + 5;
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] = RoundPhase.ko;
    go(w);
    expect(A(w, TrapF.x)).toBe(x);
    expect(A(w, TrapF.kind)).toBe(TrapKind.gust);
  });

  it('does nothing without a foe on the field', () => {
    const w = armed();
    const s = w.state;
    s.flags[1] = 0;
    const x = A(w, TrapF.x);
    const y = A(w, TrapF.y);
    go(w);
    expect(A(w, TrapF.x)).toBe(x);
    expect(A(w, TrapF.y)).toBe(y);
  });
});

describe('stepDevil drift', () => {
  const sway = (g: number): number => (((g >> 4) & 1) === 0 ? DEVIL_SWAY_PX : -DEVIL_SWAY_PX);
  const place = (w: SimWorld, x: number, y: number, g: number): void => {
    SET(w, TrapF.x, x); SET(w, TrapF.y, y);
    w.state.arcade[GT] = g;
  };
  const centreOn = (w: SimWorld, cx: number, cy: number): void => {
    w.state.x[1] = cx - (w.state.w[1] ?? 0) / 2; w.state.y[1] = cy - (w.state.h[1] ?? 0) / 2;
  };

  it('constants the drift pins', () => {
    expect([DEVIL_STEP_PX, DEVIL_SWAY_PX]).toEqual([2, 1]);
  });

  it('a mostly horizontal gap: x steps by the clamp, y only sways, either sign', () => {
    for (const g of [16, 32, 31, 17]) {
      const w = armed();
      place(w, 500, 400, g);
      centreOn(w, 500 + TRAP_BOX_PX / 2 + 300, 400 + TRAP_BOX_PX / 2 + 20);
      go(w);
      expect(A(w, TrapF.x)).toBe(502);
      expect(A(w, TrapF.y)).toBe(400 + DEVIL_STEP_PX + sway(g));
      place(w, 500, 400, g);
      centreOn(w, 500 + TRAP_BOX_PX / 2 - 300, 400 + TRAP_BOX_PX / 2 - 20);
      go(w);
      expect(A(w, TrapF.x)).toBe(498);
      expect(A(w, TrapF.y)).toBe(400 - DEVIL_STEP_PX + sway(g));
    }
    // Bit 4 of the game tick set (16..31, 48..63) sways negative, clear (0..15, 32..47) positive.
    expect(sway(16)).toBe(-1);
    expect(sway(32)).toBe(1);
  });

  it('a mostly vertical gap: y steps, x sways', () => {
    for (const g of [16, 32]) {
      const w = armed();
      place(w, 500, 400, g);
      centreOn(w, 500 + TRAP_BOX_PX / 2 + 10, 400 + TRAP_BOX_PX / 2 + 300);
      go(w);
      expect(A(w, TrapF.y)).toBe(402);
      expect(A(w, TrapF.x)).toBe(500 + DEVIL_STEP_PX + sway(g));
    }
  });

  it('a small gap moves by the gap itself, not the full step', () => {
    const w = armed();
    place(w, 500, 400, 32);
    centreOn(w, 500 + TRAP_BOX_PX / 2 + 1, 400 + TRAP_BOX_PX / 2);
    go(w);
    expect(A(w, TrapF.x)).toBe(501);
    expect(A(w, TrapF.y)).toBe(400 + 1); // dy = 0 -> sways
  });

  it('equal gaps count as horizontal (y sways, x does not)', () => {
    const w = armed();
    place(w, 500, 400, 32);
    centreOn(w, 500 + TRAP_BOX_PX / 2 + 30, 400 + TRAP_BOX_PX / 2 + 30);
    go(w);
    expect(A(w, TrapF.x)).toBe(502);
    expect(A(w, TrapF.y)).toBe(400 + 2 + 1);
  });

  it('stays inside the arena', () => {
    const w = armed();
    const ar = w.arena;
    place(w, ar.x, ar.y, 48);
    centreOn(w, ar.x - 200, ar.y - 200);
    go(w);
    expect(A(w, TrapF.x)).toBe(ar.x);
    expect(A(w, TrapF.y)).toBe(ar.y);
    place(w, ar.x + ar.w - TRAP_BOX_PX, ar.y + ar.h - TRAP_BOX_PX, 48);
    centreOn(w, ar.x + ar.w + 200, ar.y + ar.h + 200);
    go(w);
    expect(A(w, TrapF.x)).toBe(ar.x + ar.w - TRAP_BOX_PX);
    expect(A(w, TrapF.y)).toBe(ar.y + ar.h - TRAP_BOX_PX);
  });
});

describe('stepDevil shove', () => {
  const E = (f: number): number => ARCADE_E + f;
  /** Foe standing on the devil, devil at a shove tick (multiple m of 40 into its life). */
  function onFoe(m: number, extra = 0): SimWorld {
    const w = armed();
    const s = w.state;
    s.arcade[GT] = shoveTick(w, m) + extra;
    s.x[1] = A(w, TrapF.x); s.y[1] = A(w, TrapF.y);
    s.arcade[E(ArcadeE.kbVx)] = 0; s.arcade[E(ArcadeE.kbVy)] = 0;
    return w;
  }
  const kb = (w: SimWorld): [number, number] => [w.state.arcade[E(ArcadeE.kbVx)] ?? 0, w.state.arcade[E(ArcadeE.kbVy)] ?? 0];

  it('shoves on every multiple of the shove interval, not between', () => {
    for (const m of [1, 2, 3]) {
      expect(kb((() => { const w = onFoe(m); go(w); return w; })())).not.toEqual([0, 0]);
      for (const extra of [1, 39]) expect(kb((() => { const w = onFoe(m, extra); go(w); return w; })())).toEqual([0, 0]);
    }
  });

  const centre = (w: SimWorld, dx: number, dy: number): void => {
    const s = w.state;
    s.x[1] = A(w, TrapF.x) + TRAP_BOX_PX / 2 - (s.w[1] ?? 0) / 2 + dx;
    s.y[1] = A(w, TrapF.y) + TRAP_BOX_PX / 2 - (s.h[1] ?? 0) / 2 + dy;
  };

  it('light knockback away along the devil-to-foe signs; coincident centres use the team default', () => {
    const light = KNOCKBACK_Q4[HitStrength.light];
    // Foe centre right of and below the devil centre by a little (still overlapping): dir 7 = (+1, +1).
    const w = onFoe(1);
    centre(w, 3, 3);
    go(w);
    expect(kb(w)).toEqual([light, light]);
    // The devil drifts 2px toward the foe first, so the gap is already positive. Foe up-left: dir 3 = (-1, -1).
    const u = onFoe(1);
    centre(u, -3, -3);
    go(u);
    expect(kb(u)).toEqual([-light, -light]);
  });

  it('dx = dy = 0 falls back to the owner side (team 0: dir 0, +x)', () => {
    const w = onFoe(1);
    const s = w.state;
    s.x[1] = A(w, TrapF.x) + TRAP_BOX_PX / 2 - (s.w[1] ?? 0) / 2;
    s.y[1] = A(w, TrapF.y) + TRAP_BOX_PX / 2 - (s.h[1] ?? 0) / 2;
    go(w);
    expect(kb(w)).toEqual([KNOCKBACK_Q4[HitStrength.light], 0]);
  });

  it('clears the wall-bounce latch, and no damage is dealt', () => {
    const w = onFoe(1);
    w.state.arcade[E(ArcadeE.wallBounced)] = 1;
    go(w);
    expect(w.state.arcade[E(ArcadeE.wallBounced)]).toBe(0);
    expect(w.state.hp[1]).toBe(10_000);
  });

  it('skips an untouching foe, an invulnerable foe and a guarding foe', () => {
    const far = onFoe(1);
    far.state.x[1] = (far.state.x[1] ?? 0) + 400;
    go(far);
    expect(kb(far)).toEqual([0, 0]);

    const inv = onFoe(1);
    inv.state.arcade[E(ArcadeE.invulnUntil)] = now(inv.state) + 50;
    go(inv);
    expect(kb(inv)).toEqual([0, 0]);

    const guard = onFoe(1);
    guard.state.arcade[E(ArcadeE.blockUntil)] = now(guard.state) + 50;
    go(guard);
    expect(kb(guard)).toEqual([0, 0]);
  });

  it('asymmetric offsets use dx for x and dy for y (up-right and down-left)', () => {
    const light = KNOCKBACK_Q4[HitStrength.light];
    const a = onFoe(1);
    centre(a, 3, -3);
    go(a);
    expect(kb(a)).toEqual([light, -light]);
    const b = onFoe(1);
    centre(b, -3, 3);
    go(b);
    expect(kb(b)).toEqual([-light, light]);
    const c = onFoe(1);
    centre(c, 3, 0);
    go(c);
    expect(kb(c)).toEqual([light, 0]);
  });

  it('a foe exactly touching the devil right edge (after the drift step) is not shoved', () => {
    const w = onFoe(1);
    const s = w.state;
    // Foe centre far right keeps the devil drifting +2 in x; put the foe's left edge on the devil's new right edge.
    s.x[1] = A(w, TrapF.x) + DEVIL_STEP_PX + TRAP_BOX_PX;
    s.y[1] = A(w, TrapF.y);
    s.w[1] = 20;
    go(w);
    expect(kb(w)).toEqual([0, 0]);
    s.arcade[GT] = shoveTick(w, 2);
    s.x[1] = A(w, TrapF.x) + DEVIL_STEP_PX + TRAP_BOX_PX - 1;
    go(w);
    expect(kb(w)).not.toEqual([0, 0]);
  });

  it('a foe exactly touching the devil left or top edge (after the drift step) is not shoved', () => {
    // Left: foe right edge on the devil's new left edge; foe centre level with the devil so x steps -2 exactly.
    const w = onFoe(1);
    const s = w.state;
    s.w[1] = 20; s.h[1] = 20;
    s.x[1] = A(w, TrapF.x) - DEVIL_STEP_PX - 20;
    s.y[1] = A(w, TrapF.y) + TRAP_BOX_PX / 2 - 10;
    go(w);
    expect(kb(w)).toEqual([0, 0]);
    s.arcade[GT] = shoveTick(w, 2);
    s.x[1] = A(w, TrapF.x) - DEVIL_STEP_PX - 20 + 1;
    s.y[1] = A(w, TrapF.y) + TRAP_BOX_PX / 2 - 10;
    go(w);
    expect(kb(w)).not.toEqual([0, 0]);
    // Top: foe bottom edge on the devil's new top edge; foe centred above so y steps -2 exactly.
    const v = onFoe(1);
    const u = v.state;
    u.w[1] = 20; u.h[1] = 20;
    u.x[1] = A(v, TrapF.x) + TRAP_BOX_PX / 2 - 10;
    u.y[1] = A(v, TrapF.y) - DEVIL_STEP_PX - 20;
    go(v);
    expect(kb(v)).toEqual([0, 0]);
    u.arcade[GT] = shoveTick(v, 2);
    u.x[1] = A(v, TrapF.x) + TRAP_BOX_PX / 2 - 10;
    u.y[1] = A(v, TrapF.y) - DEVIL_STEP_PX - 20 + 1;
    go(v);
    expect(kb(v)).not.toEqual([0, 0]);
  });

  it('a foe exactly touching the devil bottom edge (after the drift step) is not shoved', () => {
    const w = onFoe(1);
    const s = w.state;
    s.w[1] = 20; s.h[1] = 20;
    s.x[1] = A(w, TrapF.x) + TRAP_BOX_PX / 2 - 10;
    s.y[1] = A(w, TrapF.y) + DEVIL_STEP_PX + TRAP_BOX_PX;
    go(w);
    expect(kb(w)).toEqual([0, 0]);
    s.arcade[GT] = shoveTick(w, 2);
    s.x[1] = A(w, TrapF.x) + TRAP_BOX_PX / 2 - 10;
    s.y[1] = A(w, TrapF.y) + DEVIL_STEP_PX + TRAP_BOX_PX - 1;
    go(w);
    expect(kb(w)).not.toEqual([0, 0]);
  });

  it('touching is strict on every edge', () => {
    const edge = (dx: number, dy: number): [number, number] => {
      const w = onFoe(1);
      const s = w.state;
      // After the 2px drift step the devil sits at (dx0, dy0); place the foe relative to that.
      go(w); // drift + shove with the foe on top
      s.arcade[E(ArcadeE.kbVx)] = 0; s.arcade[E(ArcadeE.kbVy)] = 0;
      s.arcade[GT] = shoveTick(w, 2);
      const bx = A(w, TrapF.x);
      const by = A(w, TrapF.y);
      // The next step drifts toward the foe, so pin the foe far on the axis and compare after the drift.
      s.x[1] = bx + dx; s.y[1] = by + dy;
      go(w);
      return kb(w);
    };
    const wd = armed().state.w[1] ?? 0;
    const hd = armed().state.h[1] ?? 0;
    // Clearly overlapping on both axes shoves; clearly beyond any edge does not.
    expect(edge(0, 0)).not.toEqual([0, 0]);
    expect(edge(TRAP_BOX_PX + 5, 0)).toEqual([0, 0]);
    expect(edge(-wd - 5, 0)).toEqual([0, 0]);
    expect(edge(0, TRAP_BOX_PX + 5)).toEqual([0, 0]);
    expect(edge(0, -hd - 5)).toEqual([0, 0]);
  });
});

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
