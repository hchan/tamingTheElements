import { describe, expect, it } from 'vitest';
import { APOCALYPSE_WINDOW_TICKS, METER_MAX } from '../data/arcade';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { Cmd } from './commands';
import { createMatch } from './match';
import { ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW } from './state';
import { step } from './step';
import { APOCALYPSE_HOLD_TICKS } from './systems/arcade/apocalypse';
import { skipIntro } from './systems/arcade/round-testkit';
import { createRenderView, type RenderArcade } from './view';
import type { SimWorld } from './world';

const METER = ARCADE_TEAM_BASE + ArcadeT.meter;

function late(timer = APOCALYPSE_WINDOW_TICKS, meter = METER_MAX): { w: SimWorld; hold: (team: number) => ReturnType<RenderArcade['superHold']> | undefined } {
  const w = skipIntro(createMatch({
    simVersion: 8, seed: 3, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  w.state.x[0] = 400;
  w.state.x[1] = 800;
  w.state.arcade[METER] = meter;
  w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.roundTimer] = timer;
  const view = createRenderView(w);
  return { w, hold: (team) => view.arcade()?.superHold(team) };
}

describe('RenderArcade.superHold', () => {
  it('is needed only in the window, with a full meter, for the team that has it', () => {
    expect(late().hold(0)).toEqual({ needed: true, held: false });
    expect(late().hold(1)?.needed).toBe(false);
    expect(late(APOCALYPSE_WINDOW_TICKS + 1).hold(0)?.needed).toBe(false);
    expect(late(APOCALYPSE_WINDOW_TICKS, METER_MAX - 1).hold(0)?.needed).toBe(false);
  });

  it('stays needed while the hero is stunned, so the text does not flicker', () => {
    const { w, hold } = late();
    w.state.arcade[ArcadeE.stunUntil] = 1000;
    expect(hold(0)?.needed).toBe(true);
  });

  it('reads the held button, and is over once the hit is used, also with the meter full again', () => {
    const { w, hold } = late();
    step(w, [Cmd.super, 0]);
    expect(hold(0)).toEqual({ needed: true, held: true });
    for (let i = 0; i < APOCALYPSE_HOLD_TICKS; i++) step(w, [Cmd.super, 0]);
    expect(w.state.arcade[METER]).toBe(0);
    w.state.arcade[METER] = METER_MAX;
    expect(hold(0)?.needed).toBe(false);
  });
});
