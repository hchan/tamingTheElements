import { generateRoomCode, isRoomCode, MAX_ROOMS, ROOM_TTL_MS } from './rooms-rules';
import { ErrorCode, MATCH_RECORD_TTL_MS, MAX_QUEUE, RoomPeerEvent } from './constants';
import type { RelayCtx } from './store';
import { RelayBase } from './core-base';
import { MAX_PUBLIC_ROOMS, type PublicRoomInfo } from './lobby-rules';
import {
  asJson,
  CONN_TTL_MS,
  type ErrorCodeOrHost,
  KEEP,
  MATCH_COUNTER_KEY,
  sessKey,
  type ConnRec,
  type MatchRec,
  type QueueEntry,
  type QueueRec,
  type RoomRec,
} from './core-types';

export abstract class RelayPairing extends RelayBase {
  // ---- queue and rooms --------------------------------------------------------------------------------------------------------

  /**
   * True when `conn` may start looking for a match. A room whose record vanished (expired) and a match that is over (not live, or its
   * peer gone for good) both count as idle again, so the same socket can play the next match.
   */
  protected async idleRec(conn: string, ctx: RelayCtx): Promise<boolean> {
    const rec = await this.getConn(conn);
    if (rec === undefined) return false;
    if (rec.st === 'idle') return true;
    let stale = false;
    if (rec.st === 'room' && rec.room !== null)
      stale = (await this.getJson<RoomRec>(`room:${rec.room}`))?.host !== conn;
    else if (rec.st === 'match' && rec.match !== null) {
      const m = await this.getMatch(rec.match);
      stale =
        m === undefined || !m.live || m.gone[1 - rec.slot] === 1 || m.conns[rec.slot] !== conn;
    }
    if (!stale) return false;
    const prev = await this.claim(
      conn,
      ctx,
      (r) => r.st === rec.st && r.room === rec.room && r.match === rec.match,
      (r) => Object.assign(r, { st: 'idle', room: null, match: null }),
    );
    if (prev !== undefined) await this.notifyRematchLeft(conn, prev, ctx);
    return prev !== undefined || (await this.getConn(conn))?.st === 'idle';
  }

  protected async onQueueJoin(conn: string, ctx: RelayCtx): Promise<void> {
    if (!(await this.idleRec(conn, ctx))) return this.sendError(conn, ErrorCode.busy);
    // Claim the connection first (idle to queued) so two QUEUE_JOINs in flight cannot both queue it.
    const me = await this.claim(
      conn,
      ctx,
      (r) => r.st === 'idle',
      (r) => Object.assign(r, { st: 'queued', qAt: ctx.now() }),
    );
    if (me === undefined) return this.sendError(conn, ErrorCode.busy);
    for (let attempt = 0; attempt < 8; attempt++) {
      const r = await this.mutate<QueueRec, QueueEntry | 'queued' | 'full'>(
        'queue',
        undefined,
        (q) => {
          const w = q?.w ?? [];
          const i = w.findIndex((e) => e[0] !== conn && e[1] === me.sim);
          if (i >= 0) return [{ w: w.filter((_, j) => j !== i) }, w[i] as QueueEntry];
          if (w.some((e) => e[0] === conn)) return [KEEP, 'queued'];
          if (w.length >= MAX_QUEUE) return [KEEP, 'full'];
          return [{ w: [...w, [conn, me.sim, ctx.now()]] }, 'queued'];
        },
      );
      if (r === 'full') {
        await this.claim(
          conn,
          ctx,
          (x) => x.st === 'queued',
          (x) => {
            x.st = 'idle';
          },
        );
        return this.sendError(conn, ErrorCode.busy);
      }
      if (r === 'queued') return this.tx(conn, { t: 'queueState', waitingSec: 0 });
      const started = await this.commitMatch(
        r[0],
        conn,
        (x) => x.st === 'queued',
        (x) => x.st === 'queued',
        ctx,
      );
      if (typeof started === 'object') return this.announce(started.m, started.id);
      if (started === 'b') {
        // This connection vanished or left; the partner is queued again.
        await this.mutate<QueueRec, null>('queue', undefined, (q) => [
          { w: [r, ...(q?.w ?? []).filter((e) => e[0] !== r[0])] },
          null,
        ]);
        return;
      }
      // 'a': the partner was stale (left or closed); look for the next one.
    }
    throw new Error('queue contention');
  }

