import { describe, expect, it } from 'vitest';
import type { Frame } from './codec';
import { ErrorCode, PROTOCOL_VERSION, RoomPeerEvent } from './constants';
import { SIM, batch, harness } from './core-harness';
import { encodeText } from './text-codec';

describe('RelayCore hello', () => {
  it('welcomes with a session id and answers ping', async () => {
    const h = harness();
    await h.hello('a');
    const w = h.last('a', 'welcome');
    expect(w).toMatchObject({ ver: PROTOCOL_VERSION, resumed: 0 });
    expect(w.sessionId).toBeGreaterThan(0);
    await h.send('a', { t: 'ping', nonce: 77 });
    expect(h.last('a', 'pong').nonce).toBe(77);
  });
  it('rejects a version mismatch and closes', async () => {
    const h = harness();
    await h.send('a', { t: 'hello', ver: 1, simVersion: SIM, resumeSession: 0 });
    expect(h.last('a', 'error')).toMatchObject({
      code: ErrorCode.versionMismatch,
      detail: PROTOCOL_VERSION,
    });
    expect(h.sender.closed).toEqual([{ conn: 'a', code: 4003 }]);
    expect(h.count('a', 'welcome')).toBe(0);
  });
  it('rejects a second hello, frames before hello, non-base64 text, binary and garbage', async () => {
    const h = harness();
    await h.send('a', { t: 'ping', nonce: 1 });
    expect(h.last('a', 'error').code).toBe(ErrorCode.badFrame);
    await h.hello('b');
    await h.hello('b');
    expect(h.last('b', 'error').code).toBe(ErrorCode.badFrame);
    await h.core.handle('c', 'hello', h.ctx); // not base64
    expect(h.last('c', 'error').code).toBe(ErrorCode.badFrame);
    await h.core.handle('d', encodeText(new Uint8Array([0xee, 1, 2])), h.ctx);
    expect(h.last('d', 'error').code).toBe(ErrorCode.badFrame);
    await h.core.handle('e', new Uint8Array([1, 2]) as unknown as string, h.ctx); // a binary message
    expect(h.last('e', 'error').code).toBe(ErrorCode.badFrame);
    expect(h.sender.closed.map((c) => c.conn)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
  it('swallows a sender that throws', async () => {
    const h = harness();
    h.sender.send = () => {
      throw new Error('gone');
    };
    await expect(h.hello('a')).resolves.toBeUndefined();
  });
});

describe('RelayCore queue', () => {
  it('pairs two players and relays a match', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b');
    await h.send('a', { t: 'queueJoin', mode: 0 });
    expect(h.last('a', 'queueState').waitingSec).toBe(0);
    h.clock.t += 5000;
    await h.send('a', { t: 'ping', nonce: 1 });
    expect(h.last('a', 'queueState').waitingSec).toBe(5);
    await h.send('b', { t: 'queueJoin', mode: 0 });
    const ma = h.last('a', 'matchStart');
    const mb = h.last('b', 'matchStart');
    expect(ma.slot).toBe(0);
    expect(mb.slot).toBe(1);
    expect(ma).toMatchObject({
      seed: mb.seed,
      matchId: mb.matchId,
      simVersion: SIM,
      inputDelay: 2,
      batchEvery: 1,
    });
    expect(h.events[0]?.kind).toBe('match-start');

    // BATCH goes to the peer byte for byte with the sender's seq
    const f = batch(0, ma.matchId);
    await h.send('a', f);
    expect(h.last('b', 'batch')).toEqual(f);
    await h.send('b', batch(0, ma.matchId));
    expect(h.count('a', 'batch')).toBe(1);

    // pause and setup are relayed too
    await h.send('a', { t: 'pause', seq: 1, matchId: ma.matchId, flags: 1 });
    expect(h.last('b', 'pause').flags).toBe(1);
    const setup: Frame = { t: 'setup', seq: 2, ctlSeq: 0, ackCtl: 0, blob: new Uint8Array([9, 8]) };
    await h.send('b', setup);
    expect(h.last('a', 'setup')).toEqual(setup);
  });
  it('lets a player leave the queue and rejoin', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b');
    await h.send('a', { t: 'queueJoin', mode: 0 });
    await h.send('a', { t: 'queueLeave' });
    await h.send('b', { t: 'queueJoin', mode: 0 });
    expect(h.count('b', 'matchStart')).toBe(0);
    await h.send('a', { t: 'queueJoin', mode: 0 });
    expect(h.count('b', 'matchStart')).toBe(1);
  });
  it('does not pair different sim versions and refuses a busy player', async () => {
    const h = harness();
    await h.hello('a', 1);
    await h.hello('b', 2);
    await h.send('a', { t: 'queueJoin', mode: 0 });
    await h.send('b', { t: 'queueJoin', mode: 0 });
    expect(h.count('a', 'matchStart')).toBe(0);
    await h.send('a', { t: 'queueJoin', mode: 0 });
    expect(h.last('a', 'error').code).toBe(ErrorCode.busy);
    await h.send('a', { t: 'roomCreate' });
    expect(h.last('a', 'error').code).toBe(ErrorCode.busy);
  });
  it('removes a closed queued connection', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b');
    await h.send('a', { t: 'queueJoin', mode: 0 });
    await h.core.handleClose('a', h.ctx);
    await h.send('b', { t: 'queueJoin', mode: 0 });
    expect(h.count('b', 'matchStart')).toBe(0);
  });
  it('pairs exactly once under concurrent joins', async () => {
    const h = harness();
    for (const c of ['a', 'b', 'c', 'd']) await h.hello(c);
    await Promise.all(['a', 'b', 'c', 'd'].map((c) => h.send(c, { t: 'queueJoin', mode: 0 })));
    const started = ['a', 'b', 'c', 'd'].filter((c) => h.count(c, 'matchStart') === 1);
    expect(started).toHaveLength(4);
    expect(h.events.filter((e) => e.kind === 'match-start')).toHaveLength(2);
  });
});

