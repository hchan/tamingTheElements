// @vitest-environment happy-dom
import {
  ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW, CHARACTERS, Cmd, createMatch, createRenderView, DEFAULT_SIM_FLAGS, EntityFlag, RoundPhase,
  ROUND_TIMER_TICKS, SimEventKind, step, type CharacterId, type MatchSetup,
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

beforeEach(() => { show.mockClear(); });

/** A real Arcade fight; `delay`: ticks a command takes to reach the sim (online). */
function fight(delay = 0) {
  const setup: MatchSetup = {
    simVersion: 0, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: 'curomo' as CharacterId, xp: 1 }, { character: 'fiara' as CharacterId, xp: 1 }],
    p2: [{ character: CHARACTERS[0]?.id as CharacterId, xp: 1 }],
  };
  const w = createMatch(setup);
  const a = w.state.arcade;
  const at = (f: number): number => ARCADE_WORLD_BASE + f;
  a[at(ArcadeW.round)] = 1;
  a[at(ArcadeW.phase)] = RoundPhase.fight;
  a[at(ArcadeW.phaseUntil)] = 0;
  a[at(ArcadeW.roundTimer)] = ROUND_TIMER_TICKS;
  a[at(ArcadeW.stage)] = 0;
  a[at(ArcadeW.patchCount)] = 0;
  const view = createRenderView(w);
  const fb = new SwapFeedback({ scene: { time: { now: 0 } } as never, view: () => view, audio: () => undefined, announcer: () => undefined, inputDelay: () => delay });
  const me = view.arcade()?.active(0) ?? 0;
  const s = w.state;
  s.x[me] = 150; s.y[me] = 300;
  const sent: number[] = [];
  const kinds: number[] = [];
  const tick = (cmd = 0): void => {
    sent.push(cmd);
    const r = step(w, [sent.length > delay ? (sent[sent.length - 1 - delay] ?? 0) : 0, 0]);
    for (const e of r) kinds.push(e.kind);
    fb.checkSuperHold();
    fb.checkBusySwap(view.arcade()?.gameTick);
  };
  tick(); tick();
  const hold = (field: number, ticks: number): void => { a[me * ARCADE_E + field] = (view.arcade()?.gameTick ?? 0) + ticks; };
  const lines = (): string[] => show.mock.calls.map((c) => c[0]);
  const attacking = (): boolean => ((s.flags[me] ?? 0) & EntityFlag.frozen) !== 0;
  return { fb, tick, hold, lines, kinds, attacking };
}

/** A fight in the recovery after the hero's own melee attack. */
function midAttack() {
  const g = fight();
  for (let i = 0; i < 60 && !g.attacking(); i++) g.tick(i % 2 === 0 ? Cmd.primary : 0);
  expect(g.attacking()).toBe(true);
  show.mockClear();
  return g;
}

describe('a press during your own attack is not called frozen', () => {
  it('Tag', () => {
    const g = midAttack();
    g.fb.noteSwap(Cmd.swap1);
    g.tick(Cmd.swap1);
    for (let i = 0; i < 8; i++) g.tick();
    expect(g.lines()).toEqual(["Can't tag right now"]);
  });

  it('Charge', () => {
    const g = midAttack();
    g.fb.noteAction(Cmd.charge);
    expect(g.lines().join()).not.toContain('frozen');
  });
});

describe('a Charge press just before the hero is ready', () => {
  it.each([0, 6])('gets a line only when the charge does not start (input delay %i)', (delay) => {
    for (const field of [ArcadeE.chargeReadyAt, ArcadeE.stunUntil, ArcadeE.rootUntil]) {
      let told = 0;
      for (let left = 1; left <= 24; left++) {
        show.mockClear();
        const g = fight(delay);
        g.hold(field, left);
        g.fb.noteAction(Cmd.charge);
        g.tick(Cmd.charge);
        for (let i = 0; i < 40; i++) g.tick();
        const charged = g.kinds.includes(SimEventKind.chargeStarted);
        expect({ field, left, lines: g.lines().length }).toEqual({ field, left, lines: charged ? 0 : 1 });
        told += g.lines().length;
      }
      expect(told).toBeGreaterThan(0);
      expect(told).toBeLessThan(24);
    }
  });
});
