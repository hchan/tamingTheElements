import { describe, expect, it } from 'vitest';
import { CHAT_CAP_BIT } from './chat-rules';
import { encodeFrame, type Frame } from './codec';
import { encodeText } from './text-codec';
import {
  CLOSE_NORMAL,
  DISCONNECT_GRACE_MS,
  ErrorCode,
  MAX_INPUTS_PER_BATCH,
  PeerStatusEvent,
  PROTOCOL_VERSION,
  ResultStatus,
} from './constants';
import { RelayCore } from './core';
import { harness, SIM } from './core-harness';
import type { ConnRec, MatchRec, QueueRec, RoomRec, SessRec } from './core-types';
import { LoopbackSender } from './loopback';
import { InMemoryStore } from './memory-store';
import type { RelayCtx } from './store';

type H = ReturnType<typeof harness>;
const getVal = async <T>(h: H, key: string): Promise<T | undefined> =>
  (await h.store.get(key))?.value as unknown as T | undefined;
const connOf = (h: H, c: string): Promise<ConnRec | undefined> => getVal<ConnRec>(h, `conn:${c}`);
const matchOf = async (h: H, c: string): Promise<MatchRec> =>
  (await getVal<MatchRec>(h, `match:${(await connOf(h, c))?.match as string}`)) as MatchRec;
const sendWith = (h: H, conn: string, f: Frame, ctx: RelayCtx): Promise<void> =>
  h.core.handle(conn, encodeText(encodeFrame(f)), ctx);
const helloFrame = (resume = 0): Frame => ({
  t: 'hello',
  ver: PROTOCOL_VERSION,
  simVersion: SIM,
  resumeSession: resume,
});
const resultFrame = (matchId: number, winner = 0): Frame => ({
  t: 'result',
  seq: 3,
  matchId,
  winner,
  reason: 0,
  ticks: 100,
  finalHash: 5,
});

describe('RelaySession handleClose', () => {
  it('deletes the record of an idle connection and a second close is a no-op', async () => {
    const h = harness();
    await h.hello('a');
    await h.core.handleClose('a', h.ctx);
    expect(await connOf(h, 'a')).toBeUndefined();
    await h.core.handleClose('a', h.ctx);
    expect(h.sender.closed).toEqual([]);
  });

  it('removes a queued connection from the queue', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b');
    await h.send('a', { t: 'queueJoin', mode: 0 });
    await h.send('b', { t: 'roomCreate' });
    await h.core.handleClose('a', h.ctx);
    expect((await getVal<QueueRec>(h, 'queue'))?.w).toEqual([]);
    expect(await connOf(h, 'b')).toMatchObject({ st: 'room' });
  });

  it('deletes the room of a closing host but not the rooms of others', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b');
    await h.send('a', { t: 'roomCreate' });
    await h.send('b', { t: 'roomCreate' });
    const codeB = h.last('b', 'roomCreated').code;
    await h.core.handleClose('a', h.ctx);
    expect(await h.store.keys('room:')).toEqual([`room:${codeB}`]);
    expect((await getVal<RoomRec>(h, `room:${codeB}`))?.host).toBe('b');
  });

  it('stamps the drop time, warns the peer once with the grace, and keeps the match live', async () => {
    const h = harness();
    const id = await h.start();
    h.clock.t += 1234;
    await h.core.handleClose('a', h.ctx);
    expect(h.last('b', 'peerStatus')).toEqual({
      t: 'peerStatus',
      matchId: id,
      event: PeerStatusEvent.disconnected,
      graceMs: DISCONNECT_GRACE_MS,
    });
    const m = await matchOf(h, 'b');
    expect(m.disc).toEqual([h.clock.t, -1]);
    expect(m.live).toBe(true);
    await h.core.handleClose('a', h.ctx);
    expect(h.count('b', 'peerStatus')).toBe(1);
  });

  it('does not warn anyone when the match is no longer live', async () => {
    const h = harness();
    await h.start();
    const key = `match:${(await connOf(h, 'a'))?.match as string}`;
    await h.store.put(key, { ...(await matchOf(h, 'a')), live: false });
    await h.core.handleClose('a', h.ctx);
    expect(h.count('b', 'peerStatus')).toBe(0);
    expect(await connOf(h, 'a')).toBeUndefined();
  });

  it('does not warn the peer when the closing socket no longer owns the slot', async () => {
    const h = harness();
    await h.start();
    const key = `match:${(await connOf(h, 'a'))?.match as string}`;
    await h.store.put(key, { ...(await matchOf(h, 'a')), conns: ['a-new', 'b'] });
    await h.core.handleClose('a', h.ctx);
    expect(h.count('b', 'peerStatus')).toBe(0);
    expect((await matchOf(h, 'b')).disc).toEqual([-1, -1]);
  });
});

