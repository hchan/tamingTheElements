// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOUCH_LAYOUT_KEY, readTouchLayout } from '../../game/platform/a11y/touch-layout';
import { fakeStore, useSettingsHarness } from './settings-kit';

const h = useSettingsHarness();
const pick = (name: string, value: string): void => {
  const radio = h.radios(name).find((r) => r.value === value) as HTMLInputElement;
  radio.checked = true;
};

// A touch laptop: the On-screen buttons choices are only drawn where there is a touch screen.
beforeEach(() => {
  window.matchMedia = ((query: string) => ({ matches: query.includes('coarse') })) as unknown as typeof window.matchMedia;
});
afterEach(() => { vi.restoreAllMocks(); });

describe('On-screen buttons and Save', () => {
  it('keeps what a second tab chose when this tab did not touch it', async () => {
    await h.mountWith(fakeStore());
    localStorage.setItem(TOUCH_LAYOUT_KEY, JSON.stringify({ size: 'large', side: 'left', haptics: false }));
    pick('touchSize', 'compact');
    await h.submit();
    expect(readTouchLayout()).toEqual({ size: 'compact', side: 'left', haptics: false });
  });

  it('holds the choice for the page when storage is full, and a later Save does not undo it', async () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    await h.mountWith(fakeStore());
    pick('touchSide', 'left');
    await h.submit();
    h.unmount();
    await h.mountWith(fakeStore());
    expect(h.checked('touchSide')).toBe('left');
    await h.submit();
    expect(document.documentElement.dataset['touchSide']).toBe('left');
  });
});
