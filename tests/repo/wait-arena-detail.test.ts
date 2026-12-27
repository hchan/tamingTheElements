import { runInNewContext } from 'node:vm';
import type { Page } from '@playwright/test';
import { describe, expect, it } from 'vitest';
import { ARENA_WAIT_MS, arenaTimeoutDetail, waitForArena } from '../e2e/support/wait';

/** A page that runs the wait predicate against a fake document, as `waitForFunction` does: a throw or a false ends in a rejection. */
function fakePage(over: { heading?: string; dataCause?: string; ready?: boolean; closed?: boolean }): Page {
  const h = over.heading === undefined ? null : { textContent: over.heading, nextElementSibling: { textContent: 'Part of the game did not load.' }, parentElement: { getAttribute: () => over.dataCause ?? null } };
  const __TTE__ = over.ready ? { scene: 'Arena', arena: { viewsReady: () => true } } : {};
  const context = { window: { __TTE__ }, document: { querySelector: () => h } };
  return {
    isClosed: () => over.closed === true,
    evaluate: () => Promise.resolve('{}'),
    waitForFunction: (predicate: string) =>
      new Promise<void>((resolve, reject) => {
        if (over.closed) reject(new Error('page.waitForFunction: Target page, context or browser has been closed'));
        else if (runInNewContext(predicate, context)) resolve();
        else reject(new Error('page.waitForFunction: Timeout 55000ms exceeded.'));
      }),
  } as unknown as Page;
}

const message = (p: Promise<void>): Promise<string> => p.then(() => 'resolved', (e: unknown) => (e as Error).message);

describe('waitForArena', () => {
  it('passes a ready arena, also with some other alert on screen', async () => {
    expect(await message(waitForArena(fakePage({ ready: true })))).toBe('resolved');
    expect(await message(waitForArena(fakePage({ ready: true, heading: 'Could not save progress' })))).toBe('resolved');
  });
  it('fails with the words on screen when the battle could not start', async () => {
    const m = await message(waitForArena(fakePage({ heading: 'The battle could not start' })));
    expect(m.split('\n')[0]).toBe('The battle could not start: Part of the game did not load.');
    expect(m).not.toContain('timed out');
    expect(m).not.toContain('never became active');
  });
  it('names the file that did not load, from the data-cause of the error page', async () => {
    const dataCause = 'Failed to fetch dynamically imported module: assets/playtest-recorder-abc.js';
    const m = await message(waitForArena(fakePage({ heading: 'The battle could not start', dataCause })));
    expect(m.split('\n')[0]).toBe(`The battle could not start: Part of the game did not load. [cause: ${dataCause}]`);
  });
  it('says the page is closed instead of guessing at the scene', async () => {
    const m = await message(waitForArena(fakePage({ closed: true })));
    expect(m).toContain('the page is already closed');
    expect(m).not.toContain('never became active');
  });
  it('keeps the diagnosis on a plain timeout', async () => {
    const m = await message(waitForArena(fakePage({})));
    expect(m).toContain('timed out after 55000 ms');
    expect(m).toContain('scene=unknown');
  });
});

describe('arenaTimeoutDetail', () => {
  it('names load and a scene that never became Arena', () => {
    expect(arenaTimeoutDetail(12.345, { scene: 'Menu' })).toBe('load1=12.35; scene=Menu (arena scene never became active)');
    expect(arenaTimeoutDetail(1, {})).toContain('scene=unknown');
  });
  it('flags a missing arena hook', () => {
    expect(arenaTimeoutDetail(1, { scene: 'Arena', hasArena: false })).toContain('arena missing');
  });
  it('names the HUD half when rounds is up, the rounds half otherwise', () => {
    expect(arenaTimeoutDetail(3, { scene: 'Arena', hasArena: true, viewsReady: false, roundsDefined: true })).toContain('HUD scene not active');
    expect(arenaTimeoutDetail(3, { scene: 'Arena', hasArena: true, viewsReady: false, roundsDefined: false })).toContain('rounds view undefined');
  });
  it('notes a late ready and tolerates a bad load', () => {
    expect(arenaTimeoutDetail(Number.NaN, { scene: 'Arena', hasArena: true, viewsReady: true })).toBe('load1=?; viewsReady=true (became ready after the timeout)');
  });
});

describe('ARENA_WAIT_MS', () => {
  it('outlasts the 30 s action timeout but fits the 60 s default test timeout', () => {
    expect(ARENA_WAIT_MS).toBeGreaterThan(30_000);
    expect(ARENA_WAIT_MS).toBeLessThan(60_000);
  });
});
