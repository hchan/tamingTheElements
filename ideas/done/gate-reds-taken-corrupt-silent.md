---
status: done
added: 2026-12-02
---

# readTaken returns [] silently on a corrupt taken file

## Problem

`readTaken` in tools/ci/nightly-fix-gate-reds.ts returns `[]` with no output when `nightly-fix-gate-reds.json` is torn (invalid JSON) or not an array. `takeGateReds` then treats every open red as fresh, re-picks old reds, and rewrites the file with only the fresh items, so the taken history is lost for good.

## Proposed fix

On a parse error or non-array, write a stderr line naming the file and copy it aside as `<file>.corrupt-<stamp>` (stamp from the caller's nowIso, no clock in the module) before any rewrite. Flip the two `it.fails` (KNOWN-BUG:gate-reds-taken-corrupt-silent) to `it`.

## Test

`corepack pnpm exec vitest run tests/repo/nightly-fix-gate-reds-read-taken.test.ts`
