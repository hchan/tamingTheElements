// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { jumpToFightChip, navigateHash } from './dom';

function button(disabled = false): HTMLButtonElement {
  const b = document.createElement('button');
  b.disabled = disabled;
  document.body.append(b);
  return b;
}

describe('navigateHash', () => {
  afterEach(() => {
    window.location.hash = '';
  });

  it('adds the # prefix when missing', () => {
    navigateHash('main');
    expect(window.location.hash).toBe('#main');
  });

  it('keeps an existing # prefix', () => {
    navigateHash('#settings');
    expect(window.location.hash).toBe('#settings');
  });
});

describe('jumpToFightChip', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('builds a non-submitting "Jump to Fight" button', () => {
    const chip = jumpToFightChip([]);
    expect(chip.type).toBe('button');
    expect(chip.textContent).toBe('Jump to Fight');
    expect(chip.classList.contains('vsJumpFight')).toBe(true);
  });

  it('focuses the first enabled target on click', () => {
    const [fight, random] = [button(true), button()];
    jumpToFightChip([fight, random]).click();
    expect(document.activeElement).toBe(random);
  });

  it('focuses the first target when it is enabled', () => {
    const [fight, random] = [button(), button()];
    jumpToFightChip([fight, random]).click();
    expect(document.activeElement).toBe(fight);
  });

  it('does not throw with no targets', () => {
    expect(() => {
      jumpToFightChip([]).click();
    }).not.toThrow();
  });
});
