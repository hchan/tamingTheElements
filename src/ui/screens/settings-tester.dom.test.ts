// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FULL_CHEAT_OPTIONS, tester } from '../../game/platform/tester/session';
import {
  TESTER_CODE_STATUS_ID,
  UNLOCK_GARRISON_ID,
  cheatsButton,
  testerControls,
} from './settings-sections';
import { fakeStore, flush } from './settings-kit';

const opener = vi.hoisted(() => vi.fn());
vi.mock('../tester/install', () => ({ requestOpenTesterPanel: opener }));


function checkbox(box: HTMLElement): HTMLInputElement {
  const input = box.querySelector<HTMLInputElement>(`#${UNLOCK_GARRISON_ID}`);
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
    expect(box.querySelector(`#${TESTER_CODE_STATUS_ID}`)?.textContent).toContain('Full garrison unlocked');
  });

  it('unticking turns tester mode off and says so, without saving again', async () => {
    const store = fakeStore();
    const box = testerControls(store);
    const input = checkbox(box);
    toggle(input, true);
    await flush();
    toggle(input, false);
    expect(tester.enabled).toBe(false);
    expect(box.querySelector(`#${TESTER_CODE_STATUS_ID}`)?.textContent).toBe('Tester mode is off.');
    expect(store.saved).toHaveLength(1);
  });

  it('a failed save shows an error, not the success text', async () => {
    const store = fakeStore();
    store.saveResult = { ok: false, error: { kind: 'storage', message: 'x' } };
    const box = testerControls(store);
    toggle(checkbox(box), true);
    await flush();
    const text = box.querySelector(`#${TESTER_CODE_STATUS_ID}`)?.textContent ?? '';
    expect(text).not.toContain('Full garrison unlocked');
    expect(text).toContain('Could not');
  });

  it('a failed load shows an error', async () => {
    const store = fakeStore();
    store.loadResult = { ok: false, error: { kind: 'storage', message: 'x' } };
    const box = testerControls(store);
    toggle(checkbox(box), true);
    await flush();
    const text = box.querySelector(`#${TESTER_CODE_STATUS_ID}`)?.textContent ?? '';
    expect(text).not.toContain('Full garrison unlocked');
    expect(text).toContain('Could not');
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