describe('RelaySession sweep', () => {
  it('does nothing before the grace is over and declares gone exactly at the grace', async () => {
    const h = harness();
    await h.start();
    await h.core.handleClose('a', h.ctx);
    h.clock.t += DISCONNECT_GRACE_MS - 1;
    await h.core.sweep(h.ctx);
    expect(h.count('b', 'peerStatus')).toBe(1);
    expect((await matchOf(h, 'b')).gone).toEqual([0, 0]);
    h.clock.t += 1;
    await h.core.sweep(h.ctx);
    expect(h.last('b', 'peerStatus')).toMatchObject({ event: PeerStatusEvent.gone, graceMs: 0 });
    expect((await matchOf(h, 'b')).gone).toEqual([1, 0]);
  });

  it('declares each slot gone once, emits one peer-gone event, and drops that session record', async () => {
    const h = harness();
    await h.start();
    const sidA = (await connOf(h, 'a'))?.sid as number;
    expect(await getVal(h, `sess:${String(sidA)}`)).toBeDefined();
    await h.core.handleClose('a', h.ctx);
    h.clock.t += DISCONNECT_GRACE_MS;
    await h.core.sweep(h.ctx);
    await h.core.sweep(h.ctx);
    expect(h.count('b', 'peerStatus')).toBe(2); // disconnected + gone, not repeated
    expect(h.events.filter((e) => e.kind === 'peer-gone')).toHaveLength(1);
    expect(h.events.find((e) => e.kind === 'peer-gone')).toMatchObject({ slot: 0 });
    expect(await getVal(h, `sess:${String(sidA)}`)).toBeUndefined();
    const sidB = (await connOf(h, 'b'))?.sid as number;
    expect(await getVal(h, `sess:${String(sidB)}`)).toBeDefined();
  });

  it('ends the match when both slots are gone, and a live pair is untouched', async () => {
    const h = harness();
    await h.start();
    await h.core.sweep(h.ctx);
    expect((await matchOf(h, 'a')).live).toBe(true);
    await h.core.handleClose('a', h.ctx);
    await h.core.handleClose('b', h.ctx);
    h.clock.t += DISCONNECT_GRACE_MS;
    await h.core.sweep(h.ctx);
    const key = (await h.store.keys('match:'))[0] as string;
    expect((await getVal<MatchRec>(h, key))?.live).toBe(false);
    expect((await getVal<MatchRec>(h, key))?.gone).toEqual([1, 1]);
  });

  it('answers a waiting result as disagreed when the other slot is gone, and ends the match', async () => {
    const h = harness();
    const id = await h.start();
    await h.send('b', resultFrame(id));
    expect(h.last('b', 'resultAck').status).toBe(ResultStatus.waiting);
    await h.core.handleClose('a', h.ctx);
    h.clock.t += DISCONNECT_GRACE_MS;
    await h.core.sweep(h.ctx);
    expect(h.last('b', 'resultAck')).toMatchObject({ matchId: id, status: ResultStatus.disagreed });
    expect((await matchOf(h, 'b')).live).toBe(false);
  });

  it('does not resolve when the gone slot already submitted its result', async () => {
    const h = harness();
    const id = await h.start();
    await h.send('a', resultFrame(id));
    await h.core.handleClose('a', h.ctx);
    h.clock.t += DISCONNECT_GRACE_MS;
    await h.core.sweep(h.ctx);
    expect(h.count('b', 'resultAck')).toBe(0);
    expect((await matchOf(h, 'b')).live).toBe(true);
  });

  it('skips matches that are not live', async () => {
    const h = harness();
    await h.start();
    await h.core.handleClose('a', h.ctx);
    const key = `match:${(await connOf(h, 'b'))?.match as string}`;
    await h.store.put(key, { ...(await matchOf(h, 'b')), live: false });
    h.clock.t += DISCONNECT_GRACE_MS * 2;
    await h.core.sweep(h.ctx);
    expect(h.count('b', 'peerStatus')).toBe(1);
    expect((await matchOf(h, 'b')).gone).toEqual([0, 0]);
  });
});

