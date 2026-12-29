// @vitest-environment happy-dom
/** Controls changed in a second tab: this tab uses them, and its own next change keeps them. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newEmptyState } from '@core/menu-index';
import { DEFAULT_BINDINGS, getBindings, setBindings } from '../../game/platform/input/bindings';
import {
  PAD_BINDINGS_KEY,
  PAD_DEADZONE_KEY,
  getPadDeadzone,
  getPadOverrides,
  padButtonFor,
  setPadDeadzone,
  setPadOverrides,
} from '../../game/platform/input/pad-bindings';
import { SAVE_KEY } from '../../game/platform/storage/save-store';
import { buttonById as btn, keydownOnWindow as press } from '../dom-nav-kit';
import { keyBindingsScreen } from './key-bindings';
import type { Screen } from './screen';
import { fakeStore } from './settings-kit';

let screen: Screen | undefined;
let root: HTMLElement;
let down: number[] = [];

const flush = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

/** What the other tab does to the shared storage, and the event this tab gets for it. */
function otherTabWrites(key: string, value: unknown): void {
  const oldValue = localStorage.getItem(key);
  const newValue = JSON.stringify(value);
  localStorage.setItem(key, newValue);
  window.dispatchEvent(new StorageEvent('storage', { key, oldValue, newValue }));
}

beforeEach(() => {
  localStorage.clear();
  setBindings(DEFAULT_BINDINGS);
  setPadOverrides({});
  setPadDeadzone(0.4);
  down = [];
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [{ buttons: Array.from({ length: 20 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) }],
  });
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => {
  screen?.unmount();
  screen = undefined;
  document.body.replaceChildren();
  setBindings(DEFAULT_BINDINGS);
  setPadOverrides({});
  vi.useRealTimers();
});

describe('keys changed in a second tab', () => {
  const save = (keyBindings?: Record<string, string[]>) => ({ ...newEmptyState(), ...(keyBindings ? { keyBindings } : {}) });

  it('take effect here', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save()));
    otherTabWrites(SAVE_KEY, save({ capture: ['KeyJ'], _v: ['2'] }));
    expect(getBindings().capture).toEqual(['KeyJ']);
    otherTabWrites(SAVE_KEY, save());
    expect(getBindings()).toEqual(DEFAULT_BINDINGS);
  });

  it('leave this tab alone when the other tab saved something else', () => {
    // A rebind that could not be stored here applies for the session; a medal won elsewhere must not undo it.
    localStorage.setItem(SAVE_KEY, JSON.stringify(save()));
    setBindings({ ...DEFAULT_BINDINGS, capture: ['KeyJ'] });
    otherTabWrites(SAVE_KEY, { ...save(), medals: 3 });
    expect(getBindings().capture).toEqual(['KeyJ']);
  });

  it('survive the next rebind made on the screen already open here', async () => {
    const store = fakeStore(save());
    screen = keyBindingsScreen(store);
    screen.mount(root);
    localStorage.setItem(SAVE_KEY, JSON.stringify(save()));
    otherTabWrites(SAVE_KEY, save({ capture: ['KeyJ'], _v: ['2'] }));
    btn('bind-dash-0').click();
    press('KeyG');
    await flush();
    expect(store.saved.at(-1)?.keyBindings?.['capture']).toEqual(['KeyJ']);
    expect(store.saved.at(-1)?.keyBindings?.['dash']?.[0]).toBe('KeyG');
    expect(btn('bind-capture-0').textContent).toBe('J');
  });
});

describe('pad buttons changed in a second tab', () => {
  it('take effect here, and so does the stick deadzone', () => {
    expect(padButtonFor(getPadOverrides(), 'swap4')).toBe(7);
    expect(getPadDeadzone()).toBe(0.4);
    otherTabWrites(PAD_BINDINGS_KEY, { swap4: 18 });
    otherTabWrites(PAD_DEADZONE_KEY, 0.25);
    expect(padButtonFor(getPadOverrides(), 'swap4')).toBe(18);
    expect(getPadDeadzone()).toBe(0.25);
  });

  it('survive the next pad rebind made on the screen already open here', async () => {
    vi.useFakeTimers();
    screen = keyBindingsScreen();
    screen.mount(root);
    await vi.dynamicImportSettled();
    otherTabWrites(PAD_BINDINGS_KEY, { swap4: 18 });
    btn('pad-swap2').click();
    down = [19];
    vi.advanceTimersByTime(60);
    expect(JSON.parse(localStorage.getItem(PAD_BINDINGS_KEY) ?? '{}')).toEqual({ swap4: 18, swap2: 19 });
  });
});

