import { describe, expect, it } from 'vitest';
import { SIM_VERSION } from '@core/menu-index';
import { FakeLobbyRelay, fakeWelcome, type FakeLobbyConnection } from './fake-lobby-relay';
import { LOBBY_POLL_MIN_MS, ROOM_LIFE_SEC, encodeLobbyRows, nameText } from './lobby-protocol';
import { LOBBY_AGING_SEC, initialLobbyState, isAgingRow, lobbyStep, openGames, type LobbyConfig, type LobbyEvent, type LobbyState } from './lobby-state';
import { PROTOCOL_VERSION } from './online-client';
import { ERR_BUSY, ERR_FULL, ERR_NO_ROOM, ERR_RATE_LIMITED, ERR_SIM_MISMATCH } from './relay-errors';
import { privateStep } from './lobby-private';
import { encodeFrame } from './wire';

const cfg: LobbyConfig = { protocol: PROTOCOL_VERSION, sim: SIM_VERSION, flags: 1 };
const LIFE_MS = ROOM_LIFE_SEC * 1000;
const welcome = (ver: number, caps: number): Uint8Array => fakeWelcome(caps, ver);

/** One client wired to a fake relay connection with an injected clock. */
function rig(relay: FakeLobbyRelay, clock: { t: number }) {
  const conn: FakeLobbyConnection = relay.connect();
  let state: LobbyState = initialLobbyState();
  let seen = 0;
  const feed = (): void => {
    while (seen < conn.sent.length) { const bytes = conn.sent[seen++] as Uint8Array; state = lobbyStep(state, { t: 'frame', nowMs: clock.t, bytes }, cfg).state; }
  };
  const push = (e: LobbyEvent): void => { const r = lobbyStep(state, e, cfg); state = r.state; r.send.forEach((f) => { conn.send(f); }); feed(); };
  push({ t: 'frame', nowMs: clock.t, bytes: welcome(PROTOCOL_VERSION, relay.caps) });
  return { conn, push, get state() { return state; } };
}

