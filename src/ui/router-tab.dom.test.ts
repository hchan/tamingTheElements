// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { ROUTE_NAMES, startRouter, type ScreenTable } from './router';
import type { ScreenFactory } from './screens/screen';
import { pressTab } from './tab-wrap-kit';

afterEach(() => {
  document.body.replaceChildren();
  window.location.hash = '';
});

describe('startRouter Tab backstop', () => {
  it('Tab never falls to the BODY stop on a screen without its own wrap (about, guide, garrison, ...)', async () => {
    const blank: ScreenFactory = () => ({ mount() {}, unmount() {} });
    const screens = Object.fromEntries(ROUTE_NAMES.map((n) => [n, blank])) as unknown as ScreenTable;
    const plain: ScreenFactory = () => {
      let node: HTMLElement | null = null;
      return {
        mount(c) {
          node = document.createElement('div');
          node.innerHTML = '<h1 tabindex="-1">Plain</h1><a href="#main" id="p1">a</a><button id="p2">b</button>';
          c.append(node);
        },
        unmount() { node?.remove(); },
      };
    };
    (screens as { about: ScreenFactory }).about = plain;
    const container = document.createElement('div');
    document.body.append(container);
    const stop = startRouter(container, screens);
    window.location.hash = '#about';
    await new Promise<void>((r) => { window.addEventListener('hashchange', () => { r(); }, { once: true }); });
    container.querySelector<HTMLElement>('#p2')?.focus();
    expect(pressTab(false)).toBe(true);
    expect(document.activeElement?.id).toBe('p1');
    expect(pressTab(true)).toBe(true);
    expect(document.activeElement?.id).toBe('p2');
    // Focus lost to the BODY (a clicked button removed itself): Tab re-enters the screen.
    (document.activeElement as HTMLElement).blur();
    expect(pressTab(false)).toBe(true);
    expect(document.activeElement?.id).toBe('p1');
    stop();
    (document.activeElement as HTMLElement).blur();
    expect(pressTab(false)).toBe(false);
  });

});
