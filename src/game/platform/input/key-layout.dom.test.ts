// @vitest-environment happy-dom
/** What the player reads as a key's name, learnt from their own presses (and Chromium's layout map). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

/** A fresh page load: nothing learnt but what the last visit kept. */
async function boot(nav: object = {}) {
  vi.resetModules();
  const layout = await import('./key-layout');
  const bindings = await import('./bindings');
  const listeners: Parameters<Parameters<typeof layout.watchKeyLayout>[0]['addEventListener']>[1][] = [];
  layout.watchKeyLayout(
    { navigator: nav, addEventListener: (_type, fn) => listeners.push(fn) },
    window.localStorage,
  );
  const type = (code: string, key: string, init: KeyboardEventInit = {}): void => {
    const e = new KeyboardEvent('keydown', { code, key, ...init });
    for (const fn of listeners) fn(e);
  };
  return { name: bindings.codeLabel, type };
}

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  localStorage.clear();
});

describe('key names follow the keyboard layout', () => {
  it('learns what a key prints from a press and keeps it for the next visit', async () => {
    const first = await boot();
    first.type('KeyQ', 'a');
    expect(first.name('KeyQ')).toBe('A');
    const next = await boot();
    expect(next.name('KeyQ')).toBe('A');
    // The other half of the swap, not yet pressed.
    expect(next.name('KeyA')).toBe('Q');
  });

  it('takes the whole layout at once where the browser has a layout map', async () => {
    const page = await boot({ keyboard: { getLayoutMap: () => Promise.resolve(new Map([['KeyZ', 'y'], ['Semicolon', 'ö']])) } });
    await flush();
    expect(page.name('KeyZ')).toBe('Y');
    expect(page.name('Semicolon')).toBe('Ö');
  });

  it('keeps the US name for a press with a modifier, a dead key or another alphabet', async () => {
    const page = await boot();
    page.type('KeyP', 'π', { altKey: true });
    page.type('Digit1', '&');
    page.type('BracketLeft', 'Dead');
    page.type('KeyF', 'а');
    expect([page.name('KeyP'), page.name('Digit1'), page.name('BracketLeft'), page.name('KeyF')]).toEqual(['P', '1', '[', 'F']);
  });

  it('never names two keys with one letter after the player changes layout', async () => {
    const french = await boot();
    french.type('KeyA', 'q');
    french.type('KeyQ', 'a');
    const us = await boot();
    us.type('KeyA', 'a');
    expect(us.name('KeyA')).toBe('A');
    expect(us.name('KeyQ')).toBe('Q');
    const later = await boot();
    expect([later.name('KeyA'), later.name('KeyQ')]).toEqual(['A', 'Q']);
  });

  it('lets two punctuation keys print the same mark', async () => {
    const page = await boot();
    page.type('Minus', '-');
    page.type('Slash', '-');
    expect([page.name('Minus'), page.name('Slash')]).toEqual(['-', '-']);
  });
});
