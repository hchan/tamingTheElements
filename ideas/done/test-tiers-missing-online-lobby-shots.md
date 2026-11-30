---
status: done
added: 2026-11-30
priority: medium
sim: no
size: S
blocked-by: none
parent: online-lobby
---

# test-tiers.json lacks online-lobby-shots.spec.ts

`tests/repo/test-tiers.test.ts` ("has a per-file tier for every e2e spec") fails on main: `tests/e2e/online-lobby-shots.spec.ts` has no entry in `tools/ci/test-tiers.json`. Found by gate:commit in lobby-panel-clipped-last-row-600 (red also without that diff). Add the entry (shots spec, low tier).
