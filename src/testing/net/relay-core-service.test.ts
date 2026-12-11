import { describe, expect, it } from 'vitest';
import { decodeFrame, encodeFrame, encodeText, decodeText, ErrorCode, PROTOCOL_VERSION, type Frame } from '../../core/relay';
import { batchFrame } from '../../core/relay/conformance-helpers';
import { Harness, type TestWs } from './fake-online-service';
import { attachRelayCore } from './relay-core-service';

/** A raw socket on the service: tickets are the fake's, frames go to the real RelayCore through the module under test. */
function rig() {
  const h = new Harness();
  const tap = attachRelayCore(h.svc, h.clock);
  const inbox = new Map<TestWs, Frame[]>();
  const open = async (): Promise<TestWs> => {
    const t = `t${String(h.svc.issued.size + 1)}`;
    h.svc.issued.set(t, h.clock.ms);
    const ws = h.svc.makeSocket(`wss://relay.example.invalid/ws?ticket=${t}`) as TestWs;
    const got: Frame[] = [];
    inbox.set(ws, got);
    ws.addEventListener('message', ((ev: { data: string }) => {
      const b = decodeText(ev.data);
      const d = b && decodeFrame(b, 's2c');
      if (d?.ok) got.push(d.frame);
    }));
    await h.flush();
    return ws;
  };
  const say = async (ws: TestWs, f: Frame): Promise<void> => {
    ws.send(encodeText(encodeFrame(f)));
    await h.flush();
  };
  const of = <K extends Frame['t']>(ws: TestWs, t: K): Array<Extract<Frame, { t: K }>> =>
    (inbox.get(ws) ?? []).filter((f): f is Extract<Frame, { t: K }> => f.t === t);
  const hello = (ws: TestWs): Promise<void> => say(ws, { t: 'hello', ver: PROTOCOL_VERSION, simVersion: 7, resumeSession: 0 });
  const matched = async () => {
    const a = await open();
    const b = await open();
    await hello(a);
    await hello(b);
    await say(a, { t: 'queueJoin', mode: 0 });
    await say(b, { t: 'queueJoin', mode: 0 });
    return { a, b };
  };
  return { h, tap, open, say, of, hello, matched };
}

describe('attachRelayCore', () => {
  it('answers HELLO with WELCOME through the socket', async () => {
    const r = rig();
    const a = await r.open();
    await r.hello(a);
    expect(r.of(a, 'welcome')).toHaveLength(1);
    expect(r.of(a, 'welcome')[0]).toMatchObject({ ver: PROTOCOL_VERSION });
  });

  it('pairs two queued sockets into one match with slots 0 and 1', async () => {
    const r = rig();
    const { a, b } = await r.matched();
    const [sa, sb] = [r.of(a, 'matchStart')[0], r.of(b, 'matchStart')[0]];
    expect(sa?.matchId).toBeGreaterThan(0);
    expect(sb?.matchId).toBe(sa?.matchId);
    expect([sa?.slot, sb?.slot].sort()).toEqual([0, 1]);
  });

  it('forwards a batch to the peer only, not back to the sender', async () => {
    const r = rig();
    const { a, b } = await r.matched();
    const id = r.of(a, 'matchStart')[0]?.matchId ?? 0;
    await r.say(a, batchFrame(0, id));
    expect(r.of(b, 'batch')).toHaveLength(1);
    expect(r.of(a, 'batch')).toHaveLength(0);
  });

  it('answers a frame from an unknown connection and a an unknown frame type with ERROR bad-frame', async () => {
    const r = rig();
    const a = await r.open();
    await r.say(a, { t: 'queueJoin', mode: 0 }); // no HELLO first
    expect(r.of(a, 'error')[0]).toMatchObject({ code: ErrorCode.badFrame });
    a.send(encodeText(Uint8Array.of(0x6e, 1, 2))); // unknown frame type 0x6e
    await r.h.flush();
    expect(r.of(a, 'error')).toHaveLength(2);
    // The module's sender.close is a no-op: the socket stays open after the advisory close.
    expect(a.readyState).toBe(1);
  });

  it('captures core events and RESULT_ACKs (status byte) in the returned lists', async () => {
    const r = rig();
    const { a, b } = await r.matched();
    const id = r.of(a, 'matchStart')[0]?.matchId ?? 0;
    const res: Frame = { t: 'result', seq: 1, matchId: id, winner: 1, reason: 0, ticks: 900, finalHash: 5 };
    await r.say(a, res);
    expect(r.tap.acks).toEqual([{ conn: 0, status: 1 }]); // waiting
    await r.say(b, res);
    expect(r.tap.acks.map((x) => [x.conn, x.status]).sort()).toEqual([[0, 0], [0, 1], [1, 0]]);
    expect(r.tap.events.find((e) => e.kind === 'result')).toMatchObject({ agreed: true, winner: 1, ticks: 900 });
  });

  it('a dropped socket does not reach the core: the peer sees no status frame (close is not wired)', async () => {
    const r = rig();
    const { a, b } = await r.matched();
    a.drop(1006);
    await r.h.flush();
    expect(r.of(b, 'peerStatus')).toHaveLength(0);
    expect(a.readyState).toBe(3);
    expect(b.readyState).toBe(1);
  });
});
