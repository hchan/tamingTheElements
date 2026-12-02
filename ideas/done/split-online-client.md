---
status: done
added: 2026-12-01
---

# Split online-client.ts

## Problem

`src/game/net/ws/online-client.ts` is 356 lines. Timings, chat helpers, inbound frame sorting and the reconnect verdicts are pure logic mixed into the stateful `OnlineClient` class, so they can only be tested through a fake socket.

## Proposed fix

Move the pure chunk into `src/game/net/ws/online-client-parts.ts` (timing constants, `ChatIn`/`ChatRefused`, `chatFrameFor`, `nextChatSeq`, `chatLineIn`, `classifyInbound`, `redialIsFinal`, `jitteredMs`). `online-client.ts` re-exports the public names so imports elsewhere stay unchanged. No behaviour change.

## Test

`online-client-parts.test.ts` covers each moved helper; breaking one (for example `redialIsFinal` ignoring 401) fails it. Existing `src/game/net/ws` tests stay green.
