import { CHARACTERS, SIM_VERSION, type CharacterId } from '@core/index';
import { announceLater, el } from '@ui/dom';
import { PROTOCOL_VERSION, type OnlineClient, type OnlineEvent, type OnlineFailure } from '../net/ws/online-client';
import { pingHintFromRtt } from './lobby-ping';
import { mountLobby, type LobbyDeps, type LobbyLink, type MountedLobby } from './online-lobby';
import { CONNECTING_TEXT, failureView } from './online-quick-model';

/** Wire order of the element byte (src/core/data/elements.ts ELEMENTS; core is only imported through the index). */
const WIRE_ELEMENTS: readonly string[] = ['fire', 'air', 'earth', 'water', 'void'];

/** Element byte for the wire; 4 (void) for an unknown hero. */
export function heroElementByte(race: CharacterId): number {
  const e = CHARACTERS.find((c) => c.id === race)?.element;
  const i = e === undefined ? -1 : WIRE_ELEMENTS.indexOf(e);
  return i < 0 ? 4 : i;
}

/** The lobby's view of a live client: frames out, every inbound frame in (WELCOME is replayed, the handshake ate it). */
export type LobbyClient = Pick<OnlineClient, 'sendFrame' | 'onFrame' | 'welcomeFrame'>;

export function clientLobbyLink(c: LobbyClient): LobbyLink {
  return {
    send(frame) { c.sendFrame(frame); },
    onFrame(fn) {
      const off = c.onFrame(fn);
      const w = c.welcomeFrame();
      if (w) fn(w);
      return off;
    },
  };
}

interface QuickLobbyOptions {
  /** A fresh, unconnected client. */
  readonly client: () => OnlineClient;
  readonly now: () => number;
  readonly after: LobbyDeps['after'];
  readonly name: () => string;
  /** Hero element byte of the current pick. */
  readonly element: () => number;
  /** The relay announced a match to the lobby's socket: the screen takes the client over and runs the usual pick and play. */
  readonly adopt: (c: OnlineClient, e: Extract<OnlineEvent, { t: 'match' }>) => void;
  /** The list is over; `failure` is what ended it, when known. `hadKeys`: keyboard focus was on the list that just went. */
  readonly onFail: (failure?: OnlineFailure, hadKeys?: boolean) => void;
  /** The lobby's client once connected (the chat dock attaches to it) and each lobby state change. */
  readonly onConnected?: (c: OnlineClient) => void;
  readonly onState?: LobbyDeps['onState'];
}

export interface QuickLobby {
  readonly holder: HTMLElement;
  /** My own game is open in this list (`stop` closes it); absent while there is only the button that asks for the list. */
  readonly hosting?: () => boolean;
  /** The player's name changed (MountedLobby.rename). */
  readonly rename?: () => void;
  /** Ends the list; closes its socket unless a match took it over. */
  readonly stop: () => void;
}

/**
 * Open games on their own socket: connect, then mount the list over the client's raw frames. A match on that socket is handed to
 * `adopt` (the lobby reducer's own `onMatch` is not used: the client already turned MATCH_START into the event the screen runs on).
 */
export function startQuickLobby(o: QuickLobbyOptions): QuickLobby {
  const holder = document.createElement('div');
  // The ask button is gone by now and the handshake can take seconds: say so until the list is there.
  const pending = el('div', 'onlineLobby'); // the list's own card, so the line is readable over the art
  const line = el('p', 'onlineLobbyNote');
  line.setAttribute('role', 'status');
  announceLater(line, CONNECTING_TEXT);
  pending.append(line);
  holder.append(pending);
  const c = o.client();
  let mounted: MountedLobby | undefined;
  let over = false;
  let taken = false;
  let failed = false;
  const fail = (failure?: OnlineFailure): void => {
    if (failed) return;
    failed = true;
    const hadKeys = holder.contains(document.activeElement); // before the list is taken down
    mounted?.stop();
    mounted = undefined;
    holder.remove();
    c.close(); // "another game version" is answered on a socket that stays up
    o.onFail(failure, hadKeys);
  };
  c.onEvent = (e) => {
    if (over || taken || failed) return;
    // The socket ended (reconnect budget spent): the list would poll a dead link forever.
    if (e.t === 'closed') { fail(e.failure); return; }
    // Host or Join refused because this page's game is older than the service's: polling on would not help.
    if (e.t === 'error') { if (failureView(e.failure).state === 'update') fail(e.failure); return; }
    // Switched off: the list, Host and Find an opponent all go until it wakes (docs/ONLINE-PROTOCOL.md, resting).
    if (e.t === 'resting') { fail(e.failure); return; }
    if (e.t === 'reconnecting') { mounted?.unlink(); return; }
    // A new socket holds none of my game. A resumed one does not get here: it has a match, which follows.
    if (e.t === 'reconnected') { if (!e.resumed) mounted?.relink(); return; }
    if (e.t !== 'match') return;
    taken = true;
    mounted?.stop(); // after a match the lobby leaves nothing open to close
    mounted = undefined;
    holder.remove();
    o.adopt(c, e);
  };
  void c.connect().then((r) => {
    if (over || failed) return;
    if (!r.ok) { fail(r.failure); return; }
    o.onConnected?.(c);
    pending.remove();
    mounted = mountLobby(holder, {
      link: clientLobbyLink(c), cfg: { protocol: PROTOCOL_VERSION, sim: SIM_VERSION, flags: 1 }, now: o.now, after: o.after,
      name: o.name, element: o.element, pingHint: () => pingHintFromRtt(c.rttMs()), onState: o.onState,
    });
  });
  return {
    holder,
    hosting: () => mounted?.hosting() ?? false,
    rename: () => { mounted?.rename(); },
    stop() {
      if (failed) return;
      over = true;
      mounted?.stop();
      mounted = undefined;
      holder.remove();
      if (!taken) c.close();
    },
  };
}

/** DOM id of the "Show open games" button. */
export const LOBBY_SHOW_ID = 'lobbyShow';

/** The "Show open games" ask: no socket opens until the player presses it (lobby-10c). */
export function showListButton(onClick: () => void): HTMLElement {
  const ask = el('div');
  const btn = el('button', 'menuButton onlineBig onlineQuiet', 'Show open games');
  btn.type = 'button';
  btn.id = LOBBY_SHOW_ID;
  btn.addEventListener('click', onClick);
  ask.append(btn);
  return ask;
}
