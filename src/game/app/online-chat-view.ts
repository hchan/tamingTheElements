// DOM chat dock for online matches. No network knowledge beyond reading the wire byte limit: the glue
// feeds lines and state in and takes sends, mute and filter changes out. Text goes in with textContent only.
import { asWritten } from '@ui/dom';
import '@ui/styles/online-chat.css';
import { CHAT_MAX_BYTES } from '../net/ws/chat-rules';

export { CHAT_MAX_BYTES };
export const CHAT_LOG_CAP = 100;

export type ChatSide = 'you' | 'opponent';

export interface ChatView {
  readonly root: HTMLElement;
  show(): void;
  hide(): void;
  isOpen(): boolean;
  setOpen(open: boolean): void;
  focusInput(): void;
  /** Adds a line; opponent lines count as unread while collapsed. Returns the line element. */
  addLine(side: ChatSide, text: string): HTMLElement;
  clear(): void;
  setUnread(n: number): void;
  setNote(text: string): void;
  /** Disabled input shows `note` (for example while reconnecting); enabling clears the note. */
  setInputEnabled(enabled: boolean, note?: string): void;
  setMuted(muted: boolean): void;
  setFilter(on: boolean): void;
  setInputText(text: string): void;
  /** Return false to keep the typed text (it was not sent). */
  onSend(cb: (text: string) => boolean | undefined): void;
  onMute(cb: (muted: boolean) => void): void;
  onFilter(cb: (on: boolean) => void): void;
  destroy(): void;
}

const IME_KEYCODE = 229;
const encoder = new TextEncoder();
const bytesOf = (s: string): number => encoder.encode(s).length;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, id?: string, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (id) e.id = id;
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

function buildDock() {
  const dock = el('div', 'chatDock', 'chat-dock');
  dock.setAttribute('data-keep-focus', '');
  dock.hidden = true;

  const toggle = el('button', 'chatToggle', 'chat-toggle', 'Chat');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'chatPanel');
  toggle.setAttribute('aria-label', 'Chat');
  const unreadBadge = el('span', 'chatUnread', 'chat-unread');
  unreadBadge.setAttribute('aria-hidden', 'true');
  toggle.append(unreadBadge);

  const panel = el('div', 'chatPanel', 'chat-panel');
  panel.hidden = true;
  // Firefox makes a scrolling box a Tab stop, so the panel and the log need names.
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', 'Chat');
  const head = el('div', undefined, 'chat-head');
  const filterLabel = el('label', undefined, 'chat-filter');
  const filter = el('input', 'chatFilter');
  filter.type = 'checkbox';
  filter.checked = true;
  filterLabel.append(filter, el('span', undefined, undefined, 'Hide rude words'));
  const mute = el('button', 'chatMute', 'chat-mute', 'Mute opponent');
  mute.type = 'button';
  mute.setAttribute('aria-pressed', 'false');
  head.append(filterLabel, mute);

  const log = el('div', 'chatLog', 'chat-log');
  log.setAttribute('role', 'log');
  log.setAttribute('aria-label', 'Chat history');
  log.setAttribute('aria-live', 'polite');
  log.setAttribute('aria-relevant', 'additions');

  const row = el('div', undefined, 'chat-row');
  const label = el('label', undefined, 'chat-sr', 'Message');
  const input = el('input', 'chatInput', 'chat-input');
  input.type = 'text';
  input.autocomplete = 'off';
  input.setAttribute('enterkeyhint', 'send');
  input.setAttribute('aria-describedby', 'chatCount');
  input.setAttribute('aria-invalid', 'false');
  label.htmlFor = 'chatInput';
  const send = el('button', 'chatSend', 'chat-send', 'Send');
  send.type = 'button';
  send.disabled = true;
  row.append(label, input, send);
  const count = el('span', 'chatCount', 'chat-count', `0/${String(CHAT_MAX_BYTES)}`);
  const note = el('div', 'chatNote', 'chat-note');
  note.setAttribute('aria-live', 'polite');
  panel.append(head, log, row, count, note);
  dock.append(toggle, panel);
  return { dock, toggle, unreadBadge, panel, filter, mute, log, input, send, count, note };
}

function bindEnterSend(input: HTMLInputElement, doSend: () => void): void {
  input.addEventListener('keydown', (e) => {
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- IME composition reports keyCode 229
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === IME_KEYCODE) return;
    e.preventDefault();
    doSend();
  });
}

/** Typing must never reach the keyboard agent, fullscreen, pause or menu keys (they listen on window). */
function isolateDockKeys(dock: HTMLElement, isOpen: () => boolean, onEscape: () => void): void {
  const stop = (e: Event): void => {
    e.stopPropagation();
  };
  dock.addEventListener('keydown', (e) => {
    // Outside a fight a closed dock has nothing to close: Escape (pad B too) is the screen's Back.
    if (e.key === 'Escape' && dock.dataset['live'] === undefined && !isOpen()) return;
    stop(e);
    // Escape that drops an input method's conversion is the input method's, not ours.
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- IME composition reports keyCode 229
    if (e.key === 'Escape' && !e.isComposing && e.keyCode !== IME_KEYCODE) {
      e.preventDefault();
      onEscape();
    }
  });
  dock.addEventListener('keypress', stop);
}

/**
 * A mouse press must not leave a dock control focused: the dock keeps every key to itself, so the fighter would stop moving and
 * Space would press the control again. On the dock, not per button, so that the ones added later (Report, quick chat) count.
 */
