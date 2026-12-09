---
status: done
added: 2026-12-02
---

# Store the failing test title in e2e red inbox rows

## Problem

`RedRow` in `tools/ci/e2e-red-inbox.ts` stores only `file:line` per failure. The owner rule is that red status shows file:line, the tests and a log tail. The Playwright JSON report already gives each failure's title (`failuresFromJson` returns `title`), but `failingFiles` drops it, so a reader of the inbox cannot tell which test failed without reopening the report.

## Proposed fix

Add an optional `titles?: string[]` to `RedRow`, aligned by index with `files`, filled from the report via a new `failingTests` helper (`failingFiles` stays as a wrapper). Optional, so old rows still parse.

## Test

In `tests/repo/e2e-red-inbox-append.test.ts`: a red stores `titles` equal to `['opens settings']` for the red fixture; an old row without `titles` still reads through `readE2eRedInbox`.
