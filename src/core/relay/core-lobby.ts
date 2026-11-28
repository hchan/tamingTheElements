import type { LobbyRowFrame } from './codec';
import { ErrorCode } from './constants';
import { RelayPairing } from './core-pairing';
import type { ConnRec, RoomRec } from './core-types';
import {
  LOBBY_FRESH_MS,
  LOBBY_MAX_ROWS,
  LOBBY_NAME_DETAIL,
  LOBBY_PREFIX,
  LOBBY_SEEN_REFRESH_MS,
  type LobbyRow,
} from './lobby-rules';
import type { RelayCtx } from './store';
import { validateChatText } from './chat-rules';
import { decodeText, encodeText } from './text-codec';

/** The online lobby (docs/ONLINE-PROTOCOL.md 4b): public rooms, the room list, leaving an open room. Only reached with `options.lobby`. */
export abstract class RelayLobby extends RelayPairing {
  /** ROOM_OPEN: a public room for this connection. A bad name is a tagged ERROR 1 (detail 0x2600) and the link stays up. */
  protected async onRoomOpen(
    conn: string,
    f: { element: number; flags: number; pingHint: number; name: Uint8Array },
    ctx: RelayCtx,
  ): Promise<void> {
    if (!validateChatText(f.name, 0, f.name.length))
      return this.sendError(conn, ErrorCode.badFrame, 0, LOBBY_NAME_DETAIL);
    return this.openRoom(conn, ctx, {
      flags: f.flags,
      element: f.element,
      pingHint: f.pingHint,
      name: encodeText(f.name),
    });
  }

  /** ROOM_LEAVE: the host closes its open, unjoined room. A connection with no open room gets a non-closing no-room. */
  protected async onRoomLeave(conn: string, ctx: RelayCtx): Promise<void> {
    const prev = await this.claim(
      conn,
      ctx,
      (r) => r.st === 'room' && r.room !== null,
      (r) => Object.assign(r, { st: 'idle', room: null }),
    );
    if (prev === undefined || prev.room === null) return this.sendError(conn, ErrorCode.noRoom);
    const room = await this.getJson<RoomRec>(`room:${prev.room}`);
    if (room === undefined) return this.sendError(conn, ErrorCode.noRoom);
    if (room.host !== conn) return;
    await this.store.delete(`room:${prev.room}`);
    await this.dropLobbyRow(prev.room);
  }

  /** LOBBY_LIST: rows of this connection's simVersion and the asked flags, fresh, newest first, at most 20. */
  protected async onLobbyList(conn: string, rec: ConnRec, flags: number, ctx: RelayCtx): Promise<void> {
    const now = ctx.now();
    const rows: LobbyRowFrame[] = [];
    const live = (await this.lobbyItems())
      .filter(
        (i) =>
          i.row.simVersion === rec.sim &&
          i.row.flags === flags &&
          i.row.expMs > now &&
          i.row.seenMs + LOBBY_FRESH_MS > now,
      )
      .sort((a, b) => b.row.openedMs - a.row.openedMs || (a.code < b.code ? -1 : 1));
    for (const { code, row } of live.slice(0, LOBBY_MAX_ROWS)) {
      const name = decodeText(row.name);
      if (name === undefined) continue;
      rows.push({
        code,
        element: row.element,
        pingHint: row.pingHint,
        ageSec: Math.min(0xffff, Math.max(0, Math.floor((now - row.openedMs) / 1000))),
        name,
      });
    }
    await this.tx(conn, { t: 'lobbyRows', rows });
  }

  /**
   * A frame from a connection that hosts an open room: rewrites the row's `seenMs` when the stored one is older than 30 s. One
   * compare-and-set on the row's version, never retried and never a re-create, so a deleted row stays deleted.
   */
  protected async touchLobby(code: string, ctx: RelayCtx): Promise<void> {
    const item = await this.store.get(`${LOBBY_PREFIX}${code}`);
    if (item === undefined) return;
    const row = item.value as unknown as LobbyRow;
    if (ctx.now() - row.seenMs < LOBBY_SEEN_REFRESH_MS) return;
    await this.store.put(
      `${LOBBY_PREFIX}${code}`,
      { ...row, seenMs: ctx.now() },
      { ifVersion: item.version, expiresAtMs: row.expMs },
    );
  }

  /** Housekeeping: deletes the rows whose room has expired (the backend's own TTL deletion can lag by days). */
  protected async sweepLobby(ctx: RelayCtx): Promise<void> {
    for (const { code, row } of await this.lobbyItems())
      if (row.expMs <= ctx.now()) await this.dropLobbyRow(code);
  }
}
