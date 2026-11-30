---
status: done
added: 2026-11-30
---

# wait-until probe-kill test red under concurrent runs

Size S, sim: no. `tests/repo/wait-until.test.ts` "kills a probe that spawned its own child" failed with `expected +0 to be 1` on the PC unit gate.

Cause (measured): the test ran `pgrep -f 'sleep 65'`, a machine-wide pattern, so any concurrent run of the same test (other worktree, PC gate) matched. Four parallel runs on the Mac: all four red; one run alone: green. `tools/ci/wait-until.sh` itself kills the probe group correctly.

Fix: unique sleep duration per test process (`100000 + pid`) in the test only.
