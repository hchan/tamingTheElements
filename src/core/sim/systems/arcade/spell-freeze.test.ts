import { describe, expect, it } from 'vitest';
import { SNAG_IMMUNE_TICKS } from '../../../data/arcade';
import { FREEZE_RANGE_X, FREEZE_RANGE_Y, FREEZE_TICKS, MAGIC_REGEN, MAGIC_SPELLS, MagicSpell } from '../../../data/arcade-magic';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { EventSink, SimEventKind, type SimEvent } from '../../events';
import { createMatch } from '../../match';
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ArcadeE, ArcadeT } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { Press, pending } from './buffer';
import { skipIntro } from './round-testkit';
import { isRooted, snagHit } from './snag';

const M = ARCADE_TEAM_BASE + ArcadeT.magic;
const FOE = 1;

function duel(withMagic: boolean): SimWorld {
  const w = skipIntro(createMatch({
    simVersion: 168, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('curomo'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  w.state.x[0] = 300; w.state.y[0] = 300; w.state.x[FOE] = 500; w.state.y[FOE] = 300;
  w.state.hp[0] = 100_000; w.state.hp[FOE] = 100_000;
  if (withMagic) w.state.arcade[M] = 3000;
  return w;
}
const pool = (w: SimWorld): number => w.state.arcade[M] ?? 0;
const of = (evs: readonly SimEvent[], k: number): SimEvent[] => evs.filter((e) => e.kind === k);
const sink = new EventSink(0);
const foeAt = (f: number): number => FOE * ARCADE_E + f;

/** A refused Freeze: no cast event, no root, pool untouched (bar regen), no lock, press kept. */
function expectRefused(w: SimWorld): void {
  const evs = step(w, [Cmd.elemental, 0]);
  expect(of(evs, SimEventKind.elementalCast)).toHaveLength(0);
  expect(isRooted(w.state, FOE)).toBe(false);
  expect(pool(w)).toBeGreaterThanOrEqual(3000);
  expect(pool(w)).toBeLessThanOrEqual(3000 + MAGIC_REGEN);
  expect(w.state.arcade[ArcadeE.elemReadyAt]).toBe(0);
  expect(pending(w.state, 0, Press.elemental)).toBe(true);
}

describe('Freeze (M4)', () => {
  it('roots the foe for 40 ticks, spends 2000, locks 500, then root immunity follows', () => {
    const w = duel(true);
    const g = now(w.state);
    const evs = step(w, [Cmd.elemental, 0]);
    expect(of(evs, SimEventKind.elementalCast)).toHaveLength(1);
    expect(of(evs, SimEventKind.snag)).toHaveLength(1);
    expect(w.state.arcade[foeAt(ArcadeE.rootUntil)]).toBe(g + FREEZE_TICKS);
    expect(pool(w)).toBeLessThanOrEqual(3000 - MAGIC_SPELLS[MagicSpell.Freeze].cost + MAGIC_REGEN);
    expect(pool(w)).toBeGreaterThanOrEqual(3000 - MAGIC_SPELLS[MagicSpell.Freeze].cost);
    expect(w.state.arcade[ArcadeE.elemReadyAt]).toBe(g + MAGIC_SPELLS[MagicSpell.Freeze].lockTicks);
    for (let i = 0; i < FREEZE_TICKS - 2; i++) step(w, [0, 0]);
    expect(isRooted(w.state, FOE)).toBe(true);
    step(w, [0, 0]);
    expect(isRooted(w.state, FOE)).toBe(false);
    const after = step(w, [0, 0]); // expireRoots runs: the usual `snag` expired event and the immunity
    expect(of(after, SimEventKind.snag)).toHaveLength(1);
    expect(w.state.arcade[foeAt(ArcadeE.rootImmuneUntil)]).toBeGreaterThan(now(w.state) + SNAG_IMMUNE_TICKS - 3);
  });

  it('refuses into root immunity, a standing root, invulnerability, a dash and out of range, spending nothing', () => {
    let w = duel(true);
    w.state.arcade[foeAt(ArcadeE.rootImmuneUntil)] = now(w.state) + 50;
    expectRefused(w);
    w = duel(true);
    w.state.arcade[foeAt(ArcadeE.rootUntil)] = now(w.state) + 50;
    expect(of(step(w, [Cmd.elemental, 0]), SimEventKind.elementalCast)).toHaveLength(0);
    expect(w.state.arcade[foeAt(ArcadeE.rootUntil)]).toBeGreaterThan(0);
    expect(pool(w)).toBeGreaterThanOrEqual(3000);
    w = duel(true);
    w.state.arcade[foeAt(ArcadeE.invulnUntil)] = now(w.state) + 50;
    expectRefused(w);
    w = duel(true);
    w.state.arcade[foeAt(ArcadeE.dashUntil)] = now(w.state) + 50;
    expectRefused(w);
    w = duel(true);
    w.state.x[FOE] = 300 + FREEZE_RANGE_X + 1;
    expectRefused(w);
    w = duel(true);
    w.state.y[FOE] = 300 + FREEZE_RANGE_Y + 1;
    expectRefused(w);
  });

  it('a short pool refuses with nothing spent; at exactly the range edge it casts once the pool allows', () => {
    const w = duel(true);
    w.state.x[FOE] = 300 + FREEZE_RANGE_X;
    w.state.y[FOE] = 300 + FREEZE_RANGE_Y;
    w.state.arcade[M] = 1000;
    expect(of(step(w, [Cmd.elemental, 0]), SimEventKind.elementalCast)).toHaveLength(0);
    expect(w.state.arcade[ArcadeE.elemReadyAt]).toBe(0);
    w.state.arcade[M] = 2000;
    expect(of(step(w, [0, 0]), SimEventKind.elementalCast)).toHaveLength(1);
  });

  it('Cleanse ends the freeze, and no Snag chains after it', () => {
    const w = duel(true);
    step(w, [Cmd.elemental, 0]);
    expect(isRooted(w.state, FOE)).toBe(true);
    w.state.arcade[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.magic] = 1000; // the foe pays for its Cleanse
    step(w, [0, Cmd.cleanse]);
    expect(isRooted(w.state, FOE)).toBe(false);
    expect(w.state.arcade[foeAt(ArcadeE.rootImmuneUntil)]).toBeGreaterThan(now(w.state));
    snagHit(w, sink, 0, FOE);
    expect(isRooted(w.state, FOE)).toBe(false);
  });

  it('a Snag-rooted foe cannot be frozen, and a frozen foe ignores a Snag (no chain, no refresh)', () => {
    const w = duel(true);
    snagHit(w, sink, 0, FOE);
    expect(isRooted(w.state, FOE)).toBe(true);
    expect(of(step(w, [Cmd.elemental, 0]), SimEventKind.elementalCast)).toHaveLength(0);
    expect(pool(w)).toBeGreaterThanOrEqual(3000);
    const v = duel(true);
    step(v, [Cmd.elemental, 0]);
    const until = v.state.arcade[foeAt(ArcadeE.rootUntil)];
    snagHit(v, sink, 0, FOE);
    expect(v.state.arcade[foeAt(ArcadeE.rootUntil)]).toBe(until);
  });

  it('flag off keeps the water Cleanse: no root on the foe, no spend, identical across runs', () => {
    const run = (): { evs: string; w: SimWorld } => {
      const w = duel(false);
      const out: SimEvent[] = [];
      for (const c of [Cmd.elemental, 0, 0]) out.push(...step(w, [c, 0]));
      return { evs: JSON.stringify(out), w };
    };
    const a = run();
    expect(a.evs).toBe(run().evs);
    expect(a.evs).toContain(`"kind":${String(SimEventKind.elementalCast)}`);
    expect(isRooted(a.w.state, FOE)).toBe(false);
    expect(pool(a.w)).toBe(0);
  });
});
