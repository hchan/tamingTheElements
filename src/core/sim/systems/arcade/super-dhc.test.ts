import { beforeEach, describe, expect, it, vi } from 'vitest';
import { METER_MAX, SUPER_COST } from '../../../data/arcade';
import { DELAYED_HYPER_WINDOW_TICKS } from '../../../data/arcade-delayed-hyper';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { Cmd, type Command } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { now } from '../../clock';
import { ARCADE_TEAM_BASE, ArcadeT, EntityFlag } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';

// The flag stays false in the data file; the flag-on wiring is covered here by a getter mock (as apocalypse.test.ts).
const flag = vi.hoisted(() => ({ on: true }));
// eslint-disable-next-line no-restricted-syntax -- vi.mock's importOriginal factory must be async; test-only, not sim code
vi.mock('../../../data/arcade-delayed-hyper', async (orig) => {
  // eslint-disable-next-line no-restricted-syntax -- same factory
  const m = await orig<typeof import('../../../data/arcade-delayed-hyper')>();
  return { ...m, get DELAYED_HYPER_ENABLED() { return flag.on; } };
});

const T0 = ARCADE_TEAM_BASE;
const METER = T0 + ArcadeT.meter;
const SUPER_STATE = T0 + ArcadeT.superState;
const SUPER: readonly [Command, Command] = [Cmd.super, 0];
const IDLE: readonly [Command, Command] = [0, 0];
const kinds = (ev: readonly SimEvent[], k: number): SimEvent[] => ev.filter((e) => e.kind === k);

function duel(heroes = ['sindarosa', 'cyclonius'], meter = METER_MAX): SimWorld {
  const setup: MatchSetup = {
    simVersion: 8, seed: 3, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: heroes.map((c) => ({ character: characterId(c), xp: 1 })),
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  w.state.x[0] = 400;
  w.state.x[1] = 400;
  w.state.x[heroes.length] = 1200;
  w.state.arcade[METER] = meter;
  return w;
}

/** Starts the first super, then idles (Super released) until its link is `age` unfrozen game ticks old, so the next press is a fresh edge. */
function afterFirst(w: SimWorld, age: number): void {
  step(w, SUPER);
  const fx = (w.state.arcade[SUPER_STATE] ?? 0) - 1;
  expect(fx).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < 400 && now(w.state) - (w.state.spawnTick[fx] ?? 0) < age; i++) step(w, IDLE);
}

/** Presses Super once, then idles `n` steps (a hit-stop may delay the chain: the press waits in the buffer); returns all events. */
function pressThenIdle(w: SimWorld, n = 12): SimEvent[] {
  const ev = [...step(w, SUPER)];
  for (let i = 0; i < n; i++) ev.push(...step(w, IDLE));
  return ev;
}

describe('delayed hyper wiring in super.ts (flag mocked on)', () => {
  beforeEach(() => { flag.on = true; });

  it('a fresh Super press inside the window chains the partner: 1 bar, cut, no entrance, chained superStarted', () => {
    const w = duel();
    afterFirst(w, 5);
    const bar = w.state.arcade[METER] ?? 0;
    const ev = pressThenIdle(w);
    expect(kinds(ev, SimEventKind.superEnded)).toHaveLength(1);
    expect(kinds(ev, SimEventKind.swapped)).toHaveLength(1);
    const tag = kinds(ev, SimEventKind.tagIn)[0];
    expect(tag).toMatchObject({ from: 0, to: 1, entrance: 0, hyper: 1 });
    const started = kinds(ev, SimEventKind.superStarted)[0];
    expect(started).toMatchObject({ caster: 1, chained: 1 });
    // one bar spent; the super's own hits refill a little meanwhile (hit gains stay far under a bar)
    const spent = bar - (w.state.arcade[METER] ?? 0);
    expect(spent).toBeLessThanOrEqual(SUPER_COST);
    expect(spent).toBeGreaterThan(SUPER_COST / 2);
    expect(w.state.owner[(w.state.arcade[SUPER_STATE] ?? 0) - 1]).toBe(1);
    expect((w.state.flags[0] ?? 0) & EntityFlag.benched).not.toBe(0);
  });

  it('flag off: the press only buffers and the first super keeps running', () => {
    flag.on = false;
    const w = duel();
    afterFirst(w, 5);
    const ev = pressThenIdle(w);
    expect(kinds(ev, SimEventKind.swapped)).toHaveLength(0);
    expect(kinds(ev, SimEventKind.superEnded)).toHaveLength(0);
    expect(w.state.owner[(w.state.arcade[SUPER_STATE] ?? 0) - 1]).toBe(0);
  });

  it('a held Super never chains', () => {
    const w = duel();
    step(w, SUPER);
    let swapped = 0;
    for (let i = 0; i < 20; i++) swapped += kinds(step(w, SUPER), SimEventKind.swapped).length;
    expect(swapped).toBe(0);
  });

  it('refuses without a bar, with nothing partial: the first super keeps running', () => {
    const w = duel();
    afterFirst(w, 5);
    w.state.arcade[METER] = 0; // hit gains in the next ticks stay under one bar
    const ev = pressThenIdle(w);
    expect(kinds(ev, SimEventKind.swapped)).toHaveLength(0);
    expect(kinds(ev, SimEventKind.superEnded)).toHaveLength(0);
    expect(w.state.owner[(w.state.arcade[SUPER_STATE] ?? 0) - 1]).toBe(0);
  });

  it('refuses a solo hero (no bench)', () => {
    const w = duel(['sindarosa']);
    afterFirst(w, 5);
    expect(kinds(pressThenIdle(w), SimEventKind.swapped)).toHaveLength(0);
  });

  it('refuses past the window', () => {
    const w = duel();
    afterFirst(w, DELAYED_HYPER_WINDOW_TICKS + 2);
    if ((w.state.arcade[SUPER_STATE] ?? 0) === 0) return; // the super already ended: nothing to chain
    expect(kinds(pressThenIdle(w), SimEventKind.swapped)).toHaveLength(0);
  });
});
