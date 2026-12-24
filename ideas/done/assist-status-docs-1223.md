---
status: done
priority: low
added: 2026-12-23
---

# Assist docs say built dark

## Problem

FUN-DESIGN 2.31 and the dark-flags table still described the assist call as planned although it is built behind the flag `yAssist`.

## Proposed fix

Mark 2.31 built dark with code paths, make the ASSIST and SNAPBACK rows of docs/design/dark-flags.md match the code (snapback helper exists but is not wired). The blocker `mvc-assists-and-tag` is still in ideas/brainstorm, so `blocked-by:` on mvc-snapback and mvc-variable-counter stays.

## Test

tests/repo/assist-status-doc.test.ts

## Outcome

Done. Pinned by tests/repo/assist-status-doc.test.ts (2.31 says "built dark", flag yAssist exists in src/core).
