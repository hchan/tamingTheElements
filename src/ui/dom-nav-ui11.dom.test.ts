// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { jumpToFightChip, navigateHash } from './dom';

beforeEach(() => {
  window.location.hash = '';
});

afterEach(() => {
  document.body.replaceChildren();
  window.location.hash = '';
});

function buttons(...disabled: boolean[]): HTMLButtonElement[] {
  return disabled.map((d, i) => {
    const b = document.createElement('button');
    b.textContent = String(i);
    b.disabled = d;
    document.body.append(b);
    return b;
  });
}

describe('navigateHash', () => {
  it('prefixes a bare route with #', () => {
    navigateHash('versus');
    expect(window.location.hash).toBe('#versus');
  });
  it('keeps an already prefixed route as is', () => {
    navigateHash('#main');
    expect(window.location.hash).toBe('#main');
  });
});

describe('jumpToFightChip', () => {
  it('builds a typed, labelled button', () => {
    const chip = jumpToFightChip([]);
    expect(chip.tagName).toBe('BUTTON');
    expect(chip.type).toBe('button');
    expect(chip.textContent).toBe('Jump to Fight');
    expect(chip.classList.contains('vsJumpFight')).toBe(true);
  });
  it('focuses the first enabled target on click', () => {
    const [fight, random] = buttons(false, false) as [HTMLButtonElement, HTMLButtonElement];
    const chip = jumpToFightChip([fight, random]);
    document.body.prepend(chip);
    chip.click();
    expect(document.activeElement).toBe(fight);
  });
  it('skips a disabled Fight and focuses the next enabled target', () => {
    const [fight, random] = buttons(true, false) as [HTMLButtonElement, HTMLButtonElement];
    const chip = jumpToFightChip([fight, random]);
    document.body.prepend(chip);
    chip.click();
    expect(document.activeElement).toBe(random);
  });
  it('does not throw with no targets', () => {
    const chip = jumpToFightChip([]);
    document.body.prepend(chip);
    expect(() => { chip.click(); }).not.toThrow();
  });
});
