import { el } from '@ui/dom';
import '@ui/styles/online-screen.css';
import '@ui/styles/online-lobby.css';
import { nameText } from '../net/ws/lobby-protocol';
import { pingBucket } from './lobby-ping';
import { openGames, type LobbyIssue, type LobbyState } from '../net/ws/lobby-state';

/**
 * DOM of the open-games list under Online: who is waiting, their hero element and a ping hint, a Join button per row, and
 * Host / Cancel for my own game. Pure render of a `LobbyState`; the controller (online-lobby.ts) owns the link and the clock.
 * Player words only: never "room", "friend", "ruleset".
 */
export interface LobbyHandlers {
  readonly host: () => void;
  readonly cancel: () => void;
  readonly join: (code: string) => void;
}

export interface LobbyView {
  readonly root: HTMLElement;
  render(s: LobbyState): void;
}

/** Index = element byte on the wire (ELEMENTS order in src/core/data/elements.ts). */
export const LOBBY_ELEMENTS: readonly string[] = ['Fire', 'Air', 'Earth', 'Water', 'Void'];

/** pingHint is the host's round trip in 10 ms units (0 = unknown); see lobby-ping.ts. */
export function pingWord(hint: number): string {
  if (hint === 0) return '';
  return pingBucket(hint);
}

const ISSUES: Record<LobbyIssue, string> = {
  'name-rejected': 'That name cannot be used. Change it in Settings.',
  'no-room': 'That game is gone. Pick another.',
  'rate-limited': 'Slow down a moment, then try again.',
  full: 'No more open games can be listed right now.',
  'already-open': 'You already have a game open.',
  'room-full': 'That game is already full. Pick another.',
};

/** From this many rows the panel is "long": on short windows CSS drops the Find an opponent subline (online-lobby.css). */
export const LOBBY_LONG_ROWS = 3;

export function lobbyElementName(e: number): string {
  return LOBBY_ELEMENTS[e] ?? 'Unknown';
}

export function createLobbyView(h: LobbyHandlers): LobbyView {
  const root = el('section', 'onlineLobby');
  root.id = 'lobby';
  root.setAttribute('aria-labelledby', 'lobbyHeading');
  const heading = el('h2', 'onlineLobbyHeading', 'Open games');
  heading.id = 'lobbyHeading';
  const note = el('p', 'onlineLobbyNote');
  note.id = 'lobbyNote';
  note.setAttribute('role', 'status');
  const list = el('ul', 'onlineLobbyList');
  list.id = 'lobbyList';
  const hostBtn = el('button', 'menuButton onlineBig', 'Host a game');
  hostBtn.type = 'button';
  hostBtn.id = 'lobbyHost';
  hostBtn.addEventListener('click', h.host);
  const mine = el('p', 'onlineChip');
  mine.id = 'lobbyMine';
  const cancelBtn = el('button', 'menuButton onlineBig onlineQuiet', 'Cancel my game');
  cancelBtn.type = 'button';
  cancelBtn.id = 'lobbyCancel';
  cancelBtn.addEventListener('click', h.cancel);
  root.append(heading, note, list, mine, hostBtn, cancelBtn);

  const noteFor = (s: LobbyState): string => {
    if (s.mismatch) return 'This version cannot play against the other players. Reload the page.';
    if (!s.connected) return 'Connecting...';
    if (!s.supported) return 'Open games are not available right now. Find an opponent still works.';
    if (s.joining) return 'Joining...';
    if (s.expired) return 'Your game timed out. Host it again to keep waiting.';
    if (s.issue) return ISSUES[s.issue];
    return '';
  };

  return {
    root,
    render(s) {
      const usable = s.connected && s.supported && !s.mismatch;
      note.textContent = noteFor(s);
      note.hidden = note.textContent === '';
      const rows = usable ? openGames(s) : [];
      list.replaceChildren();
      list.setAttribute('aria-busy', String(s.joining !== undefined));
      for (const r of rows) {
        const li = el('li', s.joining === r.code ? 'onlineLobbyRow onlineLobbyJoining' : 'onlineLobbyRow');
        const who = nameText(r.name);
        const ping = pingWord(r.pingHint);
        li.append(
          el('span', 'onlineLobbyName', who),
          el('span', 'onlineLobbyMeta', [lobbyElementName(r.element), ping].filter((x) => x !== '').join(' · ')),
        );
        const join = el('button', 'menuButton onlineLobbyJoin', 'Join');
        join.type = 'button';
        join.dataset['code'] = r.code;
        join.setAttribute('aria-label', `Join ${who}`);
        join.disabled = s.joining !== undefined || s.hosted !== undefined;
        join.addEventListener('click', () => { h.join(r.code); });
        li.append(join);
        list.append(li);
      }
      root.classList.toggle('onlineLobbyLong', rows.length >= LOBBY_LONG_ROWS);
      if (usable && rows.length === 0) list.append(el('li', 'onlineLobbyEmpty', 'No open games yet. Host one and wait here.'));
      const hosting = s.hosted !== undefined || s.opening;
      mine.hidden = !hosting;
      mine.textContent = s.hosted ? (s.hosted.peerJoined ? 'Someone is joining your game...' : 'Your game is open. Waiting for a player.') : 'Opening your game...';
      // Host and Cancel swap places: a focused button that gets hidden would drop focus to the page, so hand it to its partner.
      const hadHost = root.contains(document.activeElement) && document.activeElement === hostBtn;
      const hadCancel = root.contains(document.activeElement) && document.activeElement === cancelBtn;
      cancelBtn.hidden = !hosting;
      hostBtn.hidden = !usable || hosting;
      if (hadHost && hostBtn.hidden && !cancelBtn.hidden) cancelBtn.focus();
      else if (hadCancel && cancelBtn.hidden && !hostBtn.hidden) hostBtn.focus();
    },
  };
}
