---
status: idea
priority: high
sim: no
added: 2026-12-14
---

# Red main 2026-12-14: new e2e specs broke three repo guards; redmain:fix message grows


Cause (PC gate unit lane, raw-20261214-211230-unit-bad231): specs added by Survival/hero-facing/p3d branches (f8f57b9, 5a2311b) inlined an rAF wait, were not mapped in tools/ci/touched-specs.json (6 orphans > 5) and were missing from e2e-durations.json (11 > 10). gate:fast did not run those repo tests for a spec-only change, so main went red and froze.
Fix: this branch (migrate to `frames`, map the specs, add durations entries; the three guard tests fail without it).

Follow-ups:
- gate:fast should run tests/repo/touched-specs.test.ts and e2e-inline-raf-guard.test.ts whenever tests/e2e/*.spec.ts is added or changed (process guard).
- `redmain:fix` status text repeats "needs-human:" once per tick (tools/ci: prefix is re-wrapped each pass); dedupe with a test.
- Nightly claude env: remove apiKeyHelper from ~/.config/tte/claude-env (managed settings block, nightly:status "blocked").
