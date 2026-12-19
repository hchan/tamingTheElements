import { describe, expect, it } from 'vitest';
import { encodeFrame, type Frame } from './codec';
import { encodeText } from './text-codec';
import { ErrorCode, MATCH_RECORD_TTL_MS, PROTOCOL_VERSION, RoomPeerEvent } from './constants';
import { harness, SIM } from './core-harness';
import type { ConnRec, MatchRec, QueueRec, RoomRec } from './core-types';
import type { RelayCtx } from './store';

type H = ReturnType<typeof harness>;
const getVal = async <T>(h: H, key: string): Promise<T | undefined> =>
  (await h.store.get(key))?.value as unknown as T | undefined;
const connOf = (h: H, c: string): Promise<ConnRec | undefined> => getVal<ConnRec>(h, `conn:${c}`);
const sendWith = (h: H, conn: string, f: Frame, ctx: RelayCtx): Promise<void> =>
  h.core.handle(conn, encodeText(encodeFrame(f)), ctx);
const putRaw = (h: H, key: string, v: unknown): Promise<boolean> => h.store.put(key, v as never);

describe('RelayPairing idle recovery', () => {
  it('lets a host whose room record vanished queue again', async () => {
    const h = harness();
    await h.hello('a');
    await h.send('a', { t: 'roomCreate' });
    const { code } = h.last('a', 'roomCreated');
    await h.store.delete(`room:${code}`);
    await h.send('a', { t: 'queueJoin', mode: 0 });
    expect(h.count('a', 'error')).toBe(0);
    expect(h.last('a', 'queueState')).toMatchObject({ waitingSec: 0 });
    expect(await connOf(h, 'a')).toMatchObject({ st: 'queued', room: null });
  });

  it('keeps a host with a live room busy', async () => {
    const h = harness();
    await h.hello('a');
    await h.send('a', { t: 'roomCreate' });
    await h.send('a', { t: 'queueJoin', mode: 0 });
    expect(h.last('a', 'error').code).toBe(ErrorCode.busy);
    expect((await connOf(h, 'a'))?.st).toBe('room');
  });

  it('treats a room owned by another host as stale for this connection', async () => {
    const h = harness();
    await h.hello('a');
    await h.send('a', { t: 'roomCreate' });
    const { code } = h.last('a', 'roomCreated');
    await putRaw(h, `room:${code}`, { host: 'other', sim: SIM, guest: null, exp: 1 << 30 });
    await h.send('a', { t: 'roomCreate' });
    expect(h.count('a', 'roomCreated')).toBe(2);
  });

  it('frees a player whose match is no longer live, so the same socket plays again', async () => {
    const h = harness();
    await h.start();
    const mkey = `match:${(await connOf(h, 'a'))?.match as string}`;
    const m = (await getVal<MatchRec>(h, mkey)) as MatchRec;
    await putRaw(h, mkey, { ...m, live: false });
    await h.send('a', { t: 'queueJoin', mode: 0 });
    expect(h.count('a', 'error')).toBe(0);
    expect(await connOf(h, 'a')).toMatchObject({ st: 'queued', match: null, room: null });
  });

  it('keeps a player in a live match busy, but frees one whose peer is gone for good', async () => {
    const h = harness();
    await h.start();
    await h.send('a', { t: 'queueJoin', mode: 0 });
    expect(h.last('a', 'error').code).toBe(ErrorCode.busy);
    const mkey = `match:${(await connOf(h, 'a'))?.match as string}`;
    const m = (await getVal<MatchRec>(h, mkey)) as MatchRec;
    await putRaw(h, mkey, { ...m, gone: [0, 1] });
    await h.send('a', { t: 'roomCreate' });
    expect(h.count('a', 'roomCreated')).toBe(1);
  });

  it('frees a player whose match record expired from the store', async () => {
    const h = harness();
    await h.start();
    await h.store.delete(`match:${(await connOf(h, 'a'))?.match as string}`);
    await h.send('a', { t: 'queueJoin', mode: 0 });
    expect((await connOf(h, 'a'))?.st).toBe('queued');
  });

  it('frees a player whose slot in the match is held by another connection', async () => {
    const h = harness();
    await h.start();
    const mkey = `match:${(await connOf(h, 'a'))?.match as string}`;
    const m = (await getVal<MatchRec>(h, mkey)) as MatchRec;
    await putRaw(h, mkey, { ...m, conns: ['a2', 'b'] });
    await h.send('a', { t: 'queueJoin', mode: 0 });
    expect((await connOf(h, 'a'))?.st).toBe('queued');
  });
});

