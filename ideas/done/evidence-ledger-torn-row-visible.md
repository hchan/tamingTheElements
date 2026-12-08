---
status: done
added: 2026-12-02
---

# Evidence ledger: a torn or unparsable row must not vanish silently

## Problem

`readEvidence` in tools/ci/evidence.ts (the `catch { /* skip */ }` and the `isRow` miss) drops any torn, unparsable or wrong-shape line without a trace.
`appendEvidence` already stops a torn row swallowing the NEXT row, but the torn row itself is lost. If that row was the newest red for a sha,
`explain` sees only an older ok row and `pushable` / `explainPush` (used by tools/ci/pusher.ts) say yes while a red was lost. A silent check counts as red.

## Proposed fix

`readEvidence` keeps its `EvidenceRow[]` return but attaches a non-enumerable `unreadable` list (`file:line` strings) to the array and prints each to stderr.
`explain` (hence `pushable` and `explainPush`) returns a reason `evidence ledger unreadable: <file:line ...>` and so is NOT pushable whenever that list is non-empty.
Existing callers (pusher.ts) are covered without changes.

## Test

tests/repo/evidence.test.ts: a torn row between an ok pair and later rows makes `pushable` false with an `unreadable` reason naming the line, and stderr gets the file and line number; a clean ledger still pushes.
