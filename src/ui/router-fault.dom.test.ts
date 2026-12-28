// @vitest-environment happy-dom
/** A menu screen that throws while it is built, shown or closed must leave a page with a way on, never a stuck one. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROUTE_NAMES, SCREEN_FAILED_TITLE, startRouter, type ScreenTable } from './router';
import type { ScreenFactory } from './screens/screen';

const page = (title: string, fail: { mount?: boolean; unmount?: boolean } = {}): ScreenFactory => () => {
  let node: HTMLElement | null = null;
  return {
    mount(c) {
      node = document.createElement('div');
      node.innerHTML = `<h1>${title}</h1>`;
      c.append(node);
      if (fail.mount) throw new Error(`${title} mount`);
    },
    unmount() {
      if (fail.unmount) throw new Error(`${title} unmount`);
      node?.remove();
    },
  };
};

const table = (over: Partial<Record<(typeof ROUTE_NAMES)[number], ScreenFactory>>): ScreenTable =>
  ({ ...Object.fromEntries(ROUTE_NAMES.map((n) => [n, page(n)])), ...over }) as unknown as ScreenTable;

const go = (hash: string): void => {
  window.history.replaceState(null, '', hash);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
};

let container: HTMLElement;
let stop: () => void = () => undefined;
const headings = (): string[] => [...container.querySelectorAll('h1')].map((h) => h.textContent);
const logged = vi.fn();

beforeEach(() => {
  window.history.replaceState(null, '', '#main');
  container = document.createElement('div');
  document.body.append(container);
  logged.mockReset();
  vi.spyOn(console, 'error').mockImplementation(logged);
});
afterEach(() => {
  stop();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('a screen that throws', () => {
  it.each([
    ['its builder', () => { throw new Error('no builder'); }],
    ['mount, half built', page('broken', { mount: true })],
  ])('%s: says so with a way back, logs once, and the next page is clean', (_name, broken) => {
    stop = startRouter(container, table({ wiki: broken }));
    expect(() => { go('#wiki'); }).not.toThrow();
    expect(headings()).toEqual([SCREEN_FAILED_TITLE]);
    expect(container.querySelector('a')?.getAttribute('href')).toBe('#main');
    expect(container.querySelector('a')?.textContent).toBe('Back to menu');
    expect(container.querySelector('button')?.textContent).toBe('Reload page');
    expect(logged).toHaveBeenCalledTimes(1);
    go('#main');
    expect(headings()).toEqual(['main']);
  });

  it('unmount: the player can still leave it, and nothing of it stays', () => {
    stop = startRouter(container, table({ wiki: page('wiki', { unmount: true }) }));
    go('#wiki');
    expect(() => { go('#settings'); }).not.toThrow();
    expect(headings()).toEqual(['settings']);
    go('#main');
    expect(headings()).toEqual(['main']);
    expect(logged).toHaveBeenCalledTimes(1);
  });
});
