---
status: done
added: 2026-12-23
priority: medium
size: S
sim: no
class: process
---

# Nightly fix status names every failing gate test

The fix loop keeps only the last 40 lines of a red `gate:commit` on the merge commit (`gateTail`), so failing test names outside the tail are lost.
Store `gateFails` (tools/ci/nightly-gate-fails.ts) on the fix status and print it in `nightly:status` like the push status does; also set it on the
precheck-red path in tools/ci/nightly-push.ts when that file stays at or under 500 lines.
Test: tests/repo/nightly-fix-gate-fails.test.ts.

## Outcome

Done: the fix status stores `gateFails` and `describeFix` (`nightly:status`) prints it; the precheck-red path in tools/ci/nightly-push.ts sets it too (file stays at 495 lines, from the tail only, as no full output exists there). Test: tests/repo/nightly-fix-gate-fails.test.ts.
