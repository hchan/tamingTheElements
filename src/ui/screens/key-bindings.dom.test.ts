// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import {
  DEFAULT_BINDINGS,
  SF_PRESET_BINDINGS,
  bindingsToSave,
  getBindings,
  parseBindings,
  setBindings,
} from '../../game/platform/input/bindings';
import { SAVE_KEY as STORAGE_KEY } from '../../game/platform/storage/save-store';
import { buttonById as btn, keydownOnWindow as press } from '../dom-nav-kit';
import { ASSIST_G_NOTE, NOT_SAVED_NOTE, PRESET_STATUS, RESET_STATUS, keyBindingsScreen } from './key-bindings';
import type { Screen } from './screen';
import { fakeStore } from './settings-kit';

let screen: Screen | undefined;
let root: HTMLElement;
beforeEach(() => {
  localStorage.clear();
  setBindings(DEFAULT_BINDINGS);
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => {
  screen?.unmount();
  screen = undefined;
  document.body.replaceChildren();
  setBindings(DEFAULT_BINDINGS);
});

const status = (): string => root.querySelector('[role="status"]')?.textContent ?? '';
const flush = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

describe('keyBindingsScreen (DOM)', () => {
  it('renders one row per rebindable action with two key buttons and descriptive aria-labels', () => {
    screen = keyBindingsScreen();
    screen.mount(root);
    expect(root.querySelector('h1')?.textContent).toBe('Key Bindings');
    const rows = root.querySelectorAll('table.keyBindingTable')[0]?.querySelectorAll('tbody tr');
    expect(rows?.length).toBeGreaterThan(5);
    expect(document.getElementById('bind-capture-0')).not.toBeNull();
    const b = btn('bind-dash-0');
    expect(b.getAttribute('aria-label')).toMatch(/^Dash, key: .+\. Activate to change\.$/);
    expect(btn('bind-dash-1').getAttribute('aria-label')).toContain('alternate key');
    expect(root.querySelector('a.menuLink')?.getAttribute('href')).toBe('#main');
  });

  it('row headers name the bar key when it differs from the key column, and Charge is bar 8', () => {
    screen = keyBindingsScreen();
    screen.mount(root);
    const rowHead = (a: string): string => btn(`bind-${a}-0`).closest('tr')?.querySelector('th')?.textContent ?? '';
    expect(rowHead('super')).toBe('Super (bar: 5)');
    expect(rowHead('charge')).toBe('Charge (bar: 8)');
    expect(rowHead('slot5')).toBe('Cleanse (extra key)');
    expect(btn('bind-charge-0').textContent).toBe('H');
  });

  it('first focusable is Back, inside the sticky .settingsBar', () => {
    screen = keyBindingsScreen();
    screen.mount(root);
    const first = root.querySelector('button, a[href], input');
    expect(first?.textContent).toBe('Back');
    expect(first?.closest('.settingsBar')).not.toBeNull();
  });

  it('click then a key rebinds, announces, persists to localStorage and refocuses the button', async () => {
    screen = keyBindingsScreen();
    screen.mount(root);
    btn('bind-dash-0').click();
    expect(btn('bind-dash-0').textContent).toBe('Press a key...');
    expect(status()).toContain('Press the new key');
    expect(press('KeyG').defaultPrevented).toBe(true);
    expect(getBindings().dash[0]).toBe('KeyG');
    expect(btn('bind-dash-0').textContent).toBe('G');
    expect(status()).toContain('is now G');
    expect(document.activeElement?.id).toBe('bind-dash-0');
    await flush();
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as SaveV2;
    expect(stored.keyBindings?.['dash']?.[0]).toBe('KeyG');
  });

  it('persists through the shared SaveStore when given one', async () => {
    const store = fakeStore();
    screen = keyBindingsScreen(store);
    screen.mount(root);
    btn('bind-dash-0').click();
    press('KeyG');
    await flush();
    expect(store.saved).toHaveLength(1);
    expect(store.saved[0]?.keyBindings?.['dash']?.[0]).toBe('KeyG');
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('says the change applies this session only when the SaveStore cannot save', async () => {
    const store = fakeStore();
    store.saveResult = { ok: false, error: { kind: 'storage', message: 'quota' } };
    screen = keyBindingsScreen(store);
    screen.mount(root);
    btn('bind-dash-0').click();
    press('KeyG');
    expect(status()).toBe('Dash is now G.');
    await flush();
    expect(getBindings().dash[0]).toBe('KeyG');
    expect(status()).toContain('is now G.');
    expect(status()).toContain('this session only');
  });

  it('says the change applies this session only when the SaveStore save rejects', async () => {
    const store = { ...fakeStore(), save: () => Promise.reject(new Error('boom')) };
    screen = keyBindingsScreen(store);
    screen.mount(root);
    btn('bind-dash-0').click();
    press('KeyG');
    await flush();
    expect(getBindings().dash[0]).toBe('KeyG');
    expect(status()).toContain('this session only');
  });

  it('Escape cancels without changing anything; key repeat is ignored', () => {
    screen = keyBindingsScreen();
    screen.mount(root);
    const before = getBindings();
    btn('bind-dash-0').click();
    press('KeyG', true);
    expect(btn('bind-dash-0').textContent).toBe('Press a key...');
    press('Escape');
    expect(status()).toBe('Cancelled.');
    expect(getBindings()).toEqual(before);
    expect(document.activeElement?.id).toBe('bind-dash-0');
  });

  it('capture swaps the button aria-label to the capture prompt and Escape restores the normal label', () => {
    screen = keyBindingsScreen();
    screen.mount(root);
    const normal = btn('bind-dash-0').getAttribute('aria-label');
    expect(normal).toContain('Activate to change.');
    btn('bind-dash-0').click();
    expect(btn('bind-dash-0').getAttribute('aria-label')).toMatch(/^Press the new key for .+\. Escape cancels\.$/);
    press('Escape');
    expect(btn('bind-dash-0').getAttribute('aria-label')).toBe(normal);
  });

  it('a reserved key is refused and capture continues', () => {
    screen = keyBindingsScreen();
    screen.mount(root);
    btn('bind-dash-0').click();
    press('KeyF'); // reserved: fullscreen toggle
    expect(status()).toContain('cannot be used');
    expect(btn('bind-dash-0').textContent).toBe('Press a key...');
    press('KeyG');
    expect(getBindings().dash[0]).toBe('KeyG');
  });

  it('clicking another action mid-capture restores the first button and captures only the second', () => {
    screen = keyBindingsScreen();
    screen.mount(root);
    const dashBefore = getBindings().dash[0];
    const dashLabel = btn('bind-dash-0').textContent;
    btn('bind-dash-0').click();
    btn('bind-super-0').click();
    const first = btn('bind-dash-0');
    expect(first.textContent).toBe(dashLabel);
    expect(first.classList.contains('keyCapturing')).toBe(false);
    expect(first.getAttribute('aria-label')).toMatch(/^Dash, key: .+\. Activate to change\.$/);
    expect(btn('bind-super-0').textContent).toBe('Press a key...');
    expect(btn('bind-super-0').classList.contains('keyCapturing')).toBe(true);
    const pressing = [...root.querySelectorAll('button')].filter((b) => b.textContent === 'Press a key...');
    expect(pressing).toHaveLength(1);
    press('KeyG');
    expect(getBindings().super[0]).toBe('KeyG');
    expect(getBindings().dash[0]).toBe(dashBefore);
  });

  it('Tab leaves capture mode without blocking focus movement', () => {
    screen = keyBindingsScreen();
    screen.mount(root);
    btn('bind-dash-0').click();
    expect(press('Tab').defaultPrevented).toBe(false);
    expect(btn('bind-dash-0').textContent).not.toBe('Press a key...');
    // capture listener is gone: a later key does nothing
    expect(press('KeyG').defaultPrevented).toBe(false);
  });

  it('Tab out of capture keeps focus on the rebuilt button', () => {
    screen = keyBindingsScreen();
    screen.mount(root);
    btn('bind-dash-0').click();
    press('Tab');
    expect(document.activeElement?.id).toBe('bind-dash-0');
  });

  it('Backspace clears an alternate key but not a primary one', () => {
    setBindings({ ...DEFAULT_BINDINGS, dash: ['KeyE', 'KeyF'] });
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...newEmptyState(), keyBindings: { dash: ['KeyE', 'KeyF'] } }),
    );
    screen = keyBindingsScreen();
    screen.mount(root);
    btn('bind-dash-1').click();
    press('Backspace');
    expect(getBindings().dash).toEqual(['KeyE']);
    expect(btn('bind-dash-1').textContent).toBe('None');
    expect(status()).toContain('alternate key cleared');
    btn('bind-dash-0').click();
    press('Backspace');
    // Backspace as the primary is just a key to bind (or reserved), never a clear
    expect(getBindings().dash[0]).not.toBeUndefined();
  });

  it('a conflict offers Move; clicking it takes the key from the other action', () => {
    screen = keyBindingsScreen();
    screen.mount(root);
    const owner = getBindings().guard[0] as string;
    btn('bind-dash-0').click();
    press(owner);
    expect(status()).toContain('is already used by');
    expect(getBindings().guard[0]).toBe(owner);
    const move = root.querySelector<HTMLButtonElement>('[role="status"] button');
    expect(move).not.toBeNull();
    expect(document.activeElement).toBe(move);
    move?.click();
    expect(getBindings().dash[0]).toBe(owner);
    expect(getBindings().guard).not.toContain(owner);
    expect(status()).toContain('lost that key');
  });

  it('keeps the keyboard on the button that was pressed when the capture moves to it', () => {
    screen = keyBindingsScreen();
    screen.mount(root);
    for (const id of ['bind-dash-0', 'bind-slot1-1', 'bind-slot1-1']) {
      btn(id).focus();
      btn(id).click();
      expect(document.activeElement).toBe(btn(id));
    }
  });

  it('Reset to defaults restores bindings and announces', () => {
    screen = keyBindingsScreen();
    screen.mount(root);
    btn('bind-dash-0').click();
    press('KeyG');
    btn('resetBindings').click();
    expect(getBindings()).toEqual(DEFAULT_BINDINGS);
    expect(status()).toBe(RESET_STATUS);
  });

  it('the fighting-game preset binds J K L / U I O, is valid and survives a save round trip', () => {
    screen = keyBindingsScreen();
    screen.mount(root);
    btn('presetFighting').click();
    expect(getBindings()).toEqual(SF_PRESET_BINDINGS);
    expect(btn('bind-slot1-0').textContent).toBe('J');
    expect(btn('bind-slot3-0').textContent).toBe('N');
    expect(btn('bind-trap-0').textContent).toBe('P');
    expect(parseBindings(bindingsToSave(SF_PRESET_BINDINGS))).toEqual(SF_PRESET_BINDINGS);
    expect(status()).toContain('Fighting-game layout applied');
    btn('resetBindings').click();
    expect(getBindings()).toEqual(DEFAULT_BINDINGS);
  });

  it('loads saved bindings on mount, and unmount stops a capture in progress', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...newEmptyState(), keyBindings: { dash: ['KeyQ'] } }),
    );
    screen = keyBindingsScreen();
    screen.mount(root);
    expect(btn('bind-dash-0').textContent).toBe('Q');
    btn('bind-dash-0').click();
    screen.unmount();
    expect(press('KeyG').defaultPrevented).toBe(false);
    expect(root.children).toHaveLength(0);
  });

  describe('persist failure note', () => {
    const fail = { ok: false as const, error: { kind: 'storage' as const, message: 'x' } };
    const applyPreset = async (store: ReturnType<typeof fakeStore>): Promise<void> => {
      screen = keyBindingsScreen(store);
      screen.mount(root);
      btn('presetFighting').click();
      await flush();
    };

    it('a working store shows the preset status without the not-saved note', async () => {
      const store = fakeStore();
      await applyPreset(store);
      expect(store.saved).toHaveLength(1);
      expect(status()).toContain(PRESET_STATUS);
      expect(status()).not.toContain(NOT_SAVED_NOTE);
    });

    it('a save that resolves not-ok appends the not-saved note', async () => {
      const store = fakeStore();
      store.saveResult = fail;
      await applyPreset(store);
      expect(status().endsWith(NOT_SAVED_NOTE)).toBe(true);
      expect(getBindings()).toEqual(SF_PRESET_BINDINGS);
    });

    it('a load that resolves not-ok appends the not-saved note and never saves', async () => {
      const store = fakeStore();
      store.loadResult = fail;
      await applyPreset(store);
      expect(status().endsWith(NOT_SAVED_NOTE)).toBe(true);
      expect(store.saved).toHaveLength(0);
    });

    describe('no SaveStore, localStorage throws', () => {
      afterEach(() => {
        vi.restoreAllMocks();
      });
      it('setItem throwing keeps the bindings for the session and appends the not-saved note', async () => {
        screen = keyBindingsScreen();
        screen.mount(root);
        vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
          throw new Error('quota');
        });
        btn('presetFighting').click();
        await flush();
        expect(getBindings()).toEqual(SF_PRESET_BINDINGS);
        expect(status().endsWith(NOT_SAVED_NOTE)).toBe(true);
      });

      it('getItem throwing alone still saves from an empty state, so no not-saved note', async () => {
        screen = keyBindingsScreen();
        screen.mount(root);
        vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
          throw new Error('denied');
        });
        const setItem = vi.spyOn(window.localStorage, 'setItem');
        btn('presetFighting').click();
        await flush();
        expect(getBindings()).toEqual(SF_PRESET_BINDINGS);
        expect(setItem).toHaveBeenCalledWith(STORAGE_KEY, expect.any(String));
        expect(status().includes(NOT_SAVED_NOTE)).toBe(false);
      });

      it('getItem and setItem both throwing still ends with the not-saved note', async () => {
        screen = keyBindingsScreen();
        screen.mount(root);
        const boom = (): never => {
          throw new Error('denied');
        };
        vi.spyOn(window.localStorage, 'getItem').mockImplementation(boom);
        vi.spyOn(window.localStorage, 'setItem').mockImplementation(boom);
        btn('presetFighting').click();
        await flush();
        expect(getBindings()).toEqual(SF_PRESET_BINDINGS);
        expect(status().endsWith(NOT_SAVED_NOTE)).toBe(true);
      });
    });
  });
});

