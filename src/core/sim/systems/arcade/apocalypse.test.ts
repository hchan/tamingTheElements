import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  APOCALYPSE_DAMAGE_PM, APOCALYPSE_USED_FLAG, APOCALYPSE_WINDOW_TICKS, METER_MAX, SUPER_COST,
} from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { Cmd, type Command } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, ArcadeW } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';

const flag = vi.hoisted(() => ({ on: true }));
// eslint-disable-next-line no-restricted-syntax -- vi.mock's importOriginal factory must be async; test-only, not sim code
vi.mock('../../../data/arcade', async (orig) => {
  // eslint-disable-next-line no-restricted-syntax -- same factory
  const m = await orig<typeof import('../../../data/arcade')>();
  return { ...m, get APOCALYPSE_ENABLED() { return flag.on; } };
});

// These cases test the effect rules with a one-tick press, so the hold input is forced off; the live hold is in apocalypse-hold.test.ts.
// eslint-disable-next-line no-restricted-syntax -- vi.mock's importOriginal factory must be async; test-only, not sim code
vi.mock('./apocalypse', async (orig) => {
  // eslint-disable-next-line no-restricted-syntax -- same factory
  const m = await orig<typeof import('./apocalypse')>();
  return { ...m, APOCALYPSE_HOLD_ENABLED: false };
});

const METER = (team: number): number => ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.meter;
const USED = (team: number): number => ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.pressUsed;
const TIMER = ARCADE_WORLD_BASE + ArcadeW.roundTimer;
const SUDDEN = ARCADE_WORLD_BASE + ArcadeW.sudden;
const SUPER: readonly [Command, Command] = [Cmd.super, 0];
const IDLE: readonly [Command, Command] = [0, 0];

function duel(seed = 3, bench = false): SimWorld {
  const setup: MatchSetup = {
    simVersion: 8, seed, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }, ...(bench ? [{ character: characterId('sindarosa'), xp: 1 }] : [])],
  };
  const w = skipIntro(createMatch(setup));
  w.state.x[0] = 400;
  w.state.x[1] = 800;
  w.state.arcade[METER(0)] = METER_MAX;
  w.state.arcade[TIMER] = APOCALYPSE_WINDOW_TICKS;
  return w;
}
const kinds = (ev: readonly SimEvent[], k: number): SimEvent[] => ev.filter((e) => e.kind === k);

describe('apocalypse (dark slice)', () => {
  beforeEach(() => { flag.on = true; });

  it('hits every enemy for the damage share and spends the meter, once per round', () => {
    const w = duel();
    const max = w.state.maxHp[1] ?? 0;
    const ev = step(w, SUPER);
    expect(kinds(ev, SimEventKind.apocalypse)).toHaveLength(1);
    expect(kinds(ev, SimEventKind.superStarted)).toHaveLength(0);
    expect(w.state.hp[1]).toBe(max - Math.floor((max * APOCALYPSE_DAMAGE_PM) / 1000));
    expect(w.state.arcade[METER(0)]).toBe(0);
    expect((w.state.arcade[USED(0)] ?? 0) & APOCALYPSE_USED_FLAG).not.toBe(0);
    // refilled: a second cast in the same round is a normal Super, not an Apocalypse
    w.state.arcade[METER(0)] = METER_MAX;
    for (let i = 0; i < 60; i++) step(w, IDLE);
    const again = step(w, SUPER);
    expect(kinds(again, SimEventKind.apocalypse)).toHaveLength(0);
    expect(kinds(again, SimEventKind.superStarted)).toHaveLength(1);
  });

  it('needs the window (500 yes, 501 no) and a full meter (3000 yes, 2999 no)', () => {
    const late = duel();
    late.state.arcade[TIMER] = APOCALYPSE_WINDOW_TICKS + 1;
    expect(kinds(step(late, SUPER), SimEventKind.apocalypse)).toHaveLength(0);
    const part = duel();
    part.state.arcade[METER(0)] = METER_MAX - 1;
    const ev = step(part, SUPER);
    expect(kinds(ev, SimEventKind.apocalypse)).toHaveLength(0);
    expect(kinds(ev, SimEventKind.superStarted)).toHaveLength(1);
    expect(part.state.arcade[METER(0)]).toBe(METER_MAX - 1 - SUPER_COST);
  });

  it('is off in the sudden-death round', () => {
    const w = duel();
    w.state.arcade[SUDDEN] = 1;
    expect(kinds(step(w, SUPER), SimEventKind.apocalypse)).toHaveLength(0);
  });

  it('never KOs: clamps to 1 HP, and reaches a benched enemy', () => {
    const w = duel(3, true);
    w.state.hp[1] = 5;
    step(w, SUPER);
    expect(w.state.hp[1]).toBe(1);
    expect(w.state.hp[2] ?? 0).toBeLessThan(w.state.maxHp[2] ?? 0);
  });

  it('flag off: the Super command is a plain Super and nothing is damaged', () => {
    flag.on = false;
    const w = duel();
    const max = w.state.maxHp[1] ?? 0;
    const ev = step(w, SUPER);
    expect(kinds(ev, SimEventKind.apocalypse)).toHaveLength(0);
    expect(kinds(ev, SimEventKind.superStarted)).toHaveLength(1);
    expect(w.state.hp[1]).toBe(max);
  });

  it('is deterministic: the same seed and inputs give the same hash, over several seeds', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const run = (): number => {
        const w = duel(seed);
        for (let i = 0; i < 120; i++) step(w, i === 3 ? SUPER : IDLE);
        return hash(w.state);
      };
      expect(run()).toBe(run());
    }
  });
});
