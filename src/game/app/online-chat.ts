// Glue between OnlineClient chat frames, the pure ChatChannel and the DOM dock (docs/ONLINE-PROTOCOL.md 4a).
// The dock shows from the hero pick ('matched'..'checking') through 'playing' and 'ended' (online-chat-model.ts); a new match (not a resume) clears it; leaving online removes it.
import { ChatChannel, type ChatLine } from '../net/ws/chat-channel';
import { CHAT_EMOTES } from '../net/ws/chat-emotes';
import type { ChatIn, ChatRefused, OnlineClient } from '../net/ws/online-client';
import { actionForCode, getBindings, type Bindings } from '../platform/input/bindings';
import { CHAT_PREFS_KEY, loadChatPrefs, saveChatPrefs, type ChatPrefs, type PrefsStorage } from '../net/ws/chat-prefs';
import type { ChatReportStorage } from '../net/ws/chat-report';
import { reportPeerLines } from './online-chat-report';
import { createChatEmoteRow } from './chat-emote-row';
import { createChatView, type ChatView } from './online-chat-view';
import { chatKeyOpens, chatVisibleIn } from './online-chat-model';
import type { QuickState } from './online-quick-model';
import { orPageStorage, safeLocalStorage } from '../platform/storage/local-save-store';
import { watchStoredKey } from '../platform/storage/watch-stored-key';
import { el } from '@ui/dom';
import { focusHeading } from '@ui/keyboard';

const CHAT_TEXT = {
  unsupported: 'Chat is not available right now',
  reconnecting: 'Reconnecting...',
  lost: 'Connection lost. Chat is closed.',
  away: 'Opponent is away',
  limit: 'Chat limit reached for this match',
  tooLong: 'Message is too long',
  notSent: 'Not sent',
  tooFast: 'Not sent (too fast)',
  undelivered: 'Opponent is away; not delivered',
  reported: 'Saved on this device. Nothing was sent.',
  nothingToReport: 'Nothing to report',
  reportNotSaved: 'Could not save the report',
  emotesOnly: 'Emotes only',
  wait: (s: number): string => `Wait ${String(s)} s`,
} as const;

export interface OnlineChat {
  /** The client of this connection; frames from an older client are ignored. */
  attach(c: OnlineClient): void;
  /** Dock visible in 'playing' and 'ended' only. */
  show(state: QuickState): void;
  /** A new match (not a resume): log, seen-set and the limit start over; mute too, unless the opponent is the same as in the last one. */
  newMatch(matchId?: number, sameOpponent?: boolean): void;
  /** Saves and applies chat on/off and emotes-only. */
  setPrefs(p: ChatPrefs): void;
  prefs(): ChatPrefs;
  /** `fn` runs after a second tab's Chat choice has been taken over, so a control can show it. */
  onStoredPrefs(fn: () => void): void;
  peerAway(away: boolean): void;
  reconnecting(): void;
  reconnected(): void;
  /** The connection is over for good; only a new client (`attach`) opens chat again. */
  linkLost(): void;
  destroy(): void;
}

/** A fight reads keys from the page, and the dock keeps every key to itself: focus leaves it. `keepDraft` leaves a half typed line alone. */
function leaveDock(view: ChatView, keepDraft: boolean): void {
  const at = document.activeElement;
  if (!(at instanceof HTMLElement) || !view.root.contains(at)) return;
  if (keepDraft && at instanceof HTMLInputElement && at.type === 'text' && at.value.trim() !== '') return;
  at.blur();
}

/** A dock control that just went dead would drop the keys to the page: hand them to the Chat button (in a fight they are the fight's). */
function keepLiveFocus(view: ChatView, fight: boolean): void {
  const at = document.activeElement;
  if (fight || !(at instanceof HTMLElement) || !view.root.contains(at) || !at.matches('#chatInput:disabled, #chatSend:disabled')) return;
  view.root.querySelector<HTMLElement>('#chatToggle')?.focus();
}

const isTextTarget = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));

function paintLine(line: ChatLine, e: HTMLElement): void {
  const body = e.querySelector('.chat-text');
  if (body && body.textContent !== line.text) body.textContent = line.text;
  e.querySelector('.chat-fail')?.remove();
  if (line.failure !== undefined) {
    e.append(el('span', 'chat-fail', ` (${CHAT_TEXT.notSent})`));
  }
}