describe('key and gamepad capture are exclusive', () => {
  const open = async (): Promise<void> => {
    screen = keyBindingsScreen();
    screen.mount(root);
    await vi.waitFor(() => {
      expect(document.getElementById('pad-pause')).not.toBeNull();
    });
  };
  const capturing = (id: string): boolean => btn(id).classList.contains('keyCapturing');

  it('key capture then pad capture: a key press is ignored and the pad button stays capturing', async () => {
    await open();
    const before = getBindings();
    btn('bind-dash-0').click();
    btn('pad-pause').click();
    press('KeyJ');
    expect(getBindings()).toEqual(before);
    expect(capturing('bind-dash-0')).toBe(false);
    expect(capturing('pad-pause')).toBe(true);
  });

  it('pad capture then key capture: the pad button stops capturing', async () => {
    await open();
    btn('pad-pause').click();
    btn('bind-dash-0').click();
    expect(capturing('pad-pause')).toBe(false);
    expect(capturing('bind-dash-0')).toBe(true);
  });

  it('a key preset ends a pad capture, and the pad reset ends a key capture', async () => {
    await open();
    btn('pad-pause').click();
    btn('presetFighting').click();
    expect(capturing('pad-pause')).toBe(false);
    btn('bind-dash-0').click();
    btn('resetPadBindings').click();
    expect(capturing('bind-dash-0')).toBe(false);
  });
});

describe('keyBindingsScreen: G and the Assist call', () => {
  it('says G no longer calls the partner only while an action holds G', () => {
    screen = keyBindingsScreen();
    screen.mount(root);
    expect(root.textContent).not.toContain(ASSIST_G_NOTE);
    btn('bind-dash-0').click();
    press('KeyG');
    const note = [...root.querySelectorAll('[role="status"]')].find((n) => n.textContent === ASSIST_G_NOTE);
    expect(note?.className).toBe('settingsNote');
    btn('resetBindings').click();
    expect(note?.textContent).toBe('');
    expect(note?.className).toBe('');
  });
});
