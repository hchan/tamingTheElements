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
