import { afterEach, describe, expect, it, vi } from 'vitest';
import { notify, resetNotices, withdraw } from '../platform/storage/notices';
import { mountNoticeBanner } from './notice-banner';

afterEach(() => {
  resetNotices();
  document.body.innerHTML = '';
});

function mount(): { off: () => void; dismiss: HTMLButtonElement; h1: HTMLHeadingElement; other: HTMLButtonElement } {
  const h1 = document.createElement('h1');
  h1.textContent = 'Screen';
  const other = document.createElement('button');
  document.body.append(h1, other);
  const off = mountNoticeBanner(document);
  notify('Save recovered');
  const dismiss = document.querySelector<HTMLButtonElement>('#storeNotice button');
  if (!dismiss) throw new Error('banner not mounted');
  return { off, dismiss, h1, other };
}

describe('notice banner dismiss focus', () => {
  it('labels the Dismiss button', () => {
    const { off, dismiss } = mount();
    expect(dismiss.getAttribute('aria-label')).toBe('Dismiss notice');
    off();
  });

  it('moves focus to the heading when Dismiss had focus', () => {
    const { off, dismiss, h1 } = mount();
    dismiss.focus();
    expect(document.activeElement).toBe(dismiss);
    dismiss.click();
    expect(document.querySelector<HTMLElement>('#storeNotice')?.hidden).toBe(true);
    expect(document.activeElement).toBe(h1);
    off();
  });

  it('leaves focus alone when Dismiss did not have it', () => {
    const { off, dismiss, h1, other } = mount();
    other.focus();
    dismiss.click();
    expect(document.activeElement).toBe(other);
    expect(document.activeElement).not.toBe(h1);
    off();
  });
});

const banner = (): HTMLElement => {
  const b = document.querySelector<HTMLElement>('#storeNotice');
  if (!b) throw new Error('banner not mounted');
  return b;
};
const published = (): string => document.documentElement.style.getPropertyValue('--notice-h');

describe('more than one notice', () => {
  it('shows every notice on its own line, once each, until Dismiss', () => {
    const { off, dismiss } = mount();
    notify('Changed in another tab');
    notify('Save recovered');
    expect(banner().querySelector('span')?.textContent).toBe('Save recovered\nChanged in another tab');
    dismiss.click();
    notify('Save recovered');
    expect(banner().querySelector('span')?.textContent).toBe('Save recovered');
    off();
  });
});

describe('room for the banner', () => {
  it('publishes its height while it shows, and takes it back on Dismiss and unmount', () => {
    const { off, dismiss } = mount();
    let height = 30.4;
    banner().getBoundingClientRect = () => ({ height }) as DOMRect;
    notify('Changed in another tab');
    expect(published()).toBe('31px');
    height = 52;
    notify('A third notice');
    expect(published()).toBe('52px');
    dismiss.click();
    expect(published()).toBe('');
    notify('Save recovered');
    off();
    expect(published()).toBe('');
  });
});

describe('Dismiss by keyboard over a game screen', () => {
  it.each(['Enter', ' '])('keeps %j from the window key listeners', (key) => {
    const { off, dismiss, other } = mount();
    const seen: string[] = [];
    const onKey = (e: KeyboardEvent): void => {
      seen.push(e.key);
    };
    window.addEventListener('keydown', onKey);
    dismiss.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    dismiss.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    other.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    window.removeEventListener('keydown', onKey);
    expect(seen).toEqual(['Tab', key]);
    off();
  });
});

describe('a notice that asks for a reload', () => {
  const reloadOf = (): HTMLButtonElement | undefined => [...document.querySelectorAll<HTMLButtonElement>('#storeNotice button')].find((b) => b.textContent === 'Reload page');

  it('brings a Reload button, which Dismiss takes away again', () => {
    const reload = vi.fn();
    const off = mountNoticeBanner(document, reload);
    notify('Save recovered');
    expect(reloadOf()).toBeUndefined();
    notify('Versus could not load. Reload the page.');
    notify('Guide could not load. Reload the page.');
    expect(document.querySelectorAll('#storeNotice button')).toHaveLength(2);
    reloadOf()?.click();
    expect(reload).toHaveBeenCalledTimes(1);
    document.querySelector<HTMLButtonElement>('#storeNotice [aria-label="Dismiss notice"]')?.click();
    expect(reloadOf()).toBeUndefined();
    notify('Save recovered');
    expect(reloadOf()).toBeUndefined();
    off();
  });

  it('keeps Enter on Reload away from the window key listeners', () => {
    const off = mountNoticeBanner(document, vi.fn());
    notify('Versus could not load. Reload the page.');
    const seen = vi.fn();
    window.addEventListener('keydown', seen);
    reloadOf()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    window.removeEventListener('keydown', seen);
    expect(reloadOf()).toBeDefined();
    expect(seen).not.toHaveBeenCalled();
    off();
  });

  it('says the connection is down while the browser is offline', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    const off = mountNoticeBanner(document, vi.fn());
    notify('Versus could not load. Reload the page.');
    expect(document.querySelector('#storeNotice span')?.textContent).toBe('Versus could not load. Your connection is down. Reload the page when it is back.');
    off();
    vi.restoreAllMocks();
  });
});

