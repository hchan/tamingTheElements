---
status: done
added: 2026-12-01
sim: no
size: S
---

# Nightly e2e targets the newest green

## Problem
`tools/ci/nightly-e2e.ts:163-186` picks its target from `lastGreenSha` and the status history. When the history rotates out the pass row the nightly falls back to the tip of main, which may be red. The owner wants the nightly e2e to target the newest green commit.

## Fix
Done: `targetInput` in tools/ci/nightly-e2e.ts first takes the newest PC green row of the run ledger (`newestGreen` of tools/ci/pc-greens.ts), with its exact `finishedAt`, and applies the same guards (24 h, 60 commits, ancestor, same-sha skip, `TTE_NIGHTLY_TARGET=tip`). The `lastGreenSha`/history lookup stays as the fallback when the ledger has no green row. `pc:greens` now also marks the sha of the current nightly-status.json as nightly.

## Test
tests/repo/nightly-target-ledger.test.ts (fails without the change): Status history has rotated out the pass row but the ledger still has it: the nightly targets that green sha, not the tip. With no ledger rows the old fallback still applies.
