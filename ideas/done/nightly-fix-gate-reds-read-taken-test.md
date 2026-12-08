---
status: done
added: 2026-12-02
---

# readTaken in nightly-fix-gate-reds has no unit test

## Problem

`readTaken` (tools/ci/nightly-fix-gate-reds.ts) reads the "taken" file that records which PC-gate red runIds the fix loop already picked. It had no direct test. Last night the fix loop picked stale reds (ade2aee, 0a58953, 5c850d7). Real bug found while reading: a corrupt or torn file (invalid JSON, or valid JSON that is not an array) returns `[]` silently, with no stderr line. `takeGateReds` then treats every open red as fresh (re-picks old ones) and rewrites the file with only the fresh items, so the old taken list is lost for good.

## Proposed fix

Cover missing file, valid set and corrupt file in tests (done in tests/repo/nightly-fix-gate-reds-read-taken.test.ts). The bug is pinned as `it.fails` (KNOWN-BUG:gate-reds-taken-corrupt-silent): a corrupt file must write a stderr line, and `takeGateReds` must not overwrite a corrupt file. Fix: on a parse error or non-array, write a `taken file unreadable` line to stderr and keep the bad file as `.corrupt` before rewriting; then flip the `it.fails` to `it`.

## Test

`corepack pnpm exec vitest run tests/repo/nightly-fix-gate-reds-read-taken.test.ts`
