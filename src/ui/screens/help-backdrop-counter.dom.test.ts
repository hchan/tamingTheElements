// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSplashIndexCache } from '../../game/platform/splash-art';
import { HELP_SPLASH_COUNTER_KEY, helpBackdrop } from './help-backdrop';

import { allowDisabledFileLoads, flushMicrotasks, stubIndexFetch } from './splash-backdrop-testkit';

allowDisabledFileLoads();

beforeEach(() => { sessionStorage.clear(); resetSplashIndexCache(); });
afterEach(() => { document.body.replaceChildren(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('Help header rotation counter recovery', () => {
  it.each([
    ['abc', '1'],
    ['-3', '1'],
    ['2.7', '3'],
    ['Infinity', '1'],
  ])('stored %j leaves %j after one visit', async (stored, next) => {
    stubIndexFetch({});
    sessionStorage.setItem(HELP_SPLASH_COUNTER_KEY, stored);
    helpBackdrop(document.createElement('header'));
    await flushMicrotasks(8);
    expect(sessionStorage.getItem(HELP_SPLASH_COUNTER_KEY)).toBe(next);
  });

  it('a huge stored counter resets so the value keeps changing', async () => {
    stubIndexFetch({});
    sessionStorage.setItem(HELP_SPLASH_COUNTER_KEY, '1e21');
    helpBackdrop(document.createElement('header'));
    await flushMicrotasks(8);
    const first = sessionStorage.getItem(HELP_SPLASH_COUNTER_KEY);
    helpBackdrop(document.createElement('header'));
    await flushMicrotasks(8);
    expect(sessionStorage.getItem(HELP_SPLASH_COUNTER_KEY)).not.toBe(first);
    expect(first).toBe('1');
  });

  it.each(['getItem', 'setItem'] as const)('still shows a backdrop when sessionStorage.%s throws', async (method) => {
    stubIndexFetch({});
    vi.spyOn(sessionStorage, method).mockImplementation(() => { throw new Error('denied'); });
    const node = document.createElement('header');
    expect(() => { helpBackdrop(node); }).not.toThrow();
    await flushMicrotasks(8);
    expect(node.style.getPropertyValue('--splash-bg')).toContain('arena-');
  });
});
