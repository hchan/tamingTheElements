// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Cmd } from '@core/index';
import { openArenaTraining } from './training-arena-testkit';

/** The practice clip holds what the sim got from the player: one command per fight tick, from any input device. */
vi.mock('phaser', () => {
  // Stub only what the Arena and its modules touch at import time.
  function Scene(): void {}
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: {}, Events: {}, Scenes: { Events: {} }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});

type Training = Awaited<ReturnType<typeof openArenaTraining>>;
let training: Training | undefined;

const open = async (): Promise<Training> => {
  vi.useFakeTimers();
  training = await openArenaTraining();
  return training;
};
afterEach(() => {
  training?.close();
  training = undefined;
  vi.useRealTimers();
});

/** A standard-mapping pad with these buttons down and the left stick at `x`. */
const gamepad = (down: readonly number[], x = 0) => ({
  connected: true,
  axes: [x, 0, 0, 0],
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })),
});

const newest = (t: Training, list: string): string => t.page.root.querySelector(`${list} li`)?.getAttribute('aria-label') ?? '';
const motion = (t: Training): string => t.page.root.querySelector('.trainingMotion')?.textContent ?? '';

describe('training clip, input history and Motion line take every input device', () => {
  it('records a gamepad stick and button', async () => {
    const t = await open();
    t.click('clipRecord');
    t.pad(gamepad([0], 1));
    t.play(5);
    expect(newest(t, '#inputList1')).toBe('right, attack, 5 frames');
    expect(motion(t)).toBe('Motion: 6');
    const clip = t.stopClip();
    expect(clip).toEqual(Array(5).fill(Cmd.right | Cmd.primary));
  });

  it('records a press on the action bar, on the one tick the fight got it', async () => {
    const t = await open();
    t.click('clipRecord');
    t.play(2);
    t.press(Cmd.secondary);
    t.play(3);
    expect(t.stopClip()).toEqual([0, 0, Cmd.secondary, 0, 0]);
  });
});

describe('training clip length', () => {
  it.each([['a slow machine', 100], ['a fast one', 1]] as const)('is one entry per fight tick on %s', async (_, msPerTick) => {
    const t = await open();
    t.click('clipRecord');
    t.play(37, msPerTick);
    expect(t.stopClip()).toHaveLength(37);
    expect(t.page.root.querySelector('[data-row=clipStatus]')?.textContent).toContain('37f');
  });

  it('gains nothing while time passes with no fight tick (paused or hidden)', async () => {
    const t = await open();
    t.click('clipRecord');
    t.play(3);
    vi.advanceTimersByTime(5000);
    t.play(1);
    expect(t.stopClip()).toHaveLength(4);
    expect(newest(t, '#inputList1')).toBe('no input, 4 frames');
  });
});
