import type { ChatDeps } from './chat';
import { encodeFrame, type Frame } from './codec';
import { LOBBY_PREFIX, type LobbyRow } from './lobby-rules';
import { encodeText } from './text-codec';
import { closeCodeFor, DEFAULT_BATCH_EVERY, DEFAULT_INPUT_DELAY, REMATCH_WINDOW_MS } from './constants';
import type { Json, RelayCtx, Sender, Store } from './store';
import {
  asJson,
  CONN_TTL_MS,
  KEEP,
  structuredCopy,
  type ConnRec,
  type MatchRec,
  type RelayOptions,
} from './core-types';

export abstract class RelayBase {
  constructor(
    protected readonly store: Store,
    protected readonly sender: Sender,
    protected readonly options: RelayOptions = {},
  ) {}

  protected chatDeps(): ChatDeps {
    return {
      matchFor: (c, r) => this.matchFor(c, r as ConnRec),
      getConn: (c) => this.getConn(c),
      mutate: (k, e, fn) => this.mutate(k, e, fn as never),
      keep: KEEP,
      txRaw: (c, t) => this.txRaw(c, t),
      sendError: (c, code, r, dt) => this.sendError(c, code, r, dt),
      emit: (e) => this.options.onEvent?.(e),
    };
  }

  protected matchStart(m: MatchRec, slot: number): Frame {
    return {
      t: 'matchStart',
      matchId: m.matchId,
      slot,
      seed: m.seed,
      inputDelay: this.options.inputDelay ?? DEFAULT_INPUT_DELAY,
      simVersion: m.sim,
      batchEvery: this.options.batchEvery ?? DEFAULT_BATCH_EVERY,
    };
  }

  protected async matchFor(conn: string, rec: ConnRec): Promise<MatchRec | undefined> {
    if (rec.st !== 'match' || rec.match === null) return undefined;
    const m = await this.getMatch(rec.match);
    return m?.conns[rec.slot] === conn ? m : undefined;
  }

  /**
   * `prev` (its state before `conn` left the match by a close or a queue or room frame) was one side of a rematch pair: tells the other
   * side REMATCH_NOTICE 2 when it still points at the same ended match inside the window (spec 4.7).
   */
  protected async notifyRematchLeft(conn: string, prev: ConnRec, ctx: RelayCtx): Promise<void> {
    if (this.options.rematch !== true || prev.st !== 'match' || prev.match === null) return;
    const m = await this.getMatch(prev.match);
    if (m === undefined || m.live || typeof m.endedMs !== 'number' || m.endedMs < 0 || ctx.now() - m.endedMs >= REMATCH_WINDOW_MS) return;
    if (m.conns[prev.slot] !== conn) return;
    const peer = m.conns[1 - prev.slot] as string;
    const pr = await this.getConn(peer);
    if (pr?.st === 'match' && pr.match === prev.match) await this.tx(peer, { t: 'rematchNotice', event: 2 });
  }

  // ---- lobby rows (`lobby:<code>`) ---------------------------------------------------------------------------------------------

  /** Every stored lobby row with its code and version: one `Store.list` when the store has it, else `keys()` plus `get()`. */
  protected async lobbyItems(): Promise<{ code: string; row: LobbyRow; version: number }[]> {
    const out: { code: string; row: LobbyRow; version: number }[] = [];
    if (this.store.list !== undefined) {
      for (const it of await this.store.list(LOBBY_PREFIX))
        out.push({ code: it.key.slice(LOBBY_PREFIX.length), row: it.value as unknown as LobbyRow, version: it.version });
      return out;
    }
    for (const key of await this.store.keys(LOBBY_PREFIX)) {
      const it = await this.store.get(key);
      if (it !== undefined)
        out.push({ code: key.slice(LOBBY_PREFIX.length), row: it.value as unknown as LobbyRow, version: it.version });
    }
    return out;
  }
  /** Public rooms that are open now (rows past their `expMs` do not count, the store's own TTL may lag). */
  protected async livePublicRooms(ctx: RelayCtx): Promise<number> {
    return (await this.lobbyItems()).filter((i) => i.row.expMs > ctx.now()).length;
  }
  protected writeLobbyRow(code: string, row: LobbyRow): Promise<boolean> {
    return this.store.put(`${LOBBY_PREFIX}${code}`, row as unknown as Json, { expiresAtMs: row.expMs });
  }
  protected async dropLobbyRow(code: string): Promise<void> {
    await this.store.delete(`${LOBBY_PREFIX}${code}`);
  }

