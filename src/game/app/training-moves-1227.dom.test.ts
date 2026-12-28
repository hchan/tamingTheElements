// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Cmd, createMatch, createRenderView, MAGIC_SPELLS, MagicSpell, SimEventKind, step, type Command } from '@core/index';
import { skipIntro } from '../../core/sim/systems/arcade/round-testkit';
import type { ArenaLaunch } from '../scenes/launch';
import { DEFAULT_PICK } from './arcade-pick';
import { createTrainingPage } from './training';
import type { TrainingDummy } from './training-dummy';
import { LastCastTracker } from './training-frame-data';
import { trainingLaunch } from './training-setup';

const pages: ReturnType<typeof createTrainingPage>[] = [];
afterEach(() => {
  for (const p of pages.splice(0)) p.dispose();
  vi.useRealTimers();
  document.body.replaceChildren();
});

/** Records a dummy clip while `press` runs, and returns the clip handed to the live dummy. */
async function recordClip(press: (page: HTMLElement) => void): Promise<readonly Command[]> {
  vi.useFakeTimers();
  const launches: ArenaLaunch[] = [];
  const page = createTrainingPage(document, () => ({ run: (l) => { launches.push(l); }, stop: () => undefined }), { list: () => Promise.resolve([]) });
  pages.push(page);
  document.body.append(page.root);
  await vi.waitFor(() => { expect(launches).toHaveLength(1); });
  const loadClip = vi.spyOn(launches[0]?.enemy as TrainingDummy, 'loadClip');
  const click = (row: string): void => { page.root.querySelector<HTMLButtonElement>(`[data-row=${row}]`)?.click(); };
  click('clipRecord');
  press(page.root);
  vi.advanceTimersByTime(100);
  click('clipStop');
  return loadClip.mock.lastCall?.[0] ?? [];
}

const tab = (target: Element, init: KeyboardEventInit = {}): void => {
  target.dispatchEvent(new KeyboardEvent('keydown', { code: 'Tab', key: 'Tab', bubbles: true, ...init }));
};

describe('training dummy clip and the Tab run key', () => {
  it('records Run for the Tab press that runs in the fight', async () => {
    const clip = await recordClip(() => { tab(document.body); });
    expect(clip.length).toBeGreaterThan(0);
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
    expect(clip.some((c) => (c & Cmd.run) !== 0)).toBe(false);
  });
});

describe('training Cleanse readout', () => {
  it('names a Cleanse as the last move, with the wait the real sim enforces', () => {
    const world = skipIntro(createMatch(trainingLaunch(DEFAULT_PICK, 7, { onResult: () => undefined }).setup));
    // Magic refills as the fight runs; two Cleanses need two orbs.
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
