// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tester } from '../../game/platform/tester/session';
import { cheatsButton } from './settings-sections';

const opener = vi.hoisted(() => vi.fn());
vi.mock('../tester/install', () => ({ requestOpenTesterPanel: opener }));

beforeEach(() => {
  tester.disable();
  opener.mockClear();
});
afterEach(() => {
  tester.disable();
  document.body.replaceChildren();
});

describe('cheatsButton', () => {
  it('first click enables tester mode, swaps the label and id, and opens the panel with the full cheat', () => {
    const b = cheatsButton();
    expect(b.id).toBe('cheatsMenu');
    expect(b.textContent).toBe('Cheats');
    b.click();
    expect(tester.enabled).toBe(true);
    expect(b.id).toBe('testerOptionsMenu');
    expect(b.textContent).toBe('Tester options');
    expect(opener).toHaveBeenCalledWith(true);
  });

  it('when tester mode is already on it is Tester options and opens without the full cheat', () => {
    tester.enable();
    const b = cheatsButton();
    expect(b.id).toBe('testerOptionsMenu');
    expect(b.textContent).toBe('Tester options');
    b.click();
    expect(opener).toHaveBeenCalledWith(false);
    expect(tester.options.godMode).toBe(false);
  });
});
