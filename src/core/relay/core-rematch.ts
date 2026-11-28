import { ErrorCode, MATCH_RECORD_TTL_MS, REMATCH_WINDOW_MS } from './constants';
import { RelayLobby } from './core-lobby';
import { KEEP, type ConnRec, type MatchRec } from './core-types';
import type { RelayCtx } from './store';

type Outcome = 'none' | 'noop' | 'offered' | 'withdrew' | 'complete0' | 'complete1';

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
      if (m === undefined || m.live || typeof m.endedMs !== 'number' || m.endedMs < 0 || ctx.now() - m.endedMs >= REMATCH_WINDOW_MS)
        return [KEEP, 'none'];
      // A record written by 1.2.0 code has no offer fields.
      const legacy = m as Partial<MatchRec>;
      if (legacy.offers === undefined) m.offers = [0, 0];
      if (legacy.first === undefined) m.first = -1;
      // Both offers set means the rematch is decided: a later offer or withdraw changes nothing and tells nobody.
      if (m.offers[0] === 1 && m.offers[1] === 1) return [KEEP, 'none'];
      const was = m.offers[slot] === 1;
      if (offer === 1) {
        if (was) return [KEEP, 'noop'];
        m.offers[slot] = 1;
        if (m.first === -1) m.first = slot;
        return [m, m.offers[1 - slot] === 1 ? (m.first === 1 ? 'complete1' : 'complete0') : 'offered'];
      }
      if (!was) return [KEEP, 'noop'];
      m.offers[slot] = 0;
      m.first = m.offers[1 - slot] === 1 ? 1 - slot : -1;
      return [m, 'withdrew'];
    });
    if (out === 'none') return this.sendError(conn, ErrorCode.noRematch);
    if (out === 'offered') return this.tx(peer, { t: 'rematchNotice', event: 0 });
    if (out === 'withdrew') return this.tx(peer, { t: 'rematchNotice', event: 1 });
    if (out !== 'complete0' && out !== 'complete1') return;
    const m = (await this.getMatch(rec.match as string)) as MatchRec;
    const firstSlot = out === 'complete1' ? 1 : 0;
    const ids = [m.conns[firstSlot], m.conns[1 - firstSlot]] as [string, string];
    const mine = (s: number) => (r: ConnRec): boolean => r.st === 'match' && r.match === rec.match && r.slot === s;
    const started = await this.commitMatch(ids[0], ids[1], mine(firstSlot), mine(1 - firstSlot), ctx);
    if (typeof started !== 'object') return this.sendError(conn, ErrorCode.noRematch);
    await this.announce(started.m, started.id);
  }
}
