import { describe, expect, it, vi } from 'vitest';
import { PacketFlag, encodePacket } from '@core/index';
import { peerAction, type MatchEvent } from '../../app/online-quick-logic';
import { encodeChat } from './chat-wire';
import { parseOnlineUrl } from './config';
import { fakeWelcome } from './fake-lobby-relay';
import { initialLobbyState, lobbyStep, type LobbyConfig, type LobbyState } from './lobby-state';
import { OnlineClient, PROTOCOL_VERSION, type OnlineEvent, type WsLike } from './online-client';
import { encodeRematchOffer } from './rematch-protocol';
import { decodeText, encodeText } from './text-codec';
import { encodeFrame } from './wire';

/**
 * Cut-off, wrong-type, repeated, late and wrong-stage messages through the real OnlineClient (and its transport) at each stage, plus the
 * screen's peer rule and the open-games reducer. Random garbage during a whole match is `src/testing/net/hostile-frames.test.ts`.
 */

// ---- a fake socket and HTTP service ----

class FakeWs implements WsLike {
  readyState = 0;
  readonly sent: Uint8Array[] = [];
  private readonly on = new Map<string, ((ev: never) => void)[]>();
  send(data: string): void { this.sent.push(decodeText(data) ?? new Uint8Array(0)); }
  addEventListener(type: string, l: (ev: never) => void): void { this.on.set(type, [...(this.on.get(type) ?? []), l]); }
  emit(type: string, ev: object = {}): void { for (const l of this.on.get(type) ?? []) (l as (e: object) => void)(ev); }
  close(code = 1000): void { if (this.readyState !== 3) { this.readyState = 3; this.emit('close', { code }); } }
  raw(data: unknown): void { this.emit('message', { data }); }
  serve(b: Uint8Array): void { this.raw(encodeText(b)); }
}

const flush = async (): Promise<void> => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

function service() {
  const sockets: FakeWs[] = [];
  const WebSocket = function () {
    const ws = new FakeWs();
    sockets.push(ws);
    queueMicrotask(() => { ws.readyState = 1; ws.emit('open'); });
    return ws;
  } as unknown as new (url: string) => WsLike;
  const client = new OnlineClient({
    config: parseOnlineUrl('https://relay.example.invalid'),
    fetch: (url) => Promise.resolve({
      status: 200,
      headers: { get: () => null },
      json: () => Promise.resolve(url.endsWith('/session') ? { session: 's', expiresIn: 86400 } : { ticket: 't', url: 'wss://relay.example.invalid/ws' }),
    }),
    WebSocket,
    simVersion: SIM,
    now: () => 0,
    after: () => () => undefined,
    random: () => 0,
  });
  const events: OnlineEvent[] = [];
  const chats: string[] = [];
  client.onEvent = (e) => { events.push(e); };
  client.onChat = (m) => { chats.push(m.text); };
  return { client, events, chats, sockets, last: (): FakeWs => sockets.at(-1) as FakeWs };
}

// ---- frames the service sends ----

const SIM = 7;
const MATCH = 3;
const bytes = (...b: number[]): Uint8Array => Uint8Array.from(b);
const u32 = (n: number): number[] => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const welcome = fakeWelcome(1, PROTOCOL_VERSION);
const queued = bytes(0x12, 0, 3);
const roomCreated = bytes(0x21, ...Array.from('ABC234', (c) => c.charCodeAt(0)), 2, 88);
const matchStart = (id = MATCH, slot = 0): Uint8Array => bytes(0x30, id, slot, ...u32(99), 2, 0, SIM, 1);
const resultAck = (id: number, status: number): Uint8Array => bytes(0x51, id, status);
const peerStatus = (id: number, event: number): Uint8Array => bytes(0x44, id, event, 0x27, 0x10);
const packet = (match: number, firstTick = 0): Uint8Array => encodePacket({ match, flags: 0, ack: 0, firstTick, inputs: [1], hashes: [] });
const batch = (seq: number, match = MATCH): Uint8Array => encodeFrame({ t: 'batch', seq, packet: packet(match, seq) });
const pause = (seq: number, match: number): Uint8Array => encodeFrame({ t: 'pause', seq, matchId: match, flags: PacketFlag.forfeit });
const pong = encodeFrame({ t: 'pong', nonce: 1234 });
const error = encodeFrame({ t: 'error', code: 9, retryAfterSec: 1, detail: 0 });
const chat = encodeChat(MATCH, 0, new TextEncoder().encode('hello')) as Uint8Array;
const rematchNotice = bytes(0x29, 0);

// ---- stages ----

type Rig = ReturnType<typeof service>;
/** A connected client with its own and the peer's next BATCH seq, so a fight can be checked after anything. */
type Stage = Rig & { ws: FakeWs; mine: number; theirs: number };

