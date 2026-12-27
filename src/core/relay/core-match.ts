import type { Frame, FrameFields } from './codec';
import { encodeText } from './text-codec';
import { ErrorCode, MATCH_RECORD_TTL_MS, ResultStatus } from './constants';
import type { RelayCtx } from './store';
import { RelayRematch } from './core-rematch';
import { KEEP, MAX_PENDING_HASHES, type ConnRec, type MatchRec, type Res } from './core-types';

export abstract class RelayMatchPhase extends RelayRematch {
  /** BATCH, PAUSE and SETUP go to the peer byte for byte (the server never renumbers `seq`); a stale matchId or an absent peer drops them. */
  protected async onRelayFrame(
    conn: string,
    rec: ConnRec,
    f: Frame,
    raw: Uint8Array,
  ): Promise<void> {
    const m = await this.matchFor(conn, rec);
    if (m === undefined) return this.fail(conn, ErrorCode.badFrame, true);
    const matchId = f.t === 'batch' ? f.match : f.t === 'pause' ? f.matchId : m.matchId;
    const other = 1 - rec.slot;
    if (matchId !== m.matchId || m.disc[other] !== -1 || m.gone[other] === 1) return;
    await this.txRaw(m.conns[other] as string, encodeText(raw));
  }

  protected async onHash(
    conn: string,
    rec: ConnRec,
    f: FrameFields['hash'],
    ctx: RelayCtx,
  ): Promise<void> {
    const m0 = await this.matchFor(conn, rec);
    if (m0 === undefined) return this.fail(conn, ErrorCode.badFrame, true);
    if (f.matchId !== m0.matchId) return;
    const bad = await this.mutate<
      MatchRec,
      { conns: [string, string]; matchId: number } | undefined
    >(`match:${rec.match ?? ''}`, ctx.now() + MATCH_RECORD_TTL_MS, (m) => {
      if (m === undefined || !m.live) return [KEEP, undefined];
      let e = m.hashes.find((x) => x[0] === f.tick);
      if (e === undefined) {
        e = [f.tick, -1, -1];
        m.hashes.push(e);
      }
      e[1 + rec.slot] = f.hash;
      let diverged = false;
      if (e[1] !== -1 && e[2] !== -1) {
        m.hashes = m.hashes.filter((x) => x !== e);
        if (e[1] !== e[2]) diverged = true;
      }
      if (m.hashes.length > MAX_PENDING_HASHES) m.hashes = m.hashes.slice(-MAX_PENDING_HASHES);
      if (diverged) {
        m.live = false;
        m.endedMs = ctx.now();
      }
      return [m, diverged ? { conns: m.conns, matchId: m.matchId } : undefined];
    });
    if (bad === undefined) return;
    this.options.onEvent?.({
      kind: 'desync',
      match: rec.match as string,
      tick: f.tick,
      by: 'server',
    });
    // The spec has no frame for "the server saw your hashes differ"; RESULT_ACK disagreed (status 2) is the closest, sent to both slots.
    for (const c of bad.conns)
      await this.tx(c, { t: 'resultAck', matchId: bad.matchId, status: ResultStatus.disagreed });
  }

  protected async onDesync(
    conn: string,
    rec: ConnRec,
    f: FrameFields['desync'],
    ctx: RelayCtx,
  ): Promise<void> {
    const m0 = await this.matchFor(conn, rec);
    if (m0 === undefined) return this.fail(conn, ErrorCode.badFrame, true);
    if (f.matchId !== m0.matchId) return;
    const first = await this.mutate<MatchRec, boolean>(
      `match:${rec.match ?? ''}`,
      ctx.now() + MATCH_RECORD_TTL_MS,
      (m) => {
        if (m === undefined || !m.live) return [KEEP, false];
        m.live = false;
        m.endedMs = ctx.now();
        return [m, true];
      },
    );
    if (first)
      this.options.onEvent?.({
        kind: 'desync',
        match: rec.match as string,
        tick: f.tick,
        by: rec.slot,
      });
  }

  /** Both sides submit; equal winner, ticks and finalHash agree (RESULT_ACK 0 to both), otherwise 2. A retry gets the current status again. */
  protected async onResult(
    conn: string,
    rec: ConnRec,
    f: FrameFields['result'],
    ctx: RelayCtx,
  ): Promise<void> {
    const m0 = await this.matchFor(conn, rec);
    if (m0 === undefined) return this.fail(conn, ErrorCode.badFrame, true);
    if (f.matchId !== m0.matchId) return;
    const mine: Res = [f.winner, f.reason, f.ticks, f.finalHash];
    const r = await this.mutate<MatchRec, { status: number; peer: string; completed: boolean }>(
      `match:${rec.match ?? ''}`,
      ctx.now() + MATCH_RECORD_TTL_MS,
      (m) => {
        const cur = m ?? m0;
        const had = cur.results[rec.slot] !== null;
        cur.results[rec.slot] ??= mine;
        const a = cur.results[0];
        const b = cur.results[1];
        const both = a !== null && b !== null;
        // A peer that is gone for good can never submit: resolve as disagreed at once instead of waiting for the record TTL.
        const peerGone = cur.gone[1 - rec.slot] === 1;
        const status = !both
          ? peerGone
            ? ResultStatus.disagreed
            : ResultStatus.waiting
          : a[0] === b[0] && a[2] === b[2] && a[3] === b[3]
            ? ResultStatus.agreed
            : ResultStatus.disagreed;
        if ((both || peerGone) && cur.live) {
          cur.live = false;
          cur.endedMs = ctx.now();
        }
        return [
          had ? KEEP : cur,
          {
            status,
            peer: cur.conns[1 - rec.slot] as string,
            completed: (both || peerGone) && !had,
          },
        ];
      },
    );
    await this.tx(conn, { t: 'resultAck', matchId: m0.matchId, status: r.status });
    if (!r.completed) return;
    await this.tx(r.peer, { t: 'resultAck', matchId: m0.matchId, status: r.status });
    this.options.onEvent?.({
      kind: 'result',
      match: rec.match as string,
      agreed: r.status === ResultStatus.agreed,
      winner: f.winner,
      ticks: f.ticks,
      finalHash: f.finalHash,
    });
  }
}
