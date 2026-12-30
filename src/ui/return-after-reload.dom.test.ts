// @vitest-environment happy-dom
// A reload keeps the history entry: Back on Key Bindings or About still leads to the page it was opened from.
import { afterEach, describe, expect, it, vi } from 'vitest';

let stop: () => void = () => undefined;

afterEach(() => {
  stop();
  document.body.replaceChildren();
});

/** A fresh page: every module is loaded again; the address and history entry stay. */
async function load(): Promise<HTMLElement> {
  stop();
  document.body.replaceChildren();
  vi.resetModules();
  const { startRouter } = await import('./router');
  const root = document.createElement('div');
  document.body.append(root);
  stop = startRouter(root);
  return root;
}

const backHref = (root: HTMLElement): string | null | undefined =>
  [...root.querySelectorAll('a')].find((a) => a.textContent === 'Back')?.getAttribute('href');

/** The router sets `data-mounted-route` once the screen is up (test builds). */
const mounted = (root: HTMLElement, name: string): Promise<void> =>
  vi.waitFor(() => {
    expect(root.dataset.mountedRoute).toBe(`#${name}`);
  });

async function go(root: HTMLElement, hash: string): Promise<void> {
  window.location.hash = hash;
  await mounted(root, hash);
}

describe('Back after a reload', () => {
  it.each([
    ['help', 'about'],
    ['help', 'keyBindings'],
    ['settings', 'keyBindings'],
  ])('from %s to %s still returns there', async (from, to) => {
    window.location.hash = '';
    const root = await load();
    await go(root, from);
    await go(root, to);
    const again = await load();
    await mounted(again, to);
    expect(backHref(again)).toBe(`#${from}`);
  });

  it('a typed address still goes to the main menu', async () => {
    window.location.hash = '';
    const root = await load();
    await go(root, 'help');
    await go(root, 'about');
    await go(root, 'wiki');
    await go(root, 'about');
    const again = await load();
    await mounted(again, 'about');
    expect(backHref(again)).toBe('#main');
  });
});
