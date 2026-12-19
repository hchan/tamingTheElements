// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { DIFFICULTY, newEmptyState } from '@core/menu-index';
import { TOUCH_LAYOUT_KEY } from '../../game/platform/a11y/touch-layout';
import { SAVE_KEY } from '../../game/platform/storage/save-store';
import { applyUiScale, loadSave } from './settings';
import { fakeStore, flush, useSettingsHarness } from './settings-kit';

const h = useSettingsHarness();

describe('applyUiScale / loadSave', () => {
  it('applyUiScale sets --ui-scale and --canvas-fraction on the h.root', () => {
    const el = document.createElement('div');
    applyUiScale(1.2, el);
    expect(el.style.getPropertyValue('--ui-scale')).toBe('1.2');
    expect(Number(el.style.getPropertyValue('--canvas-fraction'))).toBeCloseTo(0.75, 10);
  });

  it('loadSave returns an empty state for missing or corrupt storage, and migrates a stored save', () => {
    expect(loadSave()).toEqual(newEmptyState());
    localStorage.setItem(SAVE_KEY, '{not json');
    expect(loadSave()).toEqual(newEmptyState());
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({ ...newEmptyState(), difficulty: DIFFICULTY.Hard }),
    );
    expect(loadSave().difficulty).toBe(DIFFICULTY.Hard);
  });

  it('on-screen button size and side: default to auto/right, and submit stores them device-locally and applies them', async () => {
    localStorage.removeItem(TOUCH_LAYOUT_KEY);
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    await h.mountWith(fakeStore());
    expect(h.checked('touchSize')).toBe('auto');
    expect(h.checked('touchSide')).toBe('right');
    expect(h.radios('touchSize')[0]?.closest('[role=radiogroup]')?.getAttribute('aria-label')).toBe('Button size');
    expect(h.radios('touchSide')[0]?.closest('[role=radiogroup]')?.getAttribute('aria-label')).toBe('Button side');
    for (const r of [...h.radios('touchSize'), ...h.radios('touchSide')])
      expect(r.closest('label')?.textContent.trim()).not.toBe('');
    const set = (name: string, value: string): void => {
      const r = h.radios(name).find((x) => x.value === value);
      if (!r) throw new Error('no radio');
      r.checked = true;
    };
    set('touchSize', 'compact');
    set('touchSide', 'left');
    const hap = document.querySelector<HTMLInputElement>('input[name="touchHaptics"]');
    expect(hap?.checked).toBe(true);
    if (hap) hap.checked = false;
    await h.submit();
    expect(JSON.parse(localStorage.getItem(TOUCH_LAYOUT_KEY) ?? '{}')).toEqual({
      size: 'compact',
      side: 'left',
      haptics: false,
    });
    expect(document.documentElement.dataset['touchHaptics']).toBe('false');
    expect(document.documentElement.dataset['touchSize']).toBe('compact');
    expect(document.documentElement.dataset['touchSide']).toBe('left');
    vi.unstubAllGlobals();
    localStorage.removeItem(TOUCH_LAYOUT_KEY);
    delete document.documentElement.dataset['touchSize'];
    delete document.documentElement.dataset['touchSide'];
  });

  it('desktop (no coarse pointer): hides the on-screen button rows and keeps a stored layout on Save', async () => {
    const stored = { size: 'compact', side: 'left', haptics: false };
    localStorage.setItem(TOUCH_LAYOUT_KEY, JSON.stringify(stored));
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    try {
      await h.mountWith(fakeStore());
      expect(h.radios('touchSize')).toHaveLength(0);
      expect(h.root.querySelector('input[name="touchHaptics"]')).toBeNull();
      await h.submit();
      expect(JSON.parse(localStorage.getItem(TOUCH_LAYOUT_KEY) ?? '{}')).toEqual(stored);
    } finally {
      vi.unstubAllGlobals();
      localStorage.removeItem(TOUCH_LAYOUT_KEY);
      delete document.documentElement.dataset['touchSize'];
      delete document.documentElement.dataset['touchSide'];
    }
  });
});

describe('settingsScreen retired relay (TURN) setting', () => {
  it('has no TURN fields, and drops a legacy turnServer (it may hold a password) on save', async () => {
    const store = fakeStore({ ...newEmptyState(), turnServer: { url: 'turn:r.example:3478', username: 'u', credential: 'p' } });
    await h.mountWith(store);
    expect(h.root.querySelector('input[name=turnUrl]')).toBeNull();
    await h.submit();
    expect(store.saved[0] && 'turnServer' in store.saved[0]).toBe(false);
  });
});

describe('settingsScreen rejecting store', () => {
  it('shows the load alert and Back link when load rejects', async () => {
    const store = fakeStore();
    store.load = () => Promise.reject(new Error('boom'));
    await h.mountWith(store);
    expect(h.root.querySelector('[role=alert]')?.textContent).toContain('Could not load your save');
    expect(h.root.textContent).not.toContain('Loading...');
    expect(h.root.querySelector('a[href="#main"]')).not.toBeNull();
  });

  it('shows a save error when save rejects', async () => {
    const store = fakeStore();
    store.save = () => Promise.reject(new Error('boom'));
    await h.mountWith(store);
    await h.submit();
    expect(h.root.textContent).toContain('Could not save settings');
  });
});

describe('settingsScreen keeps the focused heading when the load finishes', () => {
  const focusAsRouterDoes = (): HTMLElement => {
    const heading = h.root.querySelector<HTMLElement>('h1');
    if (!heading) throw new Error('no heading');
    heading.tabIndex = -1;
    heading.focus();
    expect(document.activeElement).toBe(heading);
    return heading;
  };

  it('after a successful load', async () => {
    h.mountNow(fakeStore());
    const heading = focusAsRouterDoes();
    await flush();
    expect(h.form()).not.toBeNull();
    expect(heading.isConnected).toBe(true);
    expect(document.activeElement).toBe(heading);
    expect(h.root.querySelectorAll('h1')).toHaveLength(1);
  });

  it('after a failed load', async () => {
    const store = fakeStore();
    store.loadResult = { ok: false, error: { kind: 'storage', message: 'nope' } };
    h.mountNow(store);
    const heading = focusAsRouterDoes();
    await flush();
    expect(h.root.querySelector('[role=alert]')).not.toBeNull();
    expect(heading.isConnected).toBe(true);
    expect(document.activeElement).toBe(heading);
    expect(h.root.querySelectorAll('h1')).toHaveLength(1);
  });
});
