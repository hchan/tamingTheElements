// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { lazyScreen } from './lazy-screen';
import { onNotice, resetNotices } from '../platform/storage/notices';

describe('lazyScreen', () => {
  it('loads once and runs mount, unmount, mount, unmount in order even when visits overlap', async () => {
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
    await new Promise((r) => setTimeout(r, 0));
    expect(load).toHaveBeenCalledTimes(1);
    expect(log).toEqual(['mount a', 'unmount', 'mount b']);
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
    await new Promise((r) => setTimeout(r, 0));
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
    await new Promise((r) => setTimeout(r, 0));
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
    await new Promise((r) => setTimeout(r, 0));
    expect(location.hash).toBe('#settings');
  });

  it('navigates to the menu when a still-mounted visit fails to load', async () => {
    let reject: (e: Error) => void = () => undefined;
    const load = () => new Promise<object>((_, rej) => { reject = rej; });
    const make = lazyScreen(load, 'X', () => undefined, () => undefined);
    location.hash = '#settings';
    make(null).mount(document.createElement('div'));
    reject(new Error('offline'));
    await new Promise((r) => setTimeout(r, 0));
    expect(location.hash).toBe('#main');
  });

  it('retries the load on the next visit after a failure', async () => {
    const load = vi.fn<() => Promise<object>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({});
    const mount = vi.fn();
    const make = lazyScreen(load, 'X', mount, () => undefined);
    make(null).mount(document.createElement('div'));
    await new Promise((r) => setTimeout(r, 0));
    expect(mount).not.toHaveBeenCalled();
    make(null).mount(document.createElement('div'));
    await new Promise((r) => setTimeout(r, 0));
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
    await new Promise((r) => setTimeout(r, 0));
    expect(location.hash).toBe('#main');
    expect(seen).toEqual(['Versus could not open. Reload the page.']);
    expect(unmount).toHaveBeenCalledTimes(1);
    boom = false;
    const c = document.createElement('div');
    make(null).mount(c);
    await new Promise((r) => setTimeout(r, 0));
    expect(c.textContent).toBe('ok');
  });
});
