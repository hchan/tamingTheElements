---
status: done
added: 2026-12-02
---

# PC job records tested sha

## Problem

Router lines read "requested <sha>, ran unknown": the generated job.sh never wrote the checked-out commit to status.json (only the client-side job/meta.json, which is not fetched), so the router could not tell which tree the PC tested.

## Proposed fix

job.sh runs `git rev-parse HEAD` after the checkout and writes `sha` and `shaReason` into every status.json; a failed checkout records the reason. The router prints the reason instead of a bare "unknown". Done in tools/ci/pc-job.ts, e2e-run-sha.ts, e2e-route-remote.ts, e2e-route.ts. No ctl.py change; job.sh is generated per job, so `pnpm gpu:setup` need not be rerun.

## Test

tests/repo/pc-job-tested-sha.test.ts.
