---
status: idea
added: 2026-12-02
---
# pool:check --next: end-to-end test of the stale-ideas line

## Problem
The stale-ideas summary line is tested only through its pure functions (`staleIdeasLine`, `orderNextLines`). A regression in the merged-unmoved detection at tools/ci/pool-check.ts ~530 (the `unmoved(slug)` git-log lookup) would leave the line silently missing.

## Proposed fix
Test-only: build a fixture repo where `ideas/brainstorm/foo.md` exists and main has a merge commit whose subject ends `(foo)`; run the `--next` path and assert the first line starts `stale-ideas 1: foo`; add a control without the merge.

## Test
tests/repo/pool-next-stale-ideas-cli.test.ts.
