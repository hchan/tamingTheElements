// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GAME_SPEED_KEY, type GameSpeedId } from '../platform/game-speed-setting';
import { createTrainingPage, type TrainingPage } from './training';

/**
 * The Settings game speed runs the Training fight faster (the Arena's fixed-step driver), so the recorder and the input
 * history, which count "one command per sim tick", must count faster with it.
 */
let page: TrainingPage | undefined;

const mount = (speed: GameSpeedId): TrainingPage => {
  vi.useFakeTimers();
  localStorage.setItem(GAME_SPEED_KEY, speed);
  page = createTrainingPage(document, () => ({ run: () => undefined, stop: () => undefined }));
  return page;
};
const click = (p: TrainingPage, row: string): void => { p.root.querySelector<HTMLButtonElement>(`[data-row=${row}]`)?.click(); };

afterEach(() => {
  page?.dispose();
  page = undefined;
  localStorage.clear();
  vi.useRealTimers();
});

describe('training at the chosen game speed', () => {
  // One second of real time is this many sim ticks of the fight (Fast's half tick is carried to the next one).
  it.each([['normal', 50], ['fast', 62], ['turbo', 75]] as const)('at %s, a second of holding a key is %i ticks', (speed, ticks) => {
    const p = mount(speed);
    click(p, 'clipRecord');
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
    vi.advanceTimersByTime(1000);
    click(p, 'clipStop');
    expect(p.root.querySelector('[data-row=clipStatus]')?.textContent).toContain(`Dummy clip: ${String(ticks)}f`);
    expect(p.root.querySelector('#inputList1 .inputTicks')?.textContent).toBe(`×${String(ticks)}`);
  });
});
