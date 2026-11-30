---
status: done
added: 2026-11-28
---

# Push alarm and coord:show must notice a push after the failed night

`coord:show` and the push-alarm hooks kept saying "NOT PUSHED: claude failed (exit 1)" from the 02:00 status file after origin/main had moved (manual push at 10:13) and the cause was fixed, so the coordinator hesitated on sim work.

Fix: compare the status file with the local origin/main ref only (no fetch). When origin/main is newer than the status file, or the status sha is an ancestor of origin/main, print `pushed since (<sha>, <time>); status stale` plus whether the last nightly itself passed, instead of NOT PUSHED. The nightly status text names its age. Files: tools/ci/nightly-status.ts, tools/ci/coord-state.ts, .claude/hooks/push-alarm.mjs and their tests.

Shipped: commits 8057dd355 and db921def7 (in main, 2026-11-28).