describe('lobby state', () => {
  it('polls on welcome, then no faster than the floor', () => {
    const clock = { t: 10_000 };
    const relay = new FakeLobbyRelay({ now: () => clock.t });
    const host = rig(relay, clock); host.push({ t: 'host', nowMs: clock.t, name: 'duel', element: 1, pingHint: 2 });
    const c = rig(relay, clock);
    c.push({ t: 'tick', nowMs: clock.t });
    expect(c.state.rows.map((r) => nameText(r.name))).toEqual(['duel']);
    const before = c.conn.sent.length;
    clock.t += 1000; c.push({ t: 'tick', nowMs: clock.t });
    clock.t += LOBBY_POLL_MIN_MS - 1001; c.push({ t: 'tick', nowMs: clock.t });
    expect(c.conn.sent.length).toBe(before);
    clock.t += 1; c.push({ t: 'tick', nowMs: clock.t });
    expect(c.conn.sent.length).toBe(before + 1);
    expect(openGames(c.state)).toHaveLength(1);
  });

  it('hosting: opening, hosted, own row hidden, leave, expiry by TTL', () => {
    const clock = { t: 0 };
    const relay = new FakeLobbyRelay({ now: () => clock.t });
    const h = rig(relay, clock);
    h.push({ t: 'host', nowMs: 0, name: 'mine', element: 1, pingHint: 0 });
    expect(h.state.opening).toBe(false);
    expect(h.state.hosted?.code).toBe(relay.roomCodes()[0]);
    h.push({ t: 'tick', nowMs: 0 });
    expect(h.state.rows).toHaveLength(1);
    expect(openGames(h.state)).toHaveLength(0);
    clock.t = 599_999; h.push({ t: 'tick', nowMs: clock.t });
    expect(h.state.hosted?.expiresMs).toBe(LIFE_MS);
    clock.t = LIFE_MS; h.push({ t: 'tick', nowMs: clock.t });
    expect(h.state.hosted).toBeUndefined();
    expect(h.state.expired).toBe(true);
    h.push({ t: 'host', nowMs: clock.t, name: 'again', element: 1, pingHint: 0 });
    expect(h.state.expired).toBe(false);
    h.push({ t: 'leave', nowMs: clock.t });
    expect(relay.roomCount).toBe(0);
    expect(h.state.hosted).toBeUndefined();
  });

  it('a game cancelled before the relay answered stays out of the list, as does one that went with its connection', () => {
    const clock = { t: 0 };
    const relay = new FakeLobbyRelay({ now: () => clock.t });
    const opening = lobbyStep(rig(relay, clock).state, { t: 'host', nowMs: 0, name: 'mine', element: 1, pingHint: 0 }, cfg).state;
    const left = lobbyStep(opening, { t: 'leave', nowMs: 0 }, cfg).state;
    const late = lobbyStep(left, { t: 'frame', nowMs: 0, bytes: Uint8Array.of(0x21, ...new TextEncoder().encode('QWE234'), 2, 88) }, cfg).state;
    expect(late.closedCode).toBe('QWE234');
    const h = rig(relay, clock);
    h.push({ t: 'host', nowMs: 0, name: 'mine', element: 1, pingHint: 0 });
    h.push({ t: 'tick', nowMs: 0 });
    const conn = lobbyStep(h.state, { t: 'relinked', nowMs: 0 }, cfg);
    expect(openGames(conn.state)).toHaveLength(0);
    expect(conn.state.opening).toBe(true);
  });

  it('a private game does not survive a new connection and reads as timed out', () => {
    const base: LobbyState = { ...initialLobbyState(), connected: true, supported: true };
    const r = lobbyStep({ ...base, hosted: { code: 'ABC234', expiresMs: 9, peerJoined: false, private: true } }, { t: 'relinked', nowMs: 0 }, cfg);
    expect(r.state).toMatchObject({ hosted: undefined, expired: true, opening: false });
    expect(r.send).toHaveLength(0);
  });

  it('a rejected name is an issue and the link stays usable', () => {
    const clock = { t: 0 };
    const relay = new FakeLobbyRelay();
    const h = rig(relay, clock);
    h.push({ t: 'host', nowMs: 0, name: '   ', element: 1, pingHint: 0 });
    expect(h.state.issue).toBe('name-rejected');
    expect(h.state.opening).toBe(false);
    h.push({ t: 'host', nowMs: 0, name: 'ok', element: 1, pingHint: 0 });
    expect(h.state.hosted?.code).toBe(relay.roomCodes()[0]);
    expect(h.state.issue).toBeUndefined();
  });

  it('joining an unknown code ends in no-room and drops the row', () => {
    const clock = { t: 0 };
    const relay = new FakeLobbyRelay({ now: () => clock.t });
    const c = rig(relay, clock);
    c.push({ t: 'join', nowMs: 0, code: 'zzzzzz' });
    expect(c.state.joining).toBeUndefined();
    expect(c.state.issue).toBe('no-room');
  });

  it('ERROR 9 backs the poll off by retryAfterSec, never below the floor', () => {
    const clock = { t: 0 };
    const c = rig(new FakeLobbyRelay({ now: () => clock.t }), clock);
    c.conn.sent.push(encodeFrame({ t: 'error', code: ERR_RATE_LIMITED, retryAfterSec: 30, detail: 0 }));
    c.push({ t: 'tick', nowMs: 100 });
    expect(c.state.nextPollMs).toBe(30_000);
    c.push({ t: 'tick', nowMs: 29_999 });
    const n = c.conn.sent.length;
    c.push({ t: 'tick', nowMs: 29_999 });
    expect(c.conn.sent.length).toBe(n);
    clock.t = 40_000;
    c.conn.sent.push(encodeFrame({ t: 'error', code: ERR_RATE_LIMITED, retryAfterSec: 1, detail: 0 }));
    c.push({ t: 'tick', nowMs: 40_000 });
    expect(c.state.nextPollMs).toBe(45_000);
  });

  it('handshake mismatch on protocol or sim freezes the state', () => {
    const p = lobbyStep(initialLobbyState(), { t: 'frame', nowMs: 0, bytes: welcome(PROTOCOL_VERSION + 1, 2) }, cfg).state;
    expect(p.mismatch).toBe('protocol');
    expect(lobbyStep(p, { t: 'tick', nowMs: 0 }, cfg).send).toEqual([]);
    const ok = lobbyStep(initialLobbyState(), { t: 'frame', nowMs: 0, bytes: welcome(PROTOCOL_VERSION, 2) }, cfg).state;
    const match = new Uint8Array(11); match[0] = 0x30; new DataView(match.buffer).setUint16(8, SIM_VERSION + 1);
    expect(lobbyStep(ok, { t: 'frame', nowMs: 0, bytes: match }, cfg).state.mismatch).toBe('sim');
    const e10 = lobbyStep(ok, { t: 'frame', nowMs: 0, bytes: encodeFrame({ t: 'error', code: ERR_SIM_MISMATCH, retryAfterSec: 0, detail: 0 }) }, cfg).state;
    expect(e10.mismatch).toBe('sim');
  });

  it('a relay without the lobby cap never polls or opens', () => {
    const s = lobbyStep(initialLobbyState(), { t: 'frame', nowMs: 0, bytes: welcome(PROTOCOL_VERSION, 0) }, cfg).state;
    expect(lobbyStep(s, { t: 'tick', nowMs: 0 }, cfg).send).toEqual([]);
    expect(lobbyStep(s, { t: 'host', nowMs: 0, name: 'x', element: 1, pingHint: 0 }, cfg).send).toEqual([]);
  });

  it('a join that lands on a just-filled room is room-full, drops the row and allows another join', () => {
    const clock = { t: 0 };
    const relay = new FakeLobbyRelay({ now: () => clock.t });
    const host = rig(relay, clock); host.push({ t: 'host', nowMs: 0, name: 'duel', element: 1, pingHint: 0 });
    const c = rig(relay, clock);
    c.push({ t: 'tick', nowMs: 0 });
    const code = c.state.rows[0]?.code as string;
    c.push({ t: 'join', nowMs: 0, code: code.toLowerCase() });
    expect(c.state.joining).toBe(code);
    c.push({ t: 'join', nowMs: 0, code: 'ABCDEF' });
    expect(c.state.joining).toBe(code);
    // A second guest wins the race for the same room: the relay answers 7.
    relay.connect().send(Uint8Array.of(0x22, ...Array.from(code, (ch) => ch.charCodeAt(0))));
    c.conn.sent.push(encodeFrame({ t: 'error', code: ERR_FULL, retryAfterSec: 0, detail: 0 }));
    c.push({ t: 'tick', nowMs: 0 });
    expect(c.state.joining).toBeUndefined();
    expect(c.state.issue).toBe('room-full');
    expect(c.state.rows).toHaveLength(0);
    expect(lobbyStep(c.state, { t: 'join', nowMs: 1, code: 'ABCDEF' }, cfg).send).toHaveLength(1);
  });

  it('stale rows age out by the room life, without a new list', () => {
    const clock = { t: 0 };
    const relay = new FakeLobbyRelay({ now: () => clock.t });
    const host = rig(relay, clock); host.push({ t: 'host', nowMs: 0, name: 'old', element: 1, pingHint: 0 });
    clock.t = 400_000;
    const c = rig(relay, clock);
    c.push({ t: 'tick', nowMs: clock.t });
    expect(c.state.rows[0]?.ageSec).toBe(400);
    expect(openGames(c.state, clock.t + 199_999)).toHaveLength(1);
    expect(openGames(c.state, clock.t + 200_000)).toHaveLength(0);
    expect(openGames(c.state)).toHaveLength(1);
    const r = lobbyStep({ ...c.state, nextPollMs: 1e9 }, { t: 'tick', nowMs: clock.t + 200_000 }, cfg);
    expect(r.state.rows).toHaveLength(0);
  });

  it('rehost after expiry reopens with the last request; a plain rehost is a no-op', () => {
    const clock = { t: 0 };
    const relay = new FakeLobbyRelay({ now: () => clock.t });
    const h = rig(relay, clock);
    h.push({ t: 'rehost', nowMs: 0 });
    expect(h.conn.sent).toHaveLength(0);
    h.push({ t: 'host', nowMs: 0, name: 'mine', element: 2, pingHint: 3 });
    h.push({ t: 'rehost', nowMs: 0 });
    clock.t = LIFE_MS; h.push({ t: 'tick', nowMs: clock.t });
    expect(h.state.expired).toBe(true);
    h.push({ t: 'rehost', nowMs: clock.t });
    expect(h.state.expired).toBe(false);
    expect(relay.roomCodes()).toContain(h.state.hosted?.code);
    expect(h.state.hosted?.expiresMs).toBe(1_200_000);
  });

  it('ERROR 6 for my own room (relay expired it first) marks expired; busy clears a pending join', () => {
    const clock = { t: 0 };
    const h = rig(new FakeLobbyRelay({ now: () => clock.t }), clock);
    h.push({ t: 'host', nowMs: 0, name: 'mine', element: 1, pingHint: 0 });
    h.conn.sent.push(encodeFrame({ t: 'error', code: ERR_NO_ROOM, retryAfterSec: 0, detail: 0 }));
    h.push({ t: 'tick', nowMs: 0 });
    expect(h.state.expired).toBe(true);
    h.push({ t: 'join', nowMs: 0, code: 'ABCDEF' });
    h.conn.sent.push(encodeFrame({ t: 'error', code: ERR_BUSY, retryAfterSec: 0, detail: 0 }));
    h.push({ t: 'tick', nowMs: 0 });
    expect(h.state.joining).toBeUndefined();
  });

  it('joining after an expired hosted game clears expired, so a failed join shows its own issue', () => {
    const clock = { t: 0 };
    const relay = new FakeLobbyRelay({ now: () => clock.t });
    const h = rig(relay, clock);
    h.push({ t: 'host', nowMs: 0, name: 'mine', element: 1, pingHint: 0 });
    clock.t = 1000;
    const other = rig(relay, clock); other.push({ t: 'host', nowMs: 1000, name: 'other', element: 1, pingHint: 0 });
    clock.t = LIFE_MS - 1; h.push({ t: 'tick', nowMs: clock.t });
    const code = h.state.rows.find((r) => r.code !== h.state.hosted?.code)?.code as string;
    clock.t = LIFE_MS; h.push({ t: 'tick', nowMs: clock.t });
    expect(h.state.expired).toBe(true);
    h.push({ t: 'join', nowMs: clock.t, code });
    expect(h.state.joining).toBe(code);
    h.conn.sent.push(encodeFrame({ t: 'error', code: ERR_FULL, retryAfterSec: 0, detail: 0 }));
    h.push({ t: 'tick', nowMs: clock.t });
    expect(h.state.expired).toBe(false);
    expect(h.state.issue).toBe('room-full');
  });

  it('a rows frame clears a stale rate-limited issue but keeps no-room and room-full', () => {
    const up = lobbyStep(initialLobbyState(), { t: 'frame', nowMs: 0, bytes: welcome(PROTOCOL_VERSION, 3) }, cfg).state;
    const limited = lobbyStep(up, { t: 'frame', nowMs: 0, bytes: encodeFrame({ t: 'error', code: ERR_RATE_LIMITED, retryAfterSec: 2, detail: 0 }) }, cfg).state;
    expect(limited.issue).toBe('rate-limited');
    const polled = lobbyStep(limited, { t: 'tick', nowMs: 5000 }, cfg);
    expect(polled.send).toHaveLength(1);
    const rows = encodeLobbyRows([]) as Uint8Array;
    expect(lobbyStep(polled.state, { t: 'frame', nowMs: 5000, bytes: rows }, cfg).state.issue).toBeUndefined();
    for (const issue of ['no-room', 'room-full'] as const) {
      expect(lobbyStep({ ...up, issue }, { t: 'frame', nowMs: 5000, bytes: rows }, cfg).state.issue).toBe(issue);
    }
  });
});

