---
status: done
added: 2026-12-01
sim: no
size: S
---
# Fix stale rooms.ts reference in docs/WEBRTC-PLAN.md

## Problem
docs/WEBRTC-PLAN.md line 186 names `rooms.ts` as the shared pure-rules module. That file no longer exists: rules live in `src/core/relay/rooms-rules.ts` and codes in `src/core/relay/constants.ts`.

## Proposed fix
Point line 186 at `rooms-rules.ts`. No other docs/ file except docs/ONLINE-PROTOCOL.md (held by another branch, not edited here) mentions `rooms.ts`.

## Test
`git grep -n '\brooms\.ts\b' docs/` before (4 hits) and after (only docs/ONLINE-PROTOCOL.md); docs repo tests stay green.
