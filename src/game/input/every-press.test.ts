import { Cmd, type Command, type ObservationView } from '@core/index';
import { describe, expect, it } from 'vitest';
import { FixedStepDriver } from '../loop/fixed-step-driver';
import type { PadSnapshot } from './gamepad';
import { keyInput as key } from './key-input-testkit';
import { KeyboardAgent } from './keyboard-agent';

/**
 * Does every press in a fight count? The real agent and the real 50 Hz driver, as Arena.update runs them: keys arrive
 * between frames, the pad is read at each frame and each tick, and the sim finds a press as a bit that was up the tick before.
 */
const view = {} as ObservationView;
const RATES = [30, 60, 144] as const;
/** Enough start offsets to meet every phase of frames against ticks at all three rates. */
const PHASES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
/** Pad button numbers (ARCADE_PAD). */
const PAD = { attack: 0, guard: 6, dpadLeft: 14, trapOrCapture: 3 } as const;

function rig(fps: number, opts: { arcade?: boolean; capturable?: () => boolean } = {}) {
  let now = 0;
  const down = new Set<number>();
  const axes = [0, 0, 0, 0];
  const snapshot = (): PadSnapshot => ({ axes, buttons: Array.from({ length: 18 }, (_, i) => ({ pressed: down.has(i) })) });
  const agent = new KeyboardAgent({ capturable: opts.capturable ?? (() => false), cheatsEnabled: false, arcade: opts.arcade ?? true, gamepad: snapshot });
  const sent: Command[] = [];
  const driver = new FixedStepDriver({ tick: () => sent.push(agent.observe(view)), now: () => now });
  const frame = (ms = 1000 / fps): void => {
    now += ms;
    agent.pollPad();
    driver.frame(now);
  };
  const run = (frames: number): void => {
    for (let i = 0; i < frames; i++) frame();
  };
  run(10);
  return {
    agent,
    down,
    axes,
    sent,
    frame,
    run,
    keyDown: (code: string): void => { agent.handle(key('down', code)); },
    keyUp: (code: string): void => { agent.handle(key('up', code)); },
    presses: (bit: Command): number => sent.filter((c, i) => (c & bit) !== 0 && ((sent[i - 1] ?? 0) & bit) === 0).length,
    ticksWith: (bit: Command): number => sent.filter((c) => (c & bit) !== 0).length,
    /** The first tick that carries `bit`. */
    first: (bit: Command): number => sent.findIndex((c) => (c & bit) !== 0),
  };
}

describe.each(RATES)('every press counts at %i frames a second', (fps) => {
  it('a key tapped between two ticks is one press on one tick', () => {
    for (const phase of PHASES) {
      const r = rig(fps);
      r.run(phase);
      r.keyDown('Space');
      r.keyUp('Space');
      r.run(20);
      expect([r.presses(Cmd.primary), r.ticksWith(Cmd.primary)]).toEqual([1, 1]);
    }
  });

  it('a pad button seen by one frame only is one press', () => {
    for (const phase of PHASES) {
      const r = rig(fps);
      r.run(phase);
      r.down.add(PAD.attack);
      r.frame();
      r.down.clear();
      r.run(20);
      expect(r.presses(Cmd.primary), `phase ${String(phase)}`).toBe(1);
    }
  });

  it('a pad button let go for one frame and pressed again is two presses', () => {
    for (const phase of PHASES) {
      for (const [button, bit] of [[PAD.attack, Cmd.primary], [PAD.dpadLeft, Cmd.left], [PAD.guard, Cmd.guard]] as const) {
        const r = rig(fps);
        r.run(phase);
        r.down.add(button);
        r.run(12);
        r.down.delete(button);
        r.frame();
        r.down.add(button);
        r.run(12);
        expect(r.presses(bit), `button ${String(button)} phase ${String(phase)}`).toBe(2);
      }
    }
  });

  it('a key let go and pressed again between two frames is two presses', () => {
    const r = rig(fps);
    r.keyDown('KeyD');
    r.run(12);
    r.keyUp('KeyD');
    r.keyDown('KeyD');
    r.run(12);
    expect(r.presses(Cmd.right)).toBe(2);
  });

  it('a held key or button is one press however many ticks a frame runs', () => {
    const r = rig(fps);
    r.keyDown('Space');
    r.down.add(PAD.guard);
    r.run(5);
    r.frame(100);
    r.run(20);
    expect(r.presses(Cmd.primary)).toBe(1);
    expect(r.presses(Cmd.guard)).toBe(1);
  });
});

