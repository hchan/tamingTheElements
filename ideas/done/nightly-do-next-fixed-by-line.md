---
status: done
priority: high
added: 2026-12-14
---

# Nightly Do next: honour fixed-by for line-cited done ideas

## Problem

The nightly report's "Do next" list ignored fix rows that cite a spec by file:line, and dropped unrecorded reds that had no fix row, so owed work went unlisted.

## Proposed fix

tools/ci/nightly-fix-logic-report.ts: a `withLine` fixed-by wrapper fills the line from `status.unrecorded`; unrecorded reds without a fix row get their own Do next line.

## Test

Report unit tests: a line-cited fixed-by row suppresses its Do next line; an unrecorded red with no fix row is listed.
