// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jumpToFightChip, navigateHash } from './dom';
import { bodyButton } from './dom-nav-kit';
import { focusHeading } from './keyboard';

afterEach(() => {
  document.body.replaceChildren();
  window.location.hash = '';
});

describe('navigateHash', () => {
  it('prefixes a bare route with #', () => {
    navigateHash('main');
    expect(window.location.hash).toBe('#main');
  });
  it('keeps an already prefixed route', () => {
    navigateHash('#tour');
    expect(window.location.hash).toBe('#tour');
  });
});

describe('jumpToFightChip', () => {
  it('builds a typed button with the chip label', () => {
    const chip = jumpToFightChip([]);
    expect(chip.type).toBe('button');
    expect(chip.textContent).toBe('Jump to Fight');
    expect(chip.className).toContain('vsJumpFight');
  });
  it('focuses the first enabled target', () => {
    const [a, b] = [bodyButton(true), bodyButton()];
    document.body.append(jumpToFightChip([a, b]));
    document.querySelector<HTMLButtonElement>('.vsJumpFight')?.click();
    expect(document.activeElement).toBe(b);
  });
  it('falls back to the first target when all are disabled', () => {
    const [a, b] = [bodyButton(true), bodyButton(true)];
    const focusA = vi.spyOn(a, 'focus');
    const focusB = vi.spyOn(b, 'focus');
    jumpToFightChip([a, b]).click();
    expect(focusA).toHaveBeenCalledTimes(1);
    expect(focusB).not.toHaveBeenCalled();
  });
  it('does nothing with no targets', () => {
    const before = document.activeElement;
    expect(() => { jumpToFightChip([]).click(); }).not.toThrow();
    expect(document.activeElement).toBe(before);
  });
});

describe('focusHeading', () => {
  it('focuses the h1 and makes it programmatically focusable', () => {
    const root = document.createElement('div');
    root.innerHTML = '<p>x</p><h1>Title</h1>';
    document.body.append(root);
    focusHeading(root);
    const h = root.querySelector('h1');
    expect(h?.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(h);
  });
  it('is a no-op without a heading', () => {
    const root = document.createElement('div');
    document.body.append(root);
    expect(() => { focusHeading(root); }).not.toThrow();
    expect(document.activeElement).toBe(document.body);
  });
});
