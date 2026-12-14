---
status: done
priority: low
added: 2026-12-14
---

# Record the arcade local 87 reverify result

## Problem

The nightly reverify result for the local-87 spec was recorded in `reverify-status.json` but never read back. `nightly:status` ignored that file, so a red or ok reverify was invisible in the morning view. Separately, `readDoneIdeas` in `tools/ci/nightly-e2e.ts` (585 lines) selected done ideas with `git log --since=<finishedAt>` and `findDoneIdea` compared commit dates to the run time, instead of using the run's sha. A fix merged around the run (or with a skewed commit date) was attributed wrongly.

## Proposed fix

Move `readDoneIdeas` into the new `tools/ci/nightly-done-ideas.ts` and list ideas with `git log <run sha>..main` when the run sha is a full hash (clock fallback otherwise). `findDoneIdea`/`makeFixedBy` take a `bySha` flag that skips the date compare. Add `reverifyLines`, which `nightly:status` prints from `reverify-status.json` (outcome, time, B and S shas, specs; missing and broken files named). nightly-e2e.ts shrinks.

## Test

`tests/repo/nightly-done-ideas-reverify.test.ts`: the git range uses the sha, not `--since`; a done idea dated before the run counts only with `bySha`; `reverifyLines` shows the status, and reports a missing or unreadable file. It fails without the new module.
