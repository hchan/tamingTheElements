// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installTestHook, type ArenaProbe } from './test-hook';
import { listenerCount, teardown } from './test-hook-support';

afterEach(() => {
  delete window.__TTE__;
  window.location.hash = '';
  document.body.replaceChildren();
});

const hook = (): NonNullable<typeof window.__TTE__> => {
  const h = window.__TTE__;
  if (!h) throw new Error('hook not installed');
  return h;
};

describe('installTestHook', () => {
  it('exposes a ready hook with the version, an empty sfx log and the save loader', async () => {
    const loadSave = vi.fn(() => Promise.resolve(true));
    installTestHook(42, loadSave);
    const h = hook();
    expect(h.ready).toBe(true);
    expect(h.version).toBe(42);
    expect(h.sfxLog).toEqual([]);
    await expect(h.loadSave('{}')).resolves.toBe(true);
    expect(loadSave).toHaveBeenCalledWith('{}');
  });

  it('reports idle defaults when no arena runs', () => {
    installTestHook(1, () => Promise.resolve(false));
    const h = hook();
    expect(h.state()).toEqual({ route: '', mountedRoute: '', scene: undefined, tick: -1, paused: false });
    expect(h.hash()).toBe(0);
    expect(h.net()).toBeUndefined();
    expect(() => { h.step(5); }).not.toThrow();
  });

  it('reads route and mounted route from the page', () => {
    installTestHook(1, () => Promise.resolve(true));
    window.location.hash = '#help';
    const menu = document.createElement('div');
    menu.id = 'menu';
    menu.dataset['mountedRoute'] = '#settings';
    document.body.append(menu);
    expect(hook().state().route).toBe('#help');
    expect(hook().state().mountedRoute).toBe('#settings');
  });

  it('delegates to the live arena probe when one is set', () => {
    installTestHook(1, () => Promise.resolve(true));
    const h = hook();
    const step = vi.fn();
    h.scene = 'Arena';
    h.arena = { tick: 12, paused: true, hash: () => 99, net: () => undefined, step } as unknown as ArenaProbe;
    expect(h.state()).toMatchObject({ scene: 'Arena', tick: 12, paused: true });
    expect(h.hash()).toBe(99);
    h.step(7);
    expect(step).toHaveBeenCalledWith(7);
  });

  it('shares the listener tally and teardown latch with the support module', async () => {
    installTestHook(1, () => Promise.resolve(true));
    const before = listenerCount.n;
    listenerCount.n += 3;
    expect(hook().listeners()).toBe(before + 3);
    listenerCount.n = before;
    expect(hook().settled()).toBe(teardown.settled);
    await expect(hook().settled()).resolves.toBeUndefined();
  });
});
