---
status: done
priority: medium
added: 2026-12-13
---

# stop-agent-pool hook test red in the c7e7fa5 precheck: not reproducible, test file removed

## Finding

The precheck gate:commit record at c7e7fa5 (2026-12-02) lists `tests/repo/stop-agent-pool-hook.test.ts > never blocks when load1 >= 27 or battery < 10%`
failing with "expected 2 to be +0", together with 8 sibling tests in the same file (several with the message
"SLO gate: slo-status.json is older than 15 min").

On main (10d8f9024) the file does not exist: commit 547c262f6 (2026-12-09, remove-flaky-tests) deleted it (498 lines), and
`git ls-files tests/repo | grep stop-agent` is empty. The removal is not an ancestor of c7e7fa5, so the stale record predates it.
There is nothing left to run or fix; no source change was made.

## Cause (read from the hook, not edited)

`.claude/hooks/stop-agent-pool.sh` runs the SLO gate before the load and battery checks and exits 2 when
`<git common dir>/tte-gate/slo-status.json` is older than 15 min (the "older than 15 min" message). The tests that did not set
`TTE_SLO_DIR` (only the SLO describe block did) read the host's real file, so exit 2 came from host state, not from load or battery.
This matches ideas/done/stop-hook-test-host-env.md. Any future stop-hook test must set `TTE_SLO_DIR` to a fresh temp dir.