  protected async onQueueLeave(conn: string, ctx: RelayCtx): Promise<void> {
    const prev = await this.claim(
      conn,
      ctx,
      (r) => r.st === 'queued',
      (r) => {
        r.st = 'idle';
      },
    );
    if (prev !== undefined) await this.unqueue(conn);
  }

  protected async unqueue(conn: string): Promise<void> {
    await this.mutate<QueueRec, null>('queue', undefined, (q) =>
      q === undefined || !q.w.some((e) => e[0] === conn)
        ? [KEEP, null]
        : [{ w: q.w.filter((e) => e[0] !== conn) }, null],
    );
  }

  protected onRoomCreate(conn: string, ctx: RelayCtx): Promise<void> {
    return this.openRoom(conn, ctx);
  }

  /** Opens a room for `conn`; with `pub` it is public: a `lobby:<code>` row is written with it, and `MAX_PUBLIC_ROOMS` applies. */
  protected async openRoom(conn: string, ctx: RelayCtx, pub?: PublicRoomInfo): Promise<void> {
    if (!(await this.idleRec(conn, ctx))) return this.sendError(conn, ErrorCode.busy);
    if (
      (await this.store.keys('room:')).length >= MAX_ROOMS ||
      (pub !== undefined && (await this.livePublicRooms(ctx)) >= MAX_PUBLIC_ROOMS)
    )
      return this.sendError(conn, ErrorCode.fullHouse, 30);
    const me = await this.getConn(conn);
    if (me === undefined) return;
    const exp = ctx.now() + ROOM_TTL_MS;
    const room: RoomRec = { host: conn, sim: me.sim, guest: null, exp };
    for (let i = 0; i < 8; i++) {
      const code = generateRoomCode((n) => ctx.randomInt(n));
      if (
        !(await this.store.put(`room:${code}`, asJson(room), {
          ifVersion: 'absent',
          expiresAtMs: exp,
        }))
      )
        continue;
      if (pub !== undefined)
        await this.writeLobbyRow(code, {
          ...pub,
          simVersion: me.sim,
          openedMs: ctx.now(),
          seenMs: ctx.now(),
          expMs: exp,
        });
      const prev = await this.claim(
        conn,
        ctx,
        (r) => r.st === 'idle',
        (r) => Object.assign(r, { st: 'room', room: code }),
      );
      if (prev === undefined) {
        await this.store.delete(`room:${code}`);
        await this.dropLobbyRow(code);
        return this.sendError(conn, ErrorCode.busy);
      }
      return this.tx(conn, { t: 'roomCreated', code, ttlSec: ROOM_TTL_MS / 1000 });
    }
    throw new Error('no free room code');
  }

  protected async onRoomJoin(conn: string, code: string, ctx: RelayCtx): Promise<void> {
    if (!(await this.idleRec(conn, ctx))) return this.sendError(conn, ErrorCode.busy);
    const me = await this.getConn(conn);
    if (me === undefined) return;
    const key = `room:${code}`;
    const r = await this.mutate<RoomRec, ErrorCodeOrHost>(
      key,
      undefined,
      (room) => {
        if (room === undefined || room.exp <= ctx.now() || !isRoomCode(code))
          return [KEEP, { err: ErrorCode.noRoom }];
        if (room.guest !== null) return [KEEP, { err: ErrorCode.full }];
        if (room.sim !== me.sim) return [KEEP, { err: ErrorCode.simMismatch }];
        room.guest = conn;
        return [room, { host: room.host }];
      },
      true,
    );
    if ('err' in r) return this.sendError(conn, r.err);
    const started = await this.commitMatch(
      r.host,
      conn,
      (x) => x.st === 'room' && x.room === code,
      (x) => x.st === 'idle',
      ctx,
    );
    if (typeof started !== 'object') {
      // Host gone or this connection no longer idle: the room stays open for another guest if the host is still there.
      await this.mutate<RoomRec, null>(key, undefined, (room) =>
        room === undefined || room.guest !== conn ? [KEEP, null] : [{ ...room, guest: null }, null],
      );
      return this.sendError(conn, started === 'a' ? ErrorCode.noRoom : ErrorCode.busy);
    }
    await this.store.delete(key);
    await this.dropLobbyRow(code);
    await this.tx(r.host, { t: 'roomPeer', event: RoomPeerEvent.joined });
    await this.announce(started.m, started.id);
  }

