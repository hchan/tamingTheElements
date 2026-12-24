import { describe, expect, it, vi } from 'vitest';
import {
  ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, ArcadeW, Cmd, DEFAULT_SIM_FLAGS, METER_MAX, ROUND_TIMER_TICKS, RoundPhase, SimEventKind,
  characterId, createMatch, createRenderView, step,
} from '../../core';
import { ArcadeHudModel } from '../hud/arcade-hud';
import { meterCaption } from '../hud/meter-math';
import { SUPER_HOLD_TICKS, syncSuperHold } from './arena-logic';
import { SwapFeedback } from './swap-feedback';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../hud/combat-text', () => ({ styleCombatText: <T>(t: T): T => t }));
vi.mock('../boot/viewport', async (original) => ({ ...(await original<object>()), resolutionOf: () => 1 }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => undefined }));
vi.mock('../platform/a11y/prefs', () => ({ getPrefs: () => ({ reduceMotion: false }) }));

/** A text object whose setters all chain; it keeps its words and whether it shows. */
const fakeText = (): unknown => {
  const kept = { text: '', visible: false };
  const t: unknown = new Proxy(kept, {
    get: (o, p) => p === 'text' ? o.text : p === 'visible' ? o.visible : (v: unknown) => {
      if (p === 'setText') o.text = String(v);
      if (p === 'setVisible') o.visible = v === true;
      return t;
    },
  });
  return t;
};

/** Ticks left that are well inside the late window; view-super-hold.test.ts in core pins its exact edge. */
const LATE = 400;

