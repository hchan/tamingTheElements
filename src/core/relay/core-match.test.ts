import { describe, expect, it } from 'vitest';
import { encodeFrame, type Frame } from './codec';
import {
  DISCONNECT_GRACE_MS,
  ErrorCode,
  PeerStatusEvent,
  RESTING_CLOSE_MS,
  ResultStatus,
} from './constants';
import { SIM, batch, harness } from './core-harness';
import { ReorderBuffer } from './seq';
import { encodeText } from './text-codec';

describe('RelayCore match phase', () => {
  it('drops stale matchIds and match frames from a player not in a match', async () => {
    const h = harness();
    const id = await h.start();
    await h.send('a', batch(0, id + 1));
    expect(h.count('b', 'batch')).toBe(0);
    await h.hello('c');
    await h.send('c', batch(0, id));
    expect(h.last('c', 'error').code).toBe(ErrorCode.badFrame);
  });
  it('accepts matching hashes silently and reports a mismatch as a desync', async () => {
    const h = harness();
    const id = await h.start();
    await h.send('a', { t: 'hash', seq: 0, matchId: id, tick: 50, hash: 1 });
    await h.send('b', { t: 'hash', seq: 0, matchId: id, tick: 50, hash: 1 });
    expect(h.events.some((e) => e.kind === 'desync')).toBe(false);
    await h.send('a', { t: 'hash', seq: 1, matchId: id, tick: 100, hash: 1 });
    await h.send('b', { t: 'hash', seq: 1, matchId: id, tick: 100, hash: 2 });
    expect(h.events.find((e) => e.kind === 'desync')).toMatchObject({ tick: 100, by: 'server' });
  });
  it('records a client desync report once', async () => {
    const h = harness();
    const id = await h.start();
    const d: Frame = { t: 'desync', seq: 2, matchId: id, tick: 10, localHash: 1, remoteHash: 2 };
    await h.send('a', d);
    await h.send('a', d);
    expect(h.events.filter((e) => e.kind === 'desync')).toHaveLength(1);
  });
  it('keeps only a bounded number of pending hashes', async () => {
    const h = harness();
    const id = await h.start();
    for (let i = 0; i < 100; i++)
      await h.send('a', { t: 'hash', seq: i, matchId: id, tick: i, hash: i });
    const m = await h.store.keys('match:');
    const v = (await h.store.get(m[0] as string))?.value as { hashes: unknown[] };
    expect(v.hashes.length).toBeLessThanOrEqual(64);
  });
  it('compares results: agreed, waiting, retried, disagreed', async () => {
    const h = harness();
    const id = await h.start();
    const r = (winner: number, ticks = 900): Frame => ({
      t: 'result',
      seq: 3,
      matchId: id,
      winner,
      reason: 0,
      ticks,
      finalHash: 5,
    });
    await h.send('a', r(1));
    expect(h.last('a', 'resultAck').status).toBe(ResultStatus.waiting);
    await h.send('a', r(1));
    expect(h.count('a', 'resultAck')).toBe(2);
    expect(h.count('b', 'resultAck')).toBe(0);
    await h.send('b', r(1));
    expect(h.last('a', 'resultAck').status).toBe(ResultStatus.agreed);
    expect(h.last('b', 'resultAck').status).toBe(ResultStatus.agreed);
    expect(h.events.find((e) => e.kind === 'result')).toMatchObject({
      agreed: true,
      winner: 1,
      ticks: 900,
    });
    // a late retry gets the current status
    await h.send('a', r(1));
    expect(h.last('a', 'resultAck').status).toBe(ResultStatus.agreed);
  });
  it('flags disagreeing results', async () => {
    const h = harness();
    const id = await h.start();
    await h.send('a', {
      t: 'result',
      seq: 3,
      matchId: id,
      winner: 0,
      reason: 0,
      ticks: 9,
      finalHash: 5,
    });
    await h.send('b', {
      t: 'result',
      seq: 3,
      matchId: id,
      winner: 1,
      reason: 0,
      ticks: 9,
      finalHash: 5,
    });
    expect(h.last('a', 'resultAck').status).toBe(ResultStatus.disagreed);
    expect(h.last('b', 'resultAck').status).toBe(ResultStatus.disagreed);
  });
  it('handles duplicated and reordered delivery through a ReorderBuffer', async () => {
    const h = harness();
    const id = await h.start();
    const got: number[] = [];
    const rb = new ReorderBuffer<number>();
    h.sender.listen('b', (data) => {
      const f = h.sender
        .framesFor('b')
        .find(
          (x) =>
            x.t === 'batch' &&
            x.packet.length > 0 &&
            data === encodeText(encodeFrame(x)),
        );
      if (f?.t === 'batch') for (const s of rb.push(f.seq, f.seq, h.clock.t)) got.push(s);
    });
    h.sender.hold();
    for (let s = 0; s < 4; s++) await h.send('a', batch(s, id));
    await h.send('a', batch(2, id)); // duplicate
    h.sender.release((fr) => [...fr].reverse());
    expect(got).toEqual([0, 1, 2, 3]);
  });
});

