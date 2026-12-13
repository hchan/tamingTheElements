---
status: done
priority: low
added: 2026-12-13
---

# Spawn timeouts: ideas, docs and tools tests

Added `timeout: 60_000` to the spawn calls in 12 tests/repo tests (docs-ideas-links, docs-pnpm-scripts, docs-vitest-projects,
repo-map, idea-move-keeps-front-matter, idea-move-stale-args, ideas-stale, scout-already-done-check, slo-check,
slo-check-prints-exit, slo-check-startedat-ack-argv, tools-ci-cli-referenced) and removed them from `LEGACY_OFFENDERS` in
`tests/repo/spawn-timeout-guard.test.ts`. No assertion changed. The guard failed with the entries removed and passes after.
