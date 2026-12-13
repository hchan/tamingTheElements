---
status: done
sim: no
size: S
added: 2026-12-08
---
# Remove dead BLOCKED_EVENT pause wiring

`BLOCKED_EVENT` ('tte:blocked') is never emitted or set (leftover from the removed rotate hint). Remove the constant, `mountBlockedPause` and its imports/call in Arena.ts. `'overlay'` stays in `PauseReason`.

Acceptance: `grep -rn "BLOCKED_EVENT\|tte:blocked\|mountBlockedPause" src` finds nothing.
