---
status: done
added: 2026-12-01
sim: no
---

# SLO nightly stage counts nights without a passing nightly

`slo:check` says "nightly not-run 1 night(s) in a row" while the last green (or known-red-only) nightly was 2026-11-27 (396f450). Count consecutive nights without a passing nightly (pass or known-red-only; red, killed, not-run and reportless nights all count) as the nightly SLO miss count. An important-tier pass counts as a pass; a rest-tier run does not.

Files: tools/ci/slo-logic.ts, tools/ci/slo-check.ts, tests/repo/slo-logic.test.ts. Test: red nights after a not-run night give the full count. slo.json thresholds unchanged. Expect the live count to rise.
