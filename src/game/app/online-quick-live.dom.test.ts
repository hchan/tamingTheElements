import { describe, expect, it, vi } from 'vitest';
import type { QuickDeps } from './online-quick-deps';
import { QUICK_BACK_ID, type QuickView } from './online-quick-view';

const startQuickLobby = vi.hoisted(() => vi.fn());
vi.mock('./online-lobby-link', async (orig) => ({
  ...(await orig<typeof import('./online-lobby-link')>()),
  startQuickLobby,
}));

import { openQuickLive, type LiveOptions } from './online-quick-live';

function setup(wanted: boolean) {
  const root = document.createElement('div');
  const back = document.createElement('button');
  back.id = QUICK_BACK_ID;
  root.append(back);
  const onAsk = vi.fn();
  const opts: LiveOptions = {
    deps: { client: vi.fn(), now: vi.fn(), after: vi.fn() } as unknown as QuickDeps,
    view: { root, pick: () => ({ race: 'fiara' }) } as unknown as QuickView,
    wanted,
    onAsk,
    name: () => 'p',
    dock: () => undefined,
    adopt: vi.fn(),
    outdated: vi.fn(), rest: vi.fn(),
  };
  return { root, back, onAsk, opts };
}

describe('openQuickLive', () => {
  it('wanted:false shows the list button before the back button; clicking asks and removes it', () => {
    const { root, back, onAsk, opts } = setup(false);
    const live = openQuickLive(opts);
    expect(live.holder.nextElementSibling).toBe(back);
    const btn = root.querySelector<HTMLButtonElement>('#lobbyShow');
    expect(btn).not.toBeNull();
    btn?.click();
    expect(onAsk).toHaveBeenCalledTimes(1);
    expect(root.querySelector('#lobbyShow')).toBeNull();
    expect(startQuickLobby).not.toHaveBeenCalled();
  });

  it.each([
    ['the list it asked for', true],
    ['Back, when no list came', false],
  ])('clicking the list button moves keyboard focus to %s, not to Find an opponent', (_name, listComes) => {
    const holder = document.createElement('div');
    startQuickLobby.mockReturnValue({ holder, stop: vi.fn() });
    const { root, back, opts } = setup(false);
    const find = document.createElement('button');
    find.id = 'quickFind';
    root.prepend(find);
    document.body.append(root);
    openQuickLive({ ...opts, onAsk: () => { if (listComes) openQuickLive({ ...opts, wanted: true }); } });
    const btn = root.querySelector<HTMLButtonElement>('#lobbyShow');
    btn?.focus();
    btn?.click();
    expect(document.activeElement).toBe(listComes ? holder : back);
    root.remove();
  });

  it('wanted:true starts the quick lobby and places its holder before the back button', () => {
    const holder = document.createElement('div');
    startQuickLobby.mockReturnValue({ holder, stop: vi.fn() });
    const { back, opts } = setup(true);
    const live = openQuickLive(opts);
    expect(startQuickLobby).toHaveBeenCalledTimes(1);
    expect(live.holder).toBe(holder);
    expect(holder.nextElementSibling).toBe(back);
  });

  it('onFail shows an unavailable note with the list button, which asks again', () => {
    startQuickLobby.mockReset();
    startQuickLobby.mockReturnValue({ holder: document.createElement('div'), stop: vi.fn() });
    const { root, back, onAsk, opts } = setup(true);
    openQuickLive(opts);
    const o = startQuickLobby.mock.calls[0]?.[0] as { onFail: () => void };
    o.onFail();
    expect(root.textContent).toContain('Open games unavailable');
    const btn = root.querySelector<HTMLButtonElement>('#lobbyShow');
    expect(btn?.parentElement?.parentElement?.nextElementSibling).toBe(back);
    btn?.click();
    expect(onAsk).toHaveBeenCalledTimes(1);
    expect(root.textContent).not.toContain('unavailable');
  });
});
