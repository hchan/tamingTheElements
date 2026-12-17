---
status: in-progress
priority: medium
added: 2026-12-17
---

# BALANCE.md stale M1b/M2 TODO

## Problem

docs/BALANCE.md (about line 695) still said "TODO (re-record agent): M1b ... and M2 ... are PENDING", written at SIM_VERSION 120; the sim is on 155 and later sections re-tuned the rows.

## Proposed fix

Replace it with a dated 2026-12-17 note that it was superseded (output not kept, re-measured by later retunes; no new numbers).

## Test

`tests/repo/docs-no-pending-todo.test.ts` fails on any docs/*.md (not docs/legacy/) line starting `TODO (` or containing a bare `PENDING`.
