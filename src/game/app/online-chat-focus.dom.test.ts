// @vitest-environment happy-dom
// Keyboard focus in the Online chat dock when the control holding it is disabled or the dock goes away. happy-dom does not
// blur a disabled element (browsers do), so "kept" means: focus is on an element that is enabled and not inside [hidden].
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { OnlineClient } from '../net/ws/online-client';
import type { TestWs } from '../../testing/net/fake-online-service';
import { mountOnlineChat, type OnlineChat } from './online-chat';
import { click, memoryStorage, q, rig, run, type Rig } from './online-quick-kit';
import { resetRestMemory } from './online-quick-model';

class FakeClient {
  seq = 0;
  chatSupported(): boolean { return true; }
  sendChat(): number { return this.seq++; }
  onChat = (): void => undefined;
  onChatError = (): void => undefined;
}

let parent: HTMLElement;
let chat: OnlineChat;
let live: Rig | undefined;
const byId = (id: string): HTMLElement => q(parent, id);
const input = (): HTMLInputElement => byId('chatInput') as HTMLInputElement;
const type = (text: string): void => {
  input().value = text;
  input().dispatchEvent(new Event('input'));
};

function usable(): HTMLElement {
  const at = document.activeElement as HTMLElement;
  expect(at).not.toBe(document.body);
  expect(at.matches(':disabled')).toBe(false);
  expect(at.closest('[hidden]')).toBeNull();
  return at;
}

beforeEach(() => {
  resetRestMemory();
  parent = document.createElement('div');
  document.body.append(parent);
  chat = mountOnlineChat(parent, () => 0, undefined, { storage: memoryStorage() });
  chat.attach(new FakeClient() as unknown as OnlineClient);
});
afterEach(() => {
  chat.destroy();
  live?.unmounts.forEach((u) => { u(); });
  live = undefined;
  document.body.replaceChildren();
});

describe('Online chat: the keyboard is never left on a dead control', () => {
  it('sending with the Send button on the result card moves on to the message box', () => {
    chat.show('ended');
    byId('chatToggle').click();
    type('good game');
    byId('chatSend').focus();
    byId('chatSend').click();
    expect(usable()).toBe(input());
  });

  it('an opponent who goes away while a line is being typed leaves focus on the Chat button', () => {
    chat.show('ended');
    byId('chatToggle').click();
    input().focus();
    chat.peerAway(true);
    expect(usable()).toBe(byId('chatToggle'));
  });

  it('a dock that goes away while being typed in (the lobby friend left) leaves focus on the screen heading', () => {
    const heading = document.createElement('h1');
    parent.prepend(heading);
    chat.show('waiting-pick');
    byId('chatToggle').click();
    input().focus();
    chat.show('idle');
    expect(byId('chatDock').hidden).toBe(true);
    expect(usable()).toBe(heading);
  });

  it('in a fight the same does not put the keys on a dock button, which would stop the fighter', () => {
    chat.show('playing');
    byId('chatToggle').click();
    input().focus();
    chat.peerAway(true);
    expect(document.activeElement).not.toBe(byId('chatToggle'));
  });

  it('typing on the hero pick when the match is lost ends on Try again, not in the hidden dock', async () => {
    const r = (live = rig());
    r.h.svc.caps = 1;
    const a = r.mount();
    const b = r.mount();
    click(a, 'quickFind');
    await r.h.flush();
    click(b, 'quickFind');
    await run(r, 500);
    expect(q(a, 'chatDock').hidden).toBe(false);
    q(a, 'chatToggle').click();
    q(a, 'chatInput').focus();
    r.h.svc.resumeSessions = false;
    (r.h.svc.sockets[0] as TestWs).drop(1006);
    await run(r, 5000);
    expect(q(a, 'chatDock').hidden).toBe(true);
    expect(usable()).toBe(q(a, 'quickRetry'));
  });
});
