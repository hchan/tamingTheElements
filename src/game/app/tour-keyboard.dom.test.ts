// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { ARCADE_RACES } from './arcade-pick';
import { tourScreen } from './tour';
import { serializeRun, startRun } from './tour-model';
import { TOUR_KEY } from './tour-store';

const [A, B, C] = ARCADE_RACES;
if (!A || !B || !C) throw new Error('need three arcade races');

const NOW = Date.UTC(2026, 11, 16, 12, 0, 0);
const RUN = serializeRun(startRun([A, B, C], 7));

function memory(): { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void; removeItem: (k: string) => void } {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

const rigs: Array<{ unmount: () => void }> = [];
afterEach(() => {
  for (const s of rigs.splice(0)) s.unmount();
  document.body.replaceChildren();
});

/** The Tour screen on a run in progress, without WebGL, so a challenge fight ends on the error screen. */
function mountOnChallenges(): { navigate: ReturnType<typeof vi.fn> } {
  const host = document.createElement('div');
  document.body.append(host);
  const storage = memory();
  storage.setItem(TOUR_KEY, RUN);
  const navigate = vi.fn();
  const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS, forceNoWebgl: true }, navigate, storage, randomSeed: () => 7, now: () => NOW, dailyStore: memory() });
  screen.mount(host);
  rigs.push(screen);
  byId('tourChallenges').click();
  return { navigate };
}

function byId(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) throw new Error(`missing #${id}`);
  return found;
}

const escape = (repeat = false): void => {
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, repeat }));
};

it('Escape on the Challenges card goes back one card, as its Back button does', () => {
  const { navigate } = mountOnChallenges();
  escape();
  expect(navigate).not.toHaveBeenCalled();
  expect(document.getElementById('tourChallengesCard')).toBeNull();
  expect(document.getElementById('tourResumeRun')).not.toBeNull();
  expect(document.activeElement).not.toBe(document.body);
  // The next press leaves the card underneath for the main menu.
  escape();
  expect(navigate).toHaveBeenCalledExactlyOnceWith('main');
});

it('a held Escape goes back one card and no further', () => {
  const { navigate } = mountOnChallenges();
  escape();
  escape(true);
  escape(true);
  expect(navigate).not.toHaveBeenCalled();
});

it('Escape leaves a challenge fight that could not start, as its Back to menu link does', () => {
  const { navigate } = mountOnChallenges();
  byId('tourDaily').click();
  expect(document.querySelector('#battle > [role="alert"]')).not.toBeNull();
  escape();
  expect(navigate).toHaveBeenCalledExactlyOnceWith('main');
});
