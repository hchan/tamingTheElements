import { el } from '@ui/dom';
import type { OnlineClient, OnlineEvent } from '../net/ws/online-client';
import type { QuickDeps } from './online-quick-deps';
import { heroElementByte, showListButton, startQuickLobby, type QuickLobby } from './online-lobby-link';
import { QUICK_BACK_ID, type QuickView } from './online-quick-view';
import type { LobbyChatDock } from './lobby-chat-dock';

export interface LiveOptions {
  readonly deps: QuickDeps;
  readonly view: QuickView;
  /** False until the player asked for the list (lobby-10c): then only the button shows and no socket opens. */
  readonly wanted: boolean;
  /** The player pressed the list button. */
  readonly onAsk: () => void;
  readonly name: () => string;
  readonly dock: () => LobbyChatDock | undefined;
  /** A match arrived on the lobby socket: it becomes the screen's client. */
  readonly adopt: (c: OnlineClient, e: OnlineEvent) => void;
}

/** Open games on their own socket (or just the "list" button until asked); the holder is placed before the back button. */
export function openQuickLive(o: LiveOptions): QuickLobby {
  const { deps, view } = o;
  let live: QuickLobby;
  if (!o.wanted) {
    const ask = showListButton(() => { ask.remove(); o.onAsk(); });
    live = { holder: ask, stop: () => { ask.remove(); } };
  } else {
    let note: HTMLElement | undefined;
    const inner = startQuickLobby({
      client: deps.client,
      now: deps.now,
      after: deps.after,
      name: o.name,
      onConnected: (c) => { o.dock()?.attach(c); },
      onState: (s) => { o.dock()?.sync(s); },
      element: () => heroElementByte(view.pick().race),
      adopt: o.adopt,
      onFail: () => {
        // The list is gone (connect failed or the socket closed): say so and offer it again; Find an opponent still works.
        const n = el('div', 'onlineNote', 'Open games unavailable');
        n.append(showListButton(() => { n.remove(); note = undefined; o.onAsk(); }));
        note = n;
        view.root.querySelector(`#${QUICK_BACK_ID}`)?.before(n);
      },
    });
    live = { holder: inner.holder, stop: () => { inner.stop(); note?.remove(); note = undefined; } };
  }
  view.root.querySelector(`#${QUICK_BACK_ID}`)?.before(live.holder);
  return live;
}
