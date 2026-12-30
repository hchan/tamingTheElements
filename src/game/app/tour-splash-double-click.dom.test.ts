// @vitest-environment happy-dom
// A double-click on Fight must not dismiss the versus splash it just opened (tour-splash-double-click-1229).
import { afterEach, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { ARCADE_RACES } from './arcade-pick';
import { tourScreen } from './tour';
import { serializeRun, startRun } from './tour-model';
import { TOUR_KEY } from './tour-store';

const [A, B, C] = ARCADE_RACES;
if (!A || !B || !C) throw new Error('need three arcade races');

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

it('the second half of a double-click on Fight leaves the splash up; a later click still skips it', () => {
  vi.useFakeTimers();
  const data = new Map<string, string>([[TOUR_KEY, serializeRun(startRun([A, B, C], 5))]]);
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({
    flags: { ...DEFAULT_UI_FLAGS, forceNoWebgl: true },
    navigate: vi.fn(),
    storage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) },
    randomSeed: () => 9,
  });
  screen.mount(host);
  const click = (id: string, detail: number): void => {
    document.getElementById(id)?.dispatchEvent(new MouseEvent('click', { detail, bubbles: true, cancelable: true }));
  };
  click('tourResumeRun', 1);
  click('tourFight', 1);
  click('tourSplash', 2);
  expect(document.getElementById('tourSplash')).not.toBeNull();
  click('tourSplash', 1);
  expect(document.getElementById('tourSplash')).toBeNull();
  screen.unmount();
});
