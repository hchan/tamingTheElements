// @vitest-environment happy-dom
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { getPrefs, setSavedPrefs } from '../../game/platform/a11y/prefs';
import { fakeStore, useSettingsHarness } from './settings-kit';

// The operating system setting changes while Settings is open: the checkboxes still show what was there, and Save must not
// turn that stale picture into a choice of the player's own.
const os = { motion: false, contrast: false };
const realMatchMedia = window.matchMedia.bind(window);
const listeners = new Set<() => void>();
window.matchMedia = ((q: string) => ({
  matches: q.includes('prefers-reduced-motion') ? os.motion : q.includes('prefers-contrast') ? os.contrast : false,
  addEventListener: (_type: string, f: () => void) => listeners.add(f),
  removeEventListener: (_type: string, f: () => void) => listeners.delete(f),
})) as unknown as typeof window.matchMedia;
const flip = (motion: boolean, contrast: boolean): void => {
  os.motion = motion;
  os.contrast = contrast;
  for (const f of [...listeners]) f();
};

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


describe('the boxes of an open Settings screen when the system setting changes', () => {
  const box = (name: string): HTMLInputElement => h.root.querySelector(`input[name=${name}]`) as HTMLInputElement;

  it('follow the system while untouched, and stop listening once the screen is left', async () => {
    await h.mountWith(fakeStore());
    flip(true, true);
    expect([box('reduceMotion').checked, box('highContrast').checked]).toEqual([true, true]);
    flip(false, false);
    expect([box('reduceMotion').checked, box('highContrast').checked]).toEqual([false, false]);
    h.unmount();
    expect(listeners.size).toBe(0);
  });

  it('keep what the player ticked', async () => {
    await h.mountWith(fakeStore());
    box('reduceMotion').click();
    flip(false, true);
    expect([box('reduceMotion').checked, box('highContrast').checked]).toEqual([true, true]);
    flip(false, false);
    expect(box('reduceMotion').checked).toBe(true);
  });
});