describe('the tables already open here when a second tab rebinds', () => {
  const save = (keyBindings?: Record<string, string[]>) => ({ ...newEmptyState(), ...(keyBindings ? { keyBindings } : {}) });
  const open = async (): Promise<void> => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save()));
    screen = keyBindingsScreen(fakeStore(save()));
    screen.mount(root);
    await vi.dynamicImportSettled();
  };
  const slider = (): HTMLInputElement => document.getElementById('padDeadzone') as HTMLInputElement;

  it('show the new key, and the keyboard stays on the same button', async () => {
    await open();
    const focused = btn('bind-capture-0');
    focused.focus();
    otherTabWrites(SAVE_KEY, save({ capture: ['KeyJ'], _v: ['2'] }));
    expect(btn('bind-capture-0').textContent).toBe('J');
    expect(btn('bind-capture-0').getAttribute('aria-label')).toContain('key: J.');
    expect(document.activeElement).toBe(focused);
  });

  it('keep a key capture waiting, and take its key afterwards', async () => {
    await open();
    const waiting = btn('bind-dash-0');
    waiting.focus();
    waiting.click();
    otherTabWrites(SAVE_KEY, save({ capture: ['KeyJ'], dash: ['KeyK'], _v: ['2'] }));
    expect(btn('bind-capture-0').textContent).toBe('J');
    expect(btn('bind-dash-0')).toBe(waiting);
    expect(waiting.textContent).toBe('Press a key...');
    expect(document.activeElement).toBe(waiting);
    press('KeyG');
    expect(btn('bind-dash-0').textContent).toBe('G');
    expect(btn('bind-capture-0').textContent).toBe('J');
  });

  it('show the new pad button, pause row and deadzone, and the keyboard stays on the same button', async () => {
    await open();
    const focused = btn('pad-swap4');
    focused.focus();
    otherTabWrites(PAD_BINDINGS_KEY, { swap4: 18, pause: 19 });
    otherTabWrites(PAD_DEADZONE_KEY, 0.25);
    expect(btn('pad-swap4').textContent).toBe('Button 18');
    expect(btn('pad-swap4').getAttribute('aria-label')).toContain('gamepad button: Button 18.');
    expect(root.textContent).toContain('GAMEPAD BUTTON 19');
    expect(slider().value).toBe('0.25');
    expect(slider().getAttribute('aria-valuetext')).toContain('25');
    expect(document.activeElement).toBe(focused);
  });

  it('keep a pad capture waiting, and take its button afterwards', async () => {
    vi.useFakeTimers();
    await open();
    const waiting = btn('pad-swap2');
    waiting.focus();
    waiting.click();
    otherTabWrites(PAD_BINDINGS_KEY, { swap4: 18 });
    expect(btn('pad-swap4').textContent).toBe('Button 18');
    expect(btn('pad-swap2')).toBe(waiting);
    expect(waiting.textContent).toBe('Press a button...');
    expect(document.activeElement).toBe(waiting);
    down = [19];
    vi.advanceTimersByTime(60);
    expect(btn('pad-swap2').textContent).toBe('Button 19');
    expect(btn('pad-swap4').textContent).toBe('Button 18');
  });

  it('stop listening when the screen closes', async () => {
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    await open();
    screen?.unmount();
    screen = undefined;
    const listeners = (calls: readonly unknown[][]): unknown[] => calls.filter((c) => c[0] === 'storage').map((c) => c[1]);
    expect(listeners(added.mock.calls)).toHaveLength(3);
    expect(listeners(removed.mock.calls)).toEqual(expect.arrayContaining(listeners(added.mock.calls)));
    added.mockRestore();
    removed.mockRestore();
  });
});