/** Mirrors the channel's lines into the view: appends in place, rebuilds on a reset, trim or order repair, and keeps the unread count. */
function createLogRenderer(view: ChatView, channel: ChatChannel): { opened(): void } {
  let unread = 0;
  let rendered: number[] = [];
  const els = new Map<number, HTMLElement>();
  channel.onChange(() => {
    const lines = channel.lines();
    const prefix = rendered.length <= lines.length && rendered.every((id, i) => lines[i]?.id === id);
    const known = new Set(rendered);
    if (!prefix) {
      view.clear();
      els.clear();
      rendered = [];
    }
    if (view.isOpen()) unread = 0;
    for (const line of lines) {
      const old = els.get(line.id);
      if (old) {
        paintLine(line, old);
        continue;
      }
      const e = view.addLine(line.own ? 'you' : 'opponent', line.text);
      els.set(line.id, e);
      rendered.push(line.id);
      paintLine(line, e);
      if (!line.own && !view.isOpen() && !known.has(line.id)) unread++;
    }
    if (lines.length === 0) unread = 0;
    if (!prefix) view.setUnread(unread);
  });
  return { opened: () => { unread = 0; } };
}

/** The button files via `report` (returns the note to show). */
function mountReportButton(view: ChatView, report: () => string): void {
  const b = el('button', 'chat-mute', 'Report');
  b.id = 'chatReport';
  b.type = 'button';
  b.setAttribute('aria-label', 'Report opponent chat');
  b.setAttribute('aria-describedby', 'chatNote');
  b.addEventListener('click', () => { view.setNote(report()); });
  view.root.querySelector('.chat-head')?.append(b);
}

export interface OnlineChatOpts {
  /** Device-local store for prefs and reports; defaults to localStorage when usable. */
  readonly storage?: PrefsStorage & ChatReportStorage;
}

const defaultStorage = (): (PrefsStorage & ChatReportStorage) | undefined => {
  return safeLocalStorage();
};

function sendFromView(view: ChatView, channel: ChatChannel, state: () => QuickState, updateInput: () => void, text: string): boolean {
  const r = channel.send(text);
  switch (r.kind) {
    case 'sent':
      view.setNote('');
      if (state() === 'playing') (document.activeElement as HTMLElement | null)?.blur();
      return true;
    case 'wait': view.setNote(CHAT_TEXT.wait(r.seconds)); return false;
    case 'tooLong': view.setNote(CHAT_TEXT.tooLong); return false;
    case 'limit': updateInput(); return false;
    case 'unavailable': view.setNote(CHAT_TEXT.notSent); return false;
    default: return false;
  }
}

function handleRefusal(view: ChatView, channel: ChatChannel, e: ChatRefused, updateInput: () => void): void {
  const r = channel.refuse(e);
  if (r === undefined) return;
  updateInput();
  if (r.reason === 'limit') return;
  view.setNote(r.reason === 'tooFast' ? CHAT_TEXT.tooFast : r.reason === 'away' ? CHAT_TEXT.undelivered : CHAT_TEXT.notSent);
  const el = view.root.querySelector<HTMLInputElement>('#chatInput');
  if (r.reason === 'tooFast' && el !== null && el.value === '') view.setInputText(r.text);
}

/** Dock Enter-to-leave, the document key that opens the dock and the press that leaves it in a fight; returns the unbinder. */
function bindChatKeys(view: ChatView, getState: () => QuickState, keys: () => Bindings, open: () => void): () => void {
  const input = (): HTMLInputElement | null => view.root.querySelector<HTMLInputElement>('#chatInput');
  const onDockKey = (e: KeyboardEvent): void => {
    const el = input();
    if (e.key === 'Enter' && !e.repeat && getState() === 'playing' && el !== null && e.target === el && el.value.trim() === '' && !e.isComposing) el.blur();
  };
  const onDocKey = (e: KeyboardEvent): void => {
    if (view.root.hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || isTextTarget(e.target)) return;
    if (!chatKeyOpens(getState(), e)) return;
    if (actionForCode(keys(), e.code) !== undefined) return;
    if (e.key === 'Enter' && e.target instanceof Element && e.target.closest('button, a[href], summary') !== null) return; // it presses that control
    e.preventDefault();
    open();
    view.focusInput();
  };
  // The arena cancels its own mouse press, so clicking it would leave the keys in the chat.
  const onPress = (e: Event): void => {
    if (getState() === 'playing' && !view.root.contains(e.target as Node)) leaveDock(view, false);
  };
  view.root.addEventListener('keydown', onDockKey);
  document.addEventListener('keydown', onDocKey);
  document.addEventListener('mousedown', onPress, true);
  return () => {
    document.removeEventListener('keydown', onDocKey);
    document.removeEventListener('mousedown', onPress, true);
  };
}