describe('isAgingRow', () => {
  it('ages rows at three quarters of the room life', () => {
    expect(LOBBY_AGING_SEC).toBe(ROOM_LIFE_SEC * 0.75);
  });

  it('turns true at LOBBY_AGING_SEC of age, counting time since the list, before the row is stale', () => {
    const r = { code: 'AAAA', element: 0, pingHint: 0, ageSec: 10, name: new Uint8Array() };
    const s = { ...initialLobbyState(), rows: [r], rowsAtMs: 5000 };
    expect(isAgingRow(s, r, 5000)).toBe(false);
    expect(isAgingRow(s, r, 5000 + (LOBBY_AGING_SEC - 10) * 1000 - 1)).toBe(false);
    expect(isAgingRow(s, r, 5000 + (LOBBY_AGING_SEC - 10) * 1000)).toBe(true);
    expect(openGames(s, 5000 + (LOBBY_AGING_SEC - 10) * 1000)).toHaveLength(1);
  });

  it('a ROOM_OPEN game is public: hosted.private is false after ROOM_CREATED', () => {
    const cfg: LobbyConfig = { protocol: PROTOCOL_VERSION, sim: SIM_VERSION, flags: 0 };
    const up = { ...initialLobbyState(), connected: true, supported: true };
    const opened = lobbyStep(up, { t: 'host', nowMs: 0, name: 'Ann', element: 0, pingHint: 3 }, cfg).state;
    const created = Uint8Array.of(0x21, ...Array.from('ABC234', (c) => c.charCodeAt(0)), 0x01, 0x2c);
    const host = lobbyStep(opened, { t: 'frame', nowMs: 5, bytes: created }, cfg).state;
    expect(host.hosted?.private).toBe(false);
  });
});

