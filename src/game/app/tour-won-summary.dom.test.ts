// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { FIRST_RUN_KEY } from './first-run-hint';
import { ARCADE_RACES } from './arcade-pick';
import { TOUR_KEY } from './tour-store';
import { serializeRun, startRun, type TourRun } from './tour-model';
import { tourScreen } from './tour';
import { TOUR_AGAIN_ID, TOUR_ENDING_ID } from '@ui/screens/tour';

// Mirrors tests/e2e/tour-win.spec.ts: the victory screen of a saved won run (tour.ts showRun, status 'won').
const [A, B, C] = ARCADE_RACES;
if (!A || !B || !C) throw new Error('need three arcade races');

const won: TourRun = { ...startRun([A, B, C], 7), stage: 8, continues: 1, status: 'won' };
const rigs: Array<{ unmount: () => void }> = [];

function mountWon(): { host: HTMLElement; data: Map<string, string> } {
  const host = document.createElement('div');
  document.body.append(host);
  const data = new Map<string, string>([[TOUR_KEY, serializeRun(won)]]);
  const screen = tourScreen({
    flags: { ...DEFAULT_UI_FLAGS, forceNoWebgl: true },
    navigate: () => undefined,
    storage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) },
    randomSeed: () => 99,
  });
  screen.mount(host);
  rigs.push(screen);
  return { host, data };
}

beforeEach(() => {
  localStorage.removeItem(FIRST_RUN_KEY);
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  );
});
afterEach(() => {
  for (const s of rigs.splice(0)) s.unmount();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('won tour summary', () => {
  it('shows stages cleared and continues used', () => {
    const text = mountWon().host.querySelector(`#${TOUR_ENDING_ID}`)?.textContent ?? '';
    expect(text).toContain('Stages cleared: 9 of 9');
    expect(text).toContain('Continues used: 2 of 3');
  });

  it('Main Menu links to #main', () => {
    const menu = [...mountWon().host.querySelectorAll<HTMLAnchorElement>(`#${TOUR_ENDING_ID} a`)].find((a) => a.textContent === 'Main Menu');
    expect(menu?.getAttribute('href')).toBe('#main');
  });

  it('Play again is focused, clears the saved run and shows the picker', () => {
    const { host, data } = mountWon();
    const again = host.querySelector<HTMLElement>(`#${TOUR_AGAIN_ID}`);
    expect(again).not.toBeNull();
    expect(document.activeElement).toBe(again);
    again?.click();
    expect(data.has(TOUR_KEY)).toBe(false);
    expect(host.querySelector('#tourPick')).not.toBeNull();
    expect(host.querySelector(`#${TOUR_ENDING_ID}`)).toBeNull();
  });
});
