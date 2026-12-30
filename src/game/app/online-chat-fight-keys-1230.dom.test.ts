// @vitest-environment happy-dom
// The key that opens the Online chat goes by the keys the running fight reads, not by what a second tab saved since.
import { afterEach, describe, expect, it } from 'vitest';
import { KeyboardAgent } from '../input/keyboard-agent';
import type { OnlineClient } from '../net/ws/online-client';
import { DEFAULT_BINDINGS, getBindings, rebind, setBindings, type Bindings } from '../platform/input/bindings';
import { SAVE_KEY } from '../platform/storage/save-store';
import { mountOnlineChat, type OnlineChat } from './online-chat';

class FakeClient {
  onChat: () => void = () => undefined;
  onChatError: () => void = () => undefined;
  chatSupported(): boolean { return true; }
  sendChat(): number { return 0; }
}

const T_ATTACKS = rebind(DEFAULT_BINDINGS, 'slot1', ['KeyT']);
let chat: OnlineChat;
let detach: () => void;

/** The dock as a fight starts, with the fight's own keyboard reader, which holds the keys of that moment (arena-input.ts). */
function fight(keys: Bindings): { agent: KeyboardAgent; panel: () => HTMLElement } {
  setBindings(keys);
  const parent = document.body.appendChild(document.createElement('div'));
  chat = mountOnlineChat(parent, () => 0);
  chat.attach(new FakeClient() as unknown as OnlineClient);
  chat.show('playing');
  const agent = new KeyboardAgent({ capturable: () => true, bindings: getBindings(), arcade: true });
  detach = agent.attach(window);
  return { agent, panel: () => parent.querySelector('#chatPanel') as HTMLElement };
}

function otherTabSaves(was: Bindings, now: Bindings): void {
  window.dispatchEvent(new StorageEvent('storage', {
    key: SAVE_KEY, oldValue: JSON.stringify({ keyBindings: was }), newValue: JSON.stringify({ keyBindings: now }),
  }));
}

const pressT = (): void => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 't', code: 'KeyT', bubbles: true, cancelable: true })); };

afterEach(() => {
  detach();
  chat.destroy();
  document.body.replaceChildren();
  setBindings(DEFAULT_BINDINGS);
});

describe('a second tab rebinds while an online fight runs', () => {
  it('keeps the fight\'s attack on T from opening the chat', () => {
    const { agent, panel } = fight(T_ATTACKS);
    otherTabSaves(T_ATTACKS, DEFAULT_BINDINGS);
    pressT();
    expect(agent.holdsKey()).toBe(true);
    expect(panel().hidden).toBe(true);
  });

  it('keeps T opening the chat when the fight does not read it', () => {
    const { agent, panel } = fight(DEFAULT_BINDINGS);
    otherTabSaves(DEFAULT_BINDINGS, T_ATTACKS);
    pressT();
    expect(agent.holdsKey()).toBe(false);
    expect(panel().hidden).toBe(false);
  });

  it('goes by the new keys once the fight is over', () => {
    const { panel } = fight(DEFAULT_BINDINGS);
    otherTabSaves(DEFAULT_BINDINGS, T_ATTACKS);
    chat.show('ended');
    pressT();
    expect(panel().hidden).toBe(true);
  });
});
