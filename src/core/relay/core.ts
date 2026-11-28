import { handleChat } from './chat';
import { CHAT_TYPE } from './chat-rules';
import { decodeFrame, type Frame } from './codec';
import { decodeText } from './text-codec';
import { ErrorCode, FrameType, RESTING_CLOSE_MS, ResultReason } from './constants';
import type { RelayCtx } from './store';
import { RelaySession } from './core-session';
import type { ConnRec } from './core-types';

export type { RelayEvent, RelayOptions } from './core-types';

/**
 * The relay's whole behaviour (docs/ONLINE-PROTOCOL.md) as a pure state machine over a `Store` and a `Sender`. One call to `handle` is
 * one inbound frame; all state lives in the store (nothing is kept between calls), so concurrent invocations are safe as long as the
 * store honours conditional puts. Read-modify-write is a compare-and-set loop. It relays inputs and compares hashes; it never simulates.
 * Built as a chain of base classes (core-base, core-pairing, core-match, core-session) so each file stays small.
 */
export class RelayCore extends RelaySession {
  /**
   * One inbound WebSocket TEXT message from `conn`: the base64 text of one frame (v3 wire). A host that receives a binary message
   * passes the empty string (or, untyped, any non-string) and gets ERROR bad-frame plus an advisory close 4001. Never throws;
   * an internal fault is answered with ERROR internal.
   */
  async handle(conn: string, data: string, ctx: RelayCtx): Promise<void> {
    try {
      const bytes = typeof data === 'string' ? decodeText(data) : undefined;
      const chatOff = bytes?.[0] === CHAT_TYPE && this.options.chat !== true;
      const lobbyOff = bytes !== undefined && (bytes[0] as number) >= 0x24 && (bytes[0] as number) <= 0x27 && this.options.lobby !== true;
      const rematchOff = bytes?.[0] === FrameType.rematchOffer && this.options.rematch !== true;
      const d = bytes === undefined || chatOff || lobbyOff || rematchOff ? undefined : decodeFrame(bytes, 'c2s');
      if (bytes === undefined || d === undefined) await this.fail(conn, ErrorCode.badFrame, true);
      else if (!d.ok) await this.fail(conn, d.code, true);
      else await this.dispatch(conn, d.frame, bytes, ctx);
    } catch {
      await this.sendError(conn, ErrorCode.internal);
    }
  }

  // ---- dispatch -------------------------------------------------------------------------------------------------------------

  protected async dispatch(conn: string, f: Frame, raw: Uint8Array, ctx: RelayCtx): Promise<void> {
    if (f.t === 'hello') return this.onHello(conn, f, ctx);
    const rec = await this.getConn(conn);
    if (rec === undefined) return this.fail(conn, ErrorCode.badFrame, true);
    if (rec.st === 'closed') return;
    if (ctx.resting !== undefined && (await this.restingTick(conn, rec, ctx))) return;
    if (rec.st === 'room' && rec.room !== null && this.options.lobby === true) await this.touchLobby(rec.room, ctx);
    switch (f.t) {
      case 'ping':
        await this.tx(conn, { t: 'pong', nonce: f.nonce });
        if (rec.st === 'queued')
          await this.tx(conn, {
            t: 'queueState',
            waitingSec: Math.min(0xfffe, Math.floor((ctx.now() - rec.qAt) / 1000)),
          });
        return;
      case 'queueJoin':
        return this.onQueueJoin(conn, ctx);
      case 'queueLeave':
        return this.onQueueLeave(conn, ctx);
      case 'roomCreate':
        return this.onRoomCreate(conn, ctx);
      case 'roomJoin':
        return this.onRoomJoin(conn, f.code, ctx);
      case 'roomOpen':
        return this.onRoomOpen(conn, f, ctx);
      case 'roomLeave':
        return this.onRoomLeave(conn, ctx);
      case 'lobbyList':
        return this.onLobbyList(conn, rec, f.flags, ctx);
      case 'setup':
      case 'batch':
      case 'pause':
        return this.onRelayFrame(conn, rec, f, raw);
      case 'rematchOffer':
        return this.onRematchOffer(conn, rec, f.offer, ctx);
      case 'chat':
        return handleChat(this.chatDeps(), conn, rec, f, raw, ctx.now());
      case 'hash':
        return this.onHash(conn, rec, f, ctx);
      case 'desync':
        return this.onDesync(conn, rec, f, ctx);
      case 'result':
        return this.onResult(conn, rec, f, ctx);
      default:
        return this.fail(conn, ErrorCode.badFrame, true);
    }
  }

  /** Kill switch on a live connection: tell it once, close when no match is running or after 60 s. True when the connection was closed. */
  protected async restingTick(conn: string, rec: ConnRec, ctx: RelayCtx): Promise<boolean> {
    const resting = ctx.resting as NonNullable<RelayCtx['resting']>;
    const now = ctx.now();
    if (rec.restAt === -1) {
      const first = await this.claim(
        conn,
        ctx,
        (r) => r.restAt === -1,
        (r) => {
          r.restAt = now;
        },
      );
      rec.restAt = first === undefined ? ((await this.getConn(conn))?.restAt ?? now) : now;
      if (first !== undefined) await this.sendError(conn, ErrorCode.resting, resting.retryAfterSec);
    }
    const m = rec.st === 'match' && rec.match !== null ? await this.getMatch(rec.match) : undefined;
    if (m !== undefined && m.live && now - rec.restAt < RESTING_CLOSE_MS) return false;
    await this.closeConn(conn, ErrorCode.resting);
    return true;
  }
}

export { ResultReason };
