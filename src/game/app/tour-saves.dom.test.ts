// @vitest-environment happy-dom
/** A World Tour that cannot be saved or read, or that another tab changed, says so on its card. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { ARCADE_RACES } from './arcade-pick';
import { tourScreen } from './tour';
import { serializeRun, startRun } from './tour-model';
import { TOUR_NOTE_ID, TOUR_NOT_SAVED, TOUR_OTHER_TAB, TOUR_UNREADABLE } from './tour-save-note';
import { TOUR_KEY, type TourStorage } from './tour-store';

const [A, B, C] = ARCADE_RACES;
if (!A || !B || !C) throw new Error('need three arcade races');
const RUN = startRun([A, B, C], 99);

function storage(text?: string, refuse = false): TourStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  if (text !== undefined) data.set(TOUR_KEY, text);
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      if (refuse) throw new DOMException('full', 'QuotaExceededError');
      data.set(k, v);
    },
    removeItem: (k) => void data.delete(k),
  };
}

const mounted: { unmount: () => void }[] = [];
beforeEach(() => {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  );
});
afterEach(() => {
  for (const s of mounted.splice(0)) s.unmount();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

function mount(s: TourStorage | undefined): { unmount: () => void } {
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS, forceNoWebgl: true }, navigate: vi.fn(), storage: s, randomSeed: () => 99 });
  screen.mount(host);
  mounted.push(screen);
  return screen;
}

const note = (): string | undefined => document.getElementById(TOUR_NOTE_ID)?.textContent ?? undefined;
const pickTeam = (): void => {
  for (const [i, hero] of [A, B, C].entries()) (document.getElementById(`arcadeHero${String(i + 1)}`) as HTMLSelectElement).value = hero;
  document.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
};
const otherTab = (key: string): void => {
  window.dispatchEvent(new StorageEvent('storage', { key }));
};

describe('World Tour save problems', () => {
  it('says nothing when the run saves and reads', () => {
    const s = storage();
    mount(s);
    expect(note()).toBeUndefined();
    pickTeam();
    expect(s.data.has(TOUR_KEY)).toBe(true);
    expect(note()).toBeUndefined();
  });

  it.each([
    ['full storage', (): TourStorage => storage(undefined, true)],
    ['blocked storage', (): undefined => undefined],
  ])('says on the stage card that the run is not saved (%s)', (_name, make) => {
    mount(make());
    pickTeam();
    expect(note()).toBe(TOUR_NOT_SAVED);
  });

  it('says so when the stored run cannot be read, and keeps it until a team is picked', () => {
    const s = storage('{"v":2,"seed":1');
    mount(s);
    expect(note()).toBe(TOUR_UNREADABLE);
    expect(s.data.get(TOUR_KEY)).toBe('{"v":2,"seed":1');
    pickTeam();
    expect(note()).toBeUndefined();
  });

  it('says so for a run with a hero that no longer exists', () => {
    mount(storage(serializeRun(RUN).replace(`"${A}"`, '"gone-hero"')));
    expect(note()).toBe(TOUR_UNREADABLE);
  });

  it('replaces the unreadable note when another tab writes a run, so a pick is not invited to overwrite it', () => {
    mount(storage('junk'));
    expect(note()).toBe(TOUR_UNREADABLE);
    otherTab(TOUR_KEY);
    expect(note()).toBe(TOUR_OTHER_TAB);
    expect(document.querySelectorAll(`#${TOUR_NOTE_ID}`)).toHaveLength(1);
  });

  it('warns when another tab changes the run, only for the tour key and only while mounted', () => {
    const screen = mount(storage(serializeRun(RUN)));
    otherTab('tte.survivalBest');
    expect(note()).toBeUndefined();
    otherTab(TOUR_KEY);
    expect(note()).toBe(TOUR_OTHER_TAB);
    document.getElementById('tourResumeRun')?.click();
    expect(note()).toBe(TOUR_OTHER_TAB);
    expect(document.querySelectorAll(`#${TOUR_NOTE_ID}`)).toHaveLength(1);
    screen.unmount();
    document.body.replaceChildren();
    const card = document.createElement('div');
    document.body.append(card);
    otherTab(TOUR_KEY);
    expect(note()).toBeUndefined();
  });
});
