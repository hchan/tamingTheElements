// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ROUTE_NAMES, startRouter, type ScreenTable } from './router';
import type { ScreenFactory } from './screens/screen';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  window.location.hash = '';
});

const headed: ScreenFactory = () => {
  let node: HTMLElement | null = null;
  return {
    mount(c) {
      node = document.createElement('div');
      node.innerHTML = '<h1>Title</h1>';
      c.append(node);
    },
    unmount() { node?.remove(); },
  };
};

const nextHash = (hash: string): Promise<void> => {
  const done = new Promise<void>((r) => { window.addEventListener('hashchange', () => { r(); }, { once: true }); });
  window.location.hash = hash;
  return done;
};

describe('startRouter scroll to top', () => {
  it('scrolls to (0, 0) after every mount and focuses the heading with preventScroll', async () => {
    const screens = Object.fromEntries(ROUTE_NAMES.map((n) => [n, headed])) as unknown as ScreenTable;
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    const container = document.createElement('div');
    document.body.append(container);
    const stop = startRouter(container, screens);

    for (const hash of ['#settings', '#keyBindings']) {
      scrollTo.mockClear();
      focus.mockClear();
      await nextHash(hash);
      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    }
    stop();
  });
});
