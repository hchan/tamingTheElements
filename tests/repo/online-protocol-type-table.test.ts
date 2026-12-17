import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FrameType } from '../../src/core/relay/constants';
import { LOBBY_LIST_TYPE, LOBBY_ROWS_TYPE, ROOM_JOIN_TYPE, ROOM_LEAVE_TYPE, ROOM_OPEN_TYPE } from '../../src/game/net/ws/lobby-protocol';
import { REMATCH_NOTICE_TYPE, REMATCH_OFFER_TYPE } from '../../src/game/net/ws/rematch-protocol';

const SNAKE = (s: string): string => s.replace(/([A-Z])/g, '_$1').toUpperCase();

/** Type byte to NAME. FrameType camelCase keys become SNAKE_CASE; lobby and rematch constants are added by name. */
function codeTable(): Map<number, string> {
  const m = new Map<number, string>();
  for (const [k, v] of Object.entries(FrameType)) m.set(v, SNAKE(k));
  m.set(LOBBY_LIST_TYPE, 'LOBBY_LIST');
  m.set(LOBBY_ROWS_TYPE, 'LOBBY_ROWS');
  m.set(ROOM_OPEN_TYPE, 'ROOM_OPEN');
  m.set(ROOM_LEAVE_TYPE, 'ROOM_LEAVE');
  m.set(REMATCH_OFFER_TYPE, 'REMATCH_OFFER');
  m.set(REMATCH_NOTICE_TYPE, 'REMATCH_NOTICE');
  return m;
}

function docTable(): Map<number, string> {
  const md = readFileSync('docs/ONLINE-PROTOCOL.md', 'utf8');
  const m = new Map<number, string>();
  for (const r of md.matchAll(/^\| `0x([0-9A-Fa-f]{2})` \| ([A-Z_]+) \|/gm)) m.set(parseInt(r[1] as string, 16), r[2] as string);
  return m;
}

describe('docs/ONLINE-PROTOCOL.md "All frames" table', () => {
  it('ROOM_JOIN constant agrees with FrameType', () => { expect(ROOM_JOIN_TYPE).toBe(FrameType.roomJoin); });
  it('every code frame type has a matching doc row', () => {
    const doc = docTable();
    for (const [t, name] of codeTable()) expect(doc.get(t), `0x${t.toString(16)} ${name}`).toBe(name);
  });
  it('every doc row names a frame type defined in code', () => {
    const code = codeTable();
    for (const [t, name] of docTable()) expect(code.get(t), `doc row 0x${t.toString(16)} ${name}`).toBe(name);
  });
});
