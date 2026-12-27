import { describe, expect, it } from 'vitest';
import { decodeFrame, encodeFrame, type Frame } from './codec';
import { ErrorCode, FrameType, PROTOCOL_VERSION } from './constants';
import { RelayCore } from './core';
import { LOBBY_FRESH_MS, LOBBY_MAX_ROWS, LOBBY_NAME_DETAIL, LOBBY_SEEN_REFRESH_MS, MAX_PUBLIC_ROOMS } from './lobby-rules';
import { LoopbackSender } from './loopback';
import { InMemoryStore } from './memory-store';
import type { Json, PutOptions, RelayCtx, Store, StoreItem } from './store';
import { encodeText } from './text-codec';

const SIM = 7;
const name = (s: string): Uint8Array => Uint8Array.from(s, (c) => c.charCodeAt(0));

/** An InMemoryStore with no `list`, as a minimal backend would be. */
class NoListStore implements Store {
  private readonly inner: InMemoryStore;
  constructor(now: () => number) {
    this.inner = new InMemoryStore(now);
  }
  get(k: string): Promise<StoreItem | undefined> {
    return this.inner.get(k);
  }
  put(k: string, v: Json, o?: PutOptions): Promise<boolean> {
    return this.inner.put(k, v, o);
  }
  delete(k: string): Promise<void> {
    return this.inner.delete(k);
  }
  keys(p: string): Promise<readonly string[]> {
    return this.inner.keys(p);
  }
}

function harness(opts: { lobby?: boolean; noList?: boolean } = {}) {
  const clock = { t: 1_000_000 };
  let x = 99;
  const randomInt = (n: number): number => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return (x >>> 8) % n;
  };
  const store: Store = opts.noList === true ? new NoListStore(() => clock.t) : new InMemoryStore(() => clock.t);
  const sender = new LoopbackSender();
  const core = new RelayCore(store, sender, { lobby: opts.lobby ?? true });
  const ctx: RelayCtx = { now: () => clock.t, randomInt };
  const send = (conn: string, f: Frame): Promise<void> => core.handle(conn, encodeText(encodeFrame(f)), ctx);
  const hello = (conn: string, sim = SIM): Promise<void> =>
    send(conn, { t: 'hello', ver: PROTOCOL_VERSION, simVersion: sim, resumeSession: 0 });
  const frames = <K extends Frame['t']>(conn: string, t: K): Extract<Frame, { t: K }>[] =>
    sender.framesFor(conn).filter((f) => f.t === t) as Extract<Frame, { t: K }>[];
  const last = <K extends Frame['t']>(conn: string, t: K): Extract<Frame, { t: K }> => frames(conn, t).slice(-1)[0] as Extract<Frame, { t: K }>;
  const open = async (conn: string, n = 'Room', flags = 0, sim = SIM): Promise<string> => {
    await hello(conn, sim);
    await send(conn, { t: 'roomOpen', element: 1, flags, pingHint: 2, name: name(n) });
    return last(conn, 'roomCreated').code;
  };
  const list = async (conn: string, flags = 0) => {
    await send(conn, { t: 'lobbyList', filter: 0, flags });
    return last(conn, 'lobbyRows').rows;
  };
  const rowOf = async (code: string) => (await store.get(`lobby:${code}`));
  return { clock, store, sender, core, ctx, send, hello, frames, last, open, list, rowOf };
}

const closedOf = (h: { sender: LoopbackSender }, conn: string): number | undefined => h.sender.closed.find((c) => c.conn === conn)?.code;