describe('RelayPairing queue', () => {
  it('sets st=queued with the join time and lists the waiter with its sim', async () => {
    const h = harness();
    await h.hello('a');
    h.clock.t += 5;
    await h.send('a', { t: 'queueJoin', mode: 0 });
    expect(await connOf(h, 'a')).toMatchObject({ st: 'queued', qAt: h.clock.t });
    expect((await getVal<QueueRec>(h, 'queue'))?.w).toEqual([['a', SIM, h.clock.t]]);
  });

  it('pairs the waiter as slot 0 and the joiner as slot 1, empties the queue, leaves others idle', async () => {
    const h = harness();
    for (const c of ['a', 'b', 'c']) await h.hello(c);
    await h.send('a', { t: 'queueJoin', mode: 0 });
    await h.send('b', { t: 'queueJoin', mode: 0 });
    expect(h.last('a', 'matchStart').slot).toBe(0);
    expect(h.last('b', 'matchStart').slot).toBe(1);
    expect((await getVal<QueueRec>(h, 'queue'))?.w).toEqual([]);
    expect((await connOf(h, 'c'))?.st).toBe('idle');
  });

  it('skips a different sim version ahead in the queue and pairs the same version', async () => {
    const h = harness();
    await h.hello('a', 1);
    await h.hello('b', 2);
    await h.hello('c', 2);
    for (const c of ['a', 'b', 'c']) await h.send(c, { t: 'queueJoin', mode: 0 });
    expect(h.count('a', 'matchStart')).toBe(0);
    expect(h.last('b', 'matchStart').simVersion).toBe(2);
    expect((await getVal<QueueRec>(h, 'queue'))?.w.map((e) => e[0])).toEqual(['a']);
  });

  it('drops a stale queue entry whose connection is not queued, then queues the joiner', async () => {
    const h = harness();
    for (const c of ['a', 'b', 'c']) await h.hello(c);
    await putRaw(h, 'queue', { w: [['a', SIM, 1]] }); // a is idle: stale
    await h.send('b', { t: 'queueJoin', mode: 0 });
    expect(h.count('a', 'matchStart')).toBe(0);
    expect(h.count('b', 'matchStart')).toBe(0);
    expect(h.count('b', 'error')).toBe(0);
    expect((await connOf(h, 'b'))?.st).toBe('queued');
    expect((await getVal<QueueRec>(h, 'queue'))?.w.map((e) => e[0])).toEqual(['b']);
    await h.send('c', { t: 'queueJoin', mode: 0 });
    expect(h.last('b', 'matchStart').slot).toBe(0);
    expect(h.last('c', 'matchStart').slot).toBe(1);
  });

  it('leaving when not queued is a no-op; leaving when queued removes the entry', async () => {
    const h = harness();
    await h.hello('a');
    await h.send('a', { t: 'queueLeave' });
    expect((await connOf(h, 'a'))?.st).toBe('idle');
    await h.send('a', { t: 'queueJoin', mode: 0 });
    await h.send('a', { t: 'queueLeave' });
    expect((await connOf(h, 'a'))?.st).toBe('idle');
    expect((await getVal<QueueRec>(h, 'queue'))?.w).toEqual([]);
  });

  it('does not touch the queue or the state when a room host sends queueLeave', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b');
    await h.send('b', { t: 'queueJoin', mode: 0 });
    await h.send('a', { t: 'roomCreate' });
    await h.send('a', { t: 'queueLeave' });
    expect((await connOf(h, 'a'))?.st).toBe('room');
    expect((await getVal<QueueRec>(h, 'queue'))?.w.map((e) => e[0])).toEqual(['b']);
  });

  it('answers internal after 8 stale partners in a row', async () => {
    const h = harness();
    await h.hello('me');
    await putRaw(h, 'queue', {
      w: Array.from({ length: 8 }, (_, i) => [`s${String(i)}`, SIM, 1]),
    });
    await h.send('me', { t: 'queueJoin', mode: 0 });
    expect(h.last('me', 'error').code).toBe(ErrorCode.internal);
  });
});

