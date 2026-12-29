// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SIM_VERSION } from '@core/index';
import { GENERIC_TEXT as MODEL_GENERIC } from './online-quick-model';
import { restingSec as clientRestingSec } from '../net/ws/online-client';
import type { QuickDeps } from './online-quick-deps';
import { memoryStorage } from './online-quick-kit';

const noop = (): void => undefined;
const h$ = vi.hoisted(() => ({ made: 0, webgl: true }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => h$.webgl }));

function fakeDeps(): QuickDeps {
  return {
    client: () => { throw new Error('no network'); },
    simVersion: SIM_VERSION,
    now: () => 0,
    wallNow: () => 0,
    after: () => noop,
    storage: memoryStorage(),
  };
}

vi.mock('./online-quick-deps', async (orig) => {
  const real = await orig<typeof import('./online-quick-deps')>();
  return {
    ...real,
    browserDeps: (): QuickDeps => {
      h$.made++;
      return fakeDeps();
    },
  };
});

import { GENERIC_TEXT, mountQuickMatch, quickMatchScreen, restingSec, unmountQuickMatch } from './online-quick';

afterEach(() => { unmountQuickMatch(); document.body.replaceChildren(); h$.made = 0; h$.webgl = true; });

describe('online-quick module', () => {
  it('re-exports the model text and the client restingSec', () => {
    expect(GENERIC_TEXT).toBe(MODEL_GENERIC);
    expect(restingSec).toBe(clientRestingSec);
  });

  it('mountQuickMatch mounts one screen and replaces it on the next call', () => {
    const host = document.createElement('div');
    document.body.append(host);
    mountQuickMatch(host);
    expect(host.querySelectorAll('#quickFind')).toHaveLength(1);
    mountQuickMatch(host);
    expect(host.querySelectorAll('#quickFind')).toHaveLength(1);
    expect(h$.made).toBe(2);
  });

  it('without the graphics for a fight says so and finds no opponent to leave in the lurch', () => {
    const host = document.createElement('div');
    document.body.append(host);
    h$.webgl = false;
    mountQuickMatch(host);
    expect(host.querySelector('[role="alert"] h1')?.textContent).toBe('WebGL is required');
    expect(host.querySelector('#quickFind')).toBeNull();
    expect(h$.made).toBe(0);
  });

  it('unmountQuickMatch removes the screen and is safe to repeat', () => {
    const host = document.createElement('div');
    document.body.append(host);
    mountQuickMatch(host);
    unmountQuickMatch();
    expect(host.querySelector('#quickFind')).toBeNull();
    expect(() => { unmountQuickMatch(); }).not.toThrow();
  });

  it('a screen unmount empties its host and a later pagehide does nothing', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const s = quickMatchScreen(fakeDeps());
    s.mount(host);
    expect(host.children).toHaveLength(1);
    const spy = vi.spyOn(window, 'removeEventListener');
    s.unmount();
    expect(host.children).toHaveLength(0);
    expect(spy.mock.calls.some((c) => c[0] === 'pagehide')).toBe(true);
    spy.mockRestore();
  });
});
