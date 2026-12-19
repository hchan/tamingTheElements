import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LOBBY_CAP_BIT, LOBBY_MAX_ROWS, LOBBY_NAME_DETAIL, LOBBY_NAME_MAX, LOBBY_POLL_MIN_MS, MAX_PUBLIC_ROOMS } from '../../src/game/net/ws/lobby-protocol';
import { REMATCH_CAP_BIT } from '../../src/game/net/ws/rematch-protocol';
import { REMATCH_OFFER_TIMEOUT_MS, REMATCH_PAIR_TIMEOUT_MS } from '../../src/game/app/online-rematch';

// docs/ONLINE-PROTOCOL.md sections 4b and 4c quote lobby and rematch numbers; this pins them to the constants.
const full = readFileSync('docs/ONLINE-PROTOCOL.md', 'utf8');
const sec = (from: string, to: string): string => full.slice(full.indexOf(from), full.indexOf(to));
const doc4b = sec('### 4b.', '### 4c.');
const doc4c = sec('### 4c.', '## 5.');
const s = String;

describe('ONLINE-PROTOCOL.md 4b lobby numbers', () => {
  it.each([
    [`\`nameLen\` outside 1 to ${s(LOBBY_NAME_MAX)}`],
    [`detail 0x${LOBBY_NAME_DETAIL.toString(16)}`],
    [`About ${s(MAX_PUBLIC_ROOMS)} public rooms`],
    [`at most ${s(LOBBY_MAX_ROWS)}, no paging`],
    [`every ${s(LOBBY_POLL_MIN_MS / 1000)} s`],
    [`\`caps\` bit ${s(Math.log2(LOBBY_CAP_BIT))} (value ${s(LOBBY_CAP_BIT)})`],
  ])('doc contains %s', (t) => {
    expect(doc4b).toContain(t);
  });
});

describe('ONLINE-PROTOCOL.md 4c rematch numbers', () => {
  it.each([
    [`\`caps\` bit ${s(Math.log2(REMATCH_CAP_BIT))} (value ${s(REMATCH_CAP_BIT)})`],
    [`own ${s(REMATCH_OFFER_TIMEOUT_MS / 1000)} s offer and ${s(REMATCH_PAIR_TIMEOUT_MS / 1000)} s pairing timeouts`],
  ])('doc contains %s', (t) => {
    expect(doc4c).toContain(t);
  });
});
