import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// about-heading-empty-bar: the backdrop `background:` shorthand resets the gold-leaf `background-clip: text`, so a transparent text fill
// leaves the About/Settings heading as an empty dark bar. The backdrop rule must set a solid text fill.
const CSS = readFileSync('src/ui/styles/screen-backdrop.css', 'utf8');
const RULE = /\.heading\[data-splash="settings"\][^{]*\{([^}]*)\}/.exec(CSS)?.[1] ?? '';

describe('screen backdrop heading', () => {
  it('draws a solid gold fill over the scrim', () => {
    expect(RULE).toMatch(/background:[^;]*rgb\(8 8 14/);
    expect(RULE).toMatch(/-webkit-text-fill-color:\s*var\(--color-heading\)/);
    expect(RULE).toMatch(/color:\s*var\(--color-heading\)/);
  });
});
