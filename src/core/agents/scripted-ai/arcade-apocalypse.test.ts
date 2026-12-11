import { beforeEach, describe, expect, it, vi } from 'vitest';
import { APOCALYPSE_WINDOW_TICKS, METER_MAX } from '../../data/arcade';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { Cmd } from '../../sim/commands';
import { createMatch } from '../../sim/match';
import { ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, ArcadeW } from '../../sim/state';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { createObservationView } from '../agent';
import { ArcadeTactics } from './arcade';
import { AI_EASY, AI_HARD, AI_NORMAL, ARCADE_AI_APOCALYPSE_NORMAL_TICKS, type ArcadeAiLevel } from './arcade-ai';

const flag = vi.hoisted(() => ({ on: true }));
// eslint-disable-next-line no-restricted-syntax -- vi.mock's importOriginal factory must be async; test-only, not sim code
vi.mock('../../data/arcade', async (orig) => {
  // eslint-disable-next-line no-restricted-syntax -- same factory
  const m = await orig<typeof import('../../data/arcade')>();
  return { ...m, get APOCALYPSE_ENABLED() { return flag.on; } };
});

/** True when the AI presses Super with a full meter and `left` ticks on the round timer (a far, idle foe: nothing else presses Super). */
function cast(level: ArcadeAiLevel, left: number, meter = METER_MAX): boolean {
  const w = skipIntro(createMatch({
    simVersion: 8, seed: 3, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  w.state.x[0] = 200;
  w.state.x[1] = 1100;
  w.state.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = meter;
  w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.roundTimer] = left;
  const cmd = new ArcadeTactics(level).apply(createObservationView(w, 0), 0);
  return (cmd & Cmd.super) !== 0;
}

describe('AI Apocalypse use (APOCALYPSE_ENABLED)', () => {
  beforeEach(() => { flag.on = true; });

  it('Hard casts from the window start, Normal only in the last 3 s, Easy never', () => {
    expect(cast(AI_HARD, APOCALYPSE_WINDOW_TICKS)).toBe(true);
    expect(cast(AI_NORMAL, APOCALYPSE_WINDOW_TICKS)).toBe(false);
    expect(cast(AI_NORMAL, ARCADE_AI_APOCALYPSE_NORMAL_TICKS + 1)).toBe(false);
    expect(cast(AI_NORMAL, ARCADE_AI_APOCALYPSE_NORMAL_TICKS)).toBe(true);
    expect(cast(AI_EASY, 10)).toBe(false);
  });

  it('needs a full meter and the window', () => {
    expect(cast(AI_HARD, APOCALYPSE_WINDOW_TICKS, METER_MAX - 1)).toBe(false);
    expect(cast(AI_HARD, APOCALYPSE_WINDOW_TICKS + 1)).toBe(false);
  });

  it('never casts with the flag off', () => {
    flag.on = false;
    expect(cast(AI_HARD, APOCALYPSE_WINDOW_TICKS)).toBe(false);
    expect(cast(AI_NORMAL, 10)).toBe(false);
  });
});
