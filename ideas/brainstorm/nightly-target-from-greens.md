---
status: idea
added: 2026-12-01
sim: no
size: S
blocked-by: pc-greens-command
---

# Nightly e2e targets the newest green

blocked-by: pc-greens-command

## Problem
`tools/ci/nightly-e2e.ts:163-186` picks its target from `lastGreenSha` and the status history. When the history rotates out the pass row the nightly falls back to the tip of main, which may be red. The owner wants the nightly e2e to target the newest green commit.

## Proposed change
Use `greensFrom` / `newestGreen` from `tools/ci/pc-greens.ts` to take the newest PC pass row, with its exact `finishedAt`. Fall back to the `lastGreenSha` lookup only when no green row exists.

## Test
Status history has rotated out the pass row but the ledger still has it: the nightly targets that green sha, not the tip. With no ledger rows the old fallback still applies.
