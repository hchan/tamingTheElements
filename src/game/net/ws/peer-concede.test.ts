import { encodePacket, PacketFlag } from '@core/index';
import { describe, expect, it } from 'vitest';
import { encodeText } from './text-codec';
import { WebSocketTransport, type SocketLike } from './transport';
import { encodeFrame, type Frame } from './wire';

const MATCH = 7;
const packet = (flags: number): Uint8Array => encodePacket({ match: MATCH, flags, ack: 0, firstTick: 0, inputs: [], hashes: [] });
const batch = (seq: number, flags = 0): Frame => ({ t: 'batch', seq, packet: packet(flags) });
const pause = (seq: number): Frame => ({ t: 'pause', seq, matchId: MATCH, flags: PacketFlag.forfeit });

function rig(): { t: WebSocketTransport; say: (f: Frame) => void; read: () => number } {
  let hear: (ev: { data: unknown }) => void = () => undefined;
  const socket: SocketLike = {
    readyState: 1,
    send: () => undefined,
    addEventListener: (type: string, fn: (ev: { data: unknown }) => void) => { if (type === 'message') hear = fn; },
  };
  const t = new WebSocketTransport(socket, () => 0);
  t.startMatch(MATCH, false);
  const read = (): number => {
    let n = 0;
    while (t.receive() !== undefined) n++;
    return n;
  };
  return { t, say: (f) => { hear({ data: encodeText(encodeFrame(f)) }); }, read };
}

describe('the peer concede the transport notes', () => {
  it('repeated PAUSE frames after a fight reach the session once', () => {
    const r = rig();
    r.say(batch(0));
    for (let seq = 1; seq <= 300; seq++) r.say(pause(seq));
    expect(r.t.peerConceded).toBe(true);
    expect(r.read()).toBe(2);
  });

  it('a PAUSE before any BATCH concedes no fight', () => {
    const r = rig();
    r.say(pause(0));
    expect(r.t.peerConceded).toBe(false);
    expect(r.read()).toBe(0);
  });

  it('a BATCH the reorder buffer drops is not taken as a concede', () => {
    const r = rig();
    r.say(batch(100_000, PacketFlag.forfeit));
    expect(r.t.peerConceded).toBe(false);
    expect(r.read()).toBe(0);
  });
});
