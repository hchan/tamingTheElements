---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Test tautology scan, pass 15

Scope: tests/repo files not touched by earlier scan branches. Eleven `.every(...)` assertions that passed on an empty array now have a non-empty guard first: ci-tools, fun-gates, fun-report-pure, gate-fast, pool-claim-batch, sprite-sheets, assets-manifest, balance-gate (partnerOffsets length), ability-usage, run-ledger-verify-files, slo-logic (gateMisses must be non-empty).

Proved red by mutation (reverted with `git checkout -- tools`): evaluateGates returning [], runClaimBatch returning no results, partnerOffsets returning [] each fail the new assertions in fun-gates, pool-claim-batch and balance-gate. The other guards are tightenings, not proved red.
