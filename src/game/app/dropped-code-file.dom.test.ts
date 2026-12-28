// @vitest-environment happy-dom
// One dropped request for a code file gets one quiet second try: the Versus fight starts, and only a second failure shows
// the "Part of the game did not load" page.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import './arcade-versus'; // before the helpers: they import it too, and the mocks below import the helpers
import { flushMacrotask } from './flow-kit';
import { ctx, deps, h, installArcadeHooks, phaserConfigMock, submit } from './arcade-versus-test-helpers';

/** `drops` requests for the game chunk fail before one succeeds; `requests` counts them all. */
const net = vi.hoisted(() => ({ drops: 0, requests: 0 }));

vi.mock('../boot/webgl-check', async () => (await import('./arcade-versus-test-helpers')).webglMock());
vi.mock('./arcade-setup', async () => (await import('./arcade-versus-test-helpers')).arcadeSetupMock());

// Vitest wraps what a mock factory throws; hand the real helper the error a browser would give it.
vi.mock('../platform/retry-load', async (orig) => {
  const real = await orig<typeof import('../platform/retry-load')>();
  const bare = <T>(load: () => Promise<T>) => (): Promise<T> => load().catch((e: unknown) => { throw e instanceof Error && e.cause !== undefined ? e.cause : e; });
  return { ...real, retryLoad: <T>(load: () => Promise<T>): Promise<T> => real.retryLoad(bare(load)) };
});

installArcadeHooks();

beforeEach(() => {
  vi.resetModules();
  net.drops = 0;
  net.requests = 0;
  vi.doMock('../boot/phaser-config', () => {
    net.requests++;
    if (net.drops > 0) {
      net.drops--;
      throw new TypeError('Failed to fetch dynamically imported module: assets/phaser-config-abc.js');
    }
    return phaserConfigMock(); // the static import: it records into the `h` this file reads
  });
});

/** Opens Versus and presses Fight; returns the screen. */
async function fight(): Promise<{ unmount(): void }> {
  const { arcadeVersusScreen } = await import('./arcade-versus');
  const screen = arcadeVersusScreen(deps());
  screen.mount(ctx.host);
  submit();
  return screen;
}

const page = (): HTMLElement | null => ctx.host.querySelector<HTMLElement>('[role="alert"]');
/** Longer than the pause before the second try. */
const settle = (): Promise<void> => new Promise((done) => { setTimeout(done, 600); });

describe('a dropped code request when Fight is pressed', () => {
  it('is tried once more and the fight starts, with no error page', async () => {
    net.drops = 1;
    const screen = await fight();
    await vi.waitFor(() => { expect(h.created).toHaveLength(1); }, { timeout: 3000 });
    expect(net.requests).toBe(2);
    expect(page()).toBeNull();
    screen.unmount();
  });

  it('shows the error page once when the second try fails too', async () => {
    net.drops = 2;
    const screen = await fight();
    await vi.waitFor(() => { expect(page()).not.toBeNull(); }, { timeout: 3000 });
    await settle();
    expect(net.requests).toBe(2);
    expect(ctx.host.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(page()?.textContent).toContain('Part of the game did not load');
    expect(h.created).toHaveLength(0);
    screen.unmount();
  });

  it('starts nothing when the screen is left before the second try', async () => {
    net.drops = 1;
    const screen = await fight();
    await vi.waitFor(() => { expect(net.requests).toBe(1); });
    await flushMacrotask();
    screen.unmount();
    ctx.host.replaceChildren();
    await settle();
    expect(net.requests).toBe(2); // the second try did run, and its result was dropped
    expect(h.created).toHaveLength(0);
    expect(ctx.host.childElementCount).toBe(0);
  });

  it('shows the page at once while the browser says it is offline', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    net.drops = 1;
    const screen = await fight();
    await vi.waitFor(() => { expect(page()).not.toBeNull(); }, { timeout: 3000 });
    expect(page()?.textContent).toContain('Your connection is down');
    await settle();
    expect(net.requests).toBe(1);
    screen.unmount();
    online.mockRestore();
  });
});