describe('RelayCore rooms', () => {
  it('creates, joins by code (case-insensitive) and starts', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b');
    await h.send('a', { t: 'roomCreate' });
    const { code, ttlSec } = h.last('a', 'roomCreated');
    expect(ttlSec).toBe(600);
    await h.send('b', { t: 'roomJoin', code: code.toLowerCase() });
    expect(h.last('a', 'roomPeer').event).toBe(RoomPeerEvent.joined);
    expect(h.last('a', 'matchStart').slot).toBe(0);
    expect(h.last('b', 'matchStart').slot).toBe(1);
    // the code is spent
    await h.hello('c');
    await h.send('c', { t: 'roomJoin', code });
    expect(h.last('c', 'error').code).toBe(ErrorCode.noRoom);
  });
  it('answers no-room, sim-mismatch and expired rooms', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b', 99);
    await h.send('b', { t: 'roomJoin', code: 'ABC234' });
    expect(h.last('b', 'error').code).toBe(ErrorCode.noRoom);
    await h.send('a', { t: 'roomCreate' });
    const { code } = h.last('a', 'roomCreated');
    await h.send('b', { t: 'roomJoin', code });
    expect(h.last('b', 'error').code).toBe(ErrorCode.simMismatch);
    h.clock.t += 600_001;
    await h.hello('c');
    await h.send('c', { t: 'roomJoin', code });
    expect(h.last('c', 'error').code).toBe(ErrorCode.noRoom);
    // the host whose room expired is free again
    await h.send('a', { t: 'roomCreate' });
    expect(h.count('a', 'roomCreated')).toBe(2);
  });
  it('drops the room when the host closes', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b');
    await h.send('a', { t: 'roomCreate' });
    const { code } = h.last('a', 'roomCreated');
    await h.core.handleClose('a', h.ctx);
    await h.send('b', { t: 'roomJoin', code });
    expect(h.last('b', 'error').code).toBe(ErrorCode.noRoom);
  });
  it('answers full-house at the room cap', async () => {
    const h = harness();
    for (let i = 0; i < 2000; i++) await h.store.put(`room:Z${String(i)}`, { x: 1 });
    await h.hello('a');
    await h.send('a', { t: 'roomCreate' });
    expect(h.last('a', 'error')).toMatchObject({ code: ErrorCode.fullHouse, retryAfterSec: 30 });
  });
});

describe('RelayCore faults', () => {
  it('answers internal on a store failure', async () => {
    const h = harness();
    await h.hello('a');
    h.store.get = () => Promise.reject(new Error('boom'));
    await h.send('a', { t: 'queueJoin', mode: 0 });
    expect(h.last('a', 'error').code).toBe(ErrorCode.internal);
  });
  it('answers internal when the store never accepts a write', async () => {
    const h = harness();
    await h.hello('a');
    h.store.put = () => Promise.resolve(false);
    await h.send('a', { t: 'queueJoin', mode: 0 });
    expect(h.last('a', 'error').code).toBe(ErrorCode.internal);
  });
});
