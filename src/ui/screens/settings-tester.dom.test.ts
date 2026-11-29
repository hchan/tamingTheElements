// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newEmptyState, type SaveV1 } from '@core/menu-index';
import type { SaveStore } from '../../game/platform/storage/save-store';
import { FULL_CHEAT_OPTIONS, tester } from '../../game/platform/tester/session';
import { cheatsButton, testerControls } from './settings-sections';

const opener = vi.hoisted(() => vi.fn());
vi.mock('../tester/install', () => ({ requestOpenTesterPanel: opener }));

function fakeStore(): SaveStore & { saved: SaveV1[] } {
  const saved: SaveV1[] = [];
  return {
    saved,
    load: () => Promise.resolve({ ok: true as const, value: newEmptyState() }),
    save: (st) => {
      saved.push(st);
      return Promise.resolve({ ok: true as const, value: st });
    },
    clear: () => Promise.resolve(),
    exportJson: () => Promise.resolve({ ok: true as const, value: '{}' }),
    importJson: () => Promise.reject(new Error('unused')),
  };
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
};

function checkbox(box: HTMLElement): HTMLInputElement {
  const input = box.querySelector<HTMLInputElement>('#unlockGarrison');
  if (!input) throw new Error('no checkbox');
  return input;
}

function toggle(input: HTMLInputElement, on: boolean): void {
  input.checked = on;
  input.dispatchEvent(new Event('change'));
}

beforeEach(() => {
  tester.disable();
  opener.mockClear();
});
afterEach(() => {
  tester.disable();
  document.body.replaceChildren();
});

describe('testerControls', () => {
  it('ticking enables tester mode, applies the full preset, saves a full garrison and updates the status', async () => {
    const store = fakeStore();
    const box = testerControls(store);
    const input = checkbox(box);
    expect(input.checked).toBe(false);
    toggle(input, true);
    expect(tester.enabled).toBe(true);
    expect(tester.options).toEqual(FULL_CHEAT_OPTIONS);
    await flush();
    expect(store.saved).toHaveLength(1);
    expect(store.saved[0]?.garrison.length).toBeGreaterThan(0);
    expect(box.querySelector('#testerCodeStatus')?.textContent).toContain('Full garrison unlocked');
  });

  it('unticking turns tester mode off and says so, without saving again', async () => {
    const store = fakeStore();
    const box = testerControls(store);
    const input = checkbox(box);
    toggle(input, true);
    await flush();
    toggle(input, false);
    expect(tester.enabled).toBe(false);
    expect(box.querySelector('#testerCodeStatus')?.textContent).toBe('Tester mode is off.');
    expect(store.saved).toHaveLength(1);
  });

  it('starts ticked when tester mode is already on', () => {
    tester.enable();
    expect(checkbox(testerControls(fakeStore())).checked).toBe(true);
  });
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
