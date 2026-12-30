// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountNoticeBanner } from './notice-banner';
import { showErrorScreen, showReloadScreen } from '../boot/error-screen';
import { OFFLINE_ADVICE } from '../platform/reload-advice';
import { notify } from '../platform/storage/notices';
import { startRouter, type ScreenTable } from '../../ui/router';
import { helpScreen } from '../../ui/screens/help';
import { keyBindingsScreen } from '../../ui/screens/key-bindings';

vi.mock('../../ui/screens/help-board', () => { throw new Error('chunk gone'); });
vi.mock('../../ui/screens/pad-bindings-section', () => { throw new Error('chunk gone'); });

const stops: (() => void)[] = [];
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  window.location.hash = '';
});

// Every line that says to reload and stays on a page.
const lines: [string, (root: HTMLElement) => void][] = [
  ['a missing part', (root) => { showErrorScreen(root, 'The battle could not start', 'Failed to fetch dynamically imported module: x'); }],
  ['a reload screen', (root) => { showReloadScreen(root, 'T', 'Part of the game did not load. Reload the page to fix it.'); }],
  ['a page that threw', (root) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const screens = new Proxy({}, { get: () => () => { throw new Error('boom'); } }) as ScreenTable;
    stops.push(startRouter(root, screens));
  }],
  ['Help, The Board', (root) => { helpScreen().mount(root); }],
  ['Key Bindings, gamepad', (root) => { keyBindingsScreen().mount(root); }],
  ['the notice banner', () => {
    stops.push(mountNoticeBanner(document, vi.fn()));
    notify('Versus could not load. Reload the page.');
  }],
];

describe('reload advice follows the connection', () => {
  for (const [name, mount] of lines) {
    for (const startsUp of [false, true]) {
      it(`${name}: raised ${startsUp ? 'online, then the connection drops' : 'offline, then the connection returns'}`, async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const onLine = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(startsUp);
        const root = document.createElement('div');
        document.body.append(root);
        mount(root);
        const says = (up: boolean): void => {
          const text = document.body.textContent;
          expect(text.includes(OFFLINE_ADVICE)).toBe(!up);
          expect(/Reload the page[^.]*\./.test(text.replace(OFFLINE_ADVICE, ''))).toBe(up);
        };
        await vi.waitFor(() => { says(startsUp); }, { timeout: 5000 });
        onLine.mockReturnValue(!startsUp);
        window.dispatchEvent(new Event(startsUp ? 'offline' : 'online'));
        says(!startsUp);
      });
    }
  }
});
