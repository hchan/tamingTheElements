---
status: done
added: 2026-12-01
---

# Builders skip gate:fast (merge queue runs it) and report once, no interim notices

## Problem

Builders' `gate:fast` waited 20-50 min in the 2-slot cpu-slot queue, then `merge:queue` ran `gate:fast` again on the same branch. Builders also ended their turn with a gate queued, so each leftover wait process sent the coordinator an interim notice.

## Proposed fix

wp-implementer rules 6 and 10: non-risk WPs run only their own tests and eslint in the foreground, `builder:result --gate skipped`; never end a turn with background work pending, one final report. OPTIMISTIC-CI cadence row updated.

## Test

tests/repo/builder-no-dup-gate.test.ts pins the wording in both docs.
