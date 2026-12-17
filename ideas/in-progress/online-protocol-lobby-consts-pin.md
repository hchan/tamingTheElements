---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# Pin the lobby and rematch numbers in ONLINE-PROTOCOL.md 4b and 4c

Sections 4b and 4c quote name length 1-16, 20 rows, detail 0x2600, about 200 rooms, a 5 s poll, caps bits 2 and 4 and the 15 s and 5 s rematch timeouts. Add `tests/repo/online-protocol-lobby-doc.test.ts` pinning each to `lobby-protocol.ts`, `rematch-protocol.ts` and `online-rematch.ts` (source text for un-exported constants, no re-exports). Test and this file only; no src, sim, golden or baseline change.