  // ---- storage and sending helpers --------------------------------------------------------------------------------------------

  protected async getJson<T>(key: string): Promise<T | undefined> {
    return (await this.store.get(key))?.value as T | undefined;
  }
  protected getConn(conn: string): Promise<ConnRec | undefined> {
    return this.getJson<ConnRec>(`conn:${conn}`);
  }
  protected getMatch(id: string): Promise<MatchRec | undefined> {
    return this.getJson<MatchRec>(`match:${id}`);
  }
  protected putConn(
    conn: string,
    rec: ConnRec,
    ctx: RelayCtx,
    absentOnly = false,
  ): Promise<boolean> {
    return this.store.put(`conn:${conn}`, asJson(rec), {
      expiresAtMs: ctx.now() + CONN_TTL_MS,
      ...(absentOnly ? { ifVersion: 'absent' as const } : {}),
    });
  }
  /**
   * Compare-and-set on a connection record: when it exists and `expect` holds, `apply` edits it and it is written under the version
   * that was read (retried on conflict). Returns a copy of the record as it was BEFORE the edit, undefined when nothing was changed.
   * Connection records are never written any other way after HELLO, so a racing leave, close or pairing cannot be overwritten.
   */
  protected claim(
    conn: string,
    ctx: RelayCtx,
    expect: (r: ConnRec) => boolean,
    apply: (r: ConnRec) => void,
  ): Promise<ConnRec | undefined> {
    return this.mutate<ConnRec, ConnRec | undefined>(
      `conn:${conn}`,
      ctx.now() + CONN_TTL_MS,
      (cur) => {
        if (cur === undefined || !expect(cur)) return [KEEP, undefined];
        const prev = structuredCopy(cur);
        apply(cur);
        return [cur, prev];
      },
    );
  }
  protected async sidOf(matchKey: string, slot: number): Promise<number> {
    return (await this.getJson<MatchRec>(matchKey))?.sids[slot] ?? 0;
  }

  /** Compare-and-set loop. `fn` may mutate its argument; it returns the value to store (KEEP = no write, undefined = delete) and a result. */
  protected async mutate<T, R>(
    key: string,
    expiresAtMs: number | undefined,
    fn: (cur: T | undefined) => readonly [T | undefined | typeof KEEP, R],
    forceAbsentOk = false,
  ): Promise<R> {
    for (let i = 0; i < 8; i++) {
      const item = await this.store.get(key);
      const cur = item === undefined ? undefined : (structuredCopy(item.value) as unknown as T);
      const [next, out] = fn(cur);
      if (next === KEEP) return out;
      if (next === undefined) {
        await this.store.delete(key);
        return out;
      }
      if (
        await this.store.put(key, asJson(next), {
          ifVersion: item === undefined ? 'absent' : item.version,
          ...(expiresAtMs === undefined ? {} : { expiresAtMs }),
        })
      )
        return out;
    }
    if (forceAbsentOk) return fn(undefined)[1];
    throw new Error('store contention');
  }

  protected async tx(conn: string, f: Frame): Promise<void> {
    await this.txRaw(conn, encodeText(encodeFrame(f)));
  }
  protected async txRaw(conn: string, data: string): Promise<void> {
    try {
      await this.sender.send(conn, data);
    } catch {
      /* the peer is gone; its close event handles the rest */
    }
  }
  protected sendError(conn: string, code: number, retryAfterSec = 0, detail = 0): Promise<void> {
    return this.tx(conn, { t: 'error', code, retryAfterSec, detail });
  }
  protected async closeRaw(conn: string, wsCode: number): Promise<void> {
    try {
      await this.sender.close(conn, wsCode);
    } catch {
      /* already closed */
    }
  }
  protected async closeConn(conn: string, code: number): Promise<void> {
    try {
      await this.sender.close(conn, closeCodeFor(code));
    } catch {
      /* already closed */
    }
  }
  protected async fail(conn: string, code: number, close: boolean): Promise<void> {
    await this.sendError(conn, code);
    if (close) await this.closeConn(conn, code);
  }
}
