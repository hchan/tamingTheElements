// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import { attachRelayCore } from '../../testing/net/relay-core-service';
import type { OnlineClient } from '../net/ws/online-client';
import { mountOnlineChat, type OnlineChat } from './online-chat';
import { resetRestMemory } from './online-quick-model';
import { click, play, q, rig, run, sessionWith, type Rig } from './online-quick-kit';

const h$ = vi.hoisted((): { created: Array<{ launch: ArenaLaunch }>; save: unknown } => ({ created: [], save: undefined }));

vi.mock('../platform/storage/create-save-store', () => ({
  createSaveStore: () => ({
    load: () => Promise.resolve({ ok: true, value: (h$.save ??= newEmptyState()) }),
    save: (s: SaveV2) => { h$.save = s; return Promise.resolve({ ok: true, value: s }); },
  }),
}));

vi.mock('../boot/phaser-config', () => ({
  createGame: (_host: HTMLElement, launch: ArenaLaunch) => {
    let once: (() => void) | undefined;
    const g = { launch, destroy() { queueMicrotask(() => once?.()); }, events: { once: (_e: string, fn: () => void) => void (once = fn) } };
    h$.created.push(g);
    return g;
  },
}));

class FakeClient {
  seq = 0;
  onChat: (m: { seq: number; text: string }) => void = () => undefined;
  onChatError: () => void = () => undefined;
  chatSupported(): boolean { return true; }
  sendChat(): number { return this.seq++; }
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('the chat and the keys of a fight', () => {
  let chat: OnlineChat;
  let c: FakeClient;
  let parent: HTMLElement;
  const el = (id: string): HTMLElement => parent.querySelector<HTMLElement>(`#${id}`) as HTMLElement;
  const input = (): HTMLInputElement => el('chatInput') as HTMLInputElement;
  const openBox = (): void => { el('chatToggle').click(); input().focus(); };
  const key = (target: Element, init: KeyboardEventInit): KeyboardEvent => {
    const e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(e);
    return e;
  };

  beforeEach(() => {
    parent = document.createElement('div');
    document.body.append(parent);
    c = new FakeClient();
    chat = mountOnlineChat(parent, () => 0);
    chat.attach(c as unknown as OnlineClient);
    chat.show('waiting-pick');
  });
  afterEach(() => { chat.destroy(); });

  it('gives the keys back when the fight starts with the chat box empty', () => {
    openBox();
    chat.show('playing');
    expect(document.activeElement).toBe(document.body);
  });

  it('takes the keys off a chat button when the fight starts', () => {
    el('chatToggle').click();
    el('chatMute').focus();
    chat.show('playing');
    expect(document.activeElement).toBe(document.body);
  });

  it('keeps a half typed line when the fight starts', () => {
    openBox();
    input().value = 'good lu';
    chat.show('playing');
    expect(document.activeElement).toBe(input());
  });

  it('leaves the box alone when the running fight is painted again', () => {
    chat.show('playing');
    openBox();
    chat.show('playing');
    expect(document.activeElement).toBe(input());
  });

  it('gives the keys back on a press on the arena, which cancels its own', () => {
    chat.show('playing');
    openBox();
    const canvas = document.createElement('canvas');
    canvas.addEventListener('mousedown', (e) => { e.preventDefault(); });
    document.body.append(canvas);
    el('chatLog').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(document.activeElement).toBe(input());
    canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(document.body);
  });

  it('drops opponent lines that arrive while chat is switched off', () => {
    chat.show('playing');
    chat.setPrefs({ ...chat.prefs(), chatOn: false });
    c.onChat({ seq: 0, text: 'said while off' });
    chat.setPrefs({ ...chat.prefs(), chatOn: true });
    expect(el('chatLog').textContent).toBe('');
    expect(el('chatUnread').textContent).toBe('');
  });

  it('leaves Enter to a focused button, and still opens on Enter elsewhere', () => {
    chat.show('ended');
    const again = document.createElement('button');
    document.body.append(again);
    again.focus();
    expect(key(again, { key: 'Enter', code: 'NumpadEnter' }).defaultPrevented).toBe(false);
    expect(el('chatPanel').hidden).toBe(true);
    again.blur();
    expect(key(document.body, { key: 'Enter', code: 'NumpadEnter' }).defaultPrevented).toBe(true);
    expect(el('chatPanel').hidden).toBe(false);
  });
});

describe('Mute opponent over Play again', () => {
  beforeEach(() => {
    h$.created.length = 0;
    h$.save = undefined;
    resetRestMemory();
  });

  const nextFight = async (r: Rig, a: HTMLElement, b: HTMLElement): Promise<void> => {
    for (const g of h$.created) g.launch.net?.onStatus?.('running', sessionWith(111) as never);
    for (const g of h$.created) g.launch.onEnd?.({ winner: 0, activeSlot: 0, capturedIndices: [] });
    await run(r, 1500);
    click(a, 'quickAgain');
    click(b, 'quickAgain');
    await run(r, 4000);
    click(a, 'quickReady');
    click(b, 'quickReady');
    await run(r, 3000);
    expect(h$.created).toHaveLength(4);
  };
  const say = (n: HTMLElement, line: string): void => {
    const box = q(n, 'chatInput') as HTMLInputElement;
    box.value = line;
    box.dispatchEvent(new Event('input'));
    click(n, 'chatSend');
  };

  it.each([[true, 'true', ''], [false, 'false', 'Opponent: me again']])('same opponent: %s, muted after: %s', async (rematch, pressed, heard) => {
    const r = rig();
    attachRelayCore(r.h.svc, r.h.clock, { rematch, chat: true });
    const [a, b] = await play(r);
    click(a, 'chatMute');
    await nextFight(r, a, b);
    say(b, 'me again');
    await run(r, 200);
    expect(q(a, 'chatMute').getAttribute('aria-pressed')).toBe(pressed);
    expect([...a.querySelectorAll('#chatLog .chat-line')].map((l) => l.textContent).join()).toBe(heard);
    r.unmounts.forEach((u) => { u(); });
  });
});
