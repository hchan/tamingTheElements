---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Key bindings: switching capture restores the previous button

Starting a key capture, then clicking another action's key button leaves the first on "Press a key..." with `keyCapturing`. Fix: `begin` calls `s.finish(null)` when a capture is active, re-looks-up the clicked button by id, then starts the new capture (as pad-bindings-section does).