/** The real sim, view and feedback: `side` has a full meter in round 1's fight with `timer` ticks left. `both`: local two-player. */
function late(side: 0 | 1 = 0, timer = LATE, both = false) {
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
  /** Every value handed to the rising tone (undefined: stop). */
  const tone: (number | undefined)[] = [];
  const fb = new SwapFeedback({
    scene: { add: { text: fakeText }, time: { now: 0 } } as never,
    view: () => view,
    audio: () => ({ audio: { holdRise: (p: number | undefined) => { tone.push(p); } } }),
    bothPlayers: () => both,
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
  /** One rendered frame: the fill on both Super boxes (Player 1's side, Player 2's) and the tone's latest value. */
  const frame = (paused = false): { bar: number | undefined; bar2: number | undefined; tone: number | undefined } => {
    const bar: { holdFill?: number | undefined } = {};
    const bar2: { holdFill?: number | undefined } = {};
    fb.syncHold(paused, bar, bar2);
    return { bar: bar.holdFill, bar2: bar2.holdFill, tone: tone.at(-1) };
  };
  return { w, view, fb, run, frame, said, meterAt, casts: () => casts };
}

/** A hit-stop of `ticks` from now: the game clock stands still. */
function hitStop(m: ReturnType<typeof late>, ticks: number): void {
  m.w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.freezeUntil] = m.view.tick + ticks;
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

describe('early release in local two-player', () => {
  /** Both meters full in the late window, seen from team 0 (Player 1's keyboard), `held` per team for `ticks` ticks. */
  function duo(both = true) {
    const m = late(0, LATE, both);
    m.w.state.arcade[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.meter] = METER_MAX;
    const keys = (ticks: number, p1: boolean, p2: boolean): void => {
      for (let i = 0; i < ticks; i++) {
        step(m.w, [p1 ? Cmd.super : 0, p2 ? Cmd.super : 0]);
        m.fb.checkSuperHold();
      }
    };
    return { ...m, keys };
  }

  it('tells Player 2 when Player 2 lets go early, and says whose line it is', () => {
    const m = duo();
    m.keys(10, false, true);
    m.keys(1, false, false);
    expect(m.said).toEqual(['Player 2: Hold Super']);
    expect(m.fb.current).toBe('Player 2: Hold Super');
  });

  it('names Player 1 on their own line', () => {
    const m = duo();
    m.keys(10, true, false);
    m.keys(1, false, false);
    expect(m.said).toEqual(['Player 1: Hold Super']);
    expect(m.fb.current).toBe('Player 1: Hold Super');
  });

  it('keeps both lines when both let go together', () => {
    const m = duo();
    m.keys(10, true, true);
    m.keys(1, false, false);
    expect(m.fb.current.split('\n')).toEqual(['Player 1: Hold Super', 'Player 2: Hold Super']);
  });

  it('a tag-in clears Player 1\'s stale line and leaves Player 2\'s', () => {
    const m = duo();
    m.keys(10, true, true);
    m.keys(1, false, false);
    m.fb.clearOnTagIn();
    expect(m.fb.current).toBe('Player 2: Hold Super');
  });

  it('a CPU or online foe letting go is told to nobody', () => {
    const m = duo(false);
    m.keys(10, false, true);
    m.keys(1, false, false);
    expect(m.said).toEqual([]);
    expect(m.fb.current).toBe('');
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

describe('the hold cue: fill on the Super box and rising tone', () => {
  const none = { bar: undefined, bar2: undefined, tone: undefined };

  it('matches the sim: the box is full after SUPER_HOLD_TICKS and the next tick casts', () => {
    expect(SUPER_HOLD_TICKS).toBe(castTicks - 1);
  });

  it('shows nothing before a hold, half at 15 ticks and full at 30', () => {
    const m = late();
    m.run(1, false);
    expect(m.frame()).toEqual(none);
    m.run(15, true);
    expect(m.frame()).toEqual({ bar: 0.5, bar2: undefined, tone: 0.5 });
    m.run(15, true);
    expect(m.frame()).toEqual({ bar: 1, bar2: undefined, tone: 1 });
    expect(m.casts()).toBe(0);
  });

  it('stops at once on release', () => {
    const m = late();
    m.run(10, true);
    expect(m.frame().bar).toBeCloseTo(10 / 30);
    m.run(1, false);
    expect(m.frame()).toEqual(none);
  });

  it('stops at once on the cast, also with Super still held', () => {
    const m = late();
    m.run(castTicks, true);
    expect(m.casts()).toBe(1);
    expect(m.frame()).toEqual(none);
  });

  it('stops at once at round end', () => {
    const m = late();
    m.run(10, true);
    m.w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] = RoundPhase.ko;
    m.w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.phaseUntil] = m.view.tick + 1000;
    m.run(1, true);
    expect(m.frame()).toEqual(none);
  });

  it('a button held across a round reset is no new hold, as in the sim; a new press is', () => {
    const m = late();
    m.run(5, true);
    m.w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.round] = 2;
    m.w.state.arcade.fill(0, ARCADE_TEAM_BASE + ArcadeT.pressTick, ARCADE_TEAM_BASE + ArcadeT.dirRise + 1);
    m.run(40, true);
    expect(m.casts()).toBe(0);
    expect(m.frame()).toEqual(none);
    m.run(1, false);
    m.run(15, true);
    expect(m.frame().bar).toBe(0.5);
  });

  it('counts a press made before the window, like the sim', () => {
    const m = late(0, ROUND_TIMER_TICKS);
    m.w.state.arcade[m.meterAt] = 0; // a full meter here would start a normal Super, and its freeze stops the clock
    m.run(10, true);
    expect(m.frame()).toEqual(none);
    m.w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.roundTimer] = LATE;
    m.w.state.arcade[m.meterAt] = METER_MAX;
    m.run(5, true);
    expect(m.frame().bar).toBe(0.5);
  });

  it('a hit-stop keeps the fill where it is, silences the tone and resumes both', () => {
    const m = late();
    m.run(10, true);
    hitStop(m, 6);
    m.run(3, true);
    expect(m.view.arcade()?.frozen).toBe(true);
    expect(m.frame()).toEqual({ bar: 10 / 30, bar2: undefined, tone: undefined });
    m.run(8, true);
    const after = m.frame();
    expect(after.tone).toBe(after.bar);
    expect(after.bar).toBeGreaterThan(10 / 30);
  });

  it('a pause silences the tone and keeps the fill', () => {
    const m = late();
    m.run(15, true);
    expect(m.frame(true)).toEqual({ bar: 0.5, bar2: undefined, tone: undefined });
    expect(m.frame().tone).toBe(0.5);
  });

  it('shows nothing for a CPU or online foe', () => {
    const m = late(1);
    const solo = new SwapFeedback({ scene: { add: { text: fakeText }, time: { now: 0 } } as never, view: () => m.view, audio: () => undefined, announcer: () => undefined, inputDelay: () => 0, side: () => 0 });
    for (let i = 0; i < 15; i++) {
      step(m.w, [0, Cmd.super]);
      solo.checkSuperHold();
    }
    expect([solo.holdFill(0), solo.holdFill(1)]).toEqual([undefined, undefined]);
  });

  it('local two-player: Player 2 holding fills Player 2\'s box', () => {
    const m = late(1, LATE, false);
    const duo = new SwapFeedback({ scene: { add: { text: fakeText }, time: { now: 0 } } as never, view: () => m.view, audio: () => undefined, announcer: () => undefined, inputDelay: () => 0, side: () => 0, bothPlayers: () => true });
    for (let i = 0; i < 15; i++) {
      step(m.w, [0, Cmd.super]);
      duo.checkSuperHold();
    }
    const bar: { holdFill?: number | undefined } = {};
    const bar2: { holdFill?: number | undefined } = {};
    duo.syncHold(false, bar, bar2);
    expect([bar.holdFill, bar2.holdFill]).toEqual([undefined, 0.5]);
  });

  it('the online guest (side 1) gets the fill on its own box', () => {
    const m = late(1);
    m.run(15, true);
    expect(m.frame().bar).toBe(0.5);
  });
});
