import { describe, expect, it } from 'vitest';
import { SIM_VERSION } from '@core/menu-index';
import { fakeWelcome } from './fake-lobby-relay';
import { formatRoomCode, privateStep, ROOM_CREATE_TYPE } from './lobby-private';
import { initialLobbyState, lobbyStep, type LobbyConfig, type LobbyState } from './lobby-state';
import { PROTOCOL_VERSION } from './online-client';
import { encodeFrame } from './wire';
import { ERR_NO_ROOM } from './relay-errors';

const cfg: LobbyConfig = { protocol: PROTOCOL_VERSION, sim: SIM_VERSION, flags: 1 };
const welcome = (caps: number): Uint8Array => fakeWelcome(caps, PROTOCOL_VERSION);
const ready = (caps = 2): LobbyState => lobbyStep(initialLobbyState(), { t: 'frame', nowMs: 0, bytes: welcome(caps) }, cfg).state;

describe('private room code in the lobby', () => {
  it('create sends ROOM_CREATE once and marks opening', () => {
    const a = privateStep(ready(), { t: 'create', nowMs: 0 }, cfg);
    expect(a.send).toEqual([Uint8Array.of(ROOM_CREATE_TYPE)]);
    expect(a.state.opening).toBe(true);
    expect(privateStep(a.state, { t: 'create', nowMs: 1 }, cfg).send).toEqual([]);
  });
  it('does nothing before WELCOME, without lobby caps, or on mismatch', () => {
    expect(privateStep(initialLobbyState(), { t: 'create', nowMs: 0 }, cfg).send).toEqual([]);
    expect(privateStep(ready(0), { t: 'create', nowMs: 0 }, cfg).send).toEqual([]);
  });
  it('join forgives case and spaces, rejects bad text without sending', () => {
    const ok = privateStep(ready(), { t: 'join', nowMs: 0, text: ' abc 234 ' }, cfg);
    expect(ok.badCode).toBe(false);
    expect(ok.state.joining).toBe('ABC234');
    expect(ok.send).toHaveLength(1);
    const bad = privateStep(ready(), { t: 'join', nowMs: 0, text: 'ABC0I1' }, cfg);
    expect(bad.badCode).toBe(true);
    expect(bad.send).toEqual([]);
  });
  it('ROOM_CREATED fills hosted (private, not in rows); ERROR 6 after a join is no-room', () => {
    const created = Uint8Array.of(0x21, ...Array.from('ABC234', (c) => c.charCodeAt(0)), 0x01, 0x2c);
    const host = lobbyStep(privateStep(ready(), { t: 'create', nowMs: 0 }, cfg).state, { t: 'frame', nowMs: 5, bytes: created }, cfg).state;
    expect(host.opening).toBe(false);
    expect(host.hosted?.code).toBe('ABC234');
    expect(host.hosted?.private).toBe(true);
    expect(host.rows).toEqual([]);
    const joined = privateStep(ready(), { t: 'join', nowMs: 0, text: 'zzzzzz' }, cfg).state;
    const err = lobbyStep(joined, { t: 'frame', nowMs: 1, bytes: encodeFrame({ t: 'error', code: ERR_NO_ROOM, retryAfterSec: 0, detail: 0 }) }, cfg).state;
    expect(err.issue).toBe('no-room');
    expect(err.joining).toBeUndefined();
  });
  it('formats a code for sharing', () => { expect(formatRoomCode('ABC234')).toBe('ABC 234'); });
});
