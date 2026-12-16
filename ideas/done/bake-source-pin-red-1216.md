---
status: done
added: 2026-12-16
sim: no
priority: high
---
# Re-record bake source pin (bake-source-pin-red-1216)

Cause: commit 07f5d13a3 edited a comment in src/game/assets/sheet-spec.ts, which is in the hashed baker set, so tests/repo/bake-source-pin.test.ts:50 failed.

Re-recording the pin (`tsx tools/assets/bake-source-hash.ts --record`, no BAKE_VERSION bump) was needed because a comment-only edit changed the hashed file and cannot alter baked pixels. 07f5d13a3 is the only commit touching the hashed files since 765854aaf.