describe('RelaySession hello', () => {
  it('welcomes with the protocol version, a fresh session, the batch hint and no chat cap', async () => {
    const h = harness();
    await h.hello('a');
    const w = h.last('a', 'welcome');
    expect(w).toMatchObject({
      ver: PROTOCOL_VERSION,
      resumed: 0,
      caps: 0,
      serverHint: MAX_INPUTS_PER_BATCH,
    });
    expect(w.sessionId).toBeGreaterThan(0);
    expect(await connOf(h, 'a')).toMatchObject({ sid: w.sessionId, sim: SIM, st: 'idle', restAt: -1 });
    expect(await getVal<SessRec>(h, `sess:${String(w.sessionId)}`)).toEqual({
      conn: 'a',
      match: null,
      slot: 0,
      idn: '',
    });
  });

  it('announces the chat capability only when the relay has chat on', async () => {
    const clock = { t: 5 };
    const sender = new LoopbackSender();
    const store = new InMemoryStore(() => clock.t);
    const core = new RelayCore(store, sender, { chat: true });
    const ctx: RelayCtx = { now: () => clock.t, randomInt: () => 3 };
    await core.handle('a', encodeText(encodeFrame(helloFrame())), ctx);
    const w = sender.framesFor('a').find((f) => f.t === 'welcome');
    expect(w).toMatchObject({ caps: CHAT_CAP_BIT });
  });

  it('stores the authenticated identity on the connection and its session', async () => {
    const h = harness();
    await sendWith(h, 'a', helloFrame(), { now: () => h.clock.t, randomInt: (n: number) => h.ctx.randomInt(n), identity: 'alice' });
    const rec = (await connOf(h, 'a')) as ConnRec;
    expect(rec.idn).toBe('alice');
    expect((await getVal<SessRec>(h, `sess:${String(rec.sid)}`))?.idn).toBe('alice');
  });

  it('draws another session id when the first is taken', async () => {
    const h = harness();
    await h.store.put('sess:1', { taken: true });
    const draws = [0, 4];
    await sendWith(h, 'a', helloFrame(), { now: () => h.clock.t, randomInt: () => draws.shift() ?? 9 });
    expect(h.last('a', 'welcome').sessionId).toBe(5);
    expect(await getVal(h, 'sess:1')).toEqual({ taken: true });
  });

  it('answers internal after 8 taken session ids and creates no connection record', async () => {
    const h = harness();
    await h.store.put('sess:1', { taken: true });
    await sendWith(h, 'a', helloFrame(), { now: () => h.clock.t, randomInt: () => 0 });
    expect(h.last('a', 'error').code).toBe(ErrorCode.internal);
    expect(await connOf(h, 'a')).toBeUndefined();
  });

  it('rejects a version mismatch with the supported version as detail, creating no session', async () => {
    const h = harness();
    await h.send('a', { t: 'hello', ver: PROTOCOL_VERSION + 1, simVersion: SIM, resumeSession: 0 });
    expect(h.last('a', 'error')).toMatchObject({
      code: ErrorCode.versionMismatch,
      detail: PROTOCOL_VERSION,
    });
    expect(await connOf(h, 'a')).toBeUndefined();
    expect(await h.store.keys('sess:')).toEqual([]);
  });
});

