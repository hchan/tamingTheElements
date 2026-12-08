---
status: done
added: 2026-12-01
---

# Drop unused exports in online-quick logic, model, mount

## Problem

Exports in src/game/app/online-quick-logic.ts, online-quick-model.ts and online-quick-mount.ts were not imported by any other file, which widens the public surface of src/game/app for nothing.

## Proposed fix

Drop the `export` keyword from the unused names in src/game/app/online-quick-logic.ts, online-quick-model.ts and online-quick-mount.ts.

## Test

No test added; typecheck, lint and the existing tests cover the change.

Done: 2026-12-01, dropped export on the 8 names (PeerEvent, ReconnectedEvent, ErrorEvent, FailureView, MatchCheck, RestStore, QuickExtras, QuickExtrasOptions); no outside users.
