---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Tour title helpers never reject

`appendEarnedTitle` and `appendTourClearTitle` await an injected load/ready unguarded and the caller uses `void`, so a rejection is unhandled.
Catch the error and leave the card unchanged.
