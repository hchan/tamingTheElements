import { describe, expect, it, vi } from 'vitest';
import {
  ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, ArcadeW, Cmd, DEFAULT_SIM_FLAGS, METER_MAX, ROUND_TIMER_TICKS, RoundPhase, SimEventKind,
  characterId, createMatch, createRenderView, step,
} from '../../core';
import { ArcadeHudModel } from '../hud/arcade-hud';
import { meterCaption } from '../hud/meter-math';
import { syncSuperHold } from './arena-logic';
import { SwapFeedback } from './swap-feedback';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../hud/combat-text', () => ({ styleCombatText: <T>(t: T): T => t }));
vi.mock('../boot/viewport', () => ({ resolutionOf: () => 1 }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => undefined }));
vi.mock('../platform/a11y/prefs', () => ({ getPrefs: () => ({ reduceMotion: false }) }));

/** A text object whose setters all chain. */
const fakeText = (): unknown => {
  const t: unknown = new Proxy({}, { get: () => () => t });
  return t;
};

/** Ticks left that are well inside the late window; view-super-hold.test.ts in core pins its exact edge. */
const LATE = 400;

/** The real sim, view and feedback: `side` has a full meter in round 1's fight with `timer` ticks left. */
function late(side: 0 | 1 = 0, timer = LATE) {
  const w = createMatch({
    simVersion: 8, seed: 3, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  });
  w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.round] = 1;
  w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] = RoundPhase.fight;
  w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.phaseUntil] = 0;
  w.state.x[0] = 400;
  w.state.x[1] = 800;
  const meterAt = ARCADE_TEAM_BASE + side * ARCADE_T + ArcadeT.meter;
  w.state.arcade[meterAt] = METER_MAX;
  w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.roundTimer] = timer;
  const view = createRenderView(w);
  const said: string[] = [];
  const fb = new SwapFeedback({
    scene: { add: { text: fakeText }, time: { now: 0 } } as never,
    view: () => view,
    audio: () => undefined,
    announcer: () => ({ say: (l: { text: string }) => { said.push(l.text); } }) as never,
    inputDelay: () => 0,
    side: () => side,
  });
  let casts = 0;
  let was = false;
  /** `n` ticks as the Arena runs them: the press edge's noteAction, the step, then the hold check. */
  const run = (n: number, held: boolean): void => {
    for (let i = 0; i < n; i++) {
      if (held && !was) fb.noteAction(Cmd.super);
      was = held;
      const c = held ? Cmd.super : 0;
      casts += step(w, side === 0 ? [c, 0] : [0, c]).filter((e) => e.kind === SimEventKind.apocalypse).length;
      fb.checkSuperHold();
    }
  };
  return { w, view, run, said, meterAt, casts: () => casts };
}

/** Ticks Super must be held for the cast, measured on the sim itself. */
const castTicks = ((): number => {
  const m = late();
  let n = 0;
  while (m.casts() === 0 && n < 200) {
    m.run(1, true);
    n++;
  }
  return n;
})();

describe('Hold Super notice', () => {
  it.each([0, 1] as const)('side %i: a one-tick tap says it once, on the release', (side) => {
    const m = late(side);
    m.run(1, true);
    expect(m.said).toEqual([]);
    m.run(20, false);
    expect(m.said).toEqual(['Hold Super']);
    expect(m.casts()).toBe(0);
  });

  it('a hold that is still running says nothing; letting go one tick before the cast does', () => {
    const m = late();
    m.run(castTicks - 1, true);
    expect(m.said).toEqual([]);
    m.run(1, false);
    expect(m.said).toEqual(['Hold Super']);
    expect(m.casts()).toBe(0);
  });

  it('a hold that casts never says it, nor does the release after it', () => {
    const m = late();
    m.run(castTicks, true);
    expect(m.casts()).toBe(1);
    m.run(40, false);
    expect(m.said).toEqual([]);
  });

  it('a release in a hit-stop says it once play resumes', () => {
    const m = late();
    m.run(5, true);
    m.w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.freezeUntil] = m.view.tick + 6;
    m.run(3, false);
    expect(m.view.arcade()?.frozen).toBe(true);
    expect(m.said).toEqual([]);
    m.run(10, false);
    expect(m.said).toEqual(['Hold Super']);
  });

  it('a normal Super before the window says nothing', () => {
    const m = late(0, ROUND_TIMER_TICKS);
    m.run(1, true);
    m.run(40, false);
    expect(m.said).toEqual([]);
  });
});

describe('the ready text beside the meter', () => {
  const caption = (m: ReturnType<typeof late>, side: 0 | 1 = 0, bothPlayers = false, team: 0 | 1 = side): string => {
    const hud = new ArcadeHudModel();
    const a = m.view.arcade();
    if (!a) throw new Error('no view');
    hud.update(16, a.comboHits, a.comboDamage, a.meter);
    syncSuperHold(hud.meters, a, side, bothPlayers);
    return meterCaption(hud.meters[team].value, false, hud.meters[team].hold);
  };

  it('says HOLD SUPER in the window; SUPER READY before it, and again once the hit is used', () => {
    const m = late();
    expect(caption(m)).toBe('HOLD SUPER');
    expect(caption(late(0, ROUND_TIMER_TICKS))).toBe('SUPER READY');
    m.run(castTicks, true);
    m.w.state.arcade[m.meterAt] = METER_MAX;
    expect(caption(m)).toBe('SUPER READY');
  });

  it('keeps the bar count with a partial meter', () => {
    const m = late();
    m.w.state.arcade[m.meterAt] = METER_MAX - 1;
    expect(caption(m)).toBe('SUPER 2');
  });

  it('tells only a player: not the foe, but both in local two-player', () => {
    const m = late(1);
    expect(caption(m, 0, false, 1)).toBe('SUPER READY');
    expect(caption(m, 0, true, 1)).toBe('HOLD SUPER');
    expect(caption(m, 1)).toBe('HOLD SUPER');
  });
});
