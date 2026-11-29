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
});
