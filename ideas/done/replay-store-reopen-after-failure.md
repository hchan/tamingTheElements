---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Replay store: reopen after a failed openDB

## Problem

src/game/platform/storage/replay-store.ts caches `openDB(...)` with `??=` and never resets it on rejection or on terminated/blocking, so one failed open breaks the store for the session.

## Fix

Clear the cached promise on rejection; add `terminated` and `blocking` handlers like idb-save-store.ts.

## Test

replay-store.test.ts: VersionError on add, delete db, add again succeeds and list has one entry.
