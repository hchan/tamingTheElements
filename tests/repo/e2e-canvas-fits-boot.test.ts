import type { Page } from '@playwright/test';
import { describe, expect, it, vi } from 'vitest';
import { SMOKE_VIEWPORTS, canvasFitsCase } from '../e2e/support/responsive-viewports';

/**
 * A page whose first `lost` loads drop one code file and end on the game's load-failure page (no canvas), as the 1280x720 case did
 * on 5809988. A load that gets through stops the case at the arena wait, which is as far as a fake page goes.
 */
function fakePage(lost: number, errorText = 'net::ERR_NETWORK_CHANGED'): { page: Page; loads: () => number } {
  let loads = 0;
  let onFail: ((r: { url: () => string; failure: () => { errorText: string } }) => void) | undefined;
  const failedLoad = (): boolean => loads <= lost;
  const locator = (selector: string): unknown => {
    const self = {
      or: () => self,
      first: () => self,
      waitFor: () =>
        selector === '#game canvas' && failedLoad() && !orAsked
          ? Promise.reject(new Error("locator.waitFor: Timeout 30000ms exceeded. waiting for locator('#game canvas') to be visible"))
          : Promise.resolve(),
      isVisible: () => Promise.resolve(failedLoad()),
      textContent: () => Promise.resolve('The game could not start'),
      count: () => Promise.resolve(failedLoad() ? 1 : 0),
      getAttribute: () => Promise.resolve('Failed to fetch dynamically imported module: phaser-config.js'),
    };
    let orAsked = false;
    self.or = () => {
      orAsked = true;
      return self;
    };
    return self;
  };
  const page = {
    url: () => 'about:blank',
    on: (event: string, listener: typeof onFail) => {
      if (event === 'requestfailed') onFail = listener;
    },
    off: () => undefined,
    goto: () => {
      loads += 1;
      if (failedLoad()) onFail?.({ url: () => 'http://localhost:1/assets/phaser-config.js', failure: () => ({ errorText }) });
      return Promise.resolve(null);
    },
    locator,
    isClosed: () => true,
    waitForFunction: () => Promise.reject(new Error('booted')),
  } as unknown as Page;
  return { page, loads: () => loads };
}

const vp = SMOKE_VIEWPORTS[0] as (typeof SMOKE_VIEWPORTS)[number];
const failure = (p: Promise<void>): Promise<string> => p.then(() => 'resolved', (e: unknown) => (e as Error).message);

describe('canvas fits boot (flaky-canvas-fits-test-1229)', () => {
  it('loads once more when a code file was lost to a network change, and then reaches the arena', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const f = fakePage(1);
    expect(await failure(canvasFitsCase(f.page, vp))).toContain('booted');
    expect(f.loads()).toBe(2);
    expect(warn.mock.calls[0]?.[0]).toContain('net::ERR_NETWORK_CHANGED /assets/phaser-config.js');
    warn.mockRestore();
  });
  it('names the lost file and does not load again for another kind of failure', async () => {
    const f = fakePage(1, 'net::ERR_ABORTED');
    const message = await failure(canvasFitsCase(f.page, vp));
    expect(message).toContain('The game could not start [cause: Failed to fetch dynamically imported module: phaser-config.js]');
    expect(message).toContain('requests that failed: net::ERR_ABORTED /assets/phaser-config.js');
    expect(f.loads()).toBe(1);
  });
});
