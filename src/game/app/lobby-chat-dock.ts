// Pre-match chat dock for the lobby: reuses the online chat glue (online-chat.ts) and the existing 0x70 chat frame; no new frames.
// It only maps the lobby state to the dock's visibility (shown once a friend joined my game or a match was made, through the hero pick and the match).
import type { LobbyState } from '../net/ws/lobby-state';
import type { OnlineClient } from '../net/ws/online-client';
import { mountOnlineChat, type OnlineChat, type OnlineChatOpts } from './online-chat';
import type { ChatView } from './online-chat-view';
import type { QuickState } from './online-quick-model';

/** Where the player is after the pick: the match itself or its result. */
export type LobbyAfterPick = 'pick' | 'playing' | 'ended';

/** Pure: the dock state for a lobby state. Browsing and waiting alone in my own game show no dock. */
export function lobbyChatState(s: LobbyState, after: LobbyAfterPick = 'pick'): QuickState {
  const together = s.match !== undefined || s.hosted?.peerJoined === true;
  if (!together) return 'idle';
  return after === 'pick' ? 'waiting-pick' : after;
}

export interface LobbyChatDock {
  readonly chat: OnlineChat;
  /** Connection of this lobby; frames from an older client are ignored. */
  attach(c: OnlineClient): void;
  /** Call on every lobby state change. A new match id starts a clean log. */
  sync(s: LobbyState, after?: LobbyAfterPick): void;
  destroy(): void;
}

export function mountLobbyChatDock(parent: HTMLElement, now: () => number, view?: ChatView, opts?: OnlineChatOpts): LobbyChatDock {
  const chat = mountOnlineChat(parent, now, view, opts);
  let together = false;
  let matchId: number | undefined;
  return {
    chat,
    // Pre-match chat is backend-blocked: send nothing until a match exists.
    attach: (c) => { chat.attach(new Proxy(c, { get: (t, k) => (k === 'sendChat' ? (x: string) => (matchId === undefined ? undefined : t.sendChat(x)) : Reflect.get(t, k) as unknown) })); },
    sync(s, after = 'pick') {
      const st = lobbyChatState(s, after);
      const nowTogether = st !== 'idle';
      const id = s.match?.matchId;
      // A fresh pairing (or a different match) clears the log; the same match keeps it.
      if ((nowTogether && !together) || (id !== undefined && id !== matchId)) chat.newMatch(id);
      together = nowTogether;
      if (id !== undefined) matchId = id;
      chat.show(st);
    },
    destroy: () => { chat.destroy(); },
  };
}
