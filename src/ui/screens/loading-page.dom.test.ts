// @vitest-environment happy-dom
// A page whose code is slow to arrive says so and lets the player go back.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOADING_PAGE_DELAY_MS, loadingPage } from './loading-page';

describe('loadingPage', () => {
  let host: HTMLElement;
  let stop: () => void;
  const escape = (init: KeyboardEventInit = {}): void => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...init }));
  };
  beforeEach(() => {
    vi.useFakeTimers();
    location.hash = '#versus';
    host = document.createElement('div');
    document.body.append(host);
    stop = loadingPage(host, '#help');
  });
  afterEach(() => {
    stop();
    document.body.replaceChildren();
    vi.useRealTimers();
  });

  it('stays quiet for a quick load, then says Loading... with a focused heading and a Back link', () => {
    vi.advanceTimersByTime(LOADING_PAGE_DELAY_MS - 1);
    expect(host.childNodes).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(host.querySelector('h1')?.textContent).toBe('Loading...');
    expect(document.activeElement).toBe(host.querySelector('h1'));
    expect(host.querySelector('a')?.getAttribute('href')).toBe('#help');
  });

  it('Escape goes back, even before the message shows; a held or handled Escape does not', () => {
    escape({ repeat: true });
    expect(location.hash).toBe('#versus');
    const handled = (e: Event): void => { e.preventDefault(); };
    document.body.addEventListener('keydown', handled);
    escape();
    expect(location.hash).toBe('#versus');
    document.body.removeEventListener('keydown', handled);
    escape();
    expect(location.hash).toBe('#help');
  });

  it('takes everything away again, and nothing appears or listens afterwards', () => {
    stop();
    vi.advanceTimersByTime(60_000);
    expect(host.childNodes).toHaveLength(0);
    escape();
    expect(location.hash).toBe('#versus');
  });
});