describe('stale room-created after cancel', () => {
  const frame = (s: LobbyState, bytes: Uint8Array): LobbyState => lobbyStep(s, { t: 'frame', nowMs: 5, bytes }, cfg).state;
  const created = (code: string): Uint8Array => Uint8Array.of(0x21, ...Array.from(code, (c) => c.charCodeAt(0)), 0x01, 0x2c);
  const hostEv: LobbyEvent = { t: 'host', nowMs: 1, name: 'duel', element: 1, pingHint: 2 };
  const opening = (): LobbyState => {
    let s = frame(initialLobbyState(), welcome(PROTOCOL_VERSION, 3));
    s = lobbyStep(s, hostEv, cfg).state;
    expect(s.opening).toBe(true);
    return lobbyStep(s, { t: 'leave', nowMs: 2 }, cfg).state;
  };

  it('ignores the late ROOM_CREATED of an open I cancelled', () => {
    const s = frame(opening(), created('ABC234'));
    expect(s.hosted).toBeUndefined();
    expect(s.opening).toBe(false);
    expect(s.staleCreates).toBe(0);
  });

  it('takes the second CREATED, not the stale one, after hosting again', () => {
    let s = lobbyStep(opening(), hostEv, cfg).state;
    s = frame(s, created('AAA222'));
    expect(s.hosted).toBeUndefined();
    expect(s.opening).toBe(true);
    s = frame(s, created('BBB333'));
    expect(s.hosted?.code).toBe('BBB333');
  });

  it('a stale ERROR 8 does not clear the new open', () => {
    let s = lobbyStep(opening(), hostEv, cfg).state;
    s = frame(s, encodeFrame({ t: 'error', code: 8, retryAfterSec: 0, detail: 0 }));
    expect(s.opening).toBe(true);
    expect(s.issue).toBeUndefined();
    expect(s.staleCreates).toBe(0);
  });
});

