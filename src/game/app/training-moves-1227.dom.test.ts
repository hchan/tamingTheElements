// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Cmd, createMatch, createRenderView, MAGIC_SPELLS, MagicSpell, SimEventKind, step, type Command } from '@core/index';
import { DEFAULT_PICK } from './arcade-pick';
import { openArenaTraining } from './training-arena-testkit';
import { LastCastTracker } from './training-frame-data';
import { trainingLaunch } from './training-setup';

vi.mock('phaser', () => {
  // Stub only what the Arena and its modules touch at import time.
  function Scene(): void {}
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: {}, Events: {}, Scenes: { Events: {} }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});

const open: Awaited<ReturnType<typeof openArenaTraining>>[] = [];
afterEach(() => {
  for (const t of open.splice(0)) t.close();
  vi.useRealTimers();
});

/** Records a dummy clip while `press` runs, and returns the clip handed to the live dummy. */
async function recordClip(press: (page: HTMLElement) => void): Promise<readonly Command[]> {
  vi.useFakeTimers();
  const t = await openArenaTraining();
  open.push(t);
  t.click('clipRecord');
  press(t.page.root);
  t.play(5);
  const clip = t.stopClip();
  expect(clip).toHaveLength(5);
  return clip;
}

const tab = (target: Element, init: KeyboardEventInit = {}): void => {
  target.dispatchEvent(new KeyboardEvent('keydown', { code: 'Tab', key: 'Tab', bubbles: true, ...init }));
};

describe('training dummy clip and the Tab run key', () => {
  it('records Run for the Tab press that runs in the fight', async () => {
    const clip = await recordClip(() => { tab(document.body); });
    expect(clip.every((c) => (c & Cmd.run) !== 0)).toBe(true);
  });

  it('records no Run for a Tab that only moves focus (on a button, or with Shift)', async () => {
    const onButton = await recordClip((root) => { tab(root.querySelector('button') as Element); });
    expect(onButton.some((c) => (c & Cmd.run) !== 0)).toBe(false);
    const shifted = await recordClip(() => { tab(document.body, { shiftKey: true }); });
    expect(shifted.some((c) => (c & Cmd.run) !== 0)).toBe(false);
  });

  it('stops recording Run once Tab is let go', async () => {
    const clip = await recordClip(() => {
      tab(document.body);
      document.body.dispatchEvent(new KeyboardEvent('keyup', { code: 'Tab', key: 'Tab', bubbles: true }));
    });
    // A tap shorter than a tick still reaches the fight on one tick, so the clip has it on that one only.
    expect(clip.map((c) => (c & Cmd.run) !== 0)).toEqual([true, false, false, false, false]);
  });
});

describe('training Cleanse readout', () => {
  it('names a Cleanse as the last move, with the wait the real sim enforces', () => {
    const world = createMatch(trainingLaunch(DEFAULT_PICK, 7, { onResult: () => undefined }).setup);
    // Past the intro, and long enough for magic to refill: two Cleanses need two orbs.
    for (let t = 0; t < 1200; t++) step(world, [0, 0]);
    const view = createRenderView(world);
    const casts = new LastCastTracker();
    casts.poll(view);
    const castTicks: number[] = [];
    let seen: ReturnType<LastCastTracker['poll']>;
    for (let t = 0; t < 400 && castTicks.length < 2; t++) {
      const events = step(world, [t % 2 === 0 ? Cmd.cleanse : 0, 0]);
      if (events.some((e) => e.kind === SimEventKind.cleanse)) castTicks.push(t);
      seen = casts.poll(view) ?? seen;
    }
    const lock = MAGIC_SPELLS[MagicSpell.Cleanse].lockTicks;
    expect((castTicks[1] ?? 0) - (castTicks[0] ?? 0)).toBe(lock);
    expect(seen).toEqual({ label: 'Cleanse', team: 0, startup: 0, active: 1, recovery: lock - 1, startupKnown: true });
  });
});
