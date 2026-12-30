// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { defaultScreens, startRouter } from '@ui/router';
import { lazyScreen } from './lazy-screen';
import { flushMacrotask } from './flow-kit';
import { onNotice, resetNotices } from '../platform/storage/notices';

describe('lazyScreen', () => {
  it('loads once, and a visit left before the load builds nothing while the next one mounts', async () => {
    const log: string[] = [];
    const load = vi.fn(() => Promise.resolve({ id: 'm' }));
    const make = lazyScreen(
      load,
      'X',
      (_m, c) => { log.push(`mount ${c.id}`); },
      () => { log.push('unmount'); },
    );
    const a = document.createElement('div');
    a.id = 'a';
    const b = document.createElement('div');
    b.id = 'b';
    const s1 = make(null);
    s1.mount(a);
    s1.unmount();
    const s2 = make(null);
    s2.mount(b);
    await flushMacrotask();
    expect(load).toHaveBeenCalledTimes(1);
    expect(log).toEqual(['mount b']);
  });

  it('takes its page down as it is left, so the next page gets the keyboard and keeps it', async () => {
    let node: HTMLElement | undefined;
    const make = lazyScreen(
      () => Promise.resolve({}),
      'X',
      (_m, c) => { node = document.createElement('div'); node.innerHTML = '<h1>Lazy page</h1>'; c.append(node); },
      () => { node?.remove(); },
    );
    const host = document.createElement('div');
    document.body.append(host);
    location.hash = '#training';
    const stop = startRouter(host, { ...defaultScreens(), training: make });
    await flushMacrotask();
    location.hash = '#storyMode';
    await flushMacrotask();
    expect([...host.querySelectorAll('h1')].map((h) => h.textContent)).toEqual(['Story Mode']);
    expect(document.activeElement).toBe(host.querySelector('h1'));
    stop();
    host.remove();
  });

  it('focuses the heading once the lazy mount adds it when focus was lost to body', async () => {
    const make = lazyScreen(
      () => Promise.resolve({}),
      'X',
      (_m, c) => { c.innerHTML = '<h1>T</h1><button>b</button>'; },
      () => undefined,
    );
    const host = document.createElement('div');
    document.body.append(host);
    const old = document.createElement('button');
    host.append(old);
    old.focus();
    old.remove();
    const c = document.createElement('div');
    host.append(c);
    make(null).mount(c);
    await flushMacrotask();
    expect(document.activeElement).toBe(c.querySelector('h1'));
  });

  it('does not steal focus a screen moved itself', async () => {
    const make = lazyScreen(
      () => Promise.resolve({}),
      'X',
      (_m, c) => { c.innerHTML = '<h1>T</h1><button id="mine">b</button>'; c.querySelector<HTMLElement>('#mine')?.focus(); },
      () => undefined,
    );
    const c = document.createElement('div');
    document.body.append(c);
    make(null).mount(c);
    await flushMacrotask();
    expect(document.activeElement?.id).toBe('mine');
  });

  it('does not navigate to the menu when the visit was left before the load failed', async () => {
    let reject: (e: Error) => void = () => undefined;
    const load = () => new Promise<object>((_, rej) => { reject = rej; });
    const make = lazyScreen(load, 'X', () => undefined, () => undefined);
    location.hash = '#settings';
    const s = make(null);
    s.mount(document.createElement('div'));
    s.unmount();
    reject(new Error('offline'));
    await flushMacrotask();
    expect(location.hash).toBe('#settings');
  });

  it('navigates to the menu when a still-mounted visit fails to load', async () => {
    let reject: (e: Error) => void = () => undefined;
    const load = () => new Promise<object>((_, rej) => { reject = rej; });
    const make = lazyScreen(load, 'X', () => undefined, () => undefined);
    location.hash = '#settings';
    make(null).mount(document.createElement('div'));
    reject(new Error('offline'));
    await flushMacrotask();
    expect(location.hash).toBe('#main');
  });

  it('takes the failed screen out of the history, so Back does not return to it and bounce', async () => {
    let reject: (e: Error) => void = () => undefined;
    const load = () => new Promise<object>((_, rej) => { reject = rej; });
    const make = lazyScreen(load, 'X', () => undefined, () => undefined);
    location.hash = '#versus';
    const entries = history.length;
    make(null).mount(document.createElement('div'));
    reject(new Error('offline'));
    await flushMacrotask();
    expect(location.hash).toBe('#main');
    expect(history.length).toBe(entries);
  });

  it('retries the load on the next visit after a failure', async () => {
    const load = vi.fn<() => Promise<object>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({});
    const mount = vi.fn();
    const make = lazyScreen(load, 'X', mount, () => undefined);
    make(null).mount(document.createElement('div'));
    await flushMacrotask();
    expect(mount).not.toHaveBeenCalled();
    make(null).mount(document.createElement('div'));
    await flushMacrotask();
    expect(load).toHaveBeenCalledTimes(2);
    expect(mount).toHaveBeenCalledTimes(1);
  });

  // Vitest fails the run on an unhandled rejection, so a leaked one would fail this test too.
  it('reports a throwing mount, returns to the menu, and lets a later visit mount', async () => {
    resetNotices();
    const seen: string[] = [];
    onNotice((m) => seen.push(m));
    let boom = true;
    const unmount = vi.fn();
    const make = lazyScreen(
      () => Promise.resolve({}),
      'Versus',
      (_m, c) => {
        if (boom) throw new Error('boom');
        c.textContent = 'ok';
      },
      unmount,
    );
    location.hash = '#versus';
    make(null).mount(document.createElement('div'));
    await flushMacrotask();
    expect(location.hash).toBe('#main');
    expect(seen).toEqual(['Versus could not open. Reload the page.']);
    expect(unmount).toHaveBeenCalledTimes(1);
    boom = false;
    const c = document.createElement('div');
    make(null).mount(c);
    await flushMacrotask();
    expect(c.textContent).toBe('ok');
  });

  it('takes its failure notice back when a later visit opens', async () => {
    resetNotices();
    const events: (readonly [string, boolean])[] = [];
    onNotice((m, withdrawn) => events.push([m, withdrawn === true]));
    const load = vi.fn<() => Promise<object>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({});
    const make = lazyScreen(load, 'X', () => undefined, () => undefined);
    for (let visit = 0; visit < 3; visit++) {
      make(null).mount(document.createElement('div'));
      await flushMacrotask();
    }
    const words = 'X could not load. Reload the page.';
    expect(events).toEqual([[words, false], [words, true]]);
  });

  it('builds nothing for a screen left while its code was loading, so the menu keeps the keyboard', async () => {
    let resolve: (m: object) => void = () => undefined;
    const c = document.createElement('div');
    const menuButton = document.createElement('button');
    c.append(menuButton);
    document.body.append(c);
    const mount = vi.fn((_m: object, host: HTMLElement) => {
      const h = document.createElement('h1');
      h.tabIndex = -1;
      host.append(h);
      h.focus();
    });
    const make = lazyScreen(() => new Promise<object>((r) => { resolve = r; }), 'X', mount, () => { c.querySelector('h1')?.remove(); });
    const s = make(null);
    s.mount(c);
    s.unmount();
    menuButton.focus();
    resolve({});
    await flushMacrotask();
    expect(mount).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(menuButton);
  });

  const dropped = (): Error => new TypeError('Failed to fetch dynamically imported module: assets/x-abc.js');
  /** Longer than the pause before the second try. */
  const settle = (): Promise<void> => new Promise((done) => { setTimeout(done, 600); });

  /** A visit to a screen named X from #settings; returns what mounted, unmounted and was said. */
  function visit(load: () => Promise<object>): { c: HTMLElement; log: string[]; said: string[]; leave: () => void } {
    resetNotices();
    const said: string[] = [];
    onNotice((m) => said.push(m));
    const log: string[] = [];
    const make = lazyScreen(load, 'X', (_m, c) => { log.push('mount'); c.textContent = 'screen'; }, () => { log.push('unmount'); c.replaceChildren(); });
    const c = document.createElement('div');
    location.hash = '#settings';
    const s = make(null);
    s.mount(c);
    return { c, log, said, leave: () => { s.unmount(); } };
  }

  it('tries a dropped chunk once more and mounts the screen once, with no notice', async () => {
    const load = vi.fn<() => Promise<object>>().mockRejectedValueOnce(dropped()).mockResolvedValue({});
    const v = visit(load);
    await settle();
    expect(load).toHaveBeenCalledTimes(2);
    expect(v.log).toEqual(['mount']);
    expect(v.said).toEqual([]);
    expect(location.hash).toBe('#settings');
  });

  it('says once that the screen could not load when the second try fails too', async () => {
    const load = vi.fn<() => Promise<object>>().mockImplementation(() => Promise.reject(dropped()));
    const v = visit(load);
    await settle();
    expect(load).toHaveBeenCalledTimes(2);
    expect(v.log).toEqual([]);
    expect(v.said).toEqual(['X could not load. Reload the page.']);
    expect(location.hash).toBe('#main');
  });

  it('leaves nothing mounted when the screen is left before the second try', async () => {
    const load = vi.fn<() => Promise<object>>().mockRejectedValueOnce(dropped()).mockResolvedValue({});
    const v = visit(load);
    await flushMacrotask();
    v.leave();
    await settle();
    expect(v.log).toEqual([]);
    expect(v.c.childNodes).toHaveLength(0);
    expect(location.hash).toBe('#settings');
  });

  it('says Loading... with a way back while a slow chunk is on its way, then shows the screen with focus on it', async () => {
    let resolve: (m: object) => void = () => undefined;
    const c = document.createElement('div');
    document.body.replaceChildren(c);
    const make = lazyScreen(
      () => new Promise<object>((r) => { resolve = r; }),
      'X',
      (_m, host) => { host.insertAdjacentHTML('beforeend', '<h1>Screen</h1>'); },
      () => undefined,
      () => '#help',
    );
    vi.useFakeTimers();
    make(null).mount(c);
    vi.advanceTimersByTime(30_000);
    vi.useRealTimers();
    expect(c.querySelector('h1')?.textContent).toBe('Loading...');
    expect(c.querySelector('a')?.getAttribute('href')).toBe('#help');
    resolve({});
    await flushMacrotask();
    expect(c.textContent).toBe('Screen');
    expect(document.activeElement).toBe(c.querySelector('h1'));
  });

  it('takes Loading... away when the player leaves, and the late chunk draws nothing', async () => {
    let resolve: (m: object) => void = () => undefined;
    const c = document.createElement('div');
    const mount = vi.fn();
    const make = lazyScreen(() => new Promise<object>((r) => { resolve = r; }), 'X', mount, () => undefined);
    vi.useFakeTimers();
    const s = make(null);
    s.mount(c);
    vi.advanceTimersByTime(30_000);
    expect(c.textContent).toContain('Loading...');
    s.unmount();
    vi.useRealTimers();
    expect(c.childNodes).toHaveLength(0);
    resolve({});
    await flushMacrotask();
    expect(mount).not.toHaveBeenCalled();
    expect(c.childNodes).toHaveLength(0);
  });
});
