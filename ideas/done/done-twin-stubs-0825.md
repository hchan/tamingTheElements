---
status: done
added: 2026-12-02
sim: no
size: S
---
# Remove stale brainstorm done-twin stubs

## Problem
builder-result-exit-usage-hint, pool-claim-lost-on-pacing and webrtc-plan-rooms-ts exist in both ideas/brainstorm/ and ideas/done/, so tests/repo/ideas-no-done-twin.test.ts is red.

## Proposed fix
The brainstorm copies add nothing the done copies lack (diffed); git rm them.

## Test
tests/repo/ideas-no-done-twin.test.ts and tests/repo/docs-ideas-links.test.ts pass.
