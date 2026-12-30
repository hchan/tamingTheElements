// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { browserTourStorage } from './tour-store';
import { tourScreen } from './tour';

/**
 * A double press on a card drawn for an earlier day or season.
 * Real screen, match builder, clock reads and localStorage records; only Phaser, the arena decorations and the date are faked.
 */
const h = vi.hoisted(() => ({ launches: [] as unknown[] }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
vi.mock('./tour-preload', () => ({
  preloadBattleModules: async () => ({
    arcadeSetup: await import('./arcade-setup'),
    phaserConfig: {
      createGame: (_host: unknown, launch: unknown) => {
        h.launches.push(launch);
        return { destroy: () => undefined, events: { once: (_e: string, f: () => void) => { f(); } } };
      },
    },
  }),
}));

const rigs: Array<{ unmount: () => void }> = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  localStorage.clear();
  h.launches.length = 0;
});
afterEach(() => {
  for (const s of rigs.splice(0)) s.unmount();
  document.body.replaceChildren();
  localStorage.clear();
  vi.useRealTimers();
});

const at = (iso: string): void => { vi.setSystemTime(new Date(iso)); };
const $ = (sel: string): HTMLElement => {
  const e = document.querySelector<HTMLElement>(sel);
  if (!e) throw new Error(`${sel} missing`);
  return e;
};

function openChallenges(): void {
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate: vi.fn(), storage: browserTourStorage(), randomSeed: () => 7 });
  screen.mount(host);
  rigs.push(screen);
  $('#tourChallenges').click();
}

async function launched(count: number): Promise<ArenaLaunch> {
  await vi.waitFor(() => { expect(h.launches.length).toBe(count); });
  return h.launches[count - 1] as ArenaLaunch;
}

/** A fight that must not have started: the press only redraws the card. */
const redrawn = (): void => {
  expect(document.querySelector('#battle')).toBeNull();
  expect(h.launches).toHaveLength(0);
};

describe('a double press on a card drawn for an earlier day or season', () => {
  const cases = [
    ['#tourDaily', '2026-12-27T23:00:00Z', '2026-12-28T07:00:00Z'],
    ['#tourLadder', '2026-12-31T23:00:00Z', '2027-01-01T07:00:00Z'],
  ] as const;

  it.each(cases)('%s: a double click only redraws the card, and the next click starts', async (button, drawn, pressed) => {
    at(drawn);
    openChallenges();
    at(pressed);
    $(button).dispatchEvent(new MouseEvent('click', { detail: 1 }));
    $(button).dispatchEvent(new MouseEvent('click', { detail: 2 }));
    expect(document.querySelector('#battle')).toBeNull();
    $(button).dispatchEvent(new MouseEvent('click', { detail: 1 }));
    await launched(1);
  });

  it.each(cases)('%s: a held or mashed Enter is held back on the redrawn card', (button, drawn, pressed) => {
    at(drawn);
    openChallenges();
    at(pressed);
    $(button).click();
    const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    $(button).dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
  });
});