describe('RelayPairing rooms', () => {
  it('stores host, sim and an expiry one TTL ahead, and moves the host into the room', async () => {
    const h = harness();
    await h.hello('a');
    await h.send('a', { t: 'roomCreate' });
    const { code } = h.last('a', 'roomCreated');
    expect(await getVal<RoomRec>(h, `room:${code}`)).toEqual({
      host: 'a',
      sim: SIM,
      guest: null,
      exp: h.clock.t + 600_000,
    });
    expect(await connOf(h, 'a')).toMatchObject({ st: 'room', room: code });
  });

  it('gives two hosts different codes', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b');
    await h.send('a', { t: 'roomCreate' });
    await h.send('b', { t: 'roomCreate' });
    expect(h.last('b', 'roomCreated').code).not.toBe(h.last('a', 'roomCreated').code);
    expect(await h.store.keys('room:')).toHaveLength(2);
  });

  it('answers internal when every drawn code is taken, and leaves the host idle', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b');
    const fixed: RelayCtx = { now: () => h.clock.t, randomInt: () => 0 };
    await sendWith(h, 'b', { t: 'roomCreate' }, fixed);
    expect(h.count('b', 'roomCreated')).toBe(1);
    await sendWith(h, 'a', { t: 'roomCreate' }, fixed);
    expect(h.last('a', 'error').code).toBe(ErrorCode.internal);
    expect((await connOf(h, 'a'))?.st).toBe('idle');
    expect(await h.store.keys('room:')).toHaveLength(1);
  });

  it('removes the new room and answers busy when the host stopped being idle meanwhile', async () => {
    const h = harness();
    await h.hello('a');
    const realPut = h.store.put.bind(h.store);
    let raced = false;
    h.store.put = async (key, value, opt) => {
      const ok = await realPut(key, value, opt);
      if (!raced && key.startsWith('room:')) {
        raced = true;
        const c = (await connOf(h, 'a')) as ConnRec;
        await realPut('conn:a', { ...c, st: 'queued' });
      }
      return ok;
    };
    await h.send('a', { t: 'roomCreate' });
    expect(h.last('a', 'error').code).toBe(ErrorCode.busy);
    expect(await h.store.keys('room:')).toEqual([]);
  });

  it('answers noRoom for a malformed code and full for an occupied room', async () => {
    const h = harness();
    for (const c of ['a', 'b', 'c']) await h.hello(c);
    await h.send('b', { t: 'roomJoin', code: 'OOOOOO' });
    expect(h.last('b', 'error').code).toBe(ErrorCode.noRoom);
    await h.send('a', { t: 'roomCreate' });
    const { code } = h.last('a', 'roomCreated');
    const room = (await getVal<RoomRec>(h, `room:${code}`)) as RoomRec;
    await putRaw(h, `room:${code}`, { ...room, guest: 'someone' });
    await h.send('c', { t: 'roomJoin', code });
    expect(h.last('c', 'error').code).toBe(ErrorCode.full);
    expect((await connOf(h, 'c'))?.st).toBe('idle');
  });

  it('refuses a busy joiner without touching the room', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b');
    await h.send('a', { t: 'roomCreate' });
    const { code } = h.last('a', 'roomCreated');
    await h.send('b', { t: 'queueJoin', mode: 0 });
    await h.send('b', { t: 'roomJoin', code });
    expect(h.last('b', 'error').code).toBe(ErrorCode.busy);
    expect((await getVal<RoomRec>(h, `room:${code}`))?.guest).toBeNull();
  });

  it('starts the match, spends the room, tells the host, and shares one seed', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b');
    await h.send('a', { t: 'roomCreate' });
    const { code } = h.last('a', 'roomCreated');
    await h.send('b', { t: 'roomJoin', code });
    expect(await getVal(h, `room:${code}`)).toBeUndefined();
    expect(h.last('a', 'roomPeer').event).toBe(RoomPeerEvent.joined);
    expect(h.last('a', 'matchStart').slot).toBe(0);
    expect(h.last('b', 'matchStart').slot).toBe(1);
    expect(h.last('a', 'matchStart').seed).toBe(h.last('b', 'matchStart').seed);
    expect(await connOf(h, 'a')).toMatchObject({ st: 'match', room: null });
  });

  it('answers noRoom and frees the guest slot when the host connection vanished', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b');
    await h.send('a', { t: 'roomCreate' });
    const { code } = h.last('a', 'roomCreated');
    await h.store.delete('conn:a');
    await h.send('b', { t: 'roomJoin', code });
    expect(h.last('b', 'error').code).toBe(ErrorCode.noRoom);
    expect((await getVal<RoomRec>(h, `room:${code}`))?.guest).toBeNull();
    expect((await connOf(h, 'b'))?.st).toBe('idle');
    expect(h.count('b', 'matchStart')).toBe(0);
  });

  it('answers noRoom and keeps the room open when the host left the room state', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b');
    await h.send('a', { t: 'roomCreate' });
    const { code } = h.last('a', 'roomCreated');
    const c = (await connOf(h, 'a')) as ConnRec;
    await putRaw(h, 'conn:a', { ...c, st: 'queued', room: null });
    await h.send('b', { t: 'roomJoin', code });
    expect(h.last('b', 'error').code).toBe(ErrorCode.noRoom);
    expect(await getVal(h, `room:${code}`)).toBeDefined();
    expect((await getVal<RoomRec>(h, `room:${code}`))?.guest).toBeNull();
  });
});

