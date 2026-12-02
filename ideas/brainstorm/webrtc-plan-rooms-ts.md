---
status: idea
added: 2026-12-02
sim: no
size: S
---

# Fix stale rooms.ts reference in WEBRTC-PLAN.md

## Problem

`docs/WEBRTC-PLAN.md` line 186 still names `rooms.ts`, which is now `rooms-rules.ts` and `constants.ts`.

## Proposed fix

Update the reference to the current file names (use git grep to confirm where the room rules and constants live now).

## Test

Run tests/repo/docs-idea-paths.test.ts and the other docs path tests; afterwards `git grep -n "rooms.ts" docs/WEBRTC-PLAN.md` prints nothing.
