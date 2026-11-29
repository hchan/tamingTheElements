// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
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
    vi.advanceTimersByTime(60);
    key('keydown', 'KeyD');
    vi.advanceTimersByTime(40);
    key('keyup', 'KeyD');
    vi.advanceTimersByTime(20);
    const runs = [...list.querySelectorAll('li')];
    expect(runs[0]?.dataset['cmd']).toBe('0');
    expect(runs[1]?.querySelector('.inputKeys')?.textContent).toBe('→');
    expect(runs[1]?.querySelector('.inputTicks')?.textContent).toBe('×2');
    page.dispose();
    const before = list.dataset['key'];
    vi.advanceTimersByTime(100);
    expect(list.dataset['key']).toBe(before);
  });
});
