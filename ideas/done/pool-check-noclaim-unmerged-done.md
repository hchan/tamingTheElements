---
status: done
added: 2026-12-02
---
# pool:check without --claim misses work done on an unmerged branch

## Problem
Observed 2026-12-02 05:13: `pool:check training-ghost-label-wraps --sim no` (no `--claim`) printed `code 0, launchable`. Minutes later the `--claim` run on the same slug exited 10 ("done on unmerged branch ... (awaiting merge)"). Same for repo-tests-need-local-git-identity. The coordinator vets briefs with the no-claim form, so two builders were launched for finished work.

## Proposed fix
In tools/ci/pool-check.ts the plain path uses `slugDoneReason` only; `claimDoneReason` also checks `queued(slug)`. Make the plain path reuse `claimDoneReason` so both forms give exit 10 with the same reason.

## Test
Unit test in tests/repo injecting a `queued` hit: no-claim verdict is 10 with the "done on unmerged branch" reason. Fails on old code.
