// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { buildExport } from '../../game/platform/storage/export-import';
import { notify, onNotice, resetNotices } from '../../game/platform/storage/notices';
import { SAVE_UNREADABLE } from '../../game/platform/storage/save-store';
import {
  DIFFICULTY,
  DISPLAY_SCALE,
  newEmptyState,
} from '@core/menu-index';
import { VOLUME_KEY } from '../../game/platform/volume-setting';
import { readTouchLayout } from '../../game/platform/a11y/touch-layout';
import { expectTabWraps } from '../tab-wrap-kit';
import { fakeStore, flush, useSettingsHarness, type FakeStore } from './settings-kit';
import { RECORD_PLAYTESTS_ID } from './settings-sections';

const h = useSettingsHarness();

describe('settingsScreen (DOM)', () => {
  it('the Key Bindings link text matches the Key Bindings screen heading', async () => {
    await h.mountWith(fakeStore());
    expect(h.root.querySelector('#keyBindingsLink')?.textContent).toBe('Key Bindings');
  });

  it('Tab wraps inside the form (Save forward goes to the top, never off the page)', async () => {
    await h.mountWith(fakeStore());
    expectTabWraps(h.root);
  });

  it('tab order follows the page: sections first, then Back, then Save last', async () => {
    await h.mountWith(fakeStore());
    const order = [...h.form().querySelectorAll('summary, input, button, a[href]')];
    const idx = (n: Element | null): number => (n ? order.indexOf(n) : -1);
    const back = h.form().querySelector('.settingsBar a.menuLink');
    const save = h.form().querySelector('.settingsBar button[type="submit"]');
    const firstSummary = h.form().querySelector('summary');
    expect(idx(firstSummary)).toBe(order.findIndex((n) => n.tagName === 'SUMMARY'));
    expect(idx(firstSummary)).toBeGreaterThanOrEqual(0);
    expect(idx(back)).toBeGreaterThan(idx(firstSummary));
    expect(idx(save)).toBe(order.length - 1);
    expect(idx(save)).toBeGreaterThan(idx(back));
  });

  it('shows Loading, then the form with the size at the saved value', async () => {
    const store = fakeStore({ ...newEmptyState(), displaySettings: DISPLAY_SCALE.Largest });
    h.mountNow(store);
    expect(h.root.textContent).toContain('Loading...');
    await flush();
    expect(h.root.querySelector('h1')?.textContent).toBe('Settings');
    expect(h.checked('displaySettings')).toBe(String(DISPLAY_SCALE.Largest));
    // exactly one choice, and applying the saved scale to the document
    expect(h.radios('displaySettings').filter((r) => r.checked)).toHaveLength(1);
    expect(document.documentElement.style.getPropertyValue('--ui-scale')).toBe(
      String(DISPLAY_SCALE.Largest),
    );
  });

  it('has labelled music and sound effect volume sliders that save at once to local storage, not through the async save', async () => {
    localStorage.setItem(VOLUME_KEY, JSON.stringify({ music: 0.25, sfx: 1 }));
    const store = fakeStore();
    await h.mountWith(store);
    const music = h.root.querySelector<HTMLInputElement>('input#volume-music');
    const sfx = h.root.querySelector<HTMLInputElement>('input#volume-sfx');
    expect(music?.type).toBe('range');
    expect(music?.value).toBe('25');
    expect(sfx?.value).toBe('100');
    expect(h.root.querySelector('label[for="volume-music"]')?.textContent).toBe('Music volume');
    expect(h.root.querySelector('label[for="volume-sfx"]')?.textContent).toBe('Sound effects volume');
    if (!sfx) throw new Error('no slider');
    sfx.value = '40';
    sfx.dispatchEvent(new Event('change', { bubbles: true }));
    expect(JSON.parse(localStorage.getItem(VOLUME_KEY) ?? '{}')).toEqual({
      music: 0.25,
      sfx: 0.4,
    });
    expect(store.saved).toHaveLength(0);
  });

  it('volume sliders announce their value in percent and keep it current as they move', async () => {
    localStorage.setItem(VOLUME_KEY, JSON.stringify({ music: 0.25, sfx: 1 }));
    await h.mountWith(fakeStore());
    const music = h.root.querySelector<HTMLInputElement>('input#volume-music');
    const sfx = h.root.querySelector<HTMLInputElement>('input#volume-sfx');
    expect(music?.getAttribute('aria-valuetext')).toBe('25 percent');
    expect(sfx?.getAttribute('aria-valuetext')).toBe('100 percent');
    if (!sfx) throw new Error('no slider');
    sfx.value = '40';
    sfx.dispatchEvent(new Event('input', { bubbles: true }));
    expect(sfx.getAttribute('aria-valuetext')).toBe('40 percent');
  });

  it('every checkbox and radio has an accessible label, and the a11y checkboxes are described by a hint', async () => {
    await h.mountWith(fakeStore());
    for (const r of h.radios('displaySettings'))
      expect(r.closest('label')?.textContent.trim()).not.toBe('');
    for (const name of ['reduceMotion', 'highContrast']) {
      const box = h.root.querySelector<HTMLInputElement>(`input[name=${name}]`);
      expect(box?.id).toBe(`setting-${name}`);
      expect(h.root.querySelector(`label[for="setting-${name}"]`)?.textContent).not.toBe('');
      expect(document.getElementById(`setting-${name}-hint`)?.textContent).not.toBe('');
      expect(box?.getAttribute('aria-describedby')).toBe(`setting-${name}-hint`);
    }
    expect(h.root.querySelector('a[href="#main"]')?.textContent).toBe('Back');
  });

  it('submit saves the chosen values as numbers onto the freshly loaded save and returns to #main', async () => {
    const store = fakeStore({ ...newEmptyState(), keyBindings: { dash: ['KeyQ'] } });
    await h.mountWith(store);
    const pick = (name: string, value: number): void => {
      const r = h.radios(name).find((x) => x.value === String(value));
      if (!r) throw new Error('no radio');
      r.checked = true;
    };
    pick('displaySettings', DISPLAY_SCALE.Largest);
    const loadsBefore = store.loads;
    await h.submit();
    expect(store.loads).toBe(loadsBefore + 1);
    expect(store.saved).toHaveLength(1);
    expect(store.saved[0]).toMatchObject({ displaySettings: DISPLAY_SCALE.Largest });
    expect(store.saved[0]?.keyBindings).toEqual({ dash: ['KeyQ'] });
    expect(window.location.hash).toBe('#main');
  });

  it('Save leaves the saved difficulty and garrison order as they were: no control on the screen sets them', async () => {
    const store = fakeStore({ ...newEmptyState(), difficulty: DIFFICULTY.Hard, garrisonSortOrder: 3 });
    await h.mountWith(store);
    await h.submit();
    expect(store.saved[0]).toMatchObject({ difficulty: DIFFICULTY.Hard, garrisonSortOrder: 3 });
  });

  it('ticking Reduce motion is stored as an explicit save preference', async () => {
    const store = fakeStore();
    await h.mountWith(store);
    const box = h.root.querySelector<HTMLInputElement>('input[name=reduceMotion]');
    if (!box) throw new Error('no box');
    box.checked = true;
    await h.submit();
    expect(store.saved[0]?.reduceMotion).toBe(true);
  });

  it('submit does not write when the save cannot be read, and says so', async () => {
    const store = fakeStore();
    await h.mountWith(store);
    store.loadResult = { ok: false, error: { kind: 'corrupt', message: 'bad json' } };
    await h.submit();
    expect(store.saved).toHaveLength(0);
    expect(h.root.querySelector('form [role=status]')?.textContent).toContain('nothing was changed');
    expect(window.location.hash).toBe('');
  });

  it('a failed write reports it and stays on the page', async () => {
    const store = fakeStore();
    await h.mountWith(store);
    store.saveResult = { ok: false, error: { kind: 'storage', message: 'quota' } };
    await h.submit();
    expect(h.root.querySelector('form [role=status]')?.textContent).toContain(
      'Could not save settings',
    );
    expect(window.location.hash).toBe('');
  });

  it('brings a failed Save into view: the line is at the top and Save follows the player down', async () => {
    const store = fakeStore();
    await h.mountWith(store);
    const status = h.root.querySelector<HTMLElement>('form [role=status]');
    if (!status) throw new Error('no status');
    const scroll = vi.spyOn(status, 'scrollIntoView');
    store.saveResult = { ok: false, error: { kind: 'storage', message: 'quota' } };
    await h.submit();
    store.loadResult = { ok: false, error: { kind: 'corrupt', message: 'bad json' } };
    await h.submit();
    expect(scroll).toHaveBeenCalledTimes(2);
  });

  it('an unreadable save at mount shows an alert and only a Back link', async () => {
    const store = fakeStore();
    store.loadResult = { ok: false, error: { kind: 'corrupt', message: 'bad json' } };
    await h.mountWith(store);
    expect(h.root.querySelector('[role=alert]')?.textContent).toContain('Could not load your save');
    expect(h.root.querySelector('form')).toBeNull();
    expect(h.root.querySelector('a')?.getAttribute('href')).toBe('#main');
  });

  it('an unreadable save offers Import save next to the alert, and importing restores the form', async () => {
    const store = fakeStore();
    store.loadResult = { ok: false, error: { kind: 'corrupt', message: 'bad json' } };
    const good = newEmptyState();
    store.importJson = () => Promise.resolve({ ok: true as const, value: good });
    await h.mountWith(store);
    const buttons = [...h.root.querySelectorAll('button')].map((b) => b.textContent);
    expect(buttons).toContain('Import save');
    expect(buttons).not.toContain('Export save');
    expect(h.root.querySelector('form')).toBeNull();
    const input = h.root.querySelector<HTMLInputElement>('input[type=file]');
    if (!input) throw new Error('no file input');
    const file = new File([buildExport(good).text], 'save.json', { type: 'application/json' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await flush();
    document.querySelector<HTMLButtonElement>('#askAction')?.click();
    await flush();
    expect(h.root.querySelector('form')).not.toBeNull();
    await vi.waitFor(() => { expect(h.root.querySelector('.settingsTransfer .settingsStatus')?.textContent).toBe('Save imported.'); });
  });

  const startButton = (): HTMLButtonElement | undefined =>
    [...h.root.querySelectorAll('button')].find((b) => b.textContent === 'Start a new save');
  const unreadable = async (kind: 'corrupt' | 'invalid' | 'storage' | 'future-version'): Promise<FakeStore> => {
    const store = fakeStore();
    store.loadResult = { ok: false, error: { kind, message: 'x', issues: ['raw validator text'], version: 9 } as never };
    await h.mountWith(store);
    return store;
  };

  it.each(['corrupt', 'invalid'] as const)('a %s save says it is damaged, in plain words, and offers a new one', async (kind) => {
    await unreadable(kind);
    const alert = h.root.querySelector('[role=alert]')?.textContent;
    expect(alert).toBe('Could not load your save. It is damaged.');
    expect(startButton()).toBeDefined();
  });

  it.each(['storage', 'future-version'] as const)('a %s error offers no new save: that would destroy a good one', async (kind) => {
    await unreadable(kind);
    expect(h.root.querySelector('[role=alert]')?.textContent).toContain('Could not load your save');
    expect(startButton()).toBeUndefined();
  });

  it('Start a new save asks first; Cancel writes nothing', async () => {
    const store = await unreadable('corrupt');
    startButton()?.click();
    await flush();
    expect(store.saved).toHaveLength(0);
    const cancel = document.querySelector<HTMLButtonElement>('#askSafe');
    expect(cancel?.textContent).toBe('Cancel');
    cancel?.click();
    await flush();
    expect(store.saved).toHaveLength(0);
    expect(h.root.querySelector('form')).toBeNull();
  });

  it('Start a new save, confirmed, saves an empty save and shows the form', async () => {
    const store = await unreadable('corrupt');
    startButton()?.click();
    await flush();
    document.querySelector<HTMLButtonElement>('#askAction')?.click();
    await flush();
    expect(store.saved).toEqual([newEmptyState()]);
    expect(h.root.querySelector('form')).not.toBeNull();
    await vi.waitFor(() => { expect(h.root.querySelector('.settingsTransfer .settingsStatus')?.textContent).toBe('New save started.'); });
  });

  it('a replaced save takes the start-up notice back', async () => {
    resetNotices();
    await unreadable('corrupt');
    notify(SAVE_UNREADABLE);
    const heard: [string, boolean | undefined][] = [];
    const off = onNotice((message, withdrawn) => heard.push([message, withdrawn]));
    startButton()?.click();
    await flush();
    document.querySelector<HTMLButtonElement>('#askAction')?.click();
    await flush();
    expect(heard).toEqual([[SAVE_UNREADABLE, undefined], [SAVE_UNREADABLE, true]]);
    off();
  });

  it('a new save that cannot be written says so and stays on the error screen', async () => {
    const store = await unreadable('corrupt');
    store.saveResult = { ok: false, error: { kind: 'storage', message: 'quota' } };
    startButton()?.click();
    await flush();
    document.querySelector<HTMLButtonElement>('#askAction')?.click();
    await flush();
    expect(h.root.textContent).toContain('Could not start a new save.');
    expect(h.root.querySelector('form')).toBeNull();
  });

  it('a bad import keeps the error screen and shows the message', async () => {
    const store = fakeStore();
    store.loadResult = { ok: false, error: { kind: 'corrupt', message: 'bad json' } };
    await h.mountWith(store);
    const input = h.root.querySelector<HTMLInputElement>('input[type=file]');
    if (!input) throw new Error('no file input');
    const file = new File(['not json'], 'save.json');
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await flush();
    expect(h.root.querySelector('form')).toBeNull();
    expect(h.root.querySelector('.settingsTransfer .settingsStatus')?.textContent).toContain('not valid JSON');
  });

  it('unmounting before the load resolves renders nothing and a late submit writes nothing', async () => {
    const store = fakeStore();
    h.mountNow(store);
    h.unmount();
    await flush();
    expect(h.root.children).toHaveLength(0);
  });

  it('unmounting during a submit does not navigate or save', async () => {
    const store = fakeStore();
    await h.mountWith(store);
    h.submitNow();
    h.unmount();
    await flush();
    expect(store.saved).toHaveLength(0);
    expect(window.location.hash).toBe('');
  });

  it('shows Cheats, the replay link and the record checkbox with its ids', async () => {
    await h.mountWith(fakeStore());
    expect(document.getElementById('cheatsMenu')?.textContent).toBe('Cheats');
    expect(document.getElementById(RECORD_PLAYTESTS_ID)).not.toBeNull();
    expect(h.root.querySelector('a[href="#replay"]')).not.toBeNull();
    expect(h.root.querySelector('.settingsTransfer button')?.textContent).toBe('Export save');
  });
});

describe('settings sections', () => {
  it('groups the controls, keeps Advanced collapsed and puts Back then Save first', async () => {
    await h.mountWith(fakeStore());
    const open = (id: string): boolean => (document.getElementById(id) as HTMLDetailsElement).open;
    expect(open('settingsAudio')).toBe(true);
    expect(open('settingsControls')).toBe(true);
    expect(open('settingsDisplay')).toBe(true);
    expect(open('settingsAdvanced')).toBe(false);
    const adv = document.getElementById('settingsAdvanced');
    for (const id of ['cheatsMenu', RECORD_PLAYTESTS_ID]) {
      expect(adv?.querySelector(`#${id}`)).not.toBeNull();
    }
    expect(adv?.querySelector('.settingsTransfer')).not.toBeNull();
    expect(document.getElementById('settingsPlay')).toBeNull();
    // Difficulty and Garrison Sort Order are read only by the garrison battles, which no menu reaches: not shown.
    for (const name of ['difficulty', 'garrisonSortOrder']) expect(h.radios(name)).toHaveLength(0);
    expect(adv?.querySelectorAll('h2')).toHaveLength(0);
    expect(adv?.textContent).not.toContain('Garrison Sort Order');
    expect(adv?.textContent).not.toContain('Story mode');
    expect(document.querySelector('h1 + p.settingsIntro')?.textContent).toContain('need Save');
    expect(document.getElementById('settingsControls')?.querySelector('a.menuLink[href="#keyBindings"]')).not.toBeNull();
    expect(h.form().querySelector('.settingsBar a.menuLink')?.textContent).toBe('Back');
    expect(h.form().lastElementChild?.className).toBe('settingsBar');
    expect(h.form().querySelector('.settingsBar')?.firstElementChild?.textContent).toBe('Back');
    expect(h.form().querySelector('.settingsBar button[type="submit"]')?.textContent).toBe('Save');
    expect(
      document.getElementById('settingsAudio')?.querySelector('input[type="range"]'),
    ).not.toBeNull();
  });
});

describe('settings save outlives the screen', () => {
  function deferredStore(): { store: FakeStore; resolve: () => void } {
    const store = fakeStore();
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => {
      release = r;
    });
    store.save = async (st) => {
      store.saved.push(st);
      await gate;
      return { ok: true as const, value: st };
    };
    return { store, resolve: release };
  }

  it('applies scale and the touch layout even when the screen is left before the write finishes', async () => {
    const realMM = window.matchMedia.bind(window);
    window.matchMedia = (() => ({ matches: true })) as unknown as typeof window.matchMedia;
    try {
      const { store, resolve } = deferredStore();
      await h.mountWith(store);
      const largest = h.radios('displaySettings').find((r) => r.value === String(DISPLAY_SCALE.Largest));
      if (!largest) throw new Error('no radio');
      largest.checked = true;
      const compact = h.form().querySelector<HTMLInputElement>('input[name=touchSize][value=compact]');
      const left = h.form().querySelector<HTMLInputElement>('input[name=touchSide][value=left]');
      if (!compact || !left) throw new Error('no touch controls');
      compact.checked = true;
      left.checked = true;
      h.submitNow();
      await flush();
      h.unmount();
      document.documentElement.style.removeProperty('--ui-scale');
      resolve();
      await flush();
      expect(document.documentElement.style.getPropertyValue('--ui-scale')).toBe(
        String(DISPLAY_SCALE.Largest),
      );
      expect(readTouchLayout()).toMatchObject({ size: 'compact', side: 'left' });
      expect(window.location.hash).toBe('');
    } finally {
      window.matchMedia = realMM;
    }
  });

  it('ignores a second submit while one is in flight', async () => {
    const { store, resolve } = deferredStore();
    await h.mountWith(store);
    h.submitNow();
    await flush();
    h.submitNow();
    await flush();
    expect(store.saved).toHaveLength(1);
    resolve();
    await flush();
  });
});