describe('RelaySession resume', () => {
  it('moves the slot to the new socket, updates the session record and re-sends match start', async () => {
    const h = harness();
    const id = await h.start();
    const sid = h.last('a', 'welcome').sessionId;
    await h.core.handleClose('a', h.ctx);
    await h.hello('a2', SIM, sid);
    const m = await matchOf(h, 'a2');
    expect(m.conns).toEqual(['a2', 'b']);
    expect(m.disc).toEqual([-1, -1]);
    expect(await getVal<SessRec>(h, `sess:${String(sid)}`)).toMatchObject({ conn: 'a2', match: m.matchId && (await connOf(h, 'a2'))?.match });
    expect(await connOf(h, 'a2')).toMatchObject({ st: 'match', slot: 0, sid, sim: SIM });
    expect(h.last('a2', 'welcome')).toMatchObject({ resumed: 1, sessionId: sid });
    expect(h.last('a2', 'matchStart')).toMatchObject({ matchId: id, slot: 0, seed: m.seed });
    expect(h.last('b', 'peerStatus').event).toBe(PeerStatusEvent.back);
  });

  it('resumes the second slot as slot 1 and keeps the peer as slot 0', async () => {
    const h = harness();
    const id = await h.start();
    const sid = h.last('b', 'welcome').sessionId;
    await h.core.handleClose('b', h.ctx);
    await h.hello('b2', SIM, sid);
    expect(await connOf(h, 'b2')).toMatchObject({ st: 'match', slot: 1 });
    expect(h.last('b2', 'matchStart')).toMatchObject({ matchId: id, slot: 1 });
    expect((await matchOf(h, 'b2')).conns).toEqual(['a', 'b2']);
    expect(h.last('a', 'peerStatus').event).toBe(PeerStatusEvent.back);
  });

  it('closes the old socket on a takeover and sends no back notice', async () => {
    const h = harness();
    await h.start();
    const sid = h.last('a', 'welcome').sessionId;
    h.sender.clear();
    await h.hello('a2', SIM, sid);
    expect(h.sender.closed).toEqual([{ conn: 'a', code: CLOSE_NORMAL }]);
    expect(await connOf(h, 'a')).toBeUndefined();
    expect(h.count('b', 'peerStatus')).toBe(0);
    expect(h.last('a2', 'welcome').resumed).toBe(1);
  });

  it('does not close the old socket when the slot was already down', async () => {
    const h = harness();
    await h.start();
    const sid = h.last('a', 'welcome').sessionId;
    await h.core.handleClose('a', h.ctx);
    h.sender.clear();
    await h.hello('a2', SIM, sid);
    expect(h.sender.closed).toEqual([]);
  });

  it('refuses a resume at exactly the grace, but accepts one a millisecond earlier', async () => {
    const h = harness();
    await h.start();
    const sidA = h.last('a', 'welcome').sessionId;
    const sidB = h.last('b', 'welcome').sessionId;
    await h.core.handleClose('a', h.ctx);
    await h.core.handleClose('b', h.ctx);
    h.clock.t += DISCONNECT_GRACE_MS - 1;
    await h.hello('a2', SIM, sidA);
    expect(h.last('a2', 'welcome').resumed).toBe(1);
    h.clock.t += 1;
    await h.hello('b2', SIM, sidB);
    expect(h.last('b2', 'welcome').resumed).toBe(0);
    expect(h.count('b2', 'matchStart')).toBe(0);
  });

  it('starts a fresh session for a session id that was never in a match', async () => {
    const h = harness();
    await h.hello('a');
    const sid = h.last('a', 'welcome').sessionId;
    await h.hello('a2', SIM, sid);
    const w = h.last('a2', 'welcome');
    expect(w.resumed).toBe(0);
    expect(w.sessionId).not.toBe(sid);
  });

  it('refuses a resume once the match is no longer live', async () => {
    const h = harness();
    await h.start();
    const sid = h.last('a', 'welcome').sessionId;
    await h.core.handleClose('a', h.ctx);
    const key = `match:${(await connOf(h, 'b'))?.match as string}`;
    await h.store.put(key, { ...(await matchOf(h, 'b')), live: false });
    await h.hello('a2', SIM, sid);
    expect(h.last('a2', 'welcome').resumed).toBe(0);
  });

  it('refuses a resume when the session id does not match the slot', async () => {
    const h = harness();
    await h.start();
    const sid = h.last('a', 'welcome').sessionId;
    await h.core.handleClose('a', h.ctx);
    const key = `match:${(await connOf(h, 'b'))?.match as string}`;
    await h.store.put(key, { ...(await matchOf(h, 'b')), sids: [sid + 1, 0] });
    await h.hello('a2', SIM, sid);
    expect(h.last('a2', 'welcome').resumed).toBe(0);
  });

  it('keeps the identity of the resumed session', async () => {
    const h = harness();
    const idCtx = (who: string): RelayCtx => ({ now: () => h.clock.t, randomInt: (n: number) => h.ctx.randomInt(n), identity: who });
    await sendWith(h, 'a', helloFrame(), idCtx('alice'));
    await sendWith(h, 'b', helloFrame(), idCtx('bob'));
    await sendWith(h, 'a', { t: 'queueJoin', mode: 0 }, idCtx('alice'));
    await sendWith(h, 'b', { t: 'queueJoin', mode: 0 }, idCtx('bob'));
    const sid = h.last('a', 'welcome').sessionId;
    await h.core.handleClose('a', idCtx('alice'));
    await sendWith(h, 'a2', helloFrame(sid), idCtx('alice'));
    expect(h.last('a2', 'welcome').resumed).toBe(1);
    expect((await connOf(h, 'a2'))?.idn).toBe('alice');
  });
});