describe('RelayPairing commitMatch', () => {
  it('records conns, sids and a live match, and indexes both sessions', async () => {
    const h = harness();
    await h.start();
    const a = (await connOf(h, 'a')) as ConnRec;
    const b = (await connOf(h, 'b')) as ConnRec;
    expect(a).toMatchObject({ st: 'match', slot: 0, room: null });
    expect(b).toMatchObject({ st: 'match', slot: 1, room: null });
    expect(a.match).toBe(b.match);
    expect(await getVal<MatchRec>(h, `match:${a.match as string}`)).toMatchObject({
      conns: ['a', 'b'],
      sids: [a.sid, b.sid],
      disc: [-1, -1],
      gone: [0, 0],
      results: [null, null],
      live: true,
      sim: SIM,
    });
    expect(await getVal(h, `sess:${String(a.sid)}`)).toMatchObject({ conn: 'a', match: a.match, slot: 0 });
    expect(await getVal(h, `sess:${String(b.sid)}`)).toMatchObject({ conn: 'b', match: a.match, slot: 1 });
  });

  it('carries the authenticated identity into the session records', async () => {
    const h = harness();
    const idCtx = (who: string): RelayCtx => ({
      now: () => h.clock.t,
      randomInt: (n: number) => h.ctx.randomInt(n),
      identity: who,
    });
    const hello = (c: string, who: string): Promise<void> =>
      sendWith(h, c, { t: 'hello', ver: PROTOCOL_VERSION, simVersion: SIM, resumeSession: 0 }, idCtx(who));
    await hello('a', 'alice');
    await hello('b', 'bob');
    await sendWith(h, 'a', { t: 'queueJoin', mode: 0 }, idCtx('alice'));
    await sendWith(h, 'b', { t: 'queueJoin', mode: 0 }, idCtx('bob'));
    const a = (await connOf(h, 'a')) as ConnRec;
    const b = (await connOf(h, 'b')) as ConnRec;
    expect(await getVal(h, `sess:${String(a.sid)}`)).toMatchObject({ idn: 'alice' });
    expect(await getVal(h, `sess:${String(b.sid)}`)).toMatchObject({ idn: 'bob' });
  });

  it('takes the seed from the first random draw and the match id from the counter', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b');
    await h.send('a', { t: 'queueJoin', mode: 0 });
    await sendWith(h, 'b', { t: 'queueJoin', mode: 0 }, { now: () => h.clock.t, randomInt: () => 4242 });
    expect(h.last('a', 'matchStart')).toMatchObject({ matchId: 1, seed: 4242 });
    expect(await getVal(h, 'matchctr')).toBe(1);
  });

  it('draws a new match key when the first is already taken', async () => {
    const h = harness();
    await h.hello('a');
    await h.hello('b');
    await h.send('a', { t: 'queueJoin', mode: 0 });
    await putRaw(h, 'match:11', { taken: true });
    const draws = [5, 1, 1, 2, 2]; // seed, then two id halves per attempt
    await sendWith(h, 'b', { t: 'queueJoin', mode: 0 }, { now: () => h.clock.t, randomInt: () => draws.shift() ?? 0 });
    expect((await connOf(h, 'b'))?.match).toBe('22');
    expect(await getVal(h, 'match:11')).toEqual({ taken: true });
    expect(h.count('b', 'matchStart')).toBe(1);
  });

  it('expires the match record after the record TTL', async () => {
    const h = harness();
    await h.start();
    const key = `match:${(await connOf(h, 'a'))?.match as string}`;
    h.clock.t += MATCH_RECORD_TTL_MS - 1;
    expect(await getVal(h, key)).toBeDefined();
    h.clock.t += 2;
    expect(await getVal(h, key)).toBeUndefined();
  });

  it('emits exactly one match-start event carrying the match id', async () => {
    const h = harness();
    await h.start();
    const rec = await connOf(h, 'a');
    expect(h.events.filter((e) => e.kind === 'match-start')).toEqual([
      { kind: 'match-start', match: rec?.match },
    ]);
  });
});
