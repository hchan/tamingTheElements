import { ErrorCode, MATCH_RECORD_TTL_MS, REMATCH_WINDOW_MS } from './constants';
import { RelayLobby } from './core-lobby';
import { KEEP, type ConnRec, type MatchRec } from './core-types';
import type { RelayCtx } from './store';

type Outcome = 'none' | 'noop' | 'offered' | 'withdrew' | 'complete';

/**
 * Rematch with the last opponent (docs/ONLINE-PROTOCOL.md 4c). Only reached with `options.rematch`. Offer and withdraw are one
 * compare-and-set on the ended match record; the invocation whose write completes both offers alone starts the new match.
 */
export abstract class RelayRematch extends RelayLobby {
  protected async onRematchOffer(conn: string, rec: ConnRec, offer: number, ctx: RelayCtx): Promise<void> {
    const key = `match:${rec.match ?? ''}`;
    const m0 = await this.matchFor(conn, rec);
    if (m0 === undefined || m0.live) return this.sendError(conn, ErrorCode.noRematch);
    const peer = m0.conns[1 - rec.slot] as string;
    const pr = await this.getConn(peer);
    if (pr?.st !== 'match' || pr.match !== rec.match) return this.sendError(conn, ErrorCode.noRematch);
    const slot = rec.slot;
    const out = await this.mutate<MatchRec, Outcome>(key, ctx.now() + MATCH_RECORD_TTL_MS, (m) => {
      if (m === undefined || m.live || m.endedMs === -1 || ctx.now() - m.endedMs >= REMATCH_WINDOW_MS)
        return [KEEP, 'none'];
      const was = m.offers[slot] === 1;
      if (offer === 1) {
        if (was) return [KEEP, 'noop'];
        m.offers[slot] = 1;
        if (m.first === -1) m.first = slot;
        return [m, m.offers[1 - slot] === 1 ? 'complete' : 'offered'];
      }
      if (!was) return [KEEP, 'noop'];
      m.offers[slot] = 0;
      m.first = m.offers[1 - slot] === 1 ? 1 - slot : -1;
      return [m, 'withdrew'];
    });
    if (out === 'none') return this.sendError(conn, ErrorCode.noRematch);
    if (out === 'offered') return this.tx(peer, { t: 'rematchNotice', event: 0 });
    if (out === 'withdrew') return this.tx(peer, { t: 'rematchNotice', event: 1 });
    if (out !== 'complete') return;
    const m = (await this.getMatch(rec.match as string)) as MatchRec;
    const firstSlot = m.first === 1 ? 1 : 0;
    const ids = [m.conns[firstSlot], m.conns[1 - firstSlot]] as [string, string];
    const mine = (s: number) => (r: ConnRec): boolean => r.st === 'match' && r.match === rec.match && r.slot === s;
    const started = await this.commitMatch(ids[0], ids[1], mine(firstSlot), mine(1 - firstSlot), ctx);
    if (typeof started !== 'object') return this.sendError(conn, ErrorCode.noRematch);
    await this.announce(started.m, started.id);
  }
}
