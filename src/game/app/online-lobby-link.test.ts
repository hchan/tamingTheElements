import { describe, expect, it } from 'vitest';
import { CHARACTERS, type CharacterId } from '@core/index';
import { clientLobbyLink, heroElementByte, type LobbyClient } from './online-lobby-link';
import { lobbyElementName } from './online-lobby-view';

const ORDER = ['fire', 'air', 'earth', 'water', 'void'];

describe('heroElementByte', () => {
  it('maps every hero to the wire index of its element', () => {
    for (const c of CHARACTERS) {
      const b = heroElementByte(c.id);
      expect(b, c.id).toBeGreaterThanOrEqual(0);
      expect(b, c.id).toBeLessThanOrEqual(4);
      expect(ORDER[b], c.id).toBe(c.element);
      expect(heroElementByte(c.id)).toBe(b);
    }
  });
  it('round-trips through the lobby view decoder to the hero element', () => {
    for (const c of CHARACTERS) {
      expect(lobbyElementName(heroElementByte(c.id)).toLowerCase(), c.id).toBe(c.element);
    }
  });
  it('gives 4 (void) for an unknown id without throwing', () => {
    expect(heroElementByte('nobody' as CharacterId)).toBe(4);
  });
});

function fake(welcome?: Uint8Array) {
  const sent: Uint8Array[] = [];
  const subs = new Set<(f: Uint8Array) => void>();
  const client = {
    sendFrame: (f: Uint8Array) => { sent.push(f); },
    onFrame: (fn: (f: Uint8Array) => void) => { subs.add(fn); return () => { subs.delete(fn); }; },
    welcomeFrame: () => welcome,
  } as unknown as LobbyClient;
  return { client, sent, subs };
}

describe('clientLobbyLink', () => {
  it('forwards send to sendFrame', () => {
    const { client, sent } = fake();
    const f = new Uint8Array([1, 2]);
    clientLobbyLink(client).send(f);
    expect(sent).toEqual([f]);
  });
  it('forwards inbound frames and unsubscribes', () => {
    const { client, subs } = fake();
    const got: Uint8Array[] = [];
    const off = clientLobbyLink(client).onFrame((f) => got.push(f));
    expect(subs.size).toBe(1);
    const f = new Uint8Array([9]);
    for (const s of subs) s(f);
    expect(got).toEqual([f]);
    off();
    expect(subs.size).toBe(0);
  });
  it('replays the welcome frame on subscribe, none when absent', () => {
    const w = new Uint8Array([7]);
    const got: Uint8Array[] = [];
    clientLobbyLink(fake(w).client).onFrame((f) => got.push(f));
    expect(got).toEqual([w]);
    const none: Uint8Array[] = [];
    clientLobbyLink(fake().client).onFrame((f) => none.push(f));
    expect(none).toEqual([]);
  });
});
