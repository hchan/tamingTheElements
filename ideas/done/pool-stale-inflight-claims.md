---
status: done
added: 2026-12-01
---

# pool:check releases in-flight claims of merged or dead worktrees

## Problem

`pool:check --next --all` listed about 16 `in-flight <slug>: slug-only` rows, several for worktrees whose branch was already merged, whose path was gone, or for the main checkout itself. Stale claims hid launchable work silently.

## Proposed fix

`splitStaleClaims` (tools/ci/pool-check-next.ts) separates live claims from stale ones: worktree path missing; branch an ancestor of main (older than a 30 min grace so a fresh builder is not released); main-checkout claim older than 6 h. `--next` drops stale claims from the live set and prints `stale-claim <slug>: <reason>`.

## Test

tests/repo/pool-stale-inflight-claims.test.ts (merged, missing, old main-checkout, live, young cases).
