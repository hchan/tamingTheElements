import { describe, expect, it } from 'vitest';

import { readCssNoComments } from './css-source';
const css = readCssNoComments('src/ui/styles/online-ended.css');

describe('online-ended.css controls row', () => {
  it('hides the lobby Your-name field so the row fits the 92 px reserved above the arena', () => {
    const hide = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) => /label\.display-name/.test(m[1] ?? '') && /display:\s*none/.test(m[2] ?? ''));
    expect(hide?.[1]).toMatch(/label\.display-name/);
  });
});
