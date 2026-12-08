import { describe, expect, it } from 'vitest';
import { FakeLobbyRelay, fakeWelcome } from './fake-lobby-relay';
import { decodeLobby } from './lobby-codec';
import {
  LOBBY_CAP_BIT, LOBBY_NAME_DETAIL, LOBBY_RATE_LIMITED, decodeLobbyRows, encodeLobbyList, encodeRoomLeave, encodeRoomJoin, encodeRoomOpen, lobbySupported, nameBytes, nameText,
} from './lobby-protocol';
import { ERR_BAD_FRAME, ERR_BUSY, ERR_FULL_HOUSE, ERR_NO_ROOM } from './relay-errors';

const open = (name: string, flags = 1): Uint8Array => encodeRoomOpen({ element: 2, flags, pingHint: 3, name: nameBytes(name) }) as Uint8Array;
const list = (flags = 1): Uint8Array => encodeLobbyList(flags) as Uint8Array;
const rows = (b: Uint8Array | undefined) => decodeLobbyRows(b as Uint8Array) ?? [];

describe('fake lobby relay', () => {
  it('fakeWelcome decodes as a WELCOME with the given ver and caps', () => {
    expect(decodeLobby(fakeWelcome(2, 7))).toEqual({ t: 'welcome', ver: 7, sessionId: 1, caps: 2, resumed: false });
    expect(decodeLobby(fakeWelcome(0, 3))).toMatchObject({ t: 'welcome', ver: 3, caps: 0 });
  });

  it('advertises caps bit 1 only when the lobby is on', () => {
    expect(lobbySupported(new FakeLobbyRelay().caps)).toBe(true);
    expect(new FakeLobbyRelay().caps & LOBBY_CAP_BIT).toBe(2);
    expect(new FakeLobbyRelay({ lobby: false }).caps).toBe(0);
  });

  it('flag off: 0x24, 0x26 and 0x27 all close 4001', () => {
    for (const f of [list(), open('x'), encodeRoomLeave()]) {
      const c = new FakeLobbyRelay({ lobby: false }).connect();
      c.send(f);
      expect(c.closeCode).toBe(4001);
    }
  });

  it('open answers ROOM_CREATED and the room is listed with its fields, newest first', () => {
    let t = 0;
    const r = new FakeLobbyRelay({ now: () => t });
    const a = r.connect(); const b = r.connect(); const viewer = r.connect();
    a.send(open('first')); t = 3000; b.send(open('second'));
    expect(a.sent[0]?.[0]).toBe(0x21);
    expect(a.sent[0]?.length).toBe(9);
    t = 7000; viewer.send(list());
    const got = rows(viewer.sent[0]);
    expect(got.map((x) => nameText(x.name))).toEqual(['second', 'first']);
    expect(got.map((x) => x.ageSec)).toEqual([4, 7]);
    expect(got[0]).toMatchObject({ element: 2, pingHint: 3 });
    expect(got.map((x) => x.code)).toEqual([...r.roomCodes()].reverse());
  });

  it('list only shows rooms with the same flags and at most 20 rows', () => {
    const r = new FakeLobbyRelay();
    for (let i = 0; i < 25; i++) r.connect().send(open(`r${String(i)}`));
    r.connect().send(open('other', 9));
    const v = r.connect();
    v.send(list(1));
    expect(rows(v.sent[0])).toHaveLength(20);
    const w = r.connect(); w.send(list(9));
    expect(rows(w.sent[0]).map((x) => nameText(x.name))).toEqual(['other']);
  });

  it('LOBBY_LIST is limited to 1 per 2 s per connection: ERROR 9 with retryAfterSec, no close', () => {
    let t = 10_000;
    const r = new FakeLobbyRelay({ now: () => t });
    const c = r.connect(); const other = r.connect();
    c.send(list());
    t += 500; c.send(list());
    expect(c.errors()).toEqual([{ code: LOBBY_RATE_LIMITED, retryAfterSec: 2, detail: 0 }]);
    expect(c.closed).toBe(false);
    other.send(list());
    expect(other.errors()).toEqual([]);
    t += 1500; c.send(list());
    expect(c.sent.filter((b) => b[0] === 0x25)).toHaveLength(2);
    expect(c.errors()).toHaveLength(1);
  });

  it('ROOM_OPEN with a wrong length closes 4001', () => {
    const r = new FakeLobbyRelay();
    const c = r.connect();
    c.send(new Uint8Array([...open('abc'), 0]));
    expect(c.closeCode).toBe(4001);
    const d = r.connect();
    d.send(Uint8Array.of(0x26, 0, 0, 1, 0, 0)); // nameLen 0
    expect(d.closeCode).toBe(4001);
    expect(r.roomCount).toBe(0);
  });

  it('a bad name is a tagged ERROR 1 detail 0x2600 and the link stays up', () => {
    const c = new FakeLobbyRelay().connect();
    c.send(open('   '));
    c.send(open('a\u0007b'));
    expect(c.errors()).toEqual([{ code: ERR_BAD_FRAME, retryAfterSec: 0, detail: LOBBY_NAME_DETAIL }, { code: ERR_BAD_FRAME, retryAfterSec: 0, detail: LOBBY_NAME_DETAIL }]);
    expect(c.closed).toBe(false);
  });

  it('ROOM_LEAVE closes the host room silently; with no room it answers no-room (6) and stays up', () => {
    const r = new FakeLobbyRelay();
    const c = r.connect();
    c.send(encodeRoomLeave());
    expect(c.errors()).toEqual([{ code: ERR_NO_ROOM, retryAfterSec: 0, detail: 0 }]);
    expect(c.closed).toBe(false);
    c.send(open('mine'));
    const n = c.sent.length;
    c.send(encodeRoomLeave());
    expect(c.sent).toHaveLength(n);
    expect(r.roomCount).toBe(0);
  });

  it('a second open by a host is busy (5); disconnecting closes the room', () => {
    const r = new FakeLobbyRelay();
    const c = r.connect();
    c.send(open('one')); c.send(open('two'));
    expect(c.errors()).toEqual([{ code: ERR_BUSY, retryAfterSec: 0, detail: 0 }]);
    c.disconnect();
    expect(r.roomCount).toBe(0);
  });

  it('200-room cap: the 201st open is ERROR 8 full-house', () => {
    const r = new FakeLobbyRelay();
    for (let i = 0; i < 200; i++) r.connect().send(open('r'));
    expect(r.roomCount).toBe(200);
    const c = r.connect();
    c.send(open('late'));
    expect(c.errors()).toEqual([{ code: ERR_FULL_HOUSE, retryAfterSec: 0, detail: 0 }]);
    expect(r.roomCount).toBe(200);
  });

  it('room codes are unique and valid', () => {
    const r = new FakeLobbyRelay();
    for (let i = 0; i < 60; i++) r.connect().send(open('r'));
    const codes = r.roomCodes();
    expect(new Set(codes).size).toBe(60);
    for (const c of codes) expect(c).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });

  it('matchOnJoin: a join sends MATCH_START to host (slot 0) and guest (slot 1) and unlists the room', () => {
    const r = new FakeLobbyRelay({ matchOnJoin: true });
    const host = r.connect(); const guest = r.connect();
    host.send(open('Ashe'));
    const code = r.roomCodes()[0] as string;
    guest.send(encodeRoomJoin(code) as Uint8Array);
    expect(host.sent.at(-1)).toMatchObject({ 0: 0x30, 2: 0 });
    expect(guest.sent.at(-1)).toMatchObject({ 0: 0x30, 2: 1 });
    expect(host.sent.at(-1)?.[1]).toBe(guest.sent.at(-1)?.[1]);
    expect(r.roomCount).toBe(0);
    const plain = new FakeLobbyRelay(); const h2 = plain.connect(); const g2 = plain.connect();
    h2.send(open('Ashe')); g2.send(encodeRoomJoin(plain.roomCodes()[0] as string) as Uint8Array);
    expect(h2.sent.some((b) => b[0] === 0x30)).toBe(false);
  });
});
