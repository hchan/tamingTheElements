---
status: done
added: 2026-12-01
---

# SLO table and evaluator (gate-miss process fix, T1)

`tools/ci/slo.json` (one row per stage: gate, nightly, push, merge, lanes), pure `tools/ci/slo-logic.ts` and `pnpm slo:check`
(`tools/ci/slo-check.ts`, writes `tte-gate/slo-status.json`; exit 0/30/31/32; `--ack`, `--drill`, `--json`). Tests: `tests/repo/slo-logic.test.ts`
replaying `tests/repo/fixtures/slo/2026-12-01.json`. The lanes row is "unknown" until T4 adds a lane snapshot.
