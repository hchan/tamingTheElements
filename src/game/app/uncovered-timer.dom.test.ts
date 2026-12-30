import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { uncoveredTimer } from './uncovered-timer';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

function cover(): HTMLElement {
  const notice = document.createElement('div');
  notice.setAttribute('data-pad-cover', '');
  document.body.append(notice);
  return notice;
}

describe('uncoveredTimer', () => {
  it('fires once after the reading time', () => {
    const fn = vi.fn();
    uncoveredTimer(fn, 1000);
    vi.advanceTimersByTime(999);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5000);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('stands still under a notice and gives the full time again once it goes', () => {
    const fn = vi.fn();
    uncoveredTimer(fn, 1000);
    vi.advanceTimersByTime(600);
    const notice = cover();
    vi.advanceTimersByTime(5000);
    expect(fn).not.toHaveBeenCalled();
    notice.remove();
    vi.advanceTimersByTime(999);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('does not count a hint raised under a notice until the notice goes', () => {
    const notice = cover();
    const fn = vi.fn();
    uncoveredTimer(fn, 1000);
    vi.advanceTimersByTime(5000);
    expect(fn).not.toHaveBeenCalled();
    notice.remove();
    vi.advanceTimersByTime(1200);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('never fires once cancelled', () => {
    const fn = vi.fn();
    const cancel = uncoveredTimer(fn, 1000);
    vi.advanceTimersByTime(500);
    cancel();
    vi.advanceTimersByTime(5000);
    expect(fn).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
