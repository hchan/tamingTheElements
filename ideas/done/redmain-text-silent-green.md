---
status: done
added: 2026-12-02
---

# redmainText prints idle/fine for a wrong-schema or days-old red-main state

## Problem

`redmainText` (tools/ci/coord-state.ts) feeds the coordinator's `== redmain ==` line. JSON that parses but has a wrong or missing `schema` (`{}`, `null`, `[]`, schema 2) became the empty status and printed `idle rounds 0 (updated age unknown)`, which reads as green. A non-idle state (for example `fixing`) with an `updatedAt` days old printed with no stale marker, so a dead fixer looked alive.

## Proposed fix

Return `UNREADABLE: ... schema` when the parsed value is not an object with `schema === 1`. Prefix `STALE ` when the state is not `idle` and `updatedAt` is older than `REDMAIN_STALE_MS` (4 h, as other slot ages).

## Test

tests/repo/coord-state-redmain-text.test.ts: the two former `it.fails` (KNOWN-BUG:redmain-text-silent-green) are now plain `it`; checked failing without the fix.
