---
status: done
added: 2026-12-08
---
# tools-ci-hour-ms

Dedupe the one-hour constant in tools/ci: one `HOUR_MS` in `tools/ci/time-units.ts` replaces `const H = 3_600_000` in commit-pipeline.ts, e2e-runs.ts, pc-greens.ts and the local `HOUR_MS` in slo-logic.ts. Frozen files (gate.ts, merge-queue*, nightly-push*, nightly-fix*, nightly-e2e.ts, coord-tick*, pool-check*, pool-done.ts) untouched.
