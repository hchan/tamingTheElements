import { el, asWritten, writeWords } from '@ui/dom';
import '@ui/styles/online-screen.css';
import '@ui/styles/online-lobby.css';
import { onlineBackdrop } from '@ui/screens/online-backdrop';
import { nameText } from '../net/ws/lobby-protocol';
import { maskRude } from '../net/ws/chat-filter';
import { formatRoomCode } from '../net/ws/lobby-private';
import { pingBucket } from './lobby-ping';
import { CONNECTING_TEXT } from './online-quick-model';
import { settlePresses } from './settle-presses';
import { isAgingRow, openGames, type LobbyIssue, type LobbyState } from '../net/ws/lobby-state';

/** DOM ids of the open-games list and the Host button. */
export const LOBBY_LIST_ID = 'lobbyList';
export const LOBBY_HOST_ID = 'lobbyHost';
export const LOBBY_CANCEL_ID = 'lobbyCancel';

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
  /** `nowMs` (the controller's clock) lets rows close to expiry look old; without it no row is marked. */
  render(s: LobbyState, nowMs?: number): void;
}

/** Index = element byte on the wire (ELEMENTS order in src/core/data/elements.ts). */
export const LOBBY_ELEMENTS: readonly string[] = ['Fire', 'Air', 'Earth', 'Water', 'Void'];

/** pingHint is the host's round trip in 10 ms units (0 = unknown); see lobby-ping.ts. */
export function pingWord(hint: number): string {
  if (hint === 0) return '';
  return pingBucket(hint);
}

const ISSUES: Record<LobbyIssue, string> = {
  'name-rejected': 'That name cannot be used. Change it under Your name.',
  'no-room': 'That game is gone. Pick another.',
  'rate-limited': 'Slow down a moment, then try again.',
  full: 'No more open games can be listed right now.',
  'already-open': 'You already have a game open.',
  'room-full': 'That game is already full. Pick another.',
};

/** Characters that draw nothing (marks with no letter, blank Braille included): another player's client can send only these. */
const DRAWS_NOTHING = /^[\p{White_Space}\p{Default_Ignorable_Code_Point}\p{M}\p{Cc}\u2800]*$/u;

/** From this many rows the panel is "long": on short windows CSS drops the Find an opponent subline (online-lobby.css). */
export const LOBBY_LONG_ROWS = 3;

export function lobbyElementName(e: number): string {
  return LOBBY_ELEMENTS[e] ?? 'Unknown';
}

/** The status line under the heading: the first applicable problem wins, '' when all is well. */
export function noteFor(s: LobbyState): string {
  if (s.mismatch) return 'This version cannot play against the other players. Reload the page.';
  if (!s.connected) return CONNECTING_TEXT;
  if (!s.supported) return 'Open games are not available right now. Find an opponent still works.';
  if (s.joining) return 'Joining...';
  if (s.expired) return 'Your game timed out. Host it again to keep waiting.';
  if (s.issue) return ISSUES[s.issue];
  return '';
}

function lobbyRow(s: LobbyState, r: LobbyState['rows'][number], nowMs: number | undefined, join: (code: string) => void): HTMLLIElement {
  const old = nowMs !== undefined && isAgingRow(s, r, nowMs);
  const li = el('li', ['onlineLobbyRow', s.joining === r.code ? 'onlineLobbyJoining' : '', old ? 'onlineLobbyOld' : ''].filter((x) => x !== '').join(' '));
  const sent = nameText(r.name);
  const who = DRAWS_NOTHING.test(sent) ? 'Unnamed player' : maskRude(sent);
  const ping = pingWord(r.pingHint);
  li.append(
    asWritten(el('span', 'onlineLobbyName', who)),
    el('span', 'onlineLobbyMeta', [lobbyElementName(r.element), ping].filter((x) => x !== '').join(' · ')),
  );
  if (old) li.append(el('span', 'onlineLobbyAge', 'Old'));
  const btn = el('button', 'menuButton onlineLobbyJoin', 'Join');
  btn.type = 'button';
  btn.dataset['code'] = r.code;
  btn.setAttribute('aria-label', `Join ${who}`);
  btn.disabled = s.joining !== undefined || s.hosted !== undefined;
  btn.addEventListener('click', () => { join(r.code); });
  li.append(btn);
  return li;
}

const asBuilt = new WeakMap<Node, Node>();

function remember(n: HTMLElement): HTMLElement {
  asBuilt.set(n, n.cloneNode(true));
  return n;
}

/**
 * Makes `list` hold `next`, keeping every child that already reads the same. The list is painted once a second: a button that
 * is rebuilt or moved between press and release loses the click, and drops keyboard focus.
 */
function patchList(list: HTMLElement, next: readonly HTMLElement[]): void {
  const old = [...list.children] as HTMLElement[];
  // Compared as built, not as on screen: the browser's page translator changes the words in place.
  const want = next.map((n) => old.find((o) => asBuilt.get(o)?.isEqualNode(n) === true) ?? remember(n));
  for (const o of old) if (!want.includes(o)) o.remove();
  want.forEach((n, i) => { if (list.children[i] !== n) list.insertBefore(n, list.children[i] ?? null); });
}