async function connected(): Promise<Stage> {
  const s = service();
  const done = s.client.connect();
  await flush();
  s.last().serve(welcome);
  expect((await done).ok).toBe(true);
  return { ...s, ws: s.last(), mine: 0, theirs: 0 };
}

/** Both directions still flow with their sequence numbers unbroken: what "the fight goes on" means to the two players. */
function fightGoesOn(s: Stage): void {
  const before = s.ws.sent.length;
  s.client.transport.send(packet(MATCH, 500 + s.mine));
  const out = s.ws.sent.slice(before).find((b) => b[0] === 0x40);
  expect(out && new DataView(out.buffer, out.byteOffset).getUint32(1), 'our next BATCH seq').toBe(s.mine);
  s.mine++;
  while (s.client.transport.receive() !== undefined) { /* earlier packets */ }
  s.ws.serve(batch(s.theirs));
  expect(s.client.transport.receive(), 'the opponent\'s next packet').toEqual(packet(MATCH, s.theirs));
  s.theirs++;
}

const STAGES: Record<string, () => Promise<Stage>> = {
  lobby: connected,
  waiting: async () => {
    const s = await connected();
    s.client.joinQueue();
    s.ws.serve(queued);
    return s;
  },
  fighting: async () => {
    const s = await connected();
    s.client.joinQueue();
    s.ws.serve(queued);
    s.ws.serve(matchStart());
    fightGoesOn(s);
    return s;
  },
  ended: async () => {
    const s = await (STAGES['fighting'] as () => Promise<Stage>)();
    s.client.transport.sendResult(MATCH, 0, 0, 100, 5);
    s.ws.serve(resultAck(MATCH, 0));
    return s;
  },
  'rematch offered': async () => {
    const s = await (STAGES['ended'] as () => Promise<Stage>)();
    expect(s.client.sendFrame(encodeRematchOffer(true))).toBe(true);
    return s;
  },
};

// ---- tests ----

const WHOLE: readonly (readonly [string, Uint8Array])[] = [
  ['WELCOME', welcome], ['QUEUED', queued], ['ROOM_CREATED', roomCreated], ['ROOM_PEER', bytes(0x23, 0)], ['MATCH_START', matchStart(9)],
  ['PEER_STATUS', peerStatus(MATCH, 2)], ['RESULT_ACK', resultAck(MATCH, 0)], ['PAUSE', pause(1000, MATCH)], ['PONG', pong], ['ERROR', error],
  ['CHAT', chat], ['REMATCH_NOTICE', rematchNotice],
];

/** Every cut of every frame and the frame with one byte too many, then data that is no frame at all. */
const DAMAGED: readonly (readonly [string, unknown])[] = [
  ...WHOLE.flatMap(([name, f]): (readonly [string, unknown])[] => [
    ...Array.from({ length: f.length }, (_, n) => [`${name} cut to ${String(n)}`, encodeText(f.subarray(0, n))] as const),
    [`${name} with a byte too many`, encodeText(bytes(...f, 0))],
  ]),
  ['not base64', '%%%'], ['a number', 42], ['null', null], ['an object', { t: 'match' }], ['raw bytes', new ArrayBuffer(4)],
  ['an unknown type', encodeText(bytes(0x6f, 1, 2, 3))],
];

describe('damaged messages', () => {
  it.each(Object.keys(STAGES))('%s: nothing throws, reaches the screen or changes the match', async (stage) => {
    const s = await (STAGES[stage] as () => Promise<Stage>)();
    const events = s.events.length, sent = s.ws.sent.length, match = s.client.transport.matchId;
    for (const [name, data] of DAMAGED) {
      expect(() => { s.ws.raw(data); }, name).not.toThrow();
      expect([s.events.length, s.chats.length, s.ws.sent.length, s.client.transport.matchId], name).toEqual([events, 0, sent, match]);
    }
    if (stage === 'fighting') fightGoesOn(s);
  });

  it('connecting: cut and early frames before WELCOME are ignored', async () => {
    const s = service();
    const done = s.client.connect();
    await flush();
    for (const f of [welcome.subarray(0, 5), matchStart(), batch(0), queued, resultAck(MATCH, 0)]) s.last().serve(f);
    s.last().serve(welcome);
    expect((await done).ok).toBe(true);
    expect(s.events).toEqual([]);
    expect(s.client.transport.matchId).toBeUndefined();
  });
});

/** Whole, well-formed messages that arrive twice, late or at the wrong stage while a fight runs. */
const OUT_OF_PLACE: readonly (readonly [string, Uint8Array])[] = [
  ['MATCH_START repeated', matchStart()],
  ['RESULT_ACK "agreed" before we sent a RESULT', resultAck(MATCH, 0)],
  ['RESULT_ACK "waiting" before we sent a RESULT', resultAck(MATCH, 1)],
  ['RESULT_ACK with a status that does not exist', resultAck(MATCH, 3)],
  ['RESULT_ACK of an earlier match', resultAck(MATCH - 1, 0)],
  ['PEER_STATUS gone of an earlier match', peerStatus(MATCH - 1, 2)],
  ['BATCH of an earlier match', batch(1, MATCH - 1)],
  ['forfeit PAUSE of an earlier match', pause(1, MATCH - 1)],
  ['WELCOME again', welcome],
  ['QUEUED', queued],
  ['ROOM_CREATED', roomCreated],
  ['ROOM_PEER', bytes(0x23, 0)],
  ['ERROR busy never asked for', encodeFrame({ t: 'error', code: 5, retryAfterSec: 0, detail: 0 })],
  ['PONG never asked for', pong],
  ['rematch notice', rematchNotice],
];

