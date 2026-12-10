import { beforeEach, describe, expect, it, vi } from 'vitest';
import { APOCALYPSE_WINDOW_TICKS, METER_MAX } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { Cmd, type Command } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { createMatch } from '../../match';
import { ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, ArcadeW } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';

const hold = vi.hoisted(() => ({ on: true }));
// eslint-disable-next-line no-restricted-syntax -- vi.mock's importOriginal factory must be async; test-only, not sim code
vi.mock('./apocalypse', async (orig) => {
  // eslint-disable-next-line no-restricted-syntax -- same factory
  const m = await orig<typeof import('./apocalypse')>();
  return { ...m, get APOCALYPSE_HOLD_ENABLED() { return hold.on; } };
});

const METER = ARCADE_TEAM_BASE + ArcadeT.meter;
const TIMER = ARCADE_WORLD_BASE + ArcadeW.roundTimer;
const SUPER: Command = Cmd.super;
const kinds = (ev: readonly SimEvent[], k: number): number => ev.filter((e) => e.kind === k).length;

function duel(): SimWorld {
  const w = skipIntro(createMatch({
    simVersion: 8, seed: 3, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  w.state.x[0] = 400;
  w.state.x[1] = 800;
  w.state.arcade[METER] = METER_MAX;
  w.state.arcade[TIMER] = APOCALYPSE_WINDOW_TICKS;
  return w;
}
/** Steps `n` ticks holding Super (team 0), returning [apocalypse, superStarted] counts. */
function holdFor(w: SimWorld, n: number): [number, number] {
  let a = 0, s = 0;
  for (let i = 0; i < n; i++) {
    const ev = step(w, [SUPER, 0]);
    a += kinds(ev, SimEventKind.apocalypse);
    s += kinds(ev, SimEventKind.superStarted);
  }
  return [a, s];
}

describe('apocalypse hold input (dark flag)', () => {
  beforeEach(() => { hold.on = true; });

  it('flag off: a press fires at once, as before', () => {
    hold.on = false;
    expect(holdFor(duel(), 1)).toEqual([1, 0]);
  });

  it('30 held ticks do not fire (ages 0..29), the 31st (age 30) fires exactly once, and no Super starts', () => {
    const w = duel();
    expect(holdFor(w, 30)).toEqual([0, 0]);
    expect(holdFor(w, 1)).toEqual([1, 0]);
    expect(holdFor(w, 60)).toEqual([0, 0]);
  });

  it('early release does nothing, even after the press buffer expires; a fresh hold of 31 ticks then fires', () => {
    const w = duel();
    expect(holdFor(w, 10)).toEqual([0, 0]);
    for (let i = 0; i < 40; i++) expect(kinds(step(w, [0, 0]), SimEventKind.apocalypse)).toBe(0);
    expect(w.state.arcade[METER]).toBe(METER_MAX);
    expect(holdFor(w, 31)).toEqual([1, 0]);
  });
});
