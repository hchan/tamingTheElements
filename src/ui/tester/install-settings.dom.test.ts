// @vitest-environment happy-dom
// The first Cheats click applies the Full cheat, whose redraw of Settings dropped unsaved choices and the keyboard's place.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMemoryStorage } from '../../game/platform/storage/save-store';
import { createLocalSaveStore } from '../../game/platform/storage/local-save-store';
import { createTesterStore, tester } from '../../game/platform/tester/session';
import { defaultScreens, startRouter } from '../router';
import { settingsScreen } from '../screens/settings';
import { flush } from '../screens/settings-kit';
import { installTesterUi } from './install';

let container: HTMLElement;
let offs: (() => void)[] = [];

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '#settings';
  container = document.createElement('div');
  document.body.append(container);
  const store = createTesterStore(createLocalSaveStore(createMemoryStorage(), () => 7), tester, () => 7);
  offs = [
    installTesterUi({ session: tester, store, now: () => 7 }),
    startRouter(container, { ...defaultScreens(), settings: () => settingsScreen(store) }),
  ];
});

afterEach(() => {
  for (const off of offs) off();
  tester.disable();
  document.body.replaceChildren();
  window.location.hash = '';
});

const box = (): HTMLInputElement => container.querySelector('input[name=reduceMotion]') as HTMLInputElement;

describe('Cheats on Settings', () => {
  it('keeps the unsaved choices and gives the keyboard back to its button', async () => {
    await flush();
    box().click();
    const cheats = container.querySelector<HTMLButtonElement>('#cheatsMenu') as HTMLButtonElement;
    cheats.focus();
    cheats.click();
    await flush();
    document.getElementById('testerClose')?.click();
    expect(box().checked).toBe(true);
    expect(document.activeElement?.id).toBe('testerOptionsMenu');
  });
});
