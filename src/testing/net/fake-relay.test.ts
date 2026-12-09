import { describe, expect, it } from 'vitest';
import { CALM_RELAY, FakeRelay, type FakeSocket, type RelayConditions } from './fake-relay';
import { decodeText, encodeText } from '../../game/net/ws/text-codec';
import { encodeFrame } from '../../game/net/ws/wire';

const SETUP = encodeFrame({ t: 'setup', ctlSeq: 1, ackCtl: 0, body: Uint8Array.of(1, 2, 3, 4) });
const BATCH = encodeFrame({ t: 'batch', seq: 7, packet: Uint8Array.of(9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 1, 2) });
const PAUSE = encodeFrame({ t: 'pause', seq: 8, matchId: 1, flags: 1 });
const HASH = encodeFrame({ t: 'hash', seq: 9, matchId: 1, tick: 50, hash: 0xabcdef });
const RESULT = encodeFrame({ t: 'result', seq: 10, matchId: 1, winner: 1, reason: 0, ticks: 99, finalHash: 5 });

function rig(cond: RelayConditions = CALM_RELAY, seed = 1) {
  const clock = { ms: 0 };
  const relay = new FakeRelay(clock, seed, cond);
  const got = (s: FakeSocket): Uint8Array[] => {
    const out: Uint8Array[] = [];
    s.addEventListener('message', ((ev: { data: unknown }) => {
      const b = decodeText(String(ev.data));
      if (b) out.push(b);
    }) as never);
    return out;
  };
  const toB = got(relay.b);
  const toA = got(relay.a);
  return { clock, relay, toA, toB };
}

const send = (s: FakeSocket, f: Uint8Array): void => { s.send(encodeText(f)); };

describe('FakeRelay', () => {
  it('forwards SETUP, BATCH and PAUSE from a to b byte-identical', () => {
    const { relay, toB } = rig();
    for (const f of [SETUP, BATCH, PAUSE]) send(relay.a, f);
    relay.advance();
    expect(toB).toEqual([SETUP, BATCH, PAUSE]);
    expect(relay.seen).toEqual([]);
  });

  it('answers PING with PONG to the sender only', () => {
    const { relay, toA, toB } = rig();
    send(relay.a, encodeFrame({ t: 'ping', nonce: 0x1234 }));
    relay.advance();
    expect(toA).toEqual([encodeFrame({ t: 'pong', nonce: 0x1234 })]);
    expect(toB).toEqual([]);
  });

  it('swallows HASH and RESULT into seen without forwarding', () => {
    const { relay, toB } = rig();
    send(relay.a, HASH);
    send(relay.a, RESULT);
    relay.advance();
    expect(relay.seen).toEqual([HASH, RESULT]);
    expect(toB).toEqual([]);
  });

  it('same seed and jitter give the same delivery order twice', () => {
    const run = (seed: number): number[] => {
      const { clock, relay, toB } = rig({ latencyMs: 0, jitterMs: 40, duplicate: 0 }, seed);
      for (let i = 0; i < 20; i++) send(relay.a, encodeFrame({ t: 'batch', seq: i, packet: Uint8Array.of(i) }));
      for (clock.ms = 0; clock.ms <= 50; clock.ms++) relay.advance();
      return toB.map((b) => b[4] ?? -1);
    };
    const first = run(5);
    expect(first).toHaveLength(20);
    expect(run(5)).toEqual(first);
    expect(first).not.toEqual([...first].sort((x, y) => x - y)); // jitter really reorders
    expect(run(6)).not.toEqual(first);
  });

  it('stall holds frames toward one side, then releases them in order', () => {
    const { clock, relay, toA, toB } = rig();
    relay.stall(relay.b, 100);
    send(relay.a, BATCH);
    send(relay.a, PAUSE);
    send(relay.b, SETUP); // the other direction is not held
    clock.ms = 99;
    relay.advance();
    expect(toB).toEqual([]);
    expect(toA).toEqual([SETUP]);
    clock.ms = 100;
    relay.advance();
    expect(toB).toEqual([BATCH, PAUSE]);
  });

  it('duplicate: 1 delivers each relayed frame twice', () => {
    const { relay, toB } = rig({ latencyMs: 0, jitterMs: 0, duplicate: 1 });
    send(relay.a, BATCH);
    send(relay.a, PAUSE);
    relay.advance();
    expect(toB).toEqual([BATCH, BATCH, PAUSE, PAUSE]);
  });
});
