// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ObservationView } from '@core/index';

// A player who changes keys must still be able to play, and be told the right key: the real Key Bindings screen, save store,
// boot and fight keyboard (ideas/done/function-keys-and-layout-letters-1228.md).

vi.mock('@ui/router', async (orig) => ({ ...(await orig<typeof import('@ui/router')>()), startRouter: vi.fn() }));
vi.mock('@ui/styles/main.css', () => ({}));
vi.mock('../platform/storage/create-save-store', async () => {
  const { createLocalSaveStore } = await import('../platform/storage/local-save-store');
  return { createSaveStore: () => createLocalSaveStore(window.localStorage, () => 1) };
});
vi.mock('../platform/storage/replay-store', () => ({ createReplayStore: () => ({}) }));
vi.mock('@ui/tester/install', () => ({ installTesterUi: vi.fn(), requestOpenTesterPanel: vi.fn() }));
vi.mock('../platform/test-hook', () => ({ installTestHook: vi.fn() }));
vi.mock('./notice-banner', () => ({ mountNoticeBanner: vi.fn() }));
vi.mock('./flow', () => ({
  AppFlow: class {
    screens(): Record<string, unknown> {
      return {};
    }
  },
}));

const flush = async (): Promise<void> => {
  for (let i = 0; i < 50; i++) await Promise.resolve();
};

const key = (type: 'keydown' | 'keyup', init: KeyboardEventInit): void => {
  window.dispatchEvent(new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init }));
};

const click = (id: string): void => {
  (document.getElementById(id) as HTMLElement).click();
};

/** A fresh page load: new modules, same localStorage. */
async function boot(): Promise<typeof import('../platform/input/bindings')> {
  vi.resetModules();
  const app = document.createElement('div');
  app.id = 'app';
  document.body.replaceChildren(app);
  await import('./main');
  await flush();
  return import('../platform/input/bindings');
}

async function openKeyBindings(): Promise<void> {
  const { createSaveStore } = await import('../platform/storage/create-save-store');
  const { keyBindingsScreen } = await import('@ui/screens/key-bindings');
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  keyBindingsScreen(createSaveStore(() => 1)).mount(root);
}

/** Chooses a new key for one slot, taking it from the action that had it when the screen offers that. */
async function rebindTo(id: string, code: string, printed = ''): Promise<void> {
  click(id);
  key('keydown', { code, key: printed });
  const move = [...document.querySelectorAll('button')].find((b) => b.textContent.startsWith('Move '));
  move?.click();
  await flush();
}

beforeEach(() => {
  vi.resetModules();
  window.localStorage.clear();
  window.location.hash = '';
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
  Reflect.deleteProperty(window.navigator, 'keyboard');
});

describe('keys the browser owns', () => {
  it('refuses F1 to F12, so an attack on F5 cannot reload the page mid fight', async () => {
    const bindings = await boot();
    await openKeyBindings();
    click('bind-slot1-0');
    for (let n = 1; n <= 12; n++) {
      key('keydown', { code: `F${String(n)}` });
      expect(document.body.textContent).toContain(`F${String(n)} cannot be used`);
    }
    expect(bindings.getBindings().slot1).toEqual(bindings.DEFAULT_BINDINGS.slot1);
  });

  it('drops a saved F-key: the default comes back, or the other key stays', async () => {
    const bindings = await boot();
    const saved = bindings.parseBindings({ slot1: ['F5'], slot2: ['F11', 'KeyG'], _v: ['2'] });
    expect(saved.slot1).toEqual(bindings.DEFAULT_BINDINGS.slot1);
    expect(saved.slot2).toEqual(['KeyG']);
  });
});

describe('every action moved to a new key', () => {
  it('fights with the new keys after a reload', async () => {
    const first = await boot();
    await openKeyBindings();
    const codes = first.GAME_ACTIONS.map((_, i) => `Numpad${String(i)}`);
    for (const [i, action] of first.GAME_ACTIONS.entries()) await rebindTo(`bind-${action}-0`, codes[i] as string);

    const bindings = await boot();
    const { KeyboardAgent } = await import('../input/keyboard-agent');
    const { ACTION_COMMAND, snagCommand } = await import('../input/key-map');
    const agent = new KeyboardAgent({ capturable: () => true, arcade: true, bindings: bindings.getBindings() });
    const detach = agent.attach(window);
    const view = { arcade: { snagSlot: 0 } } as unknown as ObservationView;
    for (const [i, action] of bindings.GAME_ACTIONS.entries()) {
      key('keydown', { code: codes[i] });
      // Snag presses the hero's Snag box. (Tag 3 shares its bit with Cleanse.)
      const want = action === 'capture' ? snagCommand(0) : ACTION_COMMAND[action];
      expect(agent.observe(view), action).toBe(want);
      key('keyup', { code: codes[i] });
      agent.observe(view);
    }
    detach();
  });
});

describe('key names on other keyboard layouts', () => {
  it('names a key by the letter printed on it, on the screen and after a reload', async () => {
    await boot();
    await openKeyBindings();
    // AZERTY: the key at US Q prints A, and the key at US Semicolon prints M.
    await rebindTo('bind-dash-0', 'Semicolon', 'm');
    expect(document.getElementById('bind-dash-0')?.textContent).toBe('M');
    click('bind-slot1-0');
    key('keydown', { code: 'KeyQ', key: 'a' });
    expect(document.body.textContent).toContain('A is already used by Guard.');

    const bindings = await boot();
    expect(bindings.actionKeyLabel(bindings.getBindings(), 'dash')).toBe('M');
    expect(bindings.codeLabel('KeyQ')).toBe('A');
  });

  it('keeps the US name when the key press does not show what is printed', async () => {
    const bindings = await boot();
    key('keydown', { code: 'KeyQ', key: '@', ctrlKey: true, altKey: true }); // AltGr
    key('keydown', { code: 'KeyE', key: '€', altKey: true });
    key('keydown', { code: 'Slash', key: '?', shiftKey: true });
    key('keydown', { code: 'KeyW', key: 'ц' }); // Cyrillic layout: the keys also print Latin letters
    key('keydown', { code: 'BracketLeft', key: 'Dead' });
    key('keydown', { code: 'Digit1', key: '&' }); // the AZERTY number row
    key('keydown', { code: 'ArrowUp', key: 'ArrowUp' });
    expect(['KeyQ', 'KeyE', 'Slash', 'KeyW', 'BracketLeft', 'Digit1', 'ArrowUp'].map(bindings.codeLabel)).toEqual(['Q', 'E', '/', 'W', '[', '1', 'Up']);
  });

  it('asks the browser for the layout at start-up, before any key is pressed', async () => {
    const layout = new Map([['KeyY', 'z'], ['Minus', 'ß'], ['BracketLeft', 'ü'], ['Digit1', '&']]);
    Object.defineProperty(window.navigator, 'keyboard', { value: { getLayoutMap: () => Promise.resolve(layout) }, configurable: true });
    const bindings = await boot();
    expect(['KeyY', 'Minus', 'BracketLeft', 'Digit1'].map(bindings.codeLabel)).toEqual(['Z', 'ß', 'Ü', '1']);
  });
});
