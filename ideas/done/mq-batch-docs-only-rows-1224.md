---
status: done
priority: low
added: 2026-12-24
---

# Batch adjacent docs-only merge-queue rows

## Problem

Each docs/ideas-only merge runs the whole repo test scan on main.

## Proposed fix

Batch adjacent docs-only rows into one scan.

## Test

merge-queue test: two adjacent docs-only rows trigger one repo scan.

## Outcome

Declined on 2026-12-27. A working version exists on an unmerged branch, but it changes how the merge queue lands commits. With the
ideas list closing this month there are few docs-only merges left to speed up, so the saving does not justify that risk.
