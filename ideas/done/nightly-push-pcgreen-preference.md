---
status: done
added: 2026-12-11
priority: high
sim: no
size: S
---

# Nightly push prefers a PC green over a young failing target

Owner order: the nightly must push at 02:00 too. `pickFromRuns` (tools/ci/nightly-push-history.ts) replaced the last clean run with the PC green `lastGreenSha` only when that run was older than 48 h, so a young failing target (c83d951, gate:commit lint-red) was reused. Now a PC green that descends the last green run and origin/main, is an ancestor of main and is at most 48 h old (commit time) wins at any target age. Test: tests/repo/nightly-push-pcgreen.test.ts.

Result (2026-12-11): done, merged as b562bf22c; tests/repo/nightly-push-pcgreen.test.ts green.
