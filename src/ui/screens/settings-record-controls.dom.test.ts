// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { recordControls } from './settings-sections';

const KEY = 'tte.recordPlaytests';

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
});

function mount(): { box: HTMLElement; input: HTMLInputElement } {
  const box = recordControls();
  document.body.append(box);
  const input = box.querySelector<HTMLInputElement>('input[type=checkbox]');
  if (!input) throw new Error('no checkbox');
  return { box, input };
}

describe('recordControls', () => {
  it('starts unchecked when nothing is stored', () => {
    expect(mount().input.checked).toBe(false);
  });
  it('starts checked only when the stored value is 1', () => {
    localStorage.setItem(KEY, '1');
    expect(mount().input.checked).toBe(true);
    document.body.replaceChildren();
    localStorage.setItem(KEY, '0');
    expect(mount().input.checked).toBe(false);
  });
  it('writes 1 when ticked and 0 when unticked', () => {
    const { input } = mount();
    input.checked = true;
    input.dispatchEvent(new Event('change'));
    expect(localStorage.getItem(KEY)).toBe('1');
    input.checked = false;
    input.dispatchEvent(new Event('change'));
    expect(localStorage.getItem(KEY)).toBe('0');
  });
  it('links to the replay viewer', () => {
    const { box } = mount();
    expect(box.querySelector('a')?.getAttribute('href')).toBe('#replay');
  });
  it('says it records Versus only, the one mode that does', () => {
    expect(mount().box.querySelector('label')?.textContent).toBe(' Record Versus playtests (kept on this device only)');
  });
});