describe('every press counts across a 100 ms frame', () => {
  it('two taps of one key are two presses, three taps are kept as two', () => {
    for (const taps of [2, 3]) {
      const r = rig(60);
      for (let i = 0; i < taps; i++) {
        r.keyDown('KeyD');
        r.keyUp('KeyD');
      }
      r.frame(100);
      r.run(10);
      expect(r.presses(Cmd.right)).toBe(2);
    }
  });

  it('tap then hold ends held', () => {
    const r = rig(60);
    r.keyDown('Space');
    r.keyUp('Space');
    r.keyDown('Space');
    r.frame(100);
    r.run(10);
    expect(r.presses(Cmd.primary)).toBe(2);
    expect((r.sent.at(-1) ?? 0) & Cmd.primary).toBe(Cmd.primary);
  });

  it('keys pressed together land on one tick, also when one of them was just let go', () => {
    for (const again of [false, true]) {
      const r = rig(60);
      if (again) {
        r.keyDown('KeyD');
        r.run(12);
        r.keyUp('KeyD');
      }
      const before = r.sent.length;
      r.keyDown('KeyD');
      r.keyDown('Space');
      r.keyDown('Enter');
      r.frame(100);
      const after = r.sent.slice(before);
      const tick = after.findIndex((c) => (c & Cmd.primary) !== 0);
      const all = Cmd.right | Cmd.primary | Cmd.secondary;
      expect((after[tick] ?? 0) & all).toBe(all);
      expect(tick).toBeLessThanOrEqual(1);
    }
  });

  it('a second key for a held direction is not a new press', () => {
    const r = rig(60);
    r.keyDown('KeyA');
    r.run(3);
    r.keyDown('ArrowLeft');
    r.run(10);
    expect(r.presses(Cmd.left)).toBe(1);
  });
});

describe('what is not a press', () => {
  it('a press owed when the fight pauses is dropped, and the next one still counts', () => {
    const r = rig(60);
    r.keyDown('Space');
    r.run(12);
    r.keyUp('Space');
    r.keyDown('Space');
    r.down.add(PAD.guard);
    r.agent.pollPad();
    r.down.clear();
    r.agent.releaseAll(); // pause and resume both call it
    const before = r.sent.length;
    r.run(12);
    expect(r.sent.slice(before).every((c) => c === 0)).toBe(true);
    r.keyDown('Space');
    r.run(12);
    expect(r.presses(Cmd.primary)).toBe(2);
  });

  it('a pad capture pressed on a target that cannot be captured stays unsent (one-hero game)', () => {
    for (const can of [false, true]) {
      const r = rig(144, { arcade: false, capturable: () => can });
      r.down.add(PAD.trapOrCapture);
      r.frame();
      r.down.clear();
      r.run(20);
      expect(r.presses(Cmd.capture)).toBe(can ? 1 : 0);
    }
  });

  it('a stick past its threshold for a frame with no tick is not kept', () => {
    let lost = 0;
    for (const phase of PHASES) {
      const r = rig(144);
      r.run(phase);
      r.axes[0] = -0.41;
      r.frame();
      r.axes[0] = 0;
      r.run(20);
      expect(r.ticksWith(Cmd.left)).toBeLessThanOrEqual(1);
      if (r.ticksWith(Cmd.left) === 0) lost++;
    }
    expect(lost).toBeGreaterThan(0);
  });
});