function keepFocusOnPress(dock: HTMLElement, filter: HTMLInputElement): void {
  dock.addEventListener('mousedown', (e) => {
    if ((e.target as Element).closest('button, input[type="checkbox"]')) e.preventDefault();
  });
  // A click on a label's text focuses its box whatever the press did, so tick the box ourselves.
  filter.parentElement?.addEventListener('click', (e) => {
    if (e.target === filter) return;
    e.preventDefault();
    filter.click();
  });
}

function appendChatLine(log: HTMLElement, side: 'you' | 'opponent', text: string): HTMLElement {
  const line = el('div', undefined, `chat-line chat-${side}`);
  line.append(el('span', undefined, 'chat-who', side === 'you' ? 'You:' : 'Opponent:'), ' ');
  const body = el('span', undefined, 'chat-text', text);
  body.dir = 'auto';
  line.append(asWritten(body));
  log.append(line);
  return line;
}

/** Unread badge text (capped at 9+) and the toggle's aria label. */
export function unreadLook(n: number): { badge: string; label: string } {
  return {
    badge: n <= 0 ? '' : n > 9 ? '9+' : String(n),
    label: n > 0 ? `Chat, ${String(n)} unread` : 'Chat',
  };
}

/** Byte counter text, over-limit flag and whether Send is disabled for the typed text. */
export function countLook(
  value: string,
  enabled: boolean,
): { text: string; over: boolean; sendDisabled: boolean } {
  const n = bytesOf(value);
  const over = n > CHAT_MAX_BYTES;
  return {
    text: `${String(n)}/${String(CHAT_MAX_BYTES)}`,
    over,
    sendDisabled: !enabled || over || value.trim() === '',
  };
}

function writeUnread(badge: HTMLElement, toggle: HTMLElement, n: number): void {
  const look = unreadLook(n);
  badge.textContent = look.badge;
  toggle.setAttribute('aria-label', look.label);
}

function writeCount(els: { count: HTMLElement; input: HTMLInputElement; send: HTMLButtonElement }, enabled: boolean): void {
  const look = countLook(els.input.value, enabled);
  els.count.textContent = look.text;
  els.count.classList.toggle('over', look.over);
  els.input.setAttribute('aria-invalid', String(look.over));
  els.send.disabled = look.sendDisabled;
}

export function createChatView(): ChatView {
  const { dock, toggle, unreadBadge, panel, filter, mute, log, input, send, count, note } = buildDock();
  let unread = 0;
  let open = false;
  let enabled = true;
  let sendCb: (text: string) => boolean | undefined = () => undefined;
  let muteCb: (muted: boolean) => void = () => undefined;
  let filterCb: (on: boolean) => void = () => undefined;

  const renderUnread = (): void => { writeUnread(unreadBadge, toggle, unread); };
  const renderCount = (): void => { writeCount({ count, input, send }, enabled); };
  const blurIfInDock = (): void => {
    if (dock.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  };
  const setOpen = (next: boolean): void => {
    open = next;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      unread = 0;
      renderUnread();
      log.scrollTop = log.scrollHeight;
    } else if (dock.dataset['live'] !== undefined) blurIfInDock();
    else if (dock.contains(document.activeElement)) toggle.focus();
  };
  const doSend = (): void => {
    renderCount(); // a grammar checker or text expander may write the box with no `input` event
    if (send.disabled) return;
    if (sendCb(input.value) === false) return;
    input.value = '';
    if (document.activeElement === send) input.focus(); // Send goes dead with the box empty
    renderCount();
  };

  toggle.addEventListener('click', () => { setOpen(!open); });
  send.addEventListener('click', doSend);
  input.addEventListener('input', renderCount);
  input.addEventListener('change', renderCount); // a form filler may send only this; it wakes the Send button
  mute.addEventListener('click', () => {
    const next = mute.getAttribute('aria-pressed') !== 'true';
    mute.setAttribute('aria-pressed', String(next));
    muteCb(next);
  });
  filter.addEventListener('change', () => { filterCb(filter.checked); });
  // jsdom-style click() on a checkbox fires change; keep a click fallback out of the way.
  bindEnterSend(input, doSend);
  keepFocusOnPress(dock, filter);
  isolateDockKeys(dock, () => open, () => { setOpen(false); });

  return {
    root: dock,
    show: () => { dock.hidden = false; },
    hide: () => { blurIfInDock(); dock.hidden = true; },
    isOpen: () => open,
    setOpen,
    focusInput: () => { input.focus(); },
    addLine(side, text) {
      const line = appendChatLine(log, side, text);
      while (log.children.length > CHAT_LOG_CAP) log.firstElementChild?.remove();
      if (open) log.scrollTop = log.scrollHeight;
      else if (side === 'opponent') {
        unread += 1;
        renderUnread();
      }
      return line;
    },
    clear() {
      log.replaceChildren();
      unread = 0;
      renderUnread();
      note.textContent = '';
    },
    setUnread(n) {
      unread = Math.max(0, Math.floor(n));
      renderUnread();
    },
    setNote: (text) => { note.textContent = text; },
    setInputEnabled(on, text = '') {
      enabled = on;
      input.disabled = !on;
      note.textContent = on ? '' : text;
      renderCount();
    },
    setMuted: (m) => { mute.setAttribute('aria-pressed', String(m)); },
    setFilter: (on) => { filter.checked = on; },
    setInputText(text) {
      input.value = text;
      renderCount();
    },
    onSend: (cb) => { sendCb = cb; },
    onMute: (cb) => { muteCb = cb; },
    onFilter: (cb) => { filterCb = cb; },
    destroy: () => { dock.remove(); },
  };
}