describe('lobby codec', () => {
  it('round-trips the four frames and the 542-byte maximum', () => {
    const rows = Array.from({ length: LOBBY_MAX_ROWS }, (_, i) => ({ code: 'ABC234', element: i, pingHint: 1, ageSec: i, name: name('0123456789abcdef') }));
    const big = encodeFrame({ t: 'lobbyRows', rows });
    expect(big.length).toBe(542);
    expect(decodeFrame(big, 's2c')).toEqual({ ok: true, frame: { t: 'lobbyRows', rows } });
    for (const f of [
      { t: 'lobbyList', filter: 0, flags: 0xffff },
      { t: 'roomOpen', element: 3, flags: 9, pingHint: 4, name: name('x') },
      { t: 'roomLeave' },
    ] as Frame[]) {
      expect(decodeFrame(encodeFrame(f), 'c2s')).toEqual({ ok: true, frame: f });
    }
  });
  it('rejects wrong lengths, a nameLen outside 1 to 16 and the wrong direction', () => {
    const bad = (b: number[], dir: 'c2s' | 's2c'): unknown => {
      const d = decodeFrame(Uint8Array.from(b), dir);
      return d.ok ? 'ok' : d.code;
    };
    expect(bad([0x24, 0, 0], 'c2s')).toBe(ErrorCode.badFrame);
    expect(bad([0x27, 0], 'c2s')).toBe(ErrorCode.tooBig);
    expect(bad([0x26, 1, 0, 0, 0, 1, 0x41, 0x41], 'c2s')).toBe(ErrorCode.badFrame);
    expect(bad([0x26, 1, 0, 0, 0, 3, ...new Array<number>(300).fill(0x41)], 'c2s')).toBe(ErrorCode.badFrame);
    expect(bad([0x26, 1, 0, 0, 0, 0], 'c2s')).toBe(ErrorCode.badFrame);
    expect(bad([0x26, 1, 0, 0, 0, 17, ...new Array<number>(17).fill(65)], 'c2s')).toBe(ErrorCode.badFrame);
    expect(bad([0x26, 1, 0, 0, 0, 2, 65], 'c2s')).toBe(ErrorCode.badFrame);
    expect(bad([0x25, 21], 's2c')).toBe(ErrorCode.badFrame);
    expect(bad([0x25, 1, 65, 66, 67, 68, 69, 70, 0, 0, 0, 0, 1], 's2c')).toBe(ErrorCode.badFrame);
    expect(bad([0x25, 0, 0], 's2c')).toBe(ErrorCode.badFrame);
    expect(bad([0x25, 0], 'c2s')).toBe(ErrorCode.badFrame);
    expect(bad([0x24, 0, 0, 0], 's2c')).toBe(ErrorCode.badFrame);
    expect(FrameType.lobbyList).toBe(0x24);
    expect(() => encodeFrame({ t: 'roomOpen', element: 0, flags: 0, pingHint: 0, name: new Uint8Array(0) })).toThrow(RangeError);
  });
});

