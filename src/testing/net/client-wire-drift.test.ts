import { describe, expect, it } from 'vitest';
import { ErrorCode, FrameType as CoreFrameType } from '../../core/relay';
import * as clientErrors from '../../game/net/ws/relay-errors';
import {
  LOBBY_LIST_TYPE,
  LOBBY_ROWS_TYPE,
  ROOM_JOIN_TYPE,
  ROOM_LEAVE_TYPE,
  ROOM_OPEN_TYPE,
} from '../../game/net/ws/lobby-protocol';
import { FrameType as ClientFrameType } from '../../game/net/ws/wire';

/** The client keeps hand-written copies of relay wire codes (game code may not import src/core/relay). This pins them to core. */

/** ERR_BAD_FRAME -> badFrame. */
function camel(errName: string): string {
  return errName
    .slice('ERR_'.length)
    .toLowerCase()
    .replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
}

/** Client ERR_* with no core ErrorCode member yet (core stops at 0x000c; chat and rematch codes are client-only copies). */
const CLIENT_ONLY_ERRORS = ['ERR_CHAT_LIMIT', 'ERR_CHAT_UNDELIVERED', 'ERR_NO_REMATCH'];

describe('client wire constants match src/core/relay', () => {
  it('every client FrameType key equals the core value', () => {
    const core: Record<string, number> = CoreFrameType;
    for (const [key, value] of Object.entries(ClientFrameType)) {
      expect(core[key], `FrameType.${key}`).toBe(value);
    }
  });

  it('ROOM_JOIN_TYPE equals core FrameType.roomJoin', () => {
    expect(ROOM_JOIN_TYPE).toBe(CoreFrameType.roomJoin);
  });

  it('each client ERR_* equals the matching core ErrorCode member', () => {
    const core: Record<string, number> = ErrorCode;
    const errs = Object.entries(clientErrors).filter(([k]) => k.startsWith('ERR_'));
    expect(errs.length).toBeGreaterThan(0);
    const unmatched: string[] = [];
    for (const [name, value] of errs) {
      const member = camel(name);
      if (!(member in core)) {
        unmatched.push(name);
        continue;
      }
      expect(core[member], name).toBe(value);
    }
    expect(unmatched.sort()).toEqual([...CLIENT_ONLY_ERRORS].sort());
    // Every core ErrorCode must have a client copy.
    const clientNames = new Set(errs.map(([k]) => camel(k)));
    for (const member of Object.keys(core))
      expect(clientNames.has(member), `client copy of ErrorCode.${member}`).toBe(true);
  });

  it('lobby frame types 0x24-0x27 collide with no core FrameType', () => {
    const lobby = [LOBBY_LIST_TYPE, LOBBY_ROWS_TYPE, ROOM_OPEN_TYPE, ROOM_LEAVE_TYPE];
    expect(lobby).toEqual([0x24, 0x25, 0x26, 0x27]);
    const coreValues = new Set<number>(Object.values(CoreFrameType));
    for (const t of lobby) expect(coreValues.has(t), `0x${t.toString(16)}`).toBe(false);
  });
});
