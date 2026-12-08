---
status: done
added: 2026-11-29
sim: no
---

# Relax the NOT PUSHED sim hold on a green PC gate

Goal: `pool:check --next` no longer holds sim ideas for a NOT PUSHED night when the PC gate has a green `gate:commit` (`lastGreenSha`) that is on main, not on origin/main, and within 30 commits of main HEAD. The explicit owner hold (`TTE_SIM_HOLD=1`, `.claude/sim-hold.on`) still applies; with no green record the hold stays.

Acceptance: `greenGateLiftsNotPushed` and `simHoldFor` in `tools/ci/pool-check-next.ts`, tested in `tests/repo/pool-check.test.ts`; `.claude/rules/coordinator-loop.md` rule 8 states the lift.
