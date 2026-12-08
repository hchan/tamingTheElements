---
status: done
added: 2026-12-02
---

# Pin recentOwnClaim (launch pacing re-claim recognition)

## Problem

`recentOwnClaim` in `tools/ci/pool-pacing.ts` decides whether a `pool:check --claim` is a re-claim of a slug that already holds a recent claim (never paced). No test names it. Pacing refusals (exit 19) left most builder claims unrecorded on 2026-12-01 night, so a silent change to this window or key lookup would be invisible.

## Proposed fix

Add `tests/repo/pool-pacing-recent-own-claim.test.ts` with fixed timestamps: same slug inside the window (any worktree), just under and exactly at the window edge, older than the window, another slug only, empty slug, empty claims.

## Test

`corepack pnpm exec vitest run tests/repo/pool-pacing-recent-own-claim.test.ts`; mutation: flip `<` to `>=` on the window comparison and the boundary case fails.
