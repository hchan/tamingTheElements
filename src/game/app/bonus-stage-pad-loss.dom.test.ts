// @vitest-environment happy-dom
/** The player's pad comes unplugged (or runs flat) in a Bonus Stage: it pauses, as a fight does, so the time waits. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { noteDevice, resetPadUsed } from '../platform/input/pad-used';
import { bonusStagePause, type BonusStagePause } from './bonus-stage-pause';

let pause: BonusStagePause | undefined;
let pads: ({ index: number; connected: boolean; axes: number[]; buttons: never[] } | null)[] = [];

const pad = (index: number) => ({ index, connected: true, axes: [0, 0], buttons: [] as never[] });

function unplug(index: number): void {
  pads = pads.map((p) => (p?.index === index ? null : p));
  const e = new Event('gamepaddisconnected');
  Object.defineProperty(e, 'gamepad', { value: { index } });
  window.dispatchEvent(e);
}

function open(): BonusStagePause {
  const p = bonusStagePause(() => undefined);
  p.pollPad();
  return p;
}

beforeEach(() => {
  resetPadUsed();
  pads = [pad(0), pad(1)];
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => pads });
});
afterEach(() => {
  pause?.destroy();
  pause = undefined;
  document.body.replaceChildren();
  resetPadUsed();
});

describe('a pad unplugged in a Bonus Stage', () => {
  it('pauses when it is the one the player is playing on, and only once', () => {
    noteDevice('pad');
    pause = open();
    unplug(0);
    expect(pause.paused).toBe(true);
    pause.pollPad();
    expect(pause.paused).toBe(true);
    expect(document.querySelectorAll('#pauseOverlay')).toHaveLength(1);
  });

  it('plays on when a spare pad goes, or the player is on the keyboard', () => {
    noteDevice('pad');
    pause = open();
    unplug(1);
    expect(pause.paused).toBe(false);
    noteDevice('keys');
    unplug(0);
    expect(pause.paused).toBe(false);
  });

  it.each([['pad', true], ['keys', false]] as const)('takes no press from a second pad whose pause button is stuck down (last played with %s)', (device, paused) => {
    const START = 9;
    const stuck = { ...pad(1), buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === START, value: i === START ? 1 : 0 })) };
    pads = [pad(0), stuck as unknown as ReturnType<typeof pad>];
    noteDevice(device);
    pause = open();
    unplug(0);
    pause.pollPad();
    pause.pollPad();
    expect(pause.paused).toBe(paused);
  });

  it('says nothing once the stage is over', () => {
    noteDevice('pad');
    const over = open();
    over.destroy();
    unplug(0);
    expect(over.paused).toBe(false);
  });
});
