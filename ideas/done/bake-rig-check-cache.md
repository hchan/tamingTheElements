---
status: done
added: 2026-12-02
---

# bake-rig --check skips rigs whose input hash matches bake.lock.json

## Problem

`runBake({check:true})` re-baked every rig (18 MB) on the CPU: the "shipped rigs are up to date" test took 43-54 s.

## Proposed fix

In check mode, `bakeRigs(files, prevLock)` skips a rig when the lock version equals BAKE_VERSION and the rig's input hashes match the lock; its outputs are then verified against the locked output hashes (missing or edited files stay stale).

## Test

tests/repo/bake-rig-core.test.ts: unchanged rig skipped, tampered or missing output and edited input or version still fail.
