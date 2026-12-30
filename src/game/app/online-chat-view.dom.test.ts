// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHAT_LOG_CAP, CHAT_MAX_BYTES, createChatView, type ChatView } from './online-chat-view';
import { FORBIDDEN_ONLINE_WORDS_RE as FORBIDDEN } from '@ui/forbidden-words-testkit';
import { byIdAs } from '@ui/typed-byid-testkit';

const q = byIdAs;
let view: ChatView | undefined;
const make = (): ChatView => {
  view = createChatView();
  document.body.append(view.root);
  view.show();
  return view;
};
afterEach(() => {
  view?.destroy();
  view = undefined;
  document.body.replaceChildren();
});

describe('online chat view', () => {
  it('starts collapsed with the right aria and ids', () => {
    make();
    const toggle = q<HTMLButtonElement>('chatToggle');
    expect(q('chatDock').hasAttribute('data-keep-focus')).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-controls')).toBe('chatPanel');
    expect(q('chatPanel').hidden).toBe(true);
    expect(q('chatUnread').getAttribute('aria-hidden')).toBe('true');
    const log = q('chatLog');
    expect(log.getAttribute('role')).toBe('log');
    expect(log.getAttribute('aria-live')).toBe('polite');
    expect(q('chatMute').getAttribute('aria-pressed')).toBe('false');
    expect(q('chatInput').hasAttribute('maxlength')).toBe(false);
    expect(q('chatFilter').parentElement?.textContent).toContain('Hide rude words');
    expect(q('chatNote').getAttribute('aria-live')).toBe('polite');
  });

  it('is hidden until shown', () => {
    view = createChatView();
    expect(view.root.hidden).toBe(true);
    view.show();
    expect(view.root.hidden).toBe(false);
    view.hide();
    expect(view.root.hidden).toBe(true);
  });

  it('counts unread while collapsed, 1-9 then 9+, and expanding clears it', () => {
    const v = make();
    v.addLine('opponent', 'hi');
    v.addLine('opponent', 'there');
    expect(q('chatUnread').textContent).toBe('2');
    expect(q('chatToggle').getAttribute('aria-label')).toBe('Chat, 2 unread');
    for (let i = 0; i < 7; i++) v.addLine('opponent', 'x');
    expect(q('chatUnread').textContent).toBe('9');
    v.addLine('opponent', 'x');
    expect(q('chatUnread').textContent).toBe('9+');
    q('chatToggle').click();
    expect(q('chatToggle').getAttribute('aria-expanded')).toBe('true');
    expect(q('chatPanel').hidden).toBe(false);
    expect(q('chatUnread').textContent).toBe('');
    expect(q('chatToggle').getAttribute('aria-label')).toBe('Chat');
    v.addLine('opponent', 'open now');
    expect(q('chatUnread').textContent).toBe('');
  });

  it('does not count own lines as unread', () => {
    const v = make();
    v.addLine('you', 'mine');
    expect(q('chatUnread').textContent).toBe('');
  });

  it('keeps hostile text as text', () => {
    const v = make();
    const bad = '<img src=x onerror=alert(1)>';
    v.addLine('opponent', bad);
    const log = q('chatLog');
    expect(log.querySelector('img')).toBeNull();
    expect(log.textContent).toContain(bad);
    expect(log.querySelector('[dir="auto"]')?.textContent).toBe(bad);
    expect(log.textContent).toContain('Opponent:');
  });

  it('labels own lines You:', () => {
    make().addLine('you', 'hello');
    expect(q('chatLog').textContent).toContain('You:');
  });

  // Replaces tests/e2e/chat-screenshot.spec.ts DOM expects: dock visible, panel opens, opponent line gets its class.
  it('shows the dock, opens the panel on toggle, and tags a received line chat-opponent', () => {
    const v = make();
    expect(q('chatDock').hidden).toBe(false);
    expect(q('chatPanel').hidden).toBe(true);
    q('chatToggle').click();
    expect(q('chatPanel').hidden).toBe(false);
    const line = v.addLine('opponent', 'GG');
    expect(line.className).toBe('chat-line chat-opponent');
    expect(q('chatLog').querySelector('.chat-line.chat-opponent .chat-text')?.textContent).toBe('GG');
    expect(q('chatLog').querySelector('.chat-who')?.textContent).toBe('Opponent:');
  });

  it('never shows a banned player word', () => {
    const v = make();
    q('chatToggle').click();
    v.addLine('you', 'hi');
    v.setNote('Wait 2 s');
    v.setInputEnabled(false, 'Reconnecting...');
    const all = [...document.querySelectorAll('*')].flatMap((e) => [e.textContent, e.getAttribute('aria-label') ?? '', e.getAttribute('title') ?? '']);
    for (const t of all) expect(t).not.toMatch(FORBIDDEN);
  });

  it('caps the log at 100 lines', () => {
    const v = make();
    for (let i = 0; i < CHAT_LOG_CAP + 5; i++) v.addLine('you', `m${String(i)}`);
    expect(q('chatLog').children.length).toBe(CHAT_LOG_CAP);
    expect(q('chatLog').textContent).not.toMatch(/\bm0\b/);
    expect(q('chatLog').textContent).toContain(`m${String(CHAT_LOG_CAP + 4)}`);
  });

  it('counts UTF-8 bytes and disables Send over 120', () => {
    make();
    q('chatToggle').click();
    const input = q<HTMLInputElement>('chatInput');
    const send = q<HTMLButtonElement>('chatSend');
    expect(send.disabled).toBe(true);
    input.value = 'a'.repeat(120);
    input.dispatchEvent(new Event('input'));
    expect(q('chatCount').textContent).toBe('120/120');
    expect(send.disabled).toBe(false);
    expect(input.getAttribute('aria-describedby')).toBe('chatCount');
    expect(input.getAttribute('aria-invalid')).toBe('false');
    input.value = 'a'.repeat(119) + 'é';
    input.dispatchEvent(new Event('input'));
    expect(q('chatCount').textContent).toBe('121/120');
    expect(send.disabled).toBe(true);
    expect(q('chatCount').classList.contains('over')).toBe(true);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(CHAT_MAX_BYTES).toBe(120);
  });

  it('sends through the handler, clears on success and keeps text on false', () => {
    const v = make();
    q('chatToggle').click();
    const onSend = vi.fn<(t: string) => boolean | undefined>(() => false);
    v.onSend(onSend);
    const input = q<HTMLInputElement>('chatInput');
    input.value = 'go';
    input.dispatchEvent(new Event('input'));
    q('chatSend').click();
    expect(onSend).toHaveBeenCalledWith('go');
    expect(input.value).toBe('go');
    onSend.mockReturnValue(undefined);
    q('chatSend').click();
    expect(input.value).toBe('');
    expect(q('chatCount').textContent).toBe('0/120');
  });

  it('Enter sends but not while composing; Esc collapses and blurs', () => {
    const v = make();
    q('chatToggle').click();
    const onSend = vi.fn();
    v.onSend(onSend);
    const input = q<HTMLInputElement>('chatInput');
    input.focus();
    input.value = 'yo';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }));
    expect(onSend).not.toHaveBeenCalled();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(onSend).toHaveBeenCalledTimes(1);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(q('chatToggle').getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).not.toBe(input);
  });

  it('leaves the Escape that drops an input method conversion to the input method', () => {
    const v = make();
    q('chatToggle').click();
    const input = q<HTMLInputElement>('chatInput');
    input.focus();
    for (const init of [{ isComposing: true }, { keyCode: 229 }]) {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...init }));
      expect(v.isOpen()).toBe(true);
      expect(document.activeElement).toBe(input);
    }
  });

  it('stops keydown and keypress inside the dock from reaching the window', () => {
    make();
    q('chatToggle').click();
    const seen = vi.fn();
    const keyup = vi.fn();
    window.addEventListener('keydown', seen);
    window.addEventListener('keypress', seen);
    window.addEventListener('keyup', keyup);
    q('chatInput').dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', bubbles: true }));
    q('chatInput').dispatchEvent(new KeyboardEvent('keypress', { code: 'KeyF', bubbles: true }));
    q('chatInput').dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF', bubbles: true }));
    window.removeEventListener('keydown', seen);
    window.removeEventListener('keypress', seen);
    window.removeEventListener('keyup', keyup);
    expect(seen).not.toHaveBeenCalled();
    expect(keyup).toHaveBeenCalledTimes(1);
  });

  it('buttons keep focus on mousedown', () => {
    make();
    const ev = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    q('chatSend').dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
  });

  it('a mouse press on any dock button leaves the focus alone, one added later too (Report, quick chat)', () => {
    make();
    const late = document.createElement('button');
    q('chatPanel').append(late);
    for (const b of [late, q('chatMute'), q('chatToggle'), q('chatFilter')]) {
      const ev = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      b.dispatchEvent(ev);
      expect(ev.defaultPrevented).toBe(true);
    }
    // The text field must still take the focus from a press.
    const ev = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    q('chatInput').dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
  });

  it('a click on the "Hide rude words" text toggles the box without focusing it', () => {
    const v = make();
    const changed = vi.fn();
    v.onFilter(changed);
    const box = q<HTMLInputElement>('chatFilter');
    const text = box.nextElementSibling as HTMLElement;
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
    text.dispatchEvent(ev);
    // Left to the browser, the label would focus the box and the movement keys would stop at the dock.
    expect(ev.defaultPrevented).toBe(true);
    expect(box.checked).toBe(false);
    expect(changed).toHaveBeenCalledExactlyOnceWith(false);
    expect(document.activeElement).not.toBe(box);
    // The box itself still works as any checkbox.
    box.click();
    expect(box.checked).toBe(true);
  });

  it('mute and filter toggles report and reflect state', () => {
    const v = make();
    q('chatToggle').click();
    const onMute = vi.fn();
    const onFilter = vi.fn();
    v.onMute(onMute);
    v.onFilter(onFilter);
    q('chatMute').click();
    expect(onMute).toHaveBeenCalledWith(true);
    expect(q('chatMute').getAttribute('aria-pressed')).toBe('true');
    q<HTMLInputElement>('chatFilter').click();
    expect(onFilter).toHaveBeenCalledWith(false);
    v.setMuted(false);
    expect(q('chatMute').getAttribute('aria-pressed')).toBe('false');
  });

  it('disables the input with a note', () => {
    const v = make();
    v.setInputEnabled(false, 'Reconnecting...');
    expect(q<HTMLInputElement>('chatInput').disabled).toBe(true);
    expect(q<HTMLButtonElement>('chatSend').disabled).toBe(true);
    expect(q('chatNote').textContent).toBe('Reconnecting...');
    v.setInputEnabled(true);
    expect(q<HTMLInputElement>('chatInput').disabled).toBe(false);
    expect(q('chatNote').textContent).toBe('');
  });

  it('hide() moves focus out of the dock and keeps the open state', () => {
    const v = make();
    v.setOpen(true);
    v.focusInput();
    expect(v.root.contains(document.activeElement)).toBe(true);
    v.hide();
    expect(v.root.contains(document.activeElement)).toBe(false);
    expect(q('chatToggle').getAttribute('aria-expanded')).toBe('true');
  });
});