function wrapTabInside(root: HTMLElement): void {
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const outside = [...(root.parentElement?.querySelectorAll<HTMLButtonElement>('button') ?? [])].some((b) => !root.contains(b));
    if (outside) return;
    const stops = [...root.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.hidden && !b.disabled);
    const first = stops[0];
    const last = stops[stops.length - 1];
    if (!first || !last) return;
    const at = document.activeElement;
    const to = e.shiftKey ? (at === first ? last : undefined) : at === last ? first : undefined;
    if (!to) return;
    e.preventDefault();
    to.focus();
  });
}

function actionButton(id: string, cls: string, text: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', cls, text);
  b.type = 'button';
  b.id = id;
  b.addEventListener('click', (e) => { if (e.detail <= 1) onClick(); }); // Host and Cancel take each other's place
  return b;
}

export function createLobbyView(h: LobbyHandlers): LobbyView {
  const root = el('section', 'onlineLobby');
  root.id = 'lobby';
  root.tabIndex = -1; // holds the keys when every button goes (link down)
  root.setAttribute('aria-labelledby', 'lobbyHeading');
  const heading = el('h2', 'onlineLobbyHeading', 'Open games');
  heading.id = 'lobbyHeading';
  const note = el('p', 'onlineLobbyNote');
  note.id = 'lobbyNote';
  note.setAttribute('role', 'status');
  const list = el('ul', 'onlineLobbyList');
  list.id = LOBBY_LIST_ID;
  // Firefox makes a scrolling box a Tab stop, so it needs a name.
  list.setAttribute('aria-labelledby', 'lobbyHeading');
  const hostBtn = actionButton(LOBBY_HOST_ID, 'menuButton onlineBig', 'Host a game', h.host);
  const mine = el('p', 'onlineChip');
  mine.id = 'lobbyMine';
  mine.setAttribute('role', 'status');
  const cancelBtn = actionButton(LOBBY_CANCEL_ID, 'menuButton onlineBig onlineQuiet', 'Cancel my game', h.cancel);
  const code = el('p', 'onlineLobbyCode');
  code.id = 'lobbyCode';
  root.append(heading, note, mine, code, hostBtn, cancelBtn, list);
  // Focus order: Host / Cancel first, then the Join rows. Tab wraps inside the panel only when it stands alone (the demo); embedded
  // in the Online screen, the screen wraps around all its stops, Back included, so the panel must not wrap early and skip Back.
  wrapTabInside(root);
  onlineBackdrop(root);

  let paintedCode = '';

  return {
    root,
    render(s, nowMs) {
      const usable = s.connected && s.supported && !s.mismatch;
      const text = noteFor(s);
      writeWords(note, text); // a status line written again is read out again
      note.hidden = text === '';
      const rows = usable ? openGames(s) : [];
      // A row that changed or went takes its focused Join button with it; remember its code and hand focus on.
      const active = document.activeElement;
      const focusedCode = active instanceof HTMLElement && list.contains(active) ? active.dataset['code'] : undefined;
      list.setAttribute('aria-busy', String(s.joining !== undefined));
      const items: HTMLElement[] = rows.map((r) => lobbyRow(s, r, nowMs, h.join));
      root.classList.toggle('onlineLobbyLong', rows.length >= LOBBY_LONG_ROWS);
      const hosting = s.hosted !== undefined || s.opening;
      if (usable && rows.length === 0) items.push(el('li', 'onlineLobbyEmpty', hosting ? 'No other open games yet.' : 'No open games yet. Host one and wait here.'));
      patchList(list, items);
      mine.hidden = !hosting || !s.connected; // a dropped link holds no game of mine
      writeWords(mine, s.hosted ? (s.hosted.peerJoined ? 'Someone is joining your game...' : 'Your game is open. Waiting for a player.') : 'Opening your game...');
      // Only my own private game shows its code (to hand to a friend); a public game is found in the list, no code.
      const shareCode = s.hosted?.private === true ? s.hosted.code : undefined;
      code.hidden = shareCode === undefined;
      const shown = shareCode === undefined ? '' : formatRoomCode(shareCode);
      if (shown !== paintedCode) {
        paintedCode = shown;
        code.replaceChildren(...(shown === '' ? [] : ['Game code: ', asWritten(el('span', undefined, shown))]));
      }
      // Host and Cancel swap places: a focused button that gets hidden would drop focus to the page, so hand it to its partner.
      const hadHost = root.contains(document.activeElement) && document.activeElement === hostBtn;
      const hadCancel = root.contains(document.activeElement) && document.activeElement === cancelBtn;
      cancelBtn.hidden = !hosting;
      hostBtn.hidden = !usable || hosting;
      /** Keys handed to another button: a second press of the key that moved them is not for it. */
      const handTo = (b: HTMLElement): void => { if (b !== document.activeElement) settlePresses(b); b.focus(); };
      if (focusedCode !== undefined) {
        const next = [...list.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.dataset['code'] === focusedCode && !b.disabled);
        const fallback = [hostBtn, cancelBtn].find((b) => !b.hidden && !b.disabled);
        if (next) next.focus();
        else if (fallback) handTo(fallback);
        else root.focus();
      }
      if (hadHost && hostBtn.hidden && !cancelBtn.hidden) handTo(cancelBtn);
      else if (hadCancel && cancelBtn.hidden && !hostBtn.hidden) handTo(hostBtn);
      else if (hadHost && hostBtn.hidden) root.focus();
    },
  };
}
