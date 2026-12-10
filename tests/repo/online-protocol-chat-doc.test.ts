import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHAT_FRAME_MAX, CHAT_MAX_BYTES, CHAT_MAX_PER_SENDER } from '../../src/game/net/ws/chat-rules';

// docs/ONLINE-PROTOCOL.md quotes the chat limits as numbers; this pins them to the constants so a change to one fails here.
const doc = readFileSync('docs/ONLINE-PROTOCOL.md', 'utf8');

describe('ONLINE-PROTOCOL.md chat limits', () => {
  it('frame max is the 4-byte header plus the text max', () => {
    expect(CHAT_FRAME_MAX).toBe(4 + CHAT_MAX_BYTES);
  });

  it.each([
    [`\`n u8\` (1-${String(CHAT_MAX_BYTES)})`],
    [`4 + ${String(CHAT_MAX_BYTES)} = ${String(CHAT_FRAME_MAX)}`],
    [`\`n\` 1-${String(CHAT_MAX_BYTES)}, so the largest frame is ${String(CHAT_FRAME_MAX)} bytes`],
    [`at most ${String(CHAT_MAX_PER_SENDER)} lines per match`],
    [`${String(CHAT_MAX_PER_SENDER + 1)}st line from this sender`],
    [`over ${String(CHAT_FRAME_MAX)} bytes or \`n\` over ${String(CHAT_MAX_BYTES)}`],
    [`${String(CHAT_MAX_PER_SENDER)}-line cap`],
  ])('doc contains %s', (s) => {
    expect(doc).toContain(s);
  });
});