// Grammar checkers, text expanders and form fillers may write the box without the `input` event.
describe('online chat view with text written by a browser extension', () => {
  const fill = (text: string): HTMLInputElement => {
    const input = q<HTMLInputElement>('chatInput');
    input.value = text;
    return input;
  };
  const enter = (input: HTMLInputElement): void => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  };
  const listen = (): string[] => {
    const sent: string[] = [];
    make().onSend((t) => { sent.push(t); return true; });
    return sent;
  };

  it('sends it on Enter although no event told the dock', () => {
    const sent = listen();
    enter(fill('good game'));
    expect(sent).toEqual(['good game']);
    expect(q<HTMLButtonElement>('chatSend').disabled).toBe(true);
  });

  it('lets Send be pressed after a bare change event', () => {
    const sent = listen();
    fill('good game').dispatchEvent(new Event('change', { bubbles: true }));
    const send = q<HTMLButtonElement>('chatSend');
    expect(send.disabled).toBe(false);
    send.click();
    expect(sent).toEqual(['good game']);
  });

  it('keeps a too long rewrite in the box', () => {
    const sent = listen();
    const input = fill('hi');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    enter(fill('x'.repeat(CHAT_MAX_BYTES + 1)));
    expect(sent).toEqual([]);
    expect(input.value).toHaveLength(CHAT_MAX_BYTES + 1);
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });

  it('sends nothing from a closed (disabled) box', () => {
    const sent = listen();
    view?.setInputEnabled(false, 'Reconnecting');
    enter(fill('good game'));
    expect(sent).toEqual([]);
  });
});

describe('online chat scroll boxes', () => {
  it('names the panel and the log, which Firefox makes Tab stops when they scroll', () => {
    make();
    const box = q('chatPanel') as HTMLElement | null;
    expect(box?.getAttribute('role')).toBe('group');
    expect(box?.getAttribute('aria-label')).toBe('Chat');
    // No tabindex=-1: that would take away keyboard scrolling of the box.
    expect(box?.hasAttribute('tabindex')).toBe(false);
    expect(q('chatLog').getAttribute('aria-label')).toBe('Chat history');
    expect(q('chatLog').hasAttribute('tabindex')).toBe(false);
  });
});
