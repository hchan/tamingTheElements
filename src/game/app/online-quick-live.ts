import { el } from '@ui/dom';
import type { OnlineClient, OnlineEvent, OnlineFailure } from '../net/ws/online-client';
import type { QuickDeps } from './online-quick-deps';
import { heroElementByte, showListButton, startQuickLobby, type QuickLobby } from './online-lobby-link';
import { QUICK_BACK_ID, type QuickView } from './online-quick-view';
import type { LobbyChatDock } from './lobby-chat-dock';
import { failureView } from './online-quick-model';

const OPEN_GAMES_ID = 'openGames';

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
  /** The list found this page older than the service: the screen asks for a reload, as Find an opponent does. */
  readonly outdated: () => void;
  /** The service is switched off: the screen rests, as after Find an opponent. */
  readonly rest: (failure: OnlineFailure) => void;
}

/** Open games on their own socket (or just the "list" button until asked); the holder is placed before the back button. */
export function openQuickLive(o: LiveOptions): QuickLobby {
  const { deps, view } = o;
  let live: QuickLobby;
  /** A list button removes itself when pressed: the keys go to the list it asked for, never to an action nobody asked for. */
  const askAgain = (gone: HTMLElement): void => {
    const hadFocus = gone.contains(document.activeElement);
    gone.remove();
    o.onAsk();
    if (hadFocus) view.root.querySelector<HTMLElement>(`#${OPEN_GAMES_ID}, #${QUICK_BACK_ID}`)?.focus({ preventScroll: true });
  };
  if (!o.wanted) {
    const ask = showListButton(() => { askAgain(ask); });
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
      onFail: (failure, hadKeys) => {
        if (failure?.kind === 'resting') { o.rest(failure); return; }
        if (failure && failureView(failure).state === 'update') { o.outdated(); return; }
        // The list is gone (connect failed or the socket closed): say so and offer it again; Find an opponent still works.
        const n = el('div', 'onlineNote');
        const words = el('span', undefined, 'Open games unavailable');
        words.setAttribute('role', 'alert'); // it takes the "Connecting..." line's place: without this nothing is spoken
        n.append(words);
        n.append(showListButton(() => { note = undefined; askAgain(n); }));
        note = n;
        view.root.querySelector(`#${QUICK_BACK_ID}`)?.before(n);
        if (hadKeys) n.querySelector('button')?.focus({ preventScroll: true });
      },
    });
    // One box for the "Connecting..." line and then the list, so it can keep the keys while the one becomes the other.
    inner.holder.id = OPEN_GAMES_ID;
    inner.holder.tabIndex = -1;
    inner.holder.setAttribute('role', 'group');
    inner.holder.setAttribute('aria-label', 'Open games');
    live = { holder: inner.holder, hosting: inner.hosting, rename: inner.rename, stop: () => { inner.stop(); note?.remove(); note = undefined; } };
  }
  view.root.querySelector(`#${QUICK_BACK_ID}`)?.before(live.holder);
  return live;
}
