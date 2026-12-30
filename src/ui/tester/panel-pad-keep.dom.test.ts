import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPadNav } from '@ui/pad-nav';
import type { TesterAwareStore, TesterSession } from '../../game/platform/tester/session';
import { installTesterUi, requestOpenTesterPanel } from './install';

/** A player with only a gamepad ticks "Keep cheat progress": the question must be one the pad can answer. */
const A = 0;
const B = 1;
const DOWN = 13;

let down: number[] = [];
let now = 0;
let poll: (nowMs: number) => boolean;
let off: () => void;
const importJson = vi.fn(() => Promise.resolve({ ok: true as const }));
const nativeConfirm = vi.fn(() => false);

const tick = (): void => { now += 16; poll(now); };
const press = (button: number): void => {
  down = [button];
  tick();
  down = [];
  tick();
};
const byId = (id: string): HTMLElement | null => document.getElementById(id);
const keep = (): HTMLInputElement => byId('tester-opt-keepProgress') as HTMLInputElement;
const settle = async (): Promise<void> => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
const ask = (): Element | null => document.querySelector('[role="alertdialog"]');

beforeEach(() => {
  down = [];
  now = 0;
  importJson.mockClear();
  nativeConfirm.mockClear();
  vi.stubGlobal('confirm', nativeConfirm);
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [{ index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) }],
  });
  const options: Record<string, boolean> = {};
  const session = {
    enabled: true, options, arena: undefined,
    subscribe: () => () => undefined,
    slotText: () => '{}',
    setOption: (k: string, v: boolean) => { options[k] = v; },
    reseed: () => undefined,
  } as unknown as TesterSession;
  const store = { load: () => Promise.resolve({ ok: false }), real: { importJson } } as unknown as TesterAwareStore;
  off = installTesterUi({ session, store, now: () => 1 });
  requestOpenTesterPanel();
  poll = createPadNav(document);
  tick();
  for (let i = 0; i < 30 && document.activeElement !== keep(); i++) press(DOWN);
});
afterEach(() => {
  off();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('pad only: keeping cheat progress', () => {
  it('asks in the page, and the pad can say yes', async () => {
    expect(document.activeElement).toBe(keep());
    press(A);
    expect(nativeConfirm).not.toHaveBeenCalled();
    expect(ask()).not.toBeNull();
    press(DOWN);
    press(A);
    await settle();
    expect(ask()).toBeNull();
    expect(importJson).toHaveBeenCalledTimes(1);
    expect(keep().checked).toBe(true);
    expect(document.activeElement).toBe(keep());
  });

  it('B answers no and leaves the tester panel open', async () => {
    press(A);
    expect(ask()).not.toBeNull();
    press(B);
    await settle();
    expect(ask()).toBeNull();
    expect(byId('testerPanel')).not.toBeNull();
    expect(keep().checked).toBe(false);
    expect(importJson).not.toHaveBeenCalled();
  });
});
