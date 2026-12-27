import { CHAT_CAP_BIT } from './chat-rules';
import type { FrameFields } from './codec';
import { LOBBY_CAP_BIT } from './lobby-rules';
import {
  CLOSE_NORMAL,
  DISCONNECT_GRACE_MS,
  ErrorCode,
  MATCH_RECORD_TTL_MS,
  MAX_INPUTS_PER_BATCH,
  PeerStatusEvent,
  PROTOCOL_VERSION,
  REMATCH_CAP_BIT,
  ResultStatus,
} from './constants';
import type { RelayCtx } from './store';
import { RelayMatchPhase } from './core-match';
import {
  asJson,
  CONN_TTL_MS,
  KEEP,
  sessKey,
  structuredCopy,
  type ConnRec,
  type MatchRec,
  type SessRec,
} from './core-types';

export abstract class RelaySession extends RelayMatchPhase {
  /** The socket of `conn` closed. */
  async handleClose(conn: string, ctx: RelayCtx): Promise<void> {
    // Flip the record to 'closed' first (compare-and-set): a racing pairing can no longer claim it, and `rec` is the authoritative old state.
    const rec = await this.claim(
      conn,
      ctx,
      (r) => r.st !== 'closed',
      (r) => {
        r.st = 'closed';
      },
    );
    if (rec === undefined) return;
    if (rec.st === 'queued') await this.unqueue(conn);
    else if (rec.st === 'room' && rec.room !== null) {
      await this.store.delete(`room:${rec.room}`);
      await this.dropLobbyRow(rec.room);
    }
    else if (rec.st === 'match' && rec.match !== null) {
      const r = await this.mutate<MatchRec, { peer: string; matchId: number } | undefined>(
        `match:${rec.match}`,
        ctx.now() + MATCH_RECORD_TTL_MS,
        (m) => {
          if (m === undefined || !m.live || m.conns[rec.slot] !== conn || m.disc[rec.slot] !== -1)
            return [KEEP, undefined];
          m.disc[rec.slot] = ctx.now();
          return [m, { peer: m.conns[1 - rec.slot] as string, matchId: m.matchId }];
        },
      );
      if (r !== undefined)
        await this.tx(r.peer, {
          t: 'peerStatus',
          matchId: r.matchId,
          event: PeerStatusEvent.disconnected,
          graceMs: DISCONNECT_GRACE_MS,
        });
    }
    if (rec.st === 'match') await this.notifyRematchLeft(conn, rec, ctx);
    await this.store.delete(`conn:${conn}`);
  }

  /** Housekeeping, call every few seconds: ends the grace of dropped players (PEER_STATUS gone to the peer). */
  async sweep(ctx: RelayCtx): Promise<void> {
    await this.sweepLobby(ctx);
    for (const key of await this.store.keys('match:')) {
      const r = await this.mutate<
        MatchRec,
        { slot: number; peer: string; matchId: number; resolve: boolean }[]
      >(key, ctx.now() + MATCH_RECORD_TTL_MS, (m) => {
        if (m === undefined || !m.live) return [KEEP, []];
        const out: { slot: number; peer: string; matchId: number; resolve: boolean }[] = [];
        for (const s of [0, 1]) {
          if (
            m.disc[s] === -1 ||
            m.gone[s] === 1 ||
            ctx.now() - (m.disc[s] as number) < DISCONNECT_GRACE_MS
          )
            continue;
          m.gone[s] = 1;
          // The peer already submitted a RESULT that can now never be matched: resolve it instead of leaving it at 'waiting'.
          const resolve = m.results[s] === null && m.results[1 - s] !== null;
          if (resolve) m.live = false;
          out.push({ slot: s, peer: m.conns[1 - s] as string, matchId: m.matchId, resolve });
        }
        if (m.gone[0] === 1 && m.gone[1] === 1) m.live = false;
        return out.length === 0 ? [KEEP, out] : [m, out];
      });
      for (const g of r) {
        this.options.onEvent?.({ kind: 'peer-gone', match: key.slice(6), slot: g.slot });
        await this.store.delete(sessKey(await this.sidOf(key, g.slot)));
        await this.tx(g.peer, {
          t: 'peerStatus',
          matchId: g.matchId,
          event: PeerStatusEvent.gone,
          graceMs: 0,
        });
        if (g.resolve)
          await this.tx(g.peer, {
            t: 'resultAck',
            matchId: g.matchId,
            status: ResultStatus.disagreed,
          });
      }
    }
  }

  // ---- hello ----------------------------------------------------------------------------------------------------------------

