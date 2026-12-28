/**
 * The forfeit a leaver sends by hand when it has no session of its own (`sayLeaving`: firstTick 0, no inputs, no hashes),
 * on the receiving side: real transports and real lockstep sessions. It is a leave whether the receiver has no session yet,
 * stands at tick 0 or has played some ticks, and one match gets one result.
 */
import { characterId, createMatch, DEFAULT_SIM_FLAGS, LockstepSession, ROLLBACK_WINDOW, type MatchSetup } from '@core/index';
import { describe, expect, it } from 'vitest';
import type { OnlineClient } from '../net/ws/online-client';
import { WebSocketTransport, type SocketLike } from '../net/ws/transport';
import { sayLeaving, type MatchEvent } from './online-quick-logic';

const MATCH = 200;
const team = [{ character: characterId('lavax'), xp: 20 }];
const SETUP: MatchSetup = { simVersion: 1, seed: 0x5eed, flags: DEFAULT_SIM_FLAGS, chapter: 1, difficulty: 1, p1: team, p2: team };

/** Two transports joined back to back, on the same match. */
function link(): [leaver: WebSocketTransport, receiver: WebSocketTransport] {
  const hear: ((ev: { data: unknown }) => void)[] = [];
  const socket = (mine: 0 | 1): SocketLike => ({
    readyState: 1,
    send: (data) => { hear[mine === 0 ? 1 : 0]?.({ data }); },
    addEventListener: (type: string, listener: (ev: { data: unknown }) => void) => { if (type === 'message') hear[mine] = listener; },
  });
  const pair: [WebSocketTransport, WebSocketTransport] = [new WebSocketTransport(socket(0), () => 0), new WebSocketTransport(socket(1), () => 0)];
  for (const t of pair) t.startMatch(MATCH, false);
  return pair;
}

const session = (transport: WebSocketTransport, side: 0 | 1, more: { readonly tickLimit?: number } = {}): LockstepSession =>
  new LockstepSession({ world: createMatch(SETUP), side, transport, match: MATCH, rollbackWindow: ROLLBACK_WINDOW, ...more });

const run = (n: number, ...sessions: LockstepSession[]): void => { for (let i = 0; i < n; i++) for (const s of sessions) s.update(0); };

/** What the screen with no session does on leaving a fight. */
function leave(transport: WebSocketTransport): void {
  sayLeaving({ state: 'playing', session: undefined, client: { transport } as unknown as OnlineClient, current: { matchId: MATCH } as MatchEvent });
}

function expectLeft(s: LockstepSession): void {
  expect(s.status).toBe('forfeit');
  expect(s.forfeitReason).toBe('remote-conceded');
  expect(s.winner).toBe(s.side);
  expect(s.desync).toBeUndefined();
  expect(s.stats.packetsMalformed + s.stats.packetsStale).toBe(0);
}

describe.each([0, 1] as const)('the hand-made forfeit, received by side %i', (side) => {
  const other = side === 0 ? 1 : 0;

  it('before the receiver has a session: it waits in the transport and is read on the first update', () => {
    const [from, to] = link();
    leave(from);
    const s = session(to, side);
    run(1, s);
    expectLeft(s);
  });

  it('with the receiver at tick 0', () => {
    const [from, to] = link();
    const s = new LockstepSession({ world: createMatch(SETUP), side, transport: to, match: MATCH });
    run(10, s);
    expect(s.simTick).toBe(0);
    leave(from);
    run(1, s);
    expectLeft(s);
  });

  it('with the receiver some ticks ahead on predicted input only', () => {
    const [from, to] = link();
    const s = session(to, side);
    run(5, s);
    expect(s.simTick).toBeGreaterThan(0);
    leave(from);
    run(1, s);
    expectLeft(s);
  });

  it('with the receiver well into a fight the leaver had been playing', () => {
    const [from, to] = link();
    const s = session(to, side);
    run(60, session(from, other), s);
    expect(s.simTick).toBeGreaterThan(30);
    leave(from);
    run(1, s);
    expectLeft(s);
    leave(from); // a second one changes nothing
    run(5, s);
    expectLeft(s);
  });

  it('does not change a match the receiver has already decided', () => {
    const [from, to] = link();
    const s = session(to, side, { tickLimit: 20 });
    run(60, session(from, other, { tickLimit: 20 }), s);
    expect(s.status).toBe('ended');
    leave(from);
    run(5, s);
    expect(s.status).toBe('ended');
    expect(s.forfeitReason).toBeUndefined();
    expect(s.winner).toBeNull();
  });
});
