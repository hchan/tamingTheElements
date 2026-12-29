// @vitest-environment happy-dom
import {
  ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW, CHARACTERS, createMatch, createRenderView, DEFAULT_SIM_FLAGS, RoundPhase, ROUND_TIMER_TICKS, step,
  type CharacterId, type MatchSetup, type ObservationView, type SimWorld,
} from '@core/index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

import type { PadSnapshot } from '../input/gamepad';
import { KeyboardAgent } from '../input/keyboard-agent';
import { SwapFeedback } from './swap-feedback';

const at = (field: number): number => ARCADE_WORLD_BASE + field;
type Input = 'key' | 'Tab' | 'pad';
const INPUTS: readonly Input[] = ['key', 'Tab', 'pad'];

let detach: (() => void) | undefined;
beforeEach(() => { show.mockClear(); });
afterEach(() => {
  detach?.();
  detach = undefined;
});

/** A real Arcade fight, the real keyboard agent and the feedback, wired as the arena wires them. */
function fight(o: { delay?: number } = {}) {
  const delay = o.delay ?? 0;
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
  const fb = new SwapFeedback({ scene: { time: { now: 0 } } as never, view: () => view, audio: () => undefined, announcer: () => ({ say }) as never, inputDelay: () => delay });
  let padDown = false;
  const pad = (): PadSnapshot => ({ axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 16 && padDown })) });
  const agent = new KeyboardAgent({ capturable: () => false, cheatsEnabled: false, arcade: true, tabRun: true, gamepad: pad, onAction: (bits) => { fb.noteAction(bits); } });
  detach?.();
  detach = agent.attach(window);
  const me = view.arcade()?.active(0) ?? 0;
  const s = w.state;
  s.x[me] = 150; s.y[me] = 300; s.x[1 - me] = 900; s.y[1 - me] = 300;
  const sent: number[] = [];
  /** One frame: the agent observes, its command reaches the sim `delay` ticks later (as online). */
  const tick = (): void => {
    sent.push(agent.observe({} as ObservationView));
    step(w, [sent.length > delay ? (sent[sent.length - 1 - delay] ?? 0) : 0, 0]);
    fb.checkSuperHold();
  };
  const run = (ticks: number): void => { for (let i = 0; i < ticks; i++) tick(); };
  const key = (type: 'keydown' | 'keyup', code: string): void => { document.body.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true })); };
  const press = (input: Input = 'key'): void => {
    if (input === 'pad') padDown = true;
    else key('keydown', input === 'Tab' ? 'Tab' : 'Backquote');
    tick();
    if (input === 'pad') padDown = false;
    else key('keyup', input === 'Tab' ? 'Tab' : 'Backquote');
  };
  const hold = (field: number, ticks: number): void => { a[me * ARCADE_E + field] = (view.arcade()?.gameTick ?? 0) + ticks; };
  const running = (): boolean => view.arcade()?.running(me) === true;
  /** Whether a run started at any time in the next `ticks` ticks. */
  const ranWithin = (ticks: number): boolean => {
    let ran = running();
    for (let i = 0; i < ticks; i++) { tick(); ran ||= running(); }
    return ran;
  };
  const lines = (): string[] => show.mock.calls.map((c) => c[0]);
  run(2);
  return { w, say, tick, run, press, hold, running, ranWithin, lines };
}

describe('a refused Run press says why, once', () => {
  describe.each(INPUTS)('from the %s', (input) => {
    it.each([
      ['cooling down', [ArcadeE.runReadyAt], /^Run (Away|Towards) in 3 s$/],
      // With Run ready the press would break the stun, so only a stun during the cooldown is refused (or a Super's).
      ['stunned while cooling down', [ArcadeE.stunUntil, ArcadeE.runReadyAt], /^Can't run while stunned$/],
      ['rooted', [ArcadeE.rootUntil], /^Can't run while rooted$/],
    ] as const)('%s', (_why, fields, line) => {
      const g = fight();
      for (const field of fields) g.hold(field, 150);
      g.press(input);
      g.run(5);
      expect(g.running()).toBe(false);
      expect(g.lines()).toHaveLength(1);
      expect(g.lines()[0]).toMatch(line);
      expect(g.say).toHaveBeenCalledWith(expect.objectContaining({ text: g.lines()[0] }));
    });

    it('and a press that breaks a stun says nothing', () => {
      const g = fight();
      g.hold(ArcadeE.stunUntil, 150);
      g.press(input);
      expect(g.running()).toBe(true);
      g.run(5);
      expect(g.lines()).toEqual([]);
    });

    it('and an accepted one, or the press that stops the run, says nothing', () => {
      const g = fight();
      g.press(input);
      expect(g.ranWithin(3)).toBe(true);
      g.press(input); // in the run's first ticks: ignored, and not a refusal either
      expect(g.running()).toBe(true);
      g.run(15); // past the run's first 15 ticks (RUN_BREAK_HOLD_TICKS, which core's index does not export)
      g.press(input);
      g.run(3);
      expect(g.running()).toBe(false);
      expect(g.lines()).toEqual([]);
    });
  });
});

/** The sim holds a refused press for a few ticks and may still start the run: such a press is not a refusal. */
describe('a Run press just before the hero is ready', () => {
  it.each([0, 6])('gets a line only when the run does not start (input delay %i)', (delay) => {
    const holds = [[ArcadeE.runReadyAt], [ArcadeE.stunUntil, ArcadeE.runReadyAt], [ArcadeE.rootUntil]];
    for (const fields of holds) {
      let told = 0;
      for (let left = 1; left <= 24; left++) {
        show.mockClear();
        const g = fight({ delay });
        for (const field of fields) g.hold(field, left);
        g.press();
        const ran = g.ranWithin(40);
        expect({ fields, left, lines: g.lines().length }).toEqual({ fields, left, lines: ran ? 0 : 1 });
        told += g.lines().length;
      }
      expect(told).toBeGreaterThan(0);
      expect(told).toBeLessThan(24);
    }
  });
});
