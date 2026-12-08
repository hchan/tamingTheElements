import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(import.meta.dirname, '../../src/ui/styles/online-ended.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

describe('online-ended.css controls row', () => {
  it('hides the lobby Your-name field so the row fits the 92 px reserved above the arena', () => {
    const hide = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) => /label\.display-name/.test(m[1] ?? '') && /display:\s*none/.test(m[2] ?? ''));
    expect(hide?.[1]).toMatch(/label\.display-name/);
  });
});
