// @vitest-environment happy-dom
// @vitest-environment-options { "settings": { "handleDisabledFileLoadingAsSuccess": true } }
// The main screens behave the same while the browser's "Translate this page" has swapped their text (translator-kit.ts):
// each is used once as built and once translated, and the two must end on the same words and values.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { translatePage } from '@ui/translator-kit';

vi.mock('../boot/webgl-check', async () => (await import('./arcade-versus-test-helpers')).webglMock());
vi.mock('../boot/phaser-config', async () => (await import('./arcade-versus-test-helpers')).phaserConfigMock());
vi.mock('./arcade-setup', async () => (await import('./arcade-versus-test-helpers')).arcadeSetupMock());

afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
  vi.restoreAllMocks();
});

const settle = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
};

/** What the player would read and see chosen, with the translator's mark taken off. */
function seen(root: Element): string {
  const values = [...root.querySelectorAll<HTMLInputElement>('input, select')].map((c) => `${c.value}:${String(c.checked)}`);
  return `${root.textContent.replaceAll('~', '')}|${values.join(',')}`;
}

/** Changes every select, clicks every checkbox and then every button, translating again after each redraw. */
async function use(root: Element, translated: boolean): Promise<string[]> {
  const redraw = async (): Promise<void> => {
    await settle();
    if (translated) translatePage();
  };
  const states: string[] = [];
  await redraw();
  for (let i = 0; i < root.querySelectorAll('select').length; i++) {
    const select = root.querySelectorAll('select')[i];
    if (!select || select.disabled || select.options.length < 2) continue;
    select.value = select.options[(select.selectedIndex + 1) % select.options.length]?.value ?? select.value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await redraw();
    states.push(seen(root));
  }
  const clickable = 'input[type=checkbox], button:not([type=submit]), summary';
  for (let i = 0; i < root.querySelectorAll(clickable).length; i++) {
    const control = root.querySelectorAll<HTMLElement>(clickable)[i];
    // A real click never reaches a disabled button through the words inside it; happy-dom's would.
    if (!control || control.matches(':disabled')) continue;
    // A translated button is hit on the translator's inner <font>, not on the button.
    (control.querySelector<HTMLElement>('font font') ?? control).click();
    await redraw();
    states.push(seen(root));
  }
  return states;
}

type Mount = (host: HTMLElement, calls: string[]) => Promise<Element>;

async function run(mount: Mount, translated: boolean): Promise<{ states: string[]; calls: string[] }> {
  document.body.replaceChildren();
  localStorage.clear();
  window.location.hash = '';
  vi.resetModules();
  vi.spyOn(Math, 'random').mockReturnValue(0);
  const host = document.createElement('div');
  document.body.append(host);
  const calls: string[] = [];
  const states = await use(await mount(host, calls), translated);
  return { states, calls: [...calls, window.location.hash] };
}

const SCREENS: readonly (readonly [string, Mount])[] = [
  ['main menu', async (host, calls) => {
    const { mainMenuScreen } = await import('@ui/screens/main-menu');
    mainMenuScreen({ load: () => null, navigate: (to) => calls.push(to) })(null).mount(host);
    return host;
  }],
  ['Versus setup', async (host) => {
    const { arcadeVersusScreen } = await import('./arcade-versus');
    const { deps } = await import('./arcade-versus-test-helpers');
    arcadeVersusScreen(deps()).mount(host);
    return host;
  }],
  ['World Tour pick', async (host, calls) => {
    const { tourPickView } = await import('@ui/screens/tour');
    const { CHARACTERS } = await import('@core/index');
    host.append(tourPickView({ races: CHARACTERS.slice(0, 3).map((c) => c.id), current: ['', '', ''], onStart: (v) => calls.push(JSON.stringify(v)) }));
    const start = host.querySelector<HTMLButtonElement>('#tourStart');
    start?.addEventListener('click', () => calls.push('start'));
    return host;
  }],
  ['Settings', async (host) => {
    const { settingsScreen } = await import('@ui/screens/settings');
    const { fakeStore } = await import('@ui/screens/settings-kit');
    settingsScreen(fakeStore()).mount(host);
    return host;
  }],
  ['Help', async (host) => {
    const { helpScreen } = await import('@ui/screens/help');
    helpScreen().mount(host);
    return host;
  }],
  ['pause menu', async (_host, calls) => {
    const { createPauseDialog, PAUSE_OVERLAY_ID } = await import('../a11y/pause-dialog');
    createPauseDialog({
      onResume: () => calls.push('resume'), onPause: () => calls.push('pause'),
      onRestart: () => calls.push('restart'), onTester: () => calls.push('tester'),
    });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', cancelable: true }));
    const overlay = document.getElementById(PAUSE_OVERLAY_ID);
    if (overlay === null) throw new Error('pause overlay missing');
    return overlay;
  }],
];

describe('the main screens on a translated page', () => {
  it.each(SCREENS)('%s is used the same way', async (_name, mount) => {
    const errors: unknown[] = [];
    const note = (e: ErrorEvent): void => { errors.push(e.error ?? e.message); };
    window.addEventListener('error', note);
    const plain = await run(mount, false);
    const translated = await run(mount, true);
    window.removeEventListener('error', note);
    expect(errors).toEqual([]);
    expect(plain.states.length).toBeGreaterThan(0);
    expect(translated).toEqual(plain);
  }, 240_000);
});
