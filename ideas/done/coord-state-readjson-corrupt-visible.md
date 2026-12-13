---
status: done
sim: no
size: S
added: 2026-12-02
---

# coord-state readJson hides a corrupt nightly-status.json

## Problem

`readJson` at tools/ci/coord-state.ts:203-205 swallows every error and returns undefined, so a corrupt nightly-status.json in the pushed-since path (around line 196) reads as "no status". A silent check counts as red.

## Proposed fix

Reuse `unreadableMsg` the way lines 113 and 223 do, and surface UNREADABLE for a corrupt file; ENOENT stays as now.

## Test

Corrupt JSON gives a visible UNREADABLE line naming the file from `nightlyLine`; a missing file behaves as before.
