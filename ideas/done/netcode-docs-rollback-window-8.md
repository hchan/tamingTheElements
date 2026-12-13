---
status: done
added: 2026-12-12
priority: low
---

# Netcode docs: rollback window is 8, docs say 6

`ROLLBACK_WINDOW = 8` (src/core/net/limits.ts) but docs/NETCODE.md:41 and :66 and docs/ONLINE-PROTOCOL.md:247 still say window 6. NETCODE.md checklist lines ~70-71 list the lobby, connection quality indicator and reconnect as unchecked though they shipped (lobby-01..11 in done/, src/game/net/link-quality.ts, lobby-06 rejoin).

- **Files:** docs/NETCODE.md, docs/ONLINE-PROTOCOL.md, new tests/repo/netcode-doc-consts.test.ts
- **Goal:** fix the numbers and tick the shipped checklist items; leave historical measurements (NETCODE.md:82, ONLINE-MEASURE.md) and MULTIPLAYER-DESIGN.md (603 lines, out of scope; mention it in the report).
- **Test:** follow tests/repo/online-client-doc-consts.test.ts: read the number from limits.ts and assert the docs match.
- **Acceptance:** the test fails on current docs and passes after the edit; no src/core edits.
