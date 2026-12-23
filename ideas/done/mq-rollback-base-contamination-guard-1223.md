---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---
# Branches cut from main inside a merge-queue rollback window carry rolled-back commits

Measured 2026-12-23 08:30: merge:queue rc=21 moves main back after a red merge. A worktree created from main inside that window (roll-kindrel-durrok-clean-1223, and the arcade-charge rotation builder) kept commits 37563969d/1668fdfdc (boot-profile spec, rolled back), so their check:builder failed on tests/repo/e2e-raw-waits.test.ts after a 10 min PC run, a red outside their diff. Fix: merge:queue records each rolled-back commit range (e.g. tte-gate/mq-rolled-back.txt); mq-add and `pool:check --claim --launched` refuse a branch whose history contains a recorded rolled-back commit that is not on main, printing the cherry-pick recovery. Test: a repo test with a temp repo that fails on a branch carrying a recorded rolled-back sha.

## Outcome

mq-add-guard.ts and merge:queue already refused rolled-back merges after the PC run; the gap was the 10 min PC run itself. `check:pc` now runs tools/ci/base-contamination.ts before the submit (recorded rc=21 tips in mq-reverted-shas.txt plus merges in main's reflog, not on main, present in HEAD) and exits 86 (`CHECK_PC_BASE_CONTAMINATED`, tools/ci/mq-rc.ts) with a reset-to-main-and-cherry-pick hint. Test: tests/repo/check-pc-base-contamination.test.ts.
