import {
  ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW, CHARACTERS, Cmd, createMatch, createRenderView, DEFAULT_SIM_FLAGS, RoundPhase, ROUND_TIMER_TICKS, step,
  type CharacterId, type MatchSetup, type SimWorld,
} from '@core/index';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const show = vi.fn<(line: string) => void>();
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({}) }));
vi.mock('../platform/a11y/prefs', () => ({ getPrefs: () => ({ reduceMotion: false }) }));
vi.mock('../hud/swap-notice', async (orig) => ({
  ...(await orig<typeof import('../hud/swap-notice')>()),
  SwapNotice: class {
    current = '';
    show = show;
    clear(): void { /* none */ }
    update(): void { /* none */ }
    destroy(): void { /* none */ }
  },
}));

import { SwapFeedback } from './swap-feedback';

const at = (field: number): number => ARCADE_WORLD_BASE + field;
const EARTH_STAGE = 3;

/** A real Arcade fight with the feedback wired as the arena wires it: the press is noted, the sim steps, then the per-tick check. */
function fight(o: { side?: 0 | 1; both?: boolean; delay?: number } = {}) {
  const side = o.side ?? 0;
  const setup: MatchSetup = {
    simVersion: 0, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: 'fiara' as CharacterId, xp: 1 }],
    p2: [{ character: CHARACTERS[0]?.id as CharacterId, xp: 1 }],
  };
  const w: SimWorld = createMatch(setup);
  const a = w.state.arcade;
  a[at(ArcadeW.round)] = 1;
  a[at(ArcadeW.phase)] = RoundPhase.fight;
  a[at(ArcadeW.phaseUntil)] = 0;
  a[at(ArcadeW.roundTimer)] = ROUND_TIMER_TICKS;
  a[at(ArcadeW.stage)] = 0;
  a[at(ArcadeW.patchCount)] = 0;
  const view = createRenderView(w);
  const say = vi.fn<(line: { text: string }) => void>();
  const fb = new SwapFeedback({ scene: { time: { now: 0 } } as never, view: () => view, audio: () => undefined, announcer: () => ({ say }) as never, inputDelay: () => o.delay ?? 0, side: () => side, bothPlayers: () => o.both === true });
  const me = view.arcade()?.active(side) ?? side;
  /** Moves the pressing hero (and the other one far away). */
  const stand = (x: number): void => {
    const s = w.state;
    s.x[me] = x; s.y[me] = 300; s.dir[me] = 0;
    s.x[1 - me] = 1100; s.y[1 - me] = 500;
  };
  const tick = (bits = 0): void => {
    step(w, side === 0 ? [bits, 0] : [0, bits]);
    fb.checkSuperHold();
  };
  const run = (ticks: number): void => { for (let i = 0; i < ticks; i++) tick(); };
  const press = (): void => { fb.noteAction(Cmd.trap, false, side); tick(Cmd.trap); };
  /** Presses and lets the answer come. */
  const tap = (): void => { press(); run(30); };
  const ready = (ticks = 0): void => { a[me * ARCADE_E + ArcadeE.trapReadyAt] = ticks === 0 ? 0 : (view.arcade()?.gameTick ?? 0) + ticks; };
  const rock = (x: number): void => {
    a[at(ArcadeW.stage)] = EARTH_STAGE;
    a[at(ArcadeW.patchCount)] = 1;
    [x, 200, 160, 300].forEach((v, i) => { a[at(ArcadeW.patches) + i] = v; });
  };
  const traps = (): number => view.actionBar(side)?.trap?.count ?? -1;
  const lines = (): string[] => show.mock.calls.map((c) => c[0]);
  stand(150);
  return { fb, w, me, say, stand, tick, run, press, tap, ready, rock, traps, lines };
}

beforeEach(() => { show.mockClear(); });

describe('a Trap press the sim takes says nothing', () => {
  it('on a clear spot, with another trap and a rock elsewhere', () => {
    const g = fight();
    g.rock(900);
    g.tap();
    g.ready();
    g.stand(500);
    g.tap();
    expect(g.traps()).toBe(2);
    expect(g.lines()).toEqual([]);
  });
  it('when the cooldown ends while the sim still holds the press', () => {
    const g = fight();
    g.ready(8);
    g.tap();
    expect(g.traps()).toBe(1);
    expect(g.lines()).toEqual([]);
  });
});

describe('a refused Trap press says why, once', () => {
  it('cooling down', () => {
    const g = fight();
    g.tap();
    g.stand(500);
    g.tap();
    expect(g.traps()).toBe(1);
    expect(g.lines()).toHaveLength(1);
    expect(g.lines()[0]).toMatch(/^Ember Flutter ready in \d+s$/);
    expect(g.say).toHaveBeenCalledTimes(1);
    expect(g.say).toHaveBeenCalledWith(expect.objectContaining({ text: g.lines()[0] }));
  });
  it('on an Earth rock', () => {
    const g = fight();
    g.rock(250);
    g.tap();
    expect(g.traps()).toBe(0);
    expect(g.lines()).toEqual(["Can't set a trap on rock"]);
  });
  it('too close to another trap', () => {
    const g = fight();
    g.tap();
    g.ready();
    g.tap();
    expect(g.traps()).toBe(1);
    expect(g.lines()).toEqual(['Too close to another trap']);
    expect(g.say).toHaveBeenCalledWith(expect.objectContaining({ text: 'Too close to another trap' }));
  });
  it('with both a rock and a trap about, without guessing which', () => {
    const g = fight();
    g.tap();
    g.ready();
    g.rock(900);
    g.tap();
    expect(g.lines()).toEqual(['No room for a trap here']);
  });
  it('once for two quick presses', () => {
    const g = fight();
    g.rock(250);
    g.press();
    g.run(2);
    g.press();
    g.run(30);
    expect(g.lines()).toHaveLength(1);
  });
  it('after the online input delay', () => {
    const g = fight({ delay: 6 });
    g.rock(250);
    g.press();
    g.run(12);
    expect(g.lines()).toEqual([]);
    g.run(10);
    expect(g.lines()).toHaveLength(1);
  });
  it('to Player 2, by name in local two-player', () => {
    const g = fight({ side: 1, both: true });
    g.rock(250);
    g.tap();
    expect(g.lines()).toEqual(["Player 2: Can't set a trap on rock"]);
  });
  it('but says nothing about the spot for a hero who was not free to act', () => {
    const g = fight();
    g.rock(250);
    g.w.state.arcade[g.me * ARCADE_E + ArcadeE.blockUntil] = 100000;
    g.tap();
    expect(g.lines()).toEqual([]);
  });
});
