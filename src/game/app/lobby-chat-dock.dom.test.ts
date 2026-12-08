// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FakeLobbyRelay } from '../net/ws/fake-lobby-relay';
import { encodeRoomOpen, nameBytes } from '../net/ws/lobby-protocol';
import { initialLobbyState, type LobbyState } from '../net/ws/lobby-state';
import type { OnlineClient } from '../net/ws/online-client';
import { lobbyChatState, mountLobbyChatDock, type LobbyChatDock } from './lobby-chat-dock';
import { FORBIDDEN_WORDS_RE as FORBIDDEN } from '@ui/forbidden-words-testkit';


/** Two chat clients joined back to back (the fake lobby relay does not carry chat). */
class Peer {
  other: Peer | undefined;
  sent: string[] = [];
  onChat: (m: { seq: number; text: string }) => void = () => undefined;
  onChatError: (e: { seq: number; code: number; retryAfterSec: number }) => void = () => undefined;
  chatSupported(): boolean { return true; }
  sendChat(t: string): number {
    this.sent.push(t);
    this.other?.onChat({ seq: this.sent.length, text: t });
    return this.sent.length;
  }
}

let parent: HTMLElement;
let dock: LobbyChatDock;
let a: Peer;
const q = (id: string): HTMLElement => parent.querySelector<HTMLElement>(`#${id}`) as HTMLElement;
const lines = (): string[] => [...parent.querySelectorAll('#chatLog .chat-line')].map((l) => l.textContent);
const st = (o: Partial<LobbyState>): LobbyState => ({ ...initialLobbyState(), connected: true, supported: true, ...o });
const hosted = (peerJoined: boolean): LobbyState['hosted'] => ({ code: 'AAAAA2', expiresMs: 1, peerJoined, private: false });
const match = { matchId: 7, slot: 0, seed: 1 };

beforeEach(() => {
  parent = document.createElement('div');
  document.body.append(parent);
  dock = mountLobbyChatDock(parent, () => 0, undefined, { storage: undefined });
  a = new Peer();
  const b = new Peer();
  a.other = b;
  b.other = a;
  dock.attach(a as unknown as OnlineClient);
});
afterEach(() => {
  dock.destroy();
  document.body.replaceChildren();
});

describe('lobby chat dock', () => {
  it('maps lobby state to dock state', () => {
    expect(lobbyChatState(st({}))).toBe('idle');
    expect(lobbyChatState(st({ hosted: hosted(false) }))).toBe('idle');
    expect(lobbyChatState(st({ hosted: hosted(true) }))).toBe('waiting-pick');
    expect(lobbyChatState(st({ match }), 'playing')).toBe('playing');
    expect(lobbyChatState(st({ match }), 'ended')).toBe('ended');
  });

  it('follows a hosted game on the fake lobby relay: hidden alone, shown once a friend joins', () => {
    const relay = new FakeLobbyRelay();
    const host = relay.connect();
    const open = encodeRoomOpen({ element: 0, flags: 0, pingHint: 0, name: nameBytes('Ash') });
    if (!open) throw new Error('open frame');
    host.send(open);
    expect(relay.roomCount).toBe(1);
    dock.sync(st({ hosted: hosted(false) }));
    expect(q('chatDock').hidden).toBe(true);
    dock.sync(st({ hosted: hosted(true) }));
    expect(q('chatDock').hidden).toBe(false);
    host.disconnect();
    expect(relay.roomCount).toBe(0);
    dock.sync(st({}));
    expect(q('chatDock').hidden).toBe(true);
  });

  it('chats in the pick phase over the existing frame, and a new match clears the log', () => {
    dock.sync(st({ match }));
    dock.chat.setPrefs({ ...dock.chat.prefs(), chatOn: true });
    (q('chatInput') as HTMLInputElement).value = 'good luck';
    q('chatInput').dispatchEvent(new Event('input'));
    q('chatSend').click();
    expect(a.sent).toEqual(['good luck']);
    expect(lines()).toHaveLength(1);
    a.other?.sendChat('you too');
    expect(lines()).toHaveLength(2);
    dock.sync(st({ match }), 'playing');
    expect(lines()).toHaveLength(2);
    dock.sync(st({ match: { ...match, matchId: 8 } }), 'pick');
    expect(lines()).toHaveLength(0);
  });

  it('sends no chat frame before a match exists (pre-match lobby chat is backend-blocked)', () => {
    dock.sync(st({ hosted: hosted(true) }));
    expect(q('chatDock').hidden).toBe(false); // the dock is shown once a friend joined, but no frame goes out before a match
    dock.chat.setPrefs({ ...dock.chat.prefs(), chatOn: true });
    (q('chatInput') as HTMLInputElement).value = 'hello';
    q('chatInput').dispatchEvent(new Event('input'));
    q('chatSend').click();
    expect(a.sent).toEqual([]);
  });

  it('uses no forbidden player words', () => {
    dock.sync(st({ match }));
    expect(parent.textContent).not.toMatch(FORBIDDEN);
  });
});
