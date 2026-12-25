import { afterEach, describe, expect, it } from 'vitest';
import { notify, resetNotices } from '../platform/storage/notices';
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
