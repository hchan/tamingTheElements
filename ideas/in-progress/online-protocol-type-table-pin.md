---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# Pin the ONLINE-PROTOCOL "All frames" type table to the code

The table in docs/ONLINE-PROTOCOL.md section 4 lacked `0x28` REMATCH_OFFER and `0x29` REMATCH_NOTICE (defined in section 4c and `src/game/net/ws/rematch-protocol.ts`). Add both rows, export the two rematch type constants, and add `tests/repo/online-protocol-type-table.test.ts`, which compares every `| 0xNN | NAME |` row with `FrameType`, the lobby `*_TYPE` constants and the rematch constants, both directions. No src/core change.
