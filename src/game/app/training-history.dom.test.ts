// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TICK_MS } from '@core/menu-index';
import { INPUT_DISPLAY_ID } from './input-display';
import { createTrainingPage } from './training';

const key = (type: 'keydown' | 'keyup', code: string): void => {
  document.dispatchEvent(new KeyboardEvent(type, { code }));
};

describe('training page input history', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('shows the recent commands you held, newest first, sampled at 50 Hz', () => {
    vi.useFakeTimers();
    const page = createTrainingPage(document, () => ({ run: () => undefined, stop: () => undefined }));
    const list = page.root.querySelector('#inputList1') as HTMLElement;
    vi.advanceTimersByTime(3 * TICK_MS);
    key('keydown', 'KeyD');
    vi.advanceTimersByTime(2 * TICK_MS);
    key('keyup', 'KeyD');
    vi.advanceTimersByTime(TICK_MS);
    const runs = [...list.querySelectorAll('li')];
    expect(runs[0]?.dataset['cmd']).toBe('0');
    expect(runs[1]?.querySelector('.inputKeys')?.textContent).toBe('→');
    expect(runs[1]?.querySelector('.inputTicks')?.textContent).toBe('×2');
    page.dispose();
    const before = list.dataset['key'];
    vi.advanceTimersByTime(100);
    expect(list.dataset['key']).toBe(before);
  });

  it('hides and shows the history from the panel toggle', () => {
    const page = createTrainingPage(document, () => ({ run: () => undefined, stop: () => undefined }));
    const chips = page.root.querySelector(`#${INPUT_DISPLAY_ID}`) as HTMLElement;
    // The panel re-renders its buttons on every press, so look the row up each time.
    const btn = (): HTMLElement => page.root.querySelector('[data-row=showInputs]') as HTMLElement;
    expect(chips.hidden).toBe(false);
    btn().click();
    expect(chips.hidden).toBe(true);
    expect(btn().textContent).toBe('Input display: Off');
    btn().click();
    expect(chips.hidden).toBe(false);
    page.dispose();
  });

  it('shows a numpad motion line and hides it with the Inputs toggle', () => {
    vi.useFakeTimers();
    const page = createTrainingPage(document, () => ({ run: () => undefined, stop: () => undefined }));
    const line = page.root.querySelector('.trainingMotion') as HTMLElement;
    for (const codes of [['KeyS'], ['KeyS', 'KeyD'], ['KeyD']]) {
      for (const c of ['KeyS', 'KeyD']) key('keyup', c);
      for (const c of codes) key('keydown', c);
      vi.advanceTimersByTime(2 * TICK_MS);
    }
    expect(line.textContent).toBe('Motion: 2 3 6');
    (page.root.querySelector('[data-row=showInputs]') as HTMLElement).click();
    expect(line.hidden).toBe(true);
    page.dispose();
  });
});