describe('repeated, late and wrong-stage messages during a fight', () => {
  it.each(OUT_OF_PLACE)('%s: the fight goes on', async (_name, frame) => {
    const s = await (STAGES['fighting'] as () => Promise<Stage>)();
    s.ws.serve(frame);
    fightGoesOn(s);
    expect(s.events.filter((e) => (e.t === 'result-ack' && e.status !== 1) || e.t === 'peer' || e.t === 'closed')).toEqual([]);
    expect(s.events.filter((e) => e.t === 'match' && !e.resumed)).toHaveLength(1);
  });

  it('an unasked "disagreed" is the service saying the games differ, and still ends the match', async () => {
    const s = await (STAGES['fighting'] as () => Promise<Stage>)();
    s.ws.serve(resultAck(MATCH, 2));
    expect(s.events.at(-1)).toEqual({ t: 'result-ack', matchId: MATCH, status: 2 });
  });

  it('an unasked "agreed" does not use up the real answer: it still ends the match after our RESULT', async () => {
    const s = await (STAGES['fighting'] as () => Promise<Stage>)();
    s.ws.serve(resultAck(MATCH, 0));
    s.client.transport.sendResult(MATCH, 0, 0, 100, 5);
    s.ws.serve(resultAck(MATCH, 0));
    expect(s.events.filter((e) => e.t === 'result-ack')).toEqual([{ t: 'result-ack', matchId: MATCH, status: 0 }]);
    const sent = s.ws.sent.length;
    s.client.transport.send(packet(MATCH, 900));
    expect(s.ws.sent.length, 'no BATCH after the match is over').toBe(sent);
  });

  it('after a reconnect that did not resume, the same match number is a new match', async () => {
    const s = await (STAGES['fighting'] as () => Promise<Stage>)();
    s.ws.close(1001);
    await flush();
    s.last().serve(welcome); // resumed = 0: the old match is gone
    await flush();
    s.last().serve(matchStart());
    expect(s.events.at(-1)).toMatchObject({ t: 'match', matchId: MATCH, resumed: false });
  });
});

describe('a late opponent notice after Play again', () => {
  const current = { t: 'match', matchId: MATCH } as MatchEvent;
  it.each(['disconnected', 'gone'] as const)('%s of the old match leaves the search alone', (status) => {
    expect(peerAction({ t: 'peer', matchId: MATCH, status, graceMs: 0 }, current, 'queued', -1)).toBe('ignore');
  });
  it.each(['matched', 'waiting-pick', 'checking', 'playing'] as const)('gone still ends the match while %s', (state) => {
    expect(peerAction({ t: 'peer', matchId: MATCH, status: 'gone', graceMs: 0 }, current, state, -1)).toBe('left');
  });
});

describe('open games', () => {
  const cfg: LobbyConfig = { protocol: PROTOCOL_VERSION, sim: SIM, flags: 1 };
  const frame = (s: LobbyState, b: Uint8Array): LobbyState => lobbyStep(s, { t: 'frame', nowMs: 5, bytes: b }, cfg).state;
  const host = (): LobbyState => lobbyStep(frame(initialLobbyState(), fakeWelcome(2, PROTOCOL_VERSION)), { t: 'host', nowMs: 1, name: 'duel', element: 1, pingHint: 2 }, cfg).state;

  it('a repeated ROOM_CREATED after Cancel does not bring the closed game back', () => {
    const s = lobbyStep(frame(host(), roomCreated), { t: 'leave', nowMs: 2 }, cfg).state;
    expect(frame(s, roomCreated).hosted).toBeUndefined();
  });

  it('a repeated ROOM_CREATED does not forget that somebody joined', () => {
    const s = frame(frame(host(), roomCreated), bytes(0x23, 0));
    expect(frame(s, roomCreated).hosted?.peerJoined).toBe(true);
  });
});

describe('a screen listener that throws on every frame', () => {
  it('costs the match no packet, reaches the listeners after it and is said once', async () => {
    const s = await (STAGES['fighting'] as () => Promise<Stage>)();
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let heard = 0;
    s.client.onFrame(() => { throw new Error('rematch panel broke'); });
    s.client.onFrame(() => { heard++; });
    fightGoesOn(s);
    fightGoesOn(s);
    expect(heard).toBe(2);
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});
