import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// forced-colors-menu-controls, herotile-focus-outline-not-zero: Windows high contrast must keep focus rings and selection visible.
const read = (f: string): string => readFileSync(resolve(__dirname, '../../src/ui/styles/main', f), 'utf8');
const grid = read('07-hero-grid.css');
const controls = read('02-menu-controls.css');
const forced = (css: string): string => css.slice(css.indexOf('@media (forced-colors: active)'));

describe('forced-colors menu CSS', () => {
  it('hero tile focus rule never uses outline: 0', () => {
    const rule = /\.heroTile:focus-visible \{[^}]*\}/.exec(grid)?.[0] ?? '';
    expect(rule).toContain('outline: 2px solid transparent');
    expect(rule).not.toMatch(/outline:\s*0\b/);
  });
  it('hero tiles get a Highlight outline and a border-based cursor under forced-colors', () => {
    const fc = forced(grid);
    expect(fc).toMatch(/\.heroTile:focus-visible[^}]*outline:\s*2px solid Highlight/);
    expect(fc).toMatch(/\.vsCursor1[^}]*border:\s*3px double Highlight/);
  });
  it('menu buttons get a Highlight focus outline and the selected row a border', () => {
    const fc = forced(controls);
    expect(fc).toMatch(/button\.menuButton:focus-visible[^}]*outline:\s*2px solid Highlight/);
    expect(fc).toMatch(/\.selectedGarrisonRow\s*\{[^}]*border:\s*2px solid Highlight/);
  });
});
