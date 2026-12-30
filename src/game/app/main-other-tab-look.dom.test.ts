// @vitest-environment happy-dom
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { DISPLAY_SCALE, newEmptyState, type SaveV2 } from '@core/menu-index';
import { getPrefs } from '../platform/a11y/prefs';
import { SAVE_KEY } from '../platform/storage/save-store';

vi.mock('@ui/router', async (orig) => ({ ...(await orig<typeof import('@ui/router')>()), startRouter: vi.fn() }));
vi.mock('@ui/tester/install', () => ({ installTesterUi: vi.fn(), requestOpenTesterPanel: vi.fn() }));
vi.mock('../platform/test-hook', () => ({ installTestHook: vi.fn() }));

/** What another tab's Save does: the stored save changes, then this tab gets the storage event. */
function otherTabStores(text: string): void {
  localStorage.setItem(SAVE_KEY, text);
  window.dispatchEvent(new StorageEvent('storage', { key: SAVE_KEY, newValue: text }));
}
const save = (over: Partial<SaveV2>): string => JSON.stringify({ ...newEmptyState(), savedAt: 1, ...over });
const root = document.documentElement;
const fraction = (): string => root.style.getPropertyValue('--canvas-fraction');

describe("a second tab's Display Size, Reduce motion and High contrast", () => {
  beforeAll(async () => {
    localStorage.setItem(SAVE_KEY, save({ displaySettings: DISPLAY_SCALE.Largest }));
    document.body.innerHTML = '<div id="app"></div>';
    await import('./main');
  });

  it('takes effect on the open page without a reload', () => {
    expect(fraction()).toBe('1');
    otherTabStores(save({ displaySettings: DISPLAY_SCALE.Smallest, reduceMotion: true, highContrast: true }));
    expect(fraction()).toBe(String(DISPLAY_SCALE.Smallest / DISPLAY_SCALE.Largest));
    expect(root.style.getPropertyValue('--ui-scale')).toBe(String(DISPLAY_SCALE.Smallest));
    expect(getPrefs()).toEqual({ reduceMotion: true, highContrast: true });
  });

  it('a damaged size or save written there leaves a usable size', () => {
    for (const text of [save({ displaySettings: 9999 }), '{"displaySettings":"huge"', 'null']) {
      otherTabStores(text);
      expect(Number(fraction()), text).toBeGreaterThan(0);
      expect(Number(fraction()), text).toBeLessThanOrEqual(1);
      expect(Number(root.style.getPropertyValue('--ui-scale')), text).toBeLessThanOrEqual(DISPLAY_SCALE.Largest);
    }
  });
});
