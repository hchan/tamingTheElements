// Shared harness for the RelayCore tests (core.test.ts, core-match.test.ts).
import { encodePacket } from '../net/packet';
import { encodeFrame, type Frame } from './codec';
import { encodeText } from './text-codec';
import { PROTOCOL_VERSION } from './constants';
import { RelayCore, type RelayEvent } from './core';
import { LoopbackSender } from './loopback';
import { InMemoryStore } from './memory-store';
import type { RelayCtx } from './store';

export const SIM = 7;

export function harness() {
  const clock = { t: 1_000_000 };
  let x = 12345;
  const randomInt = (n: number): number => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x % n;
  };
  const store = new InMemoryStore(() => clock.t);
  const sender = new LoopbackSender();
  const events: RelayEvent[] = [];
  const core = new RelayCore(store, sender, { onEvent: (e) => events.push(e) });
  const ctx: RelayCtx = { now: () => clock.t, randomInt };
  const send = (conn: string, f: Frame): Promise<void> => core.handle(conn, encodeText(encodeFrame(f)), ctx);
  const hello = (conn: string, sim = SIM, resume = 0): Promise<void> =>
    send(conn, { t: 'hello', ver: PROTOCOL_VERSION, simVersion: sim, resumeSession: resume });
  const last = <K extends Frame['t']>(conn: string, t: K): Extract<Frame, { t: K }> => {
    const f = sender.framesFor(conn).filter((x) => x.t === t);
    return f[f.length - 1] as Extract<Frame, { t: K }>;
  };
  const count = (conn: string, t: Frame['t']): number =>
    sender.framesFor(conn).filter((x) => x.t === t).length;
  const start = async (): Promise<number> => {
    await hello('a');
    await hello('b');
    await send('a', { t: 'queueJoin', mode: 0 });
    await send('b', { t: 'queueJoin', mode: 0 });
    return last('a', 'matchStart').matchId;
  };
  return { clock, store, sender, events, core, ctx, send, hello, last, count, start };
}

export const batch = (seq: number, match: number): Frame => ({
  t: 'batch',
  seq,
  match,
  packet: encodePacket({
    match,
    flags: 0,
    ack: 0,
    firstTick: seq,
    inputs: [seq & 0xff],
    hashes: [],
  }),
});
