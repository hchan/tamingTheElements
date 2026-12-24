import { beforeEach, describe, expect, it, vi } from 'vitest';
import { APOCALYPSE_WINDOW_TICKS, METER_MAX } from '../../../data/arcade';
import { createObservationView } from '../../../agents/agent';
import { ArcadeTactics } from '../../../agents/scripted-ai/arcade';
import { AI_HARD, AI_NORMAL, ARCADE_AI_APOCALYPSE_NORMAL_TICKS } from '../../../agents/scripted-ai/arcade-ai';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { Cmd, type Command } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { createMatch } from '../../match';
import { ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';

const hold = vi.hoisted((): { on: boolean | undefined } => ({ on: undefined }));
// eslint-disable-next-line no-restricted-syntax -- vi.mock's importOriginal factory must be async; test-only, not sim code
vi.mock('./apocalypse', async (orig) => {
  // eslint-disable-next-line no-restricted-syntax -- same factory
  const m = await orig<typeof import('./apocalypse')>();
  return { ...m, get APOCALYPSE_HOLD_ENABLED() { return hold.on ?? m.APOCALYPSE_HOLD_ENABLED; } };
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

describe('apocalypse hold input (live since SIM_VERSION 178)', () => {
  // undefined = the shipped default, so every test below but the flag-off one covers the live value.
  beforeEach(() => { hold.on = undefined; });

  it('flag off (forced): a press fires at once, as before', () => {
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

  it('a hit during the hold delays the cast to the end of the stun; it does not restart the hold', () => {
    const w = duel();
    expect(holdFor(w, 20)).toEqual([0, 0]);
    w.state.arcade[ArcadeE.stunUntil] = 40; // hero 0, game tick 40
    expect(holdFor(w, 20)).toEqual([0, 0]);
    expect(holdFor(w, 1)).toEqual([1, 0]);
  });

  it.each([AI_NORMAL, AI_HARD] as const)('the CPU (level %i: Normal, Hard) holds Super long enough to cast it', (level) => {
    const w = duel();
    w.state.x[0] = 200;
    w.state.x[1] = 1100;
    w.state.arcade[TIMER] = ARCADE_AI_APOCALYPSE_NORMAL_TICKS;
    const ai = new ArcadeTactics(level);
    let casts = 0;
    for (let i = 0; i < 40; i++) casts += kinds(step(w, [ai.apply(createObservationView(w, 0), 0), 0]), SimEventKind.apocalypse);
    expect(casts).toBe(1);
  });
});