  protected async onHello(conn: string, f: FrameFields['hello'], ctx: RelayCtx): Promise<void> {
    if (await this.getConn(conn)) return this.fail(conn, ErrorCode.badFrame, true);
    // A handshake never answers resting (or ticket-invalid): a denied $connect shows a browser only close 1006, so resting is announced
    // by HTTP 503 from /session or /ticket. A HELLO that still arrives while resting is closed (advisory 4011) without an ERROR frame.
    if (ctx.resting !== undefined) return this.closeConn(conn, ErrorCode.resting);
    if (f.ver !== PROTOCOL_VERSION) {
      await this.sendError(conn, ErrorCode.versionMismatch, 0, PROTOCOL_VERSION);
      return this.closeConn(conn, ErrorCode.versionMismatch);
    }
    const rec: ConnRec = {
      sid: 0,
      sim: f.simVersion,
      st: 'idle',
      room: null,
      match: null,
      slot: 0,
      qAt: 0,
      restAt: -1,
      idn: ctx.identity ?? '',
    };
    const resumed =
      f.resumeSession === 0 ? undefined : await this.tryResume(conn, f.resumeSession, rec, ctx);
    if (resumed === undefined) {
      for (let i = 0; i < 8 && rec.sid === 0; i++) {
        const sid = ctx.randomInt(0xfffffffe) + 1;
        const sess: SessRec = { conn, match: null, slot: 0, idn: rec.idn };
        if (
          await this.store.put(sessKey(sid), asJson(sess), {
            ifVersion: 'absent',
            expiresAtMs: ctx.now() + CONN_TTL_MS,
          })
        )
          rec.sid = sid;
      }
      if (rec.sid === 0) throw new Error('no session id');
    }
    if (!(await this.putConn(conn, rec, ctx, true)))
      return this.fail(conn, ErrorCode.badFrame, true);
    await this.tx(conn, {
      t: 'welcome',
      ver: PROTOCOL_VERSION,
      sessionId: rec.sid,
      resumed: resumed === undefined ? 0 : 1,
      caps: (this.options.chat === true ? CHAT_CAP_BIT : 0) | (this.options.lobby === true ? LOBBY_CAP_BIT : 0) |
        (this.options.rematch === true ? REMATCH_CAP_BIT : 0),
      serverHint: MAX_INPUTS_PER_BATCH,
    });
    if (resumed !== undefined) {
      await this.tx(conn, this.matchStart(resumed.m, rec.slot));
      if (resumed.wasDown)
        await this.tx(resumed.peer, {
          t: 'peerStatus',
          matchId: resumed.m.matchId,
          event: PeerStatusEvent.back,
          graceMs: 0,
        });
    }
  }

  /**
   * Reclaim a held slot (spec section 7). Fills `rec`; undefined when there is nothing to resume (a new session is made instead).
   * The session must belong to the same authenticated identity (`ctx.identity`, the ticket's subject), so knowing a session id is not
   * enough. A slot whose socket still looks connected is taken over: the old socket is closed.
   */
  protected async tryResume(
    conn: string,
    sid: number,
    rec: ConnRec,
    ctx: RelayCtx,
  ): Promise<{ m: MatchRec; peer: string; wasDown: boolean } | undefined> {
    const sess = await this.getJson<SessRec>(sessKey(sid));
    if (sess === undefined || sess.match === null || sess.idn !== rec.idn) return undefined;
    const slot = sess.slot;
    const r = await this.mutate<
      MatchRec,
      { m: MatchRec; old: string; wasDown: boolean } | undefined
    >(`match:${sess.match}`, ctx.now() + MATCH_RECORD_TTL_MS, (m) => {
      const at = m?.disc[slot] ?? -1;
      if (
        m === undefined ||
        !m.live ||
        m.sids[slot] !== sid ||
        m.gone[slot] === 1 ||
        (at !== -1 && ctx.now() - at >= DISCONNECT_GRACE_MS)
      )
        return [KEEP, undefined];
      const old = m.conns[slot] as string;
      m.conns[slot] = conn;
      m.disc[slot] = -1;
      return [m, { m: structuredCopy(m), old, wasDown: at !== -1 }];
    });
    if (r === undefined) return undefined;
    await this.store.delete(`conn:${r.old}`);
    if (!r.wasDown) await this.closeRaw(r.old, CLOSE_NORMAL);
    await this.store.put(sessKey(sid), asJson({ ...sess, conn }), {
      expiresAtMs: ctx.now() + CONN_TTL_MS,
    });
    rec.sid = sid;
    rec.sim = r.m.sim;
    rec.st = 'match';
    rec.match = sess.match;
    rec.slot = slot;
    return { m: r.m, peer: r.m.conns[1 - slot] as string, wasDown: r.wasDown };
  }
}
