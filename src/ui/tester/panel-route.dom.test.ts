// @vitest-environment happy-dom
// Back with the tester panel open must not leave its modal over the page the player lands on (back-closes-tester-panel-1229).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { navigateHash } from '@ui/dom';
import { defaultScreens, startRouter, type ScreenTable } from '@ui/router';
import { createLocalSaveStore } from '../../game/platform/storage/local-save-store';
import { createMemoryStorage } from '../../game/platform/storage/save-store';
import { TesterSession, createTesterStore } from '../../game/platform/tester/session';
import { installTesterUi, requestOpenTesterPanel } from './install';
import { closeTesterPanel, isTesterPanelOpen } from './panel';

/** Waits for the router to have drawn the page with this heading. */
const drawn = (title: string): Promise<void> =>
  vi.waitFor(() => {
    expect(document.querySelector('#menu h1')?.textContent).toBe(title);
  });

let off: () => void = () => undefined;
let stop: () => void = () => undefined;

/** A screen with a heading of its own, as every menu page has. */
function page(title: string): ScreenTable['main'] {
  return () => ({
    mount: (el: HTMLElement) => {
      const menu = document.createElement('div');
      menu.id = 'menu';
      const h1 = document.createElement('h1');
      h1.textContent = title;
      const opener = document.createElement('button');
      menu.append(h1, opener);
      el.replaceChildren(menu);
    },
    unmount: () => undefined,
  });
}

beforeEach(async () => {
  window.location.hash = '';
  const host = document.createElement('main');
  document.body.append(host);
  const real = createMemoryStorage();
  const session = new TesterSession(undefined, real);
  session.enable();
  off = installTesterUi({ session, store: createTesterStore(createLocalSaveStore(real, () => 7), session, () => 7), now: () => 7 });
  stop = startRouter(host, { ...defaultScreens(), main: page('Main'), settings: page('Settings') });
  navigateHash('main');
  await drawn('Main');
  navigateHash('settings');
  await drawn('Settings');
});

afterEach(() => {
  closeTesterPanel();
  off();
  stop();
  document.body.replaceChildren();
});

describe('the tester panel and the browser Back button', () => {
  it('closes on Back, and the heading of the page arrived at takes the keyboard', async () => {
    document.querySelector<HTMLButtonElement>('#menu button')?.focus();
    requestOpenTesterPanel();
    window.history.back();
    await drawn('Main');
    expect(window.location.hash).toBe('#main');
    expect(isTesterPanelOpen()).toBe(false);
    expect(document.getElementById('testerPanel')).toBeNull();
    expect(document.activeElement).toBe(document.querySelector('#menu h1'));
  });

  it('stays open when the same page is only drawn again', () => {
    requestOpenTesterPanel();
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(isTesterPanelOpen()).toBe(true);
  });
});