describe('lobby relay', () => {
  it('advertises caps bit 1 only when the option is on, and is bad-frame closed 4001 when off', async () => {
    const on = harness();
    await on.hello('a');
    expect(on.last('a', 'welcome').caps).toBe(2);
    const off = harness({ lobby: false });
    await off.hello('a');
    expect(off.last('a', 'welcome').caps).toBe(0);
    for (const [i, f] of ([{ t: 'lobbyList', filter: 0, flags: 0 }, { t: 'roomOpen', element: 0, flags: 0, pingHint: 0, name: name('A') }, { t: 'roomLeave' }] as Frame[]).entries()) {
      const c = `c${String(i)}`;
      await off.hello(c);
      await off.send(c, f);
      expect(off.last(c, 'error').code).toBe(ErrorCode.badFrame);
      expect(closedOf(off, c)).toBe(4001);
    }
  });

  it('writes the row, lists it newest first for the same sim and flags, and carries its age', async () => {
    const h = harness();
    const a = await h.open('a', 'First', 3);
    h.clock.t += 5000;
    const b = await h.open('b', 'Second', 3);
    await h.open('c', 'Other flags', 4);
    await h.open('d', 'Other sim', 3, SIM + 1);
    expect((await h.rowOf(a))?.value).toMatchObject({ simVersion: SIM, flags: 3, element: 1, pingHint: 2, openedMs: 1_000_000, seenMs: 1_000_000 });
    await h.hello('g');
    h.clock.t += 2000;
    const rows = await h.list('g', 3);
    expect(rows.map((r) => r.code)).toEqual([b, a]);
    expect(rows.map((r) => r.ageSec)).toEqual([2, 7]);
    expect(Array.from(rows[0]?.name ?? [])).toEqual(Array.from(name('Second')));
  });

  it('lists at most 20 rows, newest first, and caps public rooms at 200 with full-house', async () => {
    const h = harness();
    const codes: string[] = [];
    for (let i = 0; i < MAX_PUBLIC_ROOMS; i++) {
      codes.push(await h.open(`h${String(i)}`, `r${String(i)}`));
      h.clock.t += 10;
    }
    await h.hello('over');
    await h.send('over', { t: 'roomOpen', element: 0, flags: 0, pingHint: 0, name: name('x') });
    expect(h.last('over', 'error')).toMatchObject({ code: ErrorCode.fullHouse });
    expect(closedOf(h, 'over')).toBeUndefined();
    await h.hello('g');
    const rows = await h.list('g');
    expect(rows).toHaveLength(LOBBY_MAX_ROWS);
    expect(rows[0]?.code).toBe(codes[MAX_PUBLIC_ROOMS - 1]);
  });

  it('hides a row after 90 s without a host frame, and a host frame refreshes it at most every 30 s by compare-and-set', async () => {
    const h = harness();
    const code = await h.open('a', 'Quiet');
    await h.hello('g');
    h.clock.t += LOBBY_SEEN_REFRESH_MS - 1;
    await h.send('a', { t: 'ping', nonce: 1 });
    const v1 = (await h.rowOf(code))?.version;
    expect((await h.rowOf(code))?.value).toMatchObject({ seenMs: 1_000_000 });
    h.clock.t += 1;
    await h.send('a', { t: 'ping', nonce: 2 });
    expect((await h.rowOf(code))?.value).toMatchObject({ seenMs: 1_000_000 + LOBBY_SEEN_REFRESH_MS });
    expect((await h.rowOf(code))?.version).toBe((v1 ?? 0) + 1);
    h.clock.t += LOBBY_FRESH_MS;
    expect(await h.list('g')).toHaveLength(0);
    await h.send('a', { t: 'ping', nonce: 3 });
    expect(await h.list('g')).toHaveLength(1);
  });

  it('never re-creates a row deleted between the refresh read and its write', async () => {
    const h = harness();
    const code = await h.open('a');
    const inner = h.store;
    const racing: Store = {
      get: async (k) => {
        const item = await inner.get(k);
        if (k === `lobby:${code}`) await inner.delete(k);
        return item;
      },
      put: (k, v, o) => inner.put(k, v, o),
      delete: (k) => inner.delete(k),
      keys: (p) => inner.keys(p),
    };
    const racer = new RelayCore(racing, h.sender, { lobby: true });
    h.clock.t += LOBBY_SEEN_REFRESH_MS + 1;
    await racer.handle('a', encodeText(encodeFrame({ t: 'ping', nonce: 1 })), h.ctx);
    expect(await h.rowOf(code)).toBeUndefined();
  });

  it('a host leaving after its room record expired gets no-room', async () => {
    const h = harness();
    const code = await h.open('a');
    await h.store.delete(`room:${code}`);
    await h.send('a', { t: 'roomLeave' });
    expect(h.last('a', 'error').code).toBe(ErrorCode.noRoom);
  });

  it('deletes the row on join (both get MATCH_START), leave and close; a private room never has one', async () => {
    const h = harness();
    const a = await h.open('a');
    await h.hello('g');
    await h.send('g', { t: 'roomJoin', code: a });
    expect(h.frames('a', 'matchStart')).toHaveLength(1);
    expect(h.frames('g', 'matchStart')).toHaveLength(1);
    expect(await h.rowOf(a)).toBeUndefined();

    const b = await h.open('b');
    await h.send('b', { t: 'roomLeave' });
    expect(await h.rowOf(b)).toBeUndefined();
    expect(await h.store.get(`room:${b}`)).toBeUndefined();
    await h.send('b', { t: 'roomOpen', element: 0, flags: 0, pingHint: 0, name: name('again') });
    expect(h.frames('b', 'roomCreated')).toHaveLength(2);

    const c = await h.open('c');
    await h.core.handleClose('c', h.ctx);
    expect(await h.rowOf(c)).toBeUndefined();

    await h.hello('p');
    await h.send('p', { t: 'roomCreate' });
    expect(await h.list('g')).toHaveLength(1); // only b's second room
  });

  it('answers ROOM_LEAVE from a connection with no open room as a non-closing no-room', async () => {
    const h = harness();
    await h.hello('g');
    await h.send('g', { t: 'roomLeave' });
    expect(h.last('g', 'error').code).toBe(ErrorCode.noRoom);
    expect(closedOf(h, 'g')).toBeUndefined();
  });

  it('one room per connection: a second open, create or join is busy', async () => {
    const h = harness();
    const code = await h.open('a');
    for (const f of [{ t: 'roomOpen', element: 0, flags: 0, pingHint: 0, name: name('2') }, { t: 'roomCreate' }, { t: 'roomJoin', code }] as Frame[]) {
      await h.send('a', f);
      expect(h.last('a', 'error').code).toBe(ErrorCode.busy);
    }
  });

  it('rejects a blank, non-UTF-8 or control-character name with tagged ERROR 1 detail 0x2600 and keeps the link up', async () => {
    const h = harness();
    await h.hello('a');
    for (const n of [name('    '), Uint8Array.of(0xc3), Uint8Array.of(0x61, 0x1b), Uint8Array.of(0xc2, 0x85)]) {
      await h.send('a', { t: 'roomOpen', element: 0, flags: 0, pingHint: 0, name: n });
      expect(h.last('a', 'error')).toMatchObject({ code: ErrorCode.badFrame, detail: LOBBY_NAME_DETAIL });
    }
    expect(closedOf(h, 'a')).toBeUndefined();
    expect(h.frames('a', 'roomCreated')).toHaveLength(0);
    await h.send('a', { t: 'roomOpen', element: 0, flags: 0, pingHint: 0, name: Uint8Array.of(0xc3, 0xa9) });
    expect(h.frames('a', 'roomCreated')).toHaveLength(1);
  });

  it('sweep deletes rows whose room expired, and expired rows are neither listed nor counted', async () => {
    const h = harness();
    const code = await h.open('a');
    const item = await h.rowOf(code);
    // A store that lags on TTL deletion: the same row, rewritten without a store expiry.
    await h.store.put(`lobby:${code}`, item?.value as Json);
    await h.hello('g');
    h.clock.t += 10 * 60_000;
    expect(await h.list('g')).toHaveLength(0);
    expect(await h.rowOf(code)).toBeDefined();
    await h.core.sweep(h.ctx);
    expect(await h.rowOf(code)).toBeUndefined();
  });

  it('works through keys() plus get() on a store without list()', async () => {
    const h = harness({ noList: true });
    const a = await h.open('a', 'NoList');
    await h.hello('g');
    expect((await h.list('g')).map((r) => r.code)).toEqual([a]);
    h.clock.t += 10 * 60_000;
    await h.core.sweep(h.ctx);
    expect(await h.list('g')).toHaveLength(0);
  });
});

describe('InMemoryStore.list', () => {
  it('returns live items with key, value and version, for the prefix only', async () => {
    const clock = { t: 0 };
    const s = new InMemoryStore(() => clock.t);
    await s.put('lobby:A', { a: 1 }, { expiresAtMs: 10 });
    await s.put('lobby:B', { b: 1 });
    await s.put('lobby:B', { b: 2 });
    await s.put('room:X', 1);
    expect(await s.list('lobby:')).toEqual([
      { key: 'lobby:A', value: { a: 1 }, version: 1 },
      { key: 'lobby:B', value: { b: 2 }, version: 2 },
    ]);
    clock.t = 10;
    expect((await s.list('lobby:')).map((i) => i.key)).toEqual(['lobby:B']);
  });
});
