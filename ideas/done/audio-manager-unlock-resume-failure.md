---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# AudioManager.unlock: a failed ctx.resume() must not leave audio locked for good

`unlock` set `unlocked = true` then `void ctx.resume()` with no catch: a rejection (closed context, or a first gesture
that is not user activation such as Escape) was unhandled, a sync throw escaped into the gesture listener, and
`unlockOnFirstGesture` had already removed its listeners, so no retry. Fix: catch both, reset `unlocked`, and dispose the
gesture listeners only once `isUnlocked` holds after the resume settles.
