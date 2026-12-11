// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { mountQuickExtras } from './online-quick-mount';
import { createQuickView, QUICK_BACK_ID } from './online-quick-view';
import type { QuickDeps } from './online-quick-deps';
import { DISPLAY_NAME_ID } from './display-name-control';

const noop = (): void => undefined;

function build(extra: Partial<QuickDeps> = {}, name = 'Wren') {
  const view = createQuickView({ find: noop, cancel: noop, ready: noop, retry: noop, reload: noop, again: noop, leave: noop, report: noop });
  document.body.append(view.root);
  const names: string[] = [];
  const deps: QuickDeps = {
    now: () => 0,
    wallNow: () => 0,
    after: () => noop,
    storage: undefined,
    simVersion: 1,
    client: () => { throw new Error('no network in this test'); },
    ...extra,
  };
  const x = mountQuickExtras({ view, deps, nameNow: () => name, setName: (n) => names.push(n) });
  return { view, x, names };
}

afterEach(() => { document.body.replaceChildren(); });

describe('mountQuickExtras', () => {
  it('without a name store or lobby adds no name field and no lobby', () => {
    const { view, x } = build();
    expect(view.root.querySelector(`#${DISPLAY_NAME_ID}`)).toBeNull();
    expect(x.lobby).toBeUndefined();
    x.offTab();
  });

  it('puts the display name field before Back and saves through setName', () => {
    const data = new Map<string, string>();
    const nameStorage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    const { view, x, names } = build({ nameStorage, liveLobby: { name: () => 'Wren' } });
    const input = view.root.querySelector<HTMLInputElement>(`#${DISPLAY_NAME_ID}`);
    expect(input?.value).toBe('Wren');
    expect(view.root.querySelector(`#${QUICK_BACK_ID}`)?.previousElementSibling?.contains(input)).toBe(true);
    if (input) { input.value = 'Fern'; input.dispatchEvent(new Event('change')); }
    expect(names).toEqual(['Fern']);
    x.offTab();
  });

  it('a name store alone (no lobby of either kind) still adds no name field', () => {
    const nameStorage = { getItem: () => null, setItem: noop };
    const { view, x } = build({ nameStorage });
    expect(view.root.querySelector(`#${DISPLAY_NAME_ID}`)).toBeNull();
    x.offTab();
  });

  it('returns the chat dock chat and puts the Chat setting right after the pick form', () => {
    const { view, x } = build();
    expect(x.chat).toBe(x.dock.chat);
    expect(view.root.querySelector('#quickPick')?.nextElementSibling?.id).toBe('quickChatSetting');
    x.offTab();
  });
});
