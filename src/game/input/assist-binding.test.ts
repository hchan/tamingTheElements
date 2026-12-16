import { Cmd, type ObservationView } from '@core/index';
import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, actionForCode } from '../platform/input/bindings';
import type { PadSnapshot } from './gamepad';
import { ASSIST_KEY, assistFromHeld, type KeyInput } from './key-map';
import { KeyboardAgent } from './keyboard-agent';

// Assist call input (FUN-DESIGN 2.31b, WP assist-input-binding): G and a right-stick flick, live only in an Arcade match with yAssist.

const view = {} as ObservationView;
const key = (type: KeyInput['type'], code: string): KeyInput => ({ type, code, shiftKey: false, ctrlKey: false, repeat: false });
const padWith = (x: number, y: number): PadSnapshot => ({
  connected: true, axes: [0, 0, x, y], buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
});
const agent = (assist: boolean | undefined, gp?: () => PadSnapshot | null): KeyboardAgent =>
  new KeyboardAgent({ capturable: () => true, arcade: true, cheatsEnabled: false, ...(assist === undefined ? {} : { assist }), ...(gp ? { gamepad: gp } : {}) });

describe('assist call input', () => {
  it('G is free: no default binding claims it', () => {
    expect(actionForCode(DEFAULT_BINDINGS, 'KeyG')).toBeUndefined();
    expect(assistFromHeld(DEFAULT_BINDINGS, new Set([ASSIST_KEY]), true)).toBe(Cmd.assist);
  });
  it('the key maps to Cmd.assist only when the flag is on and nothing is bound to G', () => {
    const a = agent(true);
    a.handle(key('down', 'KeyG'));
    expect(a.observe(view) & Cmd.assist).toBe(Cmd.assist);
    expect(assistFromHeld(DEFAULT_BINDINGS, new Set(['KeyG']), false)).toBe(0);
    expect(assistFromHeld({ ...DEFAULT_BINDINGS, guard: ['KeyG'] }, new Set(['KeyG']), true)).toBe(0);
  });
  it('nothing maps when the flag is off or absent', () => {
    for (const flag of [false, undefined]) {
      const a = agent(flag, () => padWith(1, 0));
      a.handle(key('down', 'KeyG'));
      a.pollPad();
      expect(a.observe(view) & Cmd.assist).toBe(0);
    }
  });
  it('a right-stick flick sends it once, a held stick not again, and re-arms', () => {
    let x = 0;
    const a = agent(true, () => padWith(x, 0));
    expect(a.observe(view) & Cmd.assist).toBe(0);
    x = 0.9;
    a.pollPad();
    expect(a.observe(view) & Cmd.assist).toBe(Cmd.assist);
    expect(a.observe(view) & Cmd.assist).toBe(0);
    x = 0;
    a.pollPad();
    x = -0.9;
    expect(a.observe(view) & Cmd.assist).toBe(Cmd.assist);
  });
  it('existing bindings are unchanged with assist on', () => {
    const a = agent(true);
    a.handle(key('down', 'KeyX'));
    expect(a.observe(view)).toBe(Cmd.super);
  });
});