describe('a notice raised offline, once the connection returns', () => {
  it('stops saying the connection is down and keeps Reload', () => {
    const online = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    const reload = vi.fn();
    const off = mountNoticeBanner(document, reload);
    notify('Versus could not load. Reload the page.');
    online.mockReturnValue(true);
    window.dispatchEvent(new Event('online'));
    expect(banner().querySelector('span')?.textContent).toBe('Versus could not load. Reload the page.');
    [...banner().querySelectorAll('button')].find((b) => b.textContent === 'Reload page')?.click();
    expect(reload).toHaveBeenCalledTimes(1);
    off();
    vi.restoreAllMocks();
  });

  it('stays hidden after Dismiss', () => {
    const online = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    const off = mountNoticeBanner(document, vi.fn());
    notify('Versus could not load. Reload the page.');
    banner().querySelector<HTMLButtonElement>('[aria-label="Dismiss notice"]')?.click();
    online.mockReturnValue(true);
    window.dispatchEvent(new Event('online'));
    expect(banner().hidden).toBe(true);
    expect(banner().querySelector('span')?.textContent).toBe('');
    off();
    vi.restoreAllMocks();
  });
});

describe('a notice that is no longer true', () => {
  it('leaves the other lines, and hides the banner with the last one', () => {
    const { off } = mount();
    notify('Your save could not be read.');
    withdraw('Your save could not be read.');
    const box = document.querySelector<HTMLElement>('#storeNotice');
    expect(box?.querySelector('span')?.textContent).toBe('Save recovered');
    expect(box?.hidden).toBe(false);
    withdraw('Save recovered');
    expect(box?.hidden).toBe(true);
    withdraw('never said');
    expect(box?.hidden).toBe(true);
    off();
  });

  it('is not shown later when it was taken back before the banner was mounted', () => {
    notify('Your save could not be read.');
    withdraw('Your save could not be read.');
    const off = mountNoticeBanner(document);
    expect(document.querySelector<HTMLElement>('#storeNotice')?.hidden).toBe(true);
    off();
  });
});

describe('what the banner says again, takes back or keeps', () => {
  const line = (): HTMLElement | null => banner().querySelector('span');
  const reloadOf = (): HTMLButtonElement | undefined => [...banner().querySelectorAll('button')].find((b) => b.textContent === 'Reload page');

  it('leaves the words and a focused Reload button alone when a notice repeats', () => {
    const off = mountNoticeBanner(document, vi.fn());
    notify('Versus could not load. Reload the page.');
    const words = line()?.firstChild;
    reloadOf()?.focus();
    notify('Versus could not load. Reload the page.');
    expect(line()?.firstChild).toBe(words);
    expect(document.activeElement).toBe(reloadOf());
    off();
  });

  it('takes the Reload button away with the last notice that asked for it', () => {
    const off = mountNoticeBanner(document, vi.fn());
    notify('Save recovered');
    notify('Versus could not load. Reload the page.');
    withdraw('Versus could not load. Reload the page.');
    expect(line()?.textContent).toBe('Save recovered');
    expect(reloadOf()).toBeUndefined();
    off();
  });

  it('takes back a notice that went up while the browser was offline, once it is online again', () => {
    const online = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    const off = mountNoticeBanner(document, vi.fn());
    notify('Versus could not load. Reload the page.');
    online.mockReturnValue(true);
    withdraw('Versus could not load. Reload the page.');
    expect(banner().hidden).toBe(true);
    off();
    vi.restoreAllMocks();
  });
});
