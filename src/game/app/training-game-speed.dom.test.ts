// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { battleSpeed, FixedStepDriver } from '../loop/fixed-step-driver';
import { GAME_SPEED_KEY } from '../platform/game-speed-setting';
import { openArenaTraining } from './training-arena-testkit';

/**
 * The Settings game speed runs the Training fight faster (the Arena's fixed-step driver), so the recorder and the input
 * history, which take one command per fight tick, must count faster with it.
 */
vi.mock('phaser', () => {
  // Stub only what the Arena and its modules touch at import time.
  function Scene(): void {}
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: {}, Events: {}, Scenes: { Events: {} }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});

let training: Awaited<ReturnType<typeof openArenaTraining>> | undefined;

afterEach(() => {
  training?.close();
  training = undefined;
  localStorage.clear();
  vi.useRealTimers();
});

describe('training at the chosen game speed', () => {
  // One second of real time is this many sim ticks of the fight (Fast's half tick is carried to the next one).
  it.each([['normal', 50], ['fast', 62], ['turbo', 75]] as const)('at %s, a second of holding a key is %i ticks', async (speed, ticks) => {
    vi.useFakeTimers();
    localStorage.setItem(GAME_SPEED_KEY, speed);
    const t = await openArenaTraining();
    training = t;
    const driver = new FixedStepDriver({ tick: () => { t.play(1, 0); }, now: () => 0, speed: battleSpeed({ online: false, replay: false }) });
    t.click('clipRecord');
    document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', bubbles: true }));
    for (let frame = 1; frame <= 50; frame++) driver.frame(frame * 20);
    expect(t.stopClip()).toHaveLength(ticks);
    expect(t.page.root.querySelector('[data-row=clipStatus]')?.textContent).toContain(`Dummy clip: ${String(ticks)}f`);
    expect(t.page.root.querySelector('#inputList1 .inputTicks')?.textContent).toBe(`×${String(ticks)}`);
  });
});
