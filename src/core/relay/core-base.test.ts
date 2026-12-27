import { describe, expect, it } from 'vitest';
import { CLOSE_NORMAL, DEFAULT_BATCH_EVERY, DEFAULT_INPUT_DELAY, ErrorCode } from './constants';
import { RelayBase } from './core-base';
import { CONN_TTL_MS, KEEP, type ConnRec, type MatchRec, type RelayOptions } from './core-types';
import { LoopbackSender } from './loopback';
import { InMemoryStore } from './memory-store';
import type { RelayCtx, Sender } from './store';

class Probe extends RelayBase {
  mutateP = this.mutate.bind(this);
  claimP = this.claim.bind(this);
  putConnP = this.putConn.bind(this);
  getConnP = this.getConn.bind(this);
  matchForP = this.matchFor.bind(this);
  matchStartP = this.matchStart.bind(this);
  sendErrorP = this.sendError.bind(this);
  failP = this.fail.bind(this);
  txRawP = this.txRaw.bind(this);
  closeRawP = this.closeRaw.bind(this);
  sidOfP = this.sidOf.bind(this);
}

const ctx: RelayCtx = { now: () => 1000, randomInt: () => 0 };
const conn = (over: Partial<ConnRec> = {}): ConnRec => ({
  sid: 1,
  sim: 1,
  st: 'idle',
  room: null,
  match: null,
  slot: 0,
  qAt: 0,
  restAt: -1,
  idn: '',
  ...over,
});
const matchRec = (): MatchRec => ({
  matchId: 5,
  seed: 9,
  sim: 3,
  conns: ['a', 'b'],
  sids: [10, 20],
  disc: [-1, -1],
  gone: [0, 0],
  hashes: [],
  results: [null, null],
  live: true,
  endedMs: -1,
  offers: [0, 0],
  first: -1,
});
const make = (options: RelayOptions = {}, sender: Sender = new LoopbackSender()) => {
  const store = new InMemoryStore(() => 1000);
  return { store, sender, p: new Probe(store, sender, options) };
};

