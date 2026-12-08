---
status: done
added: 2026-12-01
---

# File the evening's builder follow-ups

sim: no | size: S

## Problem

Follow-up ideas from the evening's builders were untracked in the main checkout, and tilemap-floor-lighting in ideas/done had `status: idea`, failing ideas-queue.test.ts.

## Proposed fix

Set its status to done, add the unfiled ideas (cc-dr-chip-shot-immune-step, gate-table-lists-fails) and three new ones (pc-greens-completed-time-offset, dr-chip-overflow-check-all-labels, cc-dr-second-cast-round-variance).

## Test

tests/repo/ideas-queue.test.ts passes.
