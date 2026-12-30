// @vitest-environment happy-dom
// A double-click or a second Enter lands on the button that took the place of the pressed one: it must not undo the press.
import { PAD_PRESS_EVENT } from '@ui/pad-nav';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initialLobbyState, type LobbyState } from '../net/ws/lobby-state';
import { createLobbyView, LOBBY_CANCEL_ID, LOBBY_HOST_ID } from './online-lobby-view';
import { openQuickLive, type LiveOptions } from './online-quick-live';
import { click, q, rig, run, shown, type Rig } from './online-quick-kit';
import { resetRestMemory } from './online-quick-model';
import type { QuickDeps } from './online-quick-deps';
import { QUICK_BACK_ID, type QuickView } from './online-quick-view';

const startQuickLobby = vi.hoisted(() => vi.fn());
vi.mock('./online-lobby-link', async (orig) => ({ ...(await orig<typeof import('./online-lobby-link')>()), startQuickLobby }));

let live: Rig | undefined;
beforeEach(() => { resetRestMemory(); });
afterEach(() => {
  live?.unmounts.forEach((u) => { u(); });
  live = undefined;
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

const doubleClick = (n: HTMLElement, id: string): void => { q(n, id).dispatchEvent(new MouseEvent('click', { detail: 2, bubbles: true })); };
/** True when the press is swallowed: the browser then makes no click of it. */
const enterEaten = (n: HTMLElement, id: string): boolean => {
  const e = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  q(n, id).dispatchEvent(e);
  return e.defaultPrevented;
};
const padEaten = (n: HTMLElement, id: string): boolean => !q(n, id).dispatchEvent(new CustomEvent(PAD_PRESS_EVENT, { cancelable: true }));
const later = (): void => { const t = performance.now(); vi.spyOn(performance, 'now').mockReturnValue(t + 2000); };

describe('Online: a second press right after a button swap', () => {
  it('a double-click on Find an opponent does not cancel the search, nor one on Cancel start it again', async () => {
    const r = (live = rig());
    const a = r.mount();
    click(a, 'quickFind');
    doubleClick(a, 'quickCancel');
    await run(r, 100);
    expect(shown(a, 'quickCancel')).toBe(true);
    click(a, 'quickCancel');
    doubleClick(a, 'quickFind');
    expect(shown(a, 'quickFind')).toBe(true);
    expect(r.clients).toHaveLength(1);
  });

  it.each([['Enter', enterEaten], ['pad A', padEaten]])('a second %s does not press Cancel or Find, a later one does', (_name, eaten) => {
    const r = (live = rig());
    const a = r.mount();
    click(a, 'quickFind');
    expect(eaten(a, 'quickCancel')).toBe(true);
    later();
    expect(eaten(a, 'quickCancel')).toBe(false);
    click(a, 'quickCancel');
    expect(eaten(a, 'quickFind')).toBe(true);
  });

  it('Host and Cancel my game do not pass a second press to each other', () => {
    const host = vi.fn();
    const cancel = vi.fn();
    const v = createLobbyView({ host, cancel, join: vi.fn() });
    document.body.append(v.root);
    const up: LobbyState = { ...initialLobbyState(), connected: true, supported: true };
    v.render(up);
    q(v.root, LOBBY_HOST_ID).focus();
    v.render({ ...up, opening: true });
    doubleClick(v.root, LOBBY_CANCEL_ID);
    expect(cancel).not.toHaveBeenCalled();
    expect(enterEaten(v.root, LOBBY_CANCEL_ID)).toBe(true);
    later();
    v.render(up);
    doubleClick(v.root, LOBBY_HOST_ID);
    expect(host).not.toHaveBeenCalled();
    expect(enterEaten(v.root, LOBBY_HOST_ID)).toBe(true);
  });
});

describe('Online: what a screen reader is told', () => {
  it('the line about my own game is a status line', () => {
    const v = createLobbyView({ host: vi.fn(), cancel: vi.fn(), join: vi.fn() });
    expect(q(v.root, 'lobbyMine').getAttribute('role')).toBe('status');
  });

  it('"Open games unavailable" is spoken when the list cannot be reached', () => {
    startQuickLobby.mockReturnValue({ holder: document.createElement('div'), stop: vi.fn() });
    const root = document.createElement('div');
    const back = document.createElement('button');
    back.id = QUICK_BACK_ID;
    root.append(back);
    openQuickLive({ deps: {} as QuickDeps, view: { root } as unknown as QuickView, wanted: true } as unknown as LiveOptions);
    (startQuickLobby.mock.calls[0]?.[0] as { onFail: () => void }).onFail();
    expect(root.querySelector('[role="alert"]')?.textContent).toBe('Open games unavailable');
  });
});
