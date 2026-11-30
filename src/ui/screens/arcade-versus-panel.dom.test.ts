// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount } from './arcade-versus-kit';

afterEach(() => {
  document.body.replaceChildren();
});

describe('Versus hero panel', () => {
  it('is hidden until the player picks a hero, then shown', () => {
    mount(vi.fn(), { size: '1' });
    const panel = document.querySelector<HTMLElement>('#arcadePick .heroPanel');
    expect(panel).not.toBeNull();
    expect(panel?.hidden).toBe(true);
    document.querySelectorAll<HTMLButtonElement>('.heroTile')[1]?.click();
    expect(panel?.hidden).toBe(false);
    expect(panel?.textContent ?? '').not.toMatch(/capture|classic|ruleset|arcade/i);
  });

  // happy-dom has no layout, so pin the rule that stops the 800x600 collapse (the Computer stack was ~130 px wide and its detail 0 px).
  it('lets the narrow Computer row and the hero panel wrap their text (800x600)', async () => {
    const fsSpecifier = 'node:fs';
    const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as {
      readFileSync: (path: string, encoding: 'utf8') => string;
    };
    const css = readFileSync('src/ui/styles/picker-compact.css', 'utf8');
    expect(css).toMatch(/#arcadePick \.teamStack \.tsRow\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(css).toMatch(/#arcadePick \.teamStack \.tsDetail\s*\{[^}]*flex:\s*1 1 100%/);
    expect(css).toMatch(/#arcadePick \.heroPanel \.heroTop\s*\{[^}]*flex-wrap:\s*wrap/);
  });
});
