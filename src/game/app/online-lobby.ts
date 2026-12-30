import { initialLobbyState, lobbyStep, type LobbyConfig, type LobbyEvent, type LobbyMatch, type LobbyState } from '../net/ws/lobby-state';
import { createLobbyView, type LobbyView } from './online-lobby-view';

/**
 * Controller of the open-games list: runs the pure lobby reducer over an injected link and clock and renders it. No sockets,
 * no `Date`: the caller supplies `link`, `now` and `after`. `stop` cancels the timer and the frame listener, and closes my game.
 */
export interface LobbyLink {
  send(frame: Uint8Array): void;
  /** Subscribes to frames from the service; returns the unsubscribe. */
  onFrame(fn: (bytes: Uint8Array) => void): () => void;
}

export interface LobbyDeps {
  readonly link: LobbyLink;
  readonly cfg: LobbyConfig;
  readonly now: () => number;
  readonly after: (ms: number, fn: () => void) => () => void;
  /** The player's saved display name (display-name.ts) and hero element byte. */
  readonly name: () => string;
  readonly element: () => number;
  /** Host's round trip as the wire hint (lobby-ping.ts `pingHintFromRtt`); 0 = unknown. */
  readonly pingHint?: () => number;
  readonly onMatch?: (m: LobbyMatch) => void;
  /** Every state change after the reducer ran (the chat dock follows it). */
  readonly onState?: (s: LobbyState) => void;
}

export const LOBBY_TICK_MS = 1000;

export interface MountedLobby {
  readonly view: LobbyView;
  /** A game of mine is open or opening with no match yet: `stop` would close it. */
  readonly hosting: () => boolean;
  /** `name()` changed: list my open game under it. */
  readonly rename: () => void;
  readonly stop: () => void;
  /** The link dropped and is being dialled again. */
  readonly unlink: () => void;
  /** The link reconnected with nothing resumed: my game went with the old socket, so open it again. */
  readonly relink: () => void;
}

export function mountLobby(container: HTMLElement, d: LobbyDeps): MountedLobby {
  let state = initialLobbyState();
  let matched = false;
  let stopped = false;
  const isStopped = (): boolean => stopped; // push can reach stop(); a helper keeps the flag from narrowing
  const push = (e: LobbyEvent): void => {
    const r = lobbyStep(state, e, d.cfg);
    state = r.state;
    r.send.forEach((f) => { d.link.send(f); });
    view.render(state, d.now());
    d.onState?.(state);
    if (state.match && !matched) {
      matched = true;
      d.onMatch?.(state.match);
    }
  };
  const view = createLobbyView({
    host: () => { push({ t: 'host', nowMs: d.now(), name: d.name(), element: d.element(), pingHint: d.pingHint?.() ?? 0 }); },
    cancel: () => { push({ t: 'leave', nowMs: d.now() }); },
    join: (code) => { push({ t: 'join', nowMs: d.now(), code }); },
  });
  container.append(view.root);
  const off = d.link.onFrame((bytes) => { push({ t: 'frame', nowMs: d.now(), bytes }); });
  let cancelTimer: (() => void) | undefined;
  const tick = (): void => {
    if (stopped) return;
    push({ t: 'tick', nowMs: d.now() });
    if (isStopped()) return;
    cancelTimer = d.after(LOBBY_TICK_MS, tick);
  };
  view.render(state);
  tick();
  const hosting = (): boolean => !state.match && (state.hosted !== undefined || state.opening);
  return {
    view,
    hosting,
    rename() { if (!isStopped()) push({ t: 'rename', nowMs: d.now(), name: d.name() }); },
    unlink() { if (!isStopped()) push({ t: 'unlinked', nowMs: d.now() }); },
    relink() { if (!isStopped()) push({ t: 'relinked', nowMs: d.now() }); },
    stop() {
      stopped = true;
      cancelTimer?.();
      off();
      if (hosting()) push({ t: 'leave', nowMs: d.now() });
      view.root.remove();
    },
  };
}
