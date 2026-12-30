// @vitest-environment happy-dom
// Back and Escape return to the screen the player opened a page from (unreachable-screens-audit-1224).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { APP_TITLE, defaultScreens, startRouter } from './router';

let container: HTMLElement;
let stop: (() => void) | null = null;

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '';
  container = document.createElement('div');
  document.body.append(container);
});

afterEach(() => {
  stop?.();
  stop = null;
  container.remove();
});

const goto = (hash: string): Promise<void> =>
  new Promise((resolve) => {
    window.addEventListener('hashchange', () => { resolve(); }, { once: true });
    window.location.hash = hash;
  });

const backHref = (): string | null | undefined =>
  [...container.querySelectorAll('a')].find((a) => a.textContent === 'Back')?.getAttribute('href');

async function pressEscape(): Promise<string> {
  const changed = new Promise<void>((resolve) => {
    window.addEventListener('hashchange', () => { resolve(); }, { once: true });
  });
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  await changed;
  return window.location.hash;
}

describe('Back and Escape return where the player came from', () => {
  it.each([
    ['help', 'about'],
    ['help', 'keyBindings'],
    ['settings', 'keyBindings'],
  ])('opened from %s, %s goes back there', async (from, page) => {
    stop = startRouter(container, defaultScreens());
    await goto(`#${from}`);
    await goto(`#${page}`);
    expect(backHref()).toBe(`#${from}`);
    expect(await pressEscape()).toBe(`#${from}`);
  });

  it.each(['about', 'keyBindings'])('%s opened by its address goes back to the main menu', async (page) => {
    stop = startRouter(container, defaultScreens());
    await goto('#help');
    await goto(`#${page}`);
    await goto('#main');
    await goto(`#${page}`);
    expect(backHref()).toBe('#main');
    expect(await pressEscape()).toBe('#main');
  });

  it('Training is a Help page: Escape goes to Help, like its Back link', async () => {
    stop = startRouter(container, defaultScreens());
    await goto('#help');
    await goto('#training');
    expect(await pressEscape()).toBe('#help');
  });

  it('the typed #exit address shows the main menu, not an empty page', async () => {
    stop = startRouter(container, defaultScreens());
    await goto('#exit');
    expect([...container.querySelectorAll('h1')].map((h) => h.textContent)).not.toContain('Exit');
    expect(document.title).toBe(APP_TITLE);
  });
});