describe('busy answer to an open', () => {
  const frame = (s: LobbyState, bytes: Uint8Array): LobbyState => lobbyStep(s, { t: 'frame', nowMs: 5, bytes }, cfg).state;
  const busy = encodeFrame({ t: 'error', code: ERR_BUSY, retryAfterSec: 0, detail: 0 });
  const hostEv: LobbyEvent = { t: 'host', nowMs: 1, name: 'duel', element: 1, pingHint: 2 };
  const connected = (): LobbyState => frame(initialLobbyState(), welcome(PROTOCOL_VERSION, 3));

  it('clears opening and openingPrivate and reports already-open', () => {
    const s = frame(lobbyStep(connected(), hostEv, cfg).state, busy);
    expect(s.opening).toBe(false);
    expect(s.openingPrivate).toBe(false);
    expect(s.issue).toBe('already-open');
  });

  it('lets Host send ROOM_OPEN again afterwards', () => {
    const s = frame(lobbyStep(connected(), hostEv, cfg).state, busy);
    expect(lobbyStep(s, hostEv, cfg).send).toHaveLength(1);
  });

  it('lets Create private send again afterwards', () => {
    let s = privateStep(connected(), { t: 'create', nowMs: 1 }, cfg).state;
    expect(s.openingPrivate).toBe(true);
    s = frame(s, busy);
    expect(s.openingPrivate).toBe(false);
    expect(privateStep(s, { t: 'create', nowMs: 2 }, cfg).send).toHaveLength(1);
  });

  it('a busy for a cancelled open uses up the stale count and leaves the issue alone', () => {
    let s = lobbyStep(connected(), hostEv, cfg).state;
    s = lobbyStep(s, { t: 'leave', nowMs: 2 }, cfg).state;
    expect(s.staleCreates).toBe(1);
    s = frame(s, busy);
    expect(s.staleCreates).toBe(0);
    expect(s.issue).toBeUndefined();
  });
});

describe('join on a dead send', () => {
  it('joining clears within the deadline and a following host sends its frame', () => {
    const relay = new FakeLobbyRelay({ now: () => 0 });
    let s: LobbyState = initialLobbyState();
    s = lobbyStep(s, { t: 'frame', nowMs: 0, bytes: welcome(PROTOCOL_VERSION, relay.caps) }, cfg).state;
    // The link drops every frame: the reducer's `send` output is never delivered.
    s = lobbyStep(s, { t: 'join', nowMs: 0, code: 'ABCDEF' }, cfg).state;
    expect(s.joining).toBe('ABCDEF');
    s = lobbyStep(s, { t: 'tick', nowMs: 60_000 }, cfg).state;
    expect(s.joining).toBeUndefined();
    expect(s.issue).toBe('no-room');
    const h = lobbyStep(s, { t: 'host', nowMs: 60_000, name: 'duel', element: 1, pingHint: 0 }, cfg);
    expect(h.send).toHaveLength(1);
  });
});
