---
status: done
added: 2026-12-24
priority: medium
class: bug
---

# A stale-claim pass keeps the claim of a builder that has not committed yet

## Problem

`pool:check --next` and `--release-stale` release a claim older than the 30 min grace whose worktree HEAD is an ancestor of
main. A builder that is still working but has not committed yet has exactly that HEAD, so its claim is dropped while it is
live and another builder can take the same files.

## Proposed fix

A merged-looking claim is not stale while a live process has its cwd inside the worktree (`pidsInside`, one process scan per
pass) or the worktree has uncommitted work, untracked non-ignored files included. If either probe fails, keep the claim.
Clean, idle, merged worktrees are still released.

## Test

`tests/repo/pool-check-stale-claim.test.ts`: live process, dirty tree, untracked file, clean idle merged worktree (released),
probe failure (kept).

## Outcome

Fixed (2026-12-24). The rule now: a claim older than the 30 min grace whose worktree HEAD is in main is stale only when the
worktree has no uncommitted work (tracked or untracked, ignored files aside) and no live process with its cwd inside it. A
failed `git status` or process scan keeps the claim. The other stale reasons (worktree gone, orphan, old main-checkout claim)
are unchanged, and a kept claim still expires after 6 h (`CLAIM_STALE_MS`).

- `StaleClaimProbe.inUse`, implemented by `staleProbe` (tools/ci/pool-claim-store.ts) with one `lsof` scan per pass.
- A long-lived helper (dev server, `tail`) left in a finished worktree keeps its claim until the merge queue releases it on
  landing, or the 6 h expiry.

Test: `tests/repo/pool-check-stale-claim.test.ts`.
