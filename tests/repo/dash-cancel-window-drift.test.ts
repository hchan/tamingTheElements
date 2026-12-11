import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DASH_CANCEL_TICKS } from '../../src/core/data/arcade';
import { LINK_WINDOW_TICKS } from '../../src/game/hud/cancel-window';

describe('dash cancel window', () => {
  it('the view copy LINK_WINDOW_TICKS equals the sim DASH_CANCEL_TICKS', () => {
    expect(LINK_WINDOW_TICKS).toBe(DASH_CANCEL_TICKS);
  });
});

describe('dash cancel window source', () => {
  it('cancel-window.ts imports DASH_CANCEL_TICKS from core and has no numeric literal copy', () => {
    const src = readFileSync('src/game/hud/cancel-window.ts', 'utf8');
    expect(src).toMatch(/import\s*\{[^}]*DASH_CANCEL_TICKS[^}]*\}\s*from\s*'@core\/index'/);
    expect(src).not.toMatch(/LINK_WINDOW_TICKS\s*=\s*\d/);
  });
});
