---
status: done
priority: low
added: 2026-12-13
---

# Spawn timeouts: tsx bad-flag CI tool tests

Added `timeout: 60_000` (30_000 for git, 120_000 for depcruise) to the spawn calls in 12 tests/repo tests (tools-unknown-flag-c,
fun-noise-cli, always5-metrics, ideas-report-cli, scout-brief-check, idea-audit, idea-relink-cli, mjs-tools-argv, ability-icons,
changed-files, depcruise-transpiler, known-red-load) and removed them from `LEGACY_OFFENDERS` in
`tests/repo/spawn-timeout-guard.test.ts`. No assertion changed. The guard failed with the entries removed and passes after.
