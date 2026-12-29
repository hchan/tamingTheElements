// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPadNav } from '@ui/pad-nav';
import { TOUR_AGAIN_ID, TOUR_ENDING_ID } from '@ui/screens/tour';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { ARCADE_RACES } from './arcade-pick';
import { serializeRun, startRun, type TourRun } from './tour-model';
import { TOUR_KEY } from './tour-store';
import { tourScreen } from './tour';

/** The victory card follows the last Bonus Stage result: a second press already on its way must not leave it. */
const [A, B, C] = ARCADE_RACES;
if (!A || !B || !C) throw new Error('need three arcade races');
const owed: TourRun = { ...startRun([A, B, C], 7), stage: 8, continues: 1, status: 'won', bonusOwed: true };

let now = 0;
const rigs: (() => void)[] = [];
beforeEach(() => {
  now = 10_000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  );
});
afterEach(() => {
  for (const off of rigs.splice(0)) off();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

function mount(run: TourRun): Map<string, string> {
  const host = document.createElement('div');
  document.body.append(host);
  const data = new Map<string, string>([[TOUR_KEY, serializeRun(run)]]);
  const screen = tourScreen({
    flags: { ...DEFAULT_UI_FLAGS, forceNoWebgl: true },
    navigate: () => undefined,
    storage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) },
    randomSeed: () => 99,
  });
  screen.mount(host);
  rigs.push(() => { screen.unmount(); });
  return data;
}

/** Plays the owed Bonus Stage through to its result card. */
function toBonusResult(): void {
  document.querySelector<HTMLElement>('#tourBonusPlay')?.click();
  for (const t of document.querySelectorAll<HTMLButtonElement>('.bonusTarget')) t.click();
  expect(document.activeElement?.id).toBe('bonusContinue');
}

/** A key press on the focused button, clicking it as a browser does unless the press was refused. */
function press(key: string, afterMs: number): void {
  now += afterMs;
  const on = document.activeElement as HTMLElement;
  if (on.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))) on.click();
}

/** A gamepad on the menus: A acts on release. */
function pad(): (afterMs: number) => void {
  let down = false;
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [{ index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down && i === 0, value: 0 })) }],
  });
  const poll = createPadNav(document);
  poll(now);
  return (afterMs) => {
    down = true;
    now += afterMs - 16;
    poll(now);
    down = false;
    now += 16;
    poll(now);
  };
}

const onVictory = (): boolean => document.getElementById(TOUR_ENDING_ID) !== null;

describe('the victory card after the last Bonus Stage', () => {
  it.each(['Enter', ' '])('stays through a quick second %j', (key) => {
    const data = mount(owed);
    toBonusResult();
    press(key, 600);
    expect(document.activeElement?.id).toBe(TOUR_AGAIN_ID);
    press(key, 120);
    press(key, 400);
    expect(onVictory()).toBe(true);
    expect(data.has(TOUR_KEY)).toBe(true);
    press(key, 600);
    expect(onVictory()).toBe(false);
  });

  it('stays through a quick second gamepad A', () => {
    const tap = pad();
    const data = mount(owed);
    toBonusResult();
    tap(600);
    expect(document.activeElement?.id).toBe(TOUR_AGAIN_ID);
    tap(120);
    tap(400);
    expect(onVictory()).toBe(true);
    expect(data.has(TOUR_KEY)).toBe(true);
    tap(600);
    expect(onVictory()).toBe(false);
  });

  it('Play Bonus Stage, focused when the stage is still owed, ignores a press already on its way', () => {
    mount(owed);
    press('Enter', 120);
    expect(onVictory()).toBe(true);
    press('Enter', 600);
    expect(document.getElementById('bonusStage')).not.toBeNull();
  });
});