describe('RelayBase', () => {
  it('mutate writes a new key absent-only, then bumps the version on each edit', async () => {
    const { p, store } = make();
    const inc = (c: { n: number } | undefined): readonly [{ n: number }, undefined] => [
      { n: (c?.n ?? 0) + 1 },
      undefined,
    ];
    await p.mutateP<{ n: number }, undefined>('k', undefined, inc);
    await p.mutateP<{ n: number }, undefined>('k', undefined, inc);
    expect(await store.get('k')).toEqual({ value: { n: 2 }, version: 2 });
  });

  it('mutate with KEEP writes nothing, undefined deletes, and the result is returned', async () => {
    const { p, store } = make();
    await store.put('k', { n: 1 });
    expect(await p.mutateP('k', undefined, () => [KEEP, 'kept'])).toBe('kept');
    expect((await store.get('k'))?.version).toBe(1);
    expect(await p.mutateP('k', undefined, () => [undefined, 'gone'])).toBe('gone');
    expect(await store.get('k')).toBeUndefined();
  });

  it('mutate retries when a competing write wins the race', async () => {
    const { p, store } = make();
    await store.put('k', 0);
    let calls = 0;
    const r = await p.mutateP<number, number>('k', undefined, (c) => {
      calls++;
      if (calls === 1) void store.put('k', 100);
      return [(c ?? 0) + 1, calls];
    });
    expect(r).toBe(2);
    expect((await store.get('k'))?.value).toBe(101);
  });

  it('mutate throws store contention after 8 failed attempts, or returns the forced result', async () => {
    const store = new InMemoryStore(() => 0);
    store.put = () => Promise.resolve(false);
    const p = new Probe(store, new LoopbackSender());
    let n = 0;
    await expect(
      p.mutateP('x', undefined, () => {
        n++;
        return [1, 0];
      }),
    ).rejects.toThrow('store contention');
    expect(n).toBe(8);
    expect(await p.mutateP('x', undefined, () => [1, 'forced'], true)).toBe('forced');
  });

  it('mutate edits a copy: discarding the edit with KEEP leaves the stored value intact', async () => {
    const { p, store } = make();
    await store.put('k', { a: 1 });
    await p.mutateP<{ a: number }, undefined>('k', undefined, (c) => {
      if (c) c.a = 99;
      return [KEEP, undefined];
    });
    expect((await store.get('k'))?.value).toEqual({ a: 1 });
  });

  it('claim edits only when expect holds and returns the PRE-edit record', async () => {
    const { p } = make();
    await p.putConnP('c', conn({ st: 'queued' }), ctx);
    const no = await p.claimP(
      'c',
      ctx,
      (r) => r.st === 'idle',
      (r) => {
        r.st = 'room';
      },
    );
    expect(no).toBeUndefined();
    expect((await p.getConnP('c'))?.st).toBe('queued');
    const prev = await p.claimP(
      'c',
      ctx,
      (r) => r.st === 'queued',
      (r) => {
        r.st = 'match';
      },
    );
    expect(prev?.st).toBe('queued');
    expect((await p.getConnP('c'))?.st).toBe('match');
    expect(
      await p.claimP(
        'missing',
        ctx,
        () => true,
        () => undefined,
      ),
    ).toBeUndefined();
  });

  it('putConn absentOnly refuses to overwrite; the record expires CONN_TTL_MS after now', async () => {
    let t = 1000;
    const store = new InMemoryStore(() => t);
    const p = new Probe(store, new LoopbackSender());
    expect(await p.putConnP('c', conn(), ctx, true)).toBe(true);
    expect(await p.putConnP('c', conn({ st: 'queued' }), ctx, true)).toBe(false);
    expect((await p.getConnP('c'))?.st).toBe('idle');
    t = 1000 + CONN_TTL_MS - 1;
    expect(await p.getConnP('c')).toBeDefined();
    t = 1000 + CONN_TTL_MS;
    expect(await p.getConnP('c')).toBeUndefined();
  });

  it('matchFor requires match state, a match id and that this conn owns the slot', async () => {
    const { p, store } = make();
    await store.put('match:5', matchRec() as never);
    expect(await p.matchForP('a', conn({ st: 'match', match: '5', slot: 0 }))).toBeDefined();
    expect(await p.matchForP('a', conn({ st: 'match', match: '5', slot: 1 }))).toBeUndefined();
    expect(await p.matchForP('b', conn({ st: 'match', match: '5', slot: 1 }))).toBeDefined();
    expect(await p.matchForP('a', conn({ st: 'queued', match: '5', slot: 0 }))).toBeUndefined();
    expect(await p.matchForP('a', conn({ st: 'match', match: null }))).toBeUndefined();
    expect(await p.matchForP('a', conn({ st: 'match', match: '404' }))).toBeUndefined();
  });

  it('sidOf reads the slot session id, 0 for a missing match', async () => {
    const { p, store } = make();
    await store.put('match:5', matchRec() as never);
    expect(await p.sidOfP('match:5', 1)).toBe(20);
    expect(await p.sidOfP('match:6', 0)).toBe(0);
  });

  it('matchStart uses defaults and honours option overrides', () => {
    expect(make().p.matchStartP(matchRec(), 1)).toEqual({
      t: 'matchStart',
      matchId: 5,
      slot: 1,
      seed: 9,
      inputDelay: DEFAULT_INPUT_DELAY,
      simVersion: 3,
      batchEvery: DEFAULT_BATCH_EVERY,
    });
    const f = make({ inputDelay: 4, batchEvery: 3 }).p.matchStartP(matchRec(), 0);
    expect(f).toMatchObject({ inputDelay: 4, batchEvery: 3, slot: 0 });
  });

  it('sendError encodes an error frame; fail closes with 4000+code only when asked', async () => {
    const { p, sender } = make();
    const lb = sender as LoopbackSender;
    await p.sendErrorP('c', ErrorCode.busy, 5, 2);
    expect(lb.framesFor('c')).toEqual([
      { t: 'error', code: ErrorCode.busy, retryAfterSec: 5, detail: 2 },
    ]);
    await p.failP('c', ErrorCode.noRoom, false);
    expect(lb.closed).toEqual([]);
    await p.failP('c', ErrorCode.noRoom, true);
    expect(lb.closed).toEqual([{ conn: 'c', code: 4006 }]);
    await p.closeRawP('c', CLOSE_NORMAL);
    expect(lb.closed[1]).toEqual({ conn: 'c', code: 1000 });
  });

  it('swallows sender failures (sync throw and rejection) so a gone peer cannot break the relay', async () => {
    const bad: Sender = {
      send: () => {
        throw new Error('gone');
      },
      close: () => Promise.reject(new Error('closed')),
    };
    const { p } = make({}, bad);
    await expect(p.txRawP('c', 'x')).resolves.toBeUndefined();
    await expect(p.failP('c', ErrorCode.internal, true)).resolves.toBeUndefined();
    await expect(p.closeRawP('c', 1000)).resolves.toBeUndefined();
  });
});
