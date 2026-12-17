---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# online-client-open-points-drift

## Goal

`docs/ONLINE-CLIENT.md` "Open points for the spec" (~lines 105-109) is stale: `docs/ONLINE-PROTOCOL.md` section 7 states both resume rules, and `decodeLobby` now lives in `src/game/net/ws/lobby-codec.ts`, not `online-client.ts`. Replace the section with one resolved line pointing at those places.

## Test

`tests/repo/online-client-doc-consts.test.ts` (exists): add a case that every "`sym` in `file.ts`" pair in the doc resolves (file exists and contains the symbol).

## Acceptance

No stale open points remain; the new case fails on the old text.