  /**
   * Creates the match record and moves both connections into it, each by compare-and-set (`okA`/`okB` say which state may be claimed),
   * so a racing leave, close or second join cannot be overwritten. `a` gets slot 0. Returns 'a' or 'b' when that side was no longer
   * claimable (nothing is changed then).
   */
  protected async commitMatch(
    a: string,
    b: string,
    okA: (r: ConnRec) => boolean,
    okB: (r: ConnRec) => boolean,
    ctx: RelayCtx,
  ): Promise<{ m: MatchRec; id: string } | 'a' | 'b'> {
    const ra = await this.getConn(a);
    if (ra === undefined || !okA(ra)) return 'a';
    const rb = await this.getConn(b);
    if (rb === undefined || !okB(rb)) return 'b';
    const m: MatchRec = {
      matchId: await this.nextMatchId(),
      seed: ctx.randomInt(0x100000000),
      sim: ra.sim,
      conns: [a, b],
      sids: [ra.sid, rb.sid],
      disc: [-1, -1],
      gone: [0, 0],
      hashes: [],
      results: [null, null],
      live: true,
      endedMs: -1,
      offers: [0, 0],
      first: -1,
    };
    let id: string;
    do id = `${ctx.randomInt(0x100000000).toString(16)}${ctx.randomInt(0x100000000).toString(16)}`;
    while (
      !(await this.store.put(`match:${id}`, asJson(m), {
        ifVersion: 'absent',
        expiresAtMs: ctx.now() + MATCH_RECORD_TTL_MS,
      }))
    );
    const toMatch =
      (slot: number) =>
      (r: ConnRec): void => {
        Object.assign(r, { st: 'match', room: null, match: id, slot });
      };
    const pa = await this.claim(a, ctx, okA, toMatch(0));
    if (pa === undefined) {
      await this.store.delete(`match:${id}`);
      return 'a';
    }
    const pb = await this.claim(b, ctx, okB, toMatch(1));
    if (pb === undefined) {
      await this.claim(
        a,
        ctx,
        (r) => r.st === 'match' && r.match === id,
        (r) => Object.assign(r, pa),
      );
      await this.store.delete(`match:${id}`);
      return 'b';
    }
    for (const slot of [0, 1])
      await this.store.put(
        sessKey(m.sids[slot] as number),
        asJson({ conn: m.conns[slot], match: id, slot, idn: (slot === 0 ? pa : pb).idn }),
        { expiresAtMs: ctx.now() + CONN_TTL_MS },
      );
    return { m, id };
  }

  protected async announce(m: MatchRec, id: string): Promise<void> {
    for (const slot of [0, 1]) await this.tx(m.conns[slot] as string, this.matchStart(m, slot));
    this.options.onEvent?.({ kind: 'match-start', match: id });
  }

  /** Per-store match counter, 1..255 (the wire `matchId` is a u8; 0 is never used), +1 per match. */
  protected nextMatchId(): Promise<number> {
    return this.mutate<number, number>(MATCH_COUNTER_KEY, undefined, (cur) => {
      const n = ((cur ?? 0) % 255) + 1;
      return [n, n];
    });
  }
}