describe('RelayCore disconnect and resume', () => {
  it('tells the peer, resumes within the grace, then declares gone', async () => {
    const h = harness();
    const id = await h.start();
    const sid = h.last('a', 'welcome').sessionId;
    await h.core.handleClose('a', h.ctx);
    expect(h.last('b', 'peerStatus')).toMatchObject({
      event: PeerStatusEvent.disconnected,
      graceMs: DISCONNECT_GRACE_MS,
    });
    // batches to the absent player are dropped
    await h.send('b', batch(0, id));
    expect(h.count('a', 'batch')).toBe(0);
    h.clock.t += 3000;
    await h.hello('a2', SIM, sid);
    expect(h.last('a2', 'welcome')).toMatchObject({ resumed: 1, sessionId: sid });
    expect(h.last('a2', 'matchStart')).toMatchObject({ slot: 0, matchId: id });
    expect(h.last('b', 'peerStatus').event).toBe(PeerStatusEvent.back);
    await h.send('a2', batch(5, id));
    expect(h.count('b', 'batch')).toBe(1);

    await h.core.handleClose('b', h.ctx);
    h.clock.t += DISCONNECT_GRACE_MS + 1;
    await h.core.sweep(h.ctx);
    expect(h.last('a2', 'peerStatus')).toMatchObject({ event: PeerStatusEvent.gone });
    expect(h.events.find((e) => e.kind === 'peer-gone')).toMatchObject({ slot: 1 });
    // too late to resume
    const sidB = h.last('b', 'welcome').sessionId;
    await h.hello('b2', SIM, sidB);
    expect(h.last('b2', 'welcome').resumed).toBe(0);
  });
  it('ends the match record when both are gone, and ignores unknown sessions', async () => {
    const h = harness();
    await h.start();
    await h.core.handleClose('a', h.ctx);
    await h.core.handleClose('b', h.ctx);
    h.clock.t += DISCONNECT_GRACE_MS + 1;
    await h.core.sweep(h.ctx);
    expect(h.events.filter((e) => e.kind === 'peer-gone')).toHaveLength(2);
    await h.hello('x', SIM, 0xabcdef);
    expect(h.last('x', 'welcome').resumed).toBe(0);
    await h.core.handleClose('nobody', h.ctx);
  });
  it('does not resume after the grace even before a sweep', async () => {
    const h = harness();
    await h.start();
    const sid = h.last('a', 'welcome').sessionId;
    await h.core.handleClose('a', h.ctx);
    h.clock.t += DISCONNECT_GRACE_MS;
    await h.hello('a2', SIM, sid);
    expect(h.last('a2', 'welcome').resumed).toBe(0);
  });
});

describe('RelayCore kill switch', () => {
  const resting = { retryAfterSec: 120 };
  it('closes a hello while resting without any ERROR frame (a handshake never answers resting)', async () => {
    const h = harness();
    await h.core.handle(
      'a',
      encodeText(encodeFrame({ t: 'hello', ver: 1, simVersion: SIM, resumeSession: 0 })),
      { ...h.ctx, resting },
    );
    expect(h.sender.framesFor('a')).toEqual([]);
    expect(h.sender.closed).toEqual([{ conn: 'a', code: 4011 }]);
  });
  it('closes an idle connection at its next frame', async () => {
    const h = harness();
    await h.hello('a');
    await h.core.handle('a', encodeText(encodeFrame({ t: 'queueJoin', mode: 0 })), { ...h.ctx, resting });
    expect(h.last('a', 'error').code).toBe(ErrorCode.resting);
    expect(h.sender.closed).toEqual([{ conn: 'a', code: 4011 }]);
  });
  it('lets a running match finish, then closes after the grace', async () => {
    const h = harness();
    const id = await h.start();
    const rctx = { ...h.ctx, resting };
    await h.core.handle('a', encodeText(encodeFrame(batch(0, id))), rctx);
    expect(h.last('a', 'error').code).toBe(ErrorCode.resting);
    expect(h.last('b', 'batch').seq).toBe(0);
    expect(h.sender.closed).toEqual([]);
    h.clock.t += RESTING_CLOSE_MS;
    await h.core.handle('a', encodeText(encodeFrame(batch(1, id))), rctx);
    expect(h.sender.closed).toEqual([{ conn: 'a', code: 4011 }]);
    expect(h.count('a', 'error')).toBe(1);
  });
});

