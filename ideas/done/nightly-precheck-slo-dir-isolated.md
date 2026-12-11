---
status: done
added: 2026-12-10
---

# Nightly precheck gets an isolated TTE_SLO_DIR

`nightly-push.ts` gives its gate child a fresh empty `TTE_SLO_DIR` because the live `slo-status.json` is stale at push time. The 23:00 precheck in `tools/ci/nightly-e2e.ts` ran `gate:commit` without it, so the same stale file could turn the precheck red (final for the night). `precheck` now creates a fresh empty dir under the repo `.scratch/` for the `gate:commit` child and removes it afterwards, even on throw. Test: `tests/repo/nightly-e2e-precheck-slo-dir.test.ts`.