export function mountOnlineChat(parent: HTMLElement, now: () => number, view: ChatView = createChatView(), opts: OnlineChatOpts = {}): OnlineChat {
  const storage = opts.storage ?? defaultStorage();
  // A refused or blocked storage still keeps the Chat choice while the page is open (reports stay honest on `storage`).
  const prefStore = orPageStorage(storage);
  let prefs = loadChatPrefs(prefStore), matchId = 0;
  let lastMatch: number | undefined;
  let client: OnlineClient | undefined;
  let state: QuickState = 'idle';
  let away = false;
  let reconnect = false;
  let lost = false;
  // A fight reads the keys it started with, whatever a second tab saves meanwhile.
  let fightKeys = getBindings();
  const channel = new ChatChannel({ sendChat: (t) => client?.sendChat(t) }, now);
  parent.append(view.root);
  const emotes = createChatEmoteRow((t) => { sendText(t); });
  view.root.querySelector('#chatPanel')?.append(emotes.root);
  const updateInput = (): void => {
    const off =
      client === undefined || !client.chatSupported() ? CHAT_TEXT.unsupported
        : lost ? CHAT_TEXT.lost
        : reconnect ? CHAT_TEXT.reconnecting
          : channel.limitReached() ? CHAT_TEXT.limit
            : away ? CHAT_TEXT.away
              : undefined;
    view.setInputEnabled(off === undefined && !prefs.emotesOnly, off ?? (prefs.emotesOnly ? CHAT_TEXT.emotesOnly : undefined));
    emotes.setEnabled(off === undefined);
    keepLiveFocus(view, state === 'playing');
  };
  // Friends-first: a relay without chat (WELCOME caps bit0 = 0, e.g. 1.0.0) gets no dock at all, so the Online screens look unchanged.
  const refreshDock = (): void => {
    if (prefs.chatOn && chatVisibleIn(state) && client?.chatSupported() === true) { view.show(); return; }
    // A dock that goes away with the keys in it (a lobby friend leaving) hands them to the screen heading, not the page.
    if (state !== 'playing' && view.root.contains(document.activeElement)) focusHeading(parent);
    view.hide();
  };
  mountReportButton(view, () => {
    const r = reportPeerLines(channel.rawLines(), matchId, now(), 'chat', storage);
    return r.kind === 'report' ? CHAT_TEXT.reported : r.kind === 'empty' ? CHAT_TEXT.nothingToReport : CHAT_TEXT.reportNotSaved;
  });
  const log = createLogRenderer(view, channel);
  const open = (): void => {
    view.setOpen(true);
    log.opened();
  };
  view.root.querySelector('#chatToggle')?.addEventListener('click', () => { if (view.isOpen()) log.opened(); });
  const sendText = (text: string): boolean => sendFromView(view, channel, () => state, updateInput, text);
  view.onSend(sendText);
  view.onMute((m) => { channel.setMuted(m); });
  view.onFilter((on) => { channel.setFilter(on); });

  const unbindKeys = bindChatKeys(view, () => state, () => (state === 'playing' ? fightKeys : getBindings()), open);
  let shownPrefs: () => void = () => undefined;
  // Chat turned off (or back on) in a second tab holds here too, not only after a reload.
  const unwatch = watchStoredKey(CHAT_PREFS_KEY, () => {
    prefs = loadChatPrefs(prefStore);
    updateInput();
    refreshDock();
    shownPrefs();
  });

  return {
    attach(c) {
      client = c;
      reconnect = lost = false; // a budget-exhausted reconnect never calls reconnected()
      away = false;
      // Emotes only hides what the opponent types, as the setting's hint says (emotes travel as their own fixed texts).
      c.onChat = (m: ChatIn) => { if (client === c && prefs.chatOn && (!prefs.emotesOnly || CHAT_EMOTES.some((e) => e.text === m.text))) channel.receive(m); };
      c.onChatError = (e: ChatRefused) => {
        if (client === c) handleRefusal(view, channel, e, updateInput);
      };
      updateInput();
    },
    show(s) {
      const fightStarts = s === 'playing' && state !== 'playing';
      state = s;
      if (fightStarts) fightKeys = getBindings();
      view.root.toggleAttribute('data-live', s === 'playing'); // the dock's keys are the fight's
      updateInput();
      refreshDock();
      if (fightStarts) leaveDock(view, true);
    },
    newMatch(id, sameOpponent = false) {
      if (id !== undefined) matchId = id;
      // A line half typed to the last opponent must not wait in the box for a new one.
      if (lastMatch !== undefined && id !== lastMatch && !sameOpponent) view.setInputText('');
      lastMatch = id;
      away = false;
      const muted = sameOpponent && channel.muted();
      channel.reset();
      channel.setMuted(muted);
      view.setMuted(muted);
      updateInput();
    },
    setPrefs(p) { prefs = p; saveChatPrefs(prefStore, p); updateInput(); refreshDock(); },
    prefs: () => prefs,
    onStoredPrefs(fn) { shownPrefs = fn; },
    peerAway(a) {
      away = a;
      updateInput();
    },
    reconnecting() {
      reconnect = true;
      updateInput();
    },
    reconnected() {
      reconnect = false;
      updateInput();
      refreshDock();
    },
    linkLost() {
      lost = true;
      updateInput();
    },
    destroy() {
      unbindKeys();
      unwatch();
      if (client) {
        client.onChat = () => undefined;
        client.onChatError = () => undefined;
      }
      client = undefined;
      view.destroy();
    },
  };
}
