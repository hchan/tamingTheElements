// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import type { Screen } from './screen';

const inner = vi.hoisted(() => ({ mount: vi.fn(), unmount: vi.fn() }));
vi.mock('./guide', () => ({ guideContent: (): Screen => inner }));

import { guideScreen } from './guide-lazy';

const flush = async (): Promise<void> => {
  for (let i = 0; i < 50; i++) await Promise.resolve();
};

describe('guideScreen (lazy shell)', () => {
  it('mounts the guide content into the container once the chunk has loaded', async () => {
    inner.mount.mockClear();
    const host = document.createElement('div');
    const s = guideScreen();
    s.mount(host);
    expect(inner.mount).not.toHaveBeenCalled();
    await flush();
    expect(inner.mount).toHaveBeenCalledExactlyOnceWith(host);
  });

  it('unmount forwards to the loaded screen', async () => {
    inner.unmount.mockClear();
    const s = guideScreen();
    s.mount(document.createElement('div'));
    await flush();
    s.unmount();
    expect(inner.unmount).toHaveBeenCalledOnce();
  });

  it('a failed chunk load notifies once and returns to #help; nothing after unmount', async () => {
    vi.resetModules();
    vi.doMock('./guide', () => {
      throw new Error('chunk gone');
    });
    const notices = await import('../../game/platform/storage/notices');
    const spy = vi.spyOn(notices, 'notify').mockImplementation(() => undefined);
    const { guideScreen: fresh } = await import('./guide-lazy');
    window.location.hash = '#other';
    const entries = window.history.length;
    fresh().mount(document.createElement('div'));
    await flush();
    // #help took the failed address over, so Back does not return to it and bounce.
    expect(window.history.length).toBe(entries);
    expect(spy).toHaveBeenCalledExactlyOnceWith('Guide could not load. Reload the page.');
    expect(window.location.hash).toBe('#help');

    spy.mockClear();
    window.location.hash = '#other';
    const s = fresh();
    s.mount(document.createElement('div'));
    s.unmount();
    await flush();
    expect(spy).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('#other');
    vi.doUnmock('./guide');
    spy.mockRestore();
  });

  it('takes its failure notice back when a later visit opens', async () => {
    vi.resetModules();
    const load = vi.fn<() => Promise<unknown>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ guideContent: (): Screen => inner });
    vi.doMock('../../game/platform/retry-load', () => ({ retryLoad: load }));
    const notices = await import('../../game/platform/storage/notices');
    const events: (readonly [string, boolean])[] = [];
    const off = notices.onNotice((m, withdrawn) => events.push([m, withdrawn === true]));
    const { guideScreen: fresh } = await import('./guide-lazy');
    vi.doUnmock('../../game/platform/retry-load'); // the import above keeps it; a failure here must not leak it
    for (let visit = 0; visit < 3; visit++) {
      fresh().mount(document.createElement('div'));
      await flush();
    }
    const words = 'Guide could not load. Reload the page.';
    expect(events).toEqual([[words, false], [words, true]]);
    off();
  });

  it('unmounting before the load finishes cancels the mount', async () => {
    inner.mount.mockClear();
    inner.unmount.mockClear();
    const s = guideScreen();
    s.mount(document.createElement('div'));
    s.unmount();
    await flush();
    expect(inner.mount).not.toHaveBeenCalled();
    expect(inner.unmount).not.toHaveBeenCalled();
  });

  it('a slow chunk says Loading... with a way back to Help, then gives way to the guide', async () => {
    vi.resetModules();
    let arrive: () => void = () => undefined;
    const gate = new Promise<void>((r) => { arrive = r; });
    const mount = vi.fn((c: HTMLElement) => { c.insertAdjacentHTML('beforeend', '<h1>Guide</h1>'); });
    vi.doMock('./guide', async () => {
      await gate;
      return { guideContent: (): Screen => ({ mount, unmount: () => undefined }) };
    });
    const { guideScreen: fresh } = await import('./guide-lazy');
    const host = document.createElement('div');
    document.body.replaceChildren(host);
    vi.useFakeTimers();
    const s = fresh();
    s.mount(host);
    vi.advanceTimersByTime(30_000);
    vi.useRealTimers();
    expect(host.querySelector('h1')?.textContent).toBe('Loading...');
    expect(host.querySelector('a')?.getAttribute('href')).toBe('#help');
    arrive();
    await vi.waitFor(() => { expect(mount).toHaveBeenCalledOnce(); });
    expect(host.textContent).toBe('Guide');
    expect(document.activeElement).toBe(host.querySelector('h1'));
    s.unmount();
    vi.doUnmock('./guide');
  });
});
