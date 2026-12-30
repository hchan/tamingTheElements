// @vitest-environment happy-dom
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { getPrefs, setSavedPrefs } from '../../game/platform/a11y/prefs';
import { fakeStore, useSettingsHarness } from './settings-kit';

// The operating system setting changes while Settings is open: the checkboxes still show what was there, and Save must not
// turn that stale picture into a choice of the player's own.
const os = { motion: false, contrast: false };
const realMatchMedia = window.matchMedia.bind(window);
window.matchMedia = ((q: string) => ({
  matches: q.includes('prefers-reduced-motion') ? os.motion : q.includes('prefers-contrast') ? os.contrast : false,
})) as unknown as typeof window.matchMedia;

const h = useSettingsHarness();
afterAll(() => {
  window.matchMedia = realMatchMedia;
});
afterEach(() => {
  os.motion = os.contrast = false;
  setSavedPrefs({});
});

describe('Save after the system setting changed under an open Settings screen', () => {
  it('stores no choice for a box the player did not touch', async () => {
    const store = fakeStore();
    await h.mountWith(store);
    os.motion = os.contrast = true;
    await h.submit();
    expect(store.saved[0]).toBeDefined();
    expect(store.saved[0]?.reduceMotion).toBeUndefined();
    expect(store.saved[0]?.highContrast).toBeUndefined();
    expect(getPrefs()).toEqual({ reduceMotion: true, highContrast: true });
  });

  it('still stores a box the player did change', async () => {
    const store = fakeStore();
    await h.mountWith(store);
    (h.root.querySelector('input[name=reduceMotion]') as HTMLInputElement).click();
    await h.submit();
    expect(store.saved[0]?.reduceMotion).toBe(true);
    expect(store.saved[0]?.highContrast).toBeUndefined();
  });
});

