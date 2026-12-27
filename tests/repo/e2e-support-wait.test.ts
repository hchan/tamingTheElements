import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Page } from '@playwright/test';
import { appSnapshot, frames, framesN, waitFor } from '../e2e/support/wait';

interface Fake {
  page: Page;
  evaluate: ReturnType<typeof vi.fn>;
  waitForFunction: ReturnType<typeof vi.fn>;
}
function fakePage(over: { evaluate?: (s: string) => unknown; waitForFunction?: (...a: unknown[]) => unknown } = {}): Fake {
  const evaluate = vi.fn(over.evaluate ?? (() => Promise.resolve('ok')));
  const waitForFunction = vi.fn(over.waitForFunction ?? (() => Promise.resolve()));
  return { page: { evaluate, waitForFunction, isClosed: () => false } as unknown as Page, evaluate, waitForFunction };
}

async function failure(p: Promise<void>): Promise<Error> {
  try {
    await p;
  } catch (e) {
    return e as Error;
  }
  throw new Error('expected rejection');
}

afterEach(() => {
  vi.useRealTimers();
});

describe('e2e support wait helpers', () => {
  it('appSnapshot returns the page string on success', async () => {
    const f = fakePage({ evaluate: () => Promise.resolve('{"ready":true}') });
    expect(await appSnapshot(f.page)).toBe('{"ready":true}');
  });

  it('appSnapshot turns a page rejection into a short message, never rejecting', async () => {
    const f = fakePage({ evaluate: () => Promise.reject(new Error('x'.repeat(200))) });
    const s = await appSnapshot(f.page);
    expect(s.startsWith('snapshot unavailable (Error: ')).toBe(true);
    expect(s.length).toBeLessThan(120);
  });

  it('appSnapshot gives up after the guard time when the page hangs', async () => {
    vi.useFakeTimers();
    const f = fakePage({ evaluate: () => new Promise(() => undefined) });
    const p = appSnapshot(f.page, 500);
    await vi.advanceTimersByTimeAsync(500);
    expect(await p).toBe('snapshot unavailable (page busy or closed)');
  });

  it('appSnapshot survives a synchronous throw from evaluate', async () => {
    const f = fakePage({
      evaluate: () => {
        throw new Error('closed');
      },
    });
    expect(await appSnapshot(f.page)).toBe('snapshot unavailable');
  });

  it('frames waits two requestAnimationFrame callbacks page-side', async () => {
    const f = fakePage();
    await frames(f.page);
    expect(f.evaluate).toHaveBeenCalledTimes(1);
    const code = String(f.evaluate.mock.calls[0]?.[0]);
    expect(code.match(/requestAnimationFrame/g)?.length).toBe(2);
  });

  it('framesN embeds the frame count', async () => {
    const f = fakePage();
    await framesN(f.page, 7);
    expect(String(f.evaluate.mock.calls[0]?.[0])).toContain('let n = 7;');
  });

  it('waitFor resolves and passes the predicate; omits options without a timeout', async () => {
    const f = fakePage();
    await waitFor(f.page, 'thing', 'window.x');
    expect(f.waitForFunction).toHaveBeenCalledWith('window.x', undefined, undefined);
    await waitFor(f.page, 'thing', 'window.x', { timeout: 1234 }); // timeout-floor-ok: option passed to a fake page, not a per-test timeout
    expect(f.waitForFunction).toHaveBeenLastCalledWith('window.x', undefined, { timeout: 1234 }); // timeout-floor-ok: option forwarded to a fake page
  });

  it('waitFor failure names what, predicate, app snapshot and first cause line, keeping the cause', async () => {
    const cause = new Error('Timeout 50ms exceeded\nsecond line');
    const f = fakePage({ waitForFunction: () => Promise.reject(cause), evaluate: () => Promise.resolve('SNAP') });
    const err = await failure(waitFor(f.page, 'the thing', 'window.' + 'p'.repeat(300), { timeout: 50 }));
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toContain('timed out after 50 ms waiting for the thing');
    expect(err.message).toContain('app: SNAP');
    expect(err.message).toContain('cause: Timeout 50ms exceeded');
    expect(err.message).not.toContain('second line');
    expect(err.message).toContain('predicate: window.' + 'p'.repeat(150));
    expect(err.message).not.toContain('p'.repeat(160));
    expect(err.cause).toBe(cause);
  });

  it('waitFor failure without a timeout says the action timeout and uses the cause message', async () => {
    const f = fakePage({ waitForFunction: () => Promise.reject(new Error('boom')) });
    const err = await failure(waitFor(f.page, 'w', 'p'));
    expect(err.message).toContain('timed out after the action timeout waiting for w');
    expect(err.message).toContain('cause: boom');
  });
});
