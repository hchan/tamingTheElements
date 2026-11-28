// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { jumpToFightChip, navigateHash } from './dom';
import { focusHeading } from './keyboard';

afterEach(() => {
  document.body.replaceChildren();
  window.location.hash = '';
});

function button(label: string, disabled = false): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = label;
  b.disabled = disabled;
  document.body.append(b);
  return b;
}

describe('navigateHash', () => {
  it('prefixes a bare route with #', () => {
    navigateHash('main');
    expect(window.location.hash).toBe('#main');
  });

  it('keeps an already prefixed route as is', () => {
    navigateHash('#settings');
    expect(window.location.hash).toBe('#settings');
  });
});

describe('jumpToFightChip', () => {
  it('builds a type=button chip labelled "Jump to Fight"', () => {
    const chip = jumpToFightChip([]);
    expect(chip.type).toBe('button');
    expect(chip.textContent).toBe('Jump to Fight');
    expect(chip.classList.contains('vsJumpFight')).toBe(true);
  });

  it('focuses the first enabled target on click', () => {
    const fight = button('Fight', true);
    const random = button('Random');
    const chip = jumpToFightChip([fight, random]);
    document.body.prepend(chip);
    chip.click();
    expect(document.activeElement).toBe(random);
  });

  it('falls back to the first target when all are disabled', () => {
    const fight = button('Fight', true);
    const chip = jumpToFightChip([fight, button('Random', true)]);
    document.body.prepend(chip);
    chip.focus();
    chip.click();
    expect(document.activeElement).toBe(chip);
  });
});

describe('focusHeading', () => {
  it('makes the h1 programmatically focusable and focuses it', () => {
    document.body.innerHTML = '<main><h1>Title</h1><button>Go</button></main>';
    focusHeading(document.body);
    const h = document.querySelector('h1');
    expect(h?.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(h);
  });

  it('does nothing when there is no h1', () => {
    document.body.innerHTML = '<main><button id="b">Go</button></main>';
    const b = document.getElementById('b');
    b?.focus();
    focusHeading(document.body);
    expect(document.activeElement).toBe(b);
  });
});
