import { describe, expect, it } from 'vitest';
import { FakeRelay } from './fake-relay';
import { PLAY_AGAIN_ACK_WAIT_MS, RESULT_REPOLL_CAP_MS, RESULT_REPOLL_MS, RETRY_MS } from '../../game/net/ws/transport';
import { encodeFrame } from '../../game/net/ws/wire';
import { Harness, matchStart, peerStatus, pkt, resultAck, TestWs } from './fake-online-service';
import { drain, batchSeqs, pair } from './online-client-pair';

describe('OnlineClient match flow', () => {
  it.each([['a rematch (new MATCH_START from the relay)', false], ['a new queue match on the same connections', true]])('plays a second match on the same clients: %s', async (_name, requeue) => {
    const { h, a, b, ta, tb, wa, wb } = await pair();
    const relay = h.svc.relay as FakeRelay;
    // Match 1: BATCH, PAUSE, HASH and RESULT frames use seq numbers on the wire (HASH/RESULT as 0), and a setup message goes through.
    ta.send(pkt(1, 0));
    ta.sendHash(1, 50, 7);
    ta.sendPause(1, 1);
    ta.send(pkt(1, 1));
    tb.send(pkt(1, 0));
    ta.control.send(Uint8Array.of(9, 9));
    relay.advance();
    tb.tick();
    expect(drain(tb)).toEqual([pkt(1, 0), pkt(1, 1)]);
    expect(tb.control.receive()).toEqual(Uint8Array.of(9, 9));
    expect(drain(ta)).toEqual([pkt(1, 0)]);
    expect(batchSeqs(wa)).toEqual([0, 2]); // PAUSE took seq 1, the HASH none.
    ta.sendResult(1, 0, 0, 100, 5);
    wa.serve(resultAck(1));
    wb.serve(resultAck(1));
    expect(a.events.filter((e) => e.t === 'result-ack')).toHaveLength(1);

    // Match 2.
    if (requeue) {
      a.c.joinQueue();
      b.c.joinQueue();
      await h.flush();
    } else h.svc.startMatch(wa, wb);
    const starts = a.events.filter((e) => e.t === 'match');
    expect(starts.map((e) => (e as { matchId: number }).matchId)).toEqual([1, 2]);
    expect(starts.map((e) => (e as { resumed: boolean }).resumed)).toEqual([false, false]);
    ta.send(pkt(2, 0));
    tb.send(pkt(2, 0));
    ta.send(pkt(2, 1));
    ta.control.send(Uint8Array.of(7));
    tb.control.send(Uint8Array.of(8));
    relay.advance();
    tb.tick();
    ta.tick();
    expect(batchSeqs(wa).slice(2)).toEqual([0, 1]); // The counter started again.
    expect(drain(tb)).toEqual([pkt(2, 0), pkt(2, 1)]);
    expect(drain(ta)).toEqual([pkt(2, 0)]);
    expect(tb.control.receive()).toEqual(Uint8Array.of(7));
    expect(ta.control.receive()).toEqual(Uint8Array.of(8));
    // A straggler of match 1 is dropped, not delivered.
    wb.serve(encodeFrame({ t: 'batch', seq: 2, packet: pkt(1, 9) }));
    wb.serve(encodeFrame({ t: 'pause', seq: 3, matchId: 1, flags: 1 }));
    expect(drain(tb)).toEqual([]);
    expect(tb.peerPause).toBeUndefined();
    expect(tb.staleMatch).toBe(2);
    // A result acknowledgement of the old match does not stop the current one's retry.
    ta.sendResult(2, 0, 0, 100, 5);
    wa.serve(resultAck(1));
    expect(a.events.filter((e) => e.t === 'result-ack')).toHaveLength(1);
    wa.serve(resultAck(2));
    expect(a.events.filter((e) => e.t === 'result-ack')).toHaveLength(2);
  });

  describe('RESULT re-poll (client-owned timer)', () => {
    const results = (w: TestWs): number => w.sent.filter((m) => m[0] === 0x50).length;
    const queues = (w: TestWs): number => w.sent.filter((m) => m[0] === 0x10).length;

    it('after ACK 1 (waiting) RESULT is re-sent every RESULT_REPOLL_MS until ACK 0/2, without any session.update or tick()', async () => {
      const { h, ta, wa } = await pair();
      ta.sendResult(1, 0, 0, 100, 5);
      wa.serve(resultAck(1, 1));
      const n = results(wa);
      expect(n).toBe(1);
      await h.step(RESULT_REPOLL_MS - 1);
      expect(results(wa)).toBe(n);
      await h.step(1);
      expect(results(wa)).toBe(n + 1);
      await h.step(RESULT_REPOLL_MS);
      expect(results(wa)).toBe(n + 2);
      wa.serve(resultAck(1, 2)); // The relay's completion answer finally arrives (a dropped copy was re-polled).
      await h.step(RESULT_REPOLL_MS * 3);
      expect(results(wa)).toBe(n + 2);
    });

    it('the re-poll gives up after RESULT_REPOLL_CAP_MS', async () => {
      const { h, ta, wa } = await pair();
      ta.sendResult(1, 0, 0, 100, 5);
      wa.serve(resultAck(1, 1));
      await h.step(RESULT_REPOLL_CAP_MS + RESULT_REPOLL_MS);
      const n = results(wa);
      expect(n).toBeGreaterThan(5);
      await h.step(RESULT_REPOLL_MS * 5);
      expect(results(wa)).toBe(n);
    });

    it('RESULT without any ACK keeps being resent by the client timer (arena gone, nobody calls tick())', async () => {
      const { h, ta, wa } = await pair();
      ta.sendResult(1, 0, 0, 100, 5);
      await h.step(RETRY_MS * 3);
      expect(results(wa)).toBe(4);
    });

    it('Play again before the ACK waits for it: the queue frame follows the ACK, RESULT keeps going meanwhile', async () => {
      const { h, a, ta, wa } = await pair();
      const q0 = queues(wa);
      ta.sendResult(1, 0, 0, 100, 5);
      expect(a.c.joinQueue()).toBe(true);
      expect(queues(wa)).toBe(q0);
      await h.step(RETRY_MS);
      expect(results(wa)).toBe(2);
      expect(queues(wa)).toBe(q0);
      wa.serve(resultAck(1, 0));
      expect(queues(wa)).toBe(q0 + 1);
      await h.step(PLAY_AGAIN_ACK_WAIT_MS * 2);
      expect(queues(wa)).toBe(q0 + 1);
    });

    it('a held Play again whose send fails (socket gone) is reported as an error, not silently lost', async () => {
      const { h, a, ta, wa } = await pair();
      ta.sendResult(1, 0, 0, 100, 5);
      expect(a.c.joinQueue()).toBe(true);
      const before = a.events.length;
      wa.readyState = 3; // Dropped without a close event: the held send finds a dead socket.
      await h.step(PLAY_AGAIN_ACK_WAIT_MS);
      expect(a.events.slice(before)).toContainEqual({ t: 'error', failure: { kind: 'network' } });
    });

    it('Play again without any ACK joins the queue after PLAY_AGAIN_ACK_WAIT_MS, then never sends RESULT again', async () => {
      const { h, a, ta, wa } = await pair();
      const q0 = queues(wa);
      ta.sendResult(1, 0, 0, 100, 5);
      a.c.joinQueue();
      await h.step(PLAY_AGAIN_ACK_WAIT_MS - 1);
      expect(queues(wa)).toBe(q0);
      await h.step(1);
      expect(queues(wa)).toBe(q0 + 1);
      const n = results(wa);
      for (let t = 0; t < RESULT_REPOLL_CAP_MS; t += RETRY_MS) {
        ta.tick(); // The transport itself must have nothing left to resend, whatever ResultPoll does.
        await h.step(RETRY_MS);
      }
      expect(results(wa)).toBe(n);
    });
  });

  it('PEER_STATUS of another match is ignored', async () => {
    const { a, wa, h } = await pair();
    wa.serve(peerStatus(1, 0));
    wa.serve(peerStatus(7, 1));
    expect(a.events.filter((e) => e.t === 'peer')).toEqual([{ t: 'peer', matchId: 1, status: 'disconnected', graceMs: 10_000 }]);
    expect(h.svc.matchNo).toBe(1);
  });

  it('after a match the idle reconnect budget (60 s) applies again, not the in-match one (10 s)', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    await Promise.all([c.connect(), h.flush()]);
    const w = h.svc.sockets[0] as TestWs;
    w.serve(matchStart(0, 1));
    c.transport.sendResult(1, 0, 0, 100, 5);
    w.serve(resultAck(1));
    h.svc.refuseSockets = 999;
    h.svc.refuseCode = 1001;
    w.drop(1006);
    await h.step(30_000);
    expect(events.some((e) => e.t === 'closed')).toBe(false);
    await h.step(40_000);
    expect(events.at(-1)).toEqual({ t: 'closed', failure: { kind: 'network' } });
  });

  it('an unsolicited RESULT_ACK 2 (hash divergence, no RESULT sent) ends the match and is emitted', async () => {
    const { a, wa } = await pair();
    wa.serve(Uint8Array.of(0x51, 1, 2));
    expect(a.events.at(-1)).toEqual({ t: 'result-ack', matchId: 1, status: 2 });
    wa.serve(Uint8Array.of(0x51, 9, 2)); // Another match: ignored.
    expect(a.events.filter((e) => e.t === 'result-ack').length).toBe(1);
  });

  it('after RESULT_ACK a late BATCH from the old session is not sent (no stray frame into the next lobby state)', async () => {
    const { a, ta, wa } = await pair();
    ta.sendResult(1, 0, 0, 100, 5);
    const before = wa.sent.length;
    wa.serve(Uint8Array.of(0x51, 1, 0));
    expect(a.events.at(-1)).toEqual({ t: 'result-ack', matchId: 1, status: 0 });
    ta.send(Uint8Array.of(1, 2, 3, 4));
    expect(wa.sent.length).toBe(before);
  });

  it('RESULT_ACK 1 (waiting) keeps the match: BATCH still flows and the peer receives a frame whose predecessor was dropped', async () => {
    const { h, a, ta, tb, wa } = await pair();
    ta.send(pkt(1, 0)); // The last pre-ACK frame: the relay drops it (never advanced to B).
    h.svc.relay?.advance();
    ta.sendResult(1, 0, 0, 100, 5);
    wa.sent.length = 0;
    wa.serve(Uint8Array.of(0x51, 1, 1)); // Waiting for the peer's RESULT.
    expect(a.events.at(-1)).toEqual({ t: 'result-ack', matchId: 1, status: 1 });
    ta.send(pkt(1, 5)); // The linger keeps sending after the waiting reply.
    expect(wa.sent.filter((m) => m[0] === 0x40).length).toBe(1);
    h.svc.relay?.advance();
    expect(drain(tb).length).toBeGreaterThan(0);
    wa.serve(Uint8Array.of(0x51, 1, 0)); // The final answer ends it.
    const n = wa.sent.length;
    ta.send(pkt(1, 6));
    expect(wa.sent.length).toBe(n);
  });
});
