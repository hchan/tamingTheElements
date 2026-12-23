---
status: done
added: 2026-12-23
priority: medium
size: S
sim: no
class: chore
---

# Nightly submit-retry log lines carry time and status

## Findings

`~/Library/Logs/dev.tte.nightly-e2e-submit-retry1.log` and `retry2.log` repeat `nightly: precheck retry: no failed precheck or stale-target skip recorded, skip` (older lines: `no failed precheck recorded, skip`) night after night. No time, no status sha, no main sha: nobody can tell which night a line belongs to or whether the retry read the right status.

## Plan

Every line `submitRetryOn` (tools/ci/nightly-e2e.ts) prints starts with the local OS time (`localOffsetMin` shift, `YYYY-MM-DD HH:MM`) and names the status it read: `status <state> <sha7> "<reason>"` or `status none`. One helper, `retryLogLine` in tools/ci/nightly-precheck-retry.ts. nightly-e2e.ts is at its line cap: no net lines.

## Outcome

Shipped: `retryLogLine` in tools/ci/nightly-precheck-retry.ts, used for every `submitRetryOn` line in tools/ci/nightly-e2e.ts. Test: tests/repo/nightly-e2e-retry-offset.test.ts ("log lines carry time and status").
